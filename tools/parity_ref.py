"""Offline reference: run demo.py's EXACT pipeline (webcam -> Holistic ->
SignSegmenter -> classify) over a directory of labeled clips, at the
demo.py frame treatment (640x480 raw, no JPEG), and report per-clip
predictions. Used as the parity reference for the web protocol.

Usage:
    venv/Scripts/python tools/parity_ref.py --clips-dir tests/fixtures/clips
    venv/Scripts/python tools/parity_ref.py --clips-dir tests/fixtures/clips \
        --resize 256x192 --quality 55   # apply the web image treatment
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python import vision as mp_vision

import sys
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from demo import TASK_MODEL, classify, extract, hands_raised  # noqa: E402
from recognizer import SignSegmenter, SENTENCE_PAUSE  # noqa: E402
import server  # noqa: E402 (classify_asl for ASL-mode clips)


def _manifest(clip_path):
    try:
        return json.loads(clip_path.with_suffix(".json").read_text(
            encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def run_clip(landmarker, clip_path, worker, mode, size=None, quality=None,
             ts_ms_start=0, neutral_tail=False):
    cap = cv2.VideoCapture(str(clip_path))
    if not cap.isOpened():
        raise RuntimeError(f"could not open {clip_path}")
    seg = SignSegmenter()
    ts = ts_ms_start
    clip = None
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if size is not None:
            frame = cv2.resize(frame, size, interpolation=cv2.INTER_LINEAR)
        if quality is not None:
            ok, buf = cv2.imencode(".jpg", frame,
                                   [cv2.IMWRITE_JPEG_QUALITY, quality])
            frame = cv2.imdecode(buf, cv2.IMREAD_COLOR)
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        ts += 33
        res = landmarker.detect_for_video(
            mp_vision.ImageContainer(rgb) if False else
            _mp_image(rgb), ts)
        raised = hands_raised(res)
        c = seg.update(extract(res), raised)
        if c is not None:
            clip = c
    cap.release()
    if neutral_tail:
        # the same hands-down tail the web path receives: closes the clip
        # through the segmenter's own END logic (parity of closure, not of
        # the video-end trim)
        h, w = frame.shape[:2] if frame is not None else (192, 256)
        tail = np.zeros((h, w, 3), np.uint8)
        for _ in range(15):
            ts += 33
            res = landmarker.detect_for_video(_mp_image(
                cv2.cvtColor(tail, cv2.COLOR_BGR2RGB)), ts)
            c = seg.update(extract(res), hands_raised(res))
            if c is not None:
                clip = c
    if clip is None and seg.recording:
        # video ended mid-sign: close like END_FRAMES would (drop the tail)
        raw = seg.clip[:len(seg.clip) - 7]
        if len(raw) >= 10:
            clip = np.stack(raw)
    if clip is None:
        return None, None
    if mode == "ASL" and worker.asl_model is not None:
        top = server.classify_asl(worker.asl_model, clip, worker.asl_classes)
    else:
        top = classify(worker.model, clip, worker.classes)
    return top[0], clip.shape[0]


def _mp_image(rgb):
    import mediapipe as mp
    return mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--clips-dir", type=Path,
                        default=ROOT / "tests" / "fixtures" / "clips")
    parser.add_argument("--resize", default=None,
                        help="WxH resize applied before detection (e.g. 256x192);"
                             " default = demo.py's native camera size (none)")
    parser.add_argument("--quality", type=int, default=None,
                        help="JPEG quality applied before detection (the web "
                             "path's compression); default = none (raw frames)")
    parser.add_argument("--out", type=Path, default=None,
                        help="write JSON results here (default: print only)")
    args = parser.parse_args()
    size = None
    if args.resize:
        w, h = (int(x) for x in args.resize.lower().split("x"))
        size = (w, h)

    landmarker = mp_vision.HolisticLandmarker.create_from_options(
        mp_vision.HolisticLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=TASK_MODEL),
            running_mode=mp_vision.RunningMode.VIDEO))

    worker = server.CameraWorker()
    if not worker.load():
        raise SystemExit("models unavailable - run train.py first")

    clips = sorted(args.clips_dir.glob("*.mp4"))
    if not clips:
        raise SystemExit(f"no .mp4 clips in {args.clips_dir}")

    rows = []
    for i, clip_path in enumerate(clips):
        manifest = _manifest(clip_path)
        expected = manifest.get("gloss")
        mode = manifest.get("mode", "BIM")
        top, n = run_clip(landmarker, clip_path, worker, mode,
                          size=size, quality=args.quality,
                          ts_ms_start=i * 100000)
        predicted, conf = (top if top else (None, 0.0))
        rows.append({
            "clip": clip_path.name,
            "expected": expected,
            "predicted": predicted,
            "confidence": round(float(conf), 4),
            "frames": n,
            "match": expected is not None and predicted == expected,
        })
        print(f"  {clip_path.name}: expected={expected} "
              f"predicted={predicted} ({conf:.2f}) "
              f"{'OK' if rows[-1]['match'] else 'MISS'}")

    known = [r for r in rows if r["expected"] is not None]
    correct = sum(1 for r in known if r["match"])
    mean_conf = sum(r["confidence"] for r in rows) / len(rows)
    print(f"\nReference summary ({args.resize or 'raw'} q{args.quality or 'raw'}): "
          f"{correct}/{len(known)} correct "
          f"({(correct / len(known) * 100 if known else 0):.0f}%), "
          f"mean confidence {mean_conf:.2f}")
    if args.out:
        args.out.write_text(json.dumps(rows, indent=2), encoding="utf-8")
        print(f"wrote {args.out}")


if __name__ == "__main__":
    main()
