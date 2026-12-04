import cv2

from tools.stream_bench import (
    DEFAULT_CLIP,
    _base_url,
    _cgroup_delta,
    _read_clip_frame,
    _websocket_url,
)


def test_stream_bench_urls_support_http_and_https():
    http = _base_url("localhost:8000/")
    https = _base_url("https://example.test")
    assert _websocket_url(http, "/ws/stream") == "ws://localhost:8000/ws/stream"
    assert _websocket_url(https, "/ws/ping") == "wss://example.test/ws/ping"


def test_stream_bench_reads_fixture_and_encodes_jpeg():
    assert DEFAULT_CLIP.is_file()
    capture = cv2.VideoCapture(str(DEFAULT_CLIP))
    try:
        jpeg = _read_clip_frame(capture)
    finally:
        capture.release()
    assert jpeg.startswith(b"\xff\xd8") and jpeg.endswith(b"\xff\xd9")


def test_cgroup_delta_includes_throttling_counters():
    delta = _cgroup_delta(
        {
            "version": 2,
            "usage_usec": 1000,
            "nr_periods": 10,
            "nr_throttled": 2,
            "throttled_usec": 200,
            "quota_cpus": 0.5,
        },
        {
            "version": 2,
            "usage_usec": 2500,
            "nr_periods": 25,
            "nr_throttled": 7,
            "throttled_usec": 800,
            "quota_cpus": 0.5,
        },
    )
    assert delta == {
        "usage_usec": 1500,
        "nr_periods": 15,
        "nr_throttled": 5,
        "throttled_usec": 600,
        "quota_cpus": 0.5,
        "version": 2,
    }
