# IsyaratKu repository guide

## Architecture

- FastAPI backend: `server.py`; React/Vite frontend: `frontend/`.

## Translator-input + confidence-gate fixes (2026-12-05, later session)

**Bug:** the offline fallback sentence was the raw top-3 candidate lists
(e.g. `[('saya', 0.248), ('siapa', 0.197), ...]`), and ILMU hallucinated
the alternates (suka, siapa, adik perempuan, marah, anak) into the
"sentence". The chips were correct - only the translator input was wrong.

**Root cause 1 (candidate lists in the translator input):** commit
`6577243b` ("server: run the web stream path on the shared recognizer")
made `/api/predict_frame` and `_stream_payload` (the `/ws/stream` path)
pass the recognizer's raw `sentence_done` - the SentenceBuilder's return,
a list of per-sign TOP-3 CANDIDATE LISTS - directly to
`_run_translation` via `args=(done,)`. Every other dispatch site
extracted the top-1 words first; these two passed the raw lists, and
`translator.offline_fallback`/`translate` did `str(g)` per item, printing
whole candidate lists into the fallback sentence and the ILMU prompt.

**Root cause 2 (below-gate words registering):** this was investigated
and found to be INTENTIONAL, not a bug: commit `48c7411d` made server
registration confidence-agnostic, and live BIM top-1 confidences sit far
below the HUD conf_min (observed 12.9-42% vs BIM 0.50), so a gate on
registration would make words almost never register. The confidence gate
was briefly enforced in `commit()`/the fallback pool and then REVERTED
the same day after live use: registration is confidence-agnostic again
(the raise's top predicted word always registers when the hands come
back down). conf_min stays a reported HUD/diagnostic fact. (The README's
`CONF_MIN = 0.2` describes demo.py's desktop knob, which is 0.0 and
unchanged.)

**Fixes (models, labels, session isolation, raise-hands gating, UI
layout, PORT 8080 untouched):**

- `recognizer.py` gained the ONE gloss normalization home:
  `clean_gloss` / `clean_gloss_list` / `gloss_conf`. A clean gloss is the
  top-1 label string with variant suffixes stripped ("beli_2"/"marah 2"
  -> "beli"/"marah") and underscores as spaces. Non-gloss items (dicts,
  numbers, nested pairs, empty containers) raise ValueError - never
  str()-printed. `GestureRecognizer.glosses` (the chips +
  `predictor.committed` source) and `commit()` now normalize through it.
- Registration stays CONFIDENCE-AGNOSTIC (see root cause 2 above): the
  conf_min gate is a reported HUD/diagnostic fact only and never rejects
  a word - live BIM top-1 confidences (12.9-42%) sit far below the 0.50
  gate. (A brief enforcement in `commit()`/the fallback pool was reverted
  the same day after live use showed words no longer registering.)
- `_run_translation` validates + normalizes its input at the boundary
  (`clean_gloss_list`; a non-gloss item raises TypeError) - the
  recognizer-driven dispatch sites (`predict_frame`, `_stream_payload`,
  `_dispatch_sentence`, the camera thread) extract clean top-1 words
  BEFORE dispatch; `/api/translate` and `/api/inject` return 400 on
  non-gloss entries. The ILMU request carries only the clean glosses and
  the source language; `translator.translate`/`offline_fallback` accept
  only strings or (label, conf) pairs and normalize at entry (a smuggled
  non-string is dropped, not printed).
- Per-registered-sign DEBUG metadata (top-k candidates, confidences) is
  kept in `FramePredictor.sign_debug` - trimmed with the translation
  prefix, reset with Clear - and NEVER sent to the translator or shown as
  the translation. `st.requested_glosses` / the `?debug=1` chip show
  exactly the clean strings sent.
- "saya saya" = two real registrations (two raise episodes both topping
  at "saya"); append-only storage, no double-registration bug, unchanged.

Tests: `tests/test_translator_input.py` (integration through the real
per-session FramePredictor - the committed list is exactly
["saya","pergi","tolong","panas","hospital"]-style strings with no
tuples/probabilities/alternates; sentence_done candidate lists cleaned
before dispatch; chips == translator request; publish prefix-removal on
clean strings; translator/joiner rejection + variant normalization;
low-conf registration still fires on every path). Full suite: 340
passed.

## Post-refactor regression fixes (2026-12-05, later session)

The per-session refactor introduced three regressions; all three shared ONE
root cause with one additional timing bug. Fixed with tests; models, labels,
the shared recognizer, session isolation, raise-hands gating, the
server-only architecture, the 30 fps pipeline, the UI layout and Railway
PORT 8080 are untouched.

| # | Regression | Root cause | Fix |
|---|---|---|---|
| 1 | ILMU translation got an empty/wrong gloss list and hallucinated | `Session.get_predictor()` built `FramePredictor(self.worker)` WITHOUT `state=self.state`, so every visitor predictor read mode/glosses/spell from the module-level `STATE`; `/api/translate` snapshotted the session's own (empty) `glosses` | pass `state=self.state` (server.py `Session.get_predictor`); `/api/mode` and `/api/start` build the caller's predictor instead of falling back to the global one |
| 2 | No speech after a translation; the SECOND translation played the PREVIOUS audio | `_run_translation` bumped `translation_id` at REQUEST time, so `/api/state` showed the new id with the old/empty sentence; the frontend marked the id seen and stayed silent, then spoke the stale sentence on the next id | the id is assigned at PUBLISH, atomically with the sentence (under `st.lock`); frontend `speak()` aborts superseded TTS fetches and drops stale replies |
| 3 | ASL and Spell modes dead (BIM worked) | same state= bug: the predictor's `_mode()` read the global `STATE.mode` (stuck at BIM) - `/api/mode` wrote the session's state the predictor never saw; spell letters published into the global state | same fix as #1; covered by `tests/test_per_session_modes.py` |

Translation hardening (`translator.py`): the prompt now demands ONE short
sentence using ONLY the gloss meanings (function words like di/yang/saya
allowed; no new content words, names, places, numbers, greetings or
follow-ups); temperature stays 0.2; an output guard
(`_looks_hallucinated` / `_looks_hallucinated_raw`) rejects multi-sentence,
overlong (per-gloss char budget) or meaning-unreflected replies and falls
back to the offline template (marked `translation_source: "fallback"`);
`_clean` also truncates at the first sentence terminator. `_run_translation`
never calls ILMU with an empty list (clear no-op). The exact gloss list
sent and the raw reply are logged (stderr) and exposed as
`requested_glosses` / `translation_reply` in `/api/state` for the `?debug=1`
chip. Verified live: SAYA NAMA ALI (BIM) -> "Nama saya Ali."; WHERE
HOSPITAL (ASL) -> "Hospital di mana?".

TTS timing (`server.py` + `Demo.jsx`): the server cache is keyed by the
exact text (unchanged); the frontend passes the sentence text explicitly
from the translation payload, `speak()` keys by that exact text, aborts
older in-flight `/api/tts` fetches, stops the previous audio element before
starting the new one, and ignores fetch results superseded by a newer
speak() (token compare). The auto-speak decision is the pure
`shouldAutoSpeak()` (`frontend/src/lib/autoSpeak.js`, node --test suite in
`frontend/test/`): first translation plays, second plays the SECOND text,
no play on load/hydration (id 0 or already seen), an id without a sentence
is not consumed. Fallbacks unchanged: Edge neural TTS -> gTTS -> browser
speechSynthesis; never silence. New tests:
`tests/test_per_session_modes.py` (13: real per-session FramePredictor in
BIM/ASL/Spell, spell letter -> session state, BIM word -> session glosses,
two concurrent sessions in different modes, mode-switch resets only the
caller, translation id+sentence together, /api/tts exact-text + distinct
audio + 400/502 contracts); `tests/test_session_isolation.py` gained 7
live-server tests (session-scoped /api/mode, WS stream carries the session
mode in SPELL/ASL, id+sentence arrive together on the poll that first sees
the id, two consecutive translations each speak their own sentence);
`tests/test_translator.py` gained the output-guard suite and the
`_run_translation` request-contract suite (exact snapshot glosses, empty
list = no call, in-flight words don't leak, ASL source_lang, fallback
publishes id+sentence together).

## Per-session state model (2026-12-05)

**Before:** every piece of live state lived in ONE module-level `STATE` +
ONE shared `FramePredictor`/`StreamPredictor`, so a second visitor (or a
fresh page load) inherited the previous visitor's glosses, sentence and
TTS, and two live streams corrupted each other's Holistic VIDEO-mode
tracking state. **Now:** a `Session` object per visitor owns ALL state.

- `Session` (server.py) = one `AppState` (glosses, spelled word, mode,
  gate state, sentence/translation fields, raise_diag, landmarks) + its OWN
  lazily-built `FramePredictor` (own Holistic landmarker, recognizers,
  raise gate, spell tracker) + its OWN `StreamPredictor` worker thread.
  Model weights stay shared (`CameraWorker`).
- `SessionRegistry` maps session id -> Session with a 300 s idle TTL
  (`ISYARATKU_SESSION_TTL`) swept every 30 s from the lifespan; a
  websocket disconnect closes that session's stream worker + landmarker.
- Session id: the /demo page generates a RANDOM 128-bit id per page load
  (never persisted) and sends it as `X-Session-Id` on every REST call and
  as `?session=` on the /ws/stream handshake (browsers cannot set custom
  WS headers; the server accepts either). Headerless requests keep the
  GLOBAL session (`STATE`, `FRAME_PREDICTOR`, `STREAM_PREDICTOR` module
  globals) - the local-webcam/demo.py/stream_bench path, which is the same
  code path through the same abstraction.
- Cap: at most `ISYARATKU_MAX_SESSIONS` (default 3) concurrent live
  per-session streams; a new session id beyond the cap gets
  `{"ok": false, "busy": true, "error": "server busy..."}` and a close.
  Per-session cost is one Holistic landmarker + one worker thread
  (~250 MB RSS each on this build).
- `reset_sentence(session)` is the ONE clear path: glosses, spelled-word
  buffer + live letter, spell dwell/cooldown state, recognizer episode +
  candidate pool, raise gate -> ready, pending-translation snapshot
  (generation bump aborts the in-flight publish), displayed sentence/TTS
  text. The landmarker and its tracking state survive an in-session Clear;
  a brand-new session starts fully empty by construction.
- Translation requests carry ONLY the snapshot's glosses (no history, no
  other sessions); glosses registered during the request survive the
  publish. The per-session `translation_id` is assigned AT PUBLISH TIME,
  atomically with the sentence (never at request time - an id-first bump
  made the frontend mark the id "seen" with no sentence and stay silent;
  see "Post-refactor regression fixes"); the frontend auto-speaks ONLY when
  it sees a NEW id arrive with its sentence (the pure `shouldAutoSpeak()`
  in `frontend/src/lib/autoSpeak.js`). An empty gloss list never reaches
  ILMU. The exact gloss list sent and the raw reply are logged when
  `ISYARATKU_PROFILE` is on and shown in the `?debug=1` chip.
- `/api/state` (and other dynamic GETs) send `Cache-Control: no-store`;
  the frontend resets to INITIAL on mount and clears TTS/timers/chips on
  unmount of /demo.
- Regression tests: `tests/test_session_isolation.py` (8 tests over a real
  uvicorn subprocess); manual two-client check:
  `tools/session_isolation_demo.py`. The local-webcam CameraWorker path
  still writes the global STATE directly (single-user by definition).

- `/demo` captures the browser camera locally and streams 256×192 JPEG
  frames (aspect-preserved, 4-byte client timestamp header) to
  `/ws/stream`. The server runs MediaPipe Holistic, the SHARED recognizer
  (`recognizer.py`), BIM/ASL/Spell inference, hold logic, and gloss
  assembly, then returns predictions and landmarks. The browser only
  previews frames and draws the returned overlay.
- `recognizer.py` is THE shared sign recognizer: one implementation of
  demo.py's recognition strategy (SignSegmenter whole-clip segmentation +
  SentenceBuilder + classify), fed by different frame sources. demo.py,
  the server's WS stream path, and the server's local-webcam worker all
  run the SAME code; the constants live in one place. The raise-hands
  gating is a layer ON TOP of the shared recognizer (the server feeds the
  gate's can_register as the segmenter's "raised" input; one committed
  word per signing-zone hand-presence episode).
- `POST /api/predict_frame` remains a multipart-JPEG server recognition
  endpoint. The server webcam worker and desktop `demo.py` remain available
  for local use.
- `/words` reads the BIM, ASL, and Spell label files through `/api/words`.
  Translation and Malay TTS use the server; microphone reply uses browser
  SpeechRecognition.
- The pipeline, feature offsets, and left/right convention are documented in
  `docs/ondevice_spec.md`.

## Web/demo pipeline parity (2026-12-05)

The web stream path was rebuilt on the shared recognizer so it recognizes
BIM/ASL exactly like demo.py. Root causes found, ranked by measured damage
(top-1 on the 20-clip labeled reference set in `tests/fixtures/clips/`,
gitignored; 20 real WLASL ASL clips matching trained glosses):

| # | Root cause | Effect before fix | After fix |
|---|---|---|---|
| 1 | **Different recognition strategy**: the web path used a 30-frame sliding window + per-frame inference + GlossHoldTracker (0.35 s hold, 3-run agreement, GLOSS_SWITCH lockout) + per-mode conf_min (BIM 0.50), while demo.py uses whole-clip segmentation (3 frames raised open, 10 frames not-raised close) + ONE classify per finished clip + CONF_MIN 0.0 | web 4/20 (20%) vs demo 13/20 (65%) | web 13/20 (65%) = demo |
| 2 | **Aspect-ratio distortion**: the server forced every non-256×192 frame to 256×192 (vertical squeeze of any non-4:3 source). The training data is undistorted webcam video; squeezed frames systematically bias Holistic landmark positions | 65% → 35% with ZERO compression (256×256 source squeezed to 256×192) | 65% at the same resolution, quality 55 |
| 3 | **Frame-count thresholds over a lossy network**: START/END/MIN/MAX counted received frames; 30-50% transport drops halved the effective frame rate, distorting clip demarcation and clip length | 50% drop: 2/20 (10%) | 50% drop: 15/20 (75%) |

JPEG quality (55 vs 80) is irrelevant to accuracy (within noise); the
image sweep below confirms resolution dominates and 256-box is the
smallest setting that matches demo.py.

### Line-by-line pipeline diff (before the unification)

| Aspect | demo.py (reference) | Web `/ws/stream` path (before) | Now (both) |
|---|---|---|---|
| Holistic config | VIDEO mode, default options, same .task | same | same (shared landmarker lifecycle) |
| Input resolution | 640×480 native camera | 256×192 forced (distorting) | aspect-preserving 256-box; 256×192 only for 4:3 sources |
| JPEG compression | none | q0.55 | q0.55 (accuracy-neutral, ~4.3 KB/frame) |
| Color order | BGR→RGB | BGR→RGB | same |
| Mirroring | unmirrored to model | unmirrored | same |
| Keypoint extraction | `extract()` (258) | same | same |
| Recognition window | whole clip (PRE_ROLL 5, MIN_LEN 10, MAX_LEN 150) | 30-frame sliding window, hand-present span | whole clip (shared `SignSegmenter`) |
| SignNet runs | once per finished clip | every frame (MIN_ACTIVE 6) | once per finished clip |
| Commit gate | CONF_MIN 0.0 (always keep best) | conf_min 0.50 BIM/0.34 ASL + 0.35 s hold + 3-run agree + lockout + cooldown | per-mode conf_min at commit (calibrated from labels.json); one word per signing episode |
| Sentence pause | 3.0 s (SENTENCE_PAUSE) | 1.6 s (PAUSE_S) | 3.0 s (shared SENTENCE_PAUSE) |
| Raise-hands gating | RaiseHandsGate present (BIM/ASL) | RaiseHandsGate + hold-gate cancellation | RaiseHandsGate as a layer on the shared recognizer |
| Frame clock | camera rate (implicit 30 fps) | server receive time (jitter/drops) | client monotonic timestamps (4-byte header), time-based thresholds, landmark interpolation for gaps ≥ 2 frames |
| Spell | SpellTracker dwell | SpellTracker dwell | unchanged |

### Measured results (20 labeled ASL clips, local server)

| Condition | Web path top-1 | demo.py reference |
|---|---|---|
| Clean 30 fps | 13/20 (65%) | 13/20 (65%) |
| 30% frames dropped | 13/20 (65%) | — |
| 50% frames dropped | 15/20 (75%) | — |
| +100 ms/frame delay | 13/20 (65%) | — |

Interpolation over dropped-frame gaps (up to 15 synthetic frames per gap,
same hand state on both sides) preserves clip span and slightly regularizes
low-motion spans, which is why 50% drop can score marginally higher than
the clean run on this small set.

### Image quality sweep (reference pipeline, 20 clips)

| Treatment | Top-1 | Mean conf | Bytes/frame | Holistic ms (avg/p95) | Both hands |
|---|---:|---:|---:|---:|---:|
| raw 640×480 (demo) | 13/20 (65%) | 0.52 | — (raw) | 45.4 / 49.3 | 100% |
| 480-box q75 | 15/20 (75%) | 0.43 | 5,306 B | 44.1 / 48.1 | 100% |
| **256-box q55 (chosen)** | **13/20 (65%)** | 0.50 | 4,294 B | 43.8 / 47.5 | 100% |
| 320-box q70 | 13/20 (65%)* | 0.50 | 4,987 B | 43.8 / 48.1 | 100% |
| 256×192 stretch q55 | 8/20 (40%) | 0.41 | 4,294 B | 43.8 / 47.5 | 100% |
| 192-box q55 | 14/20 (70%) | 0.49 | ~3,000 B | — | 100% |
| 160-box q55 | 11/20 (55%) | 0.50 | — | — | 100% |
| 128-box q55 | 9/20 (45%) | 0.50 | 2,007 B | — | 100% |

*320-box measured 13-14/20 across runs (noise). Holistic cost is
resolution-independent (MediaPipe's detectors run at their own low native
resolution), so the chosen 256-box costs nothing in fps vs 480/640. The
chosen setting: aspect-preserving 256-box at JPEG q55 — the smallest
setting that matches demo.py's accuracy (65% vs 65%); 192-box also
matches on this set but leaves no margin (160-box already degrades).
No adaptive quality was added: fixed 256-box q55 is accurate and cheap;
oscillation risk stays zero.

### 30 FPS regression check (local, camera-free 60 s benchmark)

| Metric | 2026-12-04 baseline | After unification (2026-12-05) | After per-session state (2026-12-05) |
|---|---|---|---|
| Tracking FPS avg / p5 | 29.70–30.02 / 28.38–28.49 | 29.90 / 28.34 | 30.00 / 26.4–28.0 |
| End-to-end latency avg / p95 | 15.31–16.11 / 16.66–17.36 ms | 19.82 / 21.06 ms | 19.0 / 21.6–22.9 ms |
| Stalls >150 ms | 0 | 0 | 0–1 (one 150.5 ms bgr2rgb outlier) |
| Holistic avg / p95 | 13.31 / 14.51 ms | 17.69 / 19.07 ms | 15.8 / 17.9 ms |

Latency rose ~4 ms and Holistic ~4 ms because frames now arrive at the
clip's native aspect (256×256 passthrough for the square benchmark clip
instead of the previous forced 256×192); the pipeline still sustains
30 FPS with zero stalls. SignNet runs once per finished clip (not per
frame), so its cost is now negligible on the stream path. The per-session
rework (headerless benchmark socket = the global session's predictor) is
within noise of the unified baseline; the single 150.5 ms stall in one run
was a bgr2rgb outlier, not a queue buildup (queue depth 0, latest-frame-wins
drops 0 in every run).

### Testing recognition parity locally

```powershell
venv\Scripts\python tools\record_clips.py --glosses saya sakit --mode BIM   # personal clips (gitignored)
venv\Scripts\python tools\parity_ref.py --clips-dir tests\fixtures\clips     # demo.py's exact pipeline
venv\Scripts\python tools\stream_bench.py --url http://127.0.0.1:8000 --clips-dir tests\fixtures\clips --fps 30
venv\Scripts\python tools\stream_bench.py --url http://127.0.0.1:8000 --clips-dir tests\fixtures\clips --fps 30 --drop-rate 0.5
```

`tests/test_parity.py` feeds every labeled clip through BOTH pipelines
in-process and asserts word agreement (≤ 15% flips) and mean-confidence
agreement (≤ 0.10); it skips cleanly when no clips exist.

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
- `recognizer.py` is the single home of the sequence logic (segmentation
  thresholds, sentence pause, classify, conf_min). demo.py and the server
  must both consume it; do not fork recognition behavior between the
  desktop and web paths.
- Never resize a frame to a fixed canvas without preserving its aspect
  ratio: a squeezed frame measurably degrades Holistic landmarks (65% →
  35% top-1 on the reference set). 256×192 is correct ONLY for 4:3 input.
- The WS `/ws/stream` binary frame protocol is [u32 client-ms LE][JPEG];
  frames without the header (plain JPEG) fall back to server wall time.
  The client clock must be monotonic across the session.
- Holistic runs in VIDEO mode with monotonically increasing timestamps.
  Reuse its landmarker; do not construct one per frame.
- PyTorch inference must remain on the main thread; this Windows/Python
  setup can crash when torch inference runs on a worker thread.
- `ISYARATKU_FRAME_SOURCE=browser` selects browser-supplied frames for cloud
  deployment. Unset or `local` retains the server's local-webcam behavior.
- Recognition/sentence/translation state is PER SESSION (see "Per-session
  state model"). Never reintroduce module-level mutable state on request
  paths: endpoints resolve their state through `SESSIONS.get(...)`, and the
  headerless/global session is the local-webcam + demo.py path only. The
  Holistic landmarker in VIDEO mode keeps tracking state between frames, so
  one landmarker instance must never serve two live streams.
- `/api/state` and other dynamic GETs must keep `Cache-Control: no-store`;
  a fresh page load (new random session id) must always observe empty state
  and must never auto-speak a stored sentence.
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

### Profiler-enabled Railway comparison (2026-12-04)

The profiler and benchmark were pushed in commits `4816e819`, `97bb8303`, and
`7284e296`. The push did not trigger a GitHub-linked Railway deployment, so
`railway up` deployed the changes as `ad36a34e-69be-4f60-acb4-15a9a8e22758`.
The deployment is online; `/`, `/demo`, `/api/profile`, and `/api/state` return
200. `/api/profile` is enabled by default. `PORT=8080`, the Railway domain
target port is 8080, the required service variables are present, and
`ISYARATKU_COI` is absent.

Three 60-second runs from this machine to Railway (IAD), each targeting 30 FPS
with the same synthetic clip and two in-flight frame limit, produced:

| Run | Tracking FPS avg / p5 / p50 | End-to-end latency avg / p95 / p99 | Stalls >150 ms (count / max) | Client / server drops | Ping RTT avg / p95 |
|---|---:|---:|---:|---:|---:|
| 1 | 10.10 / 3.95 / 24.23 | 152.37 / 278.59 / 301.40 ms | 142 / 1230.76 ms | 1195 / 0 | 265.75 / 275.36 ms |
| 2 | 10.80 / 4.19 / 15.61 | 158.80 / 274.99 / 289.38 ms | 143 / 419.38 ms | 1153 / 0 | 256.86 / 269.89 ms |
| 3 | 10.25 / 3.76 / 15.51 | 169.62 / 292.27 / 358.61 ms | 144 / 730.08 ms | 1186 / 0 | 285.47 / 306.35 ms |

The comparison below uses one fresh local 60-second run and the median of each
per-run Railway percentile from the three remote runs. The Railway max column
shows the observed range, retaining outliers rather than averaging them away.
Values are `avg / p50 / p95 / p99 / max` in milliseconds.

| Server stage | Local | Railway (median / max range) |
|---|---:|---:|
| Frame receive / submit | 0.03 / 0.03 / 0.04 / 0.05 / 0.91 | 0.13 / 0.09 / 0.28 / 0.78 / 2.28–33.25 |
| JPEG decode | 0.21 / 0.20 / 0.27 / 0.42 / 3.40 | 0.77 / 0.30 / 0.81 / 2.83 / 119.07–168.57 |
| Holistic total | 13.66 / 13.36 / 14.51 / 15.24 / 303.31 | 16.33 / 14.31 / 24.98 / 45.80 / 174.81–6040.28 |
| Holistic inference | 13.29 / 13.21 / 14.33 / 15.06 / 21.16 | 15.76 / 13.95 / 24.56 / 42.80 / 99.94–203.10 |
| Feature build | 0.03 / 0.03 / 0.03 / 0.05 / 0.16 | 0.08 / 0.05 / 0.18 / 0.56 / 2.54–4.12 |
| SignNet inference | n/a | n/a |
| Gloss logic | n/a | n/a |
| Server queue wait | 0.11 / 0.10 / 0.15 / 0.24 / 0.60 | 0.47 / 0.32 / 1.12 / 2.89 / 4.15–1234.10 |
| Response build | 0.00 / 0.00 / 0.01 / 0.01 / 0.06 | 0.01 / 0.01 / 0.01 / 0.13 / 0.38–0.93 |
| Response payload build | 0.01 / 0.01 / 0.01 / 0.01 / 0.07 | 0.02 / 0.02 / 0.06 / 0.20 / 0.61–1.12 |
| Response JSON encode | 0.02 / 0.02 / 0.03 / 0.04 / 0.47 | 0.08 / 0.04 / 0.16 / 0.50 / 2.49–5.37 |
| WebSocket response send | 0.12 / 0.12 / 0.16 / 0.27 / 0.76 | 0.27 / 0.19 / 0.63 / 1.08 / 2.18–4.63 |

The synthetic clip produces no detected hands or pose, so SignNet and gloss
logic were not exercised in either environment. The Railway benchmark includes
network RTT from this machine to IAD; ping RTT was 257–285 ms average (270–306
ms p95), versus 0.78 ms average locally. The server's Holistic inference was
about 16 ms average remotely, feature building under 0.1 ms, and queue depth
was 0 after each run. Server latest-frame-wins drops were 0; the client dropped
1153–1195 frames per run because its two in-flight slots could not sustain the
30 FPS submission target over this path.

**Diagnosis:** local processing sustains approximately 30 FPS without stalls,
so the recognition pipeline itself is fast enough on this host. Railway
results are constrained primarily by network round-trip and the two-frame
in-flight limit, not a growing server queue: remote CPU use was 15–25% of one
core. The available cgroup samples reported `nr_periods=0`,
`nr_throttled=0`, `throttled_usec=0`, and no CPU quota; this shows no observed
cgroup throttling, but cannot rule out host-level scheduling contention.
There were 140–144 remote inter-result gaps over 150 ms per run. Although the
profiler labels nearly all of them `holistic_infer`, the measured inference
stage is typically 10–20 ms while roughly 150–250 ms of each gap is
unattributed; that label is not evidence that Holistic caused the stalls. The
high RTT and repeated client drops are the stronger evidence for the p5
tracking-rate collapse. The first run also had isolated multi-second outer
Holistic and queue-wait maxima, which did not recur at that scale in later
runs.

There is still no adaptive-quality logic: frames remain 256×192 at JPEG
quality 0.55, so quality/resolution oscillation is not involved. No UI,
recognition, or model behavior was changed for this profiling task. Do not
scale the Railway CPU plan based on these measurements alone. For distant
clients, first test a server region closer to users or a carefully sequenced
larger in-flight window (roughly 6–8 slots to cover a 260 ms RTT at 30 FPS);
the current frame protocol does not send its client-local sequence number to
the server, so increasing the window requires explicit stale-result protection.
If that experiment is not safe or does not help, use a lower honest target rate
for remote sessions rather than interpolating or inflating the tracking FPS.

## Raise-to-register and translation sentence reset (2026-12-04)

**Status: implemented and covered by tests.** BIM/ASL use the shared
server-side `RaiseHandsGate` in `demo.py` and `server.py`'s
`FramePredictor`; Spell retains its separate dwell tracker. A valid detected
left/right hand activates the gate when its hand wrist (or matching pose
wrist 15/16) is above the visible hip line (pose 23/24); if hips are not
visible, the fallback signing-zone boundary is `y <= 0.90` of normalized
frame height. Hands at or below the hip line or beyond that fallback
boundary are inactive. The exposed `gating_state` values are `ready`,
`raised`, and `registered` and are included in `/api/state`,
`/api/predict_frame`, and `/ws/stream`. The bottom-right camera hint reads
“Raise hands to sign,” “Signing...,” or “Registered — lower hands” (the
registered word briefly, then “lower hands”); the FPS readout remains
bottom-left.

### The gate starved the recognizer: root cause + fix (2026-12-05)

**Symptom:** with the gate on, signing produced the hint transition but no
word ever registered; lowering returned straight to READY. Before the
gate existed, words registered normally.

**Root causes (found with the per-frame “reason not registered”
diagnostics, `raise_diag`, below):**

1. **The gate was wired as a recognizer INPUT, not a commit filter.**
   `feed_frame` passed `raise_gate.can_register` as the segmenter's
   `raised` input, so every gate transition (zone exit, hand-detection
   dropout, the post-registration lockout) starved or split the
   recognition clip: the sliding window/pre-roll restarted mid-sign and
   the finished clip classified partial content, usually below conf_min.
   Evidence: the synthetic repro (hands low -> raise 1.5 s -> lower, conf
   0.99) registered nothing with the gate on and one word with
   `hands_raised(res)` fed directly; reason codes showed
   `window_not_full`/`gate_not_raised` throughout the raise.
2. **The `raised` state dropped INSTANTLY on one not-raised frame.** A
   clip closes END_FRAMES (0.33 s) after the hands leave the zone, and
   only THEN does classification + `raise_gate.register()` run - by which
   time the gate had already fallen `raised`->`ready`, so `register()`
   could never succeed in the normal lowering path (register_ok = 0 in
   every pre-fix repro run) and the “registered” state was unreachable.

**Fixes (models, labels, recognizer accuracy and PORT 8080 untouched):**

- The shared recognizer is fed the RAW `hands_raised(res)` state every
  frame regardless of the gate; the gate is a commit filter only. The
  window/pre-roll is already full when the hands cross into the zone, and
  gate flicker never clears it (test:
  `test_gate_flicker_does_not_clear_the_window`).
- Gate hysteresis: leaving `raised` needs LOWER_DEBOUNCE_SECONDS of
  continuously inactive hands AND no clip still held open by this raise
  (`hold_open`); a `registered` gate re-arms straight to `raised` when
  the hands come back after the rearm elapsed (the second raise registers
  its own word). Missing/invalid wrist landmarks never arm the gate and
  never instantly end a raise.
- Register-on-lowering: a raise that ended without a mid-raise commit
  still registers its best predicted word (label with the most runs,
  highest mean confidence) at the moment the hands lower. At most one
  word per raise.
- Registration is CONFIDENCE-AGNOSTIC: the raise's top predicted word
  always registers when the hands come back down - `GestureRecognizer
  .commit()` never rejects on conf_min (demo.py's CONF_MIN=0.0 behavior),
  the fallback pool counts every classified run, and `low_conf`/
  `no_candidate_yet` are diagnostics only. conf_min remains in the
  payload (per-mode calibrated thresholds) purely as a reported fact:
  live BIM top-1 confidences (12.9-42%) sit far below the 0.50 gate, so
  enforcing it would make registration nearly never fire.
- `ISYARATKU_RAISE_GATE=0` disables the gate entirely (diagnostics/repro
  comparison; the recognizer registers on clip closure alone).

**Verification:** `tools/gate_repro.py` (synthetic episodes + real-clip
replays, gate on/off); `tests/test_gate_registration.py` (raise/
sign/register-once, second raise, drops, flicker, short raise, low-conf
raise still registering, missing wrists, gate off, diagnostics); live WS
replays over the 20-clip reference set: gate on 13/20 top-1 = gate off
13/20 = demo.py reference 13/20, and 20/20 clips register a word with the
gate on (20/20 with it off).

### “Reason not registered” diagnostics (raise_diag)

`FramePredictor._update_raise_diag` records, per gated frame, the gate
state, per-side signing-zone facts (wrist y vs its boundary, hand
detected, pose wrist visible), the window state (frames held, recording,
episode open/committed, raise duration), the top-1 label/confidence vs
conf_min, the agreeing-run count and elapsed hold time vs
GLOSS_MIN_AGREE/GLOSS_HOLD_SECONDS, the confidence-gate and
hands-visible flags, the gate's ready<->raised flips per second (5 s
window), and a single reason code:

`window_not_full | low_conf | no_candidate_yet | label_changed |
not_enough_agree | hold_not_elapsed | hands_not_visible | gate_not_raised
| locked | registered | classifying | recording | waiting_for_clip_close
| gate_disabled`

(`low_conf` and `no_candidate_yet` are informational since registration
is confidence-agnostic - they explain a low-confidence registration,
never block one.)

The diagnostic is exposed as `raise_diag` in `/api/state`, the
`/api/predict_frame` and `/ws/stream` responses, drawn by the `/demo`
debug chip behind `?debug=1` (monospace, top-left), and logged at <= 0.2
Hz to stderr while `ISYARATKU_PROFILE` is on.

### Historical shoulder-height validation (not the current gate)

The following measurements and class list describe the removed
shoulder-elevation gate only. They are retained as historical measurements
and do not indicate that these signs are rejected by the current
signing-zone gate. The margin sweep used the BIM validation cache
`out/cache/val_2804328385322699068_1796060853601497600_681330.pt` (1,484
clips, 83,841 usable frames across 117 labels) and the ASL validation split in
`data/asl_cache.pt` (32 clips, 960 usable frames across 12 of 20 labels).
Frames were counted when at least one same-side pose wrist was above its
shoulder; normalized BIM coordinates were used directly because the common
center/scale cancels in the wrist-to-shoulder and shoulder-width comparison.
With a zero margin, 23.98% of BIM and 7.50% of ASL validation frames meet the
line; at the selected positive margin of 0.005, the rates are 23.78% and
7.29%. The tested 0.01 and 0.02 margins admitted fewer frames, so 0.005 was
chosen to minimize the observed loss while keeping a positive margin. These
are frame fractions, not measured word-recognition accuracies. Under the
removed gate, below-shoulder classes were at risk of being rejected; that
shoulder-height limitation no longer applies.

Labels with **<50%** of their usable validation frames above the shoulder at
the selected margin (frame fraction):

- **BIM (100/117):** ada 3.2%, adik_lelaki 44.6%, adik_perempuan 24.3%, air
  2.4%, ambil 3.2%, anak 0.0%, anak_lelaki 33.3%, anak_perempuan 13.7%, apa
  2.9%, apa_khabar 2.2%, arah 7.0%, assalamualaikum 38.1%, awak 3.2%, baca
  11.9%, bagaimana 9.6%, bahasa_isyarat 6.3%, baik 0.0%, baik_2 0.0%, bawa
  0.9%, belajar 47.0%, beli 8.8%, beli_2 1.0%, berapa 5.4%, berjalan 16.4%,
  berlari 2.4%, bola 25.6%, boleh 4.5%, bomba 0.9%, buang 21.8%, buat 13.4%,
  cuaca 35.6%, curi 7.7%, dapat 7.7%, dari 25.5%, duit 22.5%, emak 47.0%,
  emak_saudara 21.5%, esok 13.5%, hari 41.9%, hilang_habis 17.9%, hospital
  0.0%, hujan 45.3%, jahat 20.4%, jalan 7.3%, jam 23.2%, jangan 4.3%, jumpa
  14.2%, kacau 7.6%, kafetaria 43.0%, kedai 5.0%, keluarga 18.0%, kereta
  4.9%, keretapi 6.3%, kesakitan 0.0%, khabar_baik 4.1%, lemak 7.2%, main
  5.9%, makan 25.7%, mana 33.1%, marah 7.0%, marah_2 28.6%, mari 18.2%,
  mari_2 41.0%, masa 4.2%, masalah 21.6%, mohon 11.2%, mohon_2 0.5%, nama
  6.9%, nasi 49.4%, nasi_lemak 33.8%, nenek 28.4%, panas 18.9%, panas_2
  21.6%, payung 42.6%, pen 17.2%, pensil 24.4%, perempuan 21.1%, pergi
  7.3%, pergi_2 2.9%, perlahan 8.3%, perlahan_2 11.3%, pinjam 0.0%, ribut
  35.9%, sampai 1.3%, saudara 14.5%, saya 0.0%, sejuk 0.4%, sekolah 7.2%,
  selamat_pagi 21.4%, siapa 5.6%, sudah 5.6%, suka 0.0%, tanya 22.6%,
  teh_tarik 31.9%, teksi 7.7%, terima_kasih 0.1%, tidur 29.7%, tolong 17.0%,
  tolong_2 0.0%, waalaikumussalam 9.4%.
- **ASL (11/12 represented validation labels):** doctor 0.0%, eat 0.0%, help
  0.7%, how 0.0%, medicine 0.0%, no 0.0%, pain 0.0%, water 0.0%, what 0.0%,
  who 20.0%, yes 29.2%. `sick` is the only represented ASL label at or above
  50% (73.3%); the other eight labels have no validation clips in this cache.

The `git show bfe68ac` commit changed only the old browser recognizer's
BIM/ASL input lengths and inference calls; the cumulative
`git diff c707b87 bfe68ac` also contains generated `dist` files. Neither
changed `Demo.jsx` or contained a camera-feed hint, so there was no reference
hint look, wording, or placement to reuse, and none of those recognition
changes were restored.
The requested placement correction is honored: the new semi-transparent,
right-aligned hint occupies the former four-bar bottom-right spot and is
width-limited to stay clear of the bottom-left FPS chip on narrow screens.

**Gloss clearing: implemented.** A translation request snapshots its gloss
list and generation. Only a successful sentence (ILMU or offline fallback)
removes that snapshot from both the published gloss list and the matching
`FramePredictor` sentence prefix; newer appended glosses, including duplicate
words, survive. An empty/failed result keeps the glosses and previous sentence.
The translated sentence remains in state for display/replay until another
successful translation or an explicit Clear action. Tests cover success,
offline fallback, empty failure, and glosses arriving during an in-flight
request.

**Production deployment:** commits `a80931cf` and `8e8c32b2` were pushed to
`main`. The first `railway up` deployment (`88809b48-4f7d-4a65-8763-010c42228d36`)
started on port 8080, but its first live `GET /` returned 502. It was rolled
back to the prior successful image; Railway restored that image as deployment
`198f21c4-034a-4ce9-ac07-bb48f4d87073`. After startup logs showed no
application error, a retry deployed as
`37a34f13-d377-4669-9e78-1dc69d94ffe7`. The retry is online: live `GET /`,
`/api/state` (`gating_state=ready`), and `/api/source` (`source=browser`) return
200, and the lazy-loaded demo bundle contains both hint states. The existing
domain remains active on target port 8080.
