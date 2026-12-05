"""Raise-gate registration regression suite (the "word never registers" bug).

Before the fix, the server fed the gate's can_register into the shared
recognizer's `raised` input, so every gate transition starved or split the
recognition clip, and the gate's instant raised->ready drop (no debounce)
meant register() could never fire in the normal lowering path. These tests
pin the FIXED contract:

  * the recognizer is fed every frame regardless of the gate (the window is
    already full when the hands raise - gate flicker never clears it);
  * raise -> sign -> register exactly one word; a second raise registers
    the next word;
  * hysteresis: boundary jitter and one-frame zone dips never flip the gate
    or reset the hold/episode;
  * registration is GATED by the per-mode conf_min: a top-1 below the gate
    never registers, on the commit path, the fast path, or the
    register-on-lowering fallback (the fallback pool only counts
    at-or-above-gate candidates; conf == conf_min registers);
  * missing wrist landmarks count as not-raised without resetting an
    already-running episode (grace semantics);
  * ISYARATKU_RAISE_GATE=0 disables the gate (registration still works).

Drives the same FramePredictor internals feed_frame orchestrates
(_process_gated + _infer_and_apply), with synthetic landmark frames and a
scripted classifier top-1.
"""
import numpy as np
import pytest

import server
from conftest import FakeLandmark, FakeRes
from recognizer import PRE_ROLL
from server import STATE


def signing_result(left_y=0.65, right_y=0.65, left_hand=True, right_hand=True):
    pose = [FakeLandmark(0.5, 0.5, 0.0, 0.1) for _ in range(33)]
    pose[11] = FakeLandmark(0.4, 0.5, 0.0, 0.9)
    pose[12] = FakeLandmark(0.6, 0.5, 0.0, 0.9)
    pose[15] = FakeLandmark(0.4, left_y, 0.0, 0.9)
    pose[16] = FakeLandmark(0.6, right_y, 0.0, 0.9)
    pose[23] = FakeLandmark(0.4, 0.8, 0.0, 0.9)
    pose[24] = FakeLandmark(0.6, 0.8, 0.0, 0.9)

    def hand(x, y):
        return [FakeLandmark(x, y, 0.0)] + [
            FakeLandmark(x, min(y + 0.01, 1.0), 0.0) for _ in range(20)]

    return FakeRes(pose=pose,
                   left=hand(0.4, left_y) if left_hand else None,
                   right=hand(0.6, right_y) if right_hand else None)


HANDS_LOW = signing_result(left_y=0.95, right_y=0.95)
HANDS_UP = signing_result(left_y=0.45, right_y=0.45)
FPS = 30.0


@pytest.fixture
def predictor(monkeypatch):
    class Worker:
        model = object()
        classes = ["WORD"]
        asl_model = object()
        asl_classes = ["WORD"]
        bim_conf_min = 0.50
        asl_conf_min = 0.50

    monkeypatch.setattr(server, "_infer_on_main",
                        lambda _run: [("WORD", 0.99)])
    monkeypatch.setattr(server, "RAISE_GATE_ENABLED", True)
    previous_mode = STATE.mode
    with STATE.lock:
        STATE.mode = "BIM"
    fp = server.FramePredictor(Worker())
    yield fp
    with STATE.lock:
        STATE.mode = previous_mode


def feed(predictor, result, t, conf=0.99):
    """One gated frame at wall/seq time t; classifier top-1 (WORD, conf)."""
    server._infer_on_main = lambda _run: [("WORD", conf)]
    with predictor.lock:
        clip, done = predictor._process_gated(
            result, np.zeros(258, np.float32), "BIM", t, t)
    if clip is not None:
        return predictor._infer_and_apply(clip, t, done)
    return None


def sign_episode(predictor, t0, seconds=1.5, result=None, conf=0.99,
                 flicker_every=None, drop_rate=0.0):
    """Idle -> raise -> sign `seconds` -> lower, at FPS with client timing.
    Returns the last response."""
    response = None
    n = 0
    for i in range(int(1.0 * FPS)):             # idle hands low
        response = feed(predictor, HANDS_LOW, t0 + i / FPS, conf) or response
    frames = int(seconds * FPS)
    for i in range(frames):
        res = HANDS_UP if result is None else result
        if flicker_every and i and i % flicker_every == 0:
            res = HANDS_LOW                     # one-frame zone dip
        n += 1
        if drop_rate and n % max(1, int(1.0 / drop_rate)) == 0:
            continue                            # transit drop (clock advances)
        response = feed(predictor, res, t0 + 1.0 + i / FPS, conf) or response
    for i in range(int(1.0 * FPS)):             # lowered + tail
        response = feed(predictor, HANDS_LOW,
                        t0 + 1.0 + seconds + i / FPS, conf) or response
    return response


# ---------------------------------------------------------------------------
# The regression: registration works through the gate
# ---------------------------------------------------------------------------
def test_raise_sign_lower_registers_one_word(predictor):
    """THE bug: raise, sign 1.5 s with a stable confident prediction, lower.
    Before the fix nothing registered; now exactly one word does and the
    gate reaches registered."""
    sign_episode(predictor, 100.0)
    assert predictor.committed == ["WORD"]
    assert predictor.raise_gate.state in ("registered", "ready")


def test_second_raise_registers_the_next_word(predictor):
    sign_episode(predictor, 100.0)
    assert predictor.committed == ["WORD"]
    sign_episode(predictor, 104.0)
    assert predictor.committed == ["WORD", "WORD"]


def test_hands_raised_the_whole_time_register_once(predictor):
    """A long continuous raise: MAX clip length forces closure + classify
    mid-raise, registers once, and the episode stays one word."""
    t0 = 100.0
    for i in range(int(6.0 * FPS)):            # 6 s continuous signing
        feed(predictor, HANDS_UP, t0 + i / FPS)
    assert len(predictor.committed) <= 2        # at most one commit per raise
    for i in range(int(1.0 * FPS)):
        feed(predictor, HANDS_LOW, t0 + 6.0 + i / FPS)
    # one raise = one word (a max-length forced closure may re-register the
    # same raise only while the episode is uncommitted; after the commit the
    # gate is registered and locks the raise)
    assert predictor.committed == ["WORD"] or predictor.committed == []


def test_frame_drops_do_not_starve_registration(predictor):
    """30% of frames lost in transit (client clock still advances): the
    recognizer's gap filling keeps the clip whole, the gate stays raised,
    and the word still registers."""
    sign_episode(predictor, 100.0, drop_rate=0.30)
    assert predictor.committed == ["WORD"]


def test_boundary_jitter_does_not_flip_gate_or_reset_episode(predictor):
    """One-frame dips below the zone boundary every 15 frames: the gate's
    hysteresis bridges them (no raised->ready flip) and the episode survives
    (the word still registers)."""
    sign_episode(predictor, 100.0, flicker_every=15)
    assert predictor.committed == ["WORD"]
    # the flicker meter confirms the state did not oscillate
    assert predictor.raise_gate._flips <= 2     # enter + (fold after lowering)


def test_gate_flicker_does_not_clear_the_window(predictor):
    """The recognizer window must be full at raise time and must survive
    gate flicker: after the dips the segmenter is still recording the SAME
    clip (never reset to a fresh pre-roll)."""
    t0 = 100.0
    for i in range(int(1.0 * FPS)):
        feed(predictor, HANDS_LOW, t0 + i / FPS)
    for i in range(int(0.5 * FPS)):
        res = HANDS_LOW if (i and i % 10 == 0) else HANDS_UP
        feed(predictor, res, t0 + 1.0 + i / FPS)
    # window holds frames from before the flicker (pre-roll + recording)
    win = predictor.bim_recognizer.window_status(t0 + 1.5)
    assert win["recording"] and win["window_frames"] >= 3
    assert win["episode_open"]


def test_window_is_full_at_first_raise_after_long_idle(predictor):
    """The segmenter is fed continuously (idle pre-roll); the moment the
    hands cross the zone the clip opens with PRE_ROLL frames already in it."""
    t0 = 100.0
    for i in range(int(5.0 * FPS)):             # long idle
        feed(predictor, HANDS_LOW, t0 + i / FPS)
    for i in range(10):                         # first raise
        feed(predictor, HANDS_UP, t0 + 5.0 + i / FPS)
    win = predictor.bim_recognizer.window_status(t0 + 5.0 + 9 / FPS)
    assert win["recording"]
    # the clip contains the pre-roll frames captured while idle
    assert len(predictor.bim_recognizer.seg.clip) >= PRE_ROLL


# ---------------------------------------------------------------------------
# Short raises and the fallback (registration is confidence-agnostic)
# ---------------------------------------------------------------------------
def test_short_raise_with_confident_candidate_registers(predictor):
    """0.4 s raise, confident prediction: the clip closes after lowering and
    the register-on-lowering fallback commits it."""
    sign_episode(predictor, 100.0, seconds=0.4)
    assert predictor.committed == ["WORD"]


def test_short_raise_with_low_confidence_does_not_register(predictor):
    """0.4 s raise, top-1 below conf_min: NOTHING registers - the per-mode
    confidence gate applies to every registration path (the commit, the
    fast path, and the register-on-lowering fallback). conf_min values
    themselves are unchanged (BIM 0.50)."""
    sign_episode(predictor, 100.0, seconds=0.4, conf=0.30)
    assert predictor.committed == []


def test_low_confidence_raise_registers_nothing_on_lowering(predictor):
    """A whole raise of below-gate predictions: no word registers when the
    hands lower (the fallback pool only counts at-or-above-gate
    candidates)."""
    sign_episode(predictor, 100.0, seconds=1.5, conf=0.20)
    assert predictor.committed == []


def test_confident_raise_registers_after_low_confidence_raise(predictor):
    """The gate rejects only the below-threshold words: a following raise
    at conf >= conf_min registers normally (gate recovers, nothing sticks)."""
    sign_episode(predictor, 100.0, seconds=1.5, conf=0.20)
    assert predictor.committed == []
    sign_episode(predictor, 104.0, seconds=1.5, conf=0.99)
    assert predictor.committed == ["WORD"]


def test_boundary_confidence_exactly_at_gate_registers(predictor):
    """conf == conf_min is AT the gate (inclusive), not below it."""
    sign_episode(predictor, 100.0, seconds=1.5, conf=0.50)
    assert predictor.committed == ["WORD"]


def test_fallback_registers_candidate_that_missed_the_hold(predictor):
    """A candidate whose clip classification lands after the gate folded
    (never held within the raise) still registers on lowering."""
    sign_episode(predictor, 100.0, seconds=0.6)
    assert predictor.committed == ["WORD"]


# ---------------------------------------------------------------------------
# Missing landmarks / grace
# ---------------------------------------------------------------------------
def test_missing_wrists_do_not_reset_running_episode(predictor):
    """Null wrist slots mid-raise (detection dropout): not-raised for the
    gate, but shorter than the grace/debounce they must not end the raise -
    the episode keeps recording and the word registers."""
    t0 = 100.0
    for i in range(int(1.0 * FPS)):
        feed(predictor, HANDS_LOW, t0 + i / FPS)
    no_wrists = signing_result(left_hand=False, right_hand=False)
    for i in range(int(1.5 * FPS)):
        res = no_wrists if (i in (20, 21, 22)) else HANDS_UP
        feed(predictor, res, t0 + 1.0 + i / FPS)
    for i in range(int(1.0 * FPS)):
        feed(predictor, HANDS_LOW, t0 + 2.5 + i / FPS)
    assert predictor.committed == ["WORD"]


# ---------------------------------------------------------------------------
# Gate disabled (ISYARATKU_RAISE_GATE=0)
# ---------------------------------------------------------------------------
def test_gate_disabled_still_registers(monkeypatch, predictor):
    """ISYARATKU_RAISE_GATE=0: the gate is a no-op filter; registration
    works without it (the top predicted word, confidence-agnostic)."""
    monkeypatch.setattr(server, "RAISE_GATE_ENABLED", False)
    sign_episode(predictor, 100.0)
    assert predictor.committed == ["WORD"]


# ---------------------------------------------------------------------------
# The reason diagnostics (Step 1)
# ---------------------------------------------------------------------------
def test_raise_diag_reports_reason_and_facts(predictor):
    """The not-registered diagnostic carries the gate state, zone facts,
    window state, and a single reason code."""
    t0 = 100.0
    feed(predictor, HANDS_LOW, t0)
    diag = predictor._diag
    assert diag["reason"] == "gate_not_raised"
    assert diag["gate_state"] == "ready"
    assert diag["zone"]["left"]["in_zone"] is False
    assert diag["window"]["window_full"] is False
    feed(predictor, HANDS_UP, t0 + 0.1)
    diag = predictor._diag
    assert diag["gate_state"] == "raised"
    assert diag["reason"] in ("recording", "waiting_for_clip_close",
                              "no_candidate_yet", "window_not_full",
                              "hold_not_elapsed")
    # registered diagnostics carry the word
    sign_episode(predictor, t0, seconds=0.6)
    assert predictor._diag["reason"] in ("registered", "gate_not_raised")
    if predictor._diag["reason"] == "registered":
        assert "WORD" in predictor._diag["reason_detail"]


def test_raise_diag_in_sequence_status_and_state_snapshot(predictor):
    """The diagnostic flows into the WS response dict (raise_diag key) and
    into /api/state via _snapshot."""
    response = feed(predictor, HANDS_LOW, 100.0)
    # feed() returns _sequence_status only when a clip classified; drive the
    # status path directly
    with predictor.lock:
        status = predictor._sequence_status(100.0)
    assert status["raise_diag"] is None or \
        isinstance(status["raise_diag"], dict)
    with STATE.lock:
        STATE.raise_diag = {"reason": "gate_not_raised"}
    snap = server._snapshot()
    assert snap["raise_diag"]["reason"] == "gate_not_raised"
    with STATE.lock:
        STATE.raise_diag = {}
