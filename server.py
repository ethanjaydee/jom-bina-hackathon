"""
FastAPI bridge between the React (Vite) "IsyaratKu" frontend and the BIM
recognizer.

Serves the built React app (frontend/dist) as an SPA. The /demo page renders
the visitor's webcam in a local mirrored <video> (zero-lag preview) and POSTs
downscaled 320x240 JPEG frames to /api/predict_frame, where demo.py's exact
Python MediaPipe Holistic pipeline (258-keypoint extraction) + SignNet +
SentenceBuilder run entirely server-side - the browser never runs any ML.
A local-webcam worker (same pipeline on the server's own camera) remains
available for desktop mode.

Run:  cd frontend && npm install && npm run build   (once)
      venv/Scripts/python -m uvicorn server:app --host 0.0.0.0 --port 8000
(keep demo.py closed - only one process can claim the webcam.)

Development: `npm run dev` in frontend/ serves the app on :5173 with /api and
/video_feed proxied to this server, so no rebuild is needed per change.
"""
import asyncio
import base64
import io
import json
import os
import sys
import threading
import time
import traceback
from collections import OrderedDict, deque
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
import torch
from fastapi import FastAPI, File, Form, UploadFile, WebSocket
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python import vision as mp_vision
from pydantic import BaseModel

import translator
import profiling
# GLOSS_* constants are re-exported (unused in-file) because the tests pin
# them as server.<name> to prove the JS mirror stays in sync.
from demo import (GLOSS_FAST_CONF, GLOSS_HOLD_FAST_SECONDS,  # noqa: F401
                  GLOSS_HOLD_GRACE_SECONDS, GLOSS_HOLD_SECONDS,  # noqa: F401
                  GLOSS_MIN_AGREE, GLOSS_SWITCH_LOCKOUT_SECONDS,  # noqa: F401
                  TASK_MODEL,
                  GlossHoldTracker, SignSegmenter, SentenceBuilder, classify,
                  draw_overlay, extract, hands_raised, mp_draw, mp_hand_conn)
from train import SignNet, normalize as normalize_258, resample
from train_asl import ASLDataset  # noqa: F401  (kept importable for tests)
from train_spell import SpellMLP

MODEL_PATH = "out/best.pt"
LABELS_PATH = "out/labels.json"
ASL_MODEL_PATH = "out/asl_best.pt"
ASL_LABELS_PATH = "out/asl_labels.json"
SPELL_MODEL_PATH = "out/spell_best.pt"
SPELL_LABELS_PATH = "out/spell_labels.json"
HAND_TASK_MODEL = "hand_landmarker.task"   # MediaPipe Hands model for Spell mode

# Fast-path detection size (w, h) for both /api/predict_frame and the
# WS /ws/stream worker: every decoded frame is resized to 256x192
# (cv2.INTER_LINEAR) before Holistic. MediaPipe's internal palm/pose
# detectors run at their own low native resolutions regardless of input
# size, and landmark output is NORMALIZED, so keypoint parity with
# demo.py is preserved while decode + upload get ~4x cheaper.
STREAM_INFER_W = 256
STREAM_INFER_H = 192
STREAM_INFER_SIZE = (STREAM_INFER_W, STREAM_INFER_H)

# Cap ATen's intra-op pool: SignNet inference is small (30x351 tensors), so
# the default one-thread-per-core pool costs more in scheduler contention
# than it saves (measured: classify p95 15.8 -> 15.2 ms, concurrent Holistic
# p95 37.5 -> 34.3 ms with MediaPipe's XNNPACK pool running alongside).
# Must be set before the first model load.
torch.set_num_threads(int(os.getenv("ISYARATKU_TORCH_THREADS", "2")))

# Minimum live confidence for a word/letter to be committed into the gloss
# strip. Calibrated against the trained models' validation confidence
# distributions (BIM val mean ~0.86, ASL val mean ~0.52, Spell val mean
# ~0.97); out/labels.json / asl_labels.json / spell_labels.json may override
# with their own calibrated "conf_min" value.
CONF_MIN_BIM = 0.50
CONF_MIN_ASL = 0.50
CONF_MIN_SPELL = 0.60


def _labels_conf_min(labels_path, default):
    """Read a calibrated conf_min override from a labels.json, if present.
    Returns the default when the file or key is missing or malformed."""
    try:
        meta = json.loads(Path(labels_path).read_text(encoding="utf-8"))
        return float(meta.get("conf_min", default))
    except Exception:
        return default

# "browser" = frames come from the visitor's webcam via WebSocket (cloud
# deployment); default (unset/anything else) = server-local webcam.
FRAME_SOURCE = os.getenv("ISYARATKU_FRAME_SOURCE", "local").lower()

app = FastAPI(title="IsyaratKu")


# ----------------------------------------------------------------------------
# Cross-origin isolation (COOP + COEP) for the on-device pipeline
# ----------------------------------------------------------------------------
# onnxruntime-web's WASM backend multi-threading needs SharedArrayBuffer,
# which the browser only exposes to cross-origin-isolated documents. Every
# asset this app loads is same-origin (self-hosted models/wasm under
# /models and /mediapipe; the Google Fonts CSS in index.html is
# crossorigin-anonymous), so require-corp does not break anything.
#
# Step-2 measurement result (see CLAUDE.md "Session 3"): COI is NOT needed
# for performance - single-threaded WASM measured 6.7 ms for SignNet vs
# 20.2 ms on WebGPU - and on some browser/GPU-driver combos isolation
# changes the WebGL/ANGLE context path that MediaPipe's GPU delegate rides
# (the 2-3 fps symptom). COI is therefore DISABLED by default; opt back in
# with ?coi=1 (per-request) or ISYARATKU_COI=1 (env, whole process).
def _coi_enabled(request) -> bool:
    if os.getenv("ISYARATKU_COI", "").lower() in ("1", "true", "yes"):
        return True
    return "coi" in request.query_params and request.query_params["coi"] not in ("0", "false")


@app.middleware("http")
async def _cross_origin_isolation_headers(request, call_next):
    response = await call_next(request)
    if _coi_enabled(request):
        response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
        response.headers["Cross-Origin-Embedder-Policy"] = "require-corp"
    return response


# ----------------------------------------------------------------------------
# Shared state (written by the camera thread, read by the endpoints)
# ----------------------------------------------------------------------------
class AppState:
    def __init__(self):
        self.lock = threading.Lock()
        self.glosses = []            # raw glosses of the current sentence
        self.current_sign = None     # (gloss, confidence) of the last classified clip
        self.status = "idle"         # idle | detecting | translating | ready
        self.malay_sentence = ""     # last translated sentence
        self.translation_source = ""  # ilmu | fallback | ""
        self.sentence_id = 0         # increments on every new translated sentence
        self.frame_jpeg = None       # last annotated frame, as JPEG bytes
        self.frame_id = 0            # monotonic counter, bumped per frame
        self.frame_event = threading.Event()  # set whenever a frame lands
        self.translating = False     # a translation request is in flight
        self.mode = "BIM"            # recognition mode: BIM | ASL | SPELL (UI toggle)
        self.spelled_word = ""       # live fingerspelling buffer (Spell mode)
        self.spell_letter = None     # (letter, confidence) currently held under the hand
        self.landmarks = None        # last landmarks JSON snapshot for canvas overlays
        self.latest_pred_seq = 0     # highest /api/predict seq applied


STATE = AppState()


def _snapshot():
    with STATE.lock:
        return {
            "glosses": list(STATE.glosses),
            "current_sign": dict(zip(("gloss", "confidence"), STATE.current_sign))
            if STATE.current_sign else None,
            "status": STATE.status,
            "malay_sentence": STATE.malay_sentence,
            "translation_source": STATE.translation_source,
            "sentence_id": STATE.sentence_id,
            "mode": STATE.mode,
            "spelled_word": STATE.spelled_word,
            "spell_letter": dict(zip(("letter", "confidence"), STATE.spell_letter))
            if STATE.spell_letter else None,
            "landmarks": STATE.landmarks,
        }


def _publish_frame(jpeg):
    """Store the latest annotated JPEG (or None on teardown) and wake any
    /video_feed reader waiting for it. Always called under STATE.lock held by
    the caller; signals via the monotonic frame_id + frame_event."""
    STATE.frame_jpeg = jpeg
    STATE.frame_id += 1
    STATE.frame_event.set()


def _clear_frame():
    """Drop the current frame (camera stopped); waiters see frame_jpeg=None."""
    _publish_frame(None)


def _publish_landmarks(landmarks):
    """Store the last landmark snapshot (or None on teardown) for the /demo
    canvas overlay. Always called under STATE.lock held by the caller."""
    STATE.landmarks = landmarks


# Same visibility cutoff MediaPipe's draw_landmarks() applies before drawing
# (demo.py's look): pose landmarks below it are not drawn at all.
_LM_VISIBILITY_THRESHOLD = 0.5


def _pack_landmarks(lms):
    """Landmark list -> fresh [[x, y], ...] (normalized, rounded). Reads the
    result immutably and allocates a new list, so one frame's landmarks can
    never overwrite another mid-read.

    Visibility gate: landmarks with visibility < 0.5 become null (None)
    placeholders, matching demo.py's draw_landmarks() behavior of not
    drawing them (hand landmarks carry no visibility and always pass).
    IMPORTANT: dropped points stay as null slots so the list INDEX still
    equals the landmark INDEX - the client connects landmarks by index
    (arm 11-13-15 / 12-14-16), and any compaction would shift indices and
    connect a wrist to the wrong joint (the left/right overlay bug)."""
    if not lms:
        return []
    return [[round(l.x, 4), round(l.y, 4)]
            if getattr(l, "visibility", None) is None
            or l.visibility >= _LM_VISIBILITY_THRESHOLD else None
            for l in lms]


def _landmarks_json(res, frame):
    """HolisticLandmarkerResult -> compact overlay JSON (normalized coords).
    Pure function: returns a fresh structure every call."""
    return {
        "pose": _pack_landmarks(res.pose_landmarks),
        "left_hand": _pack_landmarks(res.left_hand_landmarks),
        "right_hand": _pack_landmarks(res.right_hand_landmarks),
        "width": frame.shape[1], "height": frame.shape[0],
    }


def _landmarks_from_keypoints(kp):
    """Browser-side 258-float keypoint vector -> overlay JSON, the inverse of
    demo.py extract(): pose 33x(x,y,z,vis) + left hand 21x(x,y,z) + right hand
    21x(x,y,z). Missing hands (all zeros) map to empty lists so the overlay
    draws nothing for them, exactly like the server-side detector's output.
    Pose landmarks keep index-stable null slots (see _pack_landmarks)."""
    kp = np.asarray(kp, dtype=np.float32).ravel()
    pose = kp[:132].reshape(-1, 4)
    pose_present = bool(np.abs(pose).sum() > 1e-6)
    lh = kp[132:195].reshape(-1, 3)
    rh = kp[195:258].reshape(-1, 3)

    def _hand(h):
        return [[round(float(x), 4), round(float(y), 4)]
                for x, y, _z in h] if float(np.abs(h).sum()) > 1e-6 else []

    return {
        "pose": [[round(float(x), 4), round(float(y), 4)]
                 if v >= _LM_VISIBILITY_THRESHOLD else None
                 for x, y, _, v in pose] if pose_present else [],
        "left_hand": _hand(lh),
        "right_hand": _hand(rh),
    }


# ----------------------------------------------------------------------------
# Translation (runs on the calling thread's request, but off the camera thread)
# ----------------------------------------------------------------------------
def _run_translation(glosses, source_lang="bim"):
    """Translate glosses -> Malay sentence and publish the result. Thread-safe.

    source_lang: "bim" (BIM glosses, Malay keywords) or "asl" (ASL glosses,
    English keywords). Never raises: any failure (network, API error) leaves
    state consistent and simply produces no new sentence.
    """
    with STATE.lock:
        if STATE.translating:
            return False
        STATE.translating = True
        STATE.status = "translating"
    try:
        used_key = bool(translator.ILMU_API_KEY)
        try:
            sentence = translator.translate(glosses, source_lang=source_lang)
        except Exception as e:
            print(f"translation error: {type(e).__name__}: {e}", file=sys.stderr)
            sentence = translator.offline_fallback(glosses)
        source = "ilmu" if used_key and sentence != translator.offline_fallback(glosses) \
            else "fallback"
        with STATE.lock:
            STATE.malay_sentence = sentence
            STATE.translation_source = source
            STATE.sentence_id += 1
            STATE.status = "ready"
        return True
    finally:
        with STATE.lock:
            STATE.translating = False


# ----------------------------------------------------------------------------
# Background camera + inference worker
# ----------------------------------------------------------------------------
# torch 2.14/cu130 + Python 3.15 on Windows segfaults (native access violation
# in ATen) whenever model() inference runs on a NON-MAIN thread - with or
# without MediaPipe in play (verified empirically: MediaPipe Holistic on a
# worker thread is safe, torch model() on the same thread is SIGSEGV).
# Inference is therefore funneled to the main thread (uvicorn's event loop)
# via run_coroutine_threadsafe; the camera/stream workers only feed it clips.
MAIN_LOOP = None            # the running asyncio loop, set at startup
MAIN_LOOP_IS_MAIN = False   # True when MAIN_LOOP runs on the process main thread


def _run_model_on_main(fn, timeout=5.0):
    """Run a torch inference closure fn on the process MAIN thread.

    Rules (all native-crash avoidances):
      * already on the main thread -> run it directly;
      * MAIN_LOOP alive AND running on the main thread ->
        run_coroutine_threadsafe + bounded wait;
      * anything else (no loop, dead loop, TestClient portal loop whose
        thread is NOT the main thread) -> SKIP the inference (None): a
        skipped prediction degrades one frame, a model() call on a
        non-main thread kills the whole process.
    """
    if threading.current_thread() is threading.main_thread():
        with torch.inference_mode():
            return fn()
    loop = MAIN_LOOP
    if loop is None or loop.is_closed() or not MAIN_LOOP_IS_MAIN:
        return None

    async def _task():
        with torch.inference_mode():
            return fn()

    fut = asyncio.run_coroutine_threadsafe(_task(), loop)
    try:
        return fut.result(timeout)
    except Exception:
        return None


def _classify_on_main(model, clip, classes, timeout=5.0):
    """Run classify() on the main thread and block for the result.

    Falls back to direct (camera-thread) inference if the loop is gone, so a
    dead loop degrades latency instead of killing recognition entirely."""
    loop = MAIN_LOOP
    if loop is None or loop.is_closed():
        return classify(model, clip, classes)
    fut = asyncio.run_coroutine_threadsafe(
        _classify_task(model, clip, classes), loop)
    return fut.result(timeout)


async def _classify_task(model, clip, classes):
    # run_in_executor(None) schedules onto the loop's default ThreadPool...
    # which is a non-main thread. Call it INLINE on the loop thread instead.
    return classify(model, clip, classes)


def _infer_on_main(fn, timeout=5.0):
    """Inference-closure funnel shared by FramePredictor (HTTP + WS paths)
    and StreamPredictor: main thread -> direct; live main-thread loop ->
    run_coroutine_threadsafe; otherwise SKIP (never crash the process by
    running torch on a non-main thread)."""
    return _run_model_on_main(fn, timeout=timeout)


# ----------------------------------------------------------------------------
# ASL word classification (out/asl_best.pt: (T,258) -> gloss, 30-frame input)
# ----------------------------------------------------------------------------
@torch.no_grad()
def classify_asl(model, clip, classes, fixed_len=30):
    """Same contract as demo.classify but for the ASL model: raw (T,258) ->
    top-3 (gloss, confidence), using the ASL model's 30-frame resampling."""
    raw = clip if isinstance(clip, np.ndarray) else np.asarray(clip)
    x = resample(normalize_258(raw.astype(np.float32)), fixed_len)
    probs = torch.softmax(model(torch.from_numpy(x)[None]), 1)[0]
    top = torch.topk(probs, min(3, len(classes)))
    return [(classes[int(i)], float(v)) for v, i in zip(top.values, top.indices)]


def _classify_asl_on_main(model, clip, classes, timeout=5.0):
    """ASL twin of _classify_on_main: run on the main thread, block for it."""
    loop = MAIN_LOOP
    if loop is None or loop.is_closed():
        return classify_asl(model, clip, classes)
    fut = asyncio.run_coroutine_threadsafe(
        _classify_task(model, clip, classes), loop)
    try:
        return fut.result(timeout)
    except Exception:
        return classify_asl(model, clip, classes)   # degrade to direct inference


def _classify_spell_on_main(model, letters, vec63, timeout=5.0):
    """Spell-mode classification on the main thread (same Windows-crash
    avoidance as the other inference funnels)."""
    loop = MAIN_LOOP
    if loop is None or loop.is_closed():
        return classify_spell(model, letters, vec63)
    fut = asyncio.run_coroutine_threadsafe(
        _classify_spell_task(model, letters, vec63), loop)
    try:
        return fut.result(timeout)
    except Exception:
        return classify_spell(model, letters, vec63)


async def _classify_spell_task(model, letters, vec63):
    return classify_spell(model, letters, vec63)


def _dispatch_sentence(done, source_lang="bim"):
    """Translate a finished sign sequence off the camera thread. `done` is
    SentenceBuilder.check()'s return (list of per-sign top-3 candidates)."""
    if not done:
        return
    words = [s[0][0] for s in done]
    threading.Thread(target=_run_translation, args=(words,),
                     kwargs={"source_lang": source_lang}, daemon=True).start()


# ----------------------------------------------------------------------------
# Spell (fingerspelling) classification + dwell logic
# ----------------------------------------------------------------------------
@torch.no_grad()
def classify_spell(model, letters, vec63):
    """(63,) wrist-relative landmarks -> (letter, confidence)."""
    x = torch.from_numpy(np.asarray(vec63, dtype=np.float32))[None]
    probs = torch.softmax(model(x), 1)[0]
    conf, idx = probs.max(0)
    return letters[int(idx)], float(conf)


def normalize_hand63(lms) -> np.ndarray:
    """21 MediaPipe hand landmarks -> (63,) float32, wrist-relative and
    palm-scaled. IDENTICAL to the prepare_spell.py training normalization, so
    live inference sees the same feature space (the wrist landmark 0 is the
    origin; the scale is the mean wrist->knuckle distance of landmarks
    1, 5, 9, 13, 17)."""
    pts = np.array([[l.x, l.y, l.z] for l in lms], dtype=np.float32)
    wrist = pts[0]
    rel = pts - wrist
    knuckles = pts[[1, 5, 9, 13, 17]]
    scale = float(np.linalg.norm(knuckles - wrist, axis=1).mean())
    if scale < 1e-6:
        return None
    return (rel / scale).ravel().astype(np.float32)


class SpellTracker:
    """Dwell/hold timer + duplicate cooldown for fingerspelling.

    A letter appends to the spelled-word buffer only after being held steady
    for DWELL_S seconds; the same letter cannot append again until the hand
    leaves (or a different letter appears) for COOLDOWN_S seconds. A long
    hands-down pause auto-commits the word into the sentence gloss list.
    """

    DWELL_S = 1.0        # steady hold before the letter is appended
    COOLDOWN_S = 0.6     # same-letter re-entry guard
    AUTO_COMMIT_S = 2.5  # hands-down pause that commits the word

    def __init__(self):
        self.candidate = None       # (letter, conf) currently under hold
        self.candidate_since = 0.0
        self.last_letter = None     # last appended letter (duplicate guard)
        self.last_append_at = 0.0
        self.word = []              # letters of the live spelled word
        self.last_activity = time.time()

    def reset(self):
        self.candidate = None
        self.candidate_since = 0.0
        self.last_letter = None
        self.last_append_at = 0.0
        self.word = []
        self.last_activity = time.time()

    def update(self, letter, conf, hand_up, now, conf_min=0.6):
        """Feed one frame. Returns "appended" | "committed" (word) | None."""
        if letter and hand_up and conf >= conf_min:
            self.last_activity = now
            if self.candidate and self.candidate[0] == letter:
                if now - self.candidate_since >= self.DWELL_S and \
                        (letter != self.last_letter or
                         now - self.last_append_at >= self.COOLDOWN_S + self.DWELL_S):
                    self.word.append(letter)
                    self.last_letter = letter
                    self.last_append_at = now
                    self.candidate_since = now      # re-arm the dwell timer
                    return "appended"
            else:
                self.candidate = (letter, conf)
                self.candidate_since = now
            return None
        # hand down / low confidence: candidate resets
        self.candidate = None
        if self.word and now - self.last_activity >= self.AUTO_COMMIT_S:
            word = "".join(self.word)
            self.reset()
            return ("committed", word)
        return None

    @property
    def text(self):
        return "".join(self.word)


# ----------------------------------------------------------------------------
# Server-side frame recognition (POST /api/predict_frame)
# ----------------------------------------------------------------------------
# The browser POSTs raw JPEG frames from the visitor's webcam (multipart
# form-data, 320x240, ~12-15 FPS, inFlight-gated + monotonic seq). THIS class
# runs demo.py's EXACT Python MediaPipe Holistic setup (same
# HolisticLandmarker, VIDEO running mode, monotonic millisecond timestamps)
# and the same 258-keypoint extract() on every frame, so live keypoints match
# the training distribution of out/best.pt / asl_best.pt / spell_best.pt
# 100% - the browser no longer runs any MediaPipe code at all.
class FramePredictor:
    """JPEG frame -> Python Holistic landmarks -> 258-keypoint sliding buffer
    -> SignNet / ASL / Spell inference.

    Thread safety: one global instance behind a lock (FastAPI serves the
    endpoint on the main/event-loop thread, but tests may call feed()
    directly from other threads).

    Sequence buffers (per mode):
      * BIM / ASL: a 30-frame sliding window; the hand-present span is
        resampled to the model's fixed length exactly like
        KeypointPredictor (inference every frame once 6 hand-active
        frames are buffered, wall-clock hold gate with 3-run agreement
        before a gloss commits, 1.6s hands-away pause ends the sentence).
      * Spell: demo.py's exact normalize_hand63() (wrist-relative,
        palm-scaled) is applied to the Holistic hand landmarks and fed to the
        dwell/commit SpellTracker.
    """

    MIN_ACTIVE_FRAMES = 6      # hand frames before first inference (~0.1s at
                               # 60 FPS: the reading appears mid-sign, not
                               # after it)
    INFER_EVERY = 1            # run the model on EVERY incoming frame - the
                               # fast 256x192 path + 1-slot worker keep the
                               # per-frame cost far below one frame interval,
                               # so the live reading tracks the hands at full
                               # streaming rate
    BUFFER_MAXLEN = 120        # ~2s at 60 FPS; the active span decides length
    FIXED_LEN = 30             # (30,258) resample target (ASL contract;
                               # classify() resamples BIM to 64 internally)
    CONSISTENT_NEEDED = 2      # legacy constant, kept for API compat: the
                               # wall-clock hold gate (GlossHoldTracker) is
                               # what commits a word now
    GLOSS_HOLD_S = GLOSS_HOLD_SECONDS        # 0.35s stable hold to register
    GLOSS_HOLD_GRACE_S = GLOSS_HOLD_GRACE_SECONDS  # 0.1s flicker tolerance
    PAUSE_S = 1.6              # hands-away pause that ends the sentence

    def __init__(self, worker):
        self.worker = worker
        self.lock = threading.RLock()   # guards the landmarker + all buffers
        # serializes torch inference between HTTP/WS feeders WITHOUT ever
        # being taken on the event-loop thread (see feed()'s lock discipline)
        self.infer_lock = threading.Lock()
        self.landmarker = None          # created lazily on the main thread
        self.ts_ms = 0                  # HolisticLandmarker VIDEO-mode clock
        self.landmarker_size = None     # (h, w) the live graph was built for
        # pre-allocated (30, 258) ring: clips of up to FIXED_LEN frames are
        # assembled into this buffer (zero per-frame allocation) before
        # every PyTorch prediction
        self.ring = np.zeros((self.FIXED_LEN, 258), dtype=np.float32)
        self.reset_buffers()

    # -- lifecycle ----------------------------------------------------------

    def reset_buffers(self):
        """Empty every sequence buffer (camera restart / mode switch)."""
        self.buffer = deque(maxlen=self.BUFFER_MAXLEN)
        self.active = 0        # frames with a visible hand, since last reset
        self.frame_count = 0   # frames since the last inference
        self.last_top = None   # (sign, conf) of the last model output
        self.hold = GlossHoldTracker()   # wall-clock gloss hold gate
        self.committed = []    # words committed to the current sentence
        self.last_hands_at = None   # wall time of the last hand-present frame
        self.spell = SpellTracker()
        self._pending_done = None   # sentence finished by _buffer_frame

    def _close_landmarker(self):
        """Tear down the Holistic graph (dimension change / dead graph)."""
        if self.landmarker is not None:
            try:
                self.landmarker.close()
            except Exception:
                pass
            self.landmarker = None
        self.landmarker_size = None
        self.ts_ms = 0        # fresh graph -> fresh monotonic clock

    def _get_landmarker(self):
        """The demo.py HolisticLandmarker (VIDEO mode), created lazily on the
        calling thread so the heavy native model only loads when a frame
        actually arrives. Returns None when the task model file is missing."""
        if self.landmarker is None:
            if not Path(TASK_MODEL).is_file():
                return None
            # exact demo.py setup: HolisticLandmarker, VIDEO running mode,
            # base_options with the same holistic_landmarker.task asset
            self.landmarker = mp_vision.HolisticLandmarker.create_from_options(
                mp_vision.HolisticLandmarkerOptions(
                    base_options=BaseOptions(model_asset_path=TASK_MODEL),
                    running_mode=mp_vision.RunningMode.VIDEO,
                )
            )
        return self.landmarker

    # -- per-frame pipeline ---------------------------------------------------

    def _detect(self, frame_bgr):
        """Run demo.py's exact Holistic detection on one BGR frame.

        IMPORTANT (same contract as demo.py): the UNFLIPPED frame is fed to
        the model - the browser preview is mirrored for display only, and the
        JPEG it uploads is unmirrored, so left/right never swap. Timestamps
        are a strictly increasing millisecond clock, like demo.py's.

        The VIDEO-mode graph requires CONSTANT frame dimensions (its
        SegmentationSmoothingCalculator checkpoints the previous mask): a
        size change mid-stream poisons the graph permanently ("Graph has
        errors"). Two guards keep it alive:
          * a dimension change closes and rebuilds the graph BEFORE detect;
          * any detection error closes it too, so the NEXT frame starts a
            fresh graph instead of failing forever.
        Returns None while no graph can serve this frame (task model
        missing, or the graph is being rebuilt this frame)."""
        h, w = frame_bgr.shape[:2]
        if self.landmarker is not None and self.landmarker_size != (h, w):
            self._close_landmarker()
        landmarker = self._get_landmarker()
        if landmarker is None:
            return None
        # cvtColor allocates a fresh RGB array: mark it read-only so
        # MediaPipe never makes an additional defensive copy of the pixels.
        t_rgb = profiling.start("bgr2rgb_mp_image")
        rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        rgb.flags.writeable = False
        mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        profiling.stop(t_rgb)
        self.ts_ms += 33
        t_hol = profiling.start("holistic_infer")
        try:
            res = landmarker.detect_for_video(mp_img, self.ts_ms)
            self.landmarker_size = (h, w)
            profiling.stop(t_hol)
            return res
        except Exception as e:
            profiling.stop(t_hol)
            print(f"frame predictor: holistic detection failed - rebuilding "
                  f"graph ({type(e).__name__}: {e})", file=sys.stderr,
                  flush=True)
            self._close_landmarker()
            return None

    @staticmethod
    def _hands_present(kp: np.ndarray) -> bool:
        lh = kp[132:195]
        rh = kp[195:258]
        return bool(np.abs(lh).sum() > 1e-6 or np.abs(rh).sum() > 1e-6)

    def _active_clip(self):
        """The contiguous hand-present span of the buffer, as (T,258)
        float32. Frames without hands are dropped so resting frames never
        dilute the sign motion, matching SignSegmenter's trim behavior.
        The span is copied into the pre-allocated self.ring (top rows, a
        fixed (30, 258) buffer) so the PyTorch tensor is built from a
        stable allocation with zero per-frame churn."""
        frames = [f for f in self.buffer if self._hands_present(f)]
        n = len(frames)
        if n < 2:
            return None
        if n > self.FIXED_LEN:
            frames = frames[-self.FIXED_LEN:]   # newest FIXED_LEN frames
            n = self.FIXED_LEN
        self.ring[:n] = frames
        return self.ring[:n]

    def _mode(self):
        with STATE.lock:
            return STATE.mode

    def feed(self, jpeg_bytes, now=None):
        """One uploaded JPEG frame. Returns the response dict (ok=False on a
        decode/detection failure). Never raises: a bad frame degrades to a
        no-op so the browser loop keeps streaming."""
        try:
            t_dec = profiling.start("request_jpeg_decode")
            frame = cv2.imdecode(np.frombuffer(jpeg_bytes, np.uint8),
                                 cv2.IMREAD_COLOR)
            profiling.stop(t_dec)
        except Exception:
            frame = None
        if frame is None or frame.size == 0:
            return {"ok": False, "error": "undecodable JPEG"}
        return self.feed_frame(frame, now=now)

    def feed_frame(self, frame, now=None):
        """One decoded BGR frame (the StreamPredictor worker calls this with
        the 256x192 downscaled frame; HTTP feeders go through feed()).

        Lock discipline: self.lock is held ONLY around MediaPipe detection
        and buffer mutation. The PyTorch funnel (_infer_on_main) blocks on
        the main/event-loop thread, so holding self.lock across it would
        stall every event-loop caller of /api/mode or /api/start for the
        full funnel timeout. Inference therefore runs OUTSIDE self.lock
        (serialized between feeders by self.infer_lock, which the event
        loop never takes)."""
        now = time.time() if now is None else now
        try:
            with self.lock:
                t_hol = profiling.start("holistic_total_locked")
                res = self._detect(frame)
                profiling.stop(t_hol)
                if res is None:
                    # graph missing/rebuilding THIS frame only: transient,
                    # the next frame gets a fresh graph
                    return {"ok": True, "transient": True,
                            "raw_top_sign": self.last_top[0] if self.last_top else None,
                            "raw_confidence": self.last_top[1] if self.last_top else 0.0,
                            "glosses": list(self.committed),
                            "sentence_done": None,
                            "hands_present": False}
                mode = self._mode()

                # 2D landmark snapshot for the /demo overlay canvas (no ML in
                # the browser: the client just draws these points). The
                # mirror is zero-copy (np.ndarray.view) and never handed to
                # MediaPipe: demo.py's contract feeds the UNFLIPPED frame.
                landmarks = _landmarks_json(res, frame)

                if mode == "SPELL" and self.worker.spell_model is not None:
                    # spell: torch runs outside self.lock (see below)
                    lms = res.left_hand_landmarks or res.right_hand_landmarks
                    spell_vec = normalize_hand63(lms) if lms else None
                    is_spell = True
                    clip = None
                else:
                    is_spell = False
                    spell_vec = None
                    t_ext = profiling.start("extract_segment")
                    self._buffer_frame(extract(res), now)
                    profiling.stop(t_ext)
                    infer = (self.frame_count >= self.INFER_EVERY and
                             self.active >= self.MIN_ACTIVE_FRAMES)
                    clip = None
                    if infer:
                        self.frame_count = 0
                        clip = self._active_clip()

            # ---- torch inference: MAIN thread only, never under self.lock --
            if is_spell:
                result = self._spell_from_vector(spell_vec, now)
            elif clip is not None:
                with self.infer_lock:
                    t_sign = profiling.start("signnet_infer")
                    result = self._infer_and_apply(clip, now)
                    profiling.stop(t_sign)
            else:
                with self.lock:
                    result = self._sequence_status(now)

            # (the no-inference paths land here unchanged)

            with STATE.lock:
                _publish_landmarks(landmarks)
            profiling.frame_done()
            result.update({"ok": True, "landmarks": landmarks})
            return result
        except Exception as e:
            print(f"frame predictor: feed failed ({type(e).__name__}: {e})",
                  file=sys.stderr, flush=True)
            return {"ok": False, "error": f"{type(e).__name__}: {e}"}

    def _buffer_frame(self, kp, now):
        """BIM / ASL buffer step (under self.lock): push the 258-float vector
        into the sliding window and advance the end-of-sign pause clock."""
        kp = np.asarray(kp, dtype=np.float32).ravel()
        hands = self._hands_present(kp)
        self.buffer.append(kp)
        if hands:
            self.active += 1
            self.last_hands_at = now
        self.frame_count += 1

        # hands leaving the frame releases the active hold immediately (a
        # new sign needs its own full GLOSS_HOLD_S hold; the tracker's
        # cooldown still guards duplicates)
        if not hands:
            self.hold.hands_left()

        # end-of-sign pause: advances ONLY while hands are away - a large dt
        # between two frames (network jitter) must never end a sentence
        if self.committed and not hands and self.last_hands_at is not None \
                and now - self.last_hands_at >= self.PAUSE_S:
            done = list(self.committed)
            self.committed = []
            self.buffer.clear()
            self.active = 0
            self.frame_count = 0
            self.last_hands_at = None
            self.hold.reset()
            self._pending_done = done

    def _spell_from_vector(self, vec, now):
        """Spell path for a pre-extracted (63,) vector (None = no hand in
        view): classify on the main thread, then apply the dwell/commit
        tracker under self.lock. Torch never runs under self.lock."""
        worker = self.worker
        letter, conf = None, 0.0

        def _run():
            return classify_spell(worker.spell_model, worker.spell_letters, vec)
        try:
            out = _infer_on_main(_run) if vec is not None else None
            if out is not None:
                letter, conf = out
        except Exception as e:
            print(f"frame predictor: spell inference failed "
                  f"({type(e).__name__}: {e})", file=sys.stderr, flush=True)
        with STATE.lock:
            STATE.spell_letter = (letter, round(conf, 3)) if letter else None
        with self.lock:
            event = self.spell.update(letter, conf, letter is not None, now,
                                      conf_min=worker.spell_conf_min)
            done = None
            if event == "appended":
                with STATE.lock:
                    STATE.spelled_word = self.spell.text
            elif isinstance(event, tuple) and event[0] == "committed":
                word = event[1]
                with STATE.lock:
                    STATE.spelled_word = ""
                    if word:
                        STATE.glosses = STATE.glosses + [word]
                if word:
                    self.committed.append(word)
                    done = [word]
            return {
                "raw_top_sign": letter,
                "raw_confidence": round(float(conf), 4),
                "glosses": _snapshot()["glosses"],
                "sentence_done": done,
                "hands_present": letter is not None,
            }

    def _infer_and_apply(self, clip, now):
        """Sequence inference result application (under infer_lock, NEVER
        under self.lock across the torch funnel): run BIM/ASL classification
        on the main thread, then apply the wall-clock hold gate
        (GlossHoldTracker) under self.lock - a gloss commits only after
        being the stable top-1 (conf >= conf_min) for GLOSS_HOLD_S."""
        mode = self._mode()
        worker = self.worker

        def _run():
            if mode == "ASL" and worker.asl_model is not None:
                return classify_asl(worker.asl_model, clip, worker.asl_classes)
            return classify(worker.model, clip, worker.classes)

        top = None
        try:
            top = _infer_on_main(_run)
        except Exception as e:
            print(f"frame predictor: inference failed ({type(e).__name__}: {e})",
                  file=sys.stderr, flush=True)
        if top is None:                    # funnel skipped: degrade, never crash
            with self.lock:
                return self._sequence_status(now)
        sign, conf = top[0]
        with self.lock:
            self.last_top = (sign, round(float(conf), 4))
            conf_min = (worker.asl_conf_min if mode == "ASL"
                        and worker.asl_model is not None else worker.bim_conf_min)
            registered = self.hold.update(sign, float(conf), conf_min, now)
            if registered:
                self.committed.append(registered)
            return self._sequence_status(now)

    def _sequence_status(self, now):
        """Status dict for the sequence modes (under self.lock)."""
        done = getattr(self, "_pending_done", None)
        self._pending_done = None
        return {
            "raw_top_sign": self.last_top[0] if self.last_top else None,
            "raw_confidence": self.last_top[1] if self.last_top else 0.0,
            "glosses": list(self.committed),
            "sentence_done": done,
            "hands_present": bool(self.buffer) and self._hands_present(self.buffer[-1]),
        }

    def status(self):
        """Thread-safe buffer statistics for the response."""
        with self.lock:
            return {
                "raw_top_sign": self.last_top[0] if self.last_top else None,
                "raw_confidence": self.last_top[1] if self.last_top else 0.0,
                "buffered_frames": len(self.buffer),
            }


# global frame predictor for /api/predict_frame (server-side Holistic)
FRAME_PREDICTOR = None


def _frame_predictor(force_load=False):
    """Lazily build the global FramePredictor once models are loadable.
    Returns None when the BIM model is unavailable (nothing trained yet).
    force_load loads the worker weights on demand (e.g. test setups that skip
    the lifespan preload)."""
    global FRAME_PREDICTOR
    if WORKER is None:
        return None
    if WORKER.model is None:
        if not force_load:
            return None
        try:
            WORKER.load()
        except Exception as e:
            print(f"frame predictor: model load failed "
                  f"({type(e).__name__}: {e})", file=sys.stderr, flush=True)
            return None
    if FRAME_PREDICTOR is None:
        FRAME_PREDICTOR = FramePredictor(WORKER)
    return FRAME_PREDICTOR


# ----------------------------------------------------------------------------
# StreamPredictor: latest-frame-wins worker for WS /ws/stream
# ----------------------------------------------------------------------------
# Threading contract (empirically verified on this Windows/Python 3.15 +
# torch 2.14 build - see the SIGSEGV probes in the repo history):
#   * MediaPipe Holistic detect_for_video on a dedicated worker thread: SAFE.
#   * PyTorch model() on a non-main thread: SEGFAULTS (native ATen access
#     violation). PyTorch sequence + spell inference is therefore funneled to
#     the process MAIN thread via MAIN_LOOP (run_coroutine_threadsafe), the
#     same funnel _classify_on_main already uses for CameraWorker.
#
# THE WORKER MUST NEVER HOLD self.lock ACROSS THE TORCH FUNNEL: the funnel
# blocks on the main/event-loop thread, and both /api/mode (reset_buffers)
# and stream_frame_latest() take self.lock on that very thread. A lock held
# across the funnel is a guaranteed deadlock (funnel timeout -> direct
# non-main-thread inference -> SIGSEGV).
class StreamPredictor:
    """Binary-WS stream recognizer: raw JPEG bytes in, compact JSON out.

    One dedicated daemon worker thread consumes a 1-slot latest-frame
    buffer (threading.Lock + threading.Event). While Holistic is busy
    processing frame N, any newer frame overwrites the slot, so stale
    frames are dropped immediately and tracking never trails behind the
    user's real hand movement. Frame decode, the 256x192 INTER_LINEAR
    downscale, demo.py's exact HolisticLandmarker (VIDEO running mode = the
    Tasks-API fast ROI tracker, equivalent of static_image_mode=False) and
    the 258-keypoint extraction all run on that thread; PyTorch sequence
    and spell predictions run under torch.inference_mode() on the main
    thread through the (30, 258) pre-allocated ring buffer.

    The recognition logic itself is FramePredictor's, reused verbatim: one
    shared per-mode state (sliding window, consistency gate, dwell/commit
    spell tracker, end-of-sign pause) so WS and HTTP clients see one
    coherent sentence.
    """

    SLOT_W = STREAM_INFER_W
    SLOT_H = STREAM_INFER_H

    def __init__(self, worker, frame_predictor):
        self.worker = worker              # CameraWorker (models + thresholds)
        self.fp = frame_predictor         # FramePredictor (shared state)
        self.lock = threading.Lock()      # guards slot + wake + counters
        self.wake = threading.Event()     # set when a new frame lands
        self.slot = None                  # 1-slot latest-frame buffer
        self.dropped = 0                  # frames overwritten before use
        self.processed = 0                # frames fully processed
        self.results = deque(maxlen=4)    # last response dicts (WS polls these)
        self.result_event = None          # asyncio.Event set by the worker
        self.result_loop = None           # the loop result_event belongs to
        self._thread = None
        self._closed = False

    # -- lifecycle ----------------------------------------------------------

    def start(self):
        """Spawn the single worker thread (idempotent)."""
        with self.lock:
            if self._thread is not None and self._thread.is_alive():
                return True
            self._closed = False
            self._thread = threading.Thread(
                target=self._run_safe, daemon=True, name="stream-predictor")
            self._thread.start()
            return True

    def close(self, timeout=1.0):
        """Stop the worker: sentinel None + wake, then join bounded."""
        with self.lock:
            self._closed = True
            self.slot = None
        self.wake.set()
        t = self._thread
        if t is not None and t.is_alive():
            t.join(timeout=timeout)
        return not (t is not None and t.is_alive())

    def _run_safe(self):
        try:
            self._run()
        except Exception:
            print("stream predictor: FATAL\n" + traceback.format_exc(),
                  file=sys.stderr, flush=True)
        finally:
            self.wake.clear()

    # -- frame intake (called from the event-loop thread) --------------------

    def submit(self, jpeg_bytes):
        """Push one binary JPEG into the 1-slot buffer; a newer frame
        overwrites any unread one (latest-frame-wins). Returns the number
        of frames dropped so far (monotonic counter for tests/telemetry)."""
        with self.lock:
            if self._closed:
                return self.dropped
            if self.slot is not None:
                self.dropped += 1          # unread slot: stale, overwrite
            self.slot = jpeg_bytes
            self.wake.set()
        return self.dropped

    def latest_result(self):
        """The newest processed response (never blocks)."""
        with self.lock:
            return self.results[-1] if self.results else None

    def bind_result_event(self, loop):
        """Create the asyncio.Event the worker signals when a result lands.

        Called by the WS endpoint on the event-loop thread. The worker
        thread signals it via loop.call_soon_threadsafe (from inside its
        result lock), so the endpoint wakes IMMEDIATELY when processing
        finishes instead of polling on a 2ms sleep - under GIL contention
        with MediaPipe that polling added >10ms of latency per frame."""
        ev = asyncio.Event()
        with self.lock:
            self.result_event = ev
            self.result_loop = loop
        return ev

    def _signal_result(self):
        """Worker-side: wake the bound asyncio.Event (must NOT hold the GIL
        for long - call_soon_threadsafe is a quick thread-safe enqueue)."""
        with self.lock:
            ev, loop = self.result_event, self.result_loop
        if ev is not None and loop is not None:
            try:
                loop.call_soon_threadsafe(ev.set)
            except RuntimeError:
                pass        # loop closed mid-shutdown

    def stats(self):
        with self.lock:
            return {"dropped": self.dropped, "processed": self.processed}

    # -- worker loop ----------------------------------------------------------

    def _run(self):
        """Worker body: wait for a frame, swap it out under the lock (fast),
        then do ALL heavy work - decode, resize, Holistic, extract, buffer,
        and (via the main-thread funnel) PyTorch - WITHOUT holding the lock,
        so submit() never blocks and /api/mode can always reset the state."""
        while True:
            self.wake.wait()
            with self.lock:
                if self._closed:
                    return
                frame_bytes = self.slot
                self.slot = None
            self.wake.clear()
            if frame_bytes is None:
                continue
            try:
                response = self._process_frame(frame_bytes)
            except Exception as e:
                print(f"stream predictor: frame failed "
                      f"({type(e).__name__}: {e})", file=sys.stderr, flush=True)
                continue
            if response is not None:
                with self.lock:
                    self.processed += 1
                    self.results.append(response)
                self._signal_result()

    # -- per-frame pipeline ---------------------------------------------------

    def _decode(self, jpeg_bytes):
        """JPEG bytes -> (256x192 BGR, native (h,w)), zero-copy when the
        client already sent the 256x192 inference size (the /demo capture
        canvas): imdecode's fresh array is used directly, skipping the
        resize copy entirely. FramePredictor._detect rebuilds the VIDEO-mode
        landmarker when dimensions change, so the shared landmarker stays
        dimension-stable at 256x192 after the first frame."""
        t_dec = profiling.start("request_jpeg_decode")
        frame = cv2.imdecode(np.frombuffer(jpeg_bytes, np.uint8),
                             cv2.IMREAD_COLOR)
        profiling.stop(t_dec)
        if frame is None or frame.size == 0:
            return None, None
        native = (frame.shape[0], frame.shape[1])
        h, w = frame.shape[:2]
        if (w, h) == STREAM_INFER_SIZE:
            return frame, native             # already the inference size
        t_rs = profiling.start("resize_preprocess")
        small = cv2.resize(frame, STREAM_INFER_SIZE, interpolation=cv2.INTER_LINEAR)
        profiling.stop(t_rs)
        return small, native

    def _process_frame(self, jpeg_bytes):
        """One frame end-to-end. Runs entirely on the worker thread except
        PyTorch (main-thread funnel). Returns the compact JSON payload, or
        None for undecodable frames (self-heals: the WS loop keeps sending).
        """
        t_all = profiling.start("ws_frame_total")
        small, native = self._decode(jpeg_bytes)
        if small is None:
            with self.lock:
                self.processed += 1
                self.results.append({
                    "ok": False, "error": "undecodable JPEG",
                    "landmarks": None,
                })
            return None

        # feed_frame runs Holistic detect + extract + buffer on THIS thread;
        # the PyTorch call inside is funneled to the main thread by
        # FramePredictor's lock discipline. fp.lock serializes WS and HTTP
        # feeders around detection/buffering.
        response = self.fp.feed_frame(small, now=time.time())

        # Compact the landmark payload for the wire: 3-decimal rounded 2D
        # normalized points, face landmarks omitted entirely.
        if response.get("ok") and response.get("landmarks"):
            response["landmarks"] = _compact_landmarks(
                response["landmarks"], native)
        profiling.stop(t_all)
        return response


def _compact_landmarks(lm, native=None):
    """Overlay landmarks -> minimal wire shape: only pose/left_hand/
    right_hand 2D points, rounded to 3 decimals (pose face points are kept
    because demo.py's extract() needs the full 33; the payload drops
    nothing the overlay draws). >80% smaller than the 4-decimal full set.
    Low-visibility pose slots arrive as None (index-stable nulls from
    _pack_landmarks) - they stay None on the wire, never subscripted."""
    def _pts(points):
        return [None if p is None else [round(p[0], 3), round(p[1], 3)]
                for p in (points or [])]
    out = {
        "pose": _pts(lm.get("pose")),
        "left_hand": _pts(lm.get("left_hand")),
        "right_hand": _pts(lm.get("right_hand")),
    }
    if native:
        out["width"], out["height"] = native[1], native[0]
    return out


# global stream predictor for WS /ws/stream
STREAM_PREDICTOR = None


def _stream_predictor():
    """Lazily build + start the global StreamPredictor. Returns None while
    the BIM model is unavailable (nothing trained yet)."""
    global STREAM_PREDICTOR
    fp = _frame_predictor(force_load=True)
    if fp is None:
        return None
    if STREAM_PREDICTOR is None:
        STREAM_PREDICTOR = StreamPredictor(WORKER, fp)
    STREAM_PREDICTOR.start()
    return STREAM_PREDICTOR


# ----------------------------------------------------------------------------
# Browser-keypoint recognition (POST /api/predict_keypoints)
# ----------------------------------------------------------------------------
# The browser runs MediaPipe (HandLandmarker + PoseLandmarker) on the
# visitor's webcam and POSTs the raw 258-float keypoint vector (the exact
# demo.py extract() layout: pose 33x4 + left hand 21x3 + right hand 21x3,
# normalized coords, unmirrored, handedness already anatomical). This class
# buffers those vectors and runs the SAME models with the SAME
# preprocessing as the server-side pipeline.
class KeypointPredictor:
    """Sliding-window recognizer over streamed browser keypoints.

    Why inference every 3 frames: the buffer fills at the browser's
    detection rate (~20-25 FPS); classifying on every incoming frame would
    pin the main loop. Frames with NO hands still land in the buffer (hands
    dropping is the end-of-sign signal), but only frames WITH hands count
    toward the minimum-buffer gate.

    Starvation fix: inference fires once at least MIN_ACTIVE_FRAMES
    hand-active frames are buffered - the active span is linearly
    resampled to the model's fixed length (30 for ASL, train.py's
    resample() handles 64 for BIM via classify()) - so a slow FPS dip
    never makes the user wait for 30 raw frames.

    Coordinate/normalization parity: the browser sends RAW normalized
    coordinates (same space the BIM/ASL training clips were extracted in,
    including the anatomical left/right hand slots); normalize_258() here
    applies the exact training-time shoulder-centering + shoulder-width
    scale, and normalize_hand63() the exact spell-training wrist/palm
    normalization, before any tensor reaches the model.
    """

    MIN_ACTIVE_FRAMES = 12     # hand frames before first inference
    INFER_EVERY = 3            # run the model every N incoming frames
    BUFFER_MAXLEN = 90         # ~4s at 22 FPS; the active span decides length
    FIXED_LEN = 30             # (30, 258) resample target (ASL contract;
                               # classify() resamples BIM to 64 internally)
    CONSISTENT_NEEDED = 2      # legacy constant, kept for API compat: the
                               # wall-clock hold gate (GlossHoldTracker) is
                               # what commits a word now
    GLOSS_HOLD_S = GLOSS_HOLD_SECONDS        # 0.35s stable hold to register
    GLOSS_HOLD_GRACE_S = GLOSS_HOLD_GRACE_SECONDS  # 0.1s flicker tolerance
    PAUSE_S = 1.6              # hands-away pause that ends the sentence

    def __init__(self, worker):
        self.worker = worker
        self.buffer = deque(maxlen=self.BUFFER_MAXLEN)
        self.active = 0        # frames with a visible hand, since last reset
        self.frame_count = 0   # frames since the last inference
        self.last_top = None   # (sign, conf) of the last model output
        self.hold = GlossHoldTracker()   # wall-clock gloss hold gate
        self.committed = []    # words committed to the current sentence
        self.last_hands_at = None   # wall time of the last hand-present frame
        self.spell = SpellTracker()  # dwell/commit tracker for Spell mode

    def reset(self):
        self.buffer.clear()
        self.active = 0
        self.frame_count = 0
        self.last_top = None
        self.hold.reset()
        self.committed = []
        self.last_hands_at = None
        self.spell.reset()

    @staticmethod
    def _hands_present(kp: np.ndarray) -> bool:
        lh = kp[132:195]
        rh = kp[195:258]
        return bool(np.abs(lh).sum() > 1e-6 or np.abs(rh).sum() > 1e-6)

    def feed(self, keypoints, now=None):
        """One incoming browser frame. Returns a dict with the raw Top-1
        (pre-threshold), the commit state, and buffer statistics - the
        endpoint forwards them to the HUD. Never raises on model failure:
        inference errors degrade to a no-op frame."""
        now = time.time() if now is None else now
        kp = np.asarray(keypoints, dtype=np.float32).ravel()
        if kp.shape[0] != 258:
            return self._status(now, ok=False)
        hands = self._hands_present(kp)
        self.buffer.append(kp)
        if hands:
            self.active += 1
            self.last_hands_at = now
        self.frame_count += 1

        # hands leaving the frame releases the active hold immediately
        if not hands:
            self.hold.hands_left()

        # end-of-sign pause: advances ONLY while hands are away - a large
        # dt between two frames (network jitter) must never end a sentence
        done = None
        if self.committed and not hands and self.last_hands_at is not None \
                and now - self.last_hands_at >= self.PAUSE_S:
            done = list(self.committed)
            self.committed = []
            self.buffer.clear()
            self.active = 0
            self.frame_count = 0
            self.hold.reset()

        # inference cadence: every INFER_EVERY frames while hands are (or
        # were recently) visible, gated by the minimum active-frame count
        infer = self.frame_count >= self.INFER_EVERY and self.active >= self.MIN_ACTIVE_FRAMES
        if infer:
            self.frame_count = 0
            clip = self._active_clip()
            if clip is not None:
                self._infer(clip, now)

        return self._status(now, ok=True, done=done)

    def _active_clip(self):
        """The contiguous hand-present span of the buffer, as (T,258)
        float32. Frames without hands are dropped so resting frames never
        dilute the sign motion, matching SignSegmenter's trim behavior."""
        frames = [f for f in self.buffer if self._hands_present(f)]
        if len(frames) < 2:
            return None
        return np.stack(frames).astype(np.float32)

    def _infer(self, clip, now):
        mode = self._mode()
        try:
            if mode == "ASL" and self.worker.asl_model is not None:
                top = classify_asl(self.worker.asl_model, clip, self.worker.asl_classes)
                conf_min = self.worker.asl_conf_min
            else:
                top = classify(self.worker.model, clip, self.worker.classes)
                conf_min = self.worker.bim_conf_min
            sign, conf = top[0]
            self.last_top = (sign, round(float(conf), 4))
            # wall-clock hold gate: a gloss commits only after the SAME
            # top-1 stays qualifying (conf >= conf_min) for GLOSS_HOLD_S
            registered = self.hold.update(sign, float(conf), conf_min, now)
            if registered:
                self.committed.append(registered)
        except Exception as e:
            print(f"keypoint predictor: inference failed ({type(e).__name__}: {e})",
                  file=sys.stderr, flush=True)

    def _mode(self):
        with STATE.lock:
            return STATE.mode

    def _status(self, now, ok=True, done=None):
        with STATE.lock:
            mode = STATE.mode
        return {
            "ok": ok,
            "mode": mode,
            "raw_top_sign": self.last_top[0] if self.last_top else None,
            "raw_confidence": self.last_top[1] if self.last_top else 0.0,
            "buffer_fill": f"{min(self.active, 30)}/30",
            "glosses": list(self.committed),
            "sentence_done": done,
            "hands_present": bool(self.buffer) and self._hands_present(self.buffer[-1]),
        }


# shared keypoint predictor for /api/predict_keypoints (browser mode)
KEYPOINT_PREDICTOR = None


def _keypoint_predictor():
    """Lazily build the global KeypointPredictor once models are loadable.
    Returns None when the BIM model is unavailable (nothing trained yet)."""
    global KEYPOINT_PREDICTOR
    if KEYPOINT_PREDICTOR is not None:
        return KEYPOINT_PREDICTOR
    if WORKER is None or WORKER.model is None:
        return None
    KEYPOINT_PREDICTOR = KeypointPredictor(WORKER)
    return KEYPOINT_PREDICTOR


def _force_keypoint_predictor():
    """Like _keypoint_predictor() but loads weights on demand (the lifespan
    preload is skipped when the server was not started on the main thread,
    e.g. some test setups). Inference itself still only ever runs on the
    calling (event-loop) thread."""
    if WORKER is None:
        return None
    if WORKER.model is None:
        try:
            WORKER.load()
        except Exception as e:
            print(f"keypoint predictor: model load failed "
                  f"({type(e).__name__}: {e})", file=sys.stderr, flush=True)
            return None
    return _keypoint_predictor()


class BrowserFrameSource:
    """Frame source fed by the browser: /demo's getUserMedia() stream sends
    JPEG frames over a WebSocket, which land in a small drop-oldest queue.
    The camera worker reads from this instead of cv2.VideoCapture - so the
    exact same MediaPipe/SignNet/translation pipeline runs on the VISITOR's
    webcam, making the app deployable to the cloud.

    Multiple sockets may connect (e.g. page reloads); frames from the most
    recent one win, older ones are ignored.
    """

    def __init__(self, maxlen=2):
        self.lock = threading.Lock()
        self.queue = deque(maxlen=maxlen)     # drop-oldest bounded queue
        self.active_id = None                 # socket id currently feeding us
        self.latest_seq = 0                   # highest frame seq accepted

    def submit(self, socket_id, jpeg_bytes, seq=None):
        """Called by the WebSocket handler (event loop thread).

        seq (optional, monotonic per client): frames older than the newest
        one already seen are dropped here, so a late network packet can never
        jump the camera worker backwards in time."""
        with self.lock:
            self.active_id = socket_id
            if seq is not None:
                if seq < self.latest_seq:
                    return                  # stale packet: drop, never rewind
                self.latest_seq = seq
            self.queue.append((socket_id, jpeg_bytes))
            self.arrived = True  # wake a waiting read

    def read(self, timeout=0.5):
        """Called by the camera thread; returns (ok, frame_bgr) like
        cap.read(). BGR conversion happens here so the worker loop is
        byte-for-byte identical for local and browser sources.

        The decoded frame is a FRESH array (imdecode always allocates), so
        the caller can annotate it in place without racing any other reader."""
        deadline = time.time() + timeout
        while time.time() < deadline:
            with self.lock:
                if self.queue:
                    sid, jpeg = self.queue.popleft()
                    if sid == self.active_id or sid is None:
                        img = cv2.imdecode(np.frombuffer(jpeg, np.uint8),
                                           cv2.IMREAD_COLOR)
                        if img is not None:
                            return True, img
            time.sleep(0.005)
        return False, None

    def is_active(self):
        with self.lock:
            return self.active_id is not None


# global browser frame source - one per server, shared by all sockets
BROWSER_FRAMES = BrowserFrameSource()


class LatestFrameReader:
    """Dedicated capture thread that ALWAYS keeps only the newest frame.

    cap.read() blocks for the camera's frame interval (measured avg 7.8 ms,
    p95 16.7 ms at 30 FPS) - inside the inference loop that wait is dead
    time the MediaPipe/SignNet work could overlap. This reader thread pays
    the block instead: read() hands the inference loop the freshest frame
    (or None within `timeout` when the camera produced nothing new), so a
    slow encode or a slow MJPEG client can never make capture trail.
    """

    def __init__(self, cap, poll_timeout=0.5):
        self.cap = cap
        self.poll_timeout = poll_timeout
        self.lock = threading.Lock()
        self.frame = None            # newest frame (owned by the reader)
        self.available = threading.Event()
        self._closed = False
        self._thread = threading.Thread(target=self._run, daemon=True,
                                        name="camera-capture")
        self._thread.start()

    def _run(self):
        while True:
            ok, f = self.cap.read()
            with self.lock:
                if self._closed:
                    return
                if ok and f is not None and f.size > 0:
                    # store a private copy: the caller annotates its frames
                    # in place, and OpenCV reuses the internal read buffer
                    self.frame = f.copy()
                    self.available.set()
            if not ok:
                time.sleep(0.02)      # camera hiccup: never busy-spin

    def read(self, timeout=None):
        """(ok, frame) like cap.read(); newest frame only, never queued."""
        timeout = self.poll_timeout if timeout is None else timeout
        if not self.available.wait(timeout):
            return False, None
        with self.lock:
            self.available.clear()
            f = self.frame
            self.frame = None
        return (f is not None), f

    def close(self, timeout=1.0):
        """Stop the reader; the caller still owns cap.release()."""
        with self.lock:
            self._closed = True
        self.available.set()
        t = self._thread
        if t is not None and t.is_alive():
            t.join(timeout=timeout)


class CameraWorker:
    """Webcam (or browser stream) -> MediaPipe Holistic overlay -> SignNet ->
    SentenceBuilder.

    Reuses demo.py's exact extraction/segmentation/classification code so the
    web pipeline matches the desktop demo frame-for-frame. With frame_source
    set (BrowserFrameSource), frames come from the visitor's browser webcam
    over a WebSocket instead of the server's local camera - the recognition
    pipeline itself is identical either way.

    Lifecycle is a strict single-session state machine so rapid camera
    toggles can never overlap worker threads:

        STOPPED -> STARTING -> RUNNING -> STOPPING -> STOPPED -> ...

    * `self.lock` guards camera_state / session_id / stop_event / thread.
      Every start/stop transition happens under that lock; the worker thread
      itself only READS its own session's stop_event (handed to it at spawn
      time, so a stop of session N can never signal the thread of session
      N+1).
    * session_id increments on every start; requests and /video_feed carry
      it so stale clients can be detected.

    Threading layout (all Windows-native-crash avoidances):
    * The torch model is LOADED on the main thread (load()) - constructing
      torch modules on a worker thread segfaults when MediaPipe native code
      is in play.
    * The MediaPipe landmarker is created INSIDE the camera thread, the only
      thread that ever calls it.
    * SignNet inference runs on the MAIN thread (see _classify_on_main) -
      torch on this setup crashes on any non-main thread.
    """

    def __init__(self, camera_index=0, frame_source=None):
        self.camera_index = camera_index
        self.frame_source = frame_source     # None = local webcam
        self.lock = threading.RLock()        # guards everything below
        self.camera_state = "STOPPED"        # STOPPED|STARTING|RUNNING|STOPPING
        self.session_id = 0                  # increments per start
        self.stop_event = None               # per-session Event, set on stop
        self.thread = None
        self.inference_active = False        # worker loop reached live frames
        self.model = None                    # BIM SignNet (out/best.pt)
        self.classes = None                  # BIM classes
        self.bim_conf_min = _labels_conf_min(LABELS_PATH, CONF_MIN_BIM)
        self.asl_model = None                # ASL SignNet (out/asl_best.pt)
        self.asl_classes = None
        self.asl_conf_min = CONF_MIN_ASL     # calibrated per-model threshold
        self.spell_model = None              # Spell MLP (out/spell_best.pt)
        self.spell_letters = None
        self.spell_conf_min = CONF_MIN_SPELL
        self.device = torch.device("cpu")

    def load(self):
        """Main-thread setup: model weights only. Safe to call before
        start(); start() refuses to run without the BIM model. ASL/Spell
        models load best-effort: missing files just disable those modes."""
        if self.model is not None:
            return True
        labels_file = Path(LABELS_PATH)
        model_file = Path(MODEL_PATH)
        if not labels_file.is_file() or not model_file.is_file():
            print("camera worker: missing out/best.pt or out/labels.json - idle", flush=True)
            return False
        self.classes = json.loads(labels_file.read_text(encoding="utf-8"))["classes"]
        self.device = torch.device("cpu")   # best.pt is trained/saved on CPU
        self.model = SignNet(n_classes=len(self.classes))
        self.model.load_state_dict(
            torch.load(model_file, map_location=self.device, weights_only=True))
        self.model.eval()
        self.model.to(self.device)
        # warm-up inference ON THE MAIN THREAD: the first call lazily
        # initializes ATen's thread pools; doing that while the camera
        # thread runs MediaPipe is what historically crashed the process.
        classify(self.model, np.zeros((16, 258), dtype=np.float32), self.classes)

        self._load_asl()
        self._load_spell()
        return True

    def _load_asl(self):
        """out/asl_best.pt + out/asl_labels.json -> real ASL word mode."""
        if self.asl_model is not None:
            return True
        model_file, labels_file = Path(ASL_MODEL_PATH), Path(ASL_LABELS_PATH)
        if not model_file.is_file() or not labels_file.is_file():
            print("camera worker: no out/asl_best.pt - ASL mode uses the BIM model",
                  flush=True)
            return False
        meta = json.loads(labels_file.read_text(encoding="utf-8"))
        self.asl_classes = meta["classes"]
        self.asl_conf_min = float(meta.get("conf_min", CONF_MIN_ASL))
        self.asl_model = SignNet(n_classes=len(self.asl_classes))
        self.asl_model.load_state_dict(
            torch.load(model_file, map_location=self.device, weights_only=True))
        self.asl_model.eval()
        self.asl_model.to(self.device)
        print(f"camera worker: ASL model loaded ({len(self.asl_classes)} words, "
              f"conf_min={self.asl_conf_min:.2f})", flush=True)
        return True

    def _load_spell(self):
        """out/spell_best.pt + out/spell_labels.json -> Spell fingerspelling."""
        if self.spell_model is not None:
            return True
        model_file, labels_file = Path(SPELL_MODEL_PATH), Path(SPELL_LABELS_PATH)
        if not model_file.is_file() or not labels_file.is_file():
            print("camera worker: no out/spell_best.pt - Spell mode disabled",
                  flush=True)
            return False
        meta = json.loads(labels_file.read_text(encoding="utf-8"))
        self.spell_letters = meta["letters"]
        self.spell_conf_min = float(meta.get("conf_min", CONF_MIN_SPELL))
        self.spell_model = SpellMLP(n_classes=len(self.spell_letters))
        self.spell_model.load_state_dict(
            torch.load(model_file, map_location=self.device, weights_only=True))
        self.spell_model.eval()
        self.spell_model.to(self.device)
        # warm-up on the main thread (same ATen init reason as above)
        with torch.no_grad():
            self.spell_model(torch.zeros(1, 63))
        print("camera worker: Spell model loaded (A-Z)", flush=True)
        return True

    # -- state-machine transitions (all under self.lock) -------------------

    def snapshot(self):
        """Thread-safe view of the state machine for /api/state etc."""
        with self.lock:
            return {
                "camera_state": self.camera_state,
                "session_id": self.session_id,
                "inference_active": self.inference_active,
            }

    def request_stop(self, timeout=2.0):
        """POST /api/camera/stop path. Idempotent and never deadlocks:
        signals the active session's stop_event, waits (bounded) for the
        worker to exit and release the cv2 capture, then lands in STOPPED.
        Always returns 200-level info: a stuck worker is reported as
        STOPPING but never blocks the HTTP response."""
        with self.lock:
            state = self.camera_state
            if state == "STOPPED":
                return {"ok": True, "camera_state": "STOPPED",
                        "session_id": self.session_id}
            thread = self.thread
            stop_event = self.stop_event
            self.camera_state = "STOPPING"
            if stop_event is not None:
                stop_event.set()
        if thread is not None:
            thread.join(timeout=timeout)
        with self.lock:
            if self.thread is thread and thread.is_alive():
                # worker overstayed the join: report honestly, do not block
                print("camera worker: session join timed out - still STOPPING",
                      file=sys.stderr, flush=True)
                return {"ok": True, "camera_state": "STOPPING",
                        "session_id": self.session_id}
            self.thread = None
            self.stop_event = None
            self.inference_active = False
            self.camera_state = "STOPPED"
            return {"ok": True, "camera_state": "STOPPED",
                    "session_id": self.session_id}

    def start(self):
        """POST /api/camera/start path. Idempotent: STARTING/RUNNING returns
        immediately without spawning a second thread; STOPPING waits (up to
        2s) for the old thread to finish releasing the camera before
        launching a fresh single worker for a new session_id."""
        if self.model is None:
            return {"ok": False, "error": "model not loaded",
                    "camera_state": "STOPPED", "session_id": self.session_id}
        with self.lock:
            if self.camera_state in ("STARTING", "RUNNING"):
                return {"ok": True, "camera_state": self.camera_state,
                        "session_id": self.session_id}
            if self.camera_state == "STOPPING":
                pass    # handled below, outside the lock
            else:
                self._spawn_locked()
                return {"ok": True, "camera_state": self.camera_state,
                        "session_id": self.session_id}
        # STOPPING: wait (bounded) for the old thread to release the camera,
        # then spawn a fresh session
        deadline = time.monotonic() + 2.0
        while time.monotonic() < deadline:
            with self.lock:
                if self.camera_state != "STOPPING":
                    break
            time.sleep(0.01)
        with self.lock:
            # join() on the old thread if it finished but STOPPING wasn't
            # finalized yet (worker sets STOPPED itself on clean exit)
            if self.camera_state == "STOPPING":
                old = self.thread
                if old is not None:
                    old.join(timeout=0.1)
                self.thread = None
                self.stop_event = None
                self.inference_active = False
                self.camera_state = "STOPPED"
            self._spawn_locked()
            return {"ok": True, "camera_state": self.camera_state,
                    "session_id": self.session_id}

    def _spawn_locked(self):
        """Launch exactly one worker thread for a NEW session. Lock held."""
        self.session_id += 1
        self.camera_state = "STARTING"
        self.inference_active = False
        self.stop_event = threading.Event()   # owned by THIS session only
        self.thread = threading.Thread(
            target=self._run_safe, args=(self.session_id, self.stop_event),
            daemon=True, name=f"camera-worker-{self.session_id}")
        self.thread.start()

    # -- backwards-compatible surface ---------------------------------------

    def stop(self):
        """Old sync stop() surface: same as request_stop()."""
        return self.request_stop()

    def is_running(self):
        with self.lock:
            return self.camera_state in ("STARTING", "RUNNING")

    def _run_safe(self, session_id, stop_event):
        """_run with a crash-proof shell: a native or Python failure in the
        camera loop logs a full traceback and releases the webcam instead of
        taking the whole server down. Marks the session STOPPED on exit so a
        cleanly ended worker can never resurrect via a stale stop_event."""
        try:
            self._run(session_id, stop_event)
        except Exception:
            print(f"camera worker: FATAL (session {session_id})\n"
                  + traceback.format_exc(), file=sys.stderr, flush=True)
        finally:
            self._run_teardown(session_id)

    def _run_teardown(self, session_id):
        """Shared teardown for the worker thread: clears frame + status,
        finalizes the state machine to STOPPED (unless a stop() is mid-join,
        which finalizes it itself). Only finalizes if this session is still
        the CURRENT one - a stale session must not clobber a newer one."""
        with self.lock:
            if self.session_id == session_id:
                self.inference_active = False
                self.camera_state = "STOPPED"
                self.thread = None
                self.stop_event = None
        with STATE.lock:
            STATE.status = "idle"
            _clear_frame()
            _publish_landmarks(None)

    @staticmethod
    def _open_camera(index):
        """Open via DirectShow first (fast on Windows), fall back to MSMF."""
        cap = cv2.VideoCapture(index, cv2.CAP_DSHOW)
        if cap.isOpened():
            CameraWorker._configure_camera(cap)
            return cap
        cap.release()
        cap = cv2.VideoCapture(index, cv2.CAP_MSMF)
        if cap.isOpened():
            CameraWorker._configure_camera(cap)
            return cap
        cap.release()
        return cv2.VideoCapture(index)      # default backend, last resort

    @staticmethod
    def _configure_camera(cap):
        """Fixed 640x480 @ 30 FPS with a 1-frame buffer: the camera
        delivers fresh frames at a steady rate and cap.read() never
        returns a stale queued frame, so the pipeline trails the user's
        movement by at most one frame."""
        cap.set(cv2.CAP_PROP_FPS, 30)
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

    def _run(self, session_id, stop_event):
        """Worker body for one session. stop_event is this session's OWN
        event: an old shutting-down thread checks only its own event, so a
        newly started session's thread is never signalled by a stale stop."""
        if self.frame_source is not None:
            # browser mode: frames arrive via WebSocket (no local camera)
            cap = None
            print(f"camera worker: session {session_id} browser frame mode "
                  "(WebSocket stream)", flush=True)
        else:
            cap = self._open_camera(self.camera_index)
            if not cap.isOpened():
                print(f"camera worker: cannot open camera {self.camera_index} "
                      f"- session {session_id} idle", flush=True)
                return
            # (camera rate/resolution/buffer already set in _open_camera)

        # FRESH inference pipeline per session: a new landmarker instance,
        # an empty keypoint buffer, and a reset SentenceBuilder so stale
        # timestamps or leftover sequences from the previous session can
        # never stall sign detection on relaunch.
        landmarker = mp_vision.HolisticLandmarker.create_from_options(
            mp_vision.HolisticLandmarkerOptions(
                base_options=BaseOptions(model_asset_path=TASK_MODEL),
                running_mode=mp_vision.RunningMode.VIDEO,
            )
        )
        # Spell mode needs the single-hand landmarker (HandLandmarker, VIDEO
        # mode) - created lazily because it is only used in SPELL mode.
        hand_landmarker = None
        if self.spell_model is not None and Path(HAND_TASK_MODEL).is_file():
            hand_landmarker = mp_vision.HandLandmarker.create_from_options(
                mp_vision.HandLandmarkerOptions(
                    base_options=BaseOptions(model_asset_path=HAND_TASK_MODEL),
                    running_mode=mp_vision.RunningMode.VIDEO,
                    num_hands=1,
                )
            )

        model, classes = self.model, self.classes
        asl_model, asl_classes = self.asl_model, self.asl_classes
        spell_model, spell_letters = self.spell_model, self.spell_letters
        seg = SignSegmenter()          # clears the 30-frame sliding buffer
        builder = SentenceBuilder()    # no leftover glosses/timeouts
        spell = SpellTracker()         # fingerspelling dwell/commit state
        ts_ms = 0                       # restart the VIDEO-mode clock
        # local mode: a dedicated reader thread pays the camera's blocking
        # frame interval so the inference loop never waits for capture
        reader = None if cap is None else LatestFrameReader(cap)
        with self.lock:
            if self.stop_event is stop_event:
                self.camera_state = "RUNNING"
            # else: a stop already landed during init - the loop below exits
            # immediately via stop_event; never advertise RUNNING.
        try:
            profiling.reset()
            while not stop_event.is_set():
                t_read = profiling.start("frame_read")
                if self.frame_source is not None:
                    ok, frame = self.frame_source.read(timeout=0.5)
                    if ok:
                        # the decoder allocates a fresh array, but copy under
                        # the source lock's release anyway so annotation below
                        # can never race a shared buffer
                        frame = frame.copy()
                elif reader is not None:
                    ok, frame = reader.read(timeout=0.5)
                else:
                    ok, frame = False, None
                profiling.stop(t_read)
                if not ok or frame is None or frame.size == 0:
                    time.sleep(0.02)        # empty frame - never feed MediaPipe
                    continue

                ts_ms += 33                 # monotonic VIDEO-mode clock
                t_rgb = profiling.start("bgr2rgb_mp_image")
                mp_img = mp.Image(image_format=mp.ImageFormat.SRGB,
                                  data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
                profiling.stop(t_rgb)
                t_hol = profiling.start("holistic_infer")
                res = landmarker.detect_for_video(mp_img, ts_ms)
                profiling.stop(t_hol)
                with self.lock:
                    self.inference_active = True

                now = time.time()
                raised = hands_raised(res)
                with STATE.lock:
                    mode = STATE.mode
                    if not STATE.glosses and STATE.status in ("idle", "ready"):
                        STATE.status = "detecting" if raised else "idle"

                # ---- Spell mode: per-frame letter classification ------------
                if mode == "SPELL" and hand_landmarker is not None:
                    hres = hand_landmarker.detect_for_video(mp_img, ts_ms)
                    letter, conf = None, 0.0
                    if hres.hand_landmarks:
                        # handedness label is unused: the wrist-relative
                        # (63,) vector works for either hand
                        lms = hres.hand_landmarks[0]
                        vec = normalize_hand63(lms)
                        if vec is not None:
                            letter, conf = _classify_spell_on_main(
                                spell_model, spell_letters, vec)
                    with STATE.lock:
                        STATE.spell_letter = (letter, round(conf, 3)) if letter else None
                    event = spell.update(letter, conf, letter is not None, now,
                                         conf_min=self.spell_conf_min)
                    if event == "appended":
                        with STATE.lock:
                            STATE.spelled_word = spell.text
                            STATE.current_sign = (spell.text[-1], conf)
                    elif isinstance(event, tuple) and event[0] == "committed":
                        # spelled word finished (auto hand-down pause): push it
                        # into the sentence gloss list and translate
                        word = event[1]
                        with STATE.lock:
                            STATE.spelled_word = ""
                        if word:
                            builder.add([(word, 1.0)], now)
                            with STATE.lock:
                                STATE.glosses = [c[0][0] for c in builder.signs]
                            done = builder.check(now, False)
                            _dispatch_sentence(done)

                    # annotate hand landmarks + spelled-word overlay
                    # (draw_overlay: arm-anchored hands, same left/right fix)
                    draw_overlay(frame, res)
                    for hl in getattr(hres, "hand_landmarks", []) or []:
                        mp_draw.draw_landmarks(frame, hl, mp_hand_conn)
                    with STATE.lock:
                        hud_word = STATE.spelled_word
                        hud_letter = STATE.spell_letter
                    disp = cv2.flip(frame, 1)
                    if hud_letter:
                        cv2.putText(disp, f"Letter: {hud_letter[0]} ({hud_letter[1]:.0%})",
                                    (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 1.0,
                                    (0, 255, 255), 3)
                    if hud_word:
                        cv2.putText(disp, f"Word: {hud_word}",
                                    (10, 70), cv2.FONT_HERSHEY_SIMPLEX, 1.2,
                                    (0, 255, 0), 3)
                    ok2, buf = cv2.imencode(".jpg", disp,
                                            [cv2.IMWRITE_JPEG_QUALITY, 80])
                    if ok2:
                        with STATE.lock:
                            _publish_frame(buf.tobytes())
                            _publish_landmarks(
                                {"pose": _pack_landmarks(res.pose_landmarks),
                                 "hands": [_pack_landmarks(hl)
                                           for hl in (hres.hand_landmarks or [])],
                                 "width": frame.shape[1],
                                 "height": frame.shape[0]})
                    continue

                # ---- BIM / ASL modes: clip segmentation + classification ----
                t_ext = profiling.start("extract_segment")
                clip = seg.update(extract(res), raised)
                profiling.stop(t_ext)
                if clip is not None:
                    t_sign = profiling.start("signnet_infer")
                    if mode == "ASL" and asl_model is not None:
                        top = _classify_asl_on_main(asl_model, clip, asl_classes)
                        word, conf = top[0]
                        conf_min = self.asl_conf_min
                    else:
                        top = _classify_on_main(model, clip, classes)
                        word, conf = top[0]
                        conf_min = self.bim_conf_min
                    profiling.stop(t_sign)
                    with STATE.lock:
                        STATE.current_sign = (word, round(float(conf), 4))
                    if conf >= conf_min:
                        builder.add(top, now)
                        with STATE.lock:
                            STATE.glosses = [c[0][0] for c in builder.signs]

                done = builder.check(now, raised or seg.recording)
                if done:
                    words = [s[0][0] for s in done]
                    lang = "asl" if (mode == "ASL" and asl_model is not None) else "bim"
                    threading.Thread(target=_run_translation, args=(words,),
                                     kwargs={"source_lang": lang}, daemon=True).start()
                    with STATE.lock:   # sentence finished: reset the gloss strip
                        STATE.glosses = []

                # annotate + encode for the MJPEG stream - EVERY frame is
                # published (hands or not), so the feed never stalls while
                # inference/segmentation runs.
                t_draw = profiling.start("draw_landmarks")
                draw_overlay(frame, res)   # arm-anchored, left/right fixed
                disp = cv2.flip(frame, 1)
                profiling.stop(t_draw)
                t_jpg = profiling.start("jpeg_encode_publish")
                ok2, buf = cv2.imencode(".jpg", disp,
                                        [cv2.IMWRITE_JPEG_QUALITY, 80])
                if ok2:
                    with STATE.lock:
                        _publish_frame(buf.tobytes())   # guard: buf is a real frame
                        _publish_landmarks(_landmarks_json(res, frame))
                    profiling.frame_done()
                else:
                    print(f"camera worker: session {session_id} JPEG encode "
                          f"failed", file=sys.stderr, flush=True)
                profiling.stop(t_jpg)
        finally:
            profiling.report(f"server.py local capture (session {session_id})")
            landmarker.close()
            if hand_landmarker is not None:
                hand_landmarker.close()
            if reader is not None:
                reader.close()      # stop the capture thread BEFORE cap.release
            if cap is not None:
                cap.release()
                print(f"camera worker: session {session_id} released camera",
                      flush=True)
            else:
                print(f"camera worker: session {session_id} browser stream "
                      f"stopped", flush=True)


WORKER = None


@asynccontextmanager
async def lifespan(_app):
    """Modern replacement for the @app.on_event("startup"/"shutdown") pair
    (FastAPI deprecated the decorator form). Same behavior: models preload
    on startup, the camera worker stops on shutdown."""
    global WORKER, MAIN_LOOP, MAIN_LOOP_IS_MAIN
    MAIN_LOOP = asyncio.get_running_loop()      # inference target (main thread)
    # the funnel only uses the loop when it runs on the process MAIN thread
    # (torch on any other thread is the native SIGSEGV this build exhibits)
    MAIN_LOOP_IS_MAIN = (threading.current_thread() is threading.main_thread())
    if FRAME_SOURCE == "browser":
        WORKER = CameraWorker(frame_source=BROWSER_FRAMES)
    else:
        WORKER = CameraWorker()
    # Preload model weights so the first "Launch Live Demo" click starts the
    # camera instantly - but ONLY on the real main thread. Under TestClient
    # the lifespan runs on a portal thread where constructing torch modules
    # segfaults on Windows, and the tests stub the worker anyway.
    if threading.current_thread() is threading.main_thread():
        WORKER.load()
    # Camera itself starts only on POST /api/start ("Launch Live Demo"),
    # so merely opening the page never claims the webcam.
    # Warm up the JSON/pydantic request machinery on the main thread before
    # uvicorn serves: the first validated POST otherwise lazily loads native
    # modules on a request thread while the camera thread runs MediaPipe,
    # which segfaults on Windows.
    try:
        InjectBody.model_validate({"glosses": ["WARMUP"]})
    except Exception as e:
        print(f"warm-up skipped: {type(e).__name__}: {e}", file=sys.stderr)
    yield
    # shutdown
    if WORKER:
        WORKER.stop()


# Route registration happens on `app` below this point; the lifespan hooks
# (defined just above, after their dependencies) are attached to the router
# that FastAPI runs at startup.
app.router.lifespan_context = lifespan


# ----------------------------------------------------------------------------
# Endpoints
# ----------------------------------------------------------------------------
# SPA routes served from frontend/dist (built via `npm run build` in frontend/).
SPA_ROUTES = ("/", "/demo", "/how-it-works", "/features", "/community",
              "/mission", "/words")
DIST = Path(__file__).parent / "frontend" / "dist"


def _spa(route_path="/"):
    """Serve a React Router page, falling back to dist/index.html when the
    app has not been built yet (dev mode: vite serves on :5173 instead)."""
    index = DIST / "index.html"
    if not index.is_file():
        return JSONResponse(
            {"error": "frontend not built - run `npm install && npm run build` in frontend/, "
                      "or use the Vite dev server (npm run dev) during development"},
            status_code=503)
    return FileResponse(index, headers={"Cache-Control": "no-cache"})


@app.get("/")
@app.get("/demo")
@app.get("/how-it-works")
@app.get("/features")
@app.get("/community")
@app.get("/mission")
@app.get("/words")
def spa_page():
    """React Router pages share one index.html; the client router picks the view."""
    return _spa()


# ----------------------------------------------------------------------------
# GET /api/words: the full recognition vocabulary (the /words page data)
# ----------------------------------------------------------------------------
@app.get("/api/words")
def words():
    """Every gloss the app can recognize, grouped per mode - sourced
    DIRECTLY from the label files (out/labels.json, out/asl_labels.json,
    out/spell_labels.json), never hand-typed, so the list updates
    automatically when the labels change.

    Response: {"bim": [...], "asl": [...], "spell": [...]} where each entry
    is the raw gloss/letter string. The /words page derives display names,
    variant grouping and counts from these lists.
    """
    def _classes(path, key):
        try:
            meta = json.load(open(path, encoding="utf-8"))
            return list(meta.get(key) or [])
        except (OSError, ValueError):
            return []

    return {
        "bim": _classes(LABELS_PATH, "classes"),
        "asl": _classes(ASL_LABELS_PATH, "classes"),
        "spell": _classes(SPELL_LABELS_PATH, "letters"),
    }


@app.get("/api/words/voice")
def words_voice():
    """Which pre-generated voice clips exist for the /words page play
    buttons: the stem of every voice/<gloss>.mp3 asset (make_voice.py's
    clip_name() convention, i.e. non-word chars collapsed to "_"). The page
    HIDES the play button for words without a clip rather than serving a
    broken one."""
    voice_dir = Path("voice")
    if not voice_dir.is_dir():
        return {"files": []}
    return {"files": [p.stem for p in voice_dir.glob("*.mp3")]}


class ModeBody(BaseModel):
    mode: str


@app.post("/api/mode")
def set_mode(body: ModeBody):
    """Switch the recognition mode used by the live HUD (BIM | ASL | SPELL).
    In ASL mode the out/asl_best.pt WLASL model classifies clips and glosses
    are translated as ASL (English) keywords; in SPELL mode the fingerspelling
    model + dwell timer build words letter-by-letter."""
    mode = body.mode.strip().upper()
    if mode not in ("BIM", "ASL", "SPELL"):
        return JSONResponse({"ok": False, "error": "mode must be BIM, ASL or SPELL"},
                            status_code=400)
    # refuse ASL/SPELL when the server has no trained model for them
    if mode == "ASL" and WORKER is not None and WORKER.asl_model is None and \
            not Path(ASL_MODEL_PATH).is_file():
        return JSONResponse({"ok": False, "error": "ASL model not trained "
                            "(run train_asl.py)"}, status_code=400)
    if mode == "SPELL" and WORKER is not None and WORKER.spell_model is None and \
            not Path(SPELL_MODEL_PATH).is_file():
        return JSONResponse({"ok": False, "error": "Spell model not trained "
                            "(run train_spell.py)"}, status_code=400)
    with STATE.lock:
        STATE.mode = mode
        if mode != "SPELL":
            STATE.spelled_word = ""
            STATE.spell_letter = None
        # a mode switch restarts the client's frame sequence: reset the seq
        # gate so the next camera session is never mistaken for stale packets
        STATE.latest_pred_seq = 0
    # the sliding sequence buffers belong to ONE mode at a time: flush them
    # (a half-filled BIM window must never leak into an ASL prediction)
    if FRAME_PREDICTOR is not None:
        with FRAME_PREDICTOR.lock:
            FRAME_PREDICTOR.reset_buffers()
    return {"ok": True, "mode": mode}


@app.post("/api/spell/commit")
def spell_commit():
    """Commit Word button: push the live spelled word into the sentence gloss
    list (users combine signs + spelled names, e.g. SAYA NAMA ALI)."""
    with STATE.lock:
        word = STATE.spelled_word
        STATE.spelled_word = ""
        STATE.spell_letter = None
    if not word:
        return JSONResponse({"ok": False, "error": "nothing spelled yet"},
                            status_code=400)
    with STATE.lock:
        STATE.glosses = STATE.glosses + [word]
    _run_translation(STATE.glosses)
    return {"ok": True, "word": word, "glosses": _snapshot()["glosses"]}


# ----------------------------------------------------------------------------
# Neural Malay TTS (Phase 3): POST /api/tts -> audio/mpeg bytes
# ----------------------------------------------------------------------------
# Windows ships no native ms-MY SpeechSynthesis voice, so browser
# speechSynthesis reads Malay with an English accent. This endpoint
# synthesizes natural Malaysian speech with Microsoft Edge Neural TTS
# (ms-MY-YasminNeural), falling back to gTTS when Edge is unreachable.
class _TTSCache:
    """Small LRU of sentence -> mp3 bytes so Replay and repeated sentences
    play instantly with zero synthesis delay."""

    def __init__(self, capacity=64):
        self.capacity = capacity
        self.lock = threading.Lock()
        self._map = OrderedDict()

    def get(self, text):
        with self.lock:
            if text in self._map:
                self._map.move_to_end(text)
                return self._map[text]
        return None

    def put(self, text, mp3_bytes):
        with self.lock:
            self._map[text] = mp3_bytes
            self._map.move_to_end(text)
            while len(self._map) > self.capacity:
                self._map.popitem(last=False)


TTS_CACHE = _TTSCache()
TTS_VOICE = "ms-MY-YasminNeural"


def _tts_synthesize(text: str) -> bytes:
    """text -> mp3 bytes. Edge Neural TTS first, gTTS as fallback.
    Raises only when BOTH engines fail (offline)."""
    import edge_tts
    import asyncio

    async def _edge():
        com = edge_tts.Communicate(text, voice=TTS_VOICE, rate="-10%")
        chunks = []
        async for chunk in com.stream():
            if chunk["type"] == "audio":
                chunks.append(chunk["data"])
        return b"".join(chunks)

    try:
        return asyncio.run(_edge())
    except Exception as e:
        print(f"tts: edge-tts failed ({type(e).__name__}: {e}) - trying gTTS",
              file=sys.stderr, flush=True)
    # secondary fallback: Google TTS (also mp3)
    from gtts import gTTS
    buf = io.BytesIO()
    gTTS(text=text, lang="ms").write_to_fp(buf)
    data = buf.getvalue()
    if not data:
        raise RuntimeError("gTTS produced empty audio")
    return data


class TTSBody(BaseModel):
    text: str


@app.post("/api/tts")
def tts(body: TTSBody):
    """Synthesize a Bahasa Melayu sentence into natural Malaysian speech.
    Returns audio/mpeg bytes directly; recent sentences are cached in memory
    so Replay is instantaneous."""
    text = (body.text or "").strip()
    if not text:
        return JSONResponse({"ok": False, "error": "empty text"},
                            status_code=400)
    cached = TTS_CACHE.get(text)
    if cached is not None:
        return Response(content=cached, media_type="audio/mpeg",
                        headers={"Cache-Control": "no-store"})
    try:
        mp3 = _tts_synthesize(text)
    except Exception as e:
        print(f"tts failed for {text!r}: {type(e).__name__}: {e}",
              file=sys.stderr, flush=True)
        # the frontend falls back to window.speechSynthesis when it gets 502
        return JSONResponse({"ok": False,
                             "error": f"tts unavailable: {type(e).__name__}"},
                            status_code=502)
    TTS_CACHE.put(text, mp3)
    return Response(content=mp3, media_type="audio/mpeg",
                    headers={"Cache-Control": "no-store"})


# ----------------------------------------------------------------------------
# Browser webcam stream (cloud mode): the visitor's browser captures frames
# with getUserMedia and pushes them for inference.
# ----------------------------------------------------------------------------
class PredictBody(BaseModel):
    """One webcam frame from the browser, tagged with the client's monotonic
    seq. seq gates application order: a stale packet (seq below the newest
    already seen) is dropped so late responses can never rewind the HUD.

    frame: base64 JPEG for the server-side MediaPipe pipeline (browser mode).
    keypoints: optional 258-float vector (pose 33x4 + left hand 21x3 + right
    hand 21x3) from the BROWSER-SIDE MediaPipe HandLandmarker + PoseLandmarker
    pair - stored for the overlay so landmarks render even while the server's
    own detector is busy. hand63: optional (63,) wrist-relative hand vector
    for Spell mode."""
    seq: int = 0
    frame: str | None = None      # base64-encoded JPEG (optional: keypoint
                                   # only clients may omit it)
    keypoints: list | None = None  # 258 floats (optional, browser MediaPipe)
    hand63: list | None = None     # 63 floats (optional, Spell mode)


@app.post("/api/predict")
def predict(body: PredictBody):
    """Frame inference endpoint for the /demo live loop.

    The browser POSTs each captured webcam frame (base64 JPEG + seq) here;
    the frame is fed into the shared BROWSER_FRAMES queue for the camera
    worker, and the response carries the worker's latest snapshot (current
    sign, glosses, landmarks for the canvas overlay) plus the echoed seq.

    Stale requests (seq < the newest already applied) are dropped: they
    return ok=False and never touch the sliding sequence buffers."""
    seq = int(body.seq or 0)
    with STATE.lock:
        if seq < STATE.latest_pred_seq:
            return JSONResponse({"ok": False, "stale": True, "seq": seq,
                                 "applied": STATE.latest_pred_seq})
        STATE.latest_pred_seq = seq
    if body.frame:
        try:
            jpeg = base64.b64decode(body.frame, validate=False)
            if not jpeg:
                raise ValueError("empty frame")
        except Exception:
            return JSONResponse({"ok": False, "error": "invalid base64 frame",
                                 "seq": seq}, status_code=400)
        # single HTTP feeder id: coexists with (and supersedes) any WebSocket
        BROWSER_FRAMES.submit("http", jpeg, seq)
    # browser-side MediaPipe keypoints (258-float): publish as the live
    # overlay landmarks so the /demo canvas draws them immediately, even
    # while the server-side detector has not produced a snapshot yet
    if body.keypoints and len(body.keypoints) == 258:
        _publish_landmarks(_landmarks_from_keypoints(body.keypoints))
    snap = _snapshot()
    snap.update({"ok": True, "seq": seq})
    return JSONResponse(snap)


# ----------------------------------------------------------------------------
# POST /api/predict_frame: server-side Python MediaPipe Holistic pipeline
# ----------------------------------------------------------------------------
@app.post("/api/predict_frame")
async def predict_frame(file: UploadFile = File(...), seq: int = Form(0)):
    """One webcam JPEG frame (multipart/form-data) -> full recognition.

    The browser captures 320x240 JPEGs from the local <video> and POSTs them
    here (~12-15 FPS, inFlight-gated, monotonic seq). The server runs
    demo.py's EXACT Python MediaPipe Holistic extraction (same landmarker,
    same 258-keypoint layout: pose 33x4 + left hand 21x3 + right hand 21x3),
    pushes the vector into the 30-frame sliding sequence buffer, and runs
    PyTorch inference for the active mode (BIM | ASL | Spell).

    ASYNC ON PURPOSE: torch on this Windows/Python build segfaults on any
    non-main thread (an access violation inside ATen), so model inference
    must run on the event-loop thread - which under uvicorn IS the process
    main thread. A sync (def) endpoint would land on a threadpool thread and
    crash the server.

    Stale packets (seq below the newest already applied) are dropped: they
    return ok=False and never touch the sliding sequence buffers. latest_seq
    resets to 0 whenever the camera starts or POST /api/mode switches mode,
    so a new session's frames are never mistaken for stale ones.
    """
    seq = int(seq or 0)
    with STATE.lock:
        if seq < STATE.latest_pred_seq:
            return JSONResponse({"ok": False, "stale": True, "seq": seq,
                                 "applied": STATE.latest_pred_seq})
        STATE.latest_pred_seq = seq

    predictor = _frame_predictor(force_load=True)
    if predictor is None:
        return JSONResponse({"ok": False, "seq": seq,
                             "error": "models not available"}, status_code=503)

    data = await file.read()
    if not data:
        return JSONResponse({"ok": False, "error": "empty frame",
                             "seq": seq}, status_code=400)
    t_req = profiling.start("request_total")
    result = predictor.feed(data)
    profiling.stop(t_req)
    if not result.get("ok"):
        status = 400 if result.get("error") in ("undecodable JPEG",
                                                "empty frame") else 503
        return JSONResponse({**result, "seq": seq}, status_code=status)

    # publish the live Top-1 (pre-threshold) for the HUD
    with STATE.lock:
        mode = STATE.mode
        if result.get("raw_top_sign"):
            STATE.current_sign = (result["raw_top_sign"],
                                  result.get("raw_confidence", 0.0))
        if mode != "SPELL" and result.get("glosses"):
            STATE.glosses = list(result["glosses"])

    done = result.get("sentence_done")
    if done:
        lang = "asl" if (mode == "ASL" and WORKER is not None
                         and WORKER.asl_model is not None) else "bim"
        threading.Thread(target=_run_translation, args=(done,),
                         kwargs={"source_lang": lang}, daemon=True).start()

    # full response contract: echoed seq + raw Top-1 + committed glosses +
    # spelled word + Malay sentence + lightweight 2D overlay landmarks
    snap = _snapshot()
    snap.update({
        "ok": True,
        "seq": seq,
        "mode": mode,
        "current_sign": snap.get("current_sign"),
        "confidence": (snap.get("current_sign") or {}).get("confidence", 0.0),
        "raw_top_sign": result.get("raw_top_sign"),
        "raw_confidence": result.get("raw_confidence", 0.0),
        "glosses": result.get("glosses") or snap.get("glosses"),
        "spelled_word": snap.get("spelled_word"),
        "malay_sentence": snap.get("malay_sentence"),
        "sentence_id": snap.get("sentence_id", 0),
        "status": snap.get("status"),
        "hands_present": result.get("hands_present", False),
        "landmarks": result.get("landmarks"),
    })
    return JSONResponse(snap)


# ----------------------------------------------------------------------------
# POST /api/predict_keypoints: browser-side MediaPipe -> server-side models
# ----------------------------------------------------------------------------
class KeypointBody(PredictBody):
    """One browser frame's MediaPipe keypoints for direct model inference.

    Same fields as PredictBody (seq / frame / keypoints / hand63): the
    browser tracker extracts the 258-float vector locally and POSTs it here;
    the server buffers it and runs SignNet/SpellMLP inference itself. In
    browser mode the JPEG frame still feeds the legacy camera-worker
    pipeline (overlay + /video_feed), exactly like /api/predict."""

    mode: str = ""       # optional explicit mode override ("BIM"|"ASL"|"SPELL")


@app.post("/api/predict_keypoints")
async def predict_keypoints(body: KeypointBody):
    """Stream-based keypoint inference endpoint for the /demo live loop.

    ASYNC ON PURPOSE: torch on this Windows/Python 3.15 build segfaults on
    any non-main thread (an access violation inside ATen), so model
    inference must run on the event-loop thread - which under uvicorn IS
    the process main thread. A sync (def) endpoint would land on a
    threadpool thread and crash the server.

    Sequence contract per request:
      1. stale-seq gate (identical to /api/predict),
      2. optional JPEG frame -> BROWSER_FRAMES (legacy overlay pipeline),
      3. 258-float keypoints -> KeypointPredictor buffer; inference runs
         every 3 frames once 12 hand-active frames are buffered, with the
         exact training normalization applied before the model,
      4. hand63 (Spell mode) -> dwell/commit logic + per-letter Top-1,
      5. response: snapshot + raw_top_sign / raw_confidence / buffer_fill
         so the HUD shows the live Top-1 prediction in real time.

    Spell-mode letters: the browser's wrist-relative (63,) vector is the
    SAME normalization prepare_spell.py trained on (wrist origin + palm
    scale), so it is classified as-is; dwell/commit is driven by hand
    presence, mirroring the camera-worker SpellTracker behavior with the
    calibrated spell_conf_min threshold.
    """
    seq = int(body.seq or 0)
    with STATE.lock:
        if seq < STATE.latest_pred_seq:
            return JSONResponse({"ok": False, "stale": True, "seq": seq,
                                 "applied": STATE.latest_pred_seq})
        STATE.latest_pred_seq = seq
        mode = STATE.mode
    if body.mode:
        requested = body.mode.strip().upper()
        if requested in ("BIM", "ASL", "SPELL") and requested != mode:
            with STATE.lock:
                STATE.mode = requested
                if requested != "SPELL":
                    STATE.spelled_word = ""
                    STATE.spell_letter = None
            mode = requested

    # legacy path: feed the JPEG to the camera worker's overlay pipeline
    if body.frame:
        try:
            jpeg = base64.b64decode(body.frame, validate=False)
            if not jpeg:
                raise ValueError("empty frame")
        except Exception:
            return JSONResponse({"ok": False, "error": "invalid base64 frame",
                                 "seq": seq}, status_code=400)
        BROWSER_FRAMES.submit("http", jpeg, seq)

    predictor = _keypoint_predictor()
    result = None
    if body.keypoints and len(body.keypoints) == 258:
        _publish_landmarks(_landmarks_from_keypoints(body.keypoints))
        if predictor is not None:
            if mode == "SPELL":
                result = _spell_from_hand63(body, predictor)
            else:
                result = predictor.feed(body.keypoints)
    elif mode == "SPELL" and body.hand63 and len(body.hand63) == 63:
        # keypoint-only spell clients (hand63 without a 258 vector)
        if predictor is None:
            predictor = _force_keypoint_predictor()
        if predictor is not None:
            result = _spell_from_hand63(body, predictor)

    snap = _snapshot()
    if result:
        # live Top-1 + buffer stats for the HUD, before any threshold
        with STATE.lock:
            STATE.current_sign = (result["raw_top_sign"], result["raw_confidence"])
        snap.update(result)
        if mode != "SPELL" and result.get("glosses"):
            with STATE.lock:
                STATE.glosses = list(result["glosses"])
        done = result.get("sentence_done")
        if done:
            lang = "asl" if (mode == "ASL" and WORKER is not None
                             and WORKER.asl_model is not None) else "bim"
            threading.Thread(target=_run_translation, args=(done,),
                             kwargs={"source_lang": lang}, daemon=True).start()
    snap.update({"ok": True, "seq": seq})
    return JSONResponse(snap)


def _spell_from_hand63(body, predictor):
    """Spell mode: classify the browser's (63,) wrist-relative vector with
    the dwell/commit tracker, returning the same status dict shape as
    KeypointPredictor.feed() (letter as raw_top_sign, spelled word in
    glosses, committed word as sentence_done)."""
    vec = np.asarray(body.hand63, dtype=np.float32).ravel() \
        if body.hand63 and len(body.hand63) == 63 else None
    letter, conf = None, 0.0
    worker = predictor.worker
    if vec is not None and worker.spell_model is not None:
        try:
            letter, conf = classify_spell(
                worker.spell_model, worker.spell_letters, vec)
        except Exception as e:
            print(f"keypoint predictor: spell inference failed "
                  f"({type(e).__name__}: {e})", file=sys.stderr, flush=True)
    now = time.time()
    spell = predictor.spell
    with STATE.lock:
        STATE.spell_letter = (letter, round(conf, 3)) if letter else None
    event = spell.update(letter, conf, letter is not None, now,
                         conf_min=worker.spell_conf_min)
    done = None
    if event == "appended":
        with STATE.lock:
            STATE.spelled_word = spell.text
    elif isinstance(event, tuple) and event[0] == "committed":
        word = event[1]
        with STATE.lock:
            STATE.spelled_word = ""
            if word:
                STATE.glosses = STATE.glosses + [word]
        if word:
            predictor.committed.append(word)
            done = [word]
    return {
        "ok": True,
        "mode": "SPELL",
        "raw_top_sign": letter,
        "raw_confidence": round(float(conf), 4),
        "buffer_fill": "1/30" if letter else "0/30",
        "glosses": _snapshot()["glosses"],
        "sentence_done": done,
        "hands_present": letter is not None,
    }


@app.websocket("/ws/frames")
async def ws_frames(ws: WebSocket):
    """Receive JPEG frames from the browser and feed the camera worker.

    Legacy binary-JPEG transport, kept for compatibility; the /demo page now
    uses the seq-gated POST /api/predict loop instead. Binary frames arrive
    unsequenced (seq=None) and flow through the same drop-oldest queue.

    Only meaningful in browser mode (ISYARATKU_FRAME_SOURCE=browser), but
    harmless otherwise - in local mode the worker reads the server webcam
    and submitted frames are simply ignored."""
    await ws.accept()
    sid = id(ws)
    print(f"ws/frames: browser stream connected ({sid})", flush=True)
    # in browser mode the worker should be running to consume these frames
    if FRAME_SOURCE == "browser" and WORKER is not None and not WORKER.is_running():
        WORKER.start()
    try:
        while True:
            msg = await ws.receive()
            if msg.get("type") == "websocket.disconnect":
                break
            data = msg.get("bytes")
            if data:
                BROWSER_FRAMES.submit(sid, data)
    except Exception:
        pass    # client vanished mid-frame; the drop-oldest queue self-heals
    finally:
        with BROWSER_FRAMES.lock:
            if BROWSER_FRAMES.active_id == sid:
                BROWSER_FRAMES.active_id = None
        print(f"ws/frames: browser stream disconnected ({sid})", flush=True)


@app.get("/api/source")
def frame_source():
    """Tell the frontend which frame source the server expects, so /demo can
    pick local MJPEG mode vs browser-stream mode automatically."""
    return {"source": FRAME_SOURCE}


@app.get("/api/profile")
def profile_stats(reset: str = ""):
    """Live per-stage timing table (ISYARATKU_PROFILE=1) + reset control.

    ?reset=1 clears the accumulators first so each measurement window starts
    clean; the response carries the same avg/p95 stats profiling.report()
    prints."""
    if reset == "1":
        profiling.reset()
    return JSONResponse({"enabled": profiling.ENABLED, "stats": profiling.stats()})


# ----------------------------------------------------------------------------
# WS /ws/stream: ultra-low-latency binary frame stream
# ----------------------------------------------------------------------------
@app.websocket("/ws/stream")
async def ws_stream(ws: WebSocket):
    """Binary JPEG frames in, compact JSON recognition payloads out.

    The browser sends each captured frame as raw bytes (await
    websocket.receive_bytes()); every frame is pushed into the 1-slot
    latest-frame buffer of the dedicated StreamPredictor worker (newer
    frames overwrite unread ones: zero backlog, tracking never trails).
    The response for each frame is the compact JSON payload: 3-decimal
    rounded normalized 2D landmarks (pose, left_hand, right_hand - face
    points never serialized), current_sign, confidence, raw_top_sign,
    raw_confidence, glosses, spelled_word, malay_sentence, status and
    sentence_id.

    Control: a TEXT message "latest" makes the server reply immediately
    with the newest processed payload without feeding a frame (used by
    tests and by clients that want a status refresh between frames).
    """
    await ws.accept()
    try:
        while True:
            msg = await ws.receive()
            if msg.get("type") == "websocket.disconnect":
                break
            data = msg.get("bytes")
            text = msg.get("text")
            if data:
                predictor = _stream_predictor()
                if predictor is None:
                    await ws.send_text(_dumps_compact({
                        "ok": False, "error": "models not available"}))
                    continue
                done_before = predictor.stats()["processed"]
                predictor.submit(data)
                # wait for the worker to finish ONE more frame (this one,
                # or a newer one that overwrote it): the response always
                # reflects the freshest state, never a backlog.
                payload = await _await_stream_result(predictor, done_before)
                t_enc = profiling.start("response_encode_send")
                await ws.send_text(_dumps_compact(_stream_payload(payload)))
                profiling.stop(t_enc)
            elif text == "latest":
                predictor = STREAM_PREDICTOR
                payload = (predictor.latest_result() if predictor else None) \
                    or {"ok": False, "error": "models not available"}
                await ws.send_text(_dumps_compact(_stream_payload(payload)))
    except Exception:
        pass        # client vanished mid-frame; the worker self-heals
    finally:
        pass


# Compact JSON encoder for the WS stream: no inter-field whitespace
# (separators=(",", ":")) and no ASCII escaping (client JSON.parse handles
# UTF-8). Precompiled once - json.JSONEncoder creation is not free at 60 Hz.
_STREAM_ENCODER = json.JSONEncoder(separators=(",", ":"), ensure_ascii=False,
                                   check_circular=False).encode


def _dumps_compact(payload):
    """Serialize one WS /ws/stream payload with minimal bytes."""
    return _STREAM_ENCODER(payload)


def _stream_payload(result):
    """FramePredictor response -> the compact WS /ws/stream JSON contract:
    current_sign, confidence, raw_top_sign, raw_confidence, glosses,
    spelled_word, malay_sentence, status, sentence_id + 3-decimal rounded
    normalized 2D landmarks (pose / left_hand / right_hand only - unused
    face points are never serialized, cutting the payload >80%).

    Also applies the SAME state publication the HTTP endpoint performs
    (live Top-1 -> STATE.current_sign, committed glosses -> STATE.glosses,
    finished sentence -> background translation), so the WS stream drives
    the HUD identically to POST /api/predict_frame."""
    # publish live Top-1 + committed glosses (same contract as /api/predict_frame)
    with STATE.lock:
        mode = STATE.mode
        if result.get("raw_top_sign"):
            STATE.current_sign = (result["raw_top_sign"],
                                  result.get("raw_confidence", 0.0))
        if mode != "SPELL" and result.get("glosses"):
            STATE.glosses = list(result["glosses"])
    done = result.get("sentence_done")
    if done:
        lang = "asl" if (mode == "ASL" and WORKER is not None
                         and WORKER.asl_model is not None) else "bim"
        threading.Thread(target=_run_translation, args=(done,),
                         kwargs={"source_lang": lang}, daemon=True).start()

    snap = _snapshot()
    raw_top = result.get("raw_top_sign")
    if raw_top is None and snap.get("mode") == "SPELL":
        letter = snap.get("spell_letter") or {}
        raw_top = letter.get("letter")
    return {
        "ok": result.get("ok", True),
        "mode": snap.get("mode"),
        "current_sign": snap.get("current_sign"),
        "confidence": (snap.get("current_sign") or {}).get("confidence", 0.0),
        "raw_top_sign": raw_top,
        "raw_confidence": result.get("raw_confidence", 0.0),
        "glosses": result.get("glosses") or snap.get("glosses"),
        "spelled_word": snap.get("spelled_word"),
        "malay_sentence": snap.get("malay_sentence"),
        "status": snap.get("status"),
        "sentence_id": snap.get("sentence_id", 0),
        "hands_present": result.get("hands_present", False),
        "landmarks": result.get("landmarks"),
    }


async def _await_stream_result(predictor, done_before, timeout=5.0):
    """Wait until the worker has fully processed one more frame (the
    submitted one, or a newer one that overwrote it), EVENT-DRIVEN: the
    worker signals an asyncio.Event via call_soon_threadsafe the moment a
    result lands, so the endpoint wakes with zero polling latency. On
    timeout degrade to the newest available result so the WS loop never
    stalls the client."""
    ev = predictor.bind_result_event(asyncio.get_running_loop())
    ev.set()          # already-processed results must not block the wait
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if predictor.stats()["processed"] > done_before:
            return predictor.latest_result()
        try:
            await asyncio.wait_for(ev.wait(), timeout=max(0.0, deadline - time.monotonic()))
        except asyncio.TimeoutError:
            break
        ev.clear()
    return predictor.latest_result() or {"ok": False, "error": "no result"}


@app.get("/api/state")
def state():
    snap = _snapshot()
    if WORKER is not None:
        snap.update(WORKER.snapshot())
    else:
        snap.update({"camera_state": "STOPPED", "session_id": 0,
                     "inference_active": False})
    return JSONResponse(snap)


# camera control: start/stop the webcam on user request ("Launch Live Demo").
# Both are idempotent and never spawn overlapping worker threads - the state
# machine in CameraWorker serializes rapid toggle sequences.
@app.post("/api/start")
def start_camera(source: str = ""):
    if WORKER is None:
        return JSONResponse({"ok": False, "error": "worker not initialized"},
                            status_code=500)
    if source.lower() == "browser":
        if WORKER.model is None:
            return {"ok": False, "error": "model not loaded",
                    "camera_state": "STOPPED", "session_id": WORKER.session_id}
        with STATE.lock:
            if STATE.status in ("idle", "ready"):
                STATE.status = "detecting"
            STATE.latest_pred_seq = 0
        if FRAME_PREDICTOR is not None:
            with FRAME_PREDICTOR.lock:
                FRAME_PREDICTOR.reset_buffers()
        return {"ok": True, "camera_state": "RUNNING",
                "session_id": WORKER.session_id}
    result = WORKER.start()
    if result.get("ok"):
        with STATE.lock:
            if WORKER.is_running() and STATE.status in ("idle", "ready"):
                STATE.status = "detecting"
            # a fresh camera session restarts the client's frame sequence:
            # reset the seq gate so early frames are never dropped as stale
            STATE.latest_pred_seq = 0
        if FRAME_PREDICTOR is not None:
            with FRAME_PREDICTOR.lock:
                FRAME_PREDICTOR.reset_buffers()
    return result


@app.post("/api/stop")
def stop_camera():
    if WORKER is None:
        return {"ok": True, "camera_state": "STOPPED", "session_id": 0}
    return WORKER.request_stop()


@app.post("/api/camera/stop")
def camera_stop_beacon():
    """sendBeacon target: releases the webcam when the demo page is left.

    navigator.sendBeacon POSTs with no body/JSON, so this endpoint must not
    require a request body. Same behavior as /api/stop."""
    return stop_camera()


@app.post("/api/clear")
def clear():
    with STATE.lock:
        STATE.glosses = []
        STATE.current_sign = None
        STATE.malay_sentence = ""
        STATE.translation_source = ""
        STATE.status = "idle"
        STATE.spelled_word = ""
        STATE.spell_letter = None
    return {"ok": True}


@app.post("/api/translate")
def translate_now():
    with STATE.lock:
        glosses = list(STATE.glosses)
    if not glosses:
        return JSONResponse({"ok": False, "error": "no glosses to translate"}, status_code=400)
    # run on a worker thread so an 8s API call never blocks the HTTP response
    threading.Thread(target=_run_translation, args=(glosses,), daemon=True).start()
    return {"ok": True, "status": "translating"}


class InjectBody(BaseModel):
    glosses: list


@app.post("/api/inject")
def inject(body: InjectBody):
    words = [str(g).strip().upper() for g in body.glosses if str(g).strip()]
    if not words:
        return JSONResponse({"ok": False, "error": "empty glosses"}, status_code=400)
    with STATE.lock:
        STATE.glosses = words
    _run_translation(words)
    return {"ok": True, "sentence": _snapshot()["malay_sentence"]}


async def mjpeg_frames(session_id=None):
    """Yield multipart/x-mixed-replace chunks from the latest annotated frame.

    Async so the event loop stays responsive while streaming (a sync generator
    would pin a threadpool thread for the connection's lifetime). Streams
    ONLY while the camera is STARTING/RUNNING for the given session; as soon
    as the camera stops (state STOPPING/STOPPED, or the session superseded),
    the loop breaks and the HTTP stream closes - so /video_feed never blocks
    server shutdown and can never resurrect a stopped camera.

    If no frame is available yet (camera warming up), waits briefly for a
    real frame, then falls back to a valid placeholder JPEG keepalive so
    clients (and tests) never see an empty multipart part.
    """
    # Wait up to ~2s for the camera's first real frame instead of streaming
    # placeholder-only chunks the instant the connection opens - but only
    # while the camera is actually on its way up for this session.
    deadline = time.monotonic() + 2.0
    while time.monotonic() < deadline:
        with STATE.lock:
            if STATE.frame_jpeg is not None:
                break
        if not _camera_stream_live(session_id):
            break
        await asyncio.sleep(0.02)

    boundary = b"--frame\r\n"
    last_sent_id = -1
    while _camera_stream_live(session_id):
        with STATE.lock:
            jpeg = STATE.frame_jpeg
            frame_id = STATE.frame_id
        if jpeg is not None:
            if frame_id != last_sent_id:
                last_sent_id = frame_id
                yield (boundary
                       + b"Content-Type: image/jpeg\r\n"
                       + f"Content-Length: {len(jpeg)}\r\n\r\n".encode()
                       + jpeg + b"\r\n")
        else:
            # No frame yet (camera warming up): yield a VALID placeholder
            # JPEG, not an empty part - an empty multipart part makes
            # browsers flag the stream as a broken image and stop decoding
            # it permanently, so the feed stays blank even once frames flow.
            yield (boundary
                   + b"Content-Type: image/jpeg\r\n"
                   + f"Content-Length: {len(_PLACEHOLDER_JPEG)}\r\n\r\n".encode()
                   + _PLACEHOLDER_JPEG + b"\r\n")
        await asyncio.sleep(1 / 30)


def _camera_stream_live(session_id=None):
    """/video_feed may keep streaming only while the camera is STARTING or
    RUNNING for the given session (any session if session_id is None)."""
    if WORKER is None:
        return False
    with WORKER.lock:
        if WORKER.camera_state not in ("STARTING", "RUNNING"):
            return False
        if session_id is not None and WORKER.session_id != session_id:
            return False        # a newer session superseded this stream
        return True


@app.get("/video_feed")
def video_feed(session_id: int = None):
    """MJPEG stream of the annotated camera frames. Does NOT start the
    camera - it only streams while the camera is on for the given session,
    and closes as soon as a stop is requested."""
    return StreamingResponse(
        mjpeg_frames(session_id),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma": "no-cache",
        },
    )


def _make_placeholder_jpeg():
    """1-pixel deep-navy JPEG shown while the camera warms up, so the
    browser's <img> MJPEG decoder always receives valid image parts."""
    ok, buf = cv2.imencode(
        ".jpg", np.full((2, 2, 3), (30, 14, 8), np.uint8),   # BGR #080E1E
        [cv2.IMWRITE_JPEG_QUALITY, 70])
    return buf.tobytes() if ok else b""


_PLACEHOLDER_JPEG = _make_placeholder_jpeg()


# Built SPA assets (JS/CSS bundles) - mounted last so the routes above
# (/, /demo, /api/*, /video_feed) take precedence. 404s anywhere else fall
# back to the SPA index so React Router handles client-side deep links.
#
# Caching: /assets/* filenames are content-hashed by vite (the hash changes
# on every rebuild), so they can be cached indefinitely. /models/* and
# /mediapipe/* change only when a model/wasm upgrade ships - "immutable
# month" lets returning visitors skip the ~32 MB re-download while a deploy
# still rolls out within a month. Plain /index.html and the SPA routes stay
# no-cache (the 404 fallback handler) so deploys appear immediately.
class _HashedStaticFiles(StaticFiles):
    """StaticFiles with a long immutable Cache-Control for versioned assets."""

    def file_response(self, *args, **kwargs):
        resp = super().file_response(*args, **kwargs)
        resp.headers["Cache-Control"] = "public, max-age=2592000, immutable"
        return resp


app.mount("/assets", _HashedStaticFiles(directory=DIST / "assets"),
          name="assets")

# On-device mode assets, self-hosted from frontend/public (copied into
# frontend/dist by vite build): the MediaPipe wasm/.task files and the ONNX
# models + label JSONs the browser fetches. Must 404 as real files (never
# the SPA shell) so a fetch() never parses HTML as binary.
if (DIST / "models").is_dir():
    app.mount("/models", _HashedStaticFiles(directory=DIST / "models"),
              name="models")
if (DIST / "mediapipe").is_dir():
    # Module-worker wasm re-evaluation aliases (see frontend
    # ondevice/models.js): tasks-vision 0.10.35 clears self.ModuleFactory
    # after the first landmarker, so each additional landmarker needs a
    # distinct import URL for the same wasm directory. StaticFiles mounts
    # do NOT normalize "/wasm/../wasm" paths and query strings land inside
    # the built path, so we expose /mediapipe/wasmN aliases of the same
    # directory instead (N = 1..6: 3 benchmark engines x 2 landmarkers for
    # pose+hand, plus margin). Registered BEFORE the parent /mediapipe
    # mount, or the parent would swallow them.
    for _n in range(1, 7):
        app.mount(f"/mediapipe/wasm{_n}",
                  _HashedStaticFiles(directory=DIST / "mediapipe" / "wasm"),
                  name=f"mediapipe-wasm-{_n}")
    app.mount("/mediapipe", _HashedStaticFiles(directory=DIST / "mediapipe"),
              name="mediapipe")
# Static asset extensions that must NEVER fall back to the SPA shell: a
# missing model/wasm/bundle request returning index.html makes the browser
# parse HTML as binary - MediaPipe then fails to initialize with a cryptic
# "failed to execute 'compile' on WebAssembly.Module" style error.
_STATIC_ASSET_EXTS = (".wasm", ".task", ".js", ".css", ".json", ".png",
                      ".jpg", ".jpeg", ".svg", ".webp", ".ico", ".woff",
                      ".woff2", ".ttf", ".map", ".onnx")


@app.exception_handler(404)
async def _spa_fallback(request, exc):
    """Unknown non-API paths return the SPA shell (client-side routing) -
    EXCEPT static asset extensions (missing .wasm/.task/.js/...), which get
    a plain 404 so clients see a real miss instead of HTML-as-binary.
    A real file in frontend/dist (e.g. /repro.html debug pages) is served
    before the SPA fallback kicks in."""
    path = request.url.path
    if path.startswith(("/api/", "/assets/", "/video_feed")):
        return JSONResponse({"detail": "Not Found"}, status_code=404)
    # a REAL file in frontend/dist (debug pages, worker scripts) is served
    # even for asset extensions; only a genuine MISS falls through to 404
    candidate = (DIST / path.lstrip("/")).resolve()
    try:
        inside = candidate.is_relative_to(DIST.resolve())
    except AttributeError:  # py<3.9 compat
        inside = str(candidate).startswith(str(DIST.resolve()))
    if inside and candidate.is_file():
        return FileResponse(candidate, headers={"Cache-Control": "no-cache"})
    if any(path.endswith(ext) for ext in _STATIC_ASSET_EXTS):
        return JSONResponse({"detail": "Not Found"}, status_code=404)
    candidate = (DIST / path.lstrip("/")).resolve()
    try:
        inside = candidate.is_relative_to(DIST.resolve())
    except AttributeError:  # py<3.9 compat
        inside = str(candidate).startswith(str(DIST.resolve()))
    if inside and candidate.is_file():
        return FileResponse(candidate, headers={"Cache-Control": "no-cache"})
    return _spa()


# ----------------------------------------------------------------------------
# Direct launch: `python server.py` (same behavior as the uvicorn CLI in the
# docstring / Procfile - ONE worker, because all live state is in-process).
# ----------------------------------------------------------------------------
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")),
                workers=1, log_level="info")
