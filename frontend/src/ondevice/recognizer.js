/**
 * On-device sequence + auto-alphabet recognizer.
 *
 * BIM / ASL modes (raise-and-drop clip state machine):
 *   1. IDLE: waiting for hands to rise above the shoulder-anchored raise line.
 *      While hands remain dropped and words are queued, PAUSE_S (1.6s) ends
 *      the sentence and emits {type:"sentence", words}.
 *   2. SIGNING / SPELLING (mutual exclusion per raise):
 *      - Two hands raised, or one hand moving across signing space
 *        (> SIGN_MOVE_SW * shoulderW), locks ownership to SignNet ("SIGN").
 *        Frames accumulate into a clean isolated clip. Live cadence runs
 *        update the HUD and track the clip's peak prediction.
 *      - One hand raised and held anchored in chest space (<= ANCHOR_RADIUS_SW
 *        for ANCHOR_DWELL_S) locks ownership to SpellMLP ("SPELL") and builds
 *        letters live (A -> L -> I).
 *   3. DROP (both hands below drop line or gone for DROP_CONFIRM_S):
 *      - If SPELL owns the raise and built >= 1 letter: commit the spelled
 *        word and SUPPRESS SignNet completely.
 *      - If SIGN owns the raise (and >= MIN_ACTIVE_FRAMES captured): run
 *        end-of-clip classification on the full clip, take the highest-
 *        confidence non-"???" word between end-of-clip and mid-clip peak,
 *        commit it unconditionally, and clear the buffer immediately so
 *        Word 1 never bleeds into Word 2 (and repeat words work cleanly).
 *
 * Dedicated SPELL mode: dwell 1.0s, cooldown 0.6s, auto-commit 2.5s,
 * conf_min 0.6 (unchanged).
 */
import { analyzeUpperBody } from "./landmarks";

export const SEQ = {
  BUFFER_MAXLEN: 120,
  MIN_ACTIVE_FRAMES: 6,
  INFER_EVERY: 1,
  FIXED_LEN: 30,
  PAUSE_S: 1.6,

  // Raise/drop clip segmentation (#1)
  DROP_CONFIRM_S: 0.14,          // brief drop debounce (~4 frames at 30 FPS)
  CLIP_CONF_FLOOR: 0.0,          // always commit highest-confidence real sign (ignore "???")
  STATIC_FALLBACK_CONF: 0.0,     // commit highest-confidence real sign if anchored 1-hand produced 0 letters

  // Kinematic single-hand anchor router (#2)
  ANCHOR_DWELL_S: 0.28,          // hold wrist still in chest space to claim SPELL
  ANCHOR_RADIUS_SW: 0.28,        // max wrist drift (in shoulder-widths) while anchoring
  SIGN_MOVE_SW: 0.40,            // wrist travel before anchor dwell -> immediate SIGN lock
  SPELL_BREAK_SW: 0.65,          // large arm sweep while 0 letters spelled -> yield to SIGN

  // Legacy hold constants kept in sync with demo.py until Step 2 updates tests
  GLOSS_HOLD_SECONDS: 0.35,
  GLOSS_HOLD_GRACE_SECONDS: 0.1,
  GLOSS_MIN_AGREE: 3,
  GLOSS_HOLD_FAST_SECONDS: 0.25,
  GLOSS_FAST_CONF: 0.85,
  GLOSS_SWITCH_LOCKOUT_SECONDS: 0.2,
};

if (SEQ.GLOSS_HOLD_GRACE_SECONDS >= SEQ.GLOSS_HOLD_SECONDS ||
    SEQ.GLOSS_HOLD_GRACE_SECONDS >= SEQ.GLOSS_HOLD_FAST_SECONDS) {
  throw new Error("GLOSS_HOLD_GRACE_SECONDS must be < both hold times");
}

export const SPELL = {
  DWELL_S: 1.0,
  COOLDOWN_S: 0.6,
  AUTO_COMMIT_S: 2.5,
  CONF_MIN: 0.6,
  // Snappier dwell/cooldown when auto-spelling inside BIM/ASL sentences
  AUTO_DWELL_S: 0.75,
  AUTO_COOLDOWN_S: 0.45,
};

function handsPresent(row) {
  if (!row) return false;
  for (const base of [132, 195]) {
    for (let i = 0; i < 63; i++) if (row[base + i] !== 0) return true;
  }
  return false;
}

function isIgnoredLabel(label) {
  if (label == null) return true;
  const s = String(label).trim();
  return s === "" || s === "???";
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

/** Normalize model output ({labels, probs} or [[label, prob], ...]) and
 *  return the highest-confidence real sign (ignoring "???"). */
function extractTop1(res) {
  if (!res) return null;
  let best = null;

  if (Array.isArray(res.labels) && Array.isArray(res.probs) && res.labels.length) {
    const n = Math.min(res.labels.length, res.probs.length);
    for (let i = 0; i < n; i++) {
      const label = res.labels[i];
      if (isIgnoredLabel(label)) continue;
      const conf = Number(res.probs[i]) || 0;
      if (!best || conf > best.conf) best = { label, conf };
    }
    return best;
  }

  if (Array.isArray(res) && res.length) {
    for (const item of res) {
      let label = null;
      let conf = 0;
      if (Array.isArray(item)) {
        label = item[0];
        conf = Number(item[1]) || 0;
      } else if (item && typeof item === "object") {
        label = item.label;
        conf = Number(item.conf ?? item.prob) || 0;
      }
      if (isIgnoredLabel(label)) continue;
      if (!best || conf > best.conf) best = { label, conf };
    }
    return best;
  }

  return null;
}

/**
 * @param {object} opts
 *   mode: "BIM" | "ASL" | "SPELL"
 *   infer: async (clip, fixedLen) => {labels, probs}  (top-3 style)
 *   spellInfer: async (hand63) => {letter, conf}
 *   onEvent: (ev) => void
 *   now: () => seconds (defaults to performance.now()/1000)
 *   autoSpell: boolean (default true in BIM/ASL when spellInfer is provided)
 */
export class OnDeviceRecognizer {
  constructor(opts) {
    this.mode = opts.mode ? String(opts.mode).toUpperCase() : "BIM";
    this.infer = opts.infer;
    this.spellInfer = opts.spellInfer || null;
    this.onEvent = opts.onEvent || (() => {});
    this.now = opts.now || (() => performance.now() / 1000);
    this.confMin = opts.confMin || { BIM: SEQ.CLIP_CONF_FLOOR, ASL: SEQ.CLIP_CONF_FLOOR, SPELL: SPELL.CONF_MIN };
    this.autoSpellEnabled = opts.autoSpell !== false;
    this.reset();
  }

  reset() {
    this.buffer = [];           // isolated raise clip frames
    this.dropPendingRows = [];  // held during DROP_CONFIRM_S in case hands bounce back
    this.active = 0;            // hand-present frames in current raise
    this.frameCount = 0;
    this.lastTop = null;        // {label, conf}
    this.peakPred = null;       // highest-confidence SignNet prediction during this raise
    this.hold = new GlossHoldState();
    this.committed = [];
    this.lastHandsAt = null;
    this.lastDropAt = null;
    this._pendingDone = null;
    this._clipId = (this._clipId || 0) + 1;

    // Raise/drop + auto-alphabet mutual-exclusion state
    this.signingState = "IDLE"; // "IDLE" | "SIGNING" | "SPELLING"
    this.clipOwner = null;      // null | "UNDECIDED" | "SIGN" | "SPELL"
    this.dropSince = null;
    this.anchor = null;         // { side, x, y, since, maxDisp }

    this.spell = new SpellTrackerState({
      dwellS: SPELL.DWELL_S,
      cooldownS: SPELL.COOLDOWN_S,
      autoCommitS: SPELL.AUTO_COMMIT_S,
    });
    this.autoSpell = new SpellTrackerState({
      dwellS: SPELL.AUTO_DWELL_S,
      cooldownS: SPELL.AUTO_COOLDOWN_S,
      autoCommitS: 0,           // commits immediately on hand drop
    });

    this._emitState();
  }

  setMode(mode, confMin) {
    this.mode = mode ? String(mode).toUpperCase() : "BIM";
    if (confMin !== undefined) this.confMin[this.mode] = confMin;
    this.reset();
  }

  /** Feed one frame. `row` is the (258,) Float32Array (BIM/ASL) or
   * `hand63` a (63,) Float32Array (Spell / anchored auto-alphabet). */
  async feed(row, hand63 = null, opts = {}) {
    const now = this.now();
    const inferNow = opts.inferNow !== false;
    if (this.mode === "SPELL") {
      return this._feedSpell(hand63, now, inferNow);
    }
    return this._feedSequence(row, hand63, now, inferNow);
  }

  /** Feed a frame WITHOUT running cadence model inference (still tracks
   * raise/drop boundaries, kinematics, auto-spell dwell, and drop finalization). */
  async feedQuiet(row, hand63 = null) {
    return this.feed(row, hand63, { inferNow: false });
  }

  /** Spell-mode dwell clock tick WITHOUT running the letter model. */
  async feedDwellOnly(hand63 = null) {
    const now = this.now();
    const hasHand = Boolean(hand63);
    const letter = hasHand && this.spell.candidate ? this.spell.candidate.letter : null;
    const conf = hasHand && this.spell.candidate ? this.spell.candidate.conf : 0;
    const ev = this.spell.update(letter, conf, hasHand && letter !== null, now,
                                 this.confMin.SPELL);
    return this._spellStatus(ev, now, letter, conf, false);
  }

  // ---- BIM / ASL raise-and-drop clip state machine + auto-alphabet --------

  async _feedSequence(row, hand63, now, inferNow) {
    const geom = analyzeUpperBody(row);
    const canAutoSpell = this.autoSpellEnabled && Boolean(this.spellInfer);
    let ranSignInfer = false;
    let ranSpellInfer = false;

    // 1. IDLE: wait for raise, or finish queued sentence after PAUSE_S
    if (this.signingState === "IDLE") {
      if (geom.anyRaised) {
        this._beginRaise(geom, now, canAutoSpell);
      } else {
        if (this.committed.length > 0 && this.lastDropAt !== null &&
            now - this.lastDropAt >= SEQ.PAUSE_S) {
          this._pendingDone = this.committed.slice();
          this.committed = [];
          this.lastDropAt = null;
        }
        return this._status(false, false);
      }
    }

    // 2. Active raise (SIGNING or SPELLING): check for drop with hysteresis + debounce
    if (geom.allDropped) {
      if (this.dropSince === null) this.dropSince = now;
      this.dropPendingRows.push(row);
      if (now - this.dropSince >= SEQ.DROP_CONFIRM_S) {
        ranSignInfer = await this._finalizeOnDrop(now);
        return this._status(ranSignInfer, false);
      }
      return this._status(false, false);
    }

    // Hands still up (or bounced back before DROP_CONFIRM_S): fold any
    // pending rows back into the clip so a brief dip never splits a sign.
    if (this.dropSince !== null) {
      for (const r of this.dropPendingRows) this._pushClipRow(r);
      this.dropPendingRows = [];
      this.dropSince = null;
    }

    this.lastHandsAt = now;
    this.frameCount += 1;

    // 3. Kinematic mutual-exclusion router (UNDECIDED -> SIGN or SPELL)
    this._updateClipOwnership(geom, now, canAutoSpell);

    // Buffer frames while UNDECIDED or SIGN (and while SPELL has 0 letters
    // in case a hesitant signer sweeps into a BIM sign).
    if (this.clipOwner !== "SPELL" || this.autoSpell.word.length === 0) {
      this._pushClipRow(row);
    }

    // 4. Route inference to the sole owner of this raise
    if (this.clipOwner === "SPELL") {
      let letter = null;
      let conf = 0.0;
      if (hand63) {
        if (inferNow && this.spellInfer) {
          const clipId = this._clipId;
          const res = await this.spellInfer(hand63);
          ranSpellInfer = true;
          if (clipId !== this._clipId || this.clipOwner !== "SPELL") {
            return this._status(ranSignInfer, ranSpellInfer);
          }
          if (res) {
            letter = res.letter;
            conf = res.conf;
          }
        } else if (this.autoSpell.candidate) {
          letter = this.autoSpell.candidate.letter;
          conf = this.autoSpell.candidate.conf;
        }
      }
      const ev = this.autoSpell.update(
        letter,
        conf,
        Boolean(hand63) && letter !== null,
        now,
        this.confMin.SPELL ?? SPELL.CONF_MIN
      );
      if (ev === "appended") {
        this.onEvent({
          type: "spell_appended",
          letter,
          conf,
          word: this.autoSpell.text,
          auto: true,
        });
      } else if (letter) {
        const progress = this.autoSpell.candidate && this.autoSpell.candidate.letter === letter
          ? Math.max(0, Math.min(1, (now - this.autoSpell.candidateSince) / this.autoSpell.dwellS))
          : 0;
        this.onEvent({
          type: "spell_letter",
          letter,
          conf,
          word: this.autoSpell.text,
          progress,
          auto: true,
        });
      }
      return this._status(false, ranSpellInfer);
    }

    // SignNet owns the raise (or still UNDECIDED): run live preview inference
    // on cadence and track peak confidence across the clip (ignoring "???").
    if (inferNow && this.infer && this.buffer.length >= SEQ.MIN_ACTIVE_FRAMES) {
      const clipId = this._clipId;
      const clip = this._activeClip();
      if (clip) {
        const res = await this.infer(clip, SEQ.FIXED_LEN);
        ranSignInfer = true;
        if (clipId !== this._clipId || this.signingState === "IDLE" || this.clipOwner === "SPELL") {
          return this._status(ranSignInfer, false);
        }
        const top = extractTop1(res);
        if (top) {
          this.lastTop = { label: top.label, conf: Math.round(top.conf * 10000) / 10000 };
          if (!this.peakPred || top.conf > this.peakPred.conf) {
            this.peakPred = { label: top.label, conf: top.conf };
          }
          this.onEvent({
            type: "top1",
            label: top.label,
            conf: top.conf,
            mode: this.mode,
            signingState: this.signingState,
            owner: this.clipOwner,
            holdLabel: null,
            holdSince: 0,
            holdTarget: SEQ.GLOSS_HOLD_SECONDS,
            now,
          });
        }
      }
    }

    return this._status(ranSignInfer, false);
  }

  _beginRaise(geom, now, canAutoSpell) {
    this._clipId += 1;
    this.buffer = [];
    this.dropPendingRows = [];
    this.active = 0;
    this.frameCount = 0;
    this.peakPred = null;
    this.lastTop = null;
    this.dropSince = null;
    this.autoSpell.reset();

    if (!canAutoSpell || geom.raisedCount >= 2 || !geom.activeHand || !geom.activeHand.inChestSpace) {
      this.clipOwner = "SIGN";
      this.anchor = null;
      this.signingState = "SIGNING";
    } else {
      this.clipOwner = "UNDECIDED";
      this.anchor = {
        side: geom.activeHand.side,
        x: geom.activeHand.wrist.x,
        y: geom.activeHand.wrist.y,
        since: now,
        maxDisp: 0,
      };
      this.signingState = "SIGNING";
    }
    this._emitState();
  }

  _updateClipOwnership(geom, now, canAutoSpell) {
    if (!canAutoSpell || this.clipOwner === "SIGN") return;

    const sw = geom.shoulderWidth;

    // Two hands raised -> SignNet immediately unless SpellMLP already locked letters
    if (geom.raisedCount >= 2) {
      if (this.clipOwner === "UNDECIDED" || this.autoSpell.word.length === 0) {
        this._switchToSign();
      }
      return;
    }

    const hand = geom.activeHand;
    if (!hand || !hand.wrist) return;

    if (this.clipOwner === "UNDECIDED") {
      if (!hand.inChestSpace || !this.anchor || this.anchor.side !== hand.side) {
        this._switchToSign();
        return;
      }
      const disp = Math.hypot(hand.wrist.x - this.anchor.x, hand.wrist.y - this.anchor.y);
      if (disp > this.anchor.maxDisp) this.anchor.maxDisp = disp;

      // Clear arm motion across signing space -> SignNet owns this raise
      if (this.anchor.maxDisp > SEQ.SIGN_MOVE_SW * sw) {
        this._switchToSign();
        return;
      }

      // Wrist stayed anchored in chest space for ANCHOR_DWELL_S -> SpellMLP owns this raise
      if (now - this.anchor.since >= SEQ.ANCHOR_DWELL_S &&
          this.anchor.maxDisp <= SEQ.ANCHOR_RADIUS_SW * sw) {
        this.clipOwner = "SPELL";
        this.signingState = "SPELLING";
        this.peakPred = null;
        this._emitState();
      }
      return;
    }

    // Already SPELL: once >= 1 letter is appended, strictly locked to SPELL.
    // If 0 letters appended yet and the signer sweeps widely, yield to SIGN.
    if (this.clipOwner === "SPELL" && this.autoSpell.word.length === 0 && this.anchor) {
      const disp = Math.hypot(hand.wrist.x - this.anchor.x, hand.wrist.y - this.anchor.y);
      if (!hand.inChestSpace || disp > SEQ.SPELL_BREAK_SW * sw) {
        this._switchToSign();
      }
    }
  }

  _switchToSign() {
    const hadSpell = this.clipOwner === "SPELL";
    this.clipOwner = "SIGN";
    this.signingState = "SIGNING";
    this.anchor = null;
    if (hadSpell) {
      this.autoSpell.reset();
      this.onEvent({ type: "spell_cleared" });
    }
    this._emitState();
  }

  async _finalizeOnDrop(now) {
    const owner = this.clipOwner;
    const clip = this._activeClip();
    const peak = this.peakPred;
    const spelledWord = this.autoSpell.text;
    const clipId = this._clipId;

    // Clear clip state immediately so Word 1 can never bleed into Word 2
    // (and repeating the exact same word on the next raise works cleanly)
    this._clipId += 1;
    this.buffer = [];
    this.dropPendingRows = [];
    this.active = 0;
    this.frameCount = 0;
    this.peakPred = null;
    this.lastTop = null;
    this.dropSince = null;
    this.anchor = null;
    this.clipOwner = null;
    this.signingState = "IDLE";
    this.autoSpell.reset();
    this.lastDropAt = now;

    if (owner === "SPELL") {
      this.onEvent({ type: "spell_cleared" });
      if (spelledWord.length > 0) {
        // Mutual exclusion: commit spelled word, SignNet is strictly suppressed
        this.committed.push(spelledWord);
        this.onEvent({
          type: "committed_word",
          label: spelledWord,
          conf: 1.0,
          source: "spell",
          committed: this.committed.slice(),
        });
        this._emitState();
        return false;
      }
      // Anchored raise dropped with 0 letters built: commit highest-confidence
      // real SignNet gloss (ignoring "???").
      if (clip && this.infer) {
        const finalTop = extractTop1(await this.infer(clip, SEQ.FIXED_LEN));
        if (finalTop && !isIgnoredLabel(finalTop.label)) {
          this.committed.push(finalTop.label);
          this.onEvent({
            type: "committed_word",
            label: finalTop.label,
            conf: finalTop.conf,
            source: "sign",
            committed: this.committed.slice(),
          });
        }
        this._emitState();
        return true;
      }
      this._emitState();
      return false;
    }

    // SignNet owns the raise: run final end-of-clip classification on the full clip
    let ranSignInfer = false;
    let finalTop = null;
    if (clip && this.infer) {
      finalTop = extractTop1(await this.infer(clip, SEQ.FIXED_LEN));
      ranSignInfer = true;
    }

    // Pick highest-confidence real sign between full-clip end score and mid-clip peak
    let winner = null;
    if (finalTop && peak) {
      winner = finalTop.conf >= peak.conf ? finalTop : peak;
    } else {
      winner = finalTop || peak;
    }

    if (winner && !isIgnoredLabel(winner.label) && clipId !== null) {
      this.committed.push(winner.label);
      this.onEvent({
        type: "committed_word",
        label: winner.label,
        conf: winner.conf,
        source: "sign",
        committed: this.committed.slice(),
      });
    }

    this._emitState();
    return ranSignInfer;
  }

  _pushClipRow(row) {
    this.buffer.push(row);
    if (this.buffer.length > SEQ.BUFFER_MAXLEN) this.buffer.shift();
    if (handsPresent(row)) this.active += 1;
  }

  _activeClip() {
    const frames = this.buffer.filter(handsPresent);
    if (frames.length < SEQ.MIN_ACTIVE_FRAMES) return null;
    return frames.slice(-SEQ.FIXED_LEN);
  }

  _emitState() {
    this.onEvent({
      type: "state",
      signingState: this.signingState,
      owner: this.clipOwner,
    });
  }

  _status(ranSignInfer = false, ranSpellInfer = false) {
    const done = this._pendingDone;
    this._pendingDone = null;
    if (done) this.onEvent({ type: "sentence", words: done });
    return {
      raw_top_sign: this.lastTop ? this.lastTop.label : null,
      raw_confidence: this.lastTop ? this.lastTop.conf : 0,
      glosses: this.committed.slice(),
      sentence_done: done,
      hands_present: this.buffer.length > 0 && handsPresent(this.buffer[this.buffer.length - 1]),
      signingState: this.signingState,
      clipOwner: this.clipOwner,
      spelled_word: this.autoSpell.text,
      ranSignInfer,
      ranSpellInfer,
    };
  }

  // ---- Dedicated Spell mode (unchanged semantics) -------------------------

  async _feedSpell(hand63, now, inferNow = true) {
    let letter = null, conf = 0.0;
    let ranSpellInfer = false;
    if (hand63) {
      if (inferNow && this.spellInfer) {
        const res = await this.spellInfer(hand63);
        ranSpellInfer = true;
        if (res) { letter = res.letter; conf = res.conf; }
      } else if (this.spell.candidate) {
        letter = this.spell.candidate.letter;
        conf = this.spell.candidate.conf;
      }
    }
    const ev = this.spell.update(letter, conf, Boolean(hand63) && letter !== null, now,
                                 this.confMin.SPELL);
    return this._spellStatus(ev, now, letter, conf, ranSpellInfer);
  }

  _spellStatus(ev, now, letter, conf, ranSpellInfer = false) {
    const status = {
      raw_top_sign: letter,
      raw_confidence: Math.round(conf * 10000) / 10000,
      glosses: this.committed.slice(),
      sentence_done: null,
      hands_present: letter !== null,
      spelled_word: this.spell.text,
      signingState: this.signingState,
      clipOwner: this.clipOwner,
      ranSignInfer: false,
      ranSpellInfer,
    };
    if (ev === "appended") {
      this.onEvent({ type: "spell_appended", letter, conf, word: this.spell.text, auto: false });
    } else if (ev && ev[0] === "committed") {
      const word = ev[1];
      if (word) {
        this.committed.push(word);
        status.sentence_done = [word];
        this.onEvent({ type: "sentence", words: [word] });
      }
    } else if (letter) {
      const progress = this.spell.candidate && this.spell.candidate.letter === letter
        ? Math.max(0, Math.min(1, (now - this.spell.candidateSince) / this.spell.dwellS))
        : 0;
      this.onEvent({ type: "spell_letter", letter, conf, word: this.spell.text, progress, auto: false });
    }
    return status;
  }

  /** Commit Word button (POST /api/spell/commit equivalent). */
  spellCommit() {
    if (this.mode !== "SPELL") {
      const word = this.autoSpell.word.join("");
      this.autoSpell.reset();
      this.onEvent({ type: "spell_cleared" });
      if (word) {
        this.committed.push(word);
        this.onEvent({
          type: "committed_word",
          label: word,
          conf: 1.0,
          source: "spell",
          committed: this.committed.slice(),
        });
      }
      return word;
    }
    const word = this.spell.word.join("");
    this.spell.reset();
    if (word) {
      this.committed.push(word);
      this.onEvent({ type: "sentence", words: [word] });
    }
    return word;
  }
}

/** Wall-clock hold gate for BIM/ASL glosses — kept exported for Step 2
 * test compatibility until hold.test.js is migrated to raise/drop clips. */
export class GlossHoldState {
  constructor() { this.reset(); }
  reset() {
    this.label = null;
    this.since = 0;
    this.agree = 0;
    this.confSum = 0;
    this.flicker = null;
    this.locked = null;
    this.last = null;
    this.lastAt = 0;
    this.lockoutUntil = 0;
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
    if (now < this.lockoutUntil) return null;
    const qualifying = label != null && conf != null && conf >= confMin;
    if (this.flicker != null) {
      if (now - this.flicker > graceS) {
        this._release();
      } else if (label === this.label && qualifying) {
        this.flicker = null;
      } else {
        return null;
      }
    }
    if (!qualifying) {
      if (this.flicker == null) this.flicker = now;
      return null;
    }
    if (this.flicker != null) this.flicker = null;
    if (this.label != null && label !== this.label) {
      if (this.flicker == null) this.flicker = now;
      return null;
    }
    if (this.label == null || label !== this.label) {
      this.label = label;
      this.since = now;
      this.agree = 1;
      this.confSum = conf;
      return null;
    }
    this.agree += 1;
    this.confSum += conf;
    if (this.agree < SEQ.GLOSS_MIN_AGREE) return null;
    const elapsed = now - this.since;
    if (elapsed < holdS &&
        !(elapsed >= fastS && this.confSum / this.agree >= SEQ.GLOSS_FAST_CONF)) {
      return null;
    }
    if (this.locked == null &&
        (label !== this.last || now - this.lastAt >= holdS)) {
      this.last = label;
      this.lastAt = now;
      this.locked = label;
      this.lockoutUntil = now + SEQ.GLOSS_SWITCH_LOCKOUT_SECONDS;
      return label;
    }
    return null;
  }
}

class SpellTrackerState {
  constructor(opts = {}) {
    this.dwellS = opts.dwellS ?? SPELL.DWELL_S;
    this.cooldownS = opts.cooldownS ?? SPELL.COOLDOWN_S;
    this.autoCommitS = opts.autoCommitS ?? SPELL.AUTO_COMMIT_S;
    this.reset();
  }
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
        if (now - this.candidateSince >= this.dwellS &&
            (letter !== this.lastLetter ||
             now - this.lastAppendAt >= this.cooldownS + this.dwellS)) {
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
    if (this.autoCommitS > 0 && this.word.length > 0 &&
        now - this.lastActivity >= this.autoCommitS) {
      const word = this.word.join("");
      this.reset();
      return ["committed", word];
    }
    return null;
  }
}