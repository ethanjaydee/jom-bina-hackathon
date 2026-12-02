"""Export SignNet (BIM, ASL) + SpellMLP to ONNX for on-device inference.

Eval mode, opset 17 (onnxruntime-web compatible: GELU->Erf needs >= 12,
LayerNorm/BatchNorm/GRU are older). Outputs raw LOGITS; the JS pipeline
applies softmax (matching classify()/classify_asl()/classify_spell(), which
softmax in torch).

Run:  venv/Scripts/python export_onnx.py
Writes: frontend/public/models/{bim,asl,spell}.onnx + *_labels.json.
NEVER touches out/*.pt or out/*.json (read-only inputs).

Two Windows/Python-3.15 quirks this script works around:
  * the repo root must NOT be on sys.path during export - the local
    profiling.py shadows stdlib cProfile (which torch dynamo imports);
  * torch.onnx.export must use dynamo=False: torch.compile is not
    supported on Python 3.15, and the new exporter path requires it.
"""
import importlib.util
import json
import sys
from pathlib import Path

import torch

ROOT = Path(__file__).resolve().parent
OUT_DIR = ROOT / "frontend" / "public" / "models"
OPSET = 17


def _load_module(name, path):
    """Load train.py / train_spell.py by file path, WITHOUT adding the repo
    root to sys.path (keeps stdlib cProfile un-shadowed for the exporter)."""
    spec = importlib.util.spec_from_file_location(name, str(path))
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


def export_signnet(SignNet, checkpoint, labels_path, out_name, fixed_len):
    classes = json.loads(Path(labels_path).read_text(encoding="utf-8"))["classes"]
    model = SignNet(n_classes=len(classes))
    model.load_state_dict(torch.load(checkpoint, map_location="cpu",
                                     weights_only=True))
    model.eval()
    out_path = OUT_DIR / out_name
    torch.onnx.export(
        model, torch.zeros(1, fixed_len, 351, dtype=torch.float32), str(out_path),
        input_names=["keypoints"],          # (1, fixed_len, 351)
        output_names=["logits"],            # (1, n_classes)
        dynamic_axes={},
        opset_version=OPSET,
        do_constant_folding=True,
        dynamo=False,       # legacy exporter: torch.compile is N/A on 3.15
    )
    print(f"exported {out_path.name} ({out_path.stat().st_size / 1e6:.2f} MB, "
          f"{len(classes)} classes, input (1,{fixed_len},351))")


def export_spell(SpellMLP):
    meta = json.loads((ROOT / "out" / "spell_labels.json").read_text(encoding="utf-8"))
    model = SpellMLP(n_classes=len(meta["letters"]))
    model.load_state_dict(torch.load(str(ROOT / "out" / "spell_best.pt"),
                                     map_location="cpu", weights_only=True))
    model.eval()
    out_path = OUT_DIR / "spell.onnx"
    torch.onnx.export(
        model, torch.zeros(1, 63, dtype=torch.float32), str(out_path),
        input_names=["hand63"],             # (1, 63)
        output_names=["logits"],            # (1, 26)
        dynamic_axes={},
        opset_version=OPSET,
        do_constant_folding=True,
        dynamo=False,
    )
    print(f"exported {out_path.name} ({out_path.stat().st_size / 1e6:.2f} MB)")


def copy_labels():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for src, dst, key in ((ROOT / "out" / "labels.json", "bim_labels.json", "classes"),
                          (ROOT / "out" / "asl_labels.json", "asl_labels.json", "classes"),
                          (ROOT / "out" / "spell_labels.json", "spell_labels.json", "letters")):
        meta = json.loads(src.read_text(encoding="utf-8"))
        payload = {
            "labels": meta.get(key, []),
            "fixed_len": meta.get("fixed_len"),
            "conf_min": meta.get("conf_min"),
            "feat_dim": meta.get("feat_dim"),
        }
        (OUT_DIR / dst).write_text(
            json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"wrote {dst}")


def main():
    train = _load_module("train", ROOT / "train.py")
    train_spell = _load_module("train_spell", ROOT / "train_spell.py")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    export_signnet(train.SignNet, ROOT / "out" / "best.pt",
                   ROOT / "out" / "labels.json", "bim.onnx", 64)
    export_signnet(train.SignNet, ROOT / "out" / "asl_best.pt",
                   ROOT / "out" / "asl_labels.json", "asl.onnx", 30)
    export_spell(train_spell.SpellMLP)
    copy_labels()
    print("done - models in", OUT_DIR.resolve())


if __name__ == "__main__":
    main()
