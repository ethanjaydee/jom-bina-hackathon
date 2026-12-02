# Jom Bina — BIM (Bahasa Isyarat Malaysia) Sign Recognizer

Live webcam sign-language recognizer: MediaPipe Holistic landmarks → SignNet
(MLP → temporal conv → BiGRU) → recognized Malay glosses on screen, translated
into natural Malay sentences by ILMU GLM 5.3 Flash and spoken aloud in the
browser. Ships as a FastAPI web app serving a React (Vite + React Router)
frontend — landing page, how-it-works, features, community, mission, the
`/words` vocabulary page ("Kamus") and the live `/demo` translator — alongside
the desktop OpenCV demo.

**On-device recognition (default in `/demo`):** everything up to and including
the SignNet/ASL/Spell classifiers runs in the visitor's browser — MediaPipe
tasks-vision landmarks plus the ONNX-exported models in a Web Worker, all
assets self-hosted from `/models` and `/mediapipe`. Only finished gloss lists
leave the machine (sent to the translation endpoint); a server-side
Python pipeline remains as an automatic fallback for slow or unsupported
browsers. The server never runs recognition in on-device mode.

**Hold-time behavior:** a BIM/ASL sign registers only after the same top-1
prediction holds for `GLOSS_HOLD_SECONDS = 0.35 s` of wall-clock time AND
3 consecutive agreeing classifier runs (a high-confidence fast path
registers at 0.25 s; a 0.1 s grace bridges prediction flickers; a 0.2 s
lockout after each registration absorbs sliding-window carry-over). The
constants live in `demo.py` and are mirrored in
`frontend/src/ondevice/recognizer.js` — tests on both sides fail if they
drift.

Three recognition modes now ship side by side (BIM | ASL | Spell):

| Model | Task | Data | Accuracy |
|---|---|---|---|
| `out/best.pt` | BIM — 117 Malay sign glosses | local keypoint dataset (1.7 GB) | 95.4% Top-1 |
| `out/asl_best.pt` | ASL — 20 everyday English glosses (help, hospital, pain, …) | auto-downloaded WLASL videos, signer-disjoint | 46% Top-1 test / 66% val (275 clips) |
| `out/spell_best.pt` | A–Z fingerspelling | auto-downloaded ASL alphabet images | 99.9% Top-1 |

The ASL model is a real but small-data classifier: WLASL offers only ~12
signer-disjoint clips per gloss, so its accuracy is capped by volume, not
architecture. The Spell mode is near-perfect because static handshapes are
easy to separate once wrist-normalized.

**BIM test metrics on the official held-out split (1,621 clips, 117 classes):**

| Metric | Value |
|---|---|
| Top-1 accuracy | 95.4% |
| Top-3 accuracy | 99.0% |
| Macro F1 | 95.2% |

## Prerequisites

- Python 3.11+ (developed and verified on 3.15)
- `torch` (CUDA build for training/evaluation — e.g.
  `pip install torch --index-url https://download.pytorch.org/whl/cu130`)
- `numpy`, `pandas`, `scikit-learn`, `mediapipe`, `opencv-python`
- `fastapi`, `uvicorn` (for the web app)
- Node.js 18+ and npm (only to build the React frontend)
- `edge-tts` (neural Malay TTS for the web app) and `gTTS` (secondary
  fallback); `huggingface_hub` + `pyarrow` (only to auto-download the
  ASL/alphabet datasets for `prepare_asl.py` / `prepare_spell.py`)
- `ILMU_API_KEY` in `.env` (optional; enables ILMU GLM 5.3 Flash
  gloss-to-Malay sentence translation — falls back to an offline template
  joiner without it)

## Repository layout

| Path | Purpose |
|---|---|
| `train.py` | Trains SignNet on the keypoint dataset (GPU required) |
| `evaluate.py` | Full test-split evaluation: metrics, worst classes, confusions, confidence calibration |
| `prepare_asl.py` | Auto-downloads 276 WLASL videos for 20 everyday ASL glosses from Hugging Face, extracts exact 258-keypoint `(30, 258)` sequences, builds signer-disjoint splits → `data/asl_cache.pt` |
| `train_asl.py` | Trains the ASL SignNet on GPU → `out/asl_best.pt` + `out/asl_labels.json` (calibrated `conf_min`) |
| `prepare_spell.py` | Auto-downloads the A–Z ASL alphabet dataset from Hugging Face, extracts wrist-normalized `(63,)` hand landmarks via MediaPipe Hands → `data/spell_cache.pt` |
| `train_spell.py` | Trains the fingerspelling MLP → `out/spell_best.pt` + `out/spell_labels.json` |
| `demo.py` | Desktop webcam demo (keys: `q` quit, `c` clear sentence) |
| `server.py` | FastAPI web app: serves the built React SPA, runs webcam + recognition + translation + neural Malay TTS (`POST /api/tts`) |
| `translator.py` | Gloss → Malay sentence translation via ILMU GLM 5.3 Flash (offline fallback; ASL `source_lang` aware) |
| `make_voice.py` | One-time generation of `voice/<word>.mp3` clips via Edge TTS |
| `frontend/` | React (Vite + React Router) app: the IsyaratKu cosmic dark UI |
| `frontend/src/pages/` | Routed pages (code-split, lazy chunks): `Home` (`/`), `HowItWorks`, `Features`, `Community`, `Mission`, `Demo` (`/demo`), `Words` (`/words`) |
| `frontend/src/ondevice/` | Browser recognition port: preprocess/landmarks/recognizer (hold-gate mirror), MediaPipe+ONNX worker, capability probe, profiling |
| `frontend/public/models/`, `frontend/public/mediapipe/` | Self-hosted ONNX models + label JSONs, MediaPipe `.task` files and wasm (served at `/models`, `/mediapipe`) |
| `frontend/src/styles/theme.css` | Global design system: navy `#070B1E`/`#080d24` cosmos, glass cards, gold `#facc15` + cyan `#22d3ee` accents, starlight animations |
| `frontend/src/components/WordHud.jsx` | Glassmorphic live overlay on the camera feed (gloss/letter + confidence + mode) |
| `tests/` | 255 pytest tests (unit + end-to-end smoke + web API/SPA/TTS/frame-pipeline/words-page contract) + 45 vitest tests in `frontend/src/ondevice/` (parity, hold gate, probe) |
| `out/best.pt` | Trained BIM model (~4 MB, tracked in git) |
| `out/labels.json` | BIM class list + preprocessing constants (must match `best.pt`) |
| `out/asl_best.pt`, `out/asl_labels.json` | ASL word model (~4 MB) + labels with calibrated `conf_min` |
| `out/spell_best.pt`, `out/spell_labels.json` | A–Z fingerspelling MLP (~360 KB) + letter list |
| `voice/` | 117 pre-generated Malay audio clips (~1.7 MB total) |

## Not included in git (too large)

- **`Data/`** — the BIM keypoint dataset (1.7 GB, 15,277 clips). Layout
  expected by `train.py`:
  - `Data/keypoints_258/**/<canonical_id>.npy` — each `(T, 258)` float array
    (pose 33×4, left hand 21×3, right hand 21×3)
  - `Data/metadata/manifest.csv` — columns: `canonical_id, gloss, gloss_id,
    original_filename, has_landmarks_full, has_normalized, has_keypoints_258`
  - `Data/metadata/splits/split_assignment.csv` — the official train/val/test
    split (clip-disjoint)
- **`holistic_landmarker.task`** — MediaPipe Holistic model (~13.7 MB, tracked
  in git; re-download from the
  [MediaPipe model storage](https://ai.google.dev/edge/mediapipe/solutions/vision/holistic_landmarker)
  if missing). `hand_landmarker.task` (~7.8 MB, tracked) is the single-hand
  model used by Spell mode and is auto-downloaded by `prepare_spell.py` when
  absent.
- **`venv/`** — Python virtual environment with CUDA torch.

**Regenerating the model:** after placing `Data/`, run
`python -u train.py` (~6 min on an RTX 5060; preprocessed splits are cached in
`out/cache/` for ~1s reloads). `out/best.pt` and `out/labels.json` are written
together — always keep them as a pair.

**Regenerating the ASL / Spell models:** no manual downloads needed — the
prepare scripts fetch their datasets from Hugging Face automatically:

```bash
venv/Scripts/python prepare_asl.py    # ~8 min: download 276 WLASL videos + extract keypoints
venv/Scripts/python train_asl.py      # ~2 min on GPU → out/asl_best.pt
venv/Scripts/python prepare_spell.py  # ~5 min: download 10.9k alphabet images + MediaPipe Hands
venv/Scripts/python train_spell.py    # ~1 min on GPU → out/spell_best.pt
```

`data/wlasl/`, `data/alphabet/`, and the `data/*_cache.pt` tensors are
gitignored (re-fetchable); the small checkpoints in `out/` are tracked.
Neither script touches the validated BIM `out/best.pt` / `out/labels.json`.

## Usage

```bash
# build the React frontend (once, and after any UI change)
cd frontend && npm install && npm run build && cd ..

# web app (recommended): http://127.0.0.1:8000/ — SPA routes /, /how-it-works,
# /features, /community, /mission, /demo all served from one port
venv/Scripts/python -m uvicorn server:app --host 0.0.0.0 --port 8000

# frontend development with hot reload: vite on :5173, /api and /video_feed
# proxied to the FastAPI server on :8000 (run both)
cd frontend && npm run dev

# train (GPU, ~6 min) — writes out/best.pt + out/labels.json
venv/Scripts/python -u train.py

# evaluate on the official test split
venv/Scripts/python -u evaluate.py

# desktop demo (needs a webcam + holistic_landmarker.task; close the web app first)
venv/Scripts/python demo.py

# regenerate voice clips (optional, needs internet + edge-tts)
venv/Scripts/python make_voice.py

# regenerate the ASL / Spell models (auto-downloads datasets, GPU)
venv/Scripts/python prepare_asl.py    && venv/Scripts/python train_asl.py
venv/Scripts/python prepare_spell.py  && venv/Scripts/python train_spell.py

# run the test suite (offline, ~70 s)
venv/Scripts/python -m pytest tests/

# run the frontend on-device test suite (parity + hold gate + probe)
cd frontend && npx vitest run src/ondevice/
```

### Web app behavior

- `/`, `/how-it-works`, `/features`, `/community`, `/mission` are static
  React showcase routes — no camera, no models. Every page shares the cosmic
  navbar with one unified **Launch Live Translator** CTA routing to `/demo`.
  All pages except Home load as lazy chunks (route-level code splitting), so
  the landing pages never download the on-device/ONNX code.
- `/words` ("Kamus") lists the entire recognition vocabulary (BIM 117 /
  ASL 20 / Spell A–Z) read live from the label files via `GET /api/words`,
  with search, variant grouping and per-word audio play buttons (pre-generated
  `voice/*.mp3` via `POST /api/tts`). No camera, no models loaded.
- `/demo` holds the full translator: live camera feed with the word HUD overlay
  (current sign/letter + confidence + hold-progress bar + mode tag), gloss
  chips, ILMU translation card, Malay TTS replay, and the
  hearing-user mic reply (SpeechRecognition, `ms-MY`). On-device recognition
  is the default when the browser supports it; a **runtime probe** measures
  completed-result throughput and falls back to the server pipeline
  automatically on slow devices ("Mod pelayan (peranti perlahan)").
- The webcam starts when you enter `/demo` (or click **Launch Kamera**,
  `POST /api/start`), and is released automatically when you navigate away
  (`useEffect` cleanup + `navigator.sendBeacon("/api/camera/stop")` on
  `pagehide`), so the camera light turns off immediately.
- The `BIM | ASL | Spell` toggle switches the recognition mode via
  `POST /api/mode` and is reflected in `/api/state` and the HUD:
  - **BIM** — the validated 117-gloss model; glosses translate as Malay keywords.
  - **ASL** — the WLASL model classifies clips with its own calibrated
    confidence threshold, and finished sentences translate with an ASL-aware
    prompt (`WHERE HOSPITAL` → *"Hospital di mana?"*). If `out/asl_best.pt`
    is missing the endpoint refuses the mode (400) rather than showing a
    dead toggle.
  - **Spell** — A–Z fingerspelling: each held handshape (1 s dwell + duplicate
    cooldown) appends a letter to the live spelled-word buffer on the HUD;
    lowering the hand for 2.5 s (or the **Commit Word** button) pushes the
    finished word into the sentence gloss list, so signs and spelled names
    mix (`SAYA NAMA ALI` → *"Nama saya Ali."*).
- Sign-to-text runs locally (MediaPipe + SignNet, no data leaves your machine
  until translation). Glosses are translated to a Malay sentence by ILMU GLM
  5.3 Flash when `ILMU_API_KEY` is set; otherwise an offline fallback joins
  the glosses into a plain sentence.
- **Speech output is Microsoft Edge Neural Malaysian TTS**
  (`ms-MY-YasminNeural` via `edge-tts`, with `gTTS` as a secondary fallback):
  the frontend fetches `POST /api/tts` and plays the returned `audio/mpeg`
  through an HTML5 `Audio` element. Recent sentences are cached in memory, so
  **Replay** is instantaneous. `window.speechSynthesis` remains strictly as
  an offline last resort (Windows ships no native `ms-MY` voice, which is why
  browser voices read Malay with an English accent). Voice-to-text input
  still uses the browser's `SpeechRecognition` with `ms-MY`.
- Only one process can claim the webcam: close the desktop demo (or another
  browser tab on `/demo`) before starting the camera.

## Cloud deployment (Railway)

The live app is deployed at
**https://isyaratku-production.up.railway.app** — recognition runs
**on-device in the visitor's browser by default** (MediaPipe tasks-vision +
ONNX models self-hosted from `/models` + `/mediapipe`; only finished gloss
lists POST to `/api/inject` for translation). HTTPS, which Railway provides,
is required for `getUserMedia`. If the browser is too slow (a runtime
throughput probe decides), `/demo` automatically falls back to the server
pipeline: the browser captures 256×192 JPEG frames and streams them to
`/ws/stream`, where the original Python MediaPipe Holistic pipeline +
SignNet + ILMU translation run server-side, and lightweight 2D landmark
points come back for the overlay canvas. All three modes
(BIM | ASL | Spell) and the neural Malay TTS endpoint work in both modes.
Static model/wasm assets are served with long immutable cache headers
(content-hashed filenames for JS/CSS; a 30-day cache for
`/models/*` and `/mediapipe/*`), so a returning visitor re-downloads none of
the ~32 MB.

- `Dockerfile` builds the whole stack (node stage compiles the React
  frontend; python stage serves FastAPI with `libgl1`/`libegl1`/`libgles2`
  for MediaPipe's native GL dependencies and CPU-only torch). The `voice/`
  clips ship in the image (the `/words` play buttons need them).
- `ISYARATKU_FRAME_SOURCE=browser` switches the server from its local webcam
  to the browser frame stream (`/api/predict_frame`); `/api/source` tells the
  frontend which mode to use. Unset (or `local`) keeps the desktop-webcam
  behavior.
- Service variables on Railway: `ISYARATKU_FRAME_SOURCE=browser`,
  `ILMU_API_KEY`, `ILMU_MODEL`. **Set them with the Railway dashboard or
  `railway variable set KEY=value`** — when setting from a Windows CRLF
  `.env` via bash, strip the trailing `\r` or the API key will fail
  authentication with a 404.
- Domain target port must be 8000: `railway domain update <domain> --port 8000`.
- Redeploy after changes: `railway up` (builds the Dockerfile in the cloud).

## Demo tuning

All knobs are constants at the top of `demo.py`. The confidence threshold
`CONF_MIN = 0.2` is calibrated from the test split (errors average 0.45
confidence, correct predictions 0.87): it removes ~20% of live errors while
keeping ~99.9% of correct words. `LOW_CONF = 0.50` marks uncertain guesses
with a `?` on screen.

Speech modes: `SPEAK_MODE = "word"` (speak each recognized word immediately),
`"sentence"` (speak the whole sentence after a 3-s pause), or `"off"`.
