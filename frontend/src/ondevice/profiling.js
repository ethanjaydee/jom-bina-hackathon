/**
 * Stage profiler: rolling per-stage timings (avg + p95, last N samples)
 * and environment facts for the ?debug=1 overlay.
 */

const WINDOW = 120;    // ~2-4s of samples at 30-60 fps

export class StageStats {
  constructor() {
    this.samples = {};     // stage -> Float32Array ring of ms
    this.counts = {};      // stage -> {n, idx, sum}
  }

  /** Record one stage duration (ms). */
  record(stage, ms) {
    let c = this.counts[stage];
    if (!c) {
      c = this.counts[stage] = { n: 0, idx: 0, sum: 0 };
      this.samples[stage] = new Float32Array(WINDOW);
    }
    const s = this.samples[stage];
    if (c.n < WINDOW) {
      s[c.n] = ms;
      c.sum += ms;
      c.n += 1;
    } else {
      c.sum -= s[c.idx];
      s[c.idx] = ms;
      c.sum += ms;
      c.idx = (c.idx + 1) % WINDOW;
    }
  }

  /** t = stats.start(); ... stats.stop("stage", t) */
  start() { return performance.now(); }
  stop(stage, t0) { this.record(stage, performance.now() - t0); }

  /** {stage: {avgMs, p95Ms, n}} for the overlay table. */
  table() {
    const out = {};
    for (const stage of Object.keys(this.counts)) {
      const c = this.counts[stage];
      const s = this.samples[stage];
      const n = Math.min(c.n, WINDOW);
      const copy = Array.from(s.subarray(0, n)).sort((a, b) => a - b);
      out[stage] = {
        avgMs: c.n ? c.sum / Math.min(c.n, WINDOW) : 0,
        p95Ms: copy.length ? copy[Math.min(copy.length - 1, Math.floor(copy.length * 0.95))] : 0,
        n: c.n,
      };
    }
    return out;
  }
}

/** Environment facts for the debug overlay: crossOriginIsolated, SAB,
 * WASM SIMD, threads. */
export function envFacts() {
  const facts = {
    crossOriginIsolated: typeof crossOriginIsolated !== "undefined" ? crossOriginIsolated : false,
    sharedArrayBuffer: typeof SharedArrayBuffer !== "undefined",
    hardwareConcurrency: navigator.hardwareConcurrency || null,
  };
  try {
    // WebAssembly.validate a SIMD module (v128.const) - the standard test
    facts.wasmSimd = WebAssembly.validate(new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0,
      10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
    ]));
  } catch {
    facts.wasmSimd = false;
  }
  return facts;
}
