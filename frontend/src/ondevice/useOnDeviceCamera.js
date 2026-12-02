/**
 * useOnDeviceCamera: the on-device recognition loop for /demo.
 *
 * ARCHITECTURE: the main thread ONLY captures frames and draws. MediaPipe
 * + ONNX inference live in a Web Worker (recognizer.worker.js):
 *   video (UNMIRRORED, 640x480 4:3, rVFC-driven)
 *     -> new VideoFrame(video) at 256x192-equivalent scale (transferable)
 *     -> worker [latest-frame-wins: busy worker drops frames, never queues]
 *        -> MediaPipe engine (chosen by load-time real-frame benchmark)
 *        -> (258,) row (preallocated in the worker)
 *        -> recognizer (cadence: ONNX every 3rd frame, hands visible)
 *        -> ONNX (WASM per measured benchmark)
 *     <- landmarks overlay + events + stats (2 Hz)
 *
 * Per-frame instrumentation (Step 1): rVFC callback interval,
 * createImageBitmap fallback time, postMessage time, frames dropped while
 * the worker was busy, and end-to-end latency (capture -> result receipt)
 * - all in debugStats (window.__isyaratku) for the ?debug=1 overlay.
 *
 * Runtime fallback probe (Step 4): judged on COMPLETED-RESULT throughput
 * (frames the worker finished and returned, not camera frames or posted
 * frames) plus p50 end-to-end latency, via the pure probeDecision() in
 * profiling.js. Retries (probe again after warm-up) instead of deciding
 * once; the decision is unit-tested with simulated slow results.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { probeDecision, debugTables } from "./profiling";

const CAM_W = 640;
const CAM_H = 480;

/** Shared debug state (also exposed as window.__isyaratku). */
export const debugStats = {
  enabled: false,
  stages: {},                 // {landmarks, features, onnxGloss, ...}
  main: {},                   // {vfcInterval, bitmap, post, dropped}
  worker: {},                 // {queueWait, blit, holistic, features, onnxGloss, postResult, fps, ...}
  e2e: null,                  // {avgMs, p95Ms, n} capture->overlay result
  env: null,
  gl: null,                   // actual WebGL backend truth
  landmarkerDelegate: null,   // ACTUAL (initialised) delegate
  landmarkerRequested: null,  // requested delegate (GPU unless cached)
  lmReport: null,
  epReport: null,
  chosenEP: null,
  onnxRunsPerSec: 0,
  frames: 0,
  fps: 0,
  firstFps: [],
  resultSamples: [],          // [{t, e2eMs}] completed results (probe input)
  frozenAtMs: null,
};
if (typeof window !== "undefined") {
  window.__isyaratku = debugStats;
}

export default function useOnDeviceCamera(onEvent) {
  const videoRef = useRef(null);
  const runningRef = useRef(false);
  const vfcIdRef = useRef(null);
  const rafRef = useRef(null);
  const streamRef = useRef(null);
  const workerRef = useRef(null);
  const busyRef = useRef(false);        // worker round-trip in flight
  const sentAtRef = useRef(0);          // main-thread clock at frame send
  const lastTsRef = useRef(0);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;
  // main-thread perf rings (push via helper, capped at 120)
  const perfRef = useRef({
    vfc: [],           // rVFC callback interval (ms)
    bitmap: [],        // createImageBitmap fallback time (ms)
    post: [],          // VideoFrame construction + postMessage (ms)
    dropped: 0,        // frames skipped because the worker was busy
    lastVfcAt: 0,
  });

  const [status, setStatus] = useState("idle"); // idle|loading|live|error
  const [backend, setBackend] = useState(null);
  const [perf, setPerf] = useState(null);       // {fps, latencyMs}
  const statsRef = useRef({ startedAt: 0, frames: 0, lastAt: 0 });
  const workerInitErrorRef = useRef(null);      // worker-side init failures
  const probeRetryRef = useRef(null);           // next scheduled probe time

  const pushRing = (arr, v) => {
    arr.push(v);
    if (arr.length > 120) arr.shift();
  };

  const start = useCallback(async () => {
    if (runningRef.current) return;
    debugStats.enabled = new URLSearchParams(window.location.search).get("debug") === "1";
    setStatus("loading");
    try {
      // 1. camera first (permission prompt before model download)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: CAM_W },
          height: { ideal: CAM_H },       // 4:3 - matches the training data
          frameRate: { ideal: 60, min: 30 },
        },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (!v) return;
      v.srcObject = stream;
      await v.play().catch(() => {});

      // 2. the recognition worker (loads models, benchmarks engines/EPs).
      // Bounded wait: a worker that fails to come up (module error, OOM)
      // rejects so start()'s catch falls back to the server path instead of
      // hanging the camera button forever.
      const worker = new Worker(
        new URL("./recognizer.worker.js", import.meta.url),
        { type: "module" });
      workerRef.current = worker;
      const ready = await new Promise((resolve, reject) => {
        // generous cold-start budget: first load downloads ~32 MB of models
        // AND benchmarks 3 landmark engines + 2 EPs x 3 ONNX models
        // (measured: the benchmark alone can take ~100s on a mid laptop)
        const timeout = setTimeout(() => {
          cleanup();
          reject(new Error("on-device worker init timeout"));
        }, 300000);
        const onReady = (e) => {
          if (e.data && e.data.type === "ready") {
            cleanup();
            worker.onmessage = (ev) => handleWorkerMessage(ev.data);
            resolve(e.data);
          }
          if (e.data && e.data.type === "initError") {
            cleanup();
            reject(new Error(e.data.error));
          }
        };
        const onError = (e) => {
          cleanup();
          reject(new Error(e.message || "on-device worker failed"));
        };
        const cleanup = () => {
          clearTimeout(timeout);
          worker.removeEventListener("message", onReady);
          worker.removeEventListener("error", onError);
        };
        worker.addEventListener("message", onReady);
        worker.addEventListener("error", onError);
        worker.postMessage({ type: "init", debug: debugStats.enabled });
      });
      debugStats.readyReceived = true;        // worker init completed
      debugStats.landmarkerDelegate = ready.landmarkerDelegate;
      debugStats.landmarkerRequested = ready.landmarkerRequested;
      debugStats.lmReport = ready.landmarkerReport;
      debugStats.epReport = ready.epReport;
      debugStats.chosenEP = ready.chosenEP;
      debugStats.gl = ready.gl;
      debugStats.env = ready.env;
      setBackend(ready.chosenEP ? ready.chosenEP.bim : null);

      runningRef.current = true;
      statsRef.current = { startedAt: 0, frames: 0, lastAt: 0 };
      debugStats.firstFps = [];
      debugStats.resultSamples = [];
      perfRef.current = { vfc: [], bitmap: [], post: [], dropped: 0, lastVfcAt: 0 };
      probeRetryRef.current = performance.now() + 2500;   // first probe attempt
      setStatus("live");
      driveLoop(v);
    } catch (e) {
      setStatus("error");
      throw e;
    }
  }, []);

  /** Worker messages: landmarks (every frame), events, stats (2 Hz). */
  const handleWorkerMessage = useCallback((msg) => {
    if (!msg) return;
    if (msg.type === "landmarks") {
      busyRef.current = false;      // worker finished this frame's round-trip
      // end-to-end latency, all main-thread clock: VideoFrame construction
      // -> result receipt (worker timestamps use a different time origin)
      if (sentAtRef.current) {
        const now = performance.now();
        debugStats.resultSamples.push({ t: now, e2eMs: now - sentAtRef.current });
        if (debugStats.resultSamples.length > 240) debugStats.resultSamples.shift();
        sentAtRef.current = 0;
      }
      onEventRef.current && onEventRef.current({ type: "landmarks", landmarks: msg.landmarks });
    } else if (msg.type === "event") {
      onEventRef.current && onEventRef.current(msg.event);
    } else if (msg.type === "stats") {
      debugStats.stages = {
        landmarks: msg.landmarks,
        features: msg.features,
        onnxGloss: msg.onnxGloss,
      };
      debugStats.worker = {
        queueWait: msg.queueWait,
        blit: msg.blit,
        holistic: msg.landmarks,
        features: msg.features,
        onnxGloss: msg.onnxGloss,
        postResult: msg.postResult,
        fps: msg.fps,
        onnxRunsPerSec: msg.onnxRunsPerSec,
        frames: msg.frames,
        dropped: msg.dropped,
        busyPct: msg.busyPct,
        engine: msg.engine,
      };
      debugStats.frames = msg.frames;
      debugStats.fps = msg.fps;
      debugStats.onnxRunsPerSec = msg.onnxRunsPerSec;
      debugStats.firstFps.push(msg.fps);
      const p = perfRef.current;
      debugStats.main = {
        vfcInterval: ringSummary(p.vfc),
        bitmap: ringSummary(p.bitmap),
        post: ringSummary(p.post),
        dropped: p.dropped,
      };
      debugStats.e2e = ringSummary(debugStats.resultSamples.map((r) => r.e2eMs));
      if (debugStats.enabled) dumpTablesOnceInAWhile();
      setPerf({ fps: Math.round(msg.fps), latencyMs: Math.round(debugStats.e2e ? debugStats.e2e.avgMs : 0) });
    } else if (msg.type === "spellCommit") {
      onEventRef.current && onEventRef.current({ type: "spellCommit", word: msg.word });
    } else if (msg.type === "delegateSwitch") {
      debugStats.landmarkerDelegate = msg.to;
      // signal the runtime probe: the engine was switched, the next
      // decision measures the NEW engine (grace window), not the old one
      debugStats.probe = { healthy: null, reason: "switched" };
      console.warn(`on-device: engine ${msg.from} -> ${msg.to} (live avg ${msg.liveAvgMs}ms)`);
    } else if (msg.type === "noAlternateEngine") {
      debugStats.noAlternateEngine = true;   // probe: switching can't help
    } else if (msg.type === "initTrace") {
      debugStats.initTrace = debugStats.initTrace || [];
      debugStats.initTrace.push(msg.step + "@" + Math.round(performance.now()));
    } else if (msg.type === "initError") {
      busyRef.current = false;
      console.warn("on-device worker init failed:", msg.error);
      workerInitErrorRef.current = msg.error;
      debugStats.initError = msg.error;      // visible in window.__isyaratku
    } else if (msg.type === "error") {
      busyRef.current = false;
      console.warn("on-device worker:", msg.error);
    }
  }, []);

  /** Probe support: ask the worker to force its engine switch (the probe
   * calls this when results are slow, BEFORE falling back to the server).
   * Returns false when no alternate engine exists. */
  const requestEngineSwitch = useCallback(() => {
    const w = workerRef.current;
    if (!w || debugStats.noAlternateEngine) return false;
    w.postMessage({ type: "probeSlow" });
    return true;
  }, []);

  const stop = useCallback(() => {
    runningRef.current = false;
    if (vfcIdRef.current != null && videoRef.current &&
        typeof videoRef.current.cancelVideoFrameCallback === "function") {
      try { videoRef.current.cancelVideoFrameCallback(vfcIdRef.current); } catch { /* gone */ }
      vfcIdRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    if (workerRef.current) {
      workerRef.current.postMessage({ type: "stop" });
      workerRef.current.terminate();     // release worker + models immediately
      workerRef.current = null;
    }
    busyRef.current = false;
    setStatus("idle");
  }, []);

  useEffect(() => () => stop(), []);

  /** Capture loop: one TRANSFERABLE VideoFrame per camera frame. The
   * rVFC callback receives the frame's metadata - and the video element
   * exposes the current frame via new VideoFrame(video), which is
   * transferable to the worker with ZERO copy and no createImageBitmap
   * GPU sync (that sync was the 2 FPS bottleneck on some Chrome/driver
   * combos: 400+ ms per bitmap). latest-frame-wins: a busy worker skips
   * the frame (never queued). Exactly ONE frame is in flight at a time. */
  const sendFrame = useCallback((video, ts) => {
    const p = perfRef.current;
    if (p.lastVfcAt) pushRing(p.vfc, performance.now() - p.lastVfcAt);
    p.lastVfcAt = performance.now();
    if (busyRef.current) {
      p.dropped += 1;                   // worker still busy: frame skipped
      return;
    }
    const worker = workerRef.current;
    if (!worker || video.videoWidth === 0 || video.readyState < 2) return;
    busyRef.current = true;
    const t0 = performance.now();
    try {
      const frame = new VideoFrame(video);   // zero-copy, transferable
      sentAtRef.current = performance.now();
      pushRing(p.post, sentAtRef.current - t0);
      worker.postMessage({ type: "frame", frame, ts }, [frame]);
    } catch {
      // VideoFrame constructor unavailable/failed: fall back to bitmap
      // (older browsers) asynchronously
      const tB = performance.now();
      createImageBitmap(video).then((bitmap) => {
        const w = workerRef.current;
        pushRing(perfRef.current.bitmap, performance.now() - tB);
        if (!w) { bitmap.close(); busyRef.current = false; return; }
        sentAtRef.current = performance.now();
        w.postMessage({ type: "frame", bitmap, ts }, [bitmap]);
      }).catch(() => { busyRef.current = false; });
    }
    // busyRef is released when the worker's landmarks/error message returns
  }, []);

  const driveLoop = useCallback((video) => {
    if (!runningRef.current) return;
    const useVFC = typeof video.requestVideoFrameCallback === "function";
    const tick = () => {
      if (!runningRef.current) return;
      const now = performance.now();
      const ts = Math.max(lastTsRef.current + 1, Math.round(now));  // monotonic
      lastTsRef.current = ts;
      sendFrame(video, ts);
      if (useVFC) {
        vfcIdRef.current = video.requestVideoFrameCallback(() => tick());
      } else {
        rafRef.current = requestAnimationFrame(() => tick());
      }
    };
    tick();
  }, [sendFrame]);

  const setMode = useCallback((mode) => {
    if (workerRef.current) workerRef.current.postMessage({ type: "mode", mode });
  }, []);

  const spellCommit = useCallback(() => {
    if (!workerRef.current) return "";
    // synchronous return via the stored last word is not available; the
    // worker posts {type:"spellCommit"} which the handler forwards
    workerRef.current.postMessage({ type: "spellCommit" });
    return null;   // caller relies on the spellCommit event
  }, []);

  /** Runtime fallback probe: COMPLETED-RESULT throughput + p50 latency
   * (probeDecision in profiling.js - pure, unit-tested). Returns null
   * while measuring (too early / not enough samples), else the decision
   * {healthy, fps, p50Ms}. Judged on results the worker has RETURNED, so
   * a busy-but-slow worker cannot look fast. */
  const measureInitialFps = useCallback(() => {
    const decision = probeDecision(debugStats.resultSamples, performance.now());
    if (decision) debugStats.probe = decision;
    if (!decision) {
      // not decidable yet: schedule the next attempt (a one-shot probe at
      // a fixed t=6s silently passed on slow machines where fewer than 8
      // stats samples had arrived - this is the Step 4 fix)
      probeRetryRef.current = Math.min(
        probeRetryRef.current || performance.now() + 2500,
        performance.now() + 2500);
      return null;
    }
    return decision.healthy;
  }, []);

  return { videoRef, status, backend, perf, start, stop, setMode,
           spellCommit, measureInitialFps, requestEngineSwitch,
           probeNextAt: () => probeRetryRef.current };
}

function ringSummary(arr) {
  if (!arr || !arr.length) return null;
  const copy = [...arr].sort((a, b) => a - b);
  let sum = 0;
  for (const v of copy) sum += v;
  return {
    avgMs: +(sum / copy.length).toFixed(2),
    p95Ms: +copy[Math.min(copy.length - 1, Math.floor(copy.length * 0.95))].toFixed(2),
    n: copy.length,
  };
}

let lastDumpAt = 0;
/** console.table dump (max 1 per 5s) so the user can paste the full table
 * back from the devtools console. */
function dumpTablesOnceInAWhile() {
  const now = performance.now();
  if (now - lastDumpAt < 5000) return;
  lastDumpAt = now;
  const tables = debugTables(debugStats);
  if (!tables) return;
  console.table(tables.stages);
  console.table([tables.env]);
}
