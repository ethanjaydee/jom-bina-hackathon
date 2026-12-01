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
import json
import os
import sys
import threading
import time
import traceback
from collections import deque
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
import torch
from fastapi import FastAPI, WebSocket
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python import vision as mp_vision
from pydantic import BaseModel

import translator
from demo import (CONF_MIN, RAISE_FACTOR, SENTENCE_PAUSE, TASK_MODEL,
                  SignSegmenter, SentenceBuilder, classify, extract,
                  hands_raised, mp_draw, mp_hand_conn, mp_holistic)
from train import SignNet

MODEL_PATH = "out/best.pt"
LABELS_PATH = "out/labels.json"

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
        self.mode = "BIM"            # recognition language: BIM | ASL (UI toggle)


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


# ----------------------------------------------------------------------------
# Translation (runs on the calling thread's request, but off the camera thread)
# ----------------------------------------------------------------------------
def _run_translation(glosses):
    """Translate glosses -> Malay sentence and publish the result. Thread-safe.

    Never raises: any failure (network, API error) leaves state consistent and
    simply produces no new sentence.
    """
    with STATE.lock:
        if STATE.translating:
            return False
        STATE.translating = True
        STATE.status = "translating"
    try:
        used_key = bool(translator.ILMU_API_KEY)
        try:
            sentence = translator.translate(glosses)   # own 8s timeout + fallback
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

    def submit(self, socket_id, jpeg_bytes):
        """Called by the WebSocket handler (event loop thread)."""
        with self.lock:
            self.active_id = socket_id
            self.queue.append((socket_id, jpeg_bytes))
            self.arrived = True  # wake a waiting read

    def read(self, timeout=0.5):
        """Called by the camera thread; returns (ok, frame_bgr) like
        cap.read(). BGR conversion happens here so the worker loop is
        byte-for-byte identical for local and browser sources."""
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
        self.model = None
        self.classes = None
        self.device = torch.device("cpu")

    def load(self):
        """Main-thread setup: model weights only. Safe to call before
        start(); start() refuses to run without it."""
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

        model, classes = self.model, self.classes
        seg = SignSegmenter()          # clears the 30-frame sliding buffer
        builder = SentenceBuilder()    # no leftover glosses/timeouts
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
                else:
                    ok, frame = cap.read()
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
                    if not STATE.glosses and STATE.status in ("idle", "ready"):
                        STATE.status = "detecting" if raised else "idle"
                clip = seg.update(extract(res), raised)
                if clip is not None:
                    top = _classify_on_main(model, clip, classes)
                    word, conf = top[0]
                    with STATE.lock:
                        STATE.current_sign = (word, round(float(conf), 4))
                    if conf >= CONF_MIN:
                        builder.add(top, now)
                        with STATE.lock:
                            STATE.glosses = [c[0][0] for c in builder.signs]

                done = builder.check(now, raised or seg.recording)
                if done:
                    words = [s[0][0] for s in done]
                    threading.Thread(target=_run_translation, args=(words,),
                                     daemon=True).start()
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
                else:
                    print(f"camera worker: session {session_id} JPEG encode "
                          f"failed", file=sys.stderr, flush=True)
        finally:
            landmarker.close()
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
    """Switch the recognition language tag shown by the live HUD (BIM | ASL)."""
    mode = body.mode.strip().upper()
    if mode not in ("BIM", "ASL"):
        return JSONResponse({"ok": False, "error": "mode must be BIM or ASL"},
                            status_code=400)
    with STATE.lock:
        STATE.mode = mode
    return {"ok": True, "mode": mode}


# ----------------------------------------------------------------------------
# Browser webcam stream (cloud mode): the visitor's browser captures frames
# with getUserMedia and pushes JPEG bytes over this WebSocket.
# ----------------------------------------------------------------------------
@app.websocket("/ws/frames")
async def ws_frames(ws: WebSocket):
    """Receive JPEG frames from the browser and feed the camera worker.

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
