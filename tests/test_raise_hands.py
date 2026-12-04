"""Raised-hands gating and one-word-per-raise behavior."""
import numpy as np
import pytest

import server
from conftest import FakeLandmark
from server import STATE


def pose_with_wrists(left_y=0.45, right_y=0.45, left_visible=True,
                     right_visible=True):
    pose = [FakeLandmark(0.5, 0.5, 0.0, 0.1) for _ in range(33)]
    pose[11] = FakeLandmark(0.4, 0.5, 0.0, 0.9)
    pose[12] = FakeLandmark(0.6, 0.5, 0.0, 0.9)
    pose[15] = FakeLandmark(0.4, left_y, 0.0, 0.9) if left_visible else None
    pose[16] = FakeLandmark(0.6, right_y, 0.0, 0.9) if right_visible else None
    return pose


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


def predict_frame(predictor, pose, now):
    with predictor.lock:
        predictor.raise_gate.update(pose, now)
        if not predictor.raise_gate.can_register:
            predictor.hold.hands_left()
    return predictor._infer_and_apply(np.zeros((2, 258), dtype=np.float32), now)


@pytest.mark.parametrize("mode", ["BIM", "ASL"])
def test_raise_register_once_lower_then_raise_registers_again(predictor, mode):
    with STATE.lock:
        STATE.mode = mode
    for now in (1.0, 1.1, 1.2, 1.26):
        predict_frame(predictor, pose_with_wrists(), now)
    assert predictor.committed == ["WORD"]
    assert predictor.raise_gate.state == "registered"

    for now in (1.4, 1.8):
        predict_frame(predictor, pose_with_wrists(), now)
    assert predictor.committed == ["WORD"]

    for now in (2.0, 2.16):
        predict_frame(predictor, pose_with_wrists(0.56, 0.56), now)
    assert predictor.raise_gate.state == "ready"

    for now in (2.2, 2.3, 2.4, 2.46):
        predict_frame(predictor, pose_with_wrists(), now)
    assert predictor.committed == ["WORD", "WORD"]


def test_lowering_before_hold_cancels_registration(predictor):
    predict_frame(predictor, pose_with_wrists(), 1.0)
    predict_frame(predictor, pose_with_wrists(), 1.1)
    predict_frame(predictor, pose_with_wrists(0.56, 0.56), 1.12)
    predict_frame(predictor, pose_with_wrists(0.56, 0.56), 1.28)
    assert predictor.committed == []
    assert predictor.raise_gate.state == "ready"


def test_lowering_jitter_does_not_unlock_until_debounced(predictor):
    gate = predictor.raise_gate
    assert gate.update(pose_with_wrists(), 1.0) == "raised"
    assert gate.register()
    assert gate.update(pose_with_wrists(0.56, 0.56), 1.1) == "registered"
    assert gate.update(pose_with_wrists(0.56, 0.56), 1.24) == "registered"
    assert gate.update(pose_with_wrists(), 1.25) == "registered"
    assert gate.update(pose_with_wrists(0.56, 0.56), 1.3) == "registered"


def test_out_of_view_and_null_slots_are_not_treated_as_raised_or_lowered():
    gate = server.RaiseHandsGate()
    assert gate.update(None, 1.0) == "ready"
    assert gate.update(pose_with_wrists(left_visible=False), 1.1) == "raised"
    assert gate.register()
    assert gate.update(None, 2.0) == "registered"
    assert gate.update(pose_with_wrists(left_visible=False), 2.2) == "registered"

    pose = pose_with_wrists()
    pose[11] = None
    assert server.RaiseHandsGate().update(pose, 3.0) == "ready"


def test_raise_threshold_uses_same_side_pose_wrists_and_margin():
    gate = server.RaiseHandsGate()
    assert gate.update(pose_with_wrists(0.499, 0.55), 1.0) == "ready"
    assert gate.update(pose_with_wrists(0.497, 0.55), 1.1) == "raised"
