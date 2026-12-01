"""Shared fixtures: fake MediaPipe results and synthetic (T,258) clips."""
import gc
import sys
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))


def pytest_collection_finish(session):
    """CPython 3.15 + torch/MediaPipe on Windows: a full (gen-2) GC pass
    running on a TestClient portal thread while native objects from earlier
    imports are mid-finalization triggers an access violation (the same
    native fragility server.py works around for inference threads). After
    collection every test module is imported; settling the heap then and
    freezing it into the permanent generation keeps later GC sweeps away
    from those objects and makes the suite deterministic."""
    gc.collect()
    gc.freeze()


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_call(item):
    """Settle the heap on the MAIN thread around every test.

    Reference cycles created inside a test (TestClient portals, daemon
    translation threads, FastAPI responses) are otherwise collected
    whenever a worker/portal thread happens to allocate enough - and on
    this Windows/Python 3.15 + torch/MediaPipe setup, GC on a non-main
    thread while those native objects are mid-finalization is an access
    violation. Collecting eagerly here keeps every collection on the main
    thread, which is the same thread-affinity rule server.py applies to
    torch inference."""
    gc.collect()
    yield
    gc.collect()


def synth_clip(T, seed=0, pose=True, lh=True, rh=True):
    """(T,258) float64 array shaped like the real dataset (pose 33x4 + 2 hands 21x3)."""
    rng = np.random.default_rng(seed)
    raw = np.zeros((T, 258))
    if pose:
        raw[:, :132] = rng.normal(0, 0.1, (T, 132))
        raw[:, 11 * 4:11 * 4 + 2] = [0.40, 0.30]   # left shoulder (x,y)
        raw[:, 12 * 4:12 * 4 + 2] = [0.60, 0.30]   # right shoulder
    if lh:
        raw[:, 132:195] = rng.normal(0, 0.05, (T, 63))
    if rh:
        raw[:, 195:258] = rng.normal(0, 0.05, (T, 63))
    return raw


class FakeLandmark:
    def __init__(self, x, y, z, visibility=0.9):
        self.x, self.y, self.z, self.visibility = x, y, z, visibility


def fake_hand(wrist_y=0.2):
    """A hand whose wrist sits at (0.5, wrist_y)."""
    return [FakeLandmark(0.5, wrist_y, 0.0)] + [FakeLandmark(0.5, 0.25, 0.0) for _ in range(20)]


def fake_pose():
    """33 landmarks; shoulders at (0.4, 0.5) and (0.6, 0.5) -> width 0.2, threshold 0.76."""
    lms = [FakeLandmark(0.5, 0.5, 0.0, 0.1) for _ in range(33)]
    lms[11] = FakeLandmark(0.4, 0.5, 0.0, 0.9)
    lms[12] = FakeLandmark(0.6, 0.5, 0.0, 0.9)
    return lms


class FakeRes:
    """Mimics mediapipe.tasks.python.vision.HolisticLandmarkerResult."""

    def __init__(self, pose=None, left=None, right=None):
        self.pose_landmarks = pose
        self.left_hand_landmarks = left
        self.right_hand_landmarks = right


@pytest.fixture
def synth():
    return synth_clip
