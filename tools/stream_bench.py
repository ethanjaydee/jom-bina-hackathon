"""Camera-free benchmark for the browser's server-streaming protocol.

The clip is resized and JPEG encoded at 256x192 / quality 0.55, matching
useBrowserCamera.js. Frames are sent as binary WebSocket messages with the
same two-frame in-flight limit and 500 ms stale-slot timeout.
"""

import argparse
from collections import deque
import json
import math
from pathlib import Path
import threading
import time
from urllib.error import URLError
from urllib.parse import urlsplit, urlunsplit
from urllib.request import Request, urlopen

import cv2
import numpy as np
from websockets.sync.client import connect
from websockets.exceptions import ConnectionClosed


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CLIP = ROOT / "tests" / "fixtures" / "stream_bench.mp4"
WIDTH = 256
HEIGHT = 192
JPEG_QUALITY = 55
MAX_IN_FLIGHT = 2
STALE_TIMEOUT_SECONDS = 0.5
STALL_THRESHOLD_MS = 150.0
PROFILE_STAGES = (
    "frame_receive_submit_ms",
    "ws_frame_total",
    "request_jpeg_decode",
    "resize_preprocess",
    "holistic",
    "holistic_infer",
    "feature_build",
    "sequence_buffer",
    "signnet_inference",
    "gloss_logic",
    "server_queue_wait_ms",
    "response_build",
    "response_payload_build",
    "response_json_encode",
    "response_ws_send",
)


def _base_url(value):
    value = value.rstrip("/")
    if "://" not in value:
        value = "http://" + value
    parsed = urlsplit(value)
    if parsed.scheme not in ("http", "https"):
        raise ValueError("--url must use http:// or https://")
    return urlunsplit((parsed.scheme, parsed.netloc, "", "", ""))


def _websocket_url(base, path):
    parsed = urlsplit(base)
    scheme = "wss" if parsed.scheme == "https" else "ws"
    return urlunsplit((scheme, parsed.netloc, path, "", ""))


def _http_json(base, path, payload=None, method=None):
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    request = Request(base + path, data=data, headers=headers, method=method)
    with urlopen(request, timeout=15) as response:
        return json.loads(response.read().decode("utf-8"))


def _percentile(values, percentile):
    if not values:
        return None
    ordered = sorted(values)
    index = max(0, min(len(ordered) - 1, math.ceil(percentile * len(ordered)) - 1))
    return ordered[index]


def _summary(values):
    return {
        "count": len(values),
        "avg": sum(values) / len(values) if values else None,
        "p5": _percentile(values, 0.05),
        "p50": _percentile(values, 0.50),
        "p95": _percentile(values, 0.95),
        "p99": _percentile(values, 0.99),
        "max": max(values) if values else None,
    }


def _read_clip_frame(capture, quality=JPEG_QUALITY, size=(WIDTH, HEIGHT),
                     client_ms=None, loop=True):
    """One clip frame as the real browser client sends it: [u32 client_ms
    LE][JPEG] when client_ms is given, raw JPEG otherwise.

    The frame is downscaled to FIT the (w, h) box while preserving its
    aspect ratio (the browser capture canvas does the same: a 4:3 camera
    yields exactly (w, h), anything else keeps its own aspect) - a squeezed
    frame measurably degrades Holistic landmark detection.

    loop=True (the 60-second benchmark) rewinds and keeps streaming; loop
   =False (batch per-clip mode) raises RuntimeError at the video's end so
    the caller can switch to the neutral hands-down tail."""
    ok, frame = capture.read()
    if not ok and loop:
        capture.set(cv2.CAP_PROP_POS_FRAMES, 0)
        ok, frame = capture.read()
    if not ok or frame is None:
        raise RuntimeError("clip exhausted")
    frame = _fit_size(frame, size)
    ok, encoded = cv2.imencode(
        ".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, quality]
    )
    if not ok:
        raise RuntimeError("OpenCV failed to JPEG-encode a clip frame")
    jpeg = encoded.tobytes()
    if client_ms is None:
        return jpeg
    return int(max(int(client_ms), 0) & 0xFFFFFFFF).to_bytes(
        4, "little") + jpeg


def _fit_size(frame, size):
    """Aspect-preserving downscale into a (w, h) box (no upscale)."""
    h, w = frame.shape[:2]
    box_w, box_h = size
    if w <= box_w and h <= box_h:
        return frame
    scale = min(box_w / w, box_h / h)
    return cv2.resize(frame, (max(1, int(w * scale)), max(1, int(h * scale))),
                      interpolation=cv2.INTER_LINEAR)


def _tail_size(capture, size):
    """The PROCESSED size of the capture's frames (for the neutral tail):
    the native frame dimensions after the same aspect-preserving fit the
    clip frames go through, so the tail never changes the stream's frame
    dimensions."""
    native_w = capture.get(cv2.CAP_PROP_FRAME_WIDTH) or size[0]
    native_h = capture.get(cv2.CAP_PROP_FRAME_HEIGHT) or size[1]
    probe = np.zeros((int(native_h), int(native_w), 3), np.uint8)
    fitted = _fit_size(probe, size)
    return (fitted.shape[1], fitted.shape[0])


def _neutral_frames(size, quality):
    """A small rotation of blank frames (hands down): the tail a real signer
    sends after finishing a sign, which closes the recognizer's clip.
    Pre-encoded once per run; each has a slightly different brightness so
    Holistic's tracker never sees a frozen repeated frame."""
    frames = []
    for brightness in (0, 8, 3, 12, 5):
        frame = np.full((size[1], size[0], 3), brightness, np.uint8)
        ok, encoded = cv2.imencode(
            ".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, quality])
        if ok:
            frames.append(encoded.tobytes())
    if not frames:
        raise RuntimeError("OpenCV failed to JPEG-encode neutral frames")
    return frames


def _next_neutral_frame(frames, client_ms):
    """Neutral frames round-robin with the 4-byte client timestamp header."""
    _next_neutral_frame.index = getattr(
        _next_neutral_frame, "index", -1) + 1
    jpeg = frames[_next_neutral_frame.index % len(frames)]
    return int(max(int(client_ms), 0) & 0xFFFFFFFF).to_bytes(
        4, "little") + jpeg


def _clip_manifest(clip_path):
    """A clip's sidecar JSON (written by tools/record_clips.py), if any:
    {"gloss": ..., "mode": ..., "hands": ...}. Returns {} when absent."""
    sidecar = clip_path.with_suffix(".json")
    try:
        return json.loads(sidecar.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def _stream_clip(base, clip_path, target_fps, quality, size, drop_rate=0.0,
                 delay_ms=0.0, mode=None, reset=True, budget_factor=1.0):
    """Stream ONE clip through the real /ws/stream protocol at the given
    JPEG quality/size, then return (report, manifest).

    prediction: the last committed gloss (from the final "glosses" list) plus
    the highest-confidence raw top-1 seen while hands were present - the
    closest per-clip analog of demo.py's per-clip classify() output.

    drop_rate: fraction of frames dropped client-side (network simulation).
    delay_ms: extra per-frame delay (network jitter simulation).
    budget_factor: multiplies the per-clip time budget. Over a slow network
    (high RTT) the two-slot in-flight window throttles the effective send
    rate below target_fps, so the batch mode scales the budget by the
    ratio of target to OBSERVED throughput; the first clip uses 1.0.
    """
    manifest = _clip_manifest(clip_path)
    if mode is None:
        mode = manifest.get("mode", "BIM")
    if reset:
        _http_json(base, "/api/profile?reset=1")
        _http_json(base, "/api/mode", {"mode": mode})
        _http_json(base, "/api/clear", method="POST")

    width, height = size
    capture = cv2.VideoCapture(str(clip_path))
    if not capture.isOpened():
        raise RuntimeError(f"could not open clip: {clip_path}")
    seconds = _clip_seconds(capture)

    report = run_benchmark(
        base, clip_path, seconds=seconds, target_fps=target_fps,
        quality=quality, size=size, drop_rate=drop_rate, delay_ms=delay_ms,
        collect_predictions=True, loop_clip=False,
        budget_factor=budget_factor)
    return report, manifest


def _clip_seconds(capture):
    frames = capture.get(cv2.CAP_PROP_FRAME_COUNT)
    fps = capture.get(cv2.CAP_PROP_FPS) or 30.0
    capture.release()
    seconds = frames / fps if fps else 0
    return max(seconds + 1.0, 2.0)   # small tail so the final frames land


def _cgroup_delta(before, after):
    if not before or not after:
        return None
    keys = ("usage_usec", "nr_periods", "nr_throttled", "throttled_usec")
    delta = {
        key: after.get(key) - before.get(key)
        for key in keys
        if isinstance(before.get(key), (int, float))
        and isinstance(after.get(key), (int, float))
    }
    delta["quota_cpus"] = after.get("quota_cpus")
    delta["version"] = after.get("version")
    return delta


def _profile_snapshot(base, reset=False):
    suffix = "?reset=1" if reset else ""
    try:
        return _http_json(base, "/api/profile" + suffix)
    except (OSError, URLError, ValueError) as error:
        print(f"warning: could not read /api/profile ({type(error).__name__})")
        return None


def _ping_worker(base, stop_event, rtts, errors):
    try:
        with connect(
            _websocket_url(base, "/ws/ping"),
            open_timeout=10,
            max_size=1024 * 1024,
        ) as ping_ws:
            while not stop_event.is_set():
                request_id = len(rtts) + 1
                started = time.perf_counter()
                ping_ws.send(json.dumps({"type": "ping", "id": request_id}))
                message = json.loads(ping_ws.recv(timeout=5))
                elapsed_ms = (time.perf_counter() - started) * 1000.0
                if message.get("type") == "pong" and message.get("id") == request_id:
                    rtts.append(elapsed_ms)
                    try:
                        _http_json(base, "/api/profile/rtt", {"rtt_ms": elapsed_ms})
                    except (OSError, URLError, ValueError) as error:
                        errors.append(f"RTT sample upload failed: {type(error).__name__}")
                stop_event.wait(5)
    except (OSError, URLError, ConnectionClosed, TimeoutError, ValueError) as error:
        errors.append(f"ping socket failed: {type(error).__name__}")


def run_benchmark(base, clip_path, seconds, target_fps, quality=JPEG_QUALITY,
                  size=(WIDTH, HEIGHT), drop_rate=0.0, delay_ms=0.0,
                  collect_predictions=False, loop_clip=True,
                  budget_factor=1.0):
    """Stream `clip_path` for `seconds` at `target_fps`.

    quality/size: JPEG quality (int 1-100) and (w, h) capture size for the
    image-quality sweep. drop_rate (0..1) simulates network frame loss and
    delay_ms adds per-frame jitter, for the timing-robustness experiments.
    collect_predictions=True also records per-response raw top-1 predictions
    (used by the --clip batch mode to score per-clip accuracy).
    loop_clip=False (batch per-clip mode) ends the video once and streams a
    neutral hands-down tail so the recognizer's clip closes and commits.
    budget_factor stretches the time budget when the effective send rate is
    below target_fps (high-RTT networks throttle the in-flight window)."""
    capture = cv2.VideoCapture(str(clip_path))
    if not capture.isOpened():
        raise RuntimeError(f"could not open clip: {clip_path}")

    profile_before = _profile_snapshot(base, reset=True)
    if profile_before and not profile_before.get("enabled"):
        print("warning: server profiling is disabled")

    rtts = []
    ping_errors = []
    ping_stop = threading.Event()
    ping_thread = threading.Thread(
        target=_ping_worker,
        args=(base, ping_stop, rtts, ping_errors),
        name="stream-bench-ping",
        daemon=True,
    )
    ping_thread.start()

    try:
        websocket = connect(
            _websocket_url(base, "/ws/stream"),
            open_timeout=30,
            max_size=4 * 1024 * 1024,
            legacy=True,
        )
    except Exception:
        ping_stop.set()
        ping_thread.join(timeout=7)
        capture.release()
        raise
    lock = threading.Lock()
    outstanding = deque()
    result_times = []
    latencies = []
    receiver_errors = []
    receiver_stop = threading.Event()
    receiver_counts = {"late": 0, "hands_present": 0}
    predictions = []           # per-response (sign, conf) while hands present
    committed_glosses = []
    client_dropped = 0
    sent_count = 0

    def receive_results():
        while not receiver_stop.is_set():
            try:
                message = websocket.recv(timeout=1)
            except TimeoutError:
                continue
            except ConnectionClosed:
                return
            except Exception as error:
                receiver_errors.append(type(error).__name__)
                return
            received_at = time.perf_counter()
            try:
                body = json.loads(message)
            except (TypeError, json.JSONDecodeError):
                continue
            if isinstance(body, dict):
                if body.get("hands_present"):
                    receiver_counts["hands_present"] += 1
                if collect_predictions and body.get("raw_top_sign"):
                    # raw top-1 of the last CLASSIFIED clip (parity with
                    # demo.py's per-clip classify output, before conf_min)
                    predictions.append(
                        (body.get("raw_top_sign"),
                         body.get("raw_confidence") or 0.0))
                if collect_predictions and body.get("glosses"):
                    committed_glosses[:] = body["glosses"]
            with lock:
                if outstanding:
                    _, sent_at = outstanding.popleft()
                    latencies.append((received_at - sent_at) * 1000.0)
                    result_times.append(received_at)
                else:
                    receiver_counts["late"] += 1

    receiver = threading.Thread(
        target=receive_results,
        name="stream-bench-receiver",
        daemon=True,
    )
    receiver.start()

    period = 1.0 / target_fps
    started_at = time.perf_counter()
    # the run budget must cover the delay's rate reduction: with delay_ms
    # per frame the effective send rate is 1/(period + delay), so the same
    # clip content needs proportionally longer to stream
    effective_period = period + (delay_ms / 1000.0 if delay_ms else 0.0)
    deadline = started_at + seconds * (effective_period / period) * budget_factor
    next_frame_at = started_at
    local_seq = 0
    # the client's synthetic capture clock: each sent frame carries the
    # wall-clock ms it was "captured" at (like the browser's rVFC
    # presentationTime), so the server's time-based sequence logic sees the
    # true frame cadence even under artificial drop_rate/delay_ms.
    # MONOTONIC ACROSS RUNS: a real browser's performance.now() never
    # rewinds; restarting the clock per clip would send timestamps that
    # jump backward relative to the previous run, which the server's
    # anchored client clock maps to a regressing sequence time.
    client_clock_ms = time.perf_counter() * 1000.0
    # when the video's frames run out, keep streaming NEUTRAL frames (hands
    # down): the signer lowering their hands, which closes the recognizer's
    # clip so a per-clip prediction can commit. They match the clip's
    # PROCESSED frame dimensions so the landmarker never sees a mid-run
    # dimension flip (a graph rebuild stall).
    clip_exhausted = False
    neutral_size = None
    neutral_frames = None
    try:
        while time.perf_counter() < deadline:
            now = time.perf_counter()
            if now < next_frame_at:
                time.sleep(next_frame_at - now)
                now = time.perf_counter()
            late_by = now - next_frame_at
            if late_by > period:
                missed_periods = int(late_by / period)
                client_dropped += missed_periods
                next_frame_at += missed_periods * period
            next_frame_at += period

            with lock:
                while outstanding and now - outstanding[0][1] > STALE_TIMEOUT_SECONDS:
                    outstanding.popleft()
                    client_dropped += 1
                can_send = len(outstanding) < MAX_IN_FLIGHT
            if not can_send:
                client_dropped += 1
                continue

            local_seq += 1
            # read the camera frame regardless: a real camera keeps
            # producing while the network drops - the drop is TRANSPORT
            # level (this frame is read but never sent)
            if clip_exhausted:
                payload = None
            else:
                try:
                    payload = _read_clip_frame(capture, quality=quality,
                                               size=size,
                                               client_ms=int(client_clock_ms),
                                               loop=loop_clip)
                except RuntimeError:
                    clip_exhausted = True   # no more video: neutral tail
                    if neutral_frames is None:
                        # build the tail at the clip's PROCESSED size: the
                        # capture is positioned at its end; the last frame's
                        # aspect decides the neutral frame dimensions
                        neutral_frames = _neutral_frames(_tail_size(capture, size), quality)
                    payload = None
            if payload is None:
                payload = _next_neutral_frame(neutral_frames,
                                              int(client_clock_ms))
            if drop_rate > 0 and (local_seq % max(1, int(1.0 / drop_rate)) == 0):
                # simulated network loss: the frame was captured but lost
                # in transit - never sent (the client clock still advanced,
                # so the server sees a genuine timestamp gap to fill)
                client_clock_ms += period * 1000.0
                continue
            capture_started_at = time.perf_counter()
            with lock:
                outstanding.append((local_seq, capture_started_at))
            client_clock_ms += period * 1000.0
            if delay_ms:
                time.sleep(delay_ms / 1000.0)
            websocket.send(payload)
            sent_count += 1
    finally:
        run_duration = time.perf_counter() - started_at
        drain_until = time.perf_counter() + 10
        while time.perf_counter() < drain_until:
            with lock:
                if not outstanding:
                    break
            time.sleep(0.05)
        with lock:
            client_dropped += len(outstanding)
            outstanding.clear()
        receiver_stop.set()
        try:
            websocket.close()
        except ConnectionClosed:
            pass
        receiver.join(timeout=3)
        ping_stop.set()
        ping_thread.join(timeout=7)
        capture.release()

    profile_after = _profile_snapshot(base)
    stats = (profile_after or {}).get("stats") or {}
    cgroup_before = (((profile_before or {}).get("stats") or {}).get("cpu") or {}).get(
        "cgroup"
    )
    cgroup_after = (stats.get("cpu") or {}).get("cgroup")
    intervals_ms = [
        (right - left) * 1000.0
        for left, right in zip(result_times, result_times[1:])
    ]
    instant_fps = [1000.0 / interval for interval in intervals_ms if interval > 0]
    stalls = [interval for interval in intervals_ms if interval > STALL_THRESHOLD_MS]
    result = {
        "clip": str(clip_path),
        "target_fps": target_fps,
        "run_seconds": run_duration,
        "sent_frames": sent_count,
        "received_frames": len(result_times),
        "tracking_fps_avg": len(result_times) / run_duration if run_duration else 0,
        "tracking_fps_p5": _percentile(instant_fps, 0.05),
        "tracking_fps_p50": _percentile(instant_fps, 0.50),
        "end_to_end_latency_ms": _summary(latencies),
        "stall_count": len(stalls),
        "stall_duration_ms": {
            "total": sum(stalls),
            "max": max(stalls) if stalls else None,
        },
        "client_dropped_frames": client_dropped,
        "late_responses": receiver_counts["late"],
        "hands_present_responses": receiver_counts["hands_present"],
        "server_profile": stats,
        "server_profile_enabled": (profile_after or {}).get("enabled"),
        "cgroup_cpu_delta": _cgroup_delta(cgroup_before, cgroup_after),
        "websocket_ping_rtt_ms": _summary(rtts),
        "warnings": ping_errors + receiver_errors,
    }
    if collect_predictions:
        result["predictions"] = predictions
        result["committed_glosses"] = committed_glosses
    return result


def _print_report(report):
    print("\nBenchmark")
    print(
        "  sent={sent_frames} received={received_frames} "
        "tracking_fps avg={tracking_fps_avg:.2f} p5={tracking_fps_p5} "
        "p50={tracking_fps_p50}".format(**report)
    )
    latency = report["end_to_end_latency_ms"]
    print(
        "  latency_ms avg={avg} p95={p95} p99={p99}; "
        "stalls={stall_count}, stall_total_ms={stall_total}, "
        "stall_max_ms={stall_max}".format(
            avg=latency["avg"],
            p95=latency["p95"],
            p99=latency["p99"],
            stall_count=report["stall_count"],
            stall_total=report["stall_duration_ms"]["total"],
            stall_max=report["stall_duration_ms"]["max"],
        )
    )
    print(
        f"  dropped client={report['client_dropped_frames']} "
        f"late_responses={report['late_responses']} "
        f"hands_present_responses={report['hands_present_responses']}"
    )
    rtt = report["websocket_ping_rtt_ms"]
    print(f"  websocket_rtt_ms avg={rtt['avg']} p95={rtt['p95']}")
    print(f"  cgroup_cpu_delta={report['cgroup_cpu_delta']}")

    print("\nServer /api/profile stage timings (ms)")
    print(f"{'stage':32} {'n':>6} {'avg':>9} {'p50':>9} {'p95':>9} {'p99':>9} {'max':>9}")
    stages = report["server_profile"].get("stages", {})
    for name in PROFILE_STAGES:
        values = stages.get(name, {})
        if not values.get("count"):
            print(f"{name:32} {'-':>6} {'n/a':>9} {'n/a':>9} {'n/a':>9} {'n/a':>9} {'n/a':>9}")
            continue
        print(
            f"{name:32} {values['count']:6d} "
            f"{values['avg_ms']:9.2f} {values['p50_ms']:9.2f} "
            f"{values['p95_ms']:9.2f} {values['p99_ms']:9.2f} "
            f"{values['max_ms']:9.2f}"
        )

    print("\nServer interval/stall profile")
    print(json.dumps({
        "inter_result_intervals": report["server_profile"].get(
            "inter_result_intervals"
        ),
        "stalls": report["server_profile"].get("stalls"),
        "frames_dropped_latest_wins": report["server_profile"].get(
            "frames_dropped_latest_wins"
        ),
        "queue_depth": report["server_profile"].get("queue_depth"),
        "cpu": report["server_profile"].get("cpu"),
    }, indent=2))
    for warning in report["warnings"]:
        print(f"warning: {warning}")


def _parse_size(text):
    try:
        width, height = (int(part) for part in text.lower().split("x"))
        if width <= 0 or height <= 0:
            raise ValueError
        return (width, height)
    except (TypeError, ValueError):
        raise argparse.ArgumentTypeError(
            f"--size must look like 256x192 (got {text!r})")


def _batch_mode(base, clips, target_fps, quality, size, drop_rate, delay_ms):
    """Stream each clip through the real web protocol and score predictions.

    Prints one line per clip (intended gloss -> predicted gloss / best raw
    top-1 with confidence) and a summary (top-1 accuracy over clips with a
    known gloss, mean confidence of the best prediction).

    The per-clip time budget adapts to the OBSERVED send throughput: a
    high-RTT network throttles the two-slot in-flight window below
    target_fps, and a fixed budget would cut the video off before the
    recognizer ever sees the whole sign (no closure, no prediction)."""
    rows = []
    budget_factor = 1.0
    for clip_path in clips:
        manifest = _clip_manifest(clip_path)
        expected = manifest.get("gloss")
        mode = manifest.get("mode", "BIM")
        report, _ = _stream_clip(
            base, clip_path, target_fps=target_fps, quality=quality, size=size,
            drop_rate=drop_rate, delay_ms=delay_ms, mode=mode,
            budget_factor=budget_factor)
        # adapt the NEXT clip's budget to this clip's throughput
        if report["sent_frames"] and report["run_seconds"]:
            observed_fps = report["sent_frames"] / report["run_seconds"]
            if observed_fps < target_fps:
                budget_factor = min(budget_factor * (target_fps / observed_fps),
                                    5.0)
        predictions = report.get("predictions") or []
        committed = report.get("committed_glosses") or []
        if predictions:
            # the LAST classification is the clip's verdict (one
            # classification per closed clip); use it for parity with
            # demo.py's per-clip classify output
            best_sign, best_conf = predictions[-1]
            peak_sign, peak_conf = max(predictions, key=lambda p: p[1])
        else:
            best_sign, best_conf = None, 0.0
            peak_sign, peak_conf = None, 0.0
        predicted = committed[-1] if committed else best_sign
        match = expected is not None and predicted == expected
        rows.append({
            "clip": clip_path.name,
            "mode": mode,
            "expected": expected,
            "predicted": predicted,
            "best_raw": best_sign,
            "peak_raw": peak_sign,
            "best_conf": round(best_conf, 3),
            "match": match,
            "frames_sent": report["sent_frames"],
            "tracking_fps": round(report["tracking_fps_avg"], 1),
        })
        print(f"  {clip_path.name}: expected={expected} predicted={predicted} "
              f"raw={best_sign} ({best_conf:.2f}) "
              f"{'OK' if match else 'MISS'}")
    known = [r for r in rows if r["expected"] is not None]
    correct = sum(1 for r in known if r["match"])
    mean_conf = (sum(r["best_conf"] for r in rows) / len(rows)) if rows else 0.0
    print(f"\nBatch summary: {correct}/{len(known)} correct "
          f"({(correct / len(known) * 100 if known else 0):.0f}%), "
          f"mean best confidence {mean_conf:.2f}, {len(rows)} clip(s)")
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000",
                        help="server base URL (http:// or https://)")
    parser.add_argument("--seconds", type=float, default=60.0,
                        help="benchmark duration (default: 60)")
    parser.add_argument("--fps", type=float, default=30.0,
                        help="target frame submission rate (default: 30)")
    parser.add_argument("--clip", type=Path, default=DEFAULT_CLIP,
                        help=f"short clip path (default: {DEFAULT_CLIP})")
    parser.add_argument("--clips-dir", type=Path, default=None,
                        help="BATCH MODE: stream every *.mp4 in this directory "
                        "through the real web protocol and report predictions "
                        "(sidecar .json from record_clips.py supplies the gloss)")
    parser.add_argument("--quality", type=int, default=JPEG_QUALITY,
                        help=f"JPEG quality 1-100 (default: {JPEG_QUALITY})")
    parser.add_argument("--size", type=_parse_size, default=(WIDTH, HEIGHT),
                        help="capture size WxH (default: 256x192)")
    parser.add_argument("--drop-rate", type=float, default=0.0,
                        help="simulated network fraction of dropped frames 0-1 "
                        "(default: 0)")
    parser.add_argument("--delay-ms", type=float, default=0.0,
                        help="simulated per-frame network delay in ms "
                        "(default: 0)")
    args = parser.parse_args()
    if args.seconds <= 0 or args.fps <= 0:
        parser.error("--seconds and --fps must be positive")
    if not 0.0 <= args.drop_rate < 1.0:
        parser.error("--drop-rate must be in [0, 1)")
    if not 0.0 <= args.delay_ms <= 2000.0:
        parser.error("--delay-ms must be in [0, 2000]")
    base = _base_url(args.url)
    try:
        if args.clips_dir is not None:
            clips_dir = args.clips_dir.resolve()
            if not clips_dir.is_dir():
                parser.error(f"clips directory not found: {clips_dir}")
            clips = sorted(clips_dir.glob("*.mp4"))
            if not clips:
                parser.error(f"no .mp4 clips in {clips_dir}")
            rows = _batch_mode(base, clips, args.fps, args.quality, args.size,
                               args.drop_rate, args.delay_ms)
            out_path = clips_dir / "batch_report.json"
            out_path.write_text(json.dumps(rows, indent=2), encoding="utf-8")
            print(f"wrote {out_path}")
            return
        clip_path = args.clip.resolve()
        if not clip_path.is_file():
            parser.error(f"clip not found: {clip_path}")
        report = run_benchmark(base, clip_path, args.seconds, args.fps,
                               quality=args.quality, size=args.size,
                               drop_rate=args.drop_rate, delay_ms=args.delay_ms)
    except (OSError, RuntimeError, ValueError, TimeoutError) as error:
        parser.exit(1, f"benchmark failed: {type(error).__name__}: {error}\n")
    _print_report(report)


if __name__ == "__main__":
    main()
