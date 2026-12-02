/**
 * Unit tests for the runtime fallback probe (Step 4): probeDecision() in
 * ondevice/profiling.js, fed SIMULATED completed-result samples. The old
 * probe measured the rate of stats posts (2 Hz, capped) - it could never
 * see real throughput and silently passed on machines running at 2-3 fps
 * because "fewer than 8 samples" made it return null forever. These tests
 * pin the corrected semantics: judged on completed results, retries while
 * undecidable, falls back when slow, stays when healthy.
 *
 * Run:  cd frontend && npx vitest run src/ondevice/probe.test.js
 */
import { describe, it, expect } from "vitest";
import { probeDecision, PROBE, webglInfo, SOFTWARE_RENDERER_HINTS }
  from "./profiling";

/** n completed results ending at time `end`, `ms` apart, e2e latency. */
function samples(n, end, ms, e2eMs = 60) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push({ t: end - i * ms, e2eMs });
  return out;
}

describe("probeDecision: completed-result throughput", () => {
  it("returns null while warming up (first result < WARMUP_MS ago)", () => {
    const s = samples(30, 5000, 33);              // session just started
    expect(probeDecision(s, 5000)).toBeNull();
  });

  it("healthy at ~30 results/s (33ms apart): no fallback", () => {
    const s = samples(300, 30000, 33);
    const d = probeDecision(s, 30000);
    expect(d).not.toBeNull();
    expect(d.healthy).toBe(true);
    expect(d.fps).toBeGreaterThanOrEqual(25);
  });

  it("SLOW results (~430ms apart = the 2.3 fps symptom): fallback", () => {
    // 15s of 430ms-apart results: throughput ~2.3/s << 12 threshold
    const s = samples(35, 30000, 430, 420);
    const d = probeDecision(s, 30000);
    expect(d).not.toBeNull();
    expect(d.healthy).toBe(false);
    expect(d.fps).toBeLessThan(12);
    expect(d.p50Ms).toBe(420);
  });

  it("null (not false) when fewer than MIN_SAMPLES in the window - probe retries", () => {
    // only 2 recent results after warm-up: undecidable, must NOT decide
    const s = samples(2, 30000, 400);
    expect(probeDecision(s, 30000)).toBeNull();
  });

  it("stalled (no result for STALL_MS): immediate fallback", () => {
    const s = samples(300, 30000, 33);
    const d = probeDecision(s, 30000 + PROBE.STALL_MS + 100);
    expect(d).not.toBeNull();
    expect(d.healthy).toBe(false);
    expect(d.reason).toBe("stalled");
  });

  it("judges the RECENT window only: a slow start recovers to healthy", () => {
    // 0-10s: 430ms apart (2.3 fps); 10-30s: 33ms apart (30 fps).
    // The first 10s must not poison the verdict forever.
    const end = 30000;
    const slow = [];
    for (let t = 1000; t <= 10000; t += 430) slow.push({ t, e2eMs: 420 });
    const fast = [];
    for (let t = 10100; t <= end; t += 33) fast.push({ t, e2eMs: 60 });
    const d = probeDecision([...slow, ...fast], end);
    expect(d).not.toBeNull();
    expect(d.healthy).toBe(true);
  });

  it("threshold is exactly PROBE.THRESHOLD_FPS (12)", () => {
    // 12 fps => 83.3ms apart: healthy (>= threshold)
    const s = samples(200, 30000, 83.3);
    expect(probeDecision(s, 30000).healthy).toBe(true);
    // 11 fps => 90.9ms apart: unhealthy
    const s2 = samples(200, 30000, 90.9);
    expect(probeDecision(s2, 30000).healthy).toBe(false);
  });

  it("empty samples: null (never a false fallback)", () => {
    expect(probeDecision([], 30000)).toBeNull();
    expect(probeDecision(null, 30000)).toBeNull();
  });
});

describe("webglInfo: actual-backend detection", () => {
  it("flags the known software renderer strings", () => {
    // pure check of the hint list used by webglInfo().software
    const isSoft = (r) => SOFTWARE_RENDERER_HINTS.some((h) =>
      r.toLowerCase().includes(h));
    expect(isSoft("ANGLE (SwiftShader)")).toBe(true);
    expect(isSoft("llvmpipe (LLVM 15, 256 bits)")).toBe(true);
    expect(isSoft("Software Adapter")).toBe(true);
    expect(isSoft("Microsoft Basic Render Driver")).toBe(true);
    expect(isSoft("ANGLE (Intel, Intel(R) UHD Graphics 630)")).toBe(false);
    expect(isSoft("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)")).toBe(false);
  });

  it("webglInfo returns a structured result (node: no OffscreenCanvas -> error path)", () => {
    const info = webglInfo();   // in Node there is no OffscreenCanvas
    expect(info).not.toBeNull();
    expect(typeof info.webgl2).toBe("boolean");
  });
});
