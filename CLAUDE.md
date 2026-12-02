# CLAUDE.md — IsyaratKu / Jom Bina repo context and state

This file is a full handoff document. Read it top to bottom before touching
anything. It records the repo architecture, everything that was changed in
the last two work sessions, the verification evidence, and — importantly —
an UNRESOLVED performance discrepancy that needs assessment.

## Quick orientation

- **Stack**: FastAPI backend (`server.py`) + React/Vite frontend
  (`frontend/`), live translator at `/demo`. Python venv at `venv/`
  (Python 3.15.2, Windows).
- **Models**: BIM SignNet (`out/best.pt`, 117 classes, (1,64,351) input),
  ASL SignNet (`out/asl_best.pt`, 20 classes, (1,30,351)), Spell MLP
  (`out/spell_best.pt`, (1,63)). **Never retrain or modify these.**
- **Run**: `venv/Scripts/python -m uvicorn server:app --host 0.0.0.0
  --port 8000`, then open `http://localhost:8000/demo` (frontend must be
  built: `cd frontend && npm run build`). Desktop demo: `demo.py`.
- **Tests**: `venv/Scripts/python -m pytest tests/ -q` (231 pass) and
  `cd frontend && npx vitest run src/ondevice/parity.test.js` (17 pass).
  Both suites were green at the last commit.
- **Spec**: `docs/ondevice_spec.md` is the single source of truth for the
  recognition pipeline (feature layout, left/right convention, thresholds,
  cadence, parity fixtures at `tests/fixtures/parity/`).

## Session 1 (commit f48196ec): left/right fix + on-device pipeline

### A) Left/right overlay bug — root cause and fix

**Symptom**: in the live overlay, a raised hand's wrist connected by a long
line across the chest to the far-side shoulder; arms looked swapped;
confidence low ("ayah" 48%).

**Measurement (Step 1)**: reconstructed raw (T,258) frames from the
normalized validation cache (`out/cache/val_*.pt`) and measured wrist
pairing distances across 1,484 clips / 93,040 frames:

| pairing | median dist | fraction < 0.15 |
|---|---|---|
| left-hand block ↔ pose 15 | 0.082 | 81.8% |
| left-hand block ↔ pose 16 | 1.021 | 2.6% |
| right-hand block ↔ pose 16 | 0.076 | 84.7% |
| right-hand block ↔ pose 15 | 1.622 | 1.6% |

**Conclusion**: the training convention is MediaPipe's **anatomical slots
on unmirrored frames** — the pipelines were already correct on the model
input side. The REAL bug was the overlay: `_pack_landmarks` in server.py
**compacted out** low-visibility pose landmarks (17–18 of 33 are gated
below visibility 0.5 on real frames), which shifted list indices so the
client's arm edges (11-13-15 / 12-14-16, connected by index) drew joints
to wrong neighbors.

**Fixes applied** (all verified by `tests/test_left_right.py`, 13 tests
with synthetic anatomy, mirrored and unmirrored):
- server.py `_pack_landmarks` / `_landmarks_from_keypoints`: gated
  landmarks become **null slots** (index == landmark id), never removed.
- Demo.jsx overlay: arm-focused topology (nose→shoulder fan, shoulder
  line, arms 11-13-15 / 12-14-16), hand wrists anchored to the
  **same-side** pose wrist (left hand → 15, right hand → 16), lerp
  preserves nulls.
- demo.py: new `draw_overlay()` with the same arm-anchored drawing
  (replaces `mp_draw.draw_landmarks` calls); server.py imports it.
- useBrowserCamera.js: camera request changed from 16:9 (640×360) to
  **4:3 (640×480)** — the 16:9 request was aspect-stretched into the
  256×192 capture canvas, degrading landmark quality (measured conf
  0.24 vs 0.29; mirrored input measured worse: gloss flip "abang" 0.47
  vs "hi" 0.29).

### B) On-device pipeline (server keeps translation/TTS/static only)

- `export_onnx.py`: exports SignNet BIM/ASL + SpellMLP to ONNX opset 17
  (dynamo=False — torch.compile unsupported on Python 3.15; export must
  run with the repo root NOT on sys.path because `profiling.py` shadows
  stdlib cProfile). Outputs in `frontend/public/models/` + label JSONs.
  ONNX vs PyTorch logit parity: max diff 2.4e-6, labels identical.
- `frontend/src/ondevice/`: `preprocess.js` (exact port of
  train.normalize/resample), `landmarks.js` (258-vector extraction +
  wrist-anchored slot assignment for the Pose+Hand fallback),
  `recognizer.js` (FramePredictor + SpellTracker port: window, gates,
  dwell), `models.js` (sessions + EP benchmark), `support.js` (capability
  probe), `parity.test.js`.
- Demo.jsx: on-device default, server `/ws/stream` fallback, "On-device"
  chip, camera+models released on leave. Sentences POST gloss lists to
  `/api/inject` (translation endpoint unchanged).
- server.py: `/models` + `/mediapipe` static mounts, `.onnx` in the
  404-asset extension list.
- 17 vitest parity tests vs Python fixtures: tensors ≤1e-5, probs ≤1e-4,
  identical labels (incl. left/right-hand-dominant clips).

## Session 2 (commit ca0af36b): performance work

### Step 1 profile (the numbers that drove every fix)

Measured via a temporary in-browser benchmark page (removed after) and the
new `?debug=1` overlay (`frontend/src/components/DebugOverlay.jsx` +
`frontend/src/ondevice/profiling.js`, stats also on
`window.__isyaratku`):

| measurement | WebGPU | WASM (SIMD) |
|---|---|---|
| SignNet BIM (1,64,351) | 20.2 ms | **6.7 ms** |
| SignNet ASL (1,30,351) | 17.6 ms | **3.2 ms** |
| Spell MLP (1,63) | 7.0 ms | **0.1 ms** |
| MediaPipe Holistic (GPU delegate) | **12–15 ms** | CPU delegate 42 ms |

Environment: COI=false, SAB=false, SIMD=true, 16 hw threads (in the test
browser). WebGPU is 2–4× SLOWER than WASM for the sign models — the GRU
ops fall back to CPU on WebGPU.

### Fixes applied (in order)

1. **EP per model**: classifiers run on WASM; landmark detection keeps the
   GPU delegate. Chosen by a load-time benchmark inside the worker
   (`models.js: pickModel`), automatic fallback, reported in the overlay.
2. **Cross-origin isolation**: COOP/COEP headers added to FastAPI
   (`_cross_origin_isolation_headers` middleware) and the Vite dev
   server; Google Fonts links made `crossorigin` in index.html. NOTE: the
   test browser reports COI=false anyway; real Chrome should get SAB.
3. **Cadence**: landmarks every frame; ONNX every 3rd frame, only when
   hands are visible. `recognizer.js: feedQuiet()/feedDwellOnly()` keep
   the buffer/pause clock in sync (server semantics preserved).
4. **Web Worker** (`recognizer.worker.js`, module worker): MediaPipe +
   ONNX + gloss logic all in the worker; main thread only captures
   `createImageBitmap` (transferable) and draws. Latest-frame-wins: a
   busy worker drops frames. Required:
   - upgrade `@mediapipe/tasks-vision` 0.10.21 → **0.10.35** (0.10.21
     throws "Module scripts don't support importScripts()" in module
     workers — this silently killed the worker entirely in the first
     session's build);
   - self-host `vision_wasm_module_internal.{js,wasm}` (module variant)
     and pass `isModuleWorker` to `FilesetResolver.forVisionTasks()`
     (detection: probe `importScripts("")` and catch TypeError);
   - **serialize** ONNX session creation (parallel create fails with
     "Session already started");
   - vite `worker: { format: "es" }` in vite.config.js.
5. **Allocations**: preallocated input tensors refilled in place
   (`SignModel._inputData/_input`), softmax into a reusable buffer.
6. **React/HUD**: worker posts stats at 2 Hz; overlay canvas drawing is
   rAF + refs (never React state) — unchanged from session 1.
7. **Runtime fallback probe**: after ~6s warm-up, if steady-state fps
   < 12, the session switches to the server path (Demo.jsx
   `schedulePerfProbe` / `measureInitialFps`).

### Verification at commit time

- 231 pytest + 17 vitest pass; frontend rebuilt; SPA + `/models/*` +
  `/mediapipe/*` serve over HTTP (200s with correct bytes).
- **Live in the test browser (real webcam)**: 27–28 FPS, `On-device ·
  wasm` chip visible, debug table: Holistic 14.7 ms avg / 19 ms p95,
  features 0.1 ms, delegate=GPU, EP=wasm for all 3 models.

## ⚠️ CURRENT PROBLEM — needs assessment

**The user reports still averaging 2–3 FPS** on their machine, despite the
above work measuring 27–28 FPS in my test environment. What I know:

1. My measurements came from the in-app embedded browser (IAB) driving the
   user's real webcam. The user presumably tests in their normal
   Chrome/Edge — different GPU/driver/codecs could behave very differently.
2. Possible causes to investigate, roughly ordered:
   - **The user may be on the OLD cached bundle**: the worker failed
     silently in earlier builds (importScripts bug) and fell back to the
     server path; a hard refresh / cache clear / new incognito window
     would rule this out. Check the "On-device · wasm" chip is present.
   - **`?debug=1` overlay missing** = no worker stats arriving = worker
     init failed again on their browser (e.g. module workers disabled,
     COOP/COEP breaking a cross-origin resource, or the EP benchmark
     failing on their GPU driver).
   - **Holistic GPU delegate failing** on their GPU → CPU delegate
     fallback (~42 ms/frame ≈ 20 FPS floor, not 2-3).
   - **The runtime fallback probe misfiring**: if on-device measured < 12
     fps it silently switched to the server path; a slow server path
     (server on a busy machine, WS latency) could then show 2-3 FPS. The
     chip disappearing + "Mod pelayan (peranti perlahan)" flash indicates
     this. The server path itself was measured at ~24-30 FPS local.
   - **Camera itself delivering few frames** (driver/privacy software),
     or the browser throttling rVFC in a background window.
   - **WASM single-threaded** (COI not honored) would be slower but not
     2-3 FPS given the measured 6.7 ms SignNet.
3. **First diagnostic steps for Claude**:
   - Have the user open `http://localhost:8000/demo?debug=1` in a normal
     Chrome window (foreground, hard-refresh with cache bypass) and read
     the overlay: fps, delegate (GPU vs CPU), chosen EP per model, COI,
     onnx runs/s. If the overlay never appears, the worker is failing —
     check the browser console for worker errors.
   - Check the bottom-left chip: "On-device · wasm" present? If absent,
     the runtime fallback switched to the server path — then profile the
     SERVER (ISYARATKU_PROFILE=1, `curl /api/profile`) to see whether
     server-side Holistic is the bottleneck.
   - `window.__isyaratku` in the page console exposes the same stats
     object the overlay reads.

## Repo-specific gotchas (learned the hard way)

- `profiling.py` at the repo root **shadows stdlib cProfile** when the
  repo root is on sys.path — breaks torch.onnx export and anything dynamo
  imports. `export_onnx.py` loads modules by file path to avoid it.
- torch 2.14 + Python 3.15: `torch.compile` unsupported → ONNX export
  needs `dynamo=False`; torch model() on non-main threads SEGFAULTS
  (server.py funnels all inference to the main thread — do not break
  that).
- MediaPipe Holistic VIDEO mode requires constant frame dimensions
  (dimension change poisons the graph — server.py rebuilds it).
- Python onnxruntime has NO cp315 wheel; verification uses
  onnxruntime-node (same engine as onnxruntime-web) via the vitest tests.
- The BIM training data is not on disk anymore (only the normalized
  `out/cache` tensors); `Data/keypoints_258` does not exist — Step 1
  measurements were reconstructed from the cache by inverting
  `train.normalize()`.

## Files touched across both sessions

server.py, demo.py, tests/test_server.py, tests/test_left_right.py (new),
tests/fixtures/parity/ (new), docs/ondevice_spec.md (new), export_onnx.py
(new), frontend: index.html, vite.config.js, package.json (+deps:
@mediapipe/tasks-vision@0.10.35, onnxruntime-web@1.22.0, vitest,
onnxruntime-node dev), public/models/ (new, ONNX + labels),
public/mediapipe/ (self-hosted wasm + .task incl. module variant),
src/ondevice/* (new), src/components/DebugOverlay.jsx (new),
src/pages/Demo.jsx, src/hooks/useBrowserCamera.js.
