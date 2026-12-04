"""Bounded, low-overhead runtime profiling for the server pipeline."""

from collections import defaultdict, deque
from contextlib import contextmanager
from contextvars import ContextVar
import math
import os
from pathlib import Path
import threading
import time


WINDOW_SECONDS = 90
MAX_SAMPLES = 6000
STALL_THRESHOLD_MS = 150.0
ENABLED = os.getenv("ISYARATKU_PROFILE", "1").strip().lower() not in {
    "0",
    "false",
    "no",
    "off",
}

_lock = threading.RLock()
_samples = defaultdict(lambda: deque(maxlen=MAX_SAMPLES))
_counter_events = defaultdict(lambda: deque(maxlen=MAX_SAMPLES))
_counter_totals = defaultdict(int)
_stalls = deque(maxlen=1000)
_frame_events = deque(maxlen=MAX_SAMPLES)
_post_result_stages = {}
_frame_stages = ContextVar("profile_frame_stages", default=None)
_ATTRIBUTION_EXCLUDED_STAGES = {"ws_frame_total", "holistic"}
_last_frame_at = None
_frame_count = 0
_process_cpu_last = None
_cgroup_cpu_last = None


def _append_sample_locked(name, value, timestamp):
    _samples[name].append((timestamp, value))


def start(name):
    if not ENABLED:
        return None
    return name, time.perf_counter()


def stop(token):
    if token is None:
        return None
    name, started = token
    elapsed_ms = (time.perf_counter() - started) * 1000.0
    record(name, elapsed_ms)
    return elapsed_ms


def record(name, value_ms):
    if not ENABLED:
        return
    value = float(value_ms)
    if not math.isfinite(value) or value < 0:
        return
    now = time.perf_counter()
    with _lock:
        _append_sample_locked(name, value, now)
        stages = _frame_stages.get()
        if stages is not None:
            stages[name] = stages.get(name, 0.0) + value


def increment(name, amount=1):
    if not ENABLED:
        return
    value = int(amount)
    if value <= 0:
        return
    now = time.perf_counter()
    with _lock:
        _counter_totals[name] += value
        _counter_events[name].append((now, value))


def attribute_after_result(name, value_ms):
    """Associate response work with the gap before the next completed result."""
    if not ENABLED:
        return
    value = float(value_ms)
    if not math.isfinite(value) or value < 0:
        return
    with _lock:
        _post_result_stages[name] = _post_result_stages.get(name, 0.0) + value


@contextmanager
def frame_scope():
    if not ENABLED:
        yield None
        return
    stages = {}
    token = _frame_stages.set(stages)
    try:
        yield stages
    finally:
        _frame_stages.reset(token)


def frame_done(now=None):
    """Record a completed result and attribute long inter-result gaps."""
    global _last_frame_at, _frame_count
    if not ENABLED:
        return
    completed_at = time.perf_counter() if now is None else float(now)
    stages = _frame_stages.get() or {}
    with _lock:
        _frame_count += 1
        _frame_events.append(completed_at)
        if _last_frame_at is not None:
            interval_ms = max(0.0, (completed_at - _last_frame_at) * 1000.0)
            _append_sample_locked(
                "server_result_interval_ms", interval_ms, completed_at
            )
            if interval_ms > STALL_THRESHOLD_MS:
                attribution = dict(_post_result_stages)
                for name, duration in stages.items():
                    if name not in _ATTRIBUTION_EXCLUDED_STAGES:
                        attribution[name] = (
                            attribution.get(name, 0.0) + duration
                        )
                slowest_stage = (
                    max(attribution, key=attribution.get)
                    if attribution
                    else "unattributed"
                )
                stage_ms = attribution.get(slowest_stage, 0.0)
                _stalls.append(
                    {
                        "timestamp": completed_at,
                        "duration_ms": interval_ms,
                        "slowest_stage": slowest_stage,
                        "stage_ms": stage_ms,
                        "unattributed_ms": max(
                            interval_ms - sum(attribution.values()), 0.0
                        ),
                    }
                )
        _post_result_stages.clear()
        _last_frame_at = completed_at


def _percentile(values, percentile):
    if not values:
        return None
    ordered = sorted(values)
    index = max(0, min(len(ordered) - 1, math.ceil(percentile * len(ordered)) - 1))
    return ordered[index]


def _summary(values):
    if not values:
        return {
            "count": 0,
            "avg_ms": None,
            "p50_ms": None,
            "p95_ms": None,
            "p99_ms": None,
            "max_ms": None,
        }
    return {
        "count": len(values),
        "avg_ms": sum(values) / len(values),
        "p50_ms": _percentile(values, 0.50),
        "p95_ms": _percentile(values, 0.95),
        "p99_ms": _percentile(values, 0.99),
        "max_ms": max(values),
    }


def _read_key_values(path):
    try:
        lines = Path(path).read_text(encoding="utf-8").splitlines()
    except (OSError, UnicodeError):
        return None
    result = {}
    for line in lines:
        parts = line.split()
        if len(parts) == 2:
            try:
                result[parts[0]] = int(parts[1])
            except ValueError:
                continue
    return result


def _read_cgroup_cpu():
    v2_stat = _read_key_values("/sys/fs/cgroup/cpu.stat")
    if v2_stat is not None and "usage_usec" in v2_stat:
        quota = None
        try:
            quota_text, period_text = Path("/sys/fs/cgroup/cpu.max").read_text(
                encoding="utf-8"
            ).split()
            if quota_text != "max":
                quota = int(quota_text) / int(period_text)
        except (OSError, ValueError, ZeroDivisionError):
            pass
        return {
            "version": 2,
            "usage_usec": v2_stat.get("usage_usec"),
            "nr_periods": v2_stat.get("nr_periods"),
            "nr_throttled": v2_stat.get("nr_throttled"),
            "throttled_usec": v2_stat.get("throttled_usec"),
            "quota_cpus": quota,
        }

    v1_stat = _read_key_values("/sys/fs/cgroup/cpu/cpu.stat")
    if v1_stat is None:
        return None
    usage_usec = None
    try:
        usage_usec = int(
            Path("/sys/fs/cgroup/cpuacct/cpuacct.usage").read_text(
                encoding="utf-8"
            ).strip()
        ) // 1000
    except (OSError, ValueError):
        pass
    quota = None
    try:
        quota_value = int(
            Path("/sys/fs/cgroup/cpu/cpu.cfs_quota_us").read_text(
                encoding="utf-8"
            ).strip()
        )
        period_value = int(
            Path("/sys/fs/cgroup/cpu/cpu.cfs_period_us").read_text(
                encoding="utf-8"
            ).strip()
        )
        if quota_value > 0 and period_value > 0:
            quota = quota_value / period_value
    except (OSError, ValueError, ZeroDivisionError):
        pass
    return {
        "version": 1,
        "usage_usec": usage_usec,
        "nr_periods": v1_stat.get("nr_periods"),
        "nr_throttled": v1_stat.get("nr_throttled"),
        "throttled_usec": (
            v1_stat.get("throttled_time", 0) // 1000
            if "throttled_time" in v1_stat
            else None
        ),
        "quota_cpus": quota,
    }


def _cpu_snapshot(now):
    global _process_cpu_last, _cgroup_cpu_last
    process_cpu = time.process_time()
    process_percent = None
    cgroup = _read_cgroup_cpu()
    cgroup_usage_percent = None
    cgroup_quota_percent = None
    with _lock:
        if _process_cpu_last is not None:
            previous_wall, previous_cpu = _process_cpu_last
            elapsed = now - previous_wall
            if elapsed > 0:
                process_percent = max(0.0, (process_cpu - previous_cpu) / elapsed * 100)
        _process_cpu_last = (now, process_cpu)
        if cgroup and cgroup.get("usage_usec") is not None:
            if _cgroup_cpu_last is not None:
                previous_wall, previous_usage = _cgroup_cpu_last
                elapsed = now - previous_wall
                if elapsed > 0:
                    cgroup_usage_percent = max(
                        0.0,
                        (cgroup["usage_usec"] - previous_usage)
                        / (elapsed * 1000000.0)
                        * 100.0,
                    )
                    quota = cgroup.get("quota_cpus")
                    if quota:
                        cgroup_quota_percent = cgroup_usage_percent / quota
            _cgroup_cpu_last = (now, cgroup["usage_usec"])
    if cgroup is not None:
        cgroup["usage_percent_cores"] = cgroup_usage_percent
        cgroup["usage_percent_of_quota"] = cgroup_quota_percent
    return {
        "process_cpu_seconds_total": process_cpu,
        "process_cpu_percent_cores": process_percent,
        "cgroup": cgroup,
    }


def stats(queue_depth=None, dropped_total=None):
    if not ENABLED:
        return {"enabled": False}
    now = time.perf_counter()
    cutoff = now - WINDOW_SECONDS
    with _lock:
        stage_values = {
            name: [value for timestamp, value in samples if timestamp >= cutoff]
            for name, samples in _samples.items()
        }
        counter_window = {
            name: sum(value for timestamp, value in events if timestamp >= cutoff)
            for name, events in _counter_events.items()
        }
        counter_totals = dict(_counter_totals)
        stalls = [dict(stall) for stall in _stalls if stall["timestamp"] >= cutoff]
        frames_completed_window = sum(
            1 for timestamp in _frame_events if timestamp >= cutoff
        )
        frame_count = _frame_count
        interval_values = stage_values.get("server_result_interval_ms", [])

    stage_summaries = {
        name: _summary(values)
        for name, values in stage_values.items()
        if values
    }
    intervals = interval_values
    fps_samples = [1000.0 / interval for interval in intervals if interval > 0]
    histogram = {
        "0-33ms": 0,
        "33-50ms": 0,
        "50-100ms": 0,
        "100-150ms": 0,
        "150-250ms": 0,
        "250-500ms": 0,
        ">500ms": 0,
    }
    for interval in intervals:
        if interval < 33:
            histogram["0-33ms"] += 1
        elif interval < 50:
            histogram["33-50ms"] += 1
        elif interval < 100:
            histogram["50-100ms"] += 1
        elif interval < 150:
            histogram["100-150ms"] += 1
        elif interval < 250:
            histogram["150-250ms"] += 1
        elif interval < 500:
            histogram["250-500ms"] += 1
        else:
            histogram[">500ms"] += 1

    stall_durations = [stall["duration_ms"] for stall in stalls]
    stall_stages = {}
    for stall in stalls:
        stage = stall["slowest_stage"]
        stall_stages[stage] = stall_stages.get(stage, 0) + 1
    frames_per_second = (
        len(intervals) * 1000.0 / sum(intervals) if intervals and sum(intervals) else 0
    )
    return {
        "enabled": True,
        "window_seconds": WINDOW_SECONDS,
        "stages": stage_summaries,
        "frames_completed": frames_completed_window,
        "frames_completed_total": frame_count,
        "inter_result_intervals": {
            "count": len(intervals),
            "histogram_ms": histogram,
            "fps_avg": frames_per_second,
            "fps_p5": _percentile(fps_samples, 0.05),
            "fps_p50": _percentile(fps_samples, 0.50),
        },
        "stalls": {
            "count": len(stalls),
            "duration_ms": _summary(stall_durations),
            "slowest_stage_counts": stall_stages,
            "events": stalls,
        },
        "frames_dropped_latest_wins": {
            "window_count": counter_window.get("frames_dropped_latest_wins", 0),
            "total": dropped_total
            if dropped_total is not None
            else counter_totals.get("frames_dropped_latest_wins", 0),
        },
        "queue_depth": queue_depth,
        "websocket_ping_rtt_ms": stage_summaries.get(
            "websocket_ping_rtt_ms", _summary([])
        ),
        "cpu": _cpu_snapshot(now),
    }


def reset():
    global _last_frame_at, _frame_count, _process_cpu_last, _cgroup_cpu_last
    with _lock:
        _samples.clear()
        _counter_events.clear()
        _counter_totals.clear()
        _stalls.clear()
        _frame_events.clear()
        _post_result_stages.clear()
        _last_frame_at = None
        _frame_count = 0
        _process_cpu_last = None
        _cgroup_cpu_last = None
