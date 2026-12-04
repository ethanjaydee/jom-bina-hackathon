"""Record labeled webcam clips for testing the web recognition pipeline.

Each clip is saved as:
    <out>/<index>_<gloss>_<timestamp>.mp4   (native camera rate, 640x480)
    <out>/<index>_<gloss>_<timestamp>.json  ({"gloss": ..., "source": ...})

The intended gloss comes from a simple prompt loop: the word to sign is shown,
a countdown runs, then ~3 seconds are recorded. Left/right-handedness is
captured in the JSON "hands" field when passed via --hands.

Outputs are PERSONAL VIDEO: the default output directory
tests/fixtures/clips/ is gitignored (see .gitignore). Never commit the
recorded clips; commit only derived numbers/tables.

Usage:
    venv/Scripts/python tools/record_clips.py --glosses saya sakit kopi --mode BIM
    venv/Scripts/python tools/record_clips.py --glosses A B C --mode SPELL
    venv/Scripts/python tools/record_clips.py --list my_clips.txt
"""

import argparse
import json
import re
import sys
import time
from datetime import datetime
from pathlib import Path

import cv2

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "tests" / "fixtures" / "clips"
CAMERA = 0
WIDTH, HEIGHT = 640, 480
FPS_REQUEST = 30
SECONDS_PER_CLIP = 3.0
COUNTDOWN_SECONDS = 3


def _safe(gloss):
    return re.sub(r"[^\w\-]+", "_", gloss).strip("_") or "clip"


def _open_camera(index):
    cap = cv2.VideoCapture(index, cv2.CAP_DSHOW)   # fast open on Windows
    if not cap.isOpened():
        cap.release()
        cap = cv2.VideoCapture(index)
    if not cap.isOpened():
        raise SystemExit("Could not open the webcam. Try --camera 1.")
    cap.set(cv2.CAP_PROP_FPS, FPS_REQUEST)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, WIDTH)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, HEIGHT)
    cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
    return cap


def _record_one(cap, gloss, mode, hands, out_dir, index):
    label = f"{index:03d}_{_safe(gloss)}_{datetime.now():%H%M%S}"
    mp4_path = out_dir / f"{label}.mp4"
    json_path = out_dir / f"{label}.json"

    win = f"Record: {gloss} ({mode})"
    # countdown
    t0 = time.time()
    while time.time() - t0 < COUNTDOWN_SECONDS:
        ok, frame = cap.read()
        if not ok:
            continue
        left = COUNTDOWN_SECONDS - (time.time() - t0)
        disp = cv2.flip(frame, 1)
        cv2.putText(disp, f"{gloss}", (10, 40),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 255, 255), 3)
        cv2.putText(disp, f"{left:.0f}...", (10, 90),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.5, (0, 200, 0), 4)
        cv2.imshow(win, disp)
        if (cv2.waitKey(1) & 0xFF) == ord("q"):
            return None
    # measure the real native rate while recording
    frames = []
    started = None
    total = SECONDS_PER_CLIP
    while True:
        ok, frame = cap.read()
        if not ok:
            continue
        now = time.time()
        if started is None:
            started = now
        if now - started >= total:
            break
        frames.append(frame)
        disp = cv2.flip(frame, 1)
        elapsed = now - started
        cv2.putText(disp, f"REC {gloss} {elapsed:.1f}s", (10, 40),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 0, 255), 3)
        cv2.imshow(win, disp)
        if (cv2.waitKey(1) & 0xFF) == ord("q"):
            return None
    cv2.destroyWindow(win)
    if not frames:
        print(f"  no frames captured for {gloss}, skipped")
        return None
    measured_fps = len(frames) / (time.time() - started)
    writer = cv2.VideoWriter(
        str(mp4_path), cv2.VideoWriter_fourcc(*"mp4v"),
        round(measured_fps), (frame.shape[1], frame.shape[0]))
    for f in frames:
        writer.write(f)
    writer.release()
    json_path.write_text(json.dumps({
        "gloss": gloss,
        "mode": mode,
        "hands": hands,
        "fps": round(measured_fps, 2),
        "frames": len(frames),
        "recorded_at": datetime.now().isoformat(timespec="seconds"),
    }, indent=2), encoding="utf-8")
    print(f"  saved {mp4_path.name} ({len(frames)} frames @ {measured_fps:.1f} fps)")
    return mp4_path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--glosses", nargs="*", default=[],
                        help="glosses to record, in order (BIM words, ASL words "
                             "or Spell letters)")
    parser.add_argument("--list", type=Path, default=None,
                        help="text file with one gloss per line (blank lines "
                             "and # comments ignored)")
    parser.add_argument("--mode", default="BIM", choices=("BIM", "ASL", "SPELL"),
                        help="recognition mode the clips are intended for")
    parser.add_argument("--hands", default="right", choices=("right", "left", "both"),
                        help="which hand(s) the signer will use (metadata only)")
    parser.add_argument("--camera", type=int, default=CAMERA)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT,
                        help="output directory (default: tests/fixtures/clips, "
                             "gitignored)")
    parser.add_argument("--seconds", type=float, default=SECONDS_PER_CLIP,
                        help="recorded seconds per clip (default: 3)")
    args = parser.parse_args()
    global SECONDS_PER_CLIP
    SECONDS_PER_CLIP = args.seconds

    glosses = list(args.glosses)
    if args.list is not None:
        lines = args.list.read_text(encoding="utf-8").splitlines()
        glosses += [ln.strip() for ln in lines
                    if ln.strip() and not ln.strip().startswith("#")]
    if not glosses:
        parser.error("no glosses given: use --glosses and/or --list")

    args.out.mkdir(parents=True, exist_ok=True)
    print(f"Recording {len(glosses)} clips into {args.out} "
          f"({args.mode} mode, {args.hands}-hand, {args.seconds:.1f}s each)")
    print("Keys: q = quit during a clip. A short countdown precedes each clip.\n")

    cap = _open_camera(args.camera)
    try:
        index = len(list(args.out.glob("*.mp4")))     # continue numbering
        for i, gloss in enumerate(glosses):
            print(f"[{i + 1}/{len(glosses)}] sign: {gloss}")
            _record_one(cap, gloss, args.mode, args.hands, args.out, index)
            index += 1
    finally:
        cap.release()
        cv2.destroyAllWindows()
    print(f"\nDone. {len(glosses)} clip(s) in {args.out}")
    print("These are personal video files - they are gitignored. Do not commit them.")


if __name__ == "__main__":
    sys.exit(main())
