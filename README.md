# Jom Bina — BIM (Bahasa Isyarat Malaysia) Sign Recognizer

Live webcam sign-language recognizer: MediaPipe Holistic landmarks → SignNet
(MLP → temporal conv → BiGRU) → recognized Malay glosses on screen, translated
into natural Malay sentences by ILMU GLM 5.3 Flash and spoken aloud in the
browser. Ships as a FastAPI web app (static landing page + live translator
demo page) alongside the desktop OpenCV demo.

**Test metrics on the official held-out split (1,621 clips, 117 classes):**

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
- `edge-tts` (optional, only to regenerate voice clips)
- `ILMU_API_KEY` in `.env` (optional; enables ILMU GLM 5.3 Flash
  gloss-to-Malay sentence translation — falls back to an offline template
  joiner without it)

## Repository layout

| Path | Purpose |
|---|---|
| `train.py` | Trains SignNet on the keypoint dataset (GPU required) |
| `evaluate.py` | Full test-split evaluation: metrics, worst classes, confusions, confidence calibration |
| `demo.py` | Desktop webcam demo (keys: `q` quit, `c` clear sentence) |
| `server.py` | FastAPI web app: serves the frontend, runs webcam + recognition + translation |
| `translator.py` | Gloss → Malay sentence translation via ILMU GLM 5.3 Flash (offline fallback) |
| `make_voice.py` | One-time generation of `voice/<word>.mp3` clips via Edge TTS |
| `frontend/index.html` | Static landing page (`/`): Stitch showcase, zero demo functionality, never claims the webcam |
| `frontend/demo.html` | Live translator page (`/demo`): camera stream, gloss strip, ILMU translation card, chat, TTS replay, BIM/ASL toggle (ASL placeholder) |
| `frontend/app.js` | Demo page wiring: MJPEG feed, state polling, Web Speech (TTS + voice-to-text), camera lifecycle |
| `tests/` | 122 pytest tests (unit + end-to-end smoke + web API contract) |
| `out/best.pt` | Trained model (~4 MB, tracked in git) |
| `out/labels.json` | Class list + preprocessing constants (must match `best.pt`) |
| `voice/` | 117 pre-generated Malay audio clips (~1.7 MB total) |

## Not included in git (too large)

- **`Data/`** — the keypoint dataset (1.7 GB, 15,277 clips). Layout expected by
  `train.py`:
  - `Data/keypoints_258/**/<canonical_id>.npy` — each `(T, 258)` float array
    (pose 33×4, left hand 21×3, right hand 21×3)
  - `Data/metadata/manifest.csv` — columns: `canonical_id, gloss, gloss_id,
    original_filename, has_landmarks_full, has_normalized, has_keypoints_258`
  - `Data/metadata/splits/split_assignment.csv` — the official train/val/test
    split (clip-disjoint)
- **`holistic_landmarker.task`** — MediaPipe Holistic model (~13.7 MB, tracked
  in git; re-download from the
  [MediaPipe model storage](https://ai.google.dev/edge/mediapipe/solutions/vision/holistic_landmarker)
  if missing).
- **`venv/`** — Python virtual environment with CUDA torch.

**Regenerating the model:** after placing `Data/`, run
`python -u train.py` (~6 min on an RTX 5060; preprocessed splits are cached in
`out/cache/` for ~1s reloads). `out/best.pt` and `out/labels.json` are written
together — always keep them as a pair.

## Usage

```bash
# web app (recommended): http://127.0.0.1:8000/ landing, /demo live translator
venv/Scripts/python -m uvicorn server:app --host 0.0.0.0 --port 8000

# train (GPU, ~6 min) — writes out/best.pt + out/labels.json
venv/Scripts/python -u train.py

# evaluate on the official test split
venv/Scripts/python -u evaluate.py

# desktop demo (needs a webcam + holistic_landmarker.task; close the web app first)
venv/Scripts/python demo.py

# regenerate voice clips (optional, needs internet + edge-tts)
venv/Scripts/python make_voice.py

# run the test suite (offline, ~20 s)
venv/Scripts/python -m pytest tests/
```

### Web app behavior

- `/` is a static showcase — no scripts, no camera. Clicking **Launch Live
  Translator** navigates to `/demo`.
- `/demo` holds the full translator. The webcam starts **only** when you click
  **Launch Kamera** (`POST /api/start`), and is released automatically when
  you leave the page (`navigator.sendBeacon("/api/camera/stop")` on
  `pagehide`/`beforeunload`), so the camera light turns off immediately.
- Sign-to-text runs locally (MediaPipe + SignNet, no data leaves your machine
  until translation). Glosses are translated to a Malay sentence by ILMU GLM
  5.3 Flash when `ILMU_API_KEY` is set; otherwise an offline fallback joins
  the glosses into a plain sentence.
- Speech output (TTS) and voice-to-text input both use the browser's built-in
  **Web Speech API** (`speechSynthesis` + `SpeechRecognition`), with
  `ms-MY` language settings — no bundled model, quality depends on the
  browser/OS voices.
- Only one process can claim the webcam: close the desktop demo (or another
  browser tab on `/demo`) before starting the camera.

## Demo tuning

All knobs are constants at the top of `demo.py`. The confidence threshold
`CONF_MIN = 0.2` is calibrated from the test split (errors average 0.45
confidence, correct predictions 0.87): it removes ~20% of live errors while
keeping ~99.9% of correct words. `LOW_CONF = 0.50` marks uncertain guesses
with a `?` on screen.

Speech modes: `SPEAK_MODE = "word"` (speak each recognized word immediately),
`"sentence"` (speak the whole sentence after a 3-s pause), or `"off"`.
