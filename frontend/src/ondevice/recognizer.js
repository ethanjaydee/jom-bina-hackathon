/**
 * On-device sequence recognizer: the EXACT JS port of server.py's
 * FramePredictor sequence logic + SpellTracker (docs/ondevice_spec.md §6-7).
 *
 * Sequence modes (BIM/ASL): 30-frame sliding window over raw (258,) rows,
 * contiguous hand-present span as the clip, newest 30 kept, inference every
 * frame once MIN_ACTIVE_FRAMES hand frames are buffered, consistency gate
 * of 2 before a gloss commits, 1.6s hands-away pause ends the sentence.
 *
 * Spell mode: dwell 1.0s, cooldown 0.6s, auto-commit 2.5s, conf_min 0.6.
 */

export const SEQ = {
  BUFFER_MAXLEN: 120,
  MIN_ACTIVE_FRAMES: 6,
  INFER_EVERY: 1,
  FIXED_LEN: 30,
  PAUSE_S: 1.6,
};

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
    this.mode = opts.mode || "BIM";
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
    this.pending = null;     // {label, conf} awaiting consistency
    this.committed = [];
    this.lastHandsAt = null;
    this._pendingDone = null;
    this.spell = new SpellTrackerState();
  }

  setMode(mode, confMin) {
    this.mode = mode;
    if (confMin !== undefined) this.confMin[mode] = confMin;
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
      this.pending = null;
      this.buffer = [];
      this.active = 0;
      this.frameCount = 0;
      this.lastHandsAt = null;
    }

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
   * on skipped frames so the sliding buffer, active counter and pause
   * clock stay in sync with the server pipeline's frame accounting. The
   * model's lastTop is reused between cadence runs (unchanged output: the
   * consistency gate only samples predictions at gate-check moments). */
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
      this.pending = null;
      this.buffer = [];
      this.active = 0;
      this.frameCount = 0;
      this.lastHandsAt = null;
    }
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
    this.onEvent({ type: "top1", label, conf, mode: this.mode });
    // NO confidence threshold for BIM/ASL: the top-1 match always goes
    // through to the consistency gate (the same gloss twice in a row
    // commits), which alone guards against single noisy spikes. Spell mode
    // keeps its own conf gate (dwell-based letter tracker, not a match).
    if (this.mode !== "SPELL") {
      if (this.pending && this.pending.label === label) {
        if (this.committed[this.committed.length - 1] !== label) {
          this.committed.push(label);
        }
        this.pending = null;
        this.onEvent({ type: "committed_word", label });
      } else {
        this.pending = { label, conf: this.lastTop.conf };
      }
      return this._status();
    }
    const confMin = this.confMin.SPELL;
    if (conf >= confMin) {
      if (this.pending && this.pending.label === label) {
        if (this.committed[this.committed.length - 1] !== label) {
          this.committed.push(label);
        }
        this.pending = null;
        this.onEvent({ type: "committed_word", label });
      } else {
        this.pending = { label, conf: this.lastTop.conf };
      }
    } else {
      this.pending = null;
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
