"""
Auto-download + keypoint extraction for the ASL (WLASL) word model.

Downloads WLASL video samples for 20 high-utility everyday/service glosses
from Hugging Face mirrors (aipieces/WLASL100 shards + Voxel51/WLASL raw
videos), runs every clip through the SAME MediaPipe Holistic 258-keypoint
extractor used by the live pipeline (pose 33x4 + left hand 21x3 + right hand
21x3), resamples each clip to (30, 258) float32, enforces signer-disjoint
train/val/test splits and caches tensors to data/asl_cache.pt.

Run:  venv/Scripts/python prepare_asl.py

Phase 1, steps 1-2 of the ASL upgrade. The trained model lands in
out/asl_best.pt + out/asl_labels.json (see train_asl.py).
"""
import json
import shutil
import zipfile
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np

# The exact extractor + orientation the live server pipeline uses.
from demo import TASK_MODEL, extract as holistic_extract
from train import resample

TARGET_GLOSSES = [
    "help", "hospital", "pain", "sick", "doctor", "medicine", "thank you",
    "sorry", "please", "yes", "no", "water", "eat", "where", "what", "when",
    "who", "how", "name", "want",
]
WLASL_DIR = Path("data/wlasl")
CACHE_PATH = Path("data/asl_cache.pt")
FIXED_LEN = 30          # (30, 258) resampled sequences
MIN_FRAMES = 8          # skip clips MediaPipe can't track for this long
SHARD_REPO = "aipieces/WLASL100"
RAW_REPO = "Voxel51/WLASL"


# ----------------------------------------------------------------------------
# Step 1: locate & download the videos (no local files required)
# ----------------------------------------------------------------------------
def download_wlasl():
    """Fetch WLASL videos for TARGET_GLOSSES from Hugging Face. Returns
    {video_id: (gloss, path)} for every clip on disk after the download."""
    from huggingface_hub import HfApi, hf_hub_download

    WLASL_DIR.mkdir(parents=True, exist_ok=True)
    targets = set(TARGET_GLOSSES)

    # --- source A: WLASL100 video shards (top-100 glosses, folder per gloss)
    for i in range(1, 6):
        fn = f"WLASL100/shard_{i:03d}_005.zip"
        p = hf_hub_download(SHARD_REPO, fn, repo_type="dataset",
                            local_dir=WLASL_DIR)
        with zipfile.ZipFile(p) as z:
            z.extractall(WLASL_DIR)

    # folder -> gloss mapping (the shards use "thankyou" for "thank you")
    shard_label = {}
    for ln in (WLASL_DIR / "folder2label_str.txt").read_text(
            encoding="utf-8").splitlines():
        parts = ln.split()
        if len(parts) == 2:
            shard_label[parts[0]] = parts[1].lower()

    videos = {}                      # {video_id: (gloss, mp4 path)}
    for folder, gloss in shard_label.items():
        g = "thank you" if gloss == "thankyou" else gloss
        if g not in targets:
            continue
        for v in (WLASL_DIR / folder).glob("*.mp4"):
            videos[v.stem] = (g, v)

    # --- metadata: signer ids + official splits for signer-disjoint splits
    meta_path = hf_hub_download(SHARD_REPO, "WLASL_v0.3.json",
                                repo_type="dataset", local_dir=WLASL_DIR)
    entries = json.loads(Path(meta_path).read_text(encoding="utf-8"))
    inst_meta = {}                   # {video_id: instance metadata}
    for e in entries:
        if e["gloss"].lower() not in targets:
            continue
        for inst in e["instances"]:
            inst["_gloss"] = e["gloss"].lower()
            inst_meta[inst["video_id"]] = inst

    # --- source B: raw Voxel51 videos for glosses the shards don't cover
    api = HfApi()
    repo_files = {f.split("/")[-1][:-4]: f for f in
                  api.list_repo_files(RAW_REPO, repo_type="dataset")
                  if f.endswith(".mp4")}
    extra_dir = WLASL_DIR / "extra"
    for vid, inst in inst_meta.items():
        if vid in videos:
            continue
        if vid not in repo_files:
            continue
        gloss = inst["_gloss"]      # stashed below while scanning entries
        dest = extra_dir / gloss.replace(" ", "_")
        dest.mkdir(parents=True, exist_ok=True)
        target_file = dest / f"{vid}.mp4"
        if not target_file.is_file():
            p = hf_hub_download(RAW_REPO, repo_files[vid], repo_type="dataset",
                                local_dir=WLASL_DIR / "_hf_cache")
            shutil.copy2(p, target_file)
        videos[vid] = (gloss, target_file)

    # keep only clips whose signer metadata exists (needed for disjointness)
    keep = {vid: (g, p) for vid, (g, p) in videos.items() if vid in inst_meta}
    dropped = len(videos) - len(keep)
    if dropped:
        print(f"note: {dropped} videos without signer metadata dropped")
    return keep, inst_meta


# ----------------------------------------------------------------------------
# Step 2: exact 258-keypoint extraction
# ----------------------------------------------------------------------------
def extract_videos(videos):
    """Run every clip through the live pipeline's Holistic extractor.
    Returns [(gloss, video_id, (30,258) float32)].

    A FRESH landmarker is created per video: the Holistic graph's
    SegmentationSmoothingCalculator requires a constant frame size per graph
    instance, and WLASL clips come in different resolutions (240 vs 256 rows
    crashed a shared instance). A per-video landmarker sidesteps that and
    keeps each clip's internal state independent."""
    from mediapipe.tasks.python import BaseOptions
    from mediapipe.tasks.python import vision as mp_vision

    out = []
    for i, (vid, (gloss, path)) in enumerate(sorted(videos.items())):
        cap = cv2.VideoCapture(str(path))
        if not cap.isOpened():
            print(f"  skip {gloss}/{vid}: cannot open")
            continue
        try:
            landmarker = mp_vision.HolisticLandmarker.create_from_options(
                mp_vision.HolisticLandmarkerOptions(
                    base_options=BaseOptions(model_asset_path=TASK_MODEL),
                    running_mode=mp_vision.RunningMode.VIDEO,
                )
            )
        except Exception as e:
            cap.release()
            print(f"  skip {gloss}/{vid}: landmarker init ({e})")
            continue
        frames = []
        ts = 0
        try:
            while True:
                ok, frame = cap.read()
                if not ok or frame is None:
                    break
                ts += 33
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                res = landmarker.detect_for_video(
                    mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), ts)
                feat = holistic_extract(res)              # (258,)
                frames.append(feat if feat[132:].any() else None)
        except Exception as e:
            print(f"  warn {gloss}/{vid}: mid-clip failure "
                  f"({type(e).__name__}) - keeping frames so far")
        finally:
            try:
                landmarker.close()
            except Exception:
                pass        # graph teardown can fail after a mid-clip error
            cap.release()
        usable = [f for f in frames if f is not None]
        if len(usable) < MIN_FRAMES:
            print(f"  skip {gloss}/{vid}: only {len(usable)} tracked frames")
            continue
        clip = np.stack(usable).astype(np.float32)        # (T,258)
        clip = resample(clip, FIXED_LEN)                  # (30,258)
        out.append((gloss, vid, clip))
        if (i + 1) % 50 == 0:
            print(f"  extracted {i + 1}/{len(videos)}", flush=True)
    return out


# ----------------------------------------------------------------------------
# Step 3: signer-disjoint splits + cache
# ----------------------------------------------------------------------------
def build_splits(samples, inst_meta):
    """Group videos by signer so train/val/test NEVER share a signer.
    Returns dict(split -> list of (gloss, clip)) plus the class list."""
    import random
    rng = random.Random(42)

    # signer -> [(gloss, vid, clip)]
    by_signer = {}
    for gloss, vid, clip in samples:
        signer = inst_meta[vid]["signer_id"]
        by_signer.setdefault(signer, []).append((gloss, vid, clip))

    signers = sorted(by_signer)
    rng.shuffle(signers)
    n = len(signers)
    n_test = max(int(n * 0.15), 1)
    n_val = max(int(n * 0.15), 1)
    test_signers = set(signers[:n_test])
    val_signers = set(signers[n_test:n_test + n_val])

    splits = {"train": [], "val": [], "test": []}
    for signer, items in by_signer.items():
        split = "test" if signer in test_signers else \
                "val" if signer in val_signers else "train"
        splits[split].extend((g, c) for g, _, c in items)

    # hard guarantee: zero signer overlap across splits
    assert not (test_signers & val_signers), "split leak: val/test"

    classes = sorted({g for g, _, _ in samples})
    return splits, classes, (test_signers, val_signers)


def main():
    videos, inst_meta = download_wlasl()
    print(f"downloaded {len(videos)} videos across "
          f"{len({g for g, _ in videos.values()})} glosses", flush=True)

    samples = extract_videos(videos)
    print(f"extracted {len(samples)} usable clips", flush=True)
    if not samples:
        raise SystemExit("no usable clips - extraction failed")

    splits, classes, (test_signers, val_signers) = build_splits(samples, inst_meta)
    for name, items in splits.items():
        print(f"  {name}: {len(items)} clips, "
              f"{len({g for g, _ in items})} glosses")

    cache = {
        "splits": {name: [(g, c) for g, c in items]
                   for name, items in splits.items()},
        "classes": classes,
        "fixed_len": FIXED_LEN,
        "gloss_counts": {g: sum(1 for s in samples if s[0] == g)
                         for g in classes},
    }
    torch_save(cache)
    print(f"cached to {CACHE_PATH}", flush=True)


def torch_save(cache):
    import torch
    payload = {
        "splits": {name: [(g, torch.from_numpy(c)) for g, c in items]
                   for name, items in cache["splits"].items()},
        "classes": cache["classes"],
        "fixed_len": cache["fixed_len"],
        "gloss_counts": cache["gloss_counts"],
    }
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    torch.save(payload, CACHE_PATH)


if __name__ == "__main__":
    main()
