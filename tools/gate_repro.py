"""Raise-gate registration repro and comparison tool.

Drives the REAL FramePredictor pipeline (raise gate + shared recognizer +
commit path) through synthetic signing episodes and/or real recorded clips
(tests/fixtures/clips/*.mp4), and reports what registers - with the gate ON
vs OFF (ISYARATKU_RAISE_GATE=0 semantics, overridable per run here) and the
per-frame "reason not registered" diagnostic for every gated frame.

Synthetic episode (default): hands start low, raise above the hips into the
signing zone, hold a stable sign ~1.5 s (with optional frame drops / one-frame
zone flicker), then lower. Before the raise-gate fix this registered NOTHING
(the gate fed the recognizer and folded before the clip could classify);
now it registers exactly one word per raise.

Real clips: each clip is decoded, aspect-preserved 256-box + JPEG q55 (the
web treatment) and fed frame-by-frame with client timestamps, followed by a
neutral hands-down tail - the same protocol tools/stream_bench.py uses over
the wire, but in-process.

Usage:
    venv/Scripts/python tools/gate_repro.py                    # synthetic
    venv/Scripts/python tools/gate_repro.py --clips tests/fixtures/clips
    venv/Scripts/python tools/gate_repro.py --synthetic --scenario flicker
    venv/Scripts/python tools/gate_repro.py --gate off         # compare
"""

import argparse
import json
import os
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tests"))

from conftest import FakeLandmark, FakeRes  # noqa: E402

import server  # noqa: E402
from server import STATE  # noqa: E402

FPS = 30.0


def signing_result(left_y=0.65, right_y=0.65, left_hand=True, right_hand=True,
                   hips_visible=True):
    """A HolisticLandmarkerResult stand-in: pose with shoulders/wrists/hips
    plus two 21-point hands whose wrists sit at the given y."""
    pose = [FakeLandmark(0.5, 0.5, 0.0, 0.1) for _ in range(33)]
    pose[11] = FakeLandmark(0.4, 0.5, 0.0, 0.9)
    pose[12] = FakeLandmark(0.6, 0.5, 0.0, 0.9)
    pose[15] = FakeLandmark(0.4, left_y, 0.0, 0.9)
    pose[16] = FakeLandmark(0.6, right_y, 0.0, 0.9)
    pose[23] = FakeLandmark(0.4, 0.8, 0.0, 0.9) if hips_visible else None
    pose[24] = FakeLandmark(0.6, 0.8, 0.0, 0.9) if hips_visible else None

    def hand(x, y):
        return [FakeLandmark(x, y, 0.0)] + [
            FakeLandmark(x, min(y + 0.01, 1.0), 0.0) for _ in range(20)]

    return FakeRes(pose=pose,
                   left=hand(0.4, left_y) if left_hand else None,
                   right=hand(0.6, right_y) if right_hand else None)


HANDS_LOW = signing_result(left_y=0.95, right_y=0.95)      # below the zone
HANDS_UP = signing_result(left_y=0.45, right_y=0.45)       # well inside


class FakeWorker:
    """Classify stub: a fixed top-1 (WORD, conf) per episode."""
    model = object()
    classes = ["WORD"]
    asl_model = object()
    asl_classes = ["WORD"]
    bim_conf_min = 0.50
    asl_conf_min = 0.50


class _Predictions:
    """Route _infer_on_main to a scripted top-1 sequence."""
    def __init__(self, conf):
        self.conf = conf
        self.calls = 0

    def __call__(self, run):
        self.calls += 1
        return [("WORD", self.conf)]


def _run_synthetic(fp, scenario, conf):
    """One synthetic episode through the predictor; returns what happened."""
    t0 = 100.0
    frames = []

    def episode_frames():
        # 1 s idle (hands low)
        for i in range(int(1.0 * FPS)):
            frames.append((HANDS_LOW, t0 + i / FPS))
        # raise + sign 1.5 s
        for i in range(int(1.5 * FPS)):
            res = HANDS_UP
            if scenario == "flicker" and i and i % 15 == 0:
                res = HANDS_LOW            # one-frame zone dip
            frames.append((res, t0 + 1.0 + i / FPS))
        # lower + 1 s tail
        for i in range(int(1.0 * FPS)):
            frames.append((HANDS_LOW, t0 + 2.5 + i / FPS))

    episode_frames()
    drop_rate = {"clean": 0.0, "drop30": 0.30, "flicker": 0.0,
                 "short": 0.0}.get(scenario, 0.0)
    if scenario == "short":
        # 0.4 s raise only (below/around the fallback minimum)
        frames = [f for f in frames if not (t0 + 1.4 <= f[1] < t0 + 3.0)]
        frames = [f for f in frames if f[1] <= t0 + 1.4 or f[1] >= t0 + 2.9]

    reasons = []
    seen = {"registered": 0}
    for n, (res, ts) in enumerate(frames):
        if drop_rate and n % max(1, int(1.0 / drop_rate)) == 0:
            continue                       # dropped in transit (clock advances)
        with fp.lock:
            clip, done = fp._process_gated(res, np.zeros(258, np.float32),
                                           "BIM", ts, ts)
        if clip is not None:
            fp._infer_and_apply(clip, ts, done)
        reason = fp._diag.get("reason")
        if reason == "registered":
            seen["registered"] += 1
        if reason and reason not in reasons:
            reasons.append(reason)
    return {
        "committed": list(fp.committed),
        "classifications": pred.calls,
        "reasons_seen": reasons,
        "final_gate": fp.raise_gate.state,
        "final_reason": fp._diag.get("reason"),
    }


def _feed_real_clip(fp, clip_path, models):
    """One real clip through the web image treatment + client timestamps."""
    import cv2
    cap = cv2.VideoCapture(str(clip_path))
    n = 0
    last = None
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        last = frame
        h, w = frame.shape[:2]
        if w > 256 or h > 256:
            scale = min(256 / w, 256 / h)
            frame = cv2.resize(frame, (int(w * scale), int(h * scale)),
                               interpolation=cv2.INTER_LINEAR)
        okenc, buf = cv2.imencode(".jpg", frame,
                                  [cv2.IMWRITE_JPEG_QUALITY, 55])
        frame = cv2.imdecode(buf, cv2.IMREAD_COLOR)
        fp.feed_frame(frame, now=100.0 + n / FPS,
                      client_ms=int((100.0 + n / FPS) * 1000),
                      record_profile_completion=False)
        n += 1
    cap.release()
    # neutral hands-down tail closes the clip (stream_bench's protocol)
    tail = np.zeros((last.shape[0] if last is not None else 192,
                     last.shape[1] if last is not None else 256, 3), np.uint8)
    for j in range(15):
        m = n + j
        fp.feed_frame(tail, now=100.0 + m / FPS,
                      client_ms=int((100.0 + m / FPS) * 1000),
                      record_profile_completion=False)
    return list(fp.committed), n


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scenario", default="clean",
                        choices=["clean", "drop30", "flicker", "short"],
                        help="synthetic episode shape (default: clean)")
    parser.add_argument("--conf", type=float, default=0.99,
                        help="synthetic classifier top-1 confidence")
    parser.add_argument("--gate", choices=["on", "off"], default="on",
                        help="raise gate on or off (default: on; matches "
                             "ISYARATKU_RAISE_GATE)")
    parser.add_argument("--clips", type=Path, default=None,
                        help="real clips directory (tests/fixtures/clips): "
                             "replay every *.mp4 through the pipeline")
    args = parser.parse_args()

    # the gate flag is read at import time; honor the CLI by patching the
    # module constant (the same constant ISYARATKU_RAISE_GATE=0 controls)
    if args.gate == "off":
        server.RAISE_GATE_ENABLED = False
        os.environ["ISYARATKU_RAISE_GATE"] = "0"

    global pred
    pred = _Predictions(args.conf)
    server._infer_on_main = pred
    with STATE.lock:
        STATE.mode = "BIM"

    print(f"raise gate: {args.gate.upper()}"
          f" (ISYARATKU_RAISE_GATE={os.environ.get('ISYARATKU_RAISE_GATE', '1')})")

    if args.clips is not None:
        clips_dir = args.clips.resolve()
        models = server.CameraWorker()
        if not models.load():
            sys.exit("models not available (out/best.pt missing)")
        clips = sorted(clips_dir.glob("*.mp4"))
        if not clips:
            sys.exit(f"no .mp4 clips in {clips_dir}")
        registered = 0
        for cp in clips:
            with STATE.lock:
                STATE.mode = "BIM"
            fp = server.FramePredictor(models)
            fp.reset_buffers()
            committed, n = _feed_real_clip(fp, cp, models)
            ok = bool(committed)
            registered += int(ok)
            print(f"  {cp.name}: frames={n} committed={committed} "
                  f"{'REGISTERED' if ok else '— nothing registered'}")
        print(f"clips with a registration: {registered}/{len(clips)}")
        return

    # synthetic
    fp = server.FramePredictor(FakeWorker())
    fp.reset_buffers()
    out = _run_synthetic(fp, args.scenario, args.conf)
    print(f"scenario={args.scenario} conf={args.conf:.2f}")
    print(f"  committed: {out['committed']}")
    print(f"  classifications: {out['classifications']}")
    print(f"  reasons seen: {out['reasons_seen']}")
    print(f"  final gate state: {out['final_gate']}")
    print(f"  final reason: {out['final_reason']}")
    # expected: one registration for a confident episode, zero for a
    # below-conf_min one (the confidence gate still applies)
    expected = 1 if args.conf >= FakeWorker.bim_conf_min else 0
    verdict = "PASS" if len(out['committed']) == expected else "FAIL"
    print(f"  verdict: {verdict} (expected exactly {expected} registration"
          f"{'s' if expected != 1 else ''})")
    sys.exit(0 if verdict == "PASS" else 1)


if __name__ == "__main__":
    main()
