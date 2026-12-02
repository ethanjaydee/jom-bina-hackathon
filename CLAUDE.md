# CLAUDE.md — IsyaratKu / Jom Bina repo context and state

This file is a full handoff document. Read it top to bottom before touching
anything. It records the repo architecture, everything that was changed in
each work session, the verification evidence, and the current release state.

## Quick orientation

- **Stack**: FastAPI backend (`server.py`) + React/Vite frontend
  (`frontend/`), live translator at `/demo`, vocabulary page at `/words`.
  Python venv at `venv/` (Python 3.15.2, Windows).
- **Models**: BIM SignNet (`out/best.pt`, 117 classes, (1,64,351) input),
  ASL SignNet (`out/asl_best.pt`, 20 classes, (1,30,351)), Spell MLP
  (`out/spell_best.pt`, (1,63)). **Never retrain or modify these.**
- **Run**: `venv/Scripts/python -m uvicorn server:app --host 0.0.0.0
  --port 8000`, then open `http://localhost:8000/demo` (frontend must be
  built: `cd frontend && npm run build`). Desktop demo: `demo.py`.
- **Tests**: `venv/Scripts/python -m pytest tests/ -q` (255 pass) and
  `cd frontend && npx vitest run src/ondevice/` (45 pass: 17 parity + 10
  probe + 18 hold). Both suites were green at the last commit.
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

## Session 3: the 2–3 FPS root cause + full instrumentation

### What the user's overlay told us (input to this session)

fps 2.3, onnx runs/s 0.53, frames 81, delegate: GPU, EP bim/asl/spell =
wasm (benchmarks 3.76/2.1/0.06 ms), COI=true, SAB=true, SIMD=true,
threads=16. Classifiers were NOT the bottleneck: at 2.3 fps each frame
cost ~430 ms in landmark detection or the capture→worker→result chain,
and the overlay had no per-stage timings to say which.

### ROOT CAUSE (three compounding bugs, all in the worker init path)

Found by instrumenting (Step 1) and an isolated worker repro page
(`/repro.html`, since removed):

1. **`benchEngine` never awaited `makeEngine()`** (models.js): the async
   factory returned a Promise, `engine.detect()` threw TypeError, the
   try/catch swallowed it, and **every engine "failed"** →
   `loadOnDeviceModels` threw "no landmark engine available" → worker
   initError → the main thread's catch switched to the SERVER path.
   The server path then ran at 2–3 fps on the user's machine (server
   Holistic on a busy machine). The 27–28 fps test-browser session in
   Session 2 predated the engine-benchmark refactor, so it never hit this.
2. **`init()` read `models.engine.name` but models.js returns
   `engineName`** (recognizer.worker.js): after the benchmark fix landed,
   state construction threw "Cannot read properties of undefined (reading
   'name')" — worker init failed AGAIN, same silent server fallback. (The
   user's GPU-delegate 430 ms/frame measurement also fits: with the GPU
   path on a software/slow driver, live detect averaged far over budget.)
3. **COOP/COEP (COI) breaks the worker import path in this IAB browser**:
   with `?coi=1`, the module worker's dynamic imports fail instantly
   (cache partitioning + module re-import semantics) → immediate server
   fallback. The user's Chrome reported COI=true (headers were added in
   Session 2). **COI is not needed for performance** (single-threaded WASM
   SignNet = 6.7 ms; measured on vs off: COI off = on-device pipeline
   works, COI on = worker fails) → **COI is now OFF by default**, opt-in
   via `?coi=1` (per-request) or `ISYARATKU_COI=1` (process-wide). ONNX
   stays at numThreads = 1 without COI, which is fine.
4. **tasks-vision module-worker limitation** (pre-existing, now handled):
   only ONE landmarker can be created per wasm module evaluation
   ("ModuleFactory not set" on the second). The server now mounts
   `/mediapipe/wasm1..wasm6` aliases of the same wasm directory so each
   landmarker (GPU, CPU, pose, hand) gets a distinct import URL.
5. **120 s worker-init timeout was too tight** for a cold start that
   benchmarks 3 engines + 2 EPs × 3 models (~100 s+ measured) → raised to
   300 s; benchmark run counts trimmed (14→10 runs, 30→12 runs, warmup
   5→3).

### What was built (all steps of the task)

- **Step 1 instrumentation**: per-frame rolling avg/p95 for main thread
  (rVFC interval, createImageBitmap fallback, postMessage, frames dropped
  worker-busy), worker (queue wait, VideoFrame→canvas blit, Holistic
  detect, 258-row+overlay build, ONNX+gloss, result postMessage, busy %),
  and end-to-end latency (capture → result receipt, main-thread clock —
  worker clocks have a different time origin and are never mixed). The
  overlay also reports the **ACTUAL** WebGL backend via
  `WEBGL_debug_renderer_info` (renderer string + software flag:
  SwiftShader/llvmpipe/Basic Render) plus COI/SAB/SIMD/threads/
  visibility. Everything lands in `window.__isyaratku` and is dumped via
  `console.table` every 5 s when `?debug=1` (profiling.debugTables).
- **Step 2**: `?coi=1` / `ISYARATKU_COI=1` opt-in (default off) + tests.
- **Step 3**: engine selection by real-frame-path benchmark at the
  256×192 inference size (VideoFrame-wrapped source, matching live
  texture upload); software-GL renderer strings skip the GPU delegate
  entirely; runtime re-validation swaps to the pre-built alternate engine
  when live detect averages > 90 ms; the decision is cached in
  localStorage keyed by renderer string (re-validated by the runtime
  switch). A third engine option (Pose+Hand landmarkers, slots assigned
  by wrist proximity per spec §1) is benchmarked and used only when it
  wins; `pose_landmarker.task` (5.5 MB) is now self-hosted.
- **Step 4**: the runtime probe now judges **completed-result
  throughput + p50 e2e latency** (probeDecision() in profiling.js —
  pure, unit-tested with simulated slow results) and RETRIES while
  undecidable instead of deciding once at t=6 s. An engine switch grants
  a grace window before judging the new engine. Live-verified: a stalled
  on-device loop produced reason:"stalled" → the app switched to the
  server path and showed "Mod pelayan (peranti perlahan)".
- **Step 5**: the worker now blits frames at **256×192** (the same
  inference size the server path uses — 6× fewer pixels than the old
  640×480 worker blit; landmarks are normalized so parity is unaffected),
  one frame in flight, stale frames closed, engine created once per
  session (mode changes never re-create it).

### Verification (Session 3)

- pytest **235 pass** (231 + 4 new COI-header tests); vitest **27 pass**
  (17 parity + 10 probe); frontend rebuilt; parity fixtures unchanged.
- Isolated worker repro (all engines through the aliased filesets):
  `holistic-GPU 12.1 ms · holistic-CPU 27.6 ms · pose+hand 60.8 ms` on
  the test machine's AMD Radeon 780M, EP picks wasm (bim 6.8 ms,
  asl 3.6 ms, spell 0.1 ms), GL renderer "ANGLE (AMD…)" software=false.
- Full app (`/demo?debug=1`): worker ready=true, engine=holistic-GPU
  (bench 15.9 ms), ONNX 5.8 ms, e2e 88.6 ms avg, worker busy 78 %,
  latest-frame-wins dropping as designed at capacity. COI on → worker
  import path fails → (via the fixed fallback) server mode. COI off
  (default) → on-device mode runs.
- The IAB's virtualized GL is not representative of a real Chrome GPU;
  final per-machine numbers should be read from the user's own
  `?debug=1` overlay (console.table output is pasteable).

## Repo-specific gotchas (learned the hard way)

- **Worker clock domains**: `performance.now()` in a Web Worker has a
  DIFFERENT time origin than the main thread — never subtract a
  main-thread timestamp from a worker one. e2e latency is measured
  main-thread-side (VideoFrame construction → result receipt).
- **tasks-vision 0.10.35 module-worker limits**: one landmarker per wasm
  module evaluation (needs the `/mediapipe/wasmN` alias mounts), and
  `localStorage` is unavailable in workers (the engine cache helpers
  catch and no-op there — the cache only works where storage exists).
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

## Files touched across all sessions

server.py, demo.py, tests/test_server.py, tests/test_left_right.py (new),
tests/fixtures/parity/ (new), docs/ondevice_spec.md (new), export_onnx.py
(new), frontend: index.html, vite.config.js, package.json (+deps:
@mediapipe/tasks-vision@0.10.35, onnxruntime-web@1.22.0, vitest,
onnxruntime-node dev), public/models/ (new, ONNX + labels),
public/mediapipe/ (self-hosted wasm + .task incl. module variant +
pose_landmarker.task), src/ondevice/* (new; profiling.js, models.js,
recognizer.worker.js, useOnDeviceCamera.js and probe.test.js heavily
reworked in Session 3), src/components/DebugOverlay.jsx (new),
src/pages/Demo.jsx, src/hooks/useBrowserCamera.js.

## Session 4: gloss hold gate + /words vocabulary page

### Task A — a sign must be HELD ~1 s before it registers

**Why**: the old 2-in-a-row consistency gate committed a gloss on the
second qualifying frame (~66 ms at 30 FPS) — transitional predictions
between signs became words. The replacement is a wall-clock hold gate.

**Constants (shared, docs/ondevice_spec.md §6)**:
`GLOSS_HOLD_SECONDS = 1.0` and `GLOSS_HOLD_GRACE_SECONDS = 0.25`, defined
in demo.py (imported by server.py) and mirrored as
`SEQ.GLOSS_HOLD_SECONDS` / `SEQ.GLOSS_HOLD_GRACE_SECONDS` in
frontend/src/ondevice/recognizer.js. Tests pin them from BOTH sides
(pytest `test_constants_match_the_js_mirror`, vitest hold.test.js).

**Logic (`GlossHoldTracker` in demo.py, `GlossHoldState` in recognizer.js
— exact mirrors)**: a gloss registers only when the SAME top-1 label stays
the top prediction with `conf >= conf_min` for 1.0 s of wall-clock time
(never frame counts — ONNX runs every 3rd frame and fps varies). A label
change or confidence dip opens a 0.25 s grace window: the held label
returning inside it bridges the interruption (hold continues); an
interruption past the grace resets the hold. Hands leaving the frame
releases the hold immediately. After a gloss registers it is LOCKED — the
same gloss cannot register again until released (different sign or hands
away) plus a fresh full hold, so a 5 s hold registers exactly once.

**Applied everywhere**: FramePredictor (`_infer_and_apply`) — which
StreamPredictor/`/ws/stream` and `/api/predict_frame` share —
KeypointPredictor (`/api/predict_keypoints`), and the browser worker's
OnDeviceRecognizer (`_applyTop`; `feedQuiet` also releases on
hands-away). The CameraWorker local-cam path (segmenter based, clip-level
classification) is inherently a hold — untouched. Spell mode untouched
(own 1 s dwell). `CONSISTENT_NEEDED` stays as a documented legacy
constant. Confidence thresholds, models, left/right convention unchanged.

**Hold progress UI**: WordHud gains a thin bar under the current word
filling over 1 s (cyan fill, solid gold + glow when registered). rAF +
refs only — no per-frame React state. The recognizer's `top1` event now
carries `holdLabel`/`holdSince`/`now` (seconds, recognizer clock); only
the fill FRACTION is computed from them, so worker/main clock origins are
never mixed. On-device only (server path: the bar idles).

**Verification**: 252 pytest (12 new GlossHoldTracker scenarios with
simulated timestamps + the constants-sync test) + 41 vitest (14 new
hold.test.js: 1.2 s registers / 0.6 s doesn't / 100 ms flicker bridged /
400 ms change resets / hands-left resets / 5 s once / two signs in
sequence / 150 ms low-fps / ASL gate / Spell unchanged / constants vs
demo.py). parity.test.js committed-gloss assertions updated for the hold
(tensor/probability/label assertions untouched — those outputs are
gate-independent). Frontend rebuilt; the hold logic costs one timestamp
compare per inference (negligible vs the 5.8 ms ONNX run).

### Task B — /words vocabulary page ("Kamus")

* Route `/words` (React Router + navbar "Words" + "See all words" chip on
  /demo by the mode toggle); SPA fallback serves it via SPA_ROUTES like
  the other pages. No camera, no ONNX, no MediaPipe on this page.
* Data: `GET /api/words` reads the label files (out/labels.json,
  out/asl_labels.json, out/spell_labels.json) at request time — BIM 117 /
  ASL 20 / Spell 26 — so the lists track the labels automatically.
  `GET /api/words/voice` exposes the voice/*.mp3 manifest for the play
  buttons (hidden when no clip exists; playback via POST /api/tts).
* UI: three tabs (BIM | ASL | Spell (A–Z)), live search, responsive grid
  of glass cards in the cosmic theme, alphabetical, per-tab note
  ("hold ~1 s"; ASL cites the README accuracy numbers only: 46% Top-1
  test / 66% val vs BIM 95.4%).
* Display-name conventions assumed (documented in Words.jsx + spec §12):
  trailing `_<number>` = variant tag with grouping ("beli_2" → "beli" +
  "variant 2" chip, raw gloss in the tooltip); other underscores are
  multi-word glosses shown with spaces ("apa_khabar" → "apa khabar");
  ASL keeps its own casing ("thank you").
* Tests: TestWordsApi (5) — API matches the label files byte-for-byte,
  page source uses the API with no hand-typed lists, page never touches
  camera/ONNX, /words in SPA_ROUTES (also in SPA_ALL_ROUTES), voice
  manifest lists real clips. /words serves 200 over HTTP (verified).

## Session 5: hold gate shortened to 0.35 s (min-agree + fast path + switch lockout)

1.0 s felt too slow. The gate now needs BOTH: >= GLOSS_MIN_AGREE (3)
consecutive qualifying runs of the same top-1 AND GLOSS_HOLD_SECONDS
(0.35 s) of wall-clock time since the streak started. The dual condition
blocks single-prediction blips at very low fps (where one prediction can
span the whole hold) and burst blips at high fps (3 runs in milliseconds).

**Constants (demo.py, mirrored in recognizer.js SEQ.*, all pinned by tests
from both sides)**: GLOSS_HOLD_SECONDS=0.35, GLOSS_HOLD_GRACE_SECONDS=0.1
(~1 missed prediction; asserted < both holds at import/module load and in
both test suites), GLOSS_MIN_AGREE=3, GLOSS_HOLD_FAST_SECONDS=0.25,
GLOSS_FAST_CONF=0.85 (fast path: avg confidence over the agreeing runs
>= 0.85 registers at 0.25 s instead of 0.35 s), GLOSS_SWITCH_LOCKOUT_SECONDS=0.2
(after ANY registration, all predictions are ignored 0.2 s — the sliding
window carries the previous sign over and can briefly emit the old sign or
a blend; the duplicate-suppression cooldown for the same gloss is unchanged).
Tune them at the top of demo.py / recognizer.js SEQ.

**Behavior changes**: flicker grace 0.25 -> 0.1 s (a 150 ms interruption
resets, 90 ms bridges). GlossHoldTracker gained agree/conf_sum/lockout_until
state; hands_left() releases as before. server.py imports the new constants.
The WordHud bar scales to the current streak's hold target (top1 event now
carries holdTarget) and stays empty for below-agreement predictions — no
flicker at the short duration; a 90 ms CSS transform transition smooths
per-event jumps. Spell mode unchanged.

**Tests rewritten (both sides mirror the same scenarios)**: 15 pytest +
17 vitest. Held 0.40 s registers / 0.20 s doesn't; single high-confidence
blip never registers; 3 runs @0.9 avg register ~0.25 s vs 3 runs @0.6 avg
waiting to 0.35 s; 150 ms flicker resets, 90 ms bridges; hands-left rebuild;
5 s once; two signs in sequence; lockout blocks immediate carry-over; low
fps (150 ms/prediction) still registers. parity.test.js feed counts updated
for the shorter hold (tensor/probability/label assertions untouched).

**Verification**: pytest tests/ and vitest src/ondevice/ green (255/44),
frontend rebuilt. Hold-evaluation sweep (see Session 5 note in
docs/ondevice_spec.md §6 history or the evaluation table in the session
log): 0.35 kept as default — 0.25 showed slightly more transition spurious
hits, 0.5 added latency without removing spurious.

## Session 6: release cleanup pass (branch backup/pre-release-cleanup, tag pre-release-cleanup)

### Bugs found and fixed

1. **On-device Spell mode was dead (casing bug)** — the UI posts mode
   strings "BIM" | "ASL" | "Spell" (`Demo.jsx handleModeSwitch` →
   `worker.postMessage({type:"mode", mode:"Spell"})`), but the recognizer
   compared `this.mode === "SPELL"` (uppercase). Selecting Spell on-device
   never entered the fingerspelling path: the sequence logic kept running
   with `confMin["Spell"]` (undefined → 0 gate). Fixed by normalizing the
   mode string to uppercase in `OnDeviceRecognizer.setMode()` and the
   constructor. Regression test: hold.test.js "UI-cased mode strings
   ('Spell') reach the fingerspelling path" (the sequence model throws if
   it runs in Spell mode).
2. **/words play buttons never rendered** — `groupGlosses()` grouped cards
   never carried the raw gloss, so `voiceFiles.has(g.raw)` was always
   false and `baseGloss` picked a variant tag (`beli_2`) instead of the
   base word. Fixed: groups keep `raw`; `hasClip` checks the base gloss and
   all variants. Verified in-browser: buttons appear for every BIM word
   with a clip.
3. **Stale docs/comments** — server.py FramePredictor docstring said
   "inference every 3 frames, 12 hand-active frames, consistency gate of
   2" (actually every frame / 6 frames / hold gate) and the constant
   comments said "1.0s hold / 0.25s grace" (actually 0.35 s / 0.1 s);
   the /words MODE_NOTES said "hold ~1 second" (now ~1/3 s).

### Cleanup

- Deleted (untracked debris): `prepare_asl.log`, `prepare_spell.log`,
  `data/prof_frames2/` + `data/prof_frames3/` (3 MB profiling frame dumps,
  no references), `.pytest_cache/`, `__pycache__/`, and locally
  `out/best_legacy.pt` + `out/test_*.npy` (gitignored stale checkpoints).
- Removed from git: `frontend/screen.png` (724 KB Stitch-era design
  mockup, zero references), `.vscode/` (editor noise).
- Dead code: unused imports in server.py (`re`, demo re-exports
  `CONF_MIN`/`RAISE_FACTOR`/`SENTENCE_PAUSE`/`mp_holistic`; kept the
  GLOSS_* re-exports because tests pin them as `server.<name>`), demo.py
  (unused `pts` local), models.js (dead re-export of support.js symbols +
  unused `softmax` import). Three f-string-without-placeholder cleanups.
- **.dockerignore fixed**: it excluded `voice/` — the /words play buttons
  would 404 in production. Now the Dockerfile COPYs `voice/` and the
  ignore list also covers `data/`, `.vscode`, `*.log`, git metadata.
- .gitignore: added `.vscode/`, `.idea/`, `data/prof_frames*/`,
  `test-results/`, `coverage/`.
- `out/best.pt`+labels, `out/cache/`, `Data/`, `voice/`,
  `frontend/public/{models,mediapipe}/`, `.task` files, `venv/`, `.env`:
  all untouched (forbidden list).

### Optimizations

- **Route-level code splitting** (App.jsx lazy imports): main JS bundle
  258 KB → 194 KB raw (gzip 79.7 → 61.5 KB); `/demo` became a 41 KB chunk
  (the on-device chunks load only when the camera starts); `/words` is a
  6 KB chunk with no ONNX/MediaPipe imports. Verified in-browser: SPA
  navigation Words → Demo works, no console errors.
- **Long-cache headers**: `_HashedStaticFiles` (server.py) serves
  `/assets/*`, `/models/*`, `/mediapipe/*` with
  `Cache-Control: public, max-age=2592000, immutable`; the SPA shell keeps
  `no-cache` so deploys appear immediately. Verified with curl.
- Kept as-is (measured fine / already lazy): worker cold-start benchmarks
  (the engine decision caches in localStorage where storage works and is
  re-validated at runtime; benchmarks are already trimmed to 10/12 runs),
  30-day vs 1-year model cache (models change rarely but a month bounds a
  stale model after a deploy).

### Verification (Session 6)

- pytest **255 pass**, vitest **45 pass** (18 hold incl. the new Spell
  regression test), `npm run build` clean.
- Live check: all SPA routes + `/api/words` + `/api/words/voice` +
  `/api/state` + `/api/source` + `/models/*.onnx` + `/mediapipe/*` (incl.
  `/mediapipe/wasm1` alias) return 200 with correct Content-Type
  (`application/wasm` for .wasm); missing assets 404 (never the SPA
  shell); `/api/tts` returns audio/mpeg; `/api/inject` translates
  (ILMU path live).
- Browser GUI (in-app browser): /words tabs (BIM 107 words/117 glosses,
  ASL 20, Spell 26 letters), search, variant chips, play buttons visible
  after fix; /demo mobile viewport (390px) lays out correctly; camera
  permission denied shows the recovery overlay (expected — the test
  browser has no camera permission).
- COOP/COEP confirmed OFF by default (no COI headers on any response;
  `?coi=1` opt-in unchanged).
