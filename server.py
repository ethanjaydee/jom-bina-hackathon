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
import math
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
from fastapi import FastAPI, File, Form, Request, UploadFile, WebSocket
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python import vision as mp_vision
from pydantic import BaseModel
from starlette.websockets import WebSocketDisconnect

import translator
import profiling
# GLOSS_* constants are re-exported (unused in-file) because the tests pin
# them as server.<name> to prove the JS mirror stays in sync.
from demo import (GLOSS_FAST_CONF, GLOSS_HOLD_FAST_SECONDS,  # noqa: F401
                  GLOSS_HOLD_GRACE_SECONDS, GLOSS_HOLD_SECONDS,  # noqa: F401
                  GLOSS_MIN_AGREE, GLOSS_SWITCH_LOCKOUT_SECONDS,  # noqa: F401
                  LOWER_DEBOUNCE_SECONDS, SIGNING_ZONE_MAX_Y,  # noqa: F401
                  TASK_MODEL, GlossHoldTracker, RaiseHandsGate, SignSegmenter,
                  SentenceBuilder, _zone_detail, classify, draw_overlay,
                  extract, hands_raised, mp_draw, mp_hand_conn)
from recognizer import (GestureRecognizer, clean_gloss, clean_gloss_list,
                        gloss_conf, classify as shared_classify)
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

# Raise-hands gating master switch (BIM/ASL). 0 disables the gate entirely
# (every hands-present episode commits through the recognizer's conf_min
# alone) - the diagnostic/repro tool compares registration with the gate on
# and off. Default: on.
RAISE_GATE_ENABLED = os.getenv("ISYARATKU_RAISE_GATE", "1") not in ("0", "false", "False")

app = FastAPI(title="IsyaratKu")


# ----------------------------------------------------------------------------
# Sessions (per client id / websocket connection)
# ----------------------------------------------------------------------------
# A Session owns ALL recognition/sentence/translation state for ONE visitor.
# `STATE` (the module-level AppState) IS the local-webcam/demo.py session -
# local mode and demo.py keep their single global session, but they go
# through this same abstraction so there is only one code path.
SESSION_IDLE_TTL_SECONDS = float(
    os.getenv("ISYARATKU_SESSION_TTL", "300"))   # idle expiry, refreshed on use
# Cap on CONCURRENT sessions with live frame streams (each holds its own
# Holistic VIDEO-mode landmarker, ~250 MB RSS). Visitors beyond the cap get
# an honest "server busy, try again" instead of corrupting other streams.
MAX_STREAM_SESSIONS = int(os.getenv("ISYARATKU_MAX_SESSIONS", "3"))


class Session:
    """All per-visitor state: sentence buffers, translation bookkeeping,
    mode, and (lazily) this session's own FramePredictor/StreamPredictor so
    the Holistic VIDEO-mode landmarker's tracking state is never shared
    between two live streams."""

    def __init__(self, session_id, worker, global_state):
        self.id = session_id
        self._worker = worker             # CameraWorker (shared model weights)
        self.state = global_state         # the AppState carrying the fields
        self.predictor = None             # lazy per-session FramePredictor
        self.stream = None                # lazy per-session StreamPredictor
        self.ws_connected = False         # a live /ws/stream connection
        self.last_seen = time.monotonic()

    def touch(self):
        self.last_seen = time.monotonic()

    @property
    def worker(self):
        """The shared CameraWorker (model weights + thresholds). Resolved
        lazily: sessions created before the lifespan preload (tests) pick up
        the live WORKER at first use."""
        w = self._worker
        if w is None and WORKER is not None:
            self._worker = w = WORKER
        return w

    @worker.setter
    def worker(self, w):
        self._worker = w

    def get_predictor(self):
        """This session's FramePredictor (its own landmarker + buffers),
        bound to THIS session's AppState - the predictor reads mode, glosses,
        spell buffer and gate state from it, so a session's recognizer never
        touches another session's (or the global) state."""
        if self.predictor is None:
            self.predictor = FramePredictor(self.worker, state=self.state)
        return self.predictor

    def get_stream(self):
        """This session's StreamPredictor worker (its own landmarker)."""
        if self.stream is None:
            self.stream = StreamPredictor(self.worker, self.get_predictor())
        return self.stream

    def close(self, timeout=1.0):
        """Release this session's native state (landmarker, worker thread)."""
        if self.stream is not None:
            self.stream.close(timeout=timeout)
            self.stream = None
        if self.predictor is not None:
            with self.predictor.lock:
                self.predictor._close_landmarker()
            self.predictor = None


class SessionRegistry:
    """session_id -> Session, with idle expiry. The GLOBAL session (STATE,
    local-webcam/demo.py mode) is entry None: it is never expired and never
    closed by the registry."""

    def __init__(self):
        self.lock = threading.RLock()
        self.sessions = {}                # id -> Session (None = global)

    def get(self, session_id, create=True):
        """Fetch (and touch) a session; create it when missing."""
        if session_id is None:
            return _global_session
        with self.lock:
            s = self.sessions.get(session_id)
            if s is None and create:
                s = Session(session_id, WORKER, AppState())
                self.sessions[session_id] = s
            if s is not None:
                s.touch()
            return s

    def remove(self, session_id):
        """Drop a session (websocket disconnect). Returns it for closing."""
        if session_id is None:
            return None
        with self.lock:
            return self.sessions.pop(session_id, None)

    def live_stream_count(self):
        """Sessions with an active /ws/stream connection."""
        with self.lock:
            return sum(1 for s in self.sessions.values() if s.ws_connected)

    def sweep(self):
        """Close + drop idle sessions (TTL since last use, no live WS)."""
        now = time.monotonic()
        expired = []
        with self.lock:
            for sid, s in list(self.sessions.items()):
                if not s.ws_connected and now - s.last_seen > SESSION_IDLE_TTL_SECONDS:
                    expired.append(self.sessions.pop(sid))
        for s in expired:
            s.close()
        return len(expired)

    def close_all(self):
        with self.lock:
            items = list(self.sessions.values())
            self.sessions.clear()
        for s in items:
            s.close()


SESSIONS = SessionRegistry()

# MODULE-COMPAT: the server's own local-webcam session. `STATE` is its
# AppState; FRAME_PREDICTOR/STREAM_PREDICTOR mirror its (lazily built)
# predictors so existing internal references and tests keep working.
_global_session = Session(None, None, None)
SESSIONS.sessions[None] = _global_session


def _state_for(session_id):
    """The AppState a request operates on. `None`/absent session -> the
    global (local-webcam) session's STATE; a session id -> that session's
    isolated state. This is THE pivot: every endpoint below resolves its
    state through this instead of touching STATE directly."""
    return SESSIONS.get(session_id).state


def _set_global_session_state():
    """Bind the global session's state to the module-level STATE (called
    once after STATE exists; keeps `STATE` as the global session's fields)."""
    _global_session.state = STATE



    def __init__(self):
        self.lock = threading.Lock()
        self.glosses = []            # raw glosses of the current sentence
        self.gloss_generation = 0     # invalidates an in-flight clear after /api/clear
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
        self.gating_state = "ready"  # ready | raised | registered (BIM/ASL)
        self.spelled_word = ""       # live fingerspelling buffer (Spell mode)
        self.spell_letter = None     # (letter, confidence) currently held under the hand
        self.landmarks = None        # last landmarks JSON snapshot for canvas overlays
        self.latest_pred_seq = 0     # highest /api/predict seq applied
        self.raise_diag = {}         # last "why not registered" diagnostic


# ----------------------------------------------------------------------------
# Shared state (written by the camera thread, read by the endpoints)
# ----------------------------------------------------------------------------
class AppState:
    def __init__(self):
        self.lock = threading.Lock()
        self.glosses = []            # raw glosses of the current sentence
        self.gloss_generation = 0     # invalidates an in-flight clear after /api/clear
        self.current_sign = None     # (gloss, confidence) of the last classified clip
        self.status = "idle"         # idle | detecting | translating | ready
        self.malay_sentence = ""     # last translated sentence
        self.translation_source = ""  # ilmu | fallback | ""
        self.sentence_id = 0         # increments on every new translated sentence
        self.translation_id = 0     # id assigned WITH the sentence at publish
                                    # time - id and sentence always arrive
                                    # together, never id-first
        self.requested_glosses = None   # exact gloss list of the in-flight/
                                    # last translation request (debug chip)
        self.translation_reply = "" # raw translator reply for the last request
        self.frame_jpeg = None       # last annotated frame, as JPEG bytes
        self.frame_id = 0            # monotonic counter, bumped per frame
        self.frame_event = threading.Event()  # set whenever a frame lands
        self.translating = False     # a translation request is in flight
        self.mode = "BIM"            # recognition mode: BIM | ASL | SPELL (UI toggle)
        self.gating_state = "ready"  # ready | raised | registered (BIM/ASL)
        self.spelled_word = ""       # live fingerspelling buffer (Spell mode)
        self.spell_letter = None     # (letter, confidence) currently held under the hand
        self.landmarks = None        # last landmarks JSON snapshot for canvas overlays
        self.latest_pred_seq = 0     # highest /api/predict seq applied
        self.raise_diag = {}         # last "why not registered" diagnostic


STATE = AppState()
_set_global_session_state()



def _snapshot(state=None):
    st = STATE if state is None else state
    with st.lock:
        return {
            "glosses": list(st.glosses),
            "current_sign": dict(zip(("gloss", "confidence"), st.current_sign))
            if st.current_sign else None,
            "status": st.status,
            "malay_sentence": st.malay_sentence,
            "translation_source": st.translation_source,
            "sentence_id": st.sentence_id,
            "translation_id": st.translation_id,
            "requested_glosses": st.requested_glosses,
            "translation_reply": st.translation_reply,
            "mode": st.mode,
            "gating_state": st.gating_state,
            "spelled_word": st.spelled_word,
            "spell_letter": dict(zip(("letter", "confidence"), st.spell_letter))
            if st.spell_letter else None,
            "landmarks": st.landmarks,
            "raise_diag": st.raise_diag or None,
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


# ----------------------------------------------------------------------------
# Translation (runs on the calling thread's request, but off the camera thread)
# ----------------------------------------------------------------------------
def _run_translation(glosses, source_lang="bim", gloss_generation=None,
                     session=None):
    """Translate glosses -> Malay sentence and publish the result. Thread-safe.

    source_lang: "bim" (BIM glosses, Malay keywords) or "asl" (ASL glosses,
    English keywords). API exceptions use the offline sentence fallback;
    empty results leave the current sentence and glosses untouched.

    session: the Session this translation belongs to (None = the global
    local-webcam session, exactly the old behavior). The REQUEST carries
    ONLY this snapshot's glosses - no previous sentences, no conversation
    history - and publishes ONLY into that session's state.

    An EMPTY gloss list is a no-op: ILMU is never called with nothing to
    translate (the endpoint layer already answers 400 "no glosses to
    translate"; this guard covers the recognizer-driven path too).

    The translator interface is STRINGS ONLY: every entry is normalized
    through clean_gloss at this boundary (variant labels like "beli_2" map
    to the base word, underscores to spaces, candidate pairs map to their
    top-1 label). An entry that is not a gloss label string or a (label,
    conf) pair raises a clear TypeError - a candidate list or dict is never
    str()-printed into the request.

    translation_id is assigned ONLY when the result arrives, atomically
    WITH the sentence, under st.lock: /api/state can never show a new id
    with an old/empty sentence. A client that sees a NEW id therefore has
    the sentence that belongs to it in the same payload, so the first
    translation of a session speaks immediately (and the second speaks the
    second sentence - never the previous one).
    """
    try:
        glosses = clean_gloss_list(glosses)
    except ValueError as e:
        raise TypeError(
            f"translator input must be plain gloss strings (or (label, conf) "
            f"pairs); {e}") from e
    st = STATE if session is None else session.state
    if session is None:
        session = _global_session
    # the global session's predictor mirrors FRAME_PREDICTOR (tests may
    # patch the module global with a stub); visitor sessions carry their own
    predictor = session.predictor if session.predictor is not None \
        else (FRAME_PREDICTOR if session.id is None else None)
    if not glosses:
        # never call ILMU with an empty list: clear no-op, nothing published
        if profiling.ENABLED:
            print(f"translation: session={session.id or 'global'} "
                  f"EMPTY gloss list - no request made",
                  file=sys.stderr, flush=True)
        return False
    with st.lock:
        if st.translating:
            return False
        if gloss_generation is None:
            gloss_generation = st.gloss_generation
        st.translating = True
        st.status = "translating"
        # diagnostics (?debug=1 chip): the EXACT list this request sends
        st.requested_glosses = list(glosses)
    try:
        if profiling.ENABLED:
            print(f"translation: session={session.id or 'global'} "
                  f"glosses={glosses} source={source_lang}",
                  file=sys.stderr, flush=True)
        used_key = bool(translator.ILMU_API_KEY)
        try:
            sentence = translator.translate(glosses, source_lang=source_lang)
        except Exception as e:
            print(f"translation error: {type(e).__name__}: {e}", file=sys.stderr)
            sentence = translator.offline_fallback(glosses)
        fallback_sentence = translator.offline_fallback(glosses)
        if not sentence or not sentence.strip():
            return False
        source = "ilmu" if used_key and sentence != fallback_sentence else "fallback"
        with st.lock:
            # raw reply for the ?debug=1 chip (exact request -> exact reply)
            st.translation_reply = sentence

        def publish():
            if st.gloss_generation == gloss_generation:
                if st.glosses[:len(glosses)] == glosses:
                    del st.glosses[:len(glosses)]
                if predictor is not None \
                        and predictor.committed[:len(glosses)] == glosses:
                    del predictor.committed[:len(glosses)]
                    if getattr(predictor, "sign_debug", None):
                        del predictor.sign_debug[:len(glosses)]
            st.malay_sentence = sentence
            st.translation_source = source
            st.sentence_id += 1
            # the id arrives WITH its sentence, atomically - never before
            st.translation_id = st.translation_id + 1
            st.status = "ready"

        if predictor is None:
            with st.lock:
                publish()
        else:
            with predictor.lock:
                with st.lock:
                    publish()
        if profiling.ENABLED:
            print(f"translation: session={session.id or 'global'} "
                  f"published id={st.translation_id} "
                  f"source={source} sentence={sentence!r}",
                  file=sys.stderr, flush=True)
        return True
    finally:
        with st.lock:
            st.translating = False
            if st.status == "translating":
                st.status = "ready" if st.malay_sentence else (
                    "detecting" if st.glosses else "idle")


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
    SentenceBuilder.check()'s return (list of per-sign top-3 candidates);
    only the CLEAN top-1 gloss strings are ever dispatched."""
    if not done:
        return
    words = clean_gloss_list(done)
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
    """JPEG frame -> Python Holistic landmarks -> 258-keypoint extraction ->
    the SHARED GestureRecognizer (demo.py's whole-clip segmentation +
    SentenceBuilder strategy, recognizer.py) -> SignNet / ASL / Spell
    inference.

    Thread safety: one global instance behind a lock (FastAPI serves the
    endpoint on the main/event-loop thread, but tests may call feed()
    directly from other threads).

    Per mode:
      * BIM / ASL: demo.py's exact SignSegmenter clip logic (START_FRAMES
        raised frames open a clip, END_FRAMES not-raised frames close it;
        the finished clip is classified ONCE, top-3 candidates). The
        RaiseHandsGate is a LAYER ON TOP: a clip only commits when the
        signing-zone gate is in its can_register window when the clip's
        classification lands.
      * Spell: demo.py's exact normalize_hand63() (wrist-relative,
        palm-scaled) is applied to the Holistic hand landmarks and fed to
        the dwell/commit SpellTracker.
    """

    MIN_ACTIVE_FRAMES = 6      # legacy constant, kept for API compat: the
                               # shared recognizer's clip logic decides when
                               # inference runs (a finished clip)
    INFER_EVERY = 1            # legacy constant, kept for API compat
    BUFFER_MAXLEN = 120        # legacy constant, kept for API compat: the
                               # shared recognizer owns the window length
    FIXED_LEN = 30             # (30,258) resample target (ASL contract;
                               # classify() resamples BIM to 64 internally)
    CONSISTENT_NEEDED = 2      # legacy constant, kept for API compat
    GLOSS_HOLD_S = GLOSS_HOLD_SECONDS        # legacy re-export
    GLOSS_HOLD_GRACE_S = GLOSS_HOLD_GRACE_SECONDS  # legacy re-export
    PAUSE_S = 1.6              # legacy constant, kept for API compat: the
                               # shared recognizer uses SENTENCE_PAUSE (3.0)

    def __init__(self, worker, state=None):
        self.worker = worker
        # per-session state (the global session's STATE keeps the legacy
        # default so demo.py-style single-session callers are unchanged)
        self.state = STATE if state is None else state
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
        # the SHARED recognizer: the exact demo.py state machine (one per
        # mode so a mode switch never leaks a half-open clip). conf_min is
        # resolved lazily per classification (ASL and BIM thresholds differ).
        self.bim_recognizer = GestureRecognizer(conf_min=None, use_time=True)
        self.asl_recognizer = GestureRecognizer(conf_min=None, use_time=True)
        self.client_clock_offset = None    # wall time - client ms (anchor)
        self.buffer = deque(maxlen=self.BUFFER_MAXLEN)   # compat surface
        self.active = 0        # frames with a visible hand, since last reset
        self.frame_count = 0   # frames since the last inference
        self.last_top = None   # (sign, conf) of the last model output
        self.hold = GlossHoldTracker()   # compat surface (tests read it)
        self.raise_gate = RaiseHandsGate()
        # BIM/ASL raise-episode diagnostics ("why is nothing registering"):
        # reason code + per-frame facts, refreshed on every gated frame and
        # published in /api/state + the WS response
        self._diag = {}
        self._diag_last_log = 0.0        # low-rate diagnostic logging
        self._gate_raised_last = False   # previous frame's gate raised state
        self.committed = []    # CLEAN gloss strings of the current sentence
                                # (top-1 labels, variant-normalized; mirrors
                                # the recognizer's SentenceBuilder - the UI
                                # chips and the translator share this list)
        self.sign_debug = []   # per-registered-sign debug metadata (top-k
                                # candidates + confidences), NEVER sent to
                                # the translator or shown as the translation
        self.last_hands_at = None   # wall time of the last hand-present frame
        self.spell = SpellTracker()
        self._pending_done = None   # sentence finished by _buffer_frame

    def _recognizer(self, mode):
        return self.asl_recognizer if mode == "ASL" else self.bim_recognizer

    def _sequence_now(self, client_ms, wall_now):
        """Client capture timestamp -> the recognizer's sequence clock.

        The first client-timestamped frame anchors offset = wall_now -
        client_ms; later frames map through the SAME offset, so the
        recognizer sees the client's own inter-frame deltas (network jitter
        and drops included - exactly what the hands actually did and when).
        Frames without a timestamp (HTTP path, pre-protocol clients) use
        wall time directly."""
        if client_ms is None:
            return wall_now
        with self.lock:
            if self.client_clock_offset is None:
                self.client_clock_offset = wall_now - client_ms / 1000.0
            return self.client_clock_offset + client_ms / 1000.0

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

    def _mode(self):
        with self.state.lock:
            return self.state.mode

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

    def feed_frame(self, frame, now=None, client_ms=None,
                   record_profile_completion=True):
        """One decoded BGR frame (the StreamPredictor worker calls this with
        the 256x192 downscaled frame; HTTP feeders go through feed()).

        client_ms: the frame's client capture timestamp (monotonic ms). The
        recognizer's sequence logic runs on a client-clock basis: the first
        client-timestamped frame anchors the offset, and subsequent frames
        use the client's own deltas, so network jitter/drops never distort
        sign timing. Wall-clock `now` remains the fallback (HTTP path, and
        all state that is not sequence timing).

        Lock discipline: self.lock is held ONLY around MediaPipe detection
        and buffer mutation. The PyTorch funnel (_infer_on_main) blocks on
        the main/event-loop thread, so holding self.lock across it would
        stall every event-loop caller of /api/mode or /api/start for the
        full funnel timeout. Inference therefore runs OUTSIDE self.lock
        (serialized between feeders by self.infer_lock, which the event
        loop never takes)."""
        now = time.time() if now is None else now
        seq_now = self._sequence_now(client_ms, now)
        try:
            with self.lock:
                t_hol = profiling.start("holistic")
                res = self._detect(frame)
                profiling.stop(t_hol)
                if res is None:
                    # graph missing/rebuilding THIS frame only: transient,
                    # the next frame gets a fresh graph
                    if self._mode() != "SPELL":
                        self.raise_gate.update(None, now)
                    return {"ok": True, "transient": True,
                            "raw_top_sign": self.last_top[0] if self.last_top else None,
                            "raw_confidence": self.last_top[1] if self.last_top else 0.0,
                            "glosses": list(self.committed),
                            "sentence_done": None,
                            "hands_present": False,
                            "gating_state": self.raise_gate.state}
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
                    sentence_done = None
                else:
                    is_spell = False
                    spell_vec = None
                    t_feature = profiling.start("feature_build")
                    kp = extract(res)
                    profiling.stop(t_feature)
                    t_buffer = profiling.start("sequence_buffer")
                    clip, sentence_done = self._process_gated(res, kp, mode,
                                                              now, seq_now)
                    self._buffer_frame(kp, now)
                    profiling.stop(t_buffer)

            # ---- torch inference: MAIN thread only, never under self.lock --
            if is_spell:
                result = self._spell_from_vector(spell_vec, now)
            elif clip is not None:
                with self.infer_lock:
                    result = self._infer_and_apply(clip, now, sentence_done)
            else:
                with self.lock:
                    result = self._sequence_status(now, sentence_done)

            # (the no-inference paths land here unchanged)

            with self.state.lock:
                self.state.landmarks = landmarks
            if record_profile_completion:
                profiling.frame_done()
            result.update({"ok": True, "landmarks": landmarks})
            return result
        except Exception as e:
            print(f"frame predictor: feed failed ({type(e).__name__}: {e})",
                  file=sys.stderr, flush=True)
            return {"ok": False, "error": f"{type(e).__name__}: {e}"}

    def _process_gated(self, res, kp, mode, now, seq_now):
        """The BIM/ASL sequence step (under self.lock): run the shared
        recognizer on the RAW hands-raised state, keep the raise gate in
        sync, and harvest the raise episode when the gate folds.

        THE INVARIANT (the raise-gate fix): the recognizer is fed EVERY
        frame regardless of the gate - the sliding window/pre-roll is
        already full the moment the hands cross into the signing zone, and
        a gate flicker never splits the clip. The gate is a commit filter
        only (one word per raise), with hysteresis: leaving `raised` needs
        LOWER_DEBOUNCE_SECONDS of continuously inactive hands AND no clip
        still held open by this raise."""
        # THE SHARED RECOGNIZER (demo.py's exact segmentation), fed the RAW
        # hands-raised state from the landmarks.
        raised = hands_raised(res)
        rec = self._recognizer(mode)
        # gated path: the episode survives the hands dropping until this
        # predictor harvests it (fallback + rearm)
        rec.episode_defer_close(True)
        clip, sentence_done = rec.update(kp, raised, seq_now)
        # the raise window stays open while the recognizer still holds this
        # raise's clip (assembly or classification): the gate must not fold
        # before the commit decision
        hold_open = bool(rec._clip_pending or rec.seg.recording)
        gate_before = self.raise_gate.state
        self.raise_gate.update(res, now, hold_open=hold_open)
        if self.raise_gate.state == "raised" and not self._gate_raised_last:
            # a NEW raise begins: reset any lingering episode bookkeeping
            # (an already-committed episode whose close was never harvested
            # must not block this raise's one commit) and stamp its start
            rec._episode_committed_reset()
            rec.episode_start(seq_now)
        self._gate_raised_last = self.raise_gate.state == "raised"
        # the raise folded (raised/registered -> ready past the debounce):
        # harvest the episode - if nothing committed, a confident candidate
        # of a long-enough raise registers now (the lowering fallback);
        # either way the episode closes so the NEXT raise can commit its
        # own word
        if gate_before in ("raised", "registered") \
                and self.raise_gate.state == "ready":
            self._episode_fallback_check(mode, now, seq_now)
        self._update_raise_diag(mode, res, now, seq_now)
        return clip, sentence_done

    def _buffer_frame(self, kp, now):
        """BIM / ASL legacy buffer bookkeeping (under self.lock): the shared
        GestureRecognizer owns the actual sequence logic; this only keeps
        the compat surface (buffer/active/last_hands_at) that tests and
        stats read."""
        kp = np.asarray(kp, dtype=np.float32).ravel()
        hands = self._hands_present(kp)
        self.buffer.append(kp)
        if hands:
            self.active += 1
            self.last_hands_at = now
        self.frame_count += 1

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
        st = self.state
        with st.lock:
            st.spell_letter = (letter, round(conf, 3)) if letter else None
        with self.lock:
            event = self.spell.update(letter, conf, letter is not None, now,
                                      conf_min=worker.spell_conf_min)
            done = None
            if event == "appended":
                with st.lock:
                    st.spelled_word = self.spell.text
            elif isinstance(event, tuple) and event[0] == "committed":
                word = event[1]
                with st.lock:
                    st.spelled_word = ""
                    if word:
                        st.glosses = st.glosses + [clean_gloss(word).upper()]
                if word:
                    self.committed.append(clean_gloss(word).upper())
                    done = [clean_gloss(word).upper()]
            return {
                "raw_top_sign": letter,
                "raw_confidence": round(float(conf), 4),
                "glosses": _snapshot(st)["glosses"],
                "sentence_done": done,
                "hands_present": letter is not None,
                "gating_state": self.raise_gate.state,
            }

    def _infer_and_apply(self, clip, now, sentence_done=None):
        """Sequence inference result application (under infer_lock, NEVER
        under self.lock across the torch funnel): run BIM/ASL classification
        on the main thread (ONE inference per finished clip - demo.py's
        per-clip classify), then apply the raise gate and append the word to
        the sentence, exactly as demo.py's main loop does.

        The raise gate is a LAYER ON TOP of the shared recognizer: the
        episode this clip belongs to (not the frame's instantaneous gate
        state) decides whether this is the raise's one commit. The episode
        stays open until this classification lands, so a clip that closed
        0.33 s after the hands left still commits - WITH THE HANDS DOWN:
        the classification landing IS the registration trigger when the
        raise produced it. Registration is confidence-agnostic (the top
        predicted word always registers; conf_min is diagnostics only)."""
        mode = self._mode()
        worker = self.worker

        def _run():
            if mode == "ASL" and worker.asl_model is not None:
                return classify_asl(worker.asl_model, clip, worker.asl_classes)
            return classify(worker.model, clip, worker.classes)

        top = None
        t_sign = profiling.start("signnet_inference")
        try:
            top = _infer_on_main(_run)
        except Exception as e:
            print(f"frame predictor: inference failed ({type(e).__name__}: {e})",
                  file=sys.stderr, flush=True)
        finally:
            profiling.stop(t_sign)
        if top is None:                    # funnel skipped: degrade, never crash
            with self.lock:
                self._recognizer(mode).clip_classified(False)
                return self._sequence_status(now, sentence_done)
        sign, conf = top[0]
        with self.lock:
            self.last_top = (sign, round(float(conf), 4))
            t_gloss = profiling.start("gloss_logic")
            rec = self._recognizer(mode)
            rec.conf_min = (worker.asl_conf_min if mode == "ASL"
                            and worker.asl_model is not None
                            else worker.bim_conf_min)
            # the raise gate is a commit filter: the episode decides the
            # raise's one word, not this frame's hands-down pose. The gate's
            # state at classify time is irrelevant: the episode stays open
            # (hold_open) exactly so a clip classifying 0.33 s after the
            # hands left still registers - the hands coming back down is
            # the registration trigger.
            committed = False
            if (not RAISE_GATE_ENABLED or rec.episode_can_commit()) \
                    and rec.commit(top, now):
                committed = True
            rec.clip_classified(committed)
            if committed:
                if RAISE_GATE_ENABLED:
                    self.raise_gate.register()
                self._diag_note_registered(sign, conf)
                # debug-only metadata: the raw top-k candidates behind this
                # registration (never sent to the translator, never shown
                # as the translation)
                self.sign_debug.append({
                    "gloss": clean_gloss(sign),
                    "confidence": round(float(conf), 4),
                    "top_k": [(clean_gloss(w), round(float(c), 4))
                              for w, c in (top or [])],
                    "at": now,
                })
            # self.committed mirrors the recognizer's live sentence (the
            # SentenceBuilder owns the words)
            self.committed = rec.glosses
            if sentence_done is not None:
                sentence_done = list(sentence_done)
            result = self._sequence_status(now, sentence_done)
            profiling.stop(t_gloss)
            return result

    def _episode_fallback_check(self, mode, now, seq_now):
        """The raise just folded (hands lowered past the debounce). Harvest
        the episode: ALWAYS close it (so the next raise can commit its own
        word); when nothing committed, the raise's best candidate that met
        the confidence gate registers now (the register-on-lowering
        fallback - at most one word per raise). Under self.lock."""
        rec = self._recognizer(mode)
        if not rec.episode_open:
            return
        if RAISE_GATE_ENABLED and not rec.episode_committed:
            self._episode_fallback_commit(mode, rec, now, seq_now)
        else:
            # committed already (or gate disabled): close the episode
            rec.episode_close_check(seq_now)

    def _episode_fallback_commit(self, mode, rec, now, seq_now):
        """The lowered-hands fallback commit itself: the raise's best
        candidate that met the confidence gate (most runs, highest mean
        confidence) registers the moment the hands come back down. Under
        self.lock."""
        candidate = rec.episode_close_check(seq_now)
        if candidate is None:
            return
        word, mean_conf, runs, raise_seconds = candidate
        # commit through the same path a hold-satisfied registration uses
        cands = [(word, float(mean_conf))]
        if rec.commit(cands, now) and not rec.episode_committed:
            rec.episode_mark_committed()
            self.committed = rec.glosses
            self._diag_note_registered(word, mean_conf)
            self.sign_debug.append({
                "gloss": clean_gloss(word),
                "confidence": round(float(mean_conf), 4),
                "top_k": [],
                "runs": runs,
                "fallback": "lowering-hands",
                "at": now,
            })
            # register() only works from "raised"; the gate has already
            # folded to ready, so drive the state directly for the hint UI
            self.raise_gate.state = "registered"
            self.raise_gate.lowered_since = now

    def _diag_note_registered(self, word, conf):
        """Record the successful registration in the diagnostics."""
        self._diag = {
            "reason": "registered",
            "reason_detail": f"{word} ({conf:.2f}) registered",
        }

    def _update_raise_diag(self, mode, res, now, seq_now):
        """Refresh the 'why is nothing registered' diagnostic (under
        self.lock). Single reason code + the supporting per-frame facts."""
        gate = self.raise_gate
        rec = self._recognizer(mode)
        zone = _zone_detail(res)
        win = rec.window_status(seq_now)
        conf_min = (self.worker.asl_conf_min if mode == "ASL"
                    and self.worker.asl_model is not None
                    else self.worker.bim_conf_min)
        top1, top_conf = (self.last_top if self.last_top else (None, 0.0))
        hold_elapsed = win.get("episode_raise_seconds", 0.0)
        # hold bookkeeping the segmenter tracks (agreement runs are per
        # clip: a closed clip IS the agreeing run; the count here is the
        # candidate pool size the fallback would pick from)
        agree = sum(runs for runs, _ in (rec._episode_candidates or {}).values())
        hands_visible = any(
            zone[s]["hand_detected"] for s in ("left", "right"))

        if gate.state == "registered":
            reason = "registered"
        elif not RAISE_GATE_ENABLED:
            reason = "gate_disabled"
        elif gate.state != "raised":
            reason = "gate_not_raised"
        elif win["clip_pending"]:
            reason = "classifying"
        elif win["recording"]:
            reason = "recording"
        elif not win["recording"] and not win["episode_open"]:
            reason = "window_not_full"
        elif not hands_visible:
            reason = "hands_not_visible"
        elif agree == 0:
            # no classification has landed for this raise yet (the clip is
            # still assembling); a landed low-confidence top-1 is NOT a
            # blocker anymore - it registers with the hands down
            reason = "no_candidate_yet"
        elif win["episode_committed"]:
            reason = "locked"
        elif hold_elapsed < GLOSS_HOLD_SECONDS:
            reason = "hold_not_elapsed"
        else:
            reason = "waiting_for_clip_close"

        self._diag = {
            "reason": reason,
            "mode": mode,
            "gate_state": gate.state,
            "gate_raised_now": gate.raised_now,
            "gate_flips_per_second": gate.flips_per_second,
            "zone": zone,
            "hands_visible": hands_visible,
            "window": {k: win[k] for k in (
                "window_frames", "window_full", "recording", "episode_open",
                "episode_committed", "clip_pending", "episode_raise_seconds")},
            "top1": top1,
            "top_conf": round(float(top_conf), 3),
            "conf_min": conf_min,
            "conf_gate_pass": bool(top1 is not None and top_conf >= conf_min),
            "agree_runs": agree,
            "hold_elapsed": round(float(hold_elapsed), 3),
            "hold_required": GLOSS_HOLD_SECONDS,
            "min_agree_required": GLOSS_MIN_AGREE,
            "at": now,
        }
        # low-rate diagnostic logging (profiler on)
        if profiling.ENABLED and now - self._diag_last_log >= 5.0:
            self._diag_last_log = now
            print(f"raise-diag: reason={reason} gate={gate.state} "
                  f"zone={zone['left']['in_zone']}/{zone['right']['in_zone']} "
                  f"win={win['window_frames']} raise={hold_elapsed:.2f}s "
                  f"top1={top1}({top_conf:.2f}) agree={agree}",
                  file=sys.stderr, flush=True)

    def _sequence_status(self, now, sentence_done=None):
        """Status dict for the sequence modes (under self.lock)."""
        done = getattr(self, "_pending_done", None) or sentence_done
        self._pending_done = None
        return {
            "raw_top_sign": self.last_top[0] if self.last_top else None,
            "raw_confidence": self.last_top[1] if self.last_top else 0.0,
            "glosses": list(self.committed),
            "sentence_done": done,
            "hands_present": bool(self.buffer) and self._hands_present(self.buffer[-1]),
            "gating_state": self.raise_gate.state,
            "raise_diag": self._diag or None,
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


def _frame_predictor(force_load=False, session=None):
    """Lazily build a FramePredictor once models are loadable. Returns None
    when the BIM model is unavailable (nothing trained yet). force_load
    loads the worker weights on demand (e.g. test setups that skip the
    lifespan preload).

    session None -> the GLOBAL predictor (FRAME_PREDICTOR, bound to the
    global session's STATE - the local-webcam/demo.py path). A session ->
    that session's own predictor with its own landmarker and buffers, so
    Holistic VIDEO-mode tracking state is never shared between visitors."""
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
    if session is None:
        if FRAME_PREDICTOR is None:
            FRAME_PREDICTOR = FramePredictor(WORKER)
            _global_session.predictor = FRAME_PREDICTOR
        return FRAME_PREDICTOR
    return session.get_predictor()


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
        self.slot_client_ms = None        # client capture timestamp of slot
        self.slot_enqueued_at = None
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
            self.slot_enqueued_at = None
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

    def submit(self, jpeg_bytes, client_ms=None):
        """Push one binary JPEG (with its optional client capture timestamp,
        monotonic ms) into the 1-slot buffer; a newer frame overwrites any
        unread one (latest-frame-wins). Returns the number of frames
        dropped so far (monotonic counter for tests/telemetry)."""
        with self.lock:
            if self._closed:
                return self.dropped
            if self.slot is not None:
                self.dropped += 1          # unread slot: stale, overwrite
                profiling.increment("frames_dropped_latest_wins")
            self.slot = jpeg_bytes
            self.slot_client_ms = client_ms
            self.slot_enqueued_at = time.perf_counter()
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
            return {
                "dropped": self.dropped,
                "processed": self.processed,
                "queue_depth": int(self.slot is not None),
            }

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
                client_ms = self.slot_client_ms
                enqueued_at = self.slot_enqueued_at
                self.slot = None
                self.slot_client_ms = None
                self.slot_enqueued_at = None
            self.wake.clear()
            if frame_bytes is None:
                continue
            try:
                response = self._process_frame(frame_bytes, enqueued_at,
                                               client_ms=client_ms)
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
        """JPEG bytes -> (aspect-preserving downscaled BGR, native (h,w)).

        The fast path (the /demo capture canvas, 256x192 from a 4:3 camera)
        skips the resize entirely when the frame is already within the
        STREAM_INFER bounds. Any other input is scaled to FIT the
        (256, 192)-width / (256, 256)-height box while PRESERVING ITS ASPECT
        RATIO: a squeezed frame measurably degrades landmark detection
        (65% -> 35% top-1 on the 20-clip ASL reference set - the training
        data is undistorted webcam video), so non-4:3 sources (square test
        clips, 16:9 cameras) must never be stretched to 256x192.
        FramePredictor._detect rebuilds the VIDEO-mode landmarker when
        dimensions change, so a mixed-size stream stays dimension-stable
        after each rebuild."""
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
        if w <= STREAM_INFER_W and h <= max(STREAM_INFER_H, STREAM_INFER_W):
            return frame, native             # small enough: undistorted passthrough
        t_rs = profiling.start("resize_preprocess")
        scale = min(STREAM_INFER_W / w, max(STREAM_INFER_H, STREAM_INFER_W) / h)
        small = cv2.resize(frame, (int(w * scale), int(h * scale)),
                           interpolation=cv2.INTER_LINEAR)
        profiling.stop(t_rs)
        return small, native

    def _process_frame(self, jpeg_bytes, enqueued_at=None, client_ms=None):
        """One frame end-to-end. Runs entirely on the worker thread except
        PyTorch (main-thread funnel). Returns the compact JSON payload, or
        None for undecodable frames (self-heals: the WS loop keeps sending).

        client_ms: the frame's CLIENT capture timestamp (monotonic ms from
        the browser), used as the recognizer's sequence clock so dropped or
        jittered frames never distort the sign segmentation timing.
        """
        with profiling.frame_scope():
            if enqueued_at is not None:
                profiling.record(
                    "server_queue_wait_ms",
                    (time.perf_counter() - enqueued_at) * 1000.0,
                )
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
            response = self.fp.feed_frame(
                small, now=time.time(), client_ms=client_ms,
                record_profile_completion=False)

            # Compact the landmark payload for the wire: 3-decimal rounded 2D
            # normalized points, face landmarks omitted entirely.
            t_response = profiling.start("response_build")
            if response.get("ok") and response.get("landmarks"):
                response["landmarks"] = _compact_landmarks(
                    response["landmarks"], native)
            profiling.stop(t_response)
            profiling.stop(t_all)
            profiling.frame_done()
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


def _stream_predictor(session=None):
    """Lazily build + start a StreamPredictor (per session). Returns None
    while the BIM model is unavailable (nothing trained yet).

    session None -> the GLOBAL predictor (local-webcam / tests / benchmark
    tools that connect without a session header). A session -> that
    session's own worker thread and landmarker."""
    global STREAM_PREDICTOR
    if session is None:
        if STREAM_PREDICTOR is None:
            fp = _frame_predictor(force_load=True)
            if fp is None:
                return None
            STREAM_PREDICTOR = StreamPredictor(WORKER, fp)
            _global_session.stream = STREAM_PREDICTOR
        STREAM_PREDICTOR.start()
        return STREAM_PREDICTOR
    fp = _frame_predictor(force_load=True, session=session)
    if fp is None:
        return None
    stream = session.get_stream()
    stream.start()
    return stream


# ----------------------------------------------------------------------------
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
        self.last_returned_at = None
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
        if f is not None:
            now = time.perf_counter()
            if self.last_returned_at is not None:
                profiling.record(
                    "camera_frame_interval_ms",
                    (now - self.last_returned_at) * 1000.0)
            self.last_returned_at = now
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
        # the SHARED recognizer (demo.py's exact state machine): local-webcam
        # and browser-stream sessions run the same recognition logic
        recognizer = GestureRecognizer(conf_min=None)
        seg, builder = recognizer.seg, recognizer.builder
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
                                STATE.glosses = clean_gloss_list(
                                    [c[0] for c in builder.signs])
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
                t_feature = profiling.start("feature_build")
                kp = extract(res)
                profiling.stop(t_feature)
                t_segment = profiling.start("segment_logic")
                clip, done = recognizer.update(kp, raised, now)
                profiling.stop(t_segment)
                if clip is not None:
                    t_sign = profiling.start("signnet_inference")
                    if mode == "ASL" and asl_model is not None:
                        top = _classify_asl_on_main(asl_model, clip, asl_classes)
                        conf_min = self.asl_conf_min
                    else:
                        top = _classify_on_main(model, clip, classes)
                        conf_min = self.bim_conf_min
                    profiling.stop(t_sign)
                    word, conf = top[0]
                    with STATE.lock:
                        STATE.current_sign = (word, round(float(conf), 4))
                    t_gloss = profiling.start("gloss_logic")
                    recognizer.conf_min = conf_min
                    recognizer.commit(top, now)
                    with STATE.lock:
                        STATE.glosses = recognizer.glosses
                    profiling.stop(t_gloss)
                t_gloss2 = profiling.start("gloss_logic")
                if done:
                    words = clean_gloss_list(done)
                    lang = "asl" if (mode == "ASL" and asl_model is not None) else "bim"
                    threading.Thread(target=_run_translation, args=(words,),
                                     kwargs={"source_lang": lang}, daemon=True).start()
                    with STATE.lock:   # sentence finished: reset the gloss strip
                        STATE.glosses = []
                profiling.stop(t_gloss2)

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
    # bind the global session to the real worker once it exists
    _global_session.worker = WORKER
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
        PredictBody.model_validate({"seq": 0})
    except Exception as e:
        print(f"warm-up skipped: {type(e).__name__}: {e}", file=sys.stderr)
    # idle-session sweeper: closes + drops visitor sessions whose TTL
    # expired (landmarkers, worker threads) so memory stays bounded
    async def _session_sweeper():
        while True:
            await asyncio.sleep(30.0)
            try:
                SESSIONS.sweep()
            except Exception as e:      # never let the sweeper die
                print(f"session sweep failed: {type(e).__name__}: {e}",
                      file=sys.stderr, flush=True)
    sweeper = asyncio.create_task(_session_sweeper())
    yield
    # shutdown
    sweeper.cancel()
    if WORKER:
        WORKER.stop()
    SESSIONS.close_all()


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


class ProfileRttBody(BaseModel):
    rtt_ms: float


class InjectBody(BaseModel):
    """Debug/session helper: seed this session's gloss list directly (used
    by the isolation tests and by ?debug=1 diagnostics). Accepts only whole
    gloss strings; never injects into another session. Entries may be bare
    labels or (label, conf) pairs - both are normalized to the clean label
    at the boundary; anything else is a 400."""
    glosses: list = []


def _session_id_from(request) -> "str | None":
    """X-Session-Id header (sent by the /demo page, regenerated per load).
    None -> the global local-webcam session."""
    sid = request.headers.get("x-session-id") if request is not None else None
    return sid.strip() if sid and sid.strip() else None


@app.post("/api/mode")
def set_mode(body: ModeBody, request: Request = None):
    """Switch the recognition mode used by the live HUD (BIM | ASL | SPELL).
    In ASL mode the out/asl_best.pt WLASL model classifies clips and glosses
    are translated as ASL (English) keywords; in SPELL mode the fingerspelling
    model + dwell timer build words letter-by-letter.

    Scoped to the caller's session (X-Session-Id): a mode switch resets only
    that session's buffers; another visitor's stream is untouched."""
    session = SESSIONS.get(_session_id_from(request))
    st = session.state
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
    with st.lock:
        st.mode = mode
        st.gating_state = "ready"
        if mode != "SPELL":
            st.spelled_word = ""
            st.spell_letter = None
        # a mode switch restarts the client's frame sequence: reset the seq
        # gate so the next camera session is never mistaken for stale packets
        st.latest_pred_seq = 0
    # the sliding sequence buffers belong to ONE mode at a time: flush them
    # (a half-filled BIM window must never leak into an ASL prediction).
    # Always THIS session's predictor - never the global one: building it
    # here is cheap (buffers only; the landmarker is still lazy), while
    # resetting the global predictor would corrupt another visitor's stream.
    predictor = session.get_predictor() if session.id is not None \
        else FRAME_PREDICTOR
    if predictor is not None:
        with predictor.lock:
            predictor.reset_buffers()
    return {"ok": True, "mode": mode}


@app.post("/api/spell/commit")
def spell_commit(request: Request = None):
    """Commit Word button: push the live spelled word into the sentence gloss
    list (users combine signs + spelled names, e.g. SAYA NAMA ALI)."""
    session = SESSIONS.get(_session_id_from(request))
    st = session.state
    with st.lock:
        word = st.spelled_word
        st.spelled_word = ""
        st.spell_letter = None
    if not word:
        return JSONResponse({"ok": False, "error": "nothing spelled yet"},
                            status_code=400)
    try:
        word = clean_gloss(word)
    except ValueError:
        word = ""
    if not word:
        return JSONResponse({"ok": False, "error": "nothing spelled yet"},
                            status_code=400)
    with st.lock:
        st.glosses = st.glosses + [word.upper()]
    _run_translation(st.glosses, session=session)
    return {"ok": True, "word": word, "glosses": _snapshot(st)["glosses"]}


@app.post("/api/inject")
def inject(body: InjectBody, request: Request = None):
    """Session-scoped debug surface: replace THIS session's gloss list.
    Only ever touches the caller's own session; used by the isolation tests
    and by ?debug=1 to prove which glosses a translation will snapshot.
    Non-string, non-(label, conf) entries are rejected with a 400 - a
    candidate list never enters session state."""
    session = SESSIONS.get(_session_id_from(request))
    st = session.state
    try:
        glosses = [clean_gloss(g).upper() for g in body.glosses]
    except ValueError as e:
        return JSONResponse({"ok": False, "error": str(e)}, status_code=400)
    with st.lock:
        st.glosses = glosses
    return {"ok": True, "glosses": _snapshot(st)["glosses"]}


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

    frame: base64 JPEG for the server-side recognition pipeline."""
    seq: int = 0
    frame: str | None = None      # base64-encoded JPEG


@app.post("/api/predict")
def predict(body: PredictBody, request: Request = None):
    """Queue a browser JPEG for server-side Holistic recognition.

    The frame is fed into the shared BROWSER_FRAMES queue and the response
    carries the latest server snapshot plus the echoed seq.

    Stale requests (seq < the newest already applied) are dropped: they
    return ok=False and never touch the sliding sequence buffers. The seq
    gate and the returned snapshot are scoped to the caller's session."""
    session = SESSIONS.get(_session_id_from(request))
    st = session.state
    seq = int(body.seq or 0)
    with st.lock:
        if seq < st.latest_pred_seq:
            return JSONResponse({"ok": False, "stale": True, "seq": seq,
                                 "applied": st.latest_pred_seq})
        st.latest_pred_seq = seq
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
    snap = _snapshot(st)
    snap.update({"ok": True, "seq": seq})
    return JSONResponse(snap)


# ----------------------------------------------------------------------------
# POST /api/predict_frame: server-side Python MediaPipe Holistic pipeline
# ----------------------------------------------------------------------------
@app.post("/api/predict_frame")
async def predict_frame(file: UploadFile = File(...), seq: int = Form(0),
                        request: Request = None):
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

    Scoped to the caller's session (X-Session-Id): the seq gate, the
    predictor (its own landmarker + buffers), and every published field
    belong to that session only.

    Stale packets (seq below the newest already applied) are dropped: they
    return ok=False and never touch the sliding sequence buffers. latest_seq
    resets to 0 whenever the camera starts or POST /api/mode switches mode,
    so a new session's frames are never mistaken for stale ones.
    """
    session = SESSIONS.get(_session_id_from(request))
    st = session.state
    seq = int(seq or 0)
    with st.lock:
        if seq < st.latest_pred_seq:
            return JSONResponse({"ok": False, "stale": True, "seq": seq,
                                 "applied": st.latest_pred_seq})
        st.latest_pred_seq = seq

    predictor = _frame_predictor(force_load=True, session=session)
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
    with st.lock:
        mode = st.mode
        st.gating_state = result.get("gating_state", st.gating_state)
        if result.get("raise_diag"):
            st.raise_diag = result["raise_diag"]
        if result.get("raw_top_sign"):
            st.current_sign = (result["raw_top_sign"],
                               result.get("raw_confidence", 0.0))
        if mode != "SPELL" and result.get("glosses"):
            st.glosses = clean_gloss_list(result["glosses"])
        gloss_generation = st.gloss_generation

    done = result.get("sentence_done")
    if done:
        try:
            words = clean_gloss_list(done)
        except ValueError as e:
            print(f"translation dispatch: rejecting non-string sentence "
                  f"payload ({e})", file=sys.stderr, flush=True)
            words = []
        lang = "asl" if (mode == "ASL" and WORKER is not None
                         and WORKER.asl_model is not None) else "bim"
        if words:
            threading.Thread(target=_run_translation, args=(words,),
                             kwargs={"source_lang": lang,
                                     "gloss_generation": gloss_generation,
                                     "session": session},
                             daemon=True).start()

    # full response contract: echoed seq + raw Top-1 + committed glosses +
    # spelled word + Malay sentence + lightweight 2D overlay landmarks
    snap = _snapshot(st)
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
        "raise_diag": result.get("raise_diag") or snap.get("raise_diag"),
        "landmarks": result.get("landmarks"),
    })
    return JSONResponse(snap)


# ----------------------------------------------------------------------------
@app.websocket("/ws/frames")
async def ws_frames(ws: WebSocket):
    """Receive JPEG frames for the legacy browser-fed camera worker.

    The /demo page uses /ws/stream. This compatibility endpoint feeds the
    CameraWorker's drop-oldest queue and does not accept browser landmarks.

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
    """Rolling live profiling statistics (opt out with ISYARATKU_PROFILE=0).

    ?reset=1 clears the accumulators first so each measurement window starts
    clean. The endpoint remains lightweight and does not log individual frames."""
    if reset == "1":
        profiling.reset()
    predictor = STREAM_PREDICTOR
    stream_stats = predictor.stats() if predictor else {
        "queue_depth": 0,
        "dropped": 0,
    }
    return JSONResponse({
        "enabled": profiling.ENABLED,
        "stats": profiling.stats(
            queue_depth=stream_stats["queue_depth"],
            dropped_total=stream_stats["dropped"],
        ),
    })


@app.post("/api/profile/rtt")
def record_profile_rtt(body: ProfileRttBody):
    """Accept the browser's infrequent application-level WebSocket RTT sample."""
    if not math.isfinite(body.rtt_ms) or not 0 <= body.rtt_ms <= 60000:
        return JSONResponse({"ok": False, "error": "rtt_ms must be between 0 and 60000"},
                            status_code=400)
    profiling.record("websocket_ping_rtt_ms", body.rtt_ms)
    return {"ok": True}


@app.websocket("/ws/ping")
async def ws_profile_ping(ws: WebSocket):
    """Low-cost app-level ping socket used to measure network RTT separately."""
    await ws.accept()
    try:
        while True:
            message = await ws.receive()
            if message.get("type") == "websocket.disconnect":
                break
            text = message.get("text")
            if text is None:
                continue
            try:
                body = json.loads(text)
            except json.JSONDecodeError:
                continue
            if not isinstance(body, dict) or body.get("type") != "ping":
                continue
            await ws.send_text(_dumps_compact({
                "type": "pong",
                "id": body.get("id"),
            }))
    except WebSocketDisconnect:
        return


# ----------------------------------------------------------------------------
# WS /ws/stream: ultra-low-latency binary frame stream
# ----------------------------------------------------------------------------
def _ws_session_id(ws) -> "str | None":
    """Session id of a /ws/stream connection: X-Session-Id header (test
    clients, curl-style tools) or ?session= query param (the browser's
    WebSocket API cannot set custom headers)."""
    sid = None
    try:
        sid = ws.headers.get("x-session-id")
    except Exception:
        sid = None
    if not sid:
        try:
            sid = ws.query_params.get("session")
        except Exception:
            sid = None
    sid = (sid or "").strip()
    return sid or None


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

    SESSIONS: the X-Session-Id header (the /demo page generates a fresh
    random one per page load) routes this connection to its OWN
    StreamPredictor + FramePredictor + AppState. Two visitors never share a
    Holistic VIDEO-mode landmarker (its tracking state would corrupt both
    streams) and never see each other's glosses/sentence. Connections
    without a header keep the legacy GLOBAL predictor (benchmark tools,
    stream_bench, older clients) - the local-webcam/demo.py path.

    Session cap: with MAX_STREAM_SESSIONS live session streams already
    running, a NEW session id gets a clear "server busy" error instead of
    degrading everyone's stream. The global (headerless) stream is exempt
    (it is the local-webcam path, which is single-user by definition).

    Control: a TEXT message "latest" makes the server reply immediately
    with the newest processed payload without feeding a frame (used by
    tests and by clients that want a status refresh between frames).
    """
    await ws.accept()
    session = SESSIONS.get(_ws_session_id(ws))
    session_is_global = session.id is None
    if not session_is_global:
        # cap concurrent per-session streams (memory + CPU honesty)
        with SESSIONS.lock:
            if SESSIONS.live_stream_count() >= MAX_STREAM_SESSIONS \
                    and not session.ws_connected:
                await ws.send_text(_dumps_compact({
                    "ok": False,
                    "error": "server busy: too many live sessions, "
                             "try again in a moment",
                    "busy": True,
                }))
                await ws.close()
                SESSIONS.sweep()
                return
            session.ws_connected = True
    last_frame_received_at = None
    try:
        while True:
            msg = await ws.receive()
            if msg.get("type") == "websocket.disconnect":
                break
            data = msg.get("bytes")
            text = msg.get("text")
            if data:
                received_at = time.perf_counter()
                if last_frame_received_at is not None:
                    profiling.record(
                        "server_frame_interval_ms",
                        (received_at - last_frame_received_at) * 1000.0)
                last_frame_received_at = received_at
                predictor = _stream_predictor(
                    None if session_is_global else session)
                if predictor is None:
                    await ws.send_text(_dumps_compact({
                        "ok": False, "error": "models not available"}))
                    continue
                done_before = predictor.stats()["processed"]
                # binary frame protocol: [u32 client_ms LE][JPEG bytes].
                # The client timestamp is the frame's CAPTURE time on the
                # browser's monotonic clock; frames without the header
                # (pre-protocol clients, tests) fall back to server wall
                # time. A packet under 4 bytes cannot carry a header.
                client_ms = None
                if len(data) >= 4:
                    maybe_jpeg = data[4:]
                    if maybe_jpeg[:2] == b"\xff\xd8":      # SOI after header
                        client_ms = int.from_bytes(data[:4], "little")
                        data = maybe_jpeg
                predictor.submit(data, client_ms=client_ms)
                profiling.record(
                    "frame_receive_submit_ms",
                    (time.perf_counter() - received_at) * 1000.0,
                )
                # wait for the worker to finish ONE more frame (this one,
                # or a newer one that overwrote it): the response always
                # reflects the freshest state, never a backlog.
                payload = await _await_stream_result(predictor, done_before)
                t_payload = profiling.start("response_payload_build")
                response = _stream_payload(payload, session=session)
                profiling.stop(t_payload)
                t_encode = profiling.start("response_json_encode")
                encoded = _dumps_compact(response)
                profiling.stop(t_encode)
                t_send = profiling.start("response_ws_send")
                await ws.send_text(encoded)
                send_ms = profiling.stop(t_send)
                profiling.attribute_after_result("response_ws_send", send_ms)
            elif text == "latest":
                predictor = session.stream or STREAM_PREDICTOR
                payload = (predictor.latest_result() if predictor else None) \
                    or {"ok": False, "error": "models not available"}
                await ws.send_text(_dumps_compact(
                    _stream_payload(payload, session=session)))
    except Exception:
        pass        # client vanished mid-frame; the worker self-heals
    finally:
        if not session_is_global:
            session.ws_connected = False
            session.touch()
            # disconnect cleanup: no live stream -> close its native state
            # after a short grace so a quick reconnect (page reload) can
            # reuse the session; otherwise the sweep/expiry reclaims it.
            if session.stream is not None and not session.ws_connected:
                SESSIONS.sweep()
        else:
            SESSIONS.sweep()


# Compact JSON encoder for the WS stream: no inter-field whitespace
# (separators=(",", ":")) and no ASCII escaping (client JSON.parse handles
# UTF-8). Precompiled once - json.JSONEncoder creation is not free at 60 Hz.
_STREAM_ENCODER = json.JSONEncoder(separators=(",", ":"), ensure_ascii=False,
                                   check_circular=False).encode


def _dumps_compact(payload):
    """Serialize one WS /ws/stream payload with minimal bytes."""
    return _STREAM_ENCODER(payload)


def _stream_payload(result, session=None):
    """FramePredictor response -> the compact WS /ws/stream JSON contract:
    current_sign, confidence, raw_top_sign, raw_confidence, glosses,
    spelled_word, malay_sentence, status, sentence_id + 3-decimal rounded
    normalized 2D landmarks (pose / left_hand / right_hand only - unused
    face points are never serialized, cutting the payload >80%).

    Also applies the SAME state publication the HTTP endpoint performs
    (live Top-1 -> current_sign, committed glosses -> glosses, finished
    sentence -> background translation), INTO THE CALLER'S SESSION - so the
    WS stream drives the HUD identically to POST /api/predict_frame, without
    ever crossing sessions."""
    if session is None:
        session = _global_session
    st = session.state
    # publish live Top-1 + committed glosses (same contract as /api/predict_frame)
    with st.lock:
        mode = st.mode
        st.gating_state = result.get("gating_state", st.gating_state)
        if result.get("raise_diag"):
            st.raise_diag = result["raise_diag"]
        if result.get("raw_top_sign"):
            st.current_sign = (result["raw_top_sign"],
                               result.get("raw_confidence", 0.0))
        if mode != "SPELL" and result.get("glosses"):
            st.glosses = clean_gloss_list(result["glosses"])
        gloss_generation = st.gloss_generation
    done = result.get("sentence_done")
    if done:
        try:
            words = clean_gloss_list(done)
        except ValueError as e:
            print(f"translation dispatch: rejecting non-string sentence "
                  f"payload ({e})", file=sys.stderr, flush=True)
            words = []
        lang = "asl" if (mode == "ASL" and WORKER is not None
                         and WORKER.asl_model is not None) else "bim"
        if words:
            threading.Thread(target=_run_translation, args=(words,),
                             kwargs={"source_lang": lang,
                                     "gloss_generation": gloss_generation,
                                     "session": session},
                             daemon=True).start()

    snap = _snapshot(st)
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
        "translation_id": snap.get("translation_id", 0),
        "gating_state": snap.get("gating_state", "ready"),
        "raise_diag": result.get("raise_diag") or snap.get("raise_diag"),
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
def state(request: Request = None):
    """The caller's session state. A NEW session always reports completely
    clean: empty glosses, empty sentence, sentence_id 0, ready gate. The
    response is dynamic per-session data -> never cached (no-store)."""
    session = SESSIONS.get(_session_id_from(request))
    snap = _snapshot(session.state)
    if WORKER is not None:
        snap.update(WORKER.snapshot())
    else:
        snap.update({"camera_state": "STOPPED", "session_id": 0,
                     "inference_active": False})
    return JSONResponse(snap, headers={"Cache-Control": "no-store"})


# camera control: start/stop the webcam on user request ("Launch Live Demo").
# Both are idempotent and never spawn overlapping worker threads - the state
# machine in CameraWorker serializes rapid toggle sequences.
@app.post("/api/start")
def start_camera(source: str = "", request: Request = None):
    """Browser-mode start is session-scoped (only the caller's buffers are
    reset); a local-camera start remains the global single-user path."""
    if WORKER is None:
        return JSONResponse({"ok": False, "error": "worker not initialized"},
                            status_code=500)
    session = SESSIONS.get(_session_id_from(request))
    st = session.state
    if source.lower() == "browser":
        if WORKER.model is None:
            return {"ok": False, "error": "model not loaded",
                    "camera_state": "STOPPED", "session_id": WORKER.session_id}
        with st.lock:
            if st.status in ("idle", "ready"):
                st.status = "detecting"
            st.latest_pred_seq = 0
            st.gating_state = "ready"
        # THIS session's predictor (building it here is buffers-only; the
        # landmarker stays lazy) - never the global one: a browser session
        # starting its camera must never reset another visitor's buffers.
        predictor = session.get_predictor() if session.id is not None \
            else FRAME_PREDICTOR
        if predictor is not None:
            with predictor.lock:
                predictor.reset_buffers()
        return {"ok": True, "camera_state": "RUNNING",
                "session_id": WORKER.session_id}
    result = WORKER.start()
    if result.get("ok"):
        with st.lock:
            if WORKER.is_running() and st.status in ("idle", "ready"):
                st.status = "detecting"
            # a fresh camera session restarts the client's frame sequence:
            # reset the seq gate so early frames are never dropped as stale
            st.latest_pred_seq = 0
            st.gating_state = "ready"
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


def reset_sentence(session, clear_translation=True):
    """ONE server-side clear function for a session. Clears:

      * the gloss list (st.glosses) and the snapshot generation (so any
        in-flight translation aborts its publish),
      * the spelled-word buffer + its live letter (SpellTracker reset),
      * the hold/candidate counters and cooldown for the current word
        (recognizer episode + candidate pool; the RAISE GATE returns to
        READY),
      * the pending-translation snapshot (translating flag stays with the
        in-flight thread, which now publishes nowhere),
      * the displayed translation / TTS text (when clear_translation - the
        user pressed Clear).

    Deliberately KEEPS: the live frame window's tracking state (the Holistic
    landmarker and its VIDEO-mode tracking are NOT touched) and
    `st.sentence_id` (history counter) - so signing continues smoothly
    through an in-session Clear. A brand-new session starts with everything
    empty anyway (fresh AppState + fresh predictor)."""
    st = session.state
    predictor = session.predictor if session.predictor is not None else None
    with st.lock:
        st.gloss_generation += 1       # in-flight translation now aborts
        st.glosses = []
        st.current_sign = None
        st.spelled_word = ""
        st.spell_letter = None
        if clear_translation:
            st.malay_sentence = ""
            st.translation_source = ""
            st.status = "idle"
    if predictor is not None:
        with predictor.lock:
            # spell dwell/commit state (candidate, cooldown, word buffer)
            predictor.spell.reset()
            # the sentence prefix mirror + episode/candidate bookkeeping;
            # reset_buffers() also rebuilds the shared recognizers' windows
            # (a CLEAR mid-sign restarts clip assembly exactly like a mode
            # switch, which is the pre-existing behavior for /api/mode)
            predictor.committed = []
            predictor.sign_debug = []
            predictor._pending_done = None
            for rec in (predictor.bim_recognizer, predictor.asl_recognizer):
                if rec is not None:
                    rec.reset()
            predictor.raise_gate.reset()
    else:
        # no live predictor: the global session's FRAME_PREDICTOR may exist
        # (HTTP path) - clear it too so the chips match server state exactly
        if FRAME_PREDICTOR is not None and session.id is None:
            with FRAME_PREDICTOR.lock:
                FRAME_PREDICTOR.spell.reset()
                FRAME_PREDICTOR.committed = []
                FRAME_PREDICTOR.sign_debug = []
                FRAME_PREDICTOR._pending_done = None
                for rec in (FRAME_PREDICTOR.bim_recognizer,
                            FRAME_PREDICTOR.asl_recognizer):
                    if rec is not None:
                        rec.reset()
                FRAME_PREDICTOR.raise_gate.reset()
    return True


@app.post("/api/clear")
def clear(request: Request = None):
    """Clear button: reset THIS session's sentence (glosses, spelled word,
    counters/cooldown, pending translation, displayed sentence + TTS text)
    through the single server-side reset_sentence(); another visitor's
    state is untouched."""
    session = SESSIONS.get(_session_id_from(request))
    reset_sentence(session, clear_translation=True)
    return {"ok": True, "glosses": [], "spelled_word": "",
            "malay_sentence": ""}


@app.post("/api/translate")
def translate_now(request: Request = None):
    """Translate THIS session's current glosses. The request snapshots ONLY
    that list (no previous sentences, no conversation history) and runs on a
    worker thread so an 8s API call never blocks the HTTP response."""
    session = SESSIONS.get(_session_id_from(request))
    st = session.state
    with st.lock:
        glosses = list(st.glosses)
        gloss_generation = st.gloss_generation
    try:
        # boundary validation: session glosses are plain strings by
        # construction; anything else is a hard 400, never str()-printed
        glosses = clean_gloss_list(glosses)
    except ValueError as e:
        return JSONResponse({"ok": False, "error": str(e)}, status_code=400)
    if not glosses:
        return JSONResponse({"ok": False, "error": "no glosses to translate"},
                            status_code=400)
    threading.Thread(target=_run_translation, args=(glosses,),
                     kwargs={"gloss_generation": gloss_generation,
                             "session": session},
                     daemon=True).start()
    return {"ok": True, "status": "translating",
            "requested_glosses": glosses}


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
# Caching: /assets/* filenames are content-hashed by vite, so they can be
# cached indefinitely. The SPA routes stay no-cache so deploys appear
# immediately.
class _HashedStaticFiles(StaticFiles):
    """StaticFiles with a long immutable Cache-Control for versioned assets."""

    def file_response(self, *args, **kwargs):
        resp = super().file_response(*args, **kwargs)
        resp.headers["Cache-Control"] = "public, max-age=2592000, immutable"
        return resp


app.mount("/assets", _HashedStaticFiles(directory=DIST / "assets"),
          name="assets")

# Static asset extensions that must NEVER fall back to the SPA shell.
_STATIC_ASSET_EXTS = (".wasm", ".task", ".js", ".css", ".json", ".png",
                      ".jpg", ".jpeg", ".svg", ".webp", ".ico", ".woff",
                      ".woff2", ".ttf", ".map")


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
