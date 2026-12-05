"""Signing-zone gating and one-word-per-hand-presence behavior."""
import numpy as np
import pytest

import server
from conftest import FakeLandmark, FakeRes
from server import STATE


def signing_result(left_y=0.65, right_y=0.65, left_hand=True,
                   right_hand=True, hips_visible=True):
    pose = [FakeLandmark(0.5, 0.5, 0.0, 0.1) for _ in range(33)]
    pose[11] = FakeLandmark(0.4, 0.5, 0.0, 0.9)
    pose[12] = FakeLandmark(0.6, 0.5, 0.0, 0.9)
    pose[15] = FakeLandmark(0.4, left_y, 0.0, 0.9)
    pose[16] = FakeLandmark(0.6, right_y, 0.0, 0.9)
    pose[23] = FakeLandmark(0.4, 0.8, 0.0, 0.9) if hips_visible else None
    pose[24] = FakeLandmark(0.6, 0.8, 0.0, 0.9) if hips_visible else None

    def hand(x, y):
        return [FakeLandmark(x, y, 0.0)] + [
            FakeLandmark(x, min(y + 0.01, 1.0), 0.0) for _ in range(20)
        ]

    return FakeRes(
        pose=pose,
        left=hand(0.4, left_y) if left_hand else None,
        right=hand(0.6, right_y) if right_hand else None,
    )


@pytest.fixture
def predictor(monkeypatch):
    class Worker:
        model = object()
        classes = ["WORD"]
        asl_model = object()
        asl_classes = ["WORD"]
        bim_conf_min = 0.5
        asl_conf_min = 0.5

    previous_mode = STATE.mode
    with STATE.lock:
        STATE.mode = "BIM"
    monkeypatch.setattr(server, "_infer_on_main",
                        lambda _run: [("WORD", 0.99)])
    result = server.FramePredictor(Worker())
    yield result
    with STATE.lock:
        STATE.mode = previous_mode


def predict_frame(predictor, result, now):
    # the same gated step feed_frame performs (recognizer fed the RAW
    # hands-raised state; the gate is a commit filter), then the clip
    # classification application (top-1 fixed at ("WORD", 0.99))
    mode = "BIM"
    with STATE.lock:
        mode = STATE.mode
    with predictor.lock:
        clip, done = predictor._process_gated(
            result, np.zeros(258, dtype=np.float32), mode, now, now)
    if clip is not None:
        return predictor._infer_and_apply(clip, now, done)
    if done is not None:
        with predictor.lock:
            return predictor._sequence_status(now, done)
    return None


@pytest.mark.parametrize("mode", ["BIM", "ASL"])
def test_torso_level_hands_register_once_then_rearm_after_hands_leave_zone(
        predictor, mode):
    with STATE.lock:
        STATE.mode = mode
    torso_level = signing_result(left_y=0.65, right_y=0.66)
    assert torso_level.pose_landmarks[15].y > torso_level.pose_landmarks[11].y
    hands_away = signing_result(left_y=0.95, right_y=0.95)

    def sign_episode(t0):
        """2 s of signing then hands leave the zone: the shared recognizer
        opens a clip (3 raised frames), closes it (10 not-raised frames),
        and the finished clip commits exactly ONE word for the episode."""
        for i in range(40):                  # 2 s at 20 fps, hands in zone
            predict_frame(predictor, torso_level, t0 + i * 0.05)
        for i in range(12):                  # closure: hands below the zone
            predict_frame(predictor, hands_away, t0 + 2.0 + i * 0.05)

    sign_episode(1.0)
    assert predictor.committed == ["WORD"]
    assert predictor.raise_gate.state == "registered" or \
        predictor.raise_gate.state == "ready"    # (gate rearms 0.15 s after
    # the hands leave; the exact state depends on the closing frame timing)

    # a second, temporally AFTER episode (the closure tail of episode 1
    # runs to t0+2.55; the next raise must start after it, never overlap
    # it - timestamps are a monotonic client clock)
    sign_episode(4.0)
    assert predictor.committed == ["WORD", "WORD"]


def test_bottom_edge_hands_and_absent_hands_do_not_arm():
    gate = server.RaiseHandsGate()
    assert gate.update(signing_result(left_y=0.95, right_y=0.95,
                                      hips_visible=False), 1.0) == "ready"
    assert gate.update(signing_result(left_hand=False, right_hand=False),
                       1.1) == "ready"


@pytest.mark.parametrize(
    ("left_hand", "right_hand"), [(True, False), (False, True)])
def test_either_single_hand_can_arm(left_hand, right_hand):
    gate = server.RaiseHandsGate()
    result = signing_result(left_hand=left_hand, right_hand=right_hand)
    assert gate.update(result, 1.0) == "raised"


def test_hands_leaving_zone_before_hold_cancels_registration(predictor):
    torso_level = signing_result()
    hands_away = signing_result(left_y=0.95, right_y=0.95)
    predict_frame(predictor, torso_level, 1.0)
    predict_frame(predictor, torso_level, 1.1)
    predict_frame(predictor, hands_away, 1.12)
    predict_frame(predictor, hands_away, 1.28)
    # the raise (1.0 -> 1.12, 0.12 s) is far below the 0.25 s fallback
    # minimum: nothing registers even though the clip still closes and
    # classifies afterwards
    for i in range(30):                       # let the clip close + classify
        predict_frame(predictor, hands_away, 1.3 + i * 0.05)
    assert predictor.committed == []
    assert predictor.raise_gate.state == "ready"


def test_rearm_requires_continuous_inactive_hands_for_debounce():
    gate = server.RaiseHandsGate()
    assert gate.update(signing_result(), 1.0) == "raised"
    assert gate.register()
    hands_away = signing_result(left_y=0.95, right_y=0.95)
    assert gate.update(hands_away, 1.1) == "registered"
    assert gate.update(hands_away, 1.24) == "registered"
    assert gate.update(signing_result(), 1.25) == "registered"
    assert gate.update(hands_away, 1.3) == "registered"
    assert gate.update(hands_away, 1.44) == "registered"
    assert gate.update(hands_away, 1.451) == "ready"


def test_null_or_invalid_observations_cannot_arm_or_unlock():
    gate = server.RaiseHandsGate()
    assert gate.update(None, 1.0) == "ready"
    assert gate.update(signing_result(), 1.05) == "raised"
    # a null observation is not-raised but cannot INSTANTLY end a raise:
    # only LOWER_DEBOUNCE_SECONDS of continuous inactivity does (the
    # one-frame flicker bug the hysteresis fixes). +eps guards the float
    # boundary (1.25-1.1 == 0.1499... in binary).
    assert gate.update(None, 1.1) == "raised"
    assert gate.update(None, 1.1 + server.LOWER_DEBOUNCE_SECONDS + 0.001) == "ready"
    invalid_hand = FakeRes(
        pose=signing_result().pose_landmarks,
        left=[None] * 21,
        right=None,
    )
    assert gate.update(invalid_hand, 1.5) == "ready"
    assert gate.update(signing_result(left_hand=False, right_hand=False),
                       1.6) == "ready"

    assert gate.update(signing_result(), 2.0) == "raised"
    assert gate.register()
    assert gate.update(None, 3.0) == "registered"
    assert gate.update(invalid_hand, 3.2) == "registered"
    assert gate.update(signing_result(left_hand=False, right_hand=False),
                       3.3) == "registered"
    assert gate.update(signing_result(left_hand=False, right_hand=False),
                       3.46) == "ready"


def test_hand_landmarks_use_fallback_boundary_when_hips_are_offscreen():
    gate = server.RaiseHandsGate()
    chest_level = signing_result(left_y=0.85, right_y=0.95,
                                 hips_visible=False)
    assert gate.update(chest_level, 1.0) == "raised"
    assert gate.raised_now


def test_null_hand_wrist_can_use_matching_pose_wrist():
    result = signing_result(left_y=0.65, right_hand=False)
    result.left_hand_landmarks[0] = None
    gate = server.RaiseHandsGate()
    assert gate.update(result, 1.0) == "raised"


def test_hand_must_be_above_visible_hip_level():
    gate = server.RaiseHandsGate()
    at_or_below_hip = signing_result(left_y=0.85, right_y=0.9)
    assert gate.update(at_or_below_hip, 1.0) == "ready"
