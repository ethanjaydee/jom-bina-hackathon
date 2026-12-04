# IsyaratKu repository guide

## Architecture

- FastAPI backend: `server.py`; React/Vite frontend: `frontend/`.
- `/demo` captures the browser camera locally and streams 256×192 JPEG
  frames to `/ws/stream`. The server runs MediaPipe Holistic, BIM/ASL/Spell
  inference, hold logic, and gloss assembly, then returns predictions and
  landmarks. The browser only previews frames and draws the returned overlay.
- `POST /api/predict_frame` remains a multipart-JPEG server recognition
  endpoint. The server webcam worker and desktop `demo.py` remain available
  for local use.
- `/words` reads the BIM, ASL, and Spell label files through `/api/words`.
  Translation and Malay TTS use the server; microphone reply uses browser
  SpeechRecognition.
- The pipeline, feature offsets, and left/right convention are documented in
  `docs/ondevice_spec.md`.

## Rollback and removal of browser recognition

The stable base was restored to `c707b87` ("Cleanup: delete unused assets
(screen.png mockup, .vscode) and dead imports", 2026-12-03) as a new commit
on the existing history; no history was rewritten. That revision already
contained the server and browser recognition paths, the left/right overlay
fix, hold-time logic, and the `/words` page.

The subsequent cleanup removes browser-side landmarking and recognition
because it was slower than the server fallback. The page now uses the server
stream as its only recognition path. The browser worker, model/wasm copies, model-export/parity support, runtime
probe, debug overlay, dependency
packages, keypoint-upload backend, and model static mounts are not part of
the application. The root `holistic_landmarker.task` and
`hand_landmarker.task` files remain server assets and are copied into the
Railway image.

## Important invariants

- Keep BIM, ASL, and Spell inference on the server. Do not add browser ML,
  feature detection, fallback probes, or browser model assets.
- Browser frames and desktop frames are unmirrored for detection. Mirror
  only the visible preview and overlay coordinates. Pose 15 is the
  anatomical left wrist; pose 16 is the right wrist. Preserve null pose
  slots and same-side arm/hand connections.
- Holistic runs in VIDEO mode with monotonically increasing timestamps.
  Reuse its landmarker; do not construct one per frame.
- PyTorch inference must remain on the main thread; this Windows/Python
  setup can crash when torch inference runs on a worker thread.
- `ISYARATKU_FRAME_SOURCE=browser` selects browser-supplied frames for cloud
  deployment. Unset or `local` retains the server's local-webcam behavior.
- Railway production uses `PORT=8080` and a matching domain target port. The
  container binds to `$PORT` and defaults to 8000 locally; keep those Railway
  settings aligned.
- Do not modify the trained model weights, label files, dataset, voice clips,
  root task files, virtual environment, or `.env` as part of routine
  frontend/server changes.

## Running and verification

```powershell
venv\Scripts\python -m uvicorn server:app --host 0.0.0.0 --port 8000
venv\Scripts\python -m pytest tests\ -q
Set-Location frontend
npm run build
```

For frontend development, run the API server and `npm run dev` in separate
terminals. Set `ISYARATKU_PROFILE=1` before starting the server to expose
per-stage timings at `/api/profile`; use `/api/profile?reset=1` to begin a
measurement window. The root `.task` files are copied by the Dockerfile and
must remain included in the build context.
