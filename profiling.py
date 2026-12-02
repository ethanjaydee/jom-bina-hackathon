"""Lightweight per-stage timing for the live pipelines.

Enabled by ISYARATKU_PROFILE=1 (any non-empty value except "0"/"false").
Zero overhead when disabled: enabled is a plain bool read once at import
and every profiler branch checks it before doing any work.

Usage:
    import profiling
    prof = profiling.start("stage_name")     # t0 handle (None when disabled)
    ...
    profiling.stop(prof, "stage_name")        # records dt under that stage

    profiling.stage("resize")                 # inline: time one expression
    profiling.report()                        # avg/p95 ms table + wall fps
    profiling.reset()                         # clear accumulators

Stages accumulate (name -> [durations_ms]) per process; the report prints
count, average, p95 and max per stage plus the total loop fps (frames /
elapsed). Thread-safe: a plain lock guards the dict (timing sections are
short and never re-enter themselves).
"""
import os
import threading
import time

ENABLED = os.getenv("ISYARATKU_PROFILE", "").strip().lower() not in ("", "0", "false", "no")

_lock = threading.Lock()
_stages = {}          # name -> [durations in ms]
_frames = 0           # completed loop frames (the caller marks one per loop)
_t0_wall = None


def start(name):
    """Begin a timing section. Returns the t0 handle (or None when off)."""
    if not ENABLED:
        return None
    return (name, time.perf_counter())


def stop(handle, name=None):
    """End a timing section started by start(); records dt ms under name.

    `name` is only needed when the label differs from the start call's -
    the handle already carries it, so stop(prof) is the normal form."""
    if not ENABLED or handle is None:
        return
    stage = name or handle[0]
    dt = (time.perf_counter() - handle[1]) * 1000.0
    with _lock:
        _stages.setdefault(stage, []).append(dt)


def stage(name, fn):
    """Time one callable inline: profiling.stage("holistic", detect, ...)."""
    if not ENABLED:
        return fn()
    t0 = time.perf_counter()
    try:
        return fn()
    finally:
        dt = (time.perf_counter() - t0) * 1000.0
        with _lock:
            _stages.setdefault(name, []).append(dt)


def frame_done():
    """Mark one completed pipeline loop (drives the report's fps line)."""
    if not ENABLED:
        return
    global _frames, _t0_wall
    with _lock:
        if _t0_wall is None:
            _t0_wall = time.perf_counter()
        _frames += 1


def reset():
    """Clear all accumulators (fresh measurement window)."""
    global _frames, _t0_wall
    with _lock:
        _stages.clear()
        _frames = 0
        _t0_wall = None


def _pct(sorted_vals, p):
    """p-th percentile (nearest-rank) of an already-sorted list."""
    if not sorted_vals:
        return 0.0
    k = max(0, min(len(sorted_vals) - 1, int(round(p / 100.0 * (len(sorted_vals) - 1)))))
    return sorted_vals[k]


def stats():
    """Snapshot {stage: {count, avg_ms, p95_ms, max_ms}} (+ fps key)."""
    with _lock:
        out = {}
        for name, vals in _stages.items():
            sv = sorted(vals)
            out[name] = {
                "count": len(sv),
                "avg_ms": round(sum(sv) / len(sv), 2),
                "p95_ms": round(_pct(sv, 95), 2),
                "max_ms": round(sv[-1], 2),
            }
        elapsed = (time.perf_counter() - _t0_wall) if (_t0_wall and _frames) else 0.0
        out["fps"] = round(_frames / elapsed, 1) if elapsed > 0 else 0.0
        out["frames"] = _frames
        return out


def report(label="PROFILE"):
    """Print the avg/p95 table and return the stats dict (empty when off)."""
    if not ENABLED:
        return {}
    s = stats()
    stages = {k: v for k, v in s.items() if k not in ("fps", "frames")}
    if not stages:
        return s
    print(f"\n=== {label} ({s['frames']} frames, {s['fps']} fps) ===")
    print(f"{'stage':<24}{'n':>6}{'avg ms':>10}{'p95 ms':>10}{'max ms':>10}")
    for name in sorted(stages):
        v = stages[name]
        print(f"{name:<24}{v['count']:>6}{v['avg_ms']:>10.2f}"
              f"{v['p95_ms']:>10.2f}{v['max_ms']:>10.2f}")
    total_avg = sum(v["avg_ms"] for v in stages.values())
    print(f"{'(sum of stage avgs)':<24}{'':>6}{total_avg:>10.2f}")
    return s
