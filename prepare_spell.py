"""
Auto-download + landmark extraction for the A-Z fingerspelling ("Spell")
model.

Fetches an ASL Alphabet image dataset (A-Z) from Hugging Face into
data/alphabet/, runs every image through MediaPipe Hands to get single-hand
21-landmark coordinates, normalizes all landmarks relative to the wrist
(landmark[0]) and palm scale into a (63,) float32 vector, and caches
train/val tensors to data/spell_cache.pt.

Dynamic letters J and Z get extra samples via synthetic wrist-normalized
landmark jitter/augmentations (the static model still learns their handshape
class; the live dwell-timer UI handles the motion).

Run:  venv/Scripts/python prepare_spell.py

Phase 2, steps 1 of the Spell upgrade. The trained model lands in
out/spell_best.pt + out/spell_labels.json (see train_spell.py).
"""
import zipfile
from pathlib import Path

import cv2
import numpy as np

ALPHABET_REPO = "Marxulia/asl_sign_languages_alphabets_v03"
ALPHABET_DIR = Path("data/alphabet")
CACHE_PATH = Path("data/spell_cache.pt")
LETTERS = [chr(ord("A") + i) for i in range(26)]
JITTER_PER_DYNAMIC = 120       # extra synthetic samples for J and Z
JITTER_ALL = 0.15              # fraction of extra jittered samples, all letters
NOISE_STD = 0.012              # landmark jitter (wrist-relative units)
VAL_FRAC = 0.1
SEED = 42


# ----------------------------------------------------------------------------
# Step 1: locate & download the dataset (no local files required)
# ----------------------------------------------------------------------------
def download_alphabet():
    """Fetch the A-Z alphabet image parquet from Hugging Face."""
    from huggingface_hub import hf_hub_download

    ALPHABET_DIR.mkdir(parents=True, exist_ok=True)
    p = hf_hub_download(ALPHABET_REPO, "data/train-00000-of-00001.parquet",
                        repo_type="dataset", local_dir=ALPHABET_DIR)
    return Path(p)


# ----------------------------------------------------------------------------
# Step 2: MediaPipe Hands -> wrist-normalized (63,) vectors
# ----------------------------------------------------------------------------
def normalize_hand(lms) -> np.ndarray:
    """21 MediaPipe landmarks -> (63,) float32, wrist-relative and palm-scaled.

    The wrist (landmark 0) becomes the origin; the scale is the mean distance
    of the wrist knuckles (landmarks 1, 5, 9, 13, 17) from the wrist, so the
    vector is invariant to hand position and depth in frame.
    """
    pts = np.array([[l.x, l.y, l.z] for l in lms], dtype=np.float32)
    wrist = pts[0]
    rel = pts - wrist                                  # (21,3) wrist-relative
    knuckles = pts[[1, 5, 9, 13, 17]]
    scale = float(np.linalg.norm(knuckles - wrist, axis=1).mean())
    if scale < 1e-6:
        return None
    return (rel / scale).ravel().astype(np.float32)   # (63,)


def extract_images(parquet_path, hand_index=0):
    """Run every image through MediaPipe Hands (Tasks HandLandmarker); returns
    [(letter, (63,))]. The wrist-relative vector is handedness-agnostic, so
    the first detected hand is used regardless of left/right."""
    import mediapipe as mp
    import pandas as pd
    from mediapipe.tasks.python import BaseOptions
    from mediapipe.tasks.python import vision as mp_vision

    HAND_MODEL = "hand_landmarker.task"   # MediaPipe model storage download
    if not Path(HAND_MODEL).is_file():
        import urllib.request
        urllib.request.urlretrieve(
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
            "hand_landmarker/float16/1/hand_landmarker.task", HAND_MODEL)

    df = pd.read_parquet(parquet_path)
    landmarker = mp_vision.HandLandmarker.create_from_options(
        mp_vision.HandLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=HAND_MODEL),
            running_mode=mp_vision.RunningMode.IMAGE,
            num_hands=1,
            min_hand_detection_confidence=0.5,
        )
    )

    out, skipped = [], 0
    try:
        for i, row in enumerate(df.itertuples(index=False)):
            img = cv2.imdecode(np.frombuffer(row.image["bytes"], np.uint8),
                               cv2.IMREAD_COLOR)
            if img is None:
                skipped += 1
                continue
            res = landmarker.detect(mp.Image(
                image_format=mp.ImageFormat.SRGB,
                data=cv2.cvtColor(img, cv2.COLOR_BGR2RGB)))
            if not res.hand_landmarks:
                skipped += 1
                continue
            vec = normalize_hand(res.hand_landmarks[0])
            if vec is None:
                skipped += 1
                continue
            out.append((LETTERS[int(row.label)], vec))
            if (i + 1) % 1000 == 0:
                print(f"  {i + 1}/{len(df)} images, {skipped} skipped", flush=True)
    finally:
        landmarker.close()
    print(f"extracted {len(out)} hand vectors ({skipped} images skipped)")
    return out


def jitter(vec, rng):
    """Wrist-normalized landmark jitter augmentation."""
    v = vec + np.random.default_rng(rng.randint(0, 2**31 - 1)).normal(
        0, NOISE_STD, vec.shape).astype(np.float32)
    # small global in-frame rotation of the hand around the wrist (z-axis)
    ang = rng.uniform(-0.25, 0.25)
    c, s = np.cos(ang), np.sin(ang)
    rot = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], np.float32)
    pts = v.reshape(21, 3) @ rot.T
    scale = np.array([rng.uniform(0.94, 1.06)], np.float32)
    return (pts * scale).ravel()


def build_dataset(samples):
    """Base samples + jitter augmentations; letters get a small base amount of
    jittered copies, and the dynamic letters J and Z get extra samples so
    their handshape classes have enough training weight."""
    import random
    rng = random.Random(SEED)
    data = [(l, v) for l, v in samples]
    for letter, vec in samples:
        n = 15 if letter in ("J", "Z") else 4
        for _ in range(n):
            data.append((letter, jitter(vec, rng)))
    return data


def main():
    parquet = download_alphabet()
    print(f"dataset at {parquet}", flush=True)

    # raw extraction is the slow part (10.9k images through MediaPipe) - keep
    # a raw .npz cache so re-runs (e.g. after a jitter bug) reload instantly
    raw_cache = ALPHABET_DIR / "raw_landmarks.npz"
    if raw_cache.is_file():
        data = np.load(raw_cache, allow_pickle=True)
        samples = [(str(l), v) for l, v in zip(data["letters"], data["vecs"])]
        print(f"loaded {len(samples)} raw vectors from {raw_cache}", flush=True)
    else:
        samples = extract_images(parquet)
        raw_cache.parent.mkdir(parents=True, exist_ok=True)
        np.savez_compressed(
            raw_cache,
            letters=np.array([l for l, _ in samples]),
            vecs=np.stack([v for _, v in samples]),
        )
    if not samples:
        raise SystemExit("no hand landmarks extracted - extraction failed")

    data = build_dataset(samples)
    counts = {}
    for l, _ in data:
        counts[l] = counts.get(l, 0) + 1
    print("per-letter counts:", {l: counts.get(l, 0) for l in LETTERS})

    # stratified val split
    import random
    rng = random.Random(SEED)
    by_letter = {}
    for l, v in data:
        by_letter.setdefault(l, []).append((l, v))
    train, val = [], []
    for l in LETTERS:
        items = by_letter.get(l, [])
        rng.shuffle(items)
        n_val = max(int(len(items) * VAL_FRAC), 1)
        val += items[:n_val]
        train += items[n_val:]

    import torch
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    torch.save({
        "train": [(l, torch.from_numpy(v)) for l, v in train],
        "val": [(l, torch.from_numpy(v)) for l, v in val],
        "letters": LETTERS,
    }, CACHE_PATH)
    print(f"cached to {CACHE_PATH}: train={len(train)} val={len(val)}", flush=True)


if __name__ == "__main__":
    main()
