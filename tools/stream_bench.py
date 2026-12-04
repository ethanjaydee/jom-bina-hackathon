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


def _http_json(base, path, payload=None):
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    request = Request(base + path, data=data, headers=headers)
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


def _read_clip_frame(capture):
    ok, frame = capture.read()
    if not ok:
        capture.set(cv2.CAP_PROP_POS_FRAMES, 0)
        ok, frame = capture.read()
    if not ok or frame is None:
        raise RuntimeError("clip has no readable frames")
    frame = cv2.resize(frame, (WIDTH, HEIGHT), interpolation=cv2.INTER_LINEAR)
    ok, encoded = cv2.imencode(
        ".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY]
    )
    if not ok:
        raise RuntimeError("OpenCV failed to JPEG-encode a clip frame")
    return encoded.tobytes()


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


def run_benchmark(base, clip_path, seconds, target_fps):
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
            if isinstance(body, dict) and body.get("hands_present"):
                receiver_counts["hands_present"] += 1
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
    deadline = started_at + seconds
    next_frame_at = started_at
    local_seq = 0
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
            capture_started_at = time.perf_counter()
            with lock:
                outstanding.append((local_seq, capture_started_at))
            payload = _read_clip_frame(capture)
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
    args = parser.parse_args()
    if args.seconds <= 0 or args.fps <= 0:
        parser.error("--seconds and --fps must be positive")
    clip_path = args.clip.resolve()
    if not clip_path.is_file():
        parser.error(f"clip not found: {clip_path}")
    base = _base_url(args.url)
    try:
        report = run_benchmark(base, clip_path, args.seconds, args.fps)
    except (OSError, RuntimeError, ValueError, TimeoutError) as error:
        parser.exit(1, f"benchmark failed: {type(error).__name__}: {error}\n")
    _print_report(report)


if __name__ == "__main__":
    main()
