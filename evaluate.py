"""
Standalone evaluation of out/best.pt on the official held-out test split.

Run AFTER train.py has produced a fresh out/best.pt with the official split:
    venv/Scripts/python evaluate.py

Prints:
  - Overall test Top-1 accuracy, Top-3 accuracy, Macro F1.
  - The 10 worst classes (precision, recall, support).
  - The 10 most confused (true -> predicted) pairs.
  - Mean/median softmax confidence for correct vs. incorrect predictions,
    plus the confidence distribution the demo's CONF_MIN threshold sees.
"""
import json
from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd
import torch

import train
from train import SignNet, load_data

MODEL_PATH = "out/best.pt"
LABELS_PATH = "out/labels.json"
N_WORST = 10
N_CONFUSED = 10
TOPK = 3


@torch.no_grad()
def collect_predictions(model, loader, device):
    """Returns (y_true, logits) over the loader."""
    model.eval()
    ys, logits = [], []
    for x, y in loader:
        x = x.to(device)
        logits.append(model(x).cpu())
        ys.append(y)
    return torch.cat(ys), torch.cat(logits)


def main():
    assert torch.cuda.is_available(), (
        "CUDA GPU not detected—aborting instead of running on CPU. "
        "Install a CUDA torch build (e.g. --index-url https://download.pytorch.org/whl/cu130)."
    )
    print(f"GPU: {torch.cuda.get_device_name(0)}", flush=True)
    device = train.device
    meta = json.load(open(LABELS_PATH, encoding="utf-8"))
    classes = meta["classes"]

    model = SignNet(n_classes=len(classes)).to(device)
    model.load_state_dict(torch.load(MODEL_PATH, map_location=device, weights_only=True))
    model.eval()

    _, _, test_ds, _ = load_data()
    test_dl = torch.utils.data.DataLoader(test_ds, train.BATCH_SIZE, num_workers=0)
    y, logits = collect_predictions(model, test_dl, device)

    probs = torch.softmax(logits, dim=1)
    conf, pred = probs.max(dim=1)
    top3 = probs.topk(TOPK, dim=1).indices
    hit3 = (top3 == y[:, None]).any(dim=1)

    y_np = y.numpy()
    pred_np = pred.numpy()
    conf_np = conf.numpy()
    n = len(y_np)
    K = len(classes)

    # ---- overall metrics -------------------------------------------------
    top1 = float((pred_np == y_np).mean())
    top3 = float(hit3.numpy().mean())
    cm = np.zeros((K, K), dtype=np.int64)
    for t, p in zip(y_np, pred_np):
        cm[t, p] += 1
    tp = np.diag(cm).astype(np.float64)
    pred_cnt = cm.sum(axis=0).astype(np.float64)
    true_cnt = cm.sum(axis=1).astype(np.float64)
    prec = np.divide(tp, pred_cnt, out=np.zeros(K), where=pred_cnt > 0)
    rec = np.divide(tp, true_cnt, out=np.zeros(K), where=true_cnt > 0)
    present = true_cnt > 0
    macro_f1 = float(np.mean(np.where(present, 2 * prec * rec / np.maximum(prec + rec, 1e-12), 0.0)))

    print(f"test samples: {n}, classes present: {int(present.sum())}/{K}")
    print(f"Top-1 accuracy : {top1:.4f}")
    print(f"Top-3 accuracy : {top3:.4f}")
    print(f"Macro F1       : {macro_f1:.4f}")

    # ---- worst classes ----------------------------------------------------
    f1_per = np.where(present, 2 * prec * rec / np.maximum(prec + rec, 1e-12), 0.0)
    order = np.argsort(f1_per)
    print(f"\n{N_WORST} lowest-performing classes (F1, precision, recall, support):")
    for i in order[:N_WORST]:
        print(f"  {classes[i]:<20} F1={f1_per[i]:.2f}  P={prec[i]:.2f}  R={rec[i]:.2f}  n={int(true_cnt[i])}")

    # ---- confusions -------------------------------------------------------
    np.fill_diagonal(cm, 0)
    pairs = [(int(t), int(p), cm[t, p]) for t in range(K) for p in range(K) if cm[t, p] > 0]
    pairs.sort(key=lambda tp_: -tp_[2])
    print(f"\nTop {N_CONFUSED} confused (true -> predicted) pairs:")
    for t, p, c in pairs[:N_CONFUSED]:
        print(f"  {classes[t]:<20} -> {classes[p]:<20} x{c}")

    # ---- confidence calibration --------------------------------------------
    correct = pred_np == y_np
    c_conf, i_conf = conf_np[correct], conf_np[~correct]
    print("\nSoftmax confidence, correct vs. incorrect predictions:")
    print(f"  correct   : mean={c_conf.mean():.3f}  median={np.median(c_conf):.3f}  n={correct.sum()}")
    print(f"  incorrect : mean={i_conf.mean():.3f}  median={np.median(i_conf):.3f}  n={(~correct).sum()}")

    # How useful is a confidence threshold (demo CONF_MIN) for filtering errors?
    print("\nThreshold sweep (what CONF_MIN in demo.py would filter out):")
    print(f"  {'thr':>5} {'kept':>6} {'acc@kept':>9} {'errors dropped':>15} {'words dropped':>14}")
    for thr in (0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6):
        keep = conf_np >= thr
        if keep.any():
            acc = (pred_np[keep] == y_np[keep]).mean()
            errs_dropped = int((~keep & ~correct).sum())
            words_dropped = int((~keep & correct).sum())
            print(f"  {thr:>5} {int(keep.sum()):>6} {acc:>9.3f} {errs_dropped:>15} {words_dropped:>14}")

    Path("out").mkdir(exist_ok=True)
    np.save("out/test_conf.npy", conf_np)
    np.save("out/test_correct.npy", correct)
    print("\n(saved per-sample confidence/correctness to out/test_conf.npy for further calibration)")


if __name__ == "__main__":
    main()
