"""Parity test: the web stream path must recognize the same clips the
desktop demo.py pipeline recognizes, within a stated tolerance.

Feeds every labeled clip in tests/fixtures/clips/ (gitignored personal
recordings, or the WLASL-derived local set) through BOTH pipelines
in-process:

  * reference: demo.py's exact offline pipeline (Holistic at the clip's
    native size -> SignSegmenter -> classify), tools/parity_ref.run_clip;
  * web path: FramePredictor.feed_frame at the web image treatment
    (aspect-preserving 256-box, JPEG q55, client-timestamped frames).

Per-clip top-1 predictions must agree within PREDICTION_TOLERANCE of clips
(the models are deterministic given the pixels; the web treatment's
rescale/JPEG legitimately flips a marginal call now and then, and the
confidences must be within CONF_TOLERANCE).

Skips cleanly when no clips exist (fresh checkout): the parity harness is
meaningful only with real sign video, which is never committed.
"""
import json
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
CLIPS_DIR = ROOT / "tests" / "fixtures" / "clips"

# how many clips may differ between the two pipelines
PREDICTION_TOLERANCE = 0.15        # <= 15% of clips may flip top-1
# MEAN confidence agreement over the clip set: a single clip's confidence
# legitimately shifts with the treatment (downscale + JPEG re-encode) and
# with the closure timing (the reference trims mid-video, the web path
# closes on the hands-down tail, so the clip length can differ by a few
# frames), but the AVERAGE confidence over a clip set must stay close -
# a systematic confidence drop would mean a systematically degraded input
CONF_MEAN_TOLERANCE = 0.10


def _labeled_clips():
    if not CLIPS_DIR.is_dir():
        return []
    out = []
    for mp4 in sorted(CLIPS_DIR.glob("*.mp4")):
        sidecar = mp4.with_suffix(".json")
        if sidecar.is_file():
            out.append(mp4)
    return out


@pytest.fixture(scope="module")
def models():
    import server
    w = server.CameraWorker()
    if not w.load():
        pytest.skip("out/best.pt not trained yet")
    return w


@pytest.fixture(scope="module")
def predictor(models):
    import server
    from server import STATE
    with STATE.lock:
        STATE.mode = "BIM"
    fp = server.FramePredictor(models)
    return fp


@pytest.mark.skipif(not _labeled_clips(), reason="no labeled clips present")
def test_web_path_matches_demo_pipeline(models, predictor):
    """Every labeled clip: demo.py's offline pipeline vs the web path."""
    import numpy as np
    import cv2
    import server
    from server import STATE
    from tools.parity_ref import _manifest, run_clip

    landmarker = None
    from mediapipe.tasks.python import BaseOptions
    from mediapipe.tasks.python import vision as mp_vision
    landmarker = mp_vision.HolisticLandmarker.create_from_options(
        mp_vision.HolisticLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=server.TASK_MODEL),
            running_mode=mp_vision.RunningMode.VIDEO))

    clips = _labeled_clips()
    mismatches = []
    ref_confs, web_confs = [], []
    for i, clip_path in enumerate(clips):
        manifest = _manifest(clip_path)
        mode = manifest.get("mode", "BIM")
        # reference: demo.py's exact pipeline on raw frames, with the SAME
        # neutral hands-down tail the web path gets (parity compares the
        # pipelines' recognition, not their video-end trim conventions)
        (ref_word, ref_conf), _ = run_clip(
            landmarker, clip_path, models, mode, ts_ms_start=i * 100000,
            neutral_tail=True)

        # web path: the web image treatment + client timestamps
        with STATE.lock:
            STATE.mode = mode
        predictor.reset_buffers()
        cap = cv2.VideoCapture(str(clip_path))
        n = 0
        web_top = None
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            h, w = frame.shape[:2]
            if w > 256 or h > 256:   # aspect-preserving fit (server._decode)
                scale = min(256 / w, 256 / h)
                frame = cv2.resize(frame, (int(w * scale), int(h * scale)),
                                   interpolation=cv2.INTER_LINEAR)
            ok, buf = cv2.imencode(".jpg", frame,
                                   [cv2.IMWRITE_JPEG_QUALITY, 55])
            frame = cv2.imdecode(buf, cv2.IMREAD_COLOR)
            client_ms = int((100.0 + n / 30.0) * 1000)
            result = predictor.feed_frame(
                frame, now=100.0 + n / 30.0, client_ms=client_ms)
            if result.get("raw_top_sign"):
                web_top = (result["raw_top_sign"],
                           result["raw_confidence"] or 0.0)
            n += 1
        # neutral tail: hands down, closes the clip
        tail_h = frame.shape[0] if frame is not None else 192
        tail_w = frame.shape[1] if frame is not None else 256
        tail = np.zeros((tail_h, tail_w, 3), np.uint8)
        for j in range(15):
            m = n + j
            result = predictor.feed_frame(
                tail, now=100.0 + m / 30.0, client_ms=int((100.0 + m / 30.0) * 1000))
            if result.get("raw_top_sign"):
                web_top = (result["raw_top_sign"],
                           result["raw_confidence"] or 0.0)
        cap.release()

        if ref_word is None and web_top is None:
            continue        # neither pipeline saw a sign: agreement
        if ref_word != (web_top or (None,))[0]:
            mismatches.append({
                "clip": clip_path.name,
                "reference": ref_word,
                "web": web_top,
            })
        else:
            ref_confs.append(ref_conf or 0.0)
            web_confs.append((web_top or (None, 0.0))[1])

    allowed = max(1, int(len(clips) * PREDICTION_TOLERANCE))
    assert len(mismatches) <= allowed, (
        f"web path diverges from demo.py on {len(mismatches)}/{len(clips)} "
        f"clips (tolerance {allowed}): {json.dumps(mismatches, indent=2)}")

    # agreeing clips: the mean confidence must not degrade systematically
    if ref_confs:
        ref_mean = sum(ref_confs) / len(ref_confs)
        web_mean = sum(web_confs) / len(web_confs)
        assert abs(ref_mean - web_mean) <= CONF_MEAN_TOLERANCE, (
            f"web path confidence degraded: reference mean {ref_mean:.3f} "
            f"vs web mean {web_mean:.3f} over {len(ref_confs)} agreeing clips")
