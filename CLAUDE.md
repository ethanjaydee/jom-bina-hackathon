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
terminals. Lightweight profiling is enabled by default and exposed at
`/api/profile`; set `ISYARATKU_PROFILE=0` to disable it, and use
`/api/profile?reset=1` to start a fresh measurement window. The profiler keeps
bounded 90-second rolling samples and does not log individual frames. The root
`.task` files are copied by the Dockerfile and must remain included in the
build context.

Run the camera-free stream benchmark from the repository root:

```powershell
venv\Scripts\python tools\stream_bench.py --url http://127.0.0.1:8000 --seconds 60
venv\Scripts\python tools\stream_bench.py --url https://isyaratku-production.up.railway.app --seconds 60
```

It loops a clip, resizes to 256×192, JPEG-encodes at quality 0.55, and uses
the demo's binary `/ws/stream` protocol, two-frame in-flight limit, and
500 ms stale timeout. It measures ping RTT on a separate `/ws/ping` socket
and prints a post-run `/api/profile` stage table. Pass `--clip <path>` to use
a different video.

## Initial 30 FPS baseline (2026-12-04)

The first measurements used opt-in server timing and did not meet the 30 FPS
tracking target:

| Measurement | Local server webcam path | Railway browser path |
|---|---:|---:|
| Tracking FPS (average / p5) | 1.0 / 1.0 | 21.2 / 8 |
| Display FPS (average / p5) | Not measured in browser | 48.0 / 46.7 |
| End-to-end latency (average / p95) | Not available | 105 / 175 ms |
| Camera frame interval (average / p95) | 1007 / 1015 ms | Server timing unavailable |
| Frame read wait (average / p95) | 480.82 / 513.61 ms | — |
| Holistic detection (average / p95) | 22.91 / 26.59 ms | Server timing unavailable |
| Feature build (average / p95) | 0.05 / 0.08 ms | Server timing unavailable |
| Overlay draw (average / p95) | 0.27 / 0.59 ms | Not separately timed |
| JPEG encode/publish (average / p95) | 1.78 / 2.42 ms | Server timing unavailable |

This local result was the server-webcam fallback, not the browser-to-server
stream; the initial browser camera test could not access its camera.
Railway's `/api/profile` was disabled at the time, so server-stage costs were
unavailable. The local fallback produced 59 frames in 60 seconds; it must not
be treated as a browser-stream measurement. No complete classifier clip was
produced, so SignNet was not exercised. These values are retained as a
historical baseline, not a result of the camera-free benchmark below.

## Streaming profiler and benchmark (2026-12-04)

The server profiler is now on by default and can be disabled with
`ISYARATKU_PROFILE=0`. `/api/profile` reports bounded rolling stage
percentiles (avg/p50/p95/p99/max), result-interval histogram, >150 ms stalls
with slowest measured stage and unattributed duration, latest-frame-wins drops,
current queue depth, process CPU, cgroup CPU/throttling counters when
available, and browser/benchmark WebSocket ping RTT. Samples are retained for
90 seconds (up to 6,000 per series); frames are not logged individually.

The checked-in `tests/fixtures/stream_bench.mp4` is a 14,328-byte synthetic
30-frame figure animation because the repository contained no recorded video
fixtures. MediaPipe detected no pose or hands in it, so the benchmark measures
JPEG receive/decode, Holistic, feature building, response work, and transport,
but SignNet and gloss-logic timings are correctly reported as unavailable.
Use a real sign clip with `--clip` before drawing conclusions about those
recognition stages.

Three 60-second local browser-protocol runs at 30 target FPS produced:

| Run | Tracking FPS avg / p5 / p50 | End-to-end latency avg / p95 / p99 | Stalls >150 ms | Client / server drops | WebSocket RTT avg / p95 |
|---|---:|---:|---:|---:|---:|
| 1 | 29.70 / 28.40 / 29.98 | 16.11 / 17.36 / 26.24 ms | 0 | 7 / 0 | 0.69 / 1.02 ms |
| 2 | 29.93 / 28.49 / 30.00 | 15.58 / 16.76 / 18.82 ms | 0 | 1 / 0 | 0.87 / 1.37 ms |
| 3 | 30.02 / 28.38 / 30.00 | 15.31 / 16.66 / 18.36 ms | 0 | 0 / 0 | 0.87 / 2.20 ms |

`Client drops / server latest-frame-wins drops` is shown in the drops column.
The three-run Holistic detector average was 13.31 ms (p95 14.51 ms); feature
building averaged 0.03 ms, server queue wait 0.12 ms, and response WebSocket
send 0.12 ms. Process CPU was 46–47% of one core; cgroup counters are
unavailable on this Windows host. No run had an inter-result or client stall
over 150 ms. One frame in run 1 had a 171.95 ms server-processing sample, but
the largest nested Holistic call was 69.03 ms, queue wait 14.51 ms, and
response send 0.68 ms. Most of that isolated frame outlier is not explained
by the measured inner stages; it did not create a >150 ms result gap, and the
data cannot distinguish scheduling from GC or another pause.

The 59-frame local-webcam result was investigated separately. The earlier
480 ms `LatestFrameReader.read()` waits indicate that no fresh frame was
available during those polls. A current backend probe opened both DirectShow
and MSMF at 640×480 / 30 FPS; each delivered ~28 FPS. The exact
`LatestFrameReader` then delivered 167 frames in six seconds (27.83 FPS,
35.35 ms average interval, zero poll timeouts). This rules out a reproducible
1 FPS backend or blocking-read defect; the earlier run was starved of camera
frames at that time, but the prior run did not capture enough device state to
identify whether contention, source selection, or camera availability caused
it. Both backends reported exposure -6; DirectShow did not expose a readable
auto-exposure value (-1), while MSMF reported 0. These backend-specific
settings do not establish low-light as the cause. No fallback code change was
justified.

There is no adaptive-quality logic: the browser remains fixed at 256×192 JPEG
quality 0.55, so quality/resolution oscillation is not a cause and no
hysteresis change was needed.

Railway measurements and deployment status will be appended after the
profiler-enabled deployment; the earlier UI-only Railway baseline above is
not comparable to the local camera-free stream benchmark.
