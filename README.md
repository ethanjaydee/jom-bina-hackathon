# IsyaratKu — Real-Time BIM (Bahasa Isyarat Malaysia) Sign Language Translator 🤟

> **Watch a person sign in Malay. Read and hear the sentence.**
> IsyaratKu turns a live webcam feed into recognized BIM signs, translates the
> glosses into a natural Malay sentence with ILMU GLM 5.3 Flash, and speaks it
> out loud with a Malaysian neural voice — all in the browser.

**Live app:** https://isyaratku-production.up.railway.app

---

## The Problem

Deaf Malaysians whose first language is BIM face a wall every time they need
to talk to someone who doesn't sign — at the clinic, the bank, the government
counter. Human interpreters are scarce and expensive. Existing sign-language
apps focus almost entirely on ASL, leaving the local community behind.

## What We Built

A full-stack web app that recognizes sign language from a live camera:

- 🖥️ **FastAPI** backend — MediaPipe Holistic extracts 258 body/hand landmarks
  from each frame, and a compact **SignNet** model (MLP → temporal conv →
  BiGRU) classifies the sign.
- 🌐 **React (Vite)** frontend — a cosmic-themed site with landing pages, a
  vocabulary browser ("Kamus"), and the live `/demo` translator.
- 🧠 **Three recognition modes**, switchable in the UI:
  | Mode | What it does | Accuracy |
  |---|---|---|
  | **BIM** | 117 everyday Malay sign glosses | **95.4% Top-1** (99.0% Top-3, 95.2% macro F1) on a held-out split of 1,621 clips |
  | **ASL** | 20 everyday English glosses (help, hospital, pain…) | 46% Top-1 (small signer-disjoint dataset) |
  | **Spell** | A–Z fingerspelling | 99.9% Top-1 |
- ✍️ **Gloss → sentence translation** via ILMU GLM 5.3 Flash
  (`SAYA NAMA ALI` → *"Nama saya Ali."*), with an offline fallback if no API
  key is set.
- 🔊 **Speech output** with Microsoft Edge neural Malaysian TTS
  (`ms-MY-YasminNeural`), plus a mic-based voice reply for the hearing user.
- 🎯 **Stability logic that actually works live**: a sign only registers after
  holding the top prediction for 0.35 s with 3 agreeing classifier runs, with
  a fast path for high-confidence predictions and a lockout that absorbs
  flicker — so the sentence doesn't jump around while you sign.

All recognition runs **server-side**: the browser previews the camera and
streams small JPEG frames over a WebSocket; landmarks, classification,
translation, and TTS all happen in Python.

---

## Quickstart (5 minutes)

The trained models (`out/*.pt`, ~4 MB each) are tracked in git, so **you
don't need to train anything or download any datasets to run the app.**

### 1. Requirements

- Python 3.11+ (developed on 3.15)
- Node.js 18+ + npm (frontend build only)
- A webcam (for `/demo`)
- *(Optional)* an `ILMU_API_KEY` in `.env` to enable ILMU translation —
  without it the app still works using an offline template joiner

### 2. Set up Python

```bash
python -m venv venv

# Windows (Git Bash / PowerShell)
venv/Scripts/python -m pip install -r requirements.txt
# (or just: pip install -r requirements.txt if you don't use a venv)

# macOS / Linux
source venv/bin/activate && pip install -r requirements.txt
```

> Training/evaluating wants the CUDA torch build:
> `pip install torch --index-url https://download.pytorch.org/whl/cu130`.
> Just *running* the web app works fine with CPU torch.

### 3. Build the frontend (once)

```bash
cd frontend
npm install
npm run build        # outputs frontend/dist/, which server.py serves
cd ..
```

### 4. Run it 🚀

```bash
venv/Scripts/python -m uvicorn server:app --host 0.0.0.0 --port 8000
```

Open **http://127.0.0.1:8000** — browse the site, check out `/words` (the
Kamus), then hit **Launch Live Translator** to open `/demo`, allow camera
access, and start signing.

### That's it. Want more?

```bash
# Frontend dev mode with hot reload (vite :5173, proxies /api + /ws to :8000 — run the server too)
cd frontend && npm run dev

# Desktop OpenCV demo (uses the local webcam directly; close the web app first)
venv/Scripts/python demo.py          # q = quit, c = clear sentence

# Evaluate the BIM model on the official test split
venv/Scripts/python -u evaluate.py

# Run the test suite (~70 s, offline)
venv/Scripts/python -m pytest tests/
```

---

## How the Live Translator Works

```
📷 Camera ──JPEG frames──▶ /ws/stream ──▶ MediaPipe Holistic (258 landmarks)
                                              │
                                        SignNet classifier
                                              │
                              hold-time stability filter (0.35 s dwell)
                                              │
                                     gloss list (chips on HUD)
                                              │
                          ILMU GLM 5.3 Flash ─▶ natural Malay sentence
                                              │
                          Edge TTS (ms-MY-YasminNeural) ─▶ 🔊 audio
```

- The **HUD overlay** shows the current sign/letter, confidence, and mode.
- **Spell mode** appends letters after a 1 s dwell; lowering your hand for
  2.5 s (or the Commit Word button) pushes the finished word into the
  sentence — so signs and fingerspelled names mix naturally.
- The camera is released automatically the moment you navigate away.
- Only one process can claim the webcam at a time — close other tabs or the
  desktop demo before starting `/demo`.

## Website Map

| Route | What's there |
|---|---|
| `/` | Landing page (cosmic dark theme, starlight animations) |
| `/how-it-works` | The pipeline, explained |
| `/features`, `/community`, `/mission` | Showcase pages |
| `/words` | **Kamus** — the full vocabulary (BIM 117 / ASL 20 / Spell A–Z) with search and audio playback |
| `/demo` | **The live translator** |

---

## Repository Layout

| Path | Purpose |
|---|---|
| `server.py` | FastAPI app: serves the React SPA, WebSocket recognition, translation, TTS |
| `recognizer.py` | Shared recognition + hold-time logic |
| `translator.py` | Gloss → Malay sentence (ILMU GLM 5.3 Flash, offline fallback) |
| `demo.py` | Desktop webcam demo + all tuning constants (`CONF_MIN`, dwell times) |
| `train.py` | Trains SignNet on the BIM keypoint dataset (GPU, ~6 min) |
| `evaluate.py` | Test-split metrics, worst classes, confusions |
| `prepare_asl.py` / `train_asl.py` | Auto-download WLASL videos → train ASL model |
| `prepare_spell.py` / `train_spell.py` | Auto-download alphabet images → train Spell model |
| `make_voice.py` | Regenerates `voice/*.mp3` clips via Edge TTS |
| `frontend/` | React (Vite + React Router) app |
| `tests/` | Unit + integration tests: recognition, hold logic, streaming, APIs |
| `out/` | Trained models + labels (tracked in git, ~4 MB) |
| `voice/` | 117 pre-generated Malay audio clips |
| `holistic_landmarker.task`, `hand_landmarker.task` | MediaPipe models (tracked in git) |

**Not in git (too big):** `Data/` — the 1.7 GB BIM keypoint dataset
(15,277 clips). Everything in `out/` was trained from it, so you only need
`Data/` if you want to retrain: place it as described in
`Data/metadata/manifest.csv` format, then `python train.py`. The ASL/Spell
prepare scripts fetch their datasets from Hugging Face automatically.

## Cloud Deployment (Railway)

The production app runs at
**https://isyaratku-production.up.railway.app**:

- `Dockerfile` builds the full stack (node stage compiles the frontend,
  python stage serves FastAPI with MediaPipe's GL deps and CPU torch).
- `ISYARATKU_FRAME_SOURCE=browser` switches to browser-supplied frames for
  cloud (HTTPS is required for camera access anyway).
- Service variables: `ISYARATKU_FRAME_SOURCE`, `ILMU_API_KEY`, `ILMU_MODEL`.
- Redeploy: `railway up`.

## Tuning

All demo knobs are constants at the top of `demo.py`: `CONF_MIN = 0.2`
(calibrated from the test split — removes ~20% of live errors while keeping
~99.9% of correct words), `LOW_CONF = 0.50` (marks uncertain guesses with a
`?`), dwell/lockout timings, and `SPEAK_MODE` (`word` / `sentence` / `off`).
