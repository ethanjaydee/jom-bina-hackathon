"""
FastAPI bridge between the Stitch "IsyaratKu" frontend and the BIM recognizer.

Serves frontend/ statically and runs the webcam + MediaPipe + SignNet +
SentenceBuilder pipeline in a background thread (all state behind a lock).
The endpoints never touch the camera directly, so the frame loop never blocks.

Run:  venv/Scripts/python -m uvicorn server:app --host 0.0.0.0 --port 8000
(keep demo.py closed - only one process can claim the webcam.)
"""
import asyncio
import json
import sys
import threading
import time
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
import torch
from fastapi import FastAPI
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
        self.translating = False     # a translation request is in flight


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
        }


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
class CameraWorker:
    """Webcam -> MediaPipe Holistic overlay -> SignNet -> SentenceBuilder.

    Reuses demo.py's exact extraction/segmentation/classification code so the
    web pipeline matches the desktop demo frame-for-frame.

    The model and landmarker are built on the MAIN thread (passing them in via
    load()): constructing torch modules on a worker thread segfaults on
    Windows when MediaPipe native code is also in play."""

    def __init__(self, camera_index=0):
        self.camera_index = camera_index
        self.thread = None
        self.stop_flag = threading.Event()
        self.model = None
        self.classes = None
        self.landmarker = None

    def load(self):
        """Main-thread setup: model weights + MediaPipe landmarker. Safe to call
        before start(); start() refuses to run without it."""
        labels_file = Path(LABELS_PATH)
        model_file = Path(MODEL_PATH)
        if not labels_file.is_file() or not model_file.is_file():
            print("camera worker: missing out/best.pt or out/labels.json - idle", flush=True)
            return False
        self.classes = json.loads(labels_file.read_text(encoding="utf-8"))["classes"]
        self.model = SignNet(n_classes=len(self.classes))
        self.model.load_state_dict(torch.load(model_file, map_location="cpu", weights_only=True))
        self.model.eval()
        self.landmarker = mp_vision.HolisticLandmarker.create_from_options(
            mp_vision.HolisticLandmarkerOptions(
                base_options=BaseOptions(model_asset_path=TASK_MODEL),
                running_mode=mp_vision.RunningMode.VIDEO,
            )
        )
        return True

    def start(self):
        if self.model is None and not self.load():
            return
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.thread.start()

    def stop(self):
        self.stop_flag.set()
        t = self.thread
        if t and t.is_alive():
            t.join(timeout=5)

    def _run(self):
        cap = cv2.VideoCapture(self.camera_index, cv2.CAP_DSHOW)
        if not cap.isOpened():
            print(f"camera worker: cannot open camera {self.camera_index} - idle", flush=True)
            return
        cap.set(cv2.CAP_PROP_FPS, 30)

        model, classes, landmarker = self.model, self.classes, self.landmarker
        seg = SignSegmenter()
        builder = SentenceBuilder()
        timestamp_ms = 0
        try:
            while not self.stop_flag.is_set():
                ok, frame = cap.read()
                if not ok:
                    time.sleep(0.05)
                    continue

                mp_img = mp.Image(image_format=mp.ImageFormat.SRGB,
                                  data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
                timestamp_ms += 33
                res = landmarker.detect_for_video(mp_img, timestamp_ms)

                now = time.time()
                raised = hands_raised(res)
                with STATE.lock:
                    if not STATE.glosses and STATE.status in ("idle", "ready"):
                        STATE.status = "detecting" if raised else "idle"
                clip = seg.update(extract(res), raised)
                if clip is not None:
                    top = classify(model, clip, classes)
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

                # annotate + encode for the MJPEG stream
                mp_draw.draw_landmarks(frame, res.pose_landmarks, mp_holistic.POSE_LANDMARKS)
                mp_draw.draw_landmarks(frame, res.left_hand_landmarks, mp_hand_conn)
                mp_draw.draw_landmarks(frame, res.right_hand_landmarks, mp_hand_conn)
                disp = cv2.flip(frame, 1)
                ok2, buf = cv2.imencode(".jpg", disp, [cv2.IMWRITE_JPEG_QUALITY, 80])
                if ok2:
                    with STATE.lock:
                        STATE.frame_jpeg = buf.tobytes()
        finally:
            landmarker.close()
            cap.release()
            print("camera worker: released camera", flush=True)


WORKER = None


@app.on_event("startup")
def _startup():
    global WORKER
    WORKER = CameraWorker()
    WORKER.start()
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
@app.get("/")
def index():
    return FileResponse(Path(__file__).parent / "frontend" / "index.html")


@app.get("/api/state")
def state():
    return JSONResponse(_snapshot())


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


async def mjpeg_frames():
    """Yield multipart/x-mixed-replace chunks from the latest annotated frame.

    Async so the event loop stays responsive while streaming (a sync generator
    would pin a threadpool thread for the connection's lifetime). When no
    frame is available yet (camera warming up), a keepalive chunk is yielded
    so clients (and tests) never block forever.
    """
    boundary = b"--frame\r\n"
    while True:
        with STATE.lock:
            jpeg = STATE.frame_jpeg
        if jpeg is not None:
            yield (boundary
                   + b"Content-Type: image/jpeg\r\n"
                   + f"Content-Length: {len(jpeg)}\r\n\r\n".encode()
                   + jpeg + b"\r\n")
        else:
            yield boundary + b"Content-Type: image/jpeg\r\nContent-Length: 0\r\n\r\n\r\n"
        await asyncio.sleep(1 / 30)


@app.get("/video_feed")
def video_feed():
    return StreamingResponse(mjpeg_frames(),
                             media_type="multipart/x-mixed-replace; boundary=frame")


# static assets (DESIGN.md, screen.png, app.js...) - mounted last so / and
# the API routes above take precedence.
app.mount("/static", StaticFiles(directory=Path(__file__).parent / "frontend"), name="static")
