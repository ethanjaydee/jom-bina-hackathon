import pytest

import profiling


def test_rolling_stage_percentiles_and_rtt(monkeypatch):
    clock = [100.0]
    monkeypatch.setattr(profiling.time, "perf_counter", lambda: clock[0])
    monkeypatch.setattr(profiling, "ENABLED", True)
    profiling.reset()

    for duration in (1, 2, 3, 4, 5):
        profiling.record("holistic", duration)
        profiling.record("websocket_ping_rtt_ms", duration * 2)

    stats = profiling.stats(queue_depth=1, dropped_total=2)
    holistic = stats["stages"]["holistic"]
    assert holistic == {
        "count": 5,
        "avg_ms": 3.0,
        "p50_ms": 3.0,
        "p95_ms": 5.0,
        "p99_ms": 5.0,
        "max_ms": 5.0,
    }
    assert stats["websocket_ping_rtt_ms"]["p95_ms"] == 10.0
    assert stats["queue_depth"] == 1
    assert stats["frames_dropped_latest_wins"]["total"] == 2


def test_profiler_discards_samples_outside_rolling_window(monkeypatch):
    clock = [0.0]
    monkeypatch.setattr(profiling.time, "perf_counter", lambda: clock[0])
    monkeypatch.setattr(profiling, "WINDOW_SECONDS", 10)
    monkeypatch.setattr(profiling, "ENABLED", True)
    profiling.reset()

    profiling.record("holistic", 1)
    clock[0] = 20.0
    profiling.record("holistic", 2)

    assert profiling.stats()["stages"]["holistic"]["count"] == 1
    assert profiling.stats()["stages"]["holistic"]["avg_ms"] == 2.0


def test_inter_result_stalls_are_attributed_to_slowest_stage(monkeypatch):
    clock = [100.0]
    monkeypatch.setattr(profiling.time, "perf_counter", lambda: clock[0])
    monkeypatch.setattr(profiling, "ENABLED", True)
    profiling.reset()

    with profiling.frame_scope():
        profiling.record("holistic", 40)
        profiling.frame_done()
    profiling.record("response_ws_send", 180)
    profiling.attribute_after_result("response_ws_send", 180)

    clock[0] += 0.2
    with profiling.frame_scope():
        profiling.record("holistic", 40)
        profiling.record("feature_build", 5)
        profiling.frame_done()

    stats = profiling.stats()
    assert stats["inter_result_intervals"]["count"] == 1
    assert stats["inter_result_intervals"]["histogram_ms"]["150-250ms"] == 1
    assert stats["stalls"]["count"] == 1
    assert stats["stalls"]["slowest_stage_counts"] == {"response_ws_send": 1}
    assert stats["stalls"]["events"][0]["unattributed_ms"] == pytest.approx(15.0)


def test_profiling_can_be_disabled(monkeypatch):
    monkeypatch.setattr(profiling, "ENABLED", False)
    profiling.reset()
    profiling.record("holistic", 1)
    profiling.frame_done()
    assert profiling.stats() == {"enabled": False}


def test_cpu_snapshot_reports_process_and_cgroup_usage(monkeypatch):
    process_cpu = [2.0]
    cgroup_usage = [1_000_000]
    monkeypatch.setattr(profiling.time, "process_time", lambda: process_cpu[0])
    monkeypatch.setattr(
        profiling,
        "_read_cgroup_cpu",
        lambda: {
            "version": 2,
            "usage_usec": cgroup_usage[0],
            "nr_periods": 10,
            "nr_throttled": 2,
            "throttled_usec": 100,
            "quota_cpus": 0.5,
        },
    )
    profiling.reset()
    profiling._cpu_snapshot(100.0)

    process_cpu[0] += 0.5
    cgroup_usage[0] += 500_000
    snapshot = profiling._cpu_snapshot(101.0)
    assert snapshot["process_cpu_percent_cores"] == 50.0
    assert snapshot["cgroup"]["usage_percent_cores"] == 50.0
    assert snapshot["cgroup"]["usage_percent_of_quota"] == 100.0
    assert snapshot["cgroup"]["nr_throttled"] == 2
