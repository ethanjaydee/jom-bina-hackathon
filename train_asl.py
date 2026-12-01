"""
ASL (WLASL) word classifier training - trains out/asl_best.pt.

Trains a GRU classifier (SignNet architecture from train.py, 30-frame input)
on the signer-disjoint splits in data/asl_cache.pt, on the GPU, with
num_workers=0, batch_size=128 and early stopping (patience 6). Saves weights
+ a calibrated conf_min threshold to out/asl_best.pt / out/asl_labels.json.

Run:  venv/Scripts/python train_asl.py        (after prepare_asl.py)

Never touches out/best.pt / out/labels.json (the validated BIM checkpoint).
"""
import json
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader, Dataset

from train import SignNet, normalize, resample, seed_all

CACHE_PATH = Path("data/asl_cache.pt")
OUT_DIR = Path("out")
OUT_MODEL = OUT_DIR / "asl_best.pt"
OUT_LABELS = OUT_DIR / "asl_labels.json"

FIXED_LEN = 30          # matches prepare_asl.py's (30, 258) cache
EPOCHS = 120
PATIENCE = 6            # on val accuracy (only after warm-up epochs)
WARMUP_EPOCHS = 25      # signer-disjoint val is small/noisy early: don't early
                        # stop (or checkpoint) before the model has seen the
                        # data a few times - 6-epoch patience alone stopped a
                        # run that would have reached ~0.81 val at epoch 35.
LR = 2e-3
WEIGHT_DECAY = 1e-2
SEED = 42
BATCH_SIZE = 128
device = "cuda" if torch.cuda.is_available() else "cpu"


class ASLDataset(Dataset):
    """(30,258) raw keypoints -> normalized (30,351) SignNet input."""

    def __init__(self, items, train: bool):
        self.train = train
        self.labels = []
        self.clips = []
        for lab, clip in items:
            raw = clip.numpy() if isinstance(clip, torch.Tensor) else clip
            self.clips.append(normalize(raw))      # (T,351) float32
            self.labels.append(lab)

    def __len__(self):
        return len(self.clips)

    def __getitem__(self, i):
        x = self.clips[i]
        if self.train:
            T = len(x)
            keep = min(max(int(T * 0.9), 2), T)
            start = np.random.randint(0, T - keep + 1) if T > keep else 0
            x = x[start:start + keep]
            x = resample(x, FIXED_LEN)
            x = x * np.float32(np.random.uniform(0.95, 1.05))
            x = x + np.random.normal(0, 0.01, x.shape).astype(np.float32)
        else:
            x = resample(x, FIXED_LEN)
        return torch.from_numpy(x), self.labels[i]


@torch.no_grad()
def evaluate(model, loader):
    model.eval()
    correct = total = 0
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        correct += (model(x).argmax(1) == y).sum().item()
        total += len(y)
    return correct / max(total, 1)


@torch.no_grad()
def calibrate_conf_min(model, loader, classes, quantile=0.1):
    """conf_min = the confidence quantile of correctly-classified val clips,
    so junk/random movement stays below the threshold in live inference."""
    model.eval()
    confs = []
    for x, y in loader:
        x, y = x.to(device), y.to(device)
        probs = torch.softmax(model(x), 1)
        conf, pred = probs.max(1)
        for c, p, t in zip(conf.tolist(), pred.tolist(), y.tolist()):
            if p == t:
                confs.append(c)
    if not confs:
        return 0.0
    return float(np.quantile(confs, quantile))


def main():
    assert torch.cuda.is_available(), "training must run on the GPU"
    print(f"GPU: {torch.cuda.get_device_name(0)}", flush=True)
    seed_all(SEED)
    OUT_DIR.mkdir(exist_ok=True)

    cache = torch.load(CACHE_PATH, map_location="cpu", weights_only=False)
    splits, classes = cache["splits"], cache["classes"]
    cls2idx = {c: i for i, c in enumerate(classes)}
    print(f"classes={len(classes)} train={len(splits['train'])} "
          f"val={len(splits['val'])} test={len(splits['test'])}", flush=True)

    def ds(name, train):
        items = [(cls2idx[g], c) for g, c in splits[name]]
        return ASLDataset(items, train)

    train_ds, val_ds, test_ds = ds("train", True), ds("val", False), ds("test", False)
    # num_workers=0: matches the BIM trainer - Windows DataLoader workers
    # spawn fresh interpreters per worker and can deadlock.
    train_dl = DataLoader(train_ds, BATCH_SIZE, shuffle=True, num_workers=0, drop_last=True)
    val_dl = DataLoader(val_ds, BATCH_SIZE, num_workers=0)
    test_dl = DataLoader(test_ds, BATCH_SIZE, num_workers=0)

    model = SignNet(n_classes=len(classes)).to(device)
    print("params:", sum(p.numel() for p in model.parameters()), flush=True)
    opt = torch.optim.AdamW(model.parameters(), lr=LR, weight_decay=WEIGHT_DECAY)
    sched = torch.optim.lr_scheduler.OneCycleLR(
        opt, max_lr=LR, epochs=EPOCHS, steps_per_epoch=max(len(train_dl), 1))

    best, bad = 0.0, 0
    torch.save(model.state_dict(), OUT_MODEL)   # baseline before warm-up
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
        print(f"epoch {epoch:02d} train_loss {run / max(len(train_dl), 1):.3f} "
              f"val_acc {val_acc:.3f}", flush=True)
        if epoch >= WARMUP_EPOCHS:
            if val_acc > best:
                best, bad = val_acc, 0
                torch.save(model.state_dict(), OUT_MODEL)
            elif PATIENCE and (bad := bad + 1) >= PATIENCE:
                print(f"early stop (no val improvement for {PATIENCE} epochs)",
                      flush=True)
                break
        elif val_acc > best:
            best = val_acc   # track but never checkpoint during warm-up

    model.load_state_dict(torch.load(OUT_MODEL, map_location=device, weights_only=True))
    test_acc = evaluate(model, test_dl)
    conf_min = calibrate_conf_min(model, val_dl, classes)
    print(f"best val {best:.3f} | test acc {test_acc:.3f} | conf_min {conf_min:.3f}",
          flush=True)

    OUT_LABELS.write_text(json.dumps({
        "classes": classes,
        "fixed_len": FIXED_LEN,
        "feat_dim": 351,
        "conf_min": round(conf_min, 4),
        "test_acc": round(test_acc, 4),
        "language": "asl",
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"saved {OUT_MODEL} + {OUT_LABELS}", flush=True)


if __name__ == "__main__":
    main()
