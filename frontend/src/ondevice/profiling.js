/**
 * Stage profiler: rolling per-stage timings (avg + p95, last N samples),
 * environment facts, the ACTUAL WebGL backend truth, and the pure runtime
 * fallback-probe decision logic for the ?debug=1 overlay.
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
      out[stage] = summaryOf(this.samples[stage], this.counts[stage].n);
    }
    return out;
  }
}

/** avg + p95 of the last n ring samples (plain-array variant). */
export function summary(arr) {
  if (!arr || !arr.length) return { avgMs: 0, p95Ms: 0, n: 0 };
  return summaryOf(arr, arr.length);
}

function summaryOf(arr, n) {
  const len = Math.min(n, arr.length);
  const copy = Array.prototype.slice.call(arr, 0, len).sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < len; i++) sum += copy[i];
  return {
    avgMs: +(sum / Math.max(len, 1)).toFixed(2),
    p95Ms: +copy[Math.min(len - 1, Math.floor(len * 0.95))].toFixed(2),
    n,
  };
}

/** Environment facts for the debug overlay: crossOriginIsolated, SAB,
 * WASM SIMD, threads, document visibility. */
export function envFacts() {
  const facts = {
    crossOriginIsolated: typeof crossOriginIsolated !== "undefined" ? crossOriginIsolated : false,
    sharedArrayBuffer: typeof SharedArrayBuffer !== "undefined",
    hardwareConcurrency: navigator.hardwareConcurrency || null,
    visibilityState: typeof document !== "undefined" && document.visibilityState
      ? document.visibilityState : null,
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

/** Renderer strings that mean the "GPU" is actually software rasterization:
 * a GPU-delegate MediaPipe pipeline on top of one of these runs at a
 * fraction of hardware speed (the 2-3 fps symptom). */
export const SOFTWARE_RENDERER_HINTS = [
  "swiftshader", "llvmpipe", "software", "basic render", "microsoft basic",
];

/** ACTUAL graphics backend, not the requested one: create an OffscreenCanvas
 * WebGL context and read WEBGL_debug_renderer_info. Safe to call in a Web
 * Worker (OffscreenCanvas + WebGL are worker-capable). */
export function webglInfo() {
  const info = {
    webgl2: null, renderer: null, vendor: null, version: null, software: null,
  };
  if (typeof OffscreenCanvas === "undefined") {
    info.webgl2 = false;
    info.error = "OffscreenCanvas unavailable";
    return info;
  }
  let gl = null;
  try {
    gl = new OffscreenCanvas(2, 2).getContext("webgl2");
  } catch (e) {
    info.error = String(e && e.message || e);
  }
  if (!gl) {
    info.webgl2 = false;
    return info;
  }
  info.webgl2 = true;
  try {
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    info.renderer = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    info.vendor = dbg
      ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL))
      : String(gl.getParameter(gl.VENDOR));
    info.version = String(gl.getParameter(gl.VERSION));
    const r = (info.renderer || "").toLowerCase();
    info.software = SOFTWARE_RENDERER_HINTS.some((h) => r.includes(h));
  } catch (e) {
    info.error = String(e && e.message || e);
  }
  try {
    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
  } catch { /* best effort */ }
  return info;
}

// ---- runtime fallback probe (pure logic, unit-tested) ---------------------

export const PROBE = {
  WARMUP_MS: 4000,      // discard results before this much session time
  WINDOW_MS: 3000,      // judge throughput over the most recent window
  THRESHOLD_FPS: 12,    // below this: fall back to the server path
  MIN_SAMPLES: 3,       // need at least this many results in the window
  STALL_MS: 2500,       // no completed result for this long = stalled
};

/**
 * Decide whether the on-device pipeline is fast enough to keep, from
 * COMPLETED-RESULT samples (not camera frames, not posted frames).
 * samples: [{t: performance.now() at result receipt, e2eMs: capture->result
 * latency}] in arrival order. Returns null while measuring, else
 * {healthy, fps, p50Ms, reason?}.
 */
export function probeDecision(samples, nowMs, opts = {}) {
  const o = { ...PROBE, ...opts };
  if (!samples || !samples.length) return null;
  const first = samples[0];
  const last = samples[samples.length - 1];
  if (nowMs - first.t < o.WARMUP_MS) return null;          // still warming up
  if (nowMs - last.t > o.STALL_MS) {
    return { healthy: false, fps: 0, p50Ms: 0, reason: "stalled" };
  }
  const win = samples.filter((s) => nowMs - s.t <= o.WINDOW_MS);
  if (win.length < o.MIN_SAMPLES) return null;             // not enough data
  const spanS = Math.max((nowMs - win[0].t) / 1000, 0.5);
  const fps = +(win.length / spanS).toFixed(1);
  const e2e = win.map((s) => s.e2eMs).sort((a, b) => a - b);
  const p50Ms = Math.round(e2e[Math.floor(e2e.length / 2)]);
  return { healthy: fps >= o.THRESHOLD_FPS, fps, p50Ms };
}

// ---- overlay/console table builder -----------------------------------------

/** Flatten the debugStats snapshot into the overlay table rows + env meta.
 * Shared by DebugOverlay.jsx and the console.table dump so the user can
 * paste back exactly what the overlay shows. */
export function debugTables(s) {
  if (!s) return null;
  const stage = (group, label, m) => (m && m.n ? {
    group, stage: label, avgMs: m.avgMs, p95Ms: m.p95Ms, n: m.n,
  } : null);
  const stages = [
    stage("main", "video frame callback interval", s.main && s.main.vfcInterval),
    stage("main", "createImageBitmap", s.main && s.main.bitmap),
    stage("main", "capture+postMessage", s.main && s.main.post),
    stage("worker", "queue wait (postMessage->detect)", s.worker && s.worker.queueWait),
    stage("worker", "blit VideoFrame->canvas", s.worker && s.worker.blit),
    stage("worker", "MediaPipe Holistic detect", s.worker && s.worker.holistic),
    stage("worker", "258-row + overlay build", s.worker && s.worker.features),
    stage("worker", "ONNX + gloss logic", s.worker && s.worker.onnxGloss),
    stage("worker", "result postMessage", s.worker && s.worker.postResult),
    stage("e2e", "capture -> overlay result", s.e2e),
  ].filter(Boolean);
  const m = s.main || {};
  const w = s.worker || {};
  const gl = s.gl || {};
  const env = {
    fps: w.fps != null ? +w.fps.toFixed(1) : null,
    onnxRunsPerSec: w.onnxRunsPerSec,
    framesProcessed: w.frames,
    framesDroppedWorkerBusy: m.dropped || 0,
    workerBusyPct: w.busyPct != null ? Math.round(w.busyPct) : null,
    delegateRequested: s.landmarkerRequested,
    delegateActual: s.landmarkerDelegate,
    lmCandidates: s.lmReport
      ? s.lmReport.map((c) => `${c.engine}=${c.msPerRun}ms`).join(" ")
      : null,
    chosenEP: s.chosenEP
      ? `bim=${s.chosenEP.bim} asl=${s.chosenEP.asl} spell=${s.chosenEP.spell}`
      : null,
    COI: s.env && s.env.crossOriginIsolated,
    SAB: s.env && s.env.sharedArrayBuffer,
    SIMD: s.env && s.env.wasmSimd,
    threads: s.env && s.env.hardwareConcurrency,
    visibility: s.env && s.env.visibilityState,
    webgl2: gl.webgl2,
    GLRenderer: gl.renderer,
    GLSoftware: gl.software,
  };
  return { stages, env };
}
