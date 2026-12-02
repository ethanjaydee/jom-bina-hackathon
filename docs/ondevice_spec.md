# On-Device Recognition Pipeline Spec (IsyaratKu)

This document is the **single source of truth** for the live sign-recognition
pipeline. The browser (Steps 5–9: MediaPipe tasks-vision + ONNX) and the
server (Python MediaPipe Holistic + PyTorch) both implement EXACTLY what is
written here; parity fixtures (see §9) pin them together.

**Nothing in the recognition pipeline runs on the server in on-device mode.**
The server keeps: Malay translation (ILMU), TTS, and static files. The
server-side Python path remains as a fallback for unsupported browsers.

---

## 1. Left/right convention (THE ground truth)

**The training data uses MediaPipe Holistic's ANATOMICAL hand slots computed
on UNMIRRORED (non-selfie-flipped) frames.**

* pose landmark **15** = anatomically LEFT wrist (the person's left hand —
  which appears on the **image right** side of an unmirrored camera image,
  since the signer faces the camera).
* pose landmark **16** = anatomically RIGHT wrist (appears on image left).
* feature block **132..195** = **left hand** 21×3 (x, y, z), normalized image
  coordinates, MediaPipe's `left_hand_landmarks`.
* feature block **195..258** = **right hand** 21×3, `right_hand_landmarks`.
* Missing hand = **all zeros** (63 zeros) in that block.

### Step 1 measurement (BIM validation split, 1484 clips / 93,040 frames)

| pairing | frames | mean dist (shoulder-widths) | median | p90 | fraction < 0.15 |
|---|---|---|---|---|---|
| left-hand block wrist ↔ pose 15 | 34,531 | 0.102 | 0.082 | 0.195 | **81.8%** |
| left-hand block wrist ↔ pose 16 | 34,531 | 1.148 | 1.021 | 2.020 | 2.6% |
| right-hand block wrist ↔ pose 16 | 58,509 | 0.094 | 0.076 | 0.178 | **84.7%** |
| right-hand block wrist ↔ pose 15 | 58,509 | 1.885 | 1.622 | 3.574 | 1.6% |

(Distances in normalized units after training normalization; wrist blocks sit
~0.08–0.10 shoulder-widths from their same-side pose wrist — the residual is
the Holistic pose-wrist vs hand-wrist estimate gap. The crossed pairs are
>1 shoulder width away: **the slots are anatomical, not swapped.**)

Per-clip winner: left-block→15 wins in 881/910 clips (97%), right-block→16
wins in 1409/1428 (99%).

### Consequences (the rules every consumer must follow)

1. **Never feed a mirrored frame to the detector or the model.** Mirror only
   the *display* (CSS `transform: scaleX(-1)` on the `<video>` and draw
   overlay x as `1 − x`). The training clips are unmirrored webcam video.
   A mirrored input swaps left/right and reproduces the "ayah at 48%" class
   of confidence loss.
2. **Do not trust handedness labels to fill slots.** MediaPipe's
   `Handedness(categoryName)` assumes a *selfie-mirrored* input image; with
   the unmirrored frames this pipeline uses, the label flips. **Anchor hand
   slots to the pose wrists instead**: the hand whose wrist is nearest pose
   15 goes to the left block, the one nearest pose 16 goes to the right
   block. (The Python Holistic landmarker already does exactly this — its
   `left_hand_landmarks` are anatomical.)
3. **Overlay arm connections** (client + demo.py): left arm chain is
   11→13→15, right arm chain 12→14→16; each hand's wrist anchor connects to
   the SAME-side pose wrist (left hand → 15, right hand → 16). Never connect
   a hand wrist to the opposite-side shoulder/elbow.
4. **Index stability**: low-visibility pose landmarks (< 0.5) are sent as
   **null slots**, not removed. The client connects landmarks by INDEX;
   compacting the list shifts indices and connects joints to the wrong
   neighbors (the original "long line across the chest" symptom: with 17–18
   tail landmarks dropped, the [12,14] elbow landed where the client expected
   the far wrist, drawing an arm through the chest and reversing the apparent
   arm side).

---

## 2. Raw frame contract (camera → detector)

* getUserMedia: `640×480` ideal (`4:3`), `frameRate: { ideal: 60, min: 30 }`,
  no audio. **4:3 is required**: the capture canvas is 256×192 (4:3); a 16:9
  stream gets aspect-stretched, and stretched geometry degrades hand
  detection (measured: clip conf 0.24 vs 0.29 / 0.13 vs 0.13, and 17 hand
  frames lost entirely on the 150-frame test clip).
* The UNMIRRORED video frame is drawn to the capture canvas / passed to the
  detector. Only the visible `<video>` element is CSS-mirrored.
* Server path detail: browser JPEG frames are decoded and resized to
  256×192 (INTER_LINEAR) before Holistic; the JPEG quality in the WS path is
  0.55. (Landmark output is normalized, so keypoint parity with the Python
  demo holds; a q=0.55 at 256×192 loses ~0.24 mean |Δ| on fast-moving left
  hands vs raw 320×240 — accepted for the stream; the on-device path has no
  JPEG at all and avoids this.)
* demo.py (desktop): 640×480 @30 FPS direct from `cv2.VideoCapture`.

---

## 3. Landmark extraction → 258-float vector

Per frame, MediaPipe (Python: HolisticLandmarker VIDEO mode; JS: Holistic
Landmarker or Pose+Hand pair, VIDEO mode):

```
kp[0:132]     pose 33 × (x, y, z, visibility)   — normalized image coords
kp[132:195]   left hand 21 × (x, y, z)          — zeros when hand missing
kp[195:258]   right hand 21 × (x, y, z)         — zeros when hand missing
```

* pose present = `|kp[0:132]| sum > 1e-6`; hand present = same test on its
  63-block.
* Visibility gate **only affects drawing** (pose landmarks with
  `visibility < 0.5` are not drawn / sent as null), never the model input.
* JS anchoring rule (Step 1 rule 2): with Pose+Hand landmarkers (no
  Holistic), assign each detected hand to the left/right block by proximity
  of its wrist to pose wrist 15 vs 16. Ties/no pose → both hands allowed,
  nearest-wins; a hand equidistant (rare) keeps the Holistic handedness label
  mirrored-image convention.

---

## 4. Normalization (258 → 351), EXACTLY `train.normalize()`

Per clip (a (T, 258) matrix, float32):

1. Split: `pose = kp[:, :132].reshape(T, 33, 4)`, `lh = kp[:, 132:195].reshape(T, 21, 3)`,
   `rh = kp[:, 195:258].reshape(T, 21, 3)`.
2. `center = (pose[:, 11, :3] + pose[:, 12, :3]) / 2` (mid-shoulder, per frame).
3. `scale = max(median( ||ls − rs||₂ over frames with width > 1e-4 ), 1e-3)`
   where the norm is **2D only** (x, y). If no frame has width > 1e-4,
   scale = 0.2. **A single scale for the whole clip** (median), not per-frame.
4. Output layout (351 features, in this order):
   * `pose_xyz = (pose[:, :, :3] − center) / scale` → 99 floats
     (visibility column is DROPPED);
   * `lh_body = (lh − center) / scale` × presence-mask → 63 floats
   * `rh_body = (rh − center) / scale` × presence-mask → 63 floats
   * `lh_rel = (lh − lh[:, 0:1]) / scale` × presence-mask → 63 floats
     (wrist-relative left hand)
   * `rh_rel = (rh − rh[:, 0:1]) / scale` × presence-mask → 63 floats
5. **Missing hands stay exactly zero**: the presence mask (per frame, per
   hand) multiplies BOTH the body-relative and wrist-relative blocks. A
   missing hand contributes 126 zeros for that frame.
6. All arithmetic float32.

## 5. Temporal resample + model input

* **BIM** (`out/best.pt`, SignNet, 117 classes): resample the normalized
  (T, 351) clip to **(64, 351)** (`FIXED_LEN = 64`, linear interpolation over
  `linspace(0, T−1, 64)`; T=1 repeats the frame). Model input `(1, 64, 351)`.
* **ASL** (`out/asl_best.pt`, SignNet, 20 classes): resample to **(30, 351)**
  (`fixed_len = 30`). Model input `(1, 30, 351)`.
* **Spell** (`out/spell_best.pt`, SpellMLP, 26 letters): no window — a single
  (63,) wrist-relative vector, `hand63` (below).

`resample()` (shared): `src = linspace(0, T−1, L)`, `lo = floor(src)`,
`hi = min(lo+1, T−1)`, `out = x[lo]·(1−w) + x[hi]·w`, `w = src − lo`.
T == L → identity; T == 1 → repeat.

## 6. Sliding window / sequence logic (server FramePredictor; JS mirror)

Constants (FramePredictor, the /api/predict_frame + /ws/stream path):

| constant | value | meaning |
|---|---|---|
| `BUFFER_MAXLEN` | 120 | ~2 s at 60 FPS ring of raw (258,) frames |
| `MIN_ACTIVE_FRAMES` | 6 | hand-present frames before first inference |
| `INFER_EVERY` | 1 | run the model on EVERY incoming frame |
| `FIXED_LEN` (window) | 30 | max frames per clip (newest 30 kept) |
| `GLOSS_HOLD_SECONDS` | 0.35 s | a gloss registers only after the SAME top-1 has been the top prediction (conf ≥ conf_min) this long — WALL-CLOCK, never frame counts (ONNX runs every 3rd frame on-device and fps varies) |
| `GLOSS_HOLD_GRACE_SECONDS` | 0.1 s | flicker tolerance: a label change or confidence dip shorter than this never resets the hold timer (~1 missed prediction) |
| `GLOSS_MIN_AGREE` | 3 | the same top-1 must ALSO have been the top prediction in ≥ this many consecutive classifier runs (ONNX runs every 3rd frame → ~0.3 s at 30 FPS). BOTH the streak and the wall-clock hold must hold, so very low fps can't register on a single prediction and high fps can't register on a blip |
| `GLOSS_HOLD_FAST_SECONDS` | 0.25 s | confidence-aware fast path: when the agreeing runs' AVERAGE confidence ≥ `GLOSS_FAST_CONF`, the sign may register after this (shorter) hold instead |
| `GLOSS_FAST_CONF` | 0.85 | average confidence over the agreeing runs that unlocks the fast path (below it the normal 0.35 s hold applies) |
| `GLOSS_SWITCH_LOCKOUT_SECONDS` | 0.2 s | after a gloss registers, ALL predictions are ignored this long — the sliding window carries the previous sign over and can briefly output the old sign or a blend; a genuinely different sign held past the lockout registers normally. The existing duplicate-suppression/cooldown for the same gloss is unchanged |
| `CONSISTENT_NEEDED` | 2 | legacy (unused): superseded by the hold gate |
| `PAUSE_S` | 1.6 s | hands-away pause that ends the sentence |

The grace is asserted < both hold times at import/module load (Python
`assert` in demo.py, a module-load check + vitest test in the JS mirror).

The hold constants are shared across ALL paths: demo.py
(the `GLOSS_*` constants, the `GlossHoldTracker` class), server.py (imports
them from demo.py; FramePredictor, StreamPredictor via FramePredictor, and
KeypointPredictor all run the same tracker) and the browser worker
(the `SEQ.GLOSS_*` constants in `recognizer.js`, the `GlossHoldState`
class). Cross-implementation sync is pinned by tests from BOTH sides:
`tests/test_server.py::TestGlossHoldTracker::test_constants_match_the_js_mirror`
(all six constants) and `frontend/src/ondevice/hold.test.js`.

Behavior:

1. Every frame's 258-vector lands in the buffer (hands or not — hands
   dropping is the end-of-sign signal); frames WITH hands increment
   `active` and refresh `last_hands_at`.
2. Inference fires when `frame_count >= INFER_EVERY` (always) and
   `active >= MIN_ACTIVE_FRAMES`. The clip = **the contiguous hand-present
   frames** of the buffer (frames without hands dropped), newest 30 max.
   If fewer than 2 hand frames, no inference.
3. **Hold gate** (replaced the old 2-in-a-row consistency gate): the top-1
   gloss is published to the HUD every inference; it commits into the
   sentence only when BOTH (a) the SAME label has been the qualifying top
   prediction (conf ≥ conf_min) in ≥ `GLOSS_MIN_AGREE` consecutive runs AND
   (b) `GLOSS_HOLD_SECONDS` of wall-clock time passed since the run that
   started the streak. The confidence-aware fast path shortens (b) to
   `GLOSS_HOLD_FAST_SECONDS` when the agreeing runs' average confidence is
   ≥ `GLOSS_FAST_CONF`. A flicker — the label changes or confidence dips
   below the gate — opens a grace window: if the held label returns within
   `GLOSS_HOLD_GRACE_SECONDS` the hold continues uninterrupted (streak and
   clock preserved); if the interruption outlasts the grace the hold resets
   (a fresh streak + hold is required for whatever sign follows). Hands
   leaving the frame releases the hold immediately.
3b. **Switch lockout**: after a gloss registers, every prediction is ignored
   for `GLOSS_SWITCH_LOCKOUT_SECONDS` (the sliding window carries the old
   sign over). Duplicate suppression is unchanged: the SAME gloss cannot
   register again until released (a different sign, or hands leaving) AND a
   fresh full hold passes — a sign held for 5 s registers exactly once.
4. Sentence end: when words are committed and hands have been away for
   `PAUSE_S` (wall-clock advances only while hands are away — a network
   jitter gap never ends a sentence), the committed list is dispatched to
   translation and all buffers reset.
5. Mode switch (`POST /api/mode`) or camera start resets every buffer.
6. Spell mode is UNCHANGED (its own 1 s dwell in the SpellTracker).

Hold progress UI (BIM/ASL): the WordHud shows a thin progress bar under
the current word that fills over the current streak's hold target
(`GLOSS_HOLD_FAST_SECONDS` when the agreeing runs' average confidence has
cleared `GLOSS_FAST_CONF`, else `GLOSS_HOLD_SECONDS`) and turns solid gold
when the sign registers. It stays EMPTY for predictions that never reach
the agreement floor (no flicker from below-gate blips at this short hold
duration). It is rendered via rAF + DOM refs (never per-frame React state),
driven by the `top1` event's hold window (`holdLabel`/`holdSince`/
`holdTarget`, seconds on the recognizer's clock — only the fill fraction
crosses the worker boundary, so the two clock origins are never mixed).
The bar also idles during the switch lockout.

### Confidence thresholds

| model | conf_min | source |
|---|---|---|
| BIM | **0.50** | `CONF_MIN_BIM` (labels.json has no override; demo.py desktop uses `CONF_MIN = 0.0`) |
| ASL | **0.3435** | `out/asl_labels.json` `conf_min` (calibrated) |
| Spell | **0.60** | `out/spell_labels.json` `conf_min` |

`labels.json`/`asl_labels.json`/`spell_labels.json` may carry a `conf_min`
key that overrides the default (`_labels_conf_min()`).

## 7. Spell mode (fingerspelling)

* Input per frame: one hand's 21 landmarks → `(63,)` **wrist-relative,
  palm-scaled**: `pts − pts[0]` (wrist = origin), then divided by
  `scale = mean(||pts[i] − pts[0]||)` for i ∈ {1, 5, 9, 13, 17} (mean
  wrist→knuckle distance). `scale < 1e-6 → no prediction`.
* Handedness is IGNORED — the wrist-relative vector is hand-agnostic. Either
  hand works (matches training: `prepare_spell.py` normalizes each hand the
  same way).
* **Dwell/commit tracker** (`SpellTracker`):
  * `DWELL_S = 1.0` — a letter appends to the word buffer only after being
    held (letter, conf ≥ 0.6, hand present) for 1.0 s.
  * `COOLDOWN_S = 0.6` — the same letter cannot append again until
    `COOLDOWN_S + DWELL_S` since the last append of it.
  * `AUTO_COMMIT_S = 2.5` — hands down (or no letter) for 2.5 s commits the
    spelled word into the sentence gloss list and clears the buffer.
  * The dwell timer re-arms after every append.
  * Manual commit: the UI "Commit Word" button (`POST /api/spell/commit`).

## 8. Sentence / gloss assembly + translation

* Committed words (BIM/ASL) and spelled words (Spell) accumulate into the
  gloss strip. `PAUSE_S` (BIM/ASL) or word commit (Spell) finishes the
  sentence.
* A finished sentence = the gloss list, sent to the existing translation
  endpoint (`source_lang="bim"` for BIM glosses, `"asl"` for ASL glosses).
  On-device mode sends ONLY the gloss list (never frames/keypoints).
* TTS stays server-side (`POST /api/tts`, ms-MY-YasminNeural).

## 9. Parity fixtures

`tests/fixtures/parity/` (generated AFTER the Step 2 left/right fix, from
recorded clips + validation data):

* `<clip>.frames.npy` — per-frame 258-float keypoint arrays (T, 258),
* `<clip>.input.npy` — the SignNet input tensor (64 or 30, 351) after
  normalize+resample,
* `<clip>.probs.npy` — softmax output vector (n_classes,),
* `<clip>.meta.json` — expected top-1 gloss, confidence, mode, fixed_len.

Clips: `bim_hi` (right-hand wave, recorded), `bim_buat` (two-hand recorded),
`bim_abang` (left-hand-dominant, validation clip), `asl_help` (validation
clip), `spell_static` (recorded hand), `spell_dynamic` (validation clip).
JS parity tests (§Step 8) must reproduce keypoints ≤ 1e-4, tensors ≤ 1e-5,
and identical predicted labels.

## 10. On-device runtime (browser) requirements

* `@mediapipe/tasks-vision` (pinned `0.10.21`), WASM + `.task` models
  self-hosted from `frontend/public/` (served at `/mediapipe/...`).
* Holistic Landmarker (primary; JS API emits the same anatomical slots as
  Python). Pose + Hand landmarkers fallback (slots anchored to pose wrists
  15/16 per §1) — `landmarks.js: extractPoseHands`.
* VIDEO running mode, GPU delegate with CPU fallback, driven by
  `requestVideoFrameCallback` (rAF fallback), 640×480 4:3, preallocated
  (258,) Float32Array per frame.
* ONNX models run with onnxruntime-web (pinned `1.22.0`; WebGPU if
  available, else WASM with SIMD, threads = min(4, hardwareConcurrency)).
* Unmirrored frames to the model; mirrored display only.
* Finished sentences POST the gloss list to `/api/inject` (translation +
  TTS stay server-side).

## 11. Measured performance (this repo, 2026-12)

Per-stage, same fixtures, same models:

| stage | server (Python, CPU) | browser (on-device) |
|---|---|---|
| landmarks (256×192) | Holistic 46.6 ms/frame | Holistic GPU delegate, 46–60 ms/frame measured in-browser incl. ONNX (IAB virtual camera ~1 FPS feed; per-frame busy time 46–60 ms) |
| normalize+resample | 39.7 ms (numpy, full clip) | 0.12 + 0.11 ms (JS, per inference) |
| SignNet forward | 9.8 ms (torch CPU) | 2.4 ms (onnxruntime-node WASM; WebGPU in-browser) |
| wire cost | JPEG q55 encode + WS upload per frame | none (all local) |

First-load download (on-device mode, self-hosted): main JS bundle 194 KB
(gzip 61.5 KB; route-level code splitting keeps /words and the landing
pages out of the on-device path — /demo itself is a 41 KB chunk) + lazy
on-device chunk 533 KB (gzip 150 KB) + bim.onnx 4.26 MB
+ asl.onnx 3.91 MB + spell.onnx 0.36 MB + holistic_landmarker.task 13.7 MB
+ wasm 9.6 MB ≈ **32 MB total**, loaded lazily on first "Launch Kamera"
(the server-fallback page downloads none of it). Camera-frame parity with
the training distribution is exact (no JPEG, no resize in the browser path).

Caching (server.py `_HashedStaticFiles`): `/assets/*` (content-hashed by
vite), `/models/*` and `/mediapipe/*` are served with
`Cache-Control: public, max-age=2592000, immutable`; the SPA shell keeps
`no-cache`, so deploys appear immediately while returning visitors skip the
~32 MB re-download.

Known risks: low-end devices without WebGPU fall back to WASM (ONNX ~2.4 ms
is fine; Holistic on CPU delegate may drop below 15 FPS); the 32 MB
first-load cost is cached by the browser afterwards; browsers without
rVFC fall back to rAF.

---

## 12. /words vocabulary page (Kamus)

A static vocabulary page listing everything the app can recognize — BIM
(117 glosses), ASL (20 glosses) and Spell (A–Z). It never starts the
camera and never loads the ONNX models.

* Route: `/words` (React Router; served by the FastAPI SPA fallback
  exactly like `/how-it-works` — `SPA_ROUTES` in server.py). Navbar link
  "Words" + a "See all words" chip on `/demo` next to the mode toggle.
* Data source: `GET /api/words` returns `{bim, asl, spell}` lists read
  DIRECTLY from `out/labels.json` / `out/asl_labels.json` /
  `out/spell_labels.json` at request time — never hand-typed, so the lists
  update automatically when the labels change. A pytest
  (`TestWordsApi::test_words_matches_the_label_files`) pins the API to the
  label files, and another pins the page source to the API (no literal
  gloss arrays in the frontend).
* Display names: a trailing `_<number>` is a variant tag ("beli_2" →
  display "beli" + a small "variant 2" chip; variants of the same word
  grouped under one card, raw gloss in the tooltip). Any other underscore
  is a multi-word gloss rendered with spaces ("apa_khabar" → "apa
  khabar"). ASL keeps its own casing ("thank you"); Spell is the literal
  letter list.
* Audio: each BIM word shows a play button only when a pre-generated
  `voice/<gloss>.mp3` clip exists (manifest: `GET /api/words/voice`); the
  button is hidden — never broken — otherwise, and playback uses
  `POST /api/tts` (ms-MY-YasminNeural).
* The per-tab note tells users how recognition works ("hold the sign for
  about a third of a second"); the ASL note uses the README accuracy numbers only
  (46% Top-1 test / 66% val for ASL vs 95.4% for BIM).

## 13. Session 6 release-pass notes (2026-12-03)

* **Mode-string contract**: the UI sends `"BIM" | "ASL" | "Spell"` (title
  case); `OnDeviceRecognizer` normalizes to uppercase internally
  (`setMode`/constructor). Any new feeder MUST keep that normalization —
  the casing bug (Spell never activating on-device) is pinned by
  hold.test.js.
* **/words play buttons**: `groupGlosses()` groups keep the raw gloss
  (`raw`), and a card shows a play button when the raw gloss OR any
  variant has a `voice/<gloss>.mp3` clip. The Docker image ships `voice/`
  (the previous .dockerignore excluded it, breaking the buttons in
  production).
* **Static caching**: see §11 — hashed bundles and model assets are
  immutable-cached for 30 days; HTML stays no-cache.
* **Route-level code splitting**: everything except `Home` is a lazy
  chunk; `/words` imports no camera/ONNX/MediaPipe modules (pinned by
  TestWordsApi).
