# Jom Bina — BIM (Bahasa Isyarat Malaysia) Sign Recognizer

Live webcam sign-language recognizer: MediaPipe Holistic landmarks → SignNet
(MLP → temporal conv → BiGRU) → recognized Malay word on screen, spoken aloud
from pre-generated audio clips.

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
- `edge-tts` (optional, only to regenerate voice clips)

## Repository layout

| Path | Purpose |
|---|---|
| `train.py` | Trains SignNet on the keypoint dataset (GPU required) |
| `evaluate.py` | Full test-split evaluation: metrics, worst classes, confusions, confidence calibration |
| `demo.py` | Live webcam demo (keys: `q` quit, `c` clear sentence) |
| `make_voice.py` | One-time generation of `voice/<word>.mp3` clips via Edge TTS |
| `tests/` | 72 pytest tests (unit + end-to-end smoke) |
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
# train (GPU, ~6 min) — writes out/best.pt + out/labels.json
venv/Scripts/python -u train.py

# evaluate on the official test split
venv/Scripts/python -u evaluate.py

# live demo (needs a webcam + holistic_landmarker.task)
venv/Scripts/python demo.py

# regenerate voice clips (optional, needs internet + edge-tts)
venv/Scripts/python make_voice.py

# run the test suite (offline, ~20 s)
venv/Scripts/python -m pytest tests/
```

## Demo tuning

All knobs are constants at the top of `demo.py`. The confidence threshold
`CONF_MIN = 0.2` is calibrated from the test split (errors average 0.45
confidence, correct predictions 0.87): it removes ~20% of live errors while
keeping ~99.9% of correct words. `LOW_CONF = 0.50` marks uncertain guesses
with a `?` on screen.

Speech modes: `SPEAK_MODE = "word"` (speak each recognized word immediately),
`"sentence"` (speak the whole sentence after a 3-s pause), or `"off"`.
