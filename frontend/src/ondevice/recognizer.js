/**
 * On-device sequence + auto-alphabet recognizer.
 *
 * BIM / ASL modes (raise-and-drop clip state machine):
 *   1. IDLE: waiting for hands to rise above the shoulder-anchored raise line.
 *      While hands remain dropped and words are queued, PAUSE_S (1.6s) ends
 *      the sentence and emits {type:"sentence", words}.
 *   2. SIGNING / SPELLING (mutual exclusion per raise):
 *      - Two hands raised, or one hand travelling a lot across signing space
 *        (> SIGN_PATH_SW * shoulderW), locks ownership to SignNet ("SIGN").
 *        Frames accumulate into a clean isolated clip. Live cadence runs
 *        update the HUD and record every window prediction for the clip.
 *      - One hand raised and held anchored in chest space (<= ANCHOR_RADIUS_SW
 *        for ANCHOR_DWELL_S) locks ownership to SpellMLP ("SPELL") and builds
 *        letters live (A -> L -> I).
 *   3. DROP (both hands below drop line or gone for DROP_CONFIRM_S):
 *      - If SPELL owns the raise and built >= 1 letter: commit the spelled
 *        word and SUPPRESS SignNet completely.
 *      - If SIGN owns the raise (and the raise lasted >= MIN_CLIP_S seconds): classify
 *        the WHOLE clip once (resampled to FIXED_LEN=64 like train.py/demo.py)
 *        and commit the top-1 gloss unless it is an "unknown"-style label.
 *        There is no minimum confidence. Buffer is cleared immediately so
 *        Word 1 never bleeds into Word 2 (and repeat words work cleanly).
 *        Live runs during the clip are previews only (partial signs score low).
 *
 * Dedicated SPELL mode: dwell 1.0s, cooldown 0.6s, auto-commit 2.5s,
 * no minimum confidence (dwell is the filter).
 */
import { analyzeUpperBody } from "./landmarks";

export const SEQ = {
  BUFFER_MAXLEN: 150,            // demo.py MAX_LEN
  MIN_ACTIVE_FRAMES: 3,          // bare minimum frames to classify at all (works at very low FPS)
  INFER_EVERY: 1,
  FIXED_LEN: 64,                 // BIM SignNet input length (train.py FIXED_LEN)
  FIXED_LEN_BY_MODE: { BIM: 64, ASL: 30 },   // ASL SignNet was trained/exported at (1,30,351)
  PAUSE_S: 1.6,

  // Raise/drop clip segmentation (#1)
  DROP_CONFIRM_S: 0.14,          // brief drop debounce (~4 frames at 30 FPS)
  CLIP_CONF_FLOOR: 0,            // NO minimum confidence: ranking decides, not the absolute %
  COMMIT_RATIO_MIN: 1.25,        // top1 must be >= this x top2 (scale-free; set 1 to disable)
  MIN_COMMIT_FRAMES: 3,          // frames needed to commit (kept tiny; duration is the real gate)
  MIN_CLIP_S: 0.3,               // ignore raises shorter than this many SECONDS (FPS-independent)
  PREVIEW_EVERY_S: 0.4,          // live preview inference at most this often (time-based, not per frame)
  // Labels treated as "not a sign" (case-insensitive). Match these to labels.json.
  IGNORE_LABELS: ["unknown", "none", "background", "idle", "other", "neutral", "nothing"],
  STATIC_FALLBACK_CONF: 0,       // no minimum; the ratio guard still applies

  // Kinematic single-hand anchor router (#2)
  ANCHOR_DWELL_S: 0.35,          // hold wrist still in chest space to claim SPELL
  ANCHOR_RADIUS_SW: 0.28,        // max wrist drift (in shoulder-widths) while anchoring
  SIGN_MOVE_SW: 0.40,            // single big jump away from the anchor (after settling) -> SIGN lock
  SETTLE_S: 0.6,                 // after a raise, hand motion is ignored while it settles into position
  SIGN_PATH_SW: 1.2,             // total wrist travel (shoulder-widths) before spelling is claimed -> SIGN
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
  CONF_MIN: 0,   // no minimum; the dwell (same letter held) is the filter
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

/** Softmax over a logits Float32Array (same as torch.softmax dim=0). */
export function softmax(logits) {
  // If the model/ONNX graph already outputs probabilities (all in [0,1], sum ~1),
  // a second softmax flattens them to near-uniform (e.g. 90% -> ~2%).
  let lo = Infinity, hi = -Infinity, sum = 0;
  for (const v of logits) { if (v < lo) lo = v; if (v > hi) hi = v; sum += v; }
  if (lo >= 0 && hi <= 1 && Math.abs(sum - 1) < 1e-3) return Float32Array.from(logits);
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

const IGNORE = new Set(SEQ.IGNORE_LABELS);
function isIgnored(label) {
  return label == null || IGNORE.has(String(label).trim().toLowerCase());
}

/** Normalize model output ({labels, probs} or [[label, prob], ...]) to a
 * list of {label, conf} sorted by confidence, highest first. */
function extractTopK(res) {
  if (!res) return [];
  let out = [];
  if (Array.isArray(res.labels) && Array.isArray(res.probs)) {
    out = res.labels.map((label, i) => ({ label, conf: Number(res.probs[i]) || 0 }));
  } else if (Array.isArray(res)) {
    out = res.map((r) => Array.isArray(r)
      ? { label: r[0], conf: Number(r[1]) || 0 }
      : { label: r && r.label, conf: Number(r && (r.conf ?? r.prob)) || 0 });
  }
  return out.sort((a, b) => b.conf - a.conf);
}

/** Top-1 plus its margin/ratio over top-2 (a better "am I sure?" signal than
 * raw softmax probability, which is overconfident on unseen motion). */
function extractTop1(res) {
  const k = extractTopK(res);
  if (!k.length) return null;
  const second = k[1] ? k[1].conf : 0;
  return {
    label: k[0].label,
    conf: k[0].conf,
    margin: k[0].conf - second,
    ratio: second > 1e-9 ? k[0].conf / second : Infinity,
  };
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
    this.hold = new GlossHoldState();
    this.committed = [];
    this.lastHandsAt = null;
    this.clipStartAt = null;
    this._lastPreviewAt = -Infinity;
    this._previewBusy = false;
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
    // on cadence and record each prediction for the end-of-clip vote.
    if (inferNow && this.infer && this.buffer.length >= SEQ.MIN_ACTIVE_FRAMES &&
        !this._previewBusy && now - this._lastPreviewAt >= SEQ.PREVIEW_EVERY_S) {
      const clipId = this._clipId;
      const clip = this._activeClip();
      if (clip) {
        this._lastPreviewAt = now;
        this._previewBusy = true;
        let res;
        try {
          res = await this.infer(clip, this._fixedLen());
        } finally {
          this._previewBusy = false;
        }
        ranSignInfer = true;
        if (clipId !== this._clipId || this.signingState === "IDLE" || this.clipOwner === "SPELL") {
          return this._status(ranSignInfer, false);
        }
        const top = extractTop1(res);
        if (top) {
          this.lastTop = { label: top.label, conf: Math.round(top.conf * 10000) / 10000 };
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
    this.clipStartAt = now;
    this._lastPreviewAt = -Infinity;
    this._previewBusy = false;
    this.buffer = [];
    this.dropPendingRows = [];
    this.active = 0;
    this.frameCount = 0;
    this.lastTop = null;
    this.dropSince = null;
    this.autoSpell.reset();

    if (!canAutoSpell || geom.raisedCount >= 2 || !geom.activeHand || !geom.activeHand.wrist) {
      this.clipOwner = "SIGN";
      this.anchor = null;
      this.signingState = "SIGNING";
      this._route("SIGN", geom.raisedCount >= 2 ? "two_hands_raised"
        : !canAutoSpell ? "auto_spell_off (is spellInfer passed to the recognizer?)"
        : "no_hand_landmarks");
    } else {
      this.clipOwner = "UNDECIDED";
      this.anchor = null;
      this._reanchor(geom.activeHand, now);
      this.signingState = "SIGNING";
      this._route("UNDECIDED", "one_hand_raised");
    }
    this._emitState();
  }

  _updateClipOwnership(geom, now, canAutoSpell) {
    if (!canAutoSpell || this.clipOwner === "SIGN") return;

    const sw = geom.shoulderWidth;

    // Two hands raised -> SignNet immediately unless SpellMLP already locked letters
    if (geom.raisedCount >= 2) {
      if (this.clipOwner === "UNDECIDED" || this.autoSpell.word.length === 0) {
        this._switchToSign("two_hands_raised");
      }
      return;
    }

    const hand = geom.activeHand;
    if (!hand || !hand.wrist) return;

    if (this.clipOwner === "UNDECIDED") {
      if (!this.anchor) this._reanchor(hand, now);
      const a = this.anchor;
      const settling = now - a.raisedAt < SEQ.SETTLE_S;

      // Track total wrist travel (ignoring the settling period after the raise)
      if (!settling) a.path += Math.hypot(hand.wrist.x - a.lx, hand.wrist.y - a.ly);
      a.lx = hand.wrist.x;
      a.ly = hand.wrist.y;
      if (!settling && a.path > SEQ.SIGN_PATH_SW * sw) {
        this._switchToSign("lots_of_motion");
        return;
      }

      // Different hand (handedness flicker) or hand not in chest space: just
      // restart the anchor instead of locking out spelling for the whole raise.
      if (a.side !== hand.side || !hand.inChestSpace) {
        this._reanchor(hand, now);
        return;
      }

      const disp = Math.hypot(hand.wrist.x - a.x, hand.wrist.y - a.y);
      if (disp > SEQ.ANCHOR_RADIUS_SW * sw) {
        if (!settling && disp > SEQ.SIGN_MOVE_SW * sw) {
          this._switchToSign("big_jump");
          return;
        }
        this._reanchor(hand, now); // hand moved: restart the stillness timer here
        return;
      }

      // Wrist stayed still in chest space for ANCHOR_DWELL_S -> SpellMLP owns this raise
      if (now - a.since >= SEQ.ANCHOR_DWELL_S) {
        this.clipOwner = "SPELL";
        this.signingState = "SPELLING";
        this._route("SPELL", "held_still_in_chest_space");
        this._emitState();
      }
      return;
    }

    // Already SPELL: once >= 1 letter is appended, strictly locked to SPELL.
    // If 0 letters appended yet and the signer sweeps widely, yield to SIGN.
    if (this.clipOwner === "SPELL" && this.autoSpell.word.length === 0 && this.anchor) {
      const disp = Math.hypot(hand.wrist.x - this.anchor.x, hand.wrist.y - this.anchor.y);
      if (!hand.inChestSpace || disp > SEQ.SPELL_BREAK_SW * sw) {
        this._switchToSign(!hand.inChestSpace ? "left_chest_space" : "arm_sweep");
      }
    }
  }

  /** Model input length for the current mode (BIM 64, ASL 30). */
  _fixedLen() {
    return SEQ.FIXED_LEN_BY_MODE[this.mode] ?? SEQ.FIXED_LEN;
  }

  _reanchor(hand, now) {
    const prev = this.anchor || {};
    this.anchor = {
      side: hand.side,
      x: hand.wrist.x,
      y: hand.wrist.y,
      since: now,
      raisedAt: prev.raisedAt ?? now,
      maxDisp: 0,
      path: prev.path || 0,
      lx: hand.wrist.x,
      ly: hand.wrist.y,
    };
  }

  /** Debug event: why a raise went to SIGN / SPELL (watch this in the browser console). */
  _route(owner, reason) {
    this.onEvent({ type: "router", owner, reason });
  }

  _switchToSign(reason = "unknown") {
    const hadSpell = this.clipOwner === "SPELL";
    this._route("SIGN", reason);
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
    const activeFrames = this.active;
    const clipSeconds = (this.lastHandsAt ?? now) - (this.clipStartAt ?? now);
    const spelledWord = this.autoSpell.text;
    const clipId = this._clipId;

    // Clear clip state immediately so Word 1 can never bleed into Word 2
    // (and repeating the exact same word on the next raise works cleanly)
    this._clipId += 1;
    this.buffer = [];
    this.dropPendingRows = [];
    this.active = 0;
    this.frameCount = 0;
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
      // Anchored raise dropped with 0 letters built: only fall back to SignNet
      // for a high-confidence static 1-handed BIM sign; otherwise ignore.
      if (clip && this.infer) {
        const finalTop = extractTop1(await this.infer(clip, this._fixedLen()));
        const ok = Boolean(finalTop && !isIgnored(finalTop.label) &&
          finalTop.conf >= SEQ.STATIC_FALLBACK_CONF &&
          finalTop.ratio >= SEQ.COMMIT_RATIO_MIN);
        this.onEvent({
          type: "clip_result",
          owner: "SPELL",
          frames: activeFrames,
          seconds: Math.round(clipSeconds * 100) / 100,
          top: finalTop,
          accepted: ok,
          reason: ok ? null : "spell_owner_0_letters_and_sign_fallback_rejected",
        });
        if (ok) {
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

    // SignNet owns the raise: classify the WHOLE clip once (same as demo.py)
    let ranSignInfer = false;
    let finalTop = null;
    if (clip && this.infer) {
      finalTop = extractTop1(await this.infer(clip, this._fixedLen()));
      ranSignInfer = true;
    }

    const floor = this.confMin[this.mode] ?? SEQ.CLIP_CONF_FLOOR;
    const winner = activeFrames >= SEQ.MIN_COMMIT_FRAMES && clipSeconds >= SEQ.MIN_CLIP_S
      ? this._pickGloss(finalTop, floor)
      : null;

    // Diagnostic: always say what happened to this clip and why (see console tips)
    let reason = null;
    if (!this.infer) reason = "no_infer_function";
    else if (!clip) reason = "too_few_frames_to_classify";
    else if (!finalTop) reason = "infer_returned_nothing";
    else if (activeFrames < SEQ.MIN_COMMIT_FRAMES) reason = "too_few_frames";
    else if (clipSeconds < SEQ.MIN_CLIP_S) reason = "raise_too_short_seconds";
    else if (isIgnored(finalTop.label)) reason = "ignored_label";
    else if (finalTop.conf < floor) reason = "below_floor";
    else if (finalTop.ratio < SEQ.COMMIT_RATIO_MIN) reason = "ambiguous_top2";
    this.onEvent({
      type: "clip_result",
      owner: owner || "SIGN",
      frames: activeFrames,
      seconds: Math.round(clipSeconds * 100) / 100,
      top: finalTop,
      accepted: Boolean(winner),
      reason,
    });

    if (winner) {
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

  /**
   * Accept or ignore the whole-clip prediction. Highest-confidence class wins
   * (top-1); "unknown"-style labels are ignored; no minimum confidence
   * (floor is 0); only a clearly ambiguous top1~top2 tie is rejected.
   */
  _pickGloss(top, floor) {
    if (!top || isIgnored(top.label)) return null;
    if (top.conf < floor || top.ratio < SEQ.COMMIT_RATIO_MIN) return null;
    return { label: top.label, conf: top.conf };
  }

  _pushClipRow(row) {
    this.buffer.push(row);
    if (this.buffer.length > SEQ.BUFFER_MAXLEN) this.buffer.shift();
    if (handsPresent(row)) this.active += 1;
  }

  /** Whole clip so far, like demo.py: every frame from raise to now, resampled
   * to FIXED_LEN inside infer(). Do NOT truncate to the last N frames: the model
   * was trained on complete signs time-normalised to 64 frames. */
  _activeClip() {
    if (this.active < SEQ.MIN_ACTIVE_FRAMES) return null;
    return this.buffer.slice();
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

function argmax(a) {
  let mi = 0;
  for (let i = 1; i < a.length; i++) if (a[i] > a[mi]) mi = i;
  return mi;
}
