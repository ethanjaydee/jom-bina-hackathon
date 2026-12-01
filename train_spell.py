"""
A-Z fingerspelling ("Spell") classifier training - trains out/spell_best.pt.

Trains a fast PyTorch MLP on the (63,) wrist-normalized hand-landmark vectors
in data/spell_cache.pt and saves weights + labels to out/spell_best.pt /
out/spell_labels.json. Prints validation/test accuracy.

Run:  venv/Scripts/python train_spell.py        (after prepare_spell.py)

Never touches out/best.pt / out/labels.json (the validated BIM checkpoint).
"""
import json
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader, TensorDataset

CACHE_PATH = Path("data/spell_cache.pt")
OUT_DIR = Path("out")
OUT_MODEL = OUT_DIR / "spell_best.pt"
OUT_LABELS = OUT_DIR / "spell_labels.json"

EPOCHS = 80
PATIENCE = 10
LR = 1e-3
SEED = 42
BATCH_SIZE = 256
device = "cuda" if torch.cuda.is_available() else "cpu"


class SpellMLP(nn.Module):
    """3-layer MLP over the (63,) wrist-relative landmark vector."""

    def __init__(self, in_dim=63, n_classes=26, hid=256, drop=0.25):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(in_dim, hid), nn.LayerNorm(hid), nn.GELU(), nn.Dropout(drop),
            nn.Linear(hid, hid), nn.LayerNorm(hid), nn.GELU(), nn.Dropout(drop),
            nn.Linear(hid, n_classes),
        )

    def forward(self, x):
        return self.net(x)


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
    torch.manual_seed(SEED)
    np.random.seed(SEED)
    OUT_DIR.mkdir(exist_ok=True)

    cache = torch.load(CACHE_PATH, map_location="cpu", weights_only=False)
    letters = cache["letters"]
    cls2idx = {l: i for i, l in enumerate(letters)}

    def to_xy(items):
        X = np.stack([v.numpy() if isinstance(v, torch.Tensor) else v
                      for _, v in items]).astype(np.float32)
        y = np.array([cls2idx[l] for l, _ in items], dtype=np.int64)
        return (torch.from_numpy(X), torch.from_numpy(y))

    Xtr, ytr = to_xy(cache["train"])
    Xva, yva = to_xy(cache["val"])
    # test = held-out slice of val (the cache ships train/val)
    n_te = max(len(yva) // 2, 1)
    Xte, yte = Xva[:n_te], yva[:n_te]
    Xva, yva = Xva[n_te:], yva[n_te:]
    print(f"letters={len(letters)} train={len(ytr)} val={len(yva)} test={len(yte)} "
          f"device={device}", flush=True)

    train_dl = DataLoader(TensorDataset(Xtr, ytr), BATCH_SIZE, shuffle=True,
                          num_workers=0)
    val_dl = DataLoader(TensorDataset(Xva, yva), BATCH_SIZE, num_workers=0)
    test_dl = DataLoader(TensorDataset(Xte, yte), BATCH_SIZE, num_workers=0)

    model = SpellMLP(n_classes=len(letters)).to(device)
    opt = torch.optim.AdamW(model.parameters(), lr=LR, weight_decay=1e-2)
    sched = torch.optim.lr_scheduler.OneCycleLR(
        opt, max_lr=LR, epochs=EPOCHS, steps_per_epoch=max(len(train_dl), 1))

    best, bad = 0.0, 0
    for epoch in range(1, EPOCHS + 1):
        model.train()
        for x, y in train_dl:
            x, y = x.to(device), y.to(device)
            loss = F.cross_entropy(model(x), y, label_smoothing=0.05)
            opt.zero_grad()
            loss.backward()
            opt.step()
            sched.step()
        val_acc = evaluate(model, val_dl)
        if val_acc > best:
            best, bad = val_acc, 0
            torch.save(model.state_dict(), OUT_MODEL)
        elif (bad := bad + 1) >= PATIENCE:
            print(f"early stop (epoch {epoch}, no val improvement for {PATIENCE})",
                  flush=True)
            break
        if epoch % 10 == 0:
            print(f"epoch {epoch:03d} val_acc {val_acc:.3f}", flush=True)

    model.load_state_dict(torch.load(OUT_MODEL, map_location=device, weights_only=True))
    test_acc = evaluate(model, test_dl)
    print(f"best val {best:.3f} | test acc {test_acc:.3f}", flush=True)

    OUT_LABELS.write_text(json.dumps({
        "letters": letters,
        "feat_dim": 63,
        "conf_min": 0.6,
        "test_acc": round(test_acc, 4),
        "mode": "spell",
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"saved {OUT_MODEL} + {OUT_LABELS}", flush=True)


if __name__ == "__main__":
    main()
