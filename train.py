"""
BIM-SIGN isolated sign classifier (keypoints_258) - training sketch.

Pipeline:  raw (T,258) -> normalize -> crop/resample to FIXED_LEN -> SignNet -> 117 glosses

Before running:
  1. Unzip keypoints_258.zip and metadata.zip, then LOOK at the files and adapt the
     "DATA LAYOUT" section below (column names, file extension, how split is stored).
  2. pip install torch numpy pandas scikit-learn   (Colab already has them)

Run:  python train_bim.py
"""
import json
import random
import time
from pathlib import Path

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader, Dataset

# ----------------------------------------------------------------------------
# DATA LAYOUT  -- ADAPT THESE after inspecting the unzipped dataset
# ----------------------------------------------------------------------------
# Manifest columns (confirmed): canonical_id, gloss, gloss_id, original_filename,
# has_landmarks_full, has_normalized, has_keypoints_258.
# Each sample file is <canonical_id>.npy, shape (T, 258), float64.
KEYPOINT_DIR = Path("Data/keypoints_258")      # CHANGE: folder you unzipped keypoints_258.zip into
                                               # (subfolders are fine, files are found recursively)
MANIFEST_CSV = Path("Data/metadata/manifest.csv")       # CHANGE: where you saved the manifest
ID_COL = "canonical_id"
LABEL_COL = "gloss"
SPLIT_COL = "split"    # the manifest has no split column; if a split file turns up in
                       # metadata.zip, merge it in. Otherwise a stratified 80/10/10
                       # split (seed 42) is made instead.
SPLIT_FILE = Path("Data/metadata/splits/split_assignment.csv")  # optional real split

# ----------------------------------------------------------------------------
# CONFIG
# ----------------------------------------------------------------------------
FIXED_LEN = 64         # every clip is resampled to this many frames (median clip = 66)
EPOCHS = 60
LR = 2e-3
WEIGHT_DECAY = 1e-2
PATIENCE = 6           # early stopping on val accuracy (0 = disabled)
SEED = 42
OUT_DIR = Path("out")
CACHE_DIR = OUT_DIR / "cache"   # preprocessed per-split tensors (fast reload)

device = "cuda" if torch.cuda.is_available() else "cpu"
BATCH_SIZE = 256 if device == "cuda" else 128


def _require_gpu():
    """Hard requirement: training must run on the GPU, never silently on CPU."""
    assert torch.cuda.is_available(), (
        "CUDA GPU not detected—aborting instead of running on CPU. "
        "Install a CUDA torch build (e.g. --index-url https://download.pytorch.org/whl/cu130)."
    )
    print(f"GPU: {torch.cuda.get_device_name(0)} (capability sm_"
          f"{torch.cuda.get_device_capability(0)[0]}{torch.cuda.get_device_capability(0)[1]})",
          flush=True)


def seed_all(s):
    random.seed(s)
    np.random.seed(s)
    torch.manual_seed(s)


# ----------------------------------------------------------------------------
# PREPROCESSING  (reuse this EXACT code at live inference time)
# ----------------------------------------------------------------------------
# Layout of the 258 features (checked on a sample clip): pose 33x(x,y,z,vis)=132,
# then left hand 21x3=63, then right hand 21x3=63. Missing hands are all zeros.
FEAT_DIM = 351  # 99 pose + 126 hands (body-normalized) + 126 hands (wrist-relative)


def normalize(raw: np.ndarray) -> np.ndarray:
    """raw (T,258) -> (T,351). Centers on mid-shoulder, scales by shoulder width.
    Missing hands (all zeros in MediaPipe) stay exactly zero."""
    raw = raw.astype(np.float32)
    T = raw.shape[0]
    pose = raw[:, :132].reshape(T, 33, 4)
    lh = raw[:, 132:195].reshape(T, 21, 3)
    rh = raw[:, 195:258].reshape(T, 21, 3)

    ls, rs = pose[:, 11, :3], pose[:, 12, :3]
    center = (ls + rs) / 2                                   # (T,3)
    width = np.linalg.norm((ls - rs)[:, :2], axis=-1)        # (T,)
    scale = max(float(np.median(width[width > 1e-4])) if (width > 1e-4).any() else 0.2, 1e-3)

    pose_xyz = (pose[:, :, :3] - center[:, None]) / scale
    feats = [pose_xyz.reshape(T, -1)]
    rel = []
    for h in (lh, rh):
        present = (np.abs(h).sum(axis=(1, 2)) > 0)[:, None, None].astype(np.float32)
        feats.append(((h - center[:, None]) / scale * present).reshape(T, -1))
        rel.append(((h - h[:, :1]) / scale * present).reshape(T, -1))
    return np.concatenate(feats + rel, axis=1).astype(np.float32)  # (T,351)


def resample(x: np.ndarray, length: int) -> np.ndarray:
    """Linear-interpolate (T,D) to (length,D)."""
    T = x.shape[0]
    if T == length:
        return x
    if T == 1:
        return np.repeat(x, length, axis=0)
    src = np.linspace(0, T - 1, length)
    lo = np.floor(src).astype(int)
    hi = np.minimum(lo + 1, T - 1)
    w = (src - lo)[:, None].astype(np.float32)
    return x[lo] * (1 - w) + x[hi] * w


def predict_ready(raw: np.ndarray) -> np.ndarray:
    """Eval/inference preprocessing: raw (T,258) -> (FIXED_LEN,351)."""
    return resample(normalize(raw), FIXED_LEN)


# ----------------------------------------------------------------------------
# DATASET
# ----------------------------------------------------------------------------
class SignDataset(Dataset):
    def __init__(self, files, labels, train: bool):
        self.train = train
        self.labels = labels
        # Normalize once up front (cheap) so epochs are fast.
        self.clips = []
        for f, lab in zip(files, labels):
            try:
                self.clips.append(normalize(np.load(f)))
            except Exception as e:
                raise RuntimeError(
                    f"Could not load {f} (shape/dtype error: {e}). Re-extract the "
                    f"keypoints for this clip or delete the file and rebuild the manifest."
                ) from e

    @classmethod
    def from_cache(cls, path: Path, train: bool):
        """Load a preprocessed split saved by save_cache() (~1s instead of
        thousands of .npy opens)."""
        obj = torch.load(path, map_location="cpu", weights_only=True)
        ds = cls.__new__(cls)
        ds.train = train
        ds.labels = obj["labels"]
        ds.classes = obj["classes"]
        ds.clips = [c.numpy() if isinstance(c, torch.Tensor) else c for c in obj["clips"]]
        return ds

    def save_cache(self, path: Path, classes):
        path.parent.mkdir(parents=True, exist_ok=True)
        torch.save({
            "clips": [torch.from_numpy(c) for c in self.clips],
            "labels": list(self.labels),
            "classes": list(classes),
        }, path)

    def __len__(self):
        return len(self.clips)

    def __getitem__(self, i):
        x = self.clips[i]
        if self.train:
            T = len(x)
            keep = min(max(int(T * random.uniform(0.85, 1.0)), 2), T)   # random contiguous crop
            start = random.randint(0, T - keep)
            x = x[start:start + keep]
            x = resample(x, FIXED_LEN)
            x = x * np.float32(random.uniform(0.92, 1.08))      # small scale jitter
            x = x + np.random.normal(0, 0.01, x.shape).astype(np.float32)
        else:
            x = resample(x, FIXED_LEN)
        return torch.from_numpy(x), self.labels[i]


def stratified_split(y, val_frac=0.1, test_frac=0.1):
    """80/10/10 split that keeps each gloss's proportions (numpy only, seed 42)."""
    rng = np.random.RandomState(SEED)
    tr, va, te = [], [], []
    for c in np.unique(y):
        ids = rng.permutation(np.where(y == c)[0])
        n_val = max(int(round(len(ids) * val_frac)), 1)
        n_te = max(int(round(len(ids) * test_frac)), 1)
        va += list(ids[:n_val])
        te += list(ids[n_val:n_val + n_te])
        tr += list(ids[n_val + n_te:])
    return {"train": np.array(tr), "val": np.array(va), "test": np.array(te)}


def _cache_key():
    """Identity of the current data layout: manifest path/mtime/size, so any
    change (or a different test fixture) maps to its own cache files."""
    if not MANIFEST_CSV.exists():
        return "none"
    st = MANIFEST_CSV.stat()
    return f"{abs(hash(str(MANIFEST_CSV.resolve())))}_{st.st_mtime_ns}_{st.st_size}"


def load_data(use_cache=True):
    """Returns (train_ds, val_ds, test_ds, classes).

    Splits are cached as compact float32 .pt files after the first build, so
    later runs load in ~1s instead of opening 15k individual .npy files.
    The cache is keyed by manifest identity: touch manifest.csv or delete
    out/cache to force a rebuild. Splits are guaranteed clip-disjoint.
    """
    cache_key = _cache_key()
    cache_paths = {name: CACHE_DIR / f"{name}_{cache_key}.pt"
                   for name in ("train", "val", "test")}
    if use_cache and all(p.exists() for p in cache_paths.values()):
        t0 = time.time()
        parts = {name: SignDataset.from_cache(cache_paths[name], name == "train")
                 for name in ("train", "val", "test")}
        classes = parts["train"].classes
        if all(parts[n].classes == classes for n in ("val", "test")):
            print(f"loaded split cache in {time.time() - t0:.1f}s "
                  f"(train={len(parts['train'])} val={len(parts['val'])} test={len(parts['test'])})",
                  flush=True)
            return parts["train"], parts["val"], parts["test"], classes

    df = pd.read_csv(MANIFEST_CSV)
    df = df[df["has_keypoints_258"] == 1]

    # Index every .npy under KEYPOINT_DIR by filename stem, so folder layout doesn't matter.
    found = {p.stem: p for p in KEYPOINT_DIR.rglob("*.npy")}
    if not found:
        raise SystemExit(f"No .npy files found under {KEYPOINT_DIR.resolve()} - check KEYPOINT_DIR")
    has_file = df[ID_COL].isin(found)
    if (~has_file).any():
        print(f"warning: {(~has_file).sum()} manifest rows have no .npy file, skipping them")
    df = df[has_file].reset_index(drop=True)

    classes = sorted(df[LABEL_COL].unique())
    cls2idx = {c: i for i, c in enumerate(classes)}
    files = [found[i] for i in df[ID_COL]]
    y = df[LABEL_COL].map(cls2idx).to_numpy()

    if SPLIT_COL in df.columns:
        split = df[SPLIT_COL].to_numpy()
        parts = {s: np.where(split == s)[0] for s in ("train", "val", "test")}
    elif SPLIT_FILE.exists():
        split_df = pd.read_csv(SPLIT_FILE)[[ID_COL, SPLIT_COL]]
        df = df.merge(split_df, on=ID_COL, how="left")
        if df[SPLIT_COL].isna().any():
            print(f"warning: {df[SPLIT_COL].isna().sum()} clips missing from "
                  f"{SPLIT_FILE} - falling back to a stratified split")
            parts = stratified_split(y)
        else:
            split = df[SPLIT_COL].to_numpy()
            parts = {s: np.where(split == s)[0] for s in ("train", "val", "test")}
    else:
        parts = stratified_split(y)

    def make(name, train):
        ids = parts[name]
        return SignDataset([files[i] for i in ids], [int(y[i]) for i in ids], train)

    # Hard guarantee: the three splits must be clip-disjoint (and signer-
    # disjoint whenever signer metadata exists, which this manifest lacks).
    id_arr = df[ID_COL].to_numpy()
    overlaps = {pair: set(id_arr[parts[a]]).intersection(id_arr[parts[b]])
                for a, b in (("train", "val"), ("train", "test"), ("val", "test"))
                for pair in [(a, b)]}
    leaked = {k: v for k, v in overlaps.items() if v}
    if leaked:
        detail = "; ".join(f"{a}∩{b}={len(v)} e.g. {sorted(v)[:3]}" for (a, b), v in leaked.items())
        raise SystemExit(f"split integrity violated - {detail}. Fix the split source before training.")

    datasets = (make("train", True), make("val", False), make("test", False))
    for ds in datasets:
        ds.classes = classes
    if use_cache:
        for name, ds in zip(("train", "val", "test"), datasets):
            ds.save_cache(cache_paths[name], classes)
    return datasets + (classes,)


# ----------------------------------------------------------------------------
# MODEL  (~1M params: per-frame MLP -> temporal conv -> BiGRU -> pooled classifier)
# ----------------------------------------------------------------------------
class SignNet(nn.Module):
    def __init__(self, in_dim=FEAT_DIM, n_classes=117, hid=192, drop=0.3):
        super().__init__()
        self.stem = nn.Sequential(
            nn.Linear(in_dim * 2, hid), nn.LayerNorm(hid), nn.GELU(), nn.Dropout(drop)
        )
        self.conv = nn.Sequential(
            nn.Conv1d(hid, hid, 5, padding=2), nn.BatchNorm1d(hid), nn.GELU(),
            nn.Conv1d(hid, hid, 5, padding=2), nn.BatchNorm1d(hid), nn.GELU(),
        )
        self.gru = nn.GRU(hid, hid, batch_first=True, bidirectional=True)
        self.head = nn.Sequential(nn.Dropout(drop), nn.Linear(hid * 4, n_classes))

    def forward(self, x):                       # x: (B, T, 351)
        vel = torch.zeros_like(x)
        vel[:, 1:] = x[:, 1:] - x[:, :-1]       # motion matters a lot for signs
        h = self.stem(torch.cat([x, vel], dim=-1))
        h = h + self.conv(h.transpose(1, 2)).transpose(1, 2)   # residual temporal conv
        h, _ = self.gru(h)
        return self.head(torch.cat([h.mean(1), h.max(1).values], dim=-1))


# ----------------------------------------------------------------------------
# TRAIN / EVAL
# ----------------------------------------------------------------------------
@torch.no_grad()
def evaluate(model, loader):
    model.eval()
    correct = total = 0
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        correct += (model(x).argmax(1) == y).sum().item()
        total += len(y)
    return correct / max(total, 1)


def main():
    _require_gpu()
    seed_all(SEED)
    OUT_DIR.mkdir(exist_ok=True)
    train_ds, val_ds, test_ds, classes = load_data()
    print(f"classes={len(classes)} train={len(train_ds)} val={len(val_ds)} test={len(test_ds)} "
          f"device={device} batch={BATCH_SIZE}", flush=True)

    # num_workers=0: on Windows, DataLoader workers spawn a fresh interpreter per
    # worker (data is already in RAM, so workers buy nothing and can deadlock).
    train_dl = DataLoader(train_ds, BATCH_SIZE, shuffle=True, num_workers=0, drop_last=True)
    val_dl = DataLoader(val_ds, BATCH_SIZE, num_workers=0)
    test_dl = DataLoader(test_ds, BATCH_SIZE, num_workers=0)

    model = SignNet(n_classes=len(classes)).to(device)
    print("params:", sum(p.numel() for p in model.parameters()), flush=True)
    opt = torch.optim.AdamW(model.parameters(), lr=LR, weight_decay=WEIGHT_DECAY)
    sched = torch.optim.lr_scheduler.OneCycleLR(
        opt, max_lr=LR, epochs=EPOCHS, steps_per_epoch=len(train_dl)
    )

    best, bad = 0.0, 0
    t_start = time.time()
    for epoch in range(1, EPOCHS + 1):
        model.train()
        run = 0.0
        for x, y in train_dl:
            x, y = x.to(device), y.to(device)
            loss = F.cross_entropy(model(x), y, label_smoothing=0.1)
            opt.zero_grad()
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            run += loss.item()
        val_acc = evaluate(model, val_dl)
        elapsed = time.time() - t_start
        print(f"epoch {epoch:02d} train_loss {run / len(train_dl):.3f} "
              f"val_acc {val_acc:.3f} elapsed_sec {elapsed:.0f}", flush=True)
        if val_acc > best:
            best, bad = val_acc, 0
            torch.save(model.state_dict(), OUT_DIR / "best.pt")
        elif PATIENCE and (bad := bad + 1) >= PATIENCE:
            print(f"early stop (no val improvement for {PATIENCE} epochs)", flush=True)
            break

    model.load_state_dict(torch.load(OUT_DIR / "best.pt", map_location=device, weights_only=True))
    print(f"best val {best:.3f} | test acc {evaluate(model, test_dl):.3f}", flush=True)

    # Everything the live demo needs to rebuild the same pipeline.
    (OUT_DIR / "labels.json").write_text(json.dumps({
        "classes": classes, "fixed_len": FIXED_LEN, "feat_dim": FEAT_DIM,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
