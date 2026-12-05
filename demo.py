"""
Live BIM sign recognizer: webcam -> MediaPipe Holistic -> SignNet -> word on screen.

Put this file in the same folder as train.py and the out/ folder (best.pt, labels.json).
Run:  venv/Scripts/python demo.py     Keys: q = quit, c = clear sentence
Uses the MediaPipe Tasks API (HolisticLandmarker, VIDEO mode) with the model file
holistic_landmarker.task (downloaded once from the MediaPipe model storage).s

How it works: while at least one hand is raised, frames are recorded. When hands drop
(or the clip gets too long) the recorded clip is classified as one sign. After a pause
with no signing (SENTENCE_PAUSE seconds) the sentence ends and a new one starts.
Speech: plays pre-generated voice/<word>.mp3 clips (make them once with make_voice.py).
"""
import asyncio
import ctypes
import json
import queue
import re
import sys
import tempfile
import threading
import time
import types
from collections import deque
from pathlib import Path

# Windows Application Control can block matplotlib's compiled helper (kiwisolver), and
# MediaPipe imports matplotlib only for a plotting function this demo never uses.
# So hand MediaPipe an empty stand-in instead (only if the real one fails to load).
try:
    import matplotlib.pyplot  # noqa: F401
except Exception:
    for _name in ("matplotlib", "matplotlib.pyplot"):
        sys.modules[_name] = types.ModuleType(_name)
    sys.modules["matplotlib"].pyplot = sys.modules["matplotlib.pyplot"]

import cv2
import mediapipe as mp
import numpy as np
import torch
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python import vision as mp_vision

from train import SignNet, predict_ready   # same preprocessing as training

import profiling

# The shared recognizer owns the sequence logic (segmentation, sentence
# building, classify): demo.py and the server's stream path run the SAME
# code, fed by different frame sources. Constants stay importable from
# here (tests pin demo.<name>), with recognizer.py as the single source.
from recognizer import (  # noqa: F401  (re-exported; tests pin demo.<name>)
    DEFAULT_CONF_MIN,
    END_FRAMES,
    LOW_CONF,
    MAX_LEN,
    MIN_LEN,
    PRE_ROLL,
    SENTENCE_PAUSE,
    START_FRAMES,
    GestureRecognizer,
    SentenceBuilder,
    SignSegmenter,
    classify,
    clip_name,
)

# ----------------------------------------------------------------------------
# SETTINGS (tune these while testing)
# ----------------------------------------------------------------------------
MODEL_PATH = "out/best.pt"
LABELS_PATH = "out/labels.json"
CAMERA = 0
CONF_MIN = 0.0         # signs below this confidence are dropped. 0 = always keep the most likely
                       # word. Raise it (e.g. 0.15) if random movements turn into words.
LOWER_DEBOUNCE_SECONDS = 0.15
SIGNING_ZONE_MAX_Y = 0.90
GLOSS_HOLD_SECONDS = 0.35    # a BIM/ASL sign registers only after its top-1
                             # prediction stays stable (conf >= conf_min)
                             # for this long (wall-clock, not frame counts)
GLOSS_HOLD_GRACE_SECONDS = 0.1    # brief flicker tolerance inside the hold:
                                 # a prediction dip/change shorter than this
                                 # never resets the hold timer (~1 missed run)
GLOSS_MIN_AGREE = 3          # the same top-1 must also be the prediction in
                             # this many consecutive classifier runs
GLOSS_HOLD_FAST_SECONDS = 0.25   # confidence-aware fast path: when the
                                 # agreeing runs' average confidence is
                                 # >= GLOSS_FAST_CONF the sign may register
                                 # after this (shorter) hold instead
GLOSS_FAST_CONF = 0.85       # average confidence over the agreeing runs that
                             # unlocks the GLOSS_HOLD_FAST_SECONDS fast path
GLOSS_SWITCH_LOCKOUT_SECONDS = 0.2   # after a gloss registers, every
                                     # prediction is ignored for this long:
                                     # the sliding window carries the old
                                     # sign over and can briefly output it
                                     # (or a blend) right after a commit

# the grace must always be shorter than the hold it protects (and shorter
# than the fast hold) - an assertion, not a convention
assert GLOSS_HOLD_GRACE_SECONDS < GLOSS_HOLD_SECONDS, \
    "GLOSS_HOLD_GRACE_SECONDS must be < GLOSS_HOLD_SECONDS"
assert GLOSS_HOLD_GRACE_SECONDS < GLOSS_HOLD_FAST_SECONDS, \
    "GLOSS_HOLD_GRACE_SECONDS must be < GLOSS_HOLD_FAST_SECONDS"
SPEAK_MODE = "word"    # "word": say each word right after it is recognized
                       # "sentence": say all the words of the sentence when the pause ends
                       # "off": no sound
VOICE_DIR = "voice"    # folder of <word>.mp3 clips made by make_voice.py
TASK_MODEL = "holistic_landmarker.task"   # MediaPipe Tasks model for the new API
TRANSLATE_SENTENCES = True   # gloss sequence -> natural Malay sentence via ILMU
                             # GLM 5.3 Flash (offline fallback if unreachable)

mp_holistic = mp_vision.PoseLandmarksConnections     # POSE_LANDMARKS
mp_hand_conn = mp_vision.HandLandmarksConnections.HAND_CONNECTIONS
mp_draw = mp_vision.drawing_utils


# ----------------------------------------------------------------------------
# Landmarks -> the same 258 features as the dataset: pose(33x4) + left hand + right hand
# ----------------------------------------------------------------------------
def extract(res) -> np.ndarray:
    # Tasks API: each field is a flat list of NormalizedLandmark (empty when absent).
    if res.pose_landmarks:
        pose = np.array([[l.x, l.y, l.z, l.visibility] for l in res.pose_landmarks]).ravel()
    else:
        pose = np.zeros(132)

    def hand(h):
        if h:
            return np.array([[l.x, l.y, l.z] for l in h]).ravel()
        return np.zeros(63)

    return np.concatenate([pose, hand(res.left_hand_landmarks), hand(res.right_hand_landmarks)])


def _landmark_point(landmark, visibility_required=False):
    if landmark is None:
        return None
    x, y = getattr(landmark, "x", None), getattr(landmark, "y", None)
    if x is None or y is None or not np.isfinite(x) or not np.isfinite(y):
        return None
    if not 0.0 <= x <= 1.0 or not 0.0 <= y <= 1.0:
        return None
    if visibility_required:
        visibility = getattr(landmark, "visibility", 1.0)
        if visibility is not None and visibility < 0.5:
            return None
    return float(x), float(y)


def _hand_in_signing_zone(pose_landmarks, hand_landmarks, wrist_index):
    """Return (active, known) for a detected hand and its same-side wrist."""
    if hand_landmarks is None or len(hand_landmarks) == 0:
        return False, True
    if len(hand_landmarks) < 21:
        return False, False

    hand_points = [_landmark_point(landmark) for landmark in hand_landmarks]
    if not any(point is not None for point in hand_points):
        return False, False
    wrist = hand_points[0]
    if wrist is None and pose_landmarks and len(pose_landmarks) > wrist_index:
        wrist = _landmark_point(pose_landmarks[wrist_index],
                                visibility_required=True)
    if wrist is None:
        return False, False

    hip_ys = []
    if pose_landmarks:
        for index in (23, 24):
            if len(pose_landmarks) > index:
                hip = _landmark_point(pose_landmarks[index],
                                       visibility_required=True)
                if hip is not None:
                    hip_ys.append(hip[1])
    if hip_ys:
        return wrist[1] < sum(hip_ys) / len(hip_ys), True
    return wrist[1] <= SIGNING_ZONE_MAX_Y, True


def _active_hands(result):
    """Return whether a hand is active and whether both hand slots are known."""
    if result is None:
        return False, False
    pose = getattr(result, "pose_landmarks", None)
    left_active, left_known = _hand_in_signing_zone(
        pose, getattr(result, "left_hand_landmarks", None), 15)
    right_active, right_known = _hand_in_signing_zone(
        pose, getattr(result, "right_hand_landmarks", None), 16)
    return left_active or right_active, left_known and right_known


def hands_raised(res) -> bool:
    active, _ = _active_hands(res)
    return active


def _zone_detail(result):
    """Per-side signing-zone facts for the not-registered diagnostics.

    For each side: whether a hand was detected, which wrist y the zone test
    used, the boundary it was compared against (visible hip line mean, or
    the SIGNING_ZONE_MAX_Y fallback), and whether that wrist is inside the
    zone. in_zone is None when the side's wrist could not be resolved
    (missing/invalid landmarks): not-raised, but not evidence of lowering
    either."""
    detail = {}
    if result is None:
        pose = None
        hands = {"left": None, "right": None}
    else:
        pose = getattr(result, "pose_landmarks", None)
        hands = {"left": getattr(result, "left_hand_landmarks", None),
                 "right": getattr(result, "right_hand_landmarks", None)}
    hip_ys = []
    if pose:
        for index in (23, 24):
            if len(pose) > index:
                hip = _landmark_point(pose[index], visibility_required=True)
                if hip is not None:
                    hip_ys.append(hip[1])
    boundary = (sum(hip_ys) / len(hip_ys)) if hip_ys else (
        SIGNING_ZONE_MAX_Y if result is not None else None)
    for side, hand in hands.items():
        wrist_index = 15 if side == "left" else 16
        y = None
        pose_visible = None
        if pose and len(pose) > wrist_index:
            pw = _landmark_point(pose[wrist_index], visibility_required=True)
            pose_visible = pw is not None
        if hand and len(hand) >= 21 and hand[0] is not None:
            pt = _landmark_point(hand[0])
            if pt is not None:
                y = pt[1]
        if y is None and pose and len(pose) > wrist_index:
            pw = _landmark_point(pose[wrist_index], visibility_required=True)
            if pw is not None:
                y = pw[1]
        detail[side] = {
            "hand_detected": bool(hand),
            "y": None if y is None else round(float(y), 4),
            "boundary": None if boundary is None else round(float(boundary), 4),
            "in_zone": None if (y is None or boundary is None) else y < boundary,
            "pose_wrist_visible": pose_visible,
        }
    return detail


class RaiseHandsGate:
    """One BIM/ASL gloss per signing-zone hand presence (raise episode).

    Hysteresis: entering `raised` needs one active frame (a hand in the
    signing zone). LEAVING `raised` needs the hands to be continuously
    inactive for LOWER_DEBOUNCE_SECONDS AND no open recognition episode
    (hold_open=False - the recognizer is still assembling or classifying
    the raise's clip). A one-frame detection dropout, a null/invalid
    observation, or a boundary flicker therefore never ends the raise, and
    the registration window stays open exactly until the clip's
    classification lands.

    Missing wrists count as not-raised (they can never arm the gate) but
    do not instantly end an open raise: only the debounce does. A
    malformed/None observation cannot arm the gate and cannot unlock the
    `registered` state (rearm needs KNOWN inactive hands, as before).
    """

    def __init__(self):
        self.reset()

    def reset(self):
        self.state = "ready"
        self.raised_now = False
        self.lowered_since = None     # registered-state rearm timer
        self.inactive_since = None    # raised-state exit timer
        self._flip_times = deque()    # state-change timestamps (flips/s)
        self._flips = 0               # total ready<->raised transitions

    def _enter_raised(self, now):
        self.state = "raised"
        self.lowered_since = None
        self.inactive_since = None
        self._count_flip(now)

    def _exit_to_ready(self, now):
        self.state = "ready"
        self.lowered_since = None
        self.inactive_since = None
        self._count_flip(now)

    def _count_flip(self, now):
        self._flips += 1
        self._flip_times.append(now)
        while self._flip_times and now - self._flip_times[0] > 5.0:
            self._flip_times.popleft()

    def update(self, result, now, hold_open=False):
        """One Holistic result. hold_open=True suspends the raised->ready
        exit (the recognizer still has an open clip for this raise)."""
        self.raised_now, known = _active_hands(result)
        if self.state == "ready":
            if self.raised_now:
                self._enter_raised(now)
            return self.state

        if self.raised_now:
            self.inactive_since = None
        elif self.inactive_since is None:
            self.inactive_since = now

        if self.state == "raised":
            left = (self.inactive_since is not None
                    and now - self.inactive_since >= LOWER_DEBOUNCE_SECONDS
                    and not hold_open)
            if left:
                self._exit_to_ready(now)
        elif self.state == "registered":
            if self.raised_now:
                # hands back while still locked: if the lowering that began
                # the rearm already outlasted the debounce (this is a NEW
                # raise, not a spill-over frame of the same one), rearm
                # straight to raised - the second raise registers its own
                # word. A quick flicker back up never unlocks the episode.
                if self.lowered_since is not None \
                        and now - self.lowered_since >= LOWER_DEBOUNCE_SECONDS:
                    self._enter_raised(now)
                else:
                    self.lowered_since = None
            elif known and not hold_open:
                # hold_open guards this fold exactly like the raised exit:
                # a registered raise whose clip is still closing/classifying
                # (a MAX_LEN force-closure opened a fresh clip mid-raise)
                # must not fold, harvest the episode, and let the still-
                # recording clip re-open a fresh one (double registration)
                if self.lowered_since is None:
                    self.lowered_since = now
                elif now - self.lowered_since >= LOWER_DEBOUNCE_SECONDS:
                    self._exit_to_ready(now)
            else:
                self.lowered_since = None
        return self.state

    @property
    def can_register(self):
        return self.state == "raised"

    @property
    def flips_per_second(self):
        """Ready<->raised state flips over the last 5 s (flicker meter)."""
        if not self._flip_times:
            return 0.0
        return round(len(self._flip_times) / 5.0, 2)

    def register(self):
        if self.state != "raised":
            return False
        self.state = "registered"
        self.lowered_since = None
        return True


# Arm-anchored overlay drawing: the SAME MediaPipe draw_landmarks() look
# (red dots, white connections), but hands are anchored to the SAME-SIDE
# pose wrist (15 = left, 16 = right) instead of floating, and the pose
# skeleton is the minimal arm-focused set (nose->shoulder fan, shoulder
# line, arms 11-13-15 / 12-14-16). A hand wrist is never connected to the
# opposite-side shoulder/elbow. Left/right slots are the raw MediaPipe
# anatomical slots (left_hand_landmarks pairs with pose wrist 15) - the
# exact convention the 258-feature training layout uses (verified on the
# validation split: left-hand block sits ~0.08 shoulder-widths from pose
# landmark 15, right-hand block ~0.08 from landmark 16).
_POSE_ARM_EDGES = [
    (0, 11), (0, 12),           # nose -> each shoulder
    (11, 12),                   # shoulder line
    (11, 13), (13, 15),         # left arm
    (12, 14), (14, 16),         # right arm
]


def draw_overlay(frame, res):
    """Draw the arm-focused landmark overlay onto frame (unmirrored; the
    caller mirrors for display AFTER this). Hand landmarks carry no
    visibility, so all 21 points draw; pose points below visibility 0.5
    are skipped, exactly like MediaPipe's draw_landmarks()."""
    pose = res.pose_landmarks
    if pose:
        # index-stable: build a lookup from landmark index -> point
        lm_pts = {i: (l.x, l.y) for i, l in enumerate(pose)
                  if l.visibility is None or l.visibility >= 0.5}
        h, w = frame.shape[:2]
        for a, b in _POSE_ARM_EDGES:
            if a in lm_pts and b in lm_pts:
                cv2.line(frame, (int(lm_pts[a][0] * w), int(lm_pts[a][1] * h)),
                         (int(lm_pts[b][0] * w), int(lm_pts[b][1] * h)),
                         (224, 224, 224), 2)
        for i, (x, y) in lm_pts.items():
            cv2.circle(frame, (int(x * w), int(y * h)), 2, (0, 0, 255), -1)
            cv2.circle(frame, (int(x * w), int(y * h)), 3, (255, 255, 255), 1)

    def hand(h, wrist_idx):
        if not h or not pose:
            return
        # anchor the hand wrist to the same-side pose wrist
        pw = pose[wrist_idx]
        if pw.visibility is None or pw.visibility >= 0.5:
            cv2.line(frame, (int(pw.x * frame.shape[1]), int(pw.y * frame.shape[0])),
                     (int(h[0].x * frame.shape[1]), int(h[0].y * frame.shape[0])),
                     (224, 224, 224), 2)
        pts = [(l.x, l.y) for l in h]
        hp = {i: p for i, p in enumerate(pts)}
        for conn in mp_hand_conn:
            a, b = conn.start, conn.end
            if a in hp and b in hp:
                cv2.line(frame,
                         (int(hp[a][0] * frame.shape[1]), int(hp[a][1] * frame.shape[0])),
                         (int(hp[b][0] * frame.shape[1]), int(hp[b][1] * frame.shape[0])),
                         (224, 224, 224), 2)
        for x, y in pts:
            cv2.circle(frame, (int(x * frame.shape[1]), int(y * frame.shape[0])),
                       2, (0, 0, 255), -1)
            cv2.circle(frame, (int(x * frame.shape[1]), int(y * frame.shape[0])),
                       3, (255, 255, 255), 1)

    hand(res.left_hand_landmarks, 15)
    hand(res.right_hand_landmarks, 16)

class GlossHoldTracker:
    """Wall-clock hold gate for BIM/ASL glosses.

    A gloss registers only when BOTH conditions hold:

    1. the SAME top-1 label has been the top prediction with
       confidence >= conf_min in at least GLOSS_MIN_AGREE consecutive runs
       (the wall-clock condition below remains an independent minimum), AND
    2. GLOSS_HOLD_SECONDS of wall-clock time have passed since the run that
       started the agreeing streak.

    The agreement count makes single-prediction blips impossible to register
    even at very low fps (where one prediction can span the whole hold), and
    the wall-clock floor makes blips impossible at high fps (where three runs
    pass in a few milliseconds).

    Confidence-aware fast path: when the average confidence over the
    agreeing runs is >= GLOSS_FAST_CONF, the sign may register after
    GLOSS_HOLD_FAST_SECONDS of wall-clock time instead of the full
    GLOSS_HOLD_SECONDS. Below that average the normal hold applies.

    Flicker tolerance: a brief interruption - the label changes or the
    confidence dips - shorter than GLOSS_HOLD_GRACE_SECONDS is bridged
    without resetting the streak; a longer one resets it. The grace is
    asserted < hold at import time.

    Transition protection: after a gloss registers, ALL predictions are
    ignored for GLOSS_SWITCH_LOCKOUT_SECONDS - the sliding window carries
    the previous sign over and can briefly output the old sign or a blend
    right after a commit. A genuinely different sign held past the lockout
    registers normally (its own streak + hold). The duplicate-suppression
    cooldown for the same gloss is unchanged.

    Duplicate suppression: after a label registers, the SAME label cannot
    register again until it is RELEASED (a different sign, or the hands
    leaving the frame); a re-registration then needs its own full hold, so
    a sign held for 5 seconds still registers exactly once.
    """

    def __init__(self):
        self.reset()

    def reset(self):
        self.label = None        # label under hold (None = no hold)
        self.since = 0.0         # wall time the agreeing streak started
        self.agree = 0           # consecutive qualifying runs of self.label
        self.conf_sum = 0.0      # confidence sum over the agreeing runs
        self.flicker = None      # wall time a grace-window interruption began
        self.locked = None       # label that already registered (no repeats)
        self.last = None         # last registered label
        self.last_at = 0.0       # wall time it registered
        self.lockout_until = 0.0  # ignore every prediction until this time

    def _release(self):
        """Drop the current hold + flicker; the cooldown (last/last_at)
        survives so a released sign still cannot re-register instantly."""
        self.label = None
        self.since = 0.0
        self.agree = 0
        self.conf_sum = 0.0
        self.flicker = None
        self.locked = None

    def update(self, label, conf, conf_min, now, hold_s=None, grace_s=None,
               fast_s=None):
        """Feed the latest top-1 prediction (hands present, post-inference).
        Returns the registered label, or None while the hold continues.
        Runs inside the caller's lock."""
        hold = GLOSS_HOLD_SECONDS if hold_s is None else hold_s
        grace = GLOSS_HOLD_GRACE_SECONDS if grace_s is None else grace_s
        fast = GLOSS_HOLD_FAST_SECONDS if fast_s is None else fast_s

        if now < self.lockout_until:
            return None          # post-registration carry-over: ignored

        qualifying = label is not None and conf is not None and conf >= conf_min

        if self.flicker is not None:
            if now - self.flicker > grace:
                self._release()           # flicker outlasted the grace
            elif label == self.label and qualifying:
                self.flicker = None       # interruption bridged: hold lives
            else:
                return None               # still inside the grace window
                # NOTE: while the flicker window is open, a DIFFERENT label
                # is treated as the potential new steady sign: if it stays
                # past the grace, the release above restarts the hold from
                # it; if the original label returns in time, the bridge
                # keeps the hold alive. Either way nothing registers here.

        if not qualifying:
            # below the gate (label missing or conf < conf_min): open the
            # grace window; if it outlasts the grace, the hold resets
            if self.flicker is None:
                self.flicker = now
            return None
        if self.flicker is not None:
            # qualifying again while the flicker window is open: the bridge
            # above only fired for the HELD label, so this qualifying label
            # differs - a below-gate dip that ended on a NEW steady sign.
            # If the dip already outlasted the grace the hold was released
            # above; otherwise close the window and treat the new label as
            # the interruption (same handling as a plain label change).
            self.flicker = None

        if self.label is not None and label != self.label:
            if self.flicker is None:
                self.flicker = now        # changed label: grace window opens
            return None

        if self.label is None or label != self.label:
            # a fresh hold starts now (the label switch above is handled by
            # the grace path, so label == self.label here)
            self.label = label
            self.since = now
            self.agree = 1
            self.conf_sum = float(conf)
            return None

        # same qualifying label, no flicker: the streak and clock grow
        self.agree += 1
        self.conf_sum += float(conf)
        if self.agree < GLOSS_MIN_AGREE:
            return None           # not enough consecutive agreeing runs yet
        if now - self.since < hold and not (
                now - self.since >= fast and
                self.conf_sum / self.agree >= GLOSS_FAST_CONF):
            return None

        if self.locked is None and (
                label != self.last or now - self.last_at >= hold):
            self.last = label
            self.last_at = now
            self.locked = label           # once: until released
            # transition protection: swallow the sliding-window carry-over
            self.lockout_until = now + GLOSS_SWITCH_LOCKOUT_SECONDS
            return label
        return None

    def hands_left(self):
        """Hands left the frame: the hold releases immediately (a new hold
        must build from scratch; the cooldown still guards repeats)."""
        self._release()


class Speaker:
    """Plays voice/<word>.mp3 one clip after another in a background thread.
    Uses the Windows built-in media player (MCI), so no extra packages are needed.

    The worker thread exits on a None sentinel (close()), so test suites can
    shut speakers down deterministically instead of leaving daemon threads
    blocked in queue.get() at interpreter shutdown - those lingering MCI
    threads crash the process (access violation) when a later TestClient
    portal thread is garbage-collected."""

    def __init__(self, folder):
        self.folder = Path(folder)
        self.q = queue.Queue()
        self.ok = hasattr(ctypes, "windll") and self.folder.is_dir()
        if not hasattr(ctypes, "windll"):
            print("Speech is only supported on Windows - running silent.")
        elif not self.folder.is_dir():
            print(f"No '{folder}' folder - run make_voice.py first. Running silent.")
        if self.ok:
            self._thread = threading.Thread(target=self._run, daemon=True)
            self._thread.start()

    def close(self, timeout=1.0):
        """Stop the worker thread: sentinel None breaks its queue.get()."""
        if getattr(self, "_thread", None) is not None and self._thread.is_alive():
            self.q.put(None)
            self._thread.join(timeout=timeout)

    def say(self, word):
        if not self.ok:
            return
        path = self.folder / f"{clip_name(word)}.mp3"
        if path.exists():
            self.q.put(str(path.resolve()))
        else:
            print(f"(no audio file for '{word}')")

    def say_file(self, path):
        """Queue an arbitrary audio file (e.g. a synthesized sentence mp3)."""
        if self.ok:
            self.q.put(str(Path(path).resolve()))

    def synthesize(self, sentence, cache_dir=Path(tempfile.gettempdir()) / "bim_tts"):
        """Sentence -> spoken mp3 via edge-tts (ms-MY voice). Returns the file
        path, or None if edge-tts is missing or offline (caller falls back)."""
        if not sentence:
            return None
        try:
            import edge_tts
        except ImportError:
            return None
        key = re.sub(r"[^\w]+", "_", sentence.lower()).strip("_")[:80] or "sentence"
        cache_dir.mkdir(parents=True, exist_ok=True)
        path = cache_dir / f"{key}.mp3"
        if path.exists():                    # repeated sentences are instant
            return path
        try:
            asyncio.run(edge_tts.Communicate(
                sentence, "ms-MY-YasminNeural", rate="-10%").save(str(path)))
            return path
        except Exception as e:
            print(f"(sentence speech offline: {type(e).__name__}: {e})", file=sys.stderr)
            path.unlink(missing_ok=True)
            return None

    def _run(self):
        while True:
            path = self.q.get()
            if path is None:            # close() sentinel: exit, don't play
                break
            self._play_one(path)

    def _play_one(self, path):
        """Play one file. Always closes the alias, and reports MCI failures instead
        of silently dropping the clip (a leaked alias would wedge later playback)."""
        mci = ctypes.windll.winmm.mciSendStringW
        if mci(f'open "{path}" type mpegvideo alias clip', None, 0, None) != 0:
            print(f"(could not play '{path}': MCI open failed)", file=sys.stderr)
        elif mci("play clip wait", None, 0, None) != 0:
            print(f"(could not play '{path}': MCI play failed)", file=sys.stderr)
        mci("close clip", None, 0, None)


class SentenceTranslator:
    """Turns a finished gloss sequence into a natural Malay sentence and speaks
    it, entirely off the frame loop. The demo's main thread only ever calls
    submit(); results appear via the .glosses/.sentence attributes it reads
    when drawing the overlay (a torn read shows a stale line for one frame,
    which is harmless)."""

    def __init__(self, speaker=None, enabled=True):
        self.speaker = speaker
        self.enabled = enabled
        self.glosses = ""        # last completed raw gloss line, e.g. "SAYA SAKIT KEPALA"
        self.sentence = ""       # translated Malay sentence ("" until it arrives)
        self._busy = False       # one in-flight request at a time
        self._lock = threading.Lock()

    def submit(self, words):
        """Dispatch translation of the completed gloss list in a daemon thread.
        Duplicate triggers for the same sequence while one is in flight are ignored."""
        words = list(words or [])
        if not words:
            return
        self.glosses = " ".join(words).upper()
        self.sentence = "Menterjemah..."
        if not self.enabled:
            self.sentence = ""
            return
        with self._lock:
            if self._busy:
                print(f"(translation already running - skipping '{self.glosses}')")
                return
            self._busy = True
        threading.Thread(target=self._translate, args=(words,), daemon=True).start()

    def _translate(self, words):
        try:
            import translator
            sentence = translator.translate(words)
            with self._lock:
                self.sentence = sentence
            if self.speaker and sentence:
                self._speak(words, sentence)
        except Exception as e:              # never let the daemon die loudly
            with self._lock:
                self.sentence = ""
            print(f"(translation thread error: {type(e).__name__}: {e})", file=sys.stderr)
        finally:
            with self._lock:
                self._busy = False

    def _speak(self, words, sentence):
        """Full Malay sentence via edge-tts; if synthesis fails (offline),
        fall back to the pre-made per-word clips."""
        path = self.speaker.synthesize(sentence)
        if path:
            self.speaker.say_file(path)
        else:
            for w in words:
                self.speaker.say(w)


def main():
    labels_file = Path(LABELS_PATH)
    if not labels_file.is_file():
        raise SystemExit(f"Labels file not found: {LABELS_PATH} - run train.py first.")
    meta = json.load(open(LABELS_PATH, encoding="utf-8"))
    classes = meta["classes"]

    model_file = Path(MODEL_PATH)
    if not model_file.is_file():
        raise SystemExit(f"Model file not found: {MODEL_PATH} - run train.py first.")
    model = SignNet(n_classes=len(classes))
    try:
        model.load_state_dict(torch.load(MODEL_PATH, map_location="cpu", weights_only=True))
    except RuntimeError as e:
        raise SystemExit(
            f"{MODEL_PATH} does not match {LABELS_PATH} ({len(classes)} classes): {e}\n"
            "Re-run train.py so best.pt and labels.json come from the same training run."
        ) from e
    model.eval()

    if not Path(TASK_MODEL).is_file():
        raise SystemExit(
            f"MediaPipe task model not found: {TASK_MODEL} - download "
            "holistic_landmarker.task into this folder (see MediaPipe model storage)."
        )

    cap = cv2.VideoCapture(CAMERA, cv2.CAP_DSHOW)   # CAP_DSHOW opens faster on Windows
    if not cap.isOpened():
        raise SystemExit("Could not open the webcam. Try CAMERA = 1, and close other apps using it.")
    cap.set(cv2.CAP_PROP_FPS, 30)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)   # fixed 640x480: 2x cheaper RGB
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)  # conversion + drawing than 1280x720
    cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)      # always grab the freshest frame

    # the SHARED recognizer: the same state machine the server's stream path
    # runs (recognizer.py), fed here by the local webcam at the camera rate.
    rec = GestureRecognizer(conf_min=CONF_MIN)
    seg, builder = rec.seg, rec.builder
    speaker = Speaker(VOICE_DIR) if SPEAK_MODE != "off" else None
    translator_ui = SentenceTranslator(speaker, enabled=TRANSLATE_SENTENCES)
    previous, last_top, last_time = "", [], 0.0
    timestamp_ms = 0

    # Same confidence settings the dataset was extracted with.
    landmarker = mp_vision.HolisticLandmarker.create_from_options(
        mp_vision.HolisticLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=TASK_MODEL),
            running_mode=mp_vision.RunningMode.VIDEO,
        )
    )
    profiling.reset()
    try:
        while cap.isOpened():
            t_read = profiling.start("frame_read")
            ok, frame = cap.read()
            profiling.stop(t_read)
            if not ok:
                break

            # IMPORTANT: feed the UNFLIPPED frame to the model (left/right must not swap).
            t_rgb = profiling.start("bgr2rgb_mp_image")
            mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            profiling.stop(t_rgb)
            timestamp_ms += 33   # ~30 fps; must be strictly increasing
            t_hol = profiling.start("holistic_infer")
            res = landmarker.detect_for_video(mp_img, timestamp_ms)
            profiling.stop(t_hol)

            now = time.time()
            t_ext = profiling.start("extract_segment")
            raised = hands_raised(res)
            clip, done = rec.update(extract(res), raised, now)
            profiling.stop(t_ext)
            if clip is not None:
                t_sign = profiling.start("signnet_infer")
                last_top = classify(model, clip, classes)
                profiling.stop(t_sign)
                last_time = now
                word, conf = last_top[0]
                if rec.commit(last_top, now):
                    if speaker and SPEAK_MODE == "word":
                        speaker.say(word)
                print(f"{len(clip)} frames -> " + ", ".join(f"{w} {c:.2f}" for w, c in last_top))

            if done:
                previous = " ".join(s[0][0] for s in done)
                print("sentence:", previous)
                words = [s[0][0] for s in done]
                translator_ui.submit(words)    # background: translate + speak
                if (not TRANSLATE_SENTENCES) and speaker and SPEAK_MODE == "sentence":
                    for w in words:            # legacy word-by-word speech
                        speaker.say(w)

            # Draw on the frame, then mirror it for display only.
            t_draw = profiling.start("draw_landmarks")
            draw_overlay(frame, res)
            disp = cv2.flip(frame, 1)
            profiling.stop(t_draw)

            if seg.recording:
                status, color = f"RECORDING ({len(seg.clip)} frames)", (0, 0, 255)
            else:
                status, color = ("hands up" if raised else "ready - raise your hands to sign"), (0, 200, 0)
            cv2.putText(disp, status, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, color, 2)

            if last_top and time.time() - last_time < 5:
                word, conf = last_top[0]
                shown = word + ("?" if conf < LOW_CONF else "")
                cv2.putText(disp, f"{shown} ({conf:.0%})", (10, 70), cv2.FONT_HERSHEY_SIMPLEX, 1.1, (255, 255, 0), 3)
                for i, (w, c) in enumerate(last_top):
                    cv2.putText(disp, f"{i + 1}. {w} {c:.0%}", (10, 105 + 25 * i),
                                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)
            if previous:
                cv2.putText(disp, previous, (10, disp.shape[0] - 90),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.7, (180, 180, 180), 2)
            if translator_ui.glosses:
                cv2.putText(disp, f"Gloss: {translator_ui.glosses}", (10, disp.shape[0] - 55),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.7, (200, 200, 200), 2)
            if translator_ui.sentence:
                pending = translator_ui.sentence == "Menterjemah..."
                cv2.putText(disp, f"Ayat: {translator_ui.sentence}", (10, disp.shape[0] - 25),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.9,
                            (0, 180, 255) if pending else (0, 255, 0), 2)
            cv2.putText(disp, builder.text(), (10, disp.shape[0] - 120),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 255), 2)

            t_show = profiling.start("imshow_waitkey")
            cv2.imshow("BIM sign recognizer", disp)
            key = cv2.waitKey(1) & 0xFF
            profiling.stop(t_show)
            profiling.frame_done()
            if key == ord("q"):
                break
            if key == ord("c"):
                builder.signs.clear()
                previous = ""

    finally:
        profiling.report("demo.py")
        landmarker.close()
    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
