"""
FastAPI bridge between the React (Vite) "IsyaratKu" frontend and the BIM
recognizer.

Serves the built React app (frontend/dist) as an SPA and runs the webcam +
MediaPipe + SignNet + SentenceBuilder pipeline in a background thread (all
state behind a lock). The endpoints never touch the camera directly, so the
frame loop never blocks.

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
import re
import sys
import threading
import time
import traceback
from collections import OrderedDict, deque
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
import torch
from fastapi import FastAPI, WebSocket
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python import vision as mp_vision
from pydantic import BaseModel

import translator
from demo import (CONF_MIN, RAISE_FACTOR, SENTENCE_PAUSE, TASK_MODEL,
                  SignSegmenter, SentenceBuilder, classify, extract,
                  hands_raised, mp_draw, mp_hand_conn, mp_holistic)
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

# "browser" = frames come from the visitor's webcam via WebSocket (cloud
# deployment); default (unset/anything else) = server-local webcam.
FRAME_SOURCE = os.getenv("ISYARATKU_FRAME_SOURCE", "local").lower()

app = FastAPI(title="IsyaratKu")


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


def _pack_landmarks(lms):
    """Landmark list -> fresh [[x, y], ...] (normalized, rounded). Reads the
    result immutably and allocates a new list, so one frame's landmarks can
    never overwrite another mid-read."""
    if not lms:
        return []
    return [[round(l.x, 4), round(l.y, 4)] for l in lms]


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
# without MediaPipe in play. Inference is therefore funneled to the main
# thread (uvicorn's event loop) via run_coroutine_threadsafe; the camera
# loop only feeds it clips.
MAIN_LOOP = None            # the running asyncio loop, set at startup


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
        self.asl_model = None                # ASL SignNet (out/asl_best.pt)
        self.asl_classes = None
        self.asl_conf_min = CONF_MIN         # calibrated per-model threshold
        self.spell_model = None              # Spell MLP (out/spell_best.pt)
        self.spell_letters = None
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
        self.asl_conf_min = float(meta.get("conf_min", CONF_MIN))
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
        self.spell_model = SpellMLP(n_classes=len(self.spell_letters))
        self.spell_model.load_state_dict(
            torch.load(model_file, map_location=self.device, weights_only=True))
        self.spell_model.eval()
        self.spell_model.to(self.device)
        # warm-up on the main thread (same ATen init reason as above)
        with torch.no_grad():
            self.spell_model(torch.zeros(1, 63))
        print(f"camera worker: Spell model loaded (A-Z)", flush=True)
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
                print(f"camera worker: session join timed out - still STOPPING",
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
            cap_released = self._run_teardown(session_id)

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
            return cap
        cap.release()
        cap = cv2.VideoCapture(index, cv2.CAP_MSMF)
        if cap.isOpened():
            return cap
        cap.release()
        return cv2.VideoCapture(index)      # default backend, last resort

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
            cap.set(cv2.CAP_PROP_FPS, 30)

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
        with self.lock:
            if self.stop_event is stop_event:
                self.camera_state = "RUNNING"
            # else: a stop already landed during init - the loop below exits
            # immediately via stop_event; never advertise RUNNING.
        try:
            while not stop_event.is_set():
                if self.frame_source is not None:
                    ok, frame = self.frame_source.read(timeout=0.5)
                    if ok:
                        # the decoder allocates a fresh array, but copy under
                        # the source lock's release anyway so annotation below
                        # can never race a shared buffer
                        frame = frame.copy()
                else:
                    ok, frame = cap.read()
                    if ok and frame is not None:
                        frame = frame.copy()
                if not ok or frame is None or frame.size == 0:
                    time.sleep(0.02)        # empty frame - never feed MediaPipe
                    continue

                ts_ms += 33                 # monotonic VIDEO-mode clock
                mp_img = mp.Image(image_format=mp.ImageFormat.SRGB,
                                  data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
                res = landmarker.detect_for_video(mp_img, ts_ms)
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
                                         conf_min=0.6)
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
                    mp_draw.draw_landmarks(frame, res.pose_landmarks, mp_holistic.POSE_LANDMARKS)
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
                clip = seg.update(extract(res), raised)
                if clip is not None:
                    if mode == "ASL" and asl_model is not None:
                        top = _classify_asl_on_main(asl_model, clip, asl_classes)
                        word, conf = top[0]
                        conf_min = self.asl_conf_min
                    else:
                        top = _classify_on_main(model, clip, classes)
                        word, conf = top[0]
                        conf_min = CONF_MIN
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
                mp_draw.draw_landmarks(frame, res.pose_landmarks, mp_holistic.POSE_LANDMARKS)
                mp_draw.draw_landmarks(frame, res.left_hand_landmarks, mp_hand_conn)
                mp_draw.draw_landmarks(frame, res.right_hand_landmarks, mp_hand_conn)
                disp = cv2.flip(frame, 1)
                ok2, buf = cv2.imencode(".jpg", disp,
                                        [cv2.IMWRITE_JPEG_QUALITY, 80])
                if ok2:
                    with STATE.lock:
                        _publish_frame(buf.tobytes())   # guard: buf is a real frame
                        _publish_landmarks(_landmarks_json(res, frame))
                else:
                    print(f"camera worker: session {session_id} JPEG encode "
                          f"failed", file=sys.stderr, flush=True)
        finally:
            landmarker.close()
            if hand_landmarker is not None:
                hand_landmarker.close()
            if cap is not None:
                cap.release()
                print(f"camera worker: session {session_id} released camera",
                      flush=True)
            else:
                print(f"camera worker: session {session_id} browser stream "
                      f"stopped", flush=True)


WORKER = None


@app.on_event("startup")
def _startup():
    global WORKER, MAIN_LOOP
    MAIN_LOOP = asyncio.get_running_loop()      # inference target (main thread)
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


@app.on_event("shutdown")
def _shutdown():
    if WORKER:
        WORKER.stop()


# ----------------------------------------------------------------------------
# Endpoints
# ----------------------------------------------------------------------------
# SPA routes served from frontend/dist (built via `npm run build` in frontend/).
SPA_ROUTES = ("/", "/demo", "/how-it-works", "/features", "/community", "/mission")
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
def spa_page():
    """React Router pages share one index.html; the client router picks the view."""
    return _spa()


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
    already seen) is dropped so late responses can never rewind the HUD."""
    seq: int = 0
    frame: str | None = None      # base64-encoded JPEG (optional: keypoint
                                   # only clients may omit it)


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
    snap = _snapshot()
    snap.update({"ok": True, "seq": seq})
    return JSONResponse(snap)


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
def start_camera():
    if WORKER is None:
        return JSONResponse({"ok": False, "error": "worker not initialized"},
                            status_code=500)
    result = WORKER.start()
    if result.get("ok"):
        with STATE.lock:
            if WORKER.is_running() and STATE.status in ("idle", "ready"):
                STATE.status = "detecting"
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
app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")


@app.exception_handler(404)
async def _spa_fallback(request, exc):
    """Unknown non-API paths return the SPA shell (client-side routing)."""
    if request.url.path.startswith(("/api/", "/assets/", "/video_feed")):
        return JSONResponse({"detail": "Not Found"}, status_code=404)
    return _spa()
