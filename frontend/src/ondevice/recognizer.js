/**
 * On-device sequence recognizer: the EXACT JS port of server.py's
 * FramePredictor sequence logic + SpellTracker (docs/ondevice_spec.md §6-7).
 *
 * Sequence modes (BIM/ASL): 30-frame sliding window over raw (258,) rows,
 * contiguous hand-present span as the clip, newest 30 kept, inference every
 * frame once MIN_ACTIVE_FRAMES hand frames are buffered, then a wall-clock
 * hold gate (GLOSS_HOLD_SECONDS) before a gloss commits, 1.6s hands-away
 * pause ends the sentence.
 *
 * Spell mode: dwell 1.0s, cooldown 0.6s, auto-commit 2.5s, conf_min 0.6
 * (Spell behavior is UNCHANGED - it already has its own 1s dwell).
 *
 * GLOSS_HOLD_SECONDS / GLOSS_HOLD_GRACE_SECONDS must stay in sync with
 * demo.py's GLOSS_HOLD_SECONDS / GLOSS_HOLD_GRACE_SECONDS (Python mirror
 * of this hold logic); hold.test.js fails if they diverge.
 */

export const SEQ = {
  BUFFER_MAXLEN: 120,
  MIN_ACTIVE_FRAMES: 6,
  INFER_EVERY: 1,
  FIXED_LEN: 30,
  PAUSE_S: 1.6,
  GLOSS_HOLD_SECONDS: 0.35,
  GLOSS_HOLD_GRACE_SECONDS: 0.1,
  // the same top-1 must be the top prediction in >= this many CONSECUTIVE
  // classifier runs (ONNX runs every 3rd frame -> ~0.3 s at 30 FPS) AND
  // the wall-clock hold must pass - both, so a single blip can't register
  // at low fps and a 3-run burst can't register at high fps
  GLOSS_MIN_AGREE: 3,
  // confidence-aware fast path: avg confidence over the agreeing runs
  // >= GLOSS_FAST_CONF registers after GLOSS_HOLD_FAST_SECONDS instead
  GLOSS_HOLD_FAST_SECONDS: 0.25,
  GLOSS_FAST_CONF: 0.85,
  // after a registration every prediction is ignored this long (the
  // sliding window carries the previous sign over: it can briefly output
  // the old sign or a blend right after a commit)
  GLOSS_SWITCH_LOCKOUT_SECONDS: 0.2,
};

// the grace must always be shorter than both holds it protects
if (SEQ.GLOSS_HOLD_GRACE_SECONDS >= SEQ.GLOSS_HOLD_SECONDS ||
    SEQ.GLOSS_HOLD_GRACE_SECONDS >= SEQ.GLOSS_HOLD_FAST_SECONDS) {
  throw new Error("GLOSS_HOLD_GRACE_SECONDS must be < both hold times");
}

export const SPELL = {
  DWELL_S: 1.0,
  COOLDOWN_S: 0.6,
  AUTO_COMMIT_S: 2.5,
  CONF_MIN: 0.6,
};

function handsPresent(row) {
  for (const base of [132, 195]) {
    for (let i = 0; i < 63; i++) if (row[base + i] !== 0) return true;
  }
  return false;
}

/** Softmax over a logits Float32Array (same as torch.softmax dim=0). */
export function softmax(logits) {
  let m = -Infinity;
  for (const v of logits) if (v > m) m = v;
  let s = 0;
  const out = new Float32Array(logits.length);
  for (let i = 0; i < logits.length; i++) {
    out[i] = Math.exp(logits[i] - m);
    s += out[i];
  }
  for (let i = 0; i < logits.length; i++) out[i] /= s;
  return out;
}

/**
 * @param {object} opts
 *   mode: "BIM" | "ASL" | "SPELL"
 *   infer: async (clip, fixedLen) => {labels, probs}  (top-3 style)
 *   spellInfer: async (hand63) => {letter, conf}
 *   onEvent: (ev) => void  - {type:"top1", ...} | {type:"appended"} |
 *               {type:"committed", word} | {type:"sentence", words}
 *   now: () => seconds (defaults to performance.now()/1000)
 */
export class OnDeviceRecognizer {
  constructor(opts) {
    this.mode = opts.mode ? String(opts.mode).toUpperCase() : "BIM";
    this.infer = opts.infer;
    this.spellInfer = opts.spellInfer;
    this.onEvent = opts.onEvent || (() => {});
    this.now = opts.now || (() => performance.now() / 1000);
    this.confMin = opts.confMin || { BIM: 0.5, ASL: 0.3435, SPELL: 0.6 };
    this.reset();
  }

  reset() {
    this.buffer = [];        // raw (258,) Float32Array rows
    this.active = 0;         // hand-present frames since reset
    this.frameCount = 0;
    this.lastTop = null;     // {label, conf}
    this.hold = new GlossHoldState();   // wall-clock hold gate (BIM/ASL)
    this.committed = [];
    this.lastHandsAt = null;
    this._pendingDone = null;
    this.spell = new SpellTrackerState();
  }

  setMode(mode, confMin) {
    // UI strings are "BIM" | "ASL" | "Spell"; the recognizer compares
    // against UPPERCASE internally - normalize so Spell mode actually
    // switches to the fingerspelling path (the casing bug made Spell run
    // BIM sequence logic with the BIM gate)
    this.mode = mode ? String(mode).toUpperCase() : "BIM";
    if (confMin !== undefined) this.confMin[this.mode] = confMin;
    this.reset();
  }

  /** Feed one frame. `row` is the (258,) Float32Array (BIM/ASL) or
   * `hand63` a (63,) Float32Array (Spell). Inference is async: the
   * recognizer fires it and applies the result when it resolves (results
   * are applied in order via a simple queue). */
  async feed(row, hand63 = null) {
    const now = this.now();
    if (this.mode === "SPELL") {
      return this._feedSpell(hand63, now);
    }
    return this._feedSequence(row, now);
  }

  async _feedSequence(row, now) {
    this.buffer.push(row);
    if (this.buffer.length > SEQ.BUFFER_MAXLEN) this.buffer.shift();
    const hands = handsPresent(row);
    if (hands) {
      this.active += 1;
      this.lastHandsAt = now;
    }
    this.frameCount += 1;

    // end-of-sign pause (advances only while hands are away)
    if (this.committed.length > 0 && !hands && this.lastHandsAt !== null &&
        now - this.lastHandsAt >= SEQ.PAUSE_S) {
      this._pendingDone = this.committed.slice();
      this.committed = [];
      this.buffer = [];
      this.active = 0;
      this.frameCount = 0;
      this.lastHandsAt = null;
    }
    // hands leaving the frame releases the active hold immediately (the
    // hold gate's hands_left: a new sign needs its own full 1s hold)
    if (!hands) this.hold.handsLeft();

    const infer = this.frameCount >= SEQ.INFER_EVERY &&
                  this.active >= SEQ.MIN_ACTIVE_FRAMES;
    if (!infer) return this._status();
    this.frameCount = 0;
    const clip = this._activeClip();
    if (!clip) return this._status();
    const res = await this.infer(clip, SEQ.FIXED_LEN);
    return this._applyTop(res, now);
  }

  /** Feed a frame WITHOUT running the model: the cadence layer calls this
   * on skipped frames so the sliding buffer, active counter, pause clock
   * and the hold gate's hands-left release stay in sync with the server
   * pipeline's frame accounting. The model's lastTop is reused between
   * cadence runs (the hold clock only advances on model-run moments, but
   * hands leaving always releases the hold, even on a skipped frame). */
  async feedQuiet(row) {
    const now = this.now();
    this.buffer.push(row);
    if (this.buffer.length > SEQ.BUFFER_MAXLEN) this.buffer.shift();
    if (handsPresent(row)) {
      this.active += 1;
      this.lastHandsAt = now;
    }
    this.frameCount += 1;
    // end-of-sign pause advances exactly like _feedSequence
    if (this.committed.length > 0 && !handsPresent(row) &&
        this.lastHandsAt !== null && now - this.lastHandsAt >= SEQ.PAUSE_S) {
      this._pendingDone = this.committed.slice();
      this.committed = [];
      this.buffer = [];
      this.active = 0;
      this.frameCount = 0;
      this.lastHandsAt = null;
    }
    if (!handsPresent(row)) this.hold.handsLeft();
    return this._status();
  }

  /** Spell-mode dwell clock tick WITHOUT running the letter model. */
  async feedDwellOnly(hand63) {
    const now = this.now();
    // letter held from the last model run; only the dwell timers advance
    const letter = this.spell.candidate ? this.spell.candidate.letter : null;
    const conf = this.spell.candidate ? this.spell.candidate.conf : 0;
    const ev = this.spell.update(letter, conf, letter !== null, now,
                                 this.confMin.SPELL);
    return this._spellStatus(ev, now, letter, conf);
  }

  _activeClip() {
    const frames = this.buffer.filter(handsPresent);
    if (frames.length < 2) return null;
    const keep = frames.slice(-SEQ.FIXED_LEN);
    return keep;
  }

  _applyTop(res, now) {
    const { labels, probs } = res;
    const i = argmax(probs);
    const label = labels[i];
    const conf = probs[i];
    this.lastTop = { label, conf: Math.round(conf * 10000) / 10000 };
    // top1 carries the hold window (seconds, this clock) so the HUD can
    // draw the fill bar; only the fill fraction crosses the worker boundary,
    // so the two clock origins are never mixed. holdTarget is the hold the
    // CURRENT streak is racing (fast path when the agreeing runs' average
    // confidence already clears GLOSS_FAST_CONF); the bar stays empty for
    // predictions that never reach the agreement floor (no flicker).
    const holdTarget = (this.hold && this.hold.agree >= SEQ.GLOSS_MIN_AGREE &&
                        this.hold.confSum / this.hold.agree >= SEQ.GLOSS_FAST_CONF)
      ? SEQ.GLOSS_HOLD_FAST_SECONDS : SEQ.GLOSS_HOLD_SECONDS;
    const inLockout = this.hold ? now < this.hold.lockoutUntil : false;
    this.onEvent({ type: "top1", label, conf, mode: this.mode,
                   holdLabel: this.hold && !inLockout ? this.hold.label : null,
                   holdSince: this.hold && !inLockout ? this.hold.since : 0,
                   holdTarget, now });
    // BIM/ASL: the wall-clock hold gate (a gloss commits only after being
    // the qualifying top-1 for GLOSS_HOLD_SECONDS; conf >= confMin, with a
    // GLOSS_HOLD_GRACE_SECONDS flicker tolerance). Spell mode keeps its
    // own dwell-based letter tracker and never reaches this branch.
    const confMin = this.confMin[this.mode] || 0;
    const registered = this.hold.update(label, conf, confMin, now);
    if (registered) {
      this.committed.push(registered);
      this.onEvent({ type: "committed_word", label: registered });
    }
    return this._status();
  }

  _status() {
    const done = this._pendingDone;
    this._pendingDone = null;
    if (done) this.onEvent({ type: "sentence", words: done });
    return {
      raw_top_sign: this.lastTop ? this.lastTop.label : null,
      raw_confidence: this.lastTop ? this.lastTop.conf : 0,
      glosses: this.committed.slice(),
      sentence_done: done,
      hands_present: this.buffer.length > 0 && handsPresent(this.buffer[this.buffer.length - 1]),
    };
  }

  async _feedSpell(hand63, now) {
    let letter = null, conf = 0.0;
    if (hand63) {
      const res = await this.spellInfer(hand63);
      if (res) { letter = res.letter; conf = res.conf; }
    }
    const ev = this.spell.update(letter, conf, letter !== null, now,
                                 this.confMin.SPELL);
    return this._spellStatus(ev, now, letter, conf);
  }

  _spellStatus(ev, now, letter, conf) {
    const status = {
      raw_top_sign: letter,
      raw_confidence: Math.round(conf * 10000) / 10000,
      glosses: this.committed.slice(),
      sentence_done: null,
      hands_present: letter !== null,
      spelled_word: this.spell.text,
    };
    if (ev === "appended") {
      this.onEvent({ type: "spell_appended", letter, word: this.spell.text });
    } else if (ev && ev[0] === "committed") {
      const word = ev[1];
      if (word) {
        this.committed.push(word);
        status.sentence_done = [word];
        this.onEvent({ type: "sentence", words: [word] });
      }
    }
    return status;
  }

  /** Commit Word button (POST /api/spell/commit equivalent). */
  spellCommit() {
    const word = this.spell.word.join("");
    this.spell.reset();
    if (word) {
      this.committed.push(word);
      this.onEvent({ type: "sentence", words: [word] });
    }
    return word;
  }
}

/** Wall-clock hold gate for BIM/ASL glosses — the JS mirror of demo.py's
 * GlossHoldTracker (same constants, same semantics; hold.test.js pins the
 * constants together). A gloss registers only when the SAME top-1 label
 * has been the qualifying (conf >= confMin) top-1 in >= GLOSS_MIN_AGREE
 * consecutive runs AND GLOSS_HOLD_SECONDS of wall-clock time passed since
 * the streak started; with avg confidence >= GLOSS_FAST_CONF over the
 * agreeing runs the wall-clock floor drops to GLOSS_HOLD_FAST_SECONDS. A
 * flicker (label change or confidence dip) shorter than the grace is
 * bridged, a longer one resets the hold. After registering, predictions
 * are ignored for GLOSS_SWITCH_LOCKOUT_SECONDS (sliding-window carry-over
 * guard) and the label is locked until released (a different sign, or
 * hands leaving the frame). */
class GlossHoldState {
  constructor() { this.reset(); }
  reset() {
    this.label = null;       // label under hold (null = no hold)
    this.since = 0;          // wall time (s) the agreeing streak started
    this.agree = 0;          // consecutive qualifying runs of this.label
    this.confSum = 0;        // confidence sum over the agreeing runs
    this.flicker = null;     // wall time (s) a grace-window interruption began
    this.locked = null;      // label that already registered (no repeats)
    this.last = null;        // last registered label
    this.lastAt = 0;         // wall time (s) it registered
    this.lockoutUntil = 0;   // ignore every prediction until this time
  }
  _release() {
    this.label = null;
    this.since = 0;
    this.agree = 0;
    this.confSum = 0;
    this.flicker = null;
    this.locked = null;
  }
  handsLeft() { this._release(); }

  update(label, conf, confMin, now,
         holdS = SEQ.GLOSS_HOLD_SECONDS, graceS = SEQ.GLOSS_HOLD_GRACE_SECONDS,
         fastS = SEQ.GLOSS_HOLD_FAST_SECONDS) {
    if (now < this.lockoutUntil) return null;   // carry-over guard
    const qualifying = label != null && conf != null && conf >= confMin;
    if (this.flicker != null) {
      if (now - this.flicker > graceS) {
        this._release();               // interruption outlasted the grace
      } else if (label === this.label && qualifying) {
        this.flicker = null;           // bridged: the hold lives on
      } else {
        return null;                   // still inside the grace window
      }
    }
    if (!qualifying) {
      if (this.flicker == null) this.flicker = now;   // grace window opens
      return null;
    }
    if (this.flicker != null) this.flicker = null;    // dip ended on a new label
    if (this.label != null && label !== this.label) {
      if (this.flicker == null) this.flicker = now;   // label change: grace opens
      return null;
    }
    if (this.label == null || label !== this.label) {
      this.label = label;              // a fresh hold starts now
      this.since = now;
      this.agree = 1;
      this.confSum = conf;
      return null;
    }
    // same qualifying label, no flicker: the streak and clock grow
    this.agree += 1;
    this.confSum += conf;
    if (this.agree < SEQ.GLOSS_MIN_AGREE) return null;   // not enough runs yet
    const elapsed = now - this.since;
    if (elapsed < holdS &&
        !(elapsed >= fastS && this.confSum / this.agree >= SEQ.GLOSS_FAST_CONF)) {
      return null;
    }
    if (this.locked == null &&
        (label !== this.last || now - this.lastAt >= holdS)) {
      this.last = label;
      this.lastAt = now;
      this.locked = label;           // once: until released
      this.lockoutUntil = now + SEQ.GLOSS_SWITCH_LOCKOUT_SECONDS;
      return label;
    }
    return null;
  }
}

class SpellTrackerState {
  constructor() { this.reset(); }
  reset() {
    this.candidate = null;        // {letter, conf}
    this.candidateSince = 0;
    this.lastLetter = null;
    this.lastAppendAt = 0;
    this.word = [];
    this.lastActivity = 0;
  }
  get text() { return this.word.join(""); }

  update(letter, conf, handUp, now, confMin = SPELL.CONF_MIN) {
    if (letter && handUp && conf >= confMin) {
      this.lastActivity = now;
      if (this.candidate && this.candidate.letter === letter) {
        if (now - this.candidateSince >= SPELL.DWELL_S &&
            (letter !== this.lastLetter ||
             now - this.lastAppendAt >= SPELL.COOLDOWN_S + SPELL.DWELL_S)) {
          this.word.push(letter);
          this.lastLetter = letter;
          this.lastAppendAt = now;
          this.candidateSince = now;      // re-arm the dwell timer
          return "appended";
        }
      } else {
        this.candidate = { letter, conf };
        this.candidateSince = now;
      }
      return null;
    }
    this.candidate = null;
    if (this.word.length > 0 && now - this.lastActivity >= SPELL.AUTO_COMMIT_S) {
      const word = this.word.join("");
      this.reset();
      return ["committed", word];
    }
    return null;
  }
}

function argmax(a) {
  let mi = 0;
  for (let i = 1; i < a.length; i++) if (a[i] > a[mi]) mi = i;
  return mi;
}
