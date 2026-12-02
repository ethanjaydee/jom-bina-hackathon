/**
 * useOnDeviceCamera: the on-device recognition loop for /demo.
 *
 * ARCHITECTURE (post-profile): the main thread ONLY captures frames and
 * draws the overlay. MediaPipe Holistic + ONNX inference live in a Web
 * Worker (recognizer.worker.js):
 *   video (UNMIRRORED, 640x480 4:3, rVFC-driven)
 *     -> createImageBitmap (transferable, no copy)
 *     -> worker [latest-frame-wins: busy worker drops frames, never queues]
 *        -> Holistic (GPU delegate, VIDEO mode, monotonic ts)
 *        -> (258,) row (preallocated in the worker)
 *        -> recognizer (cadence: ONNX every 3rd frame, hands visible)
 *        -> ONNX (WASM per measured benchmark)
 *     <- landmarks overlay + events + stats (2 Hz)
 *
 * EP policy (measured on this machine, /bench.html): SignNet's GRU falls
 * back to CPU on WebGPU, making WebGPU 2-4x SLOWER than WASM for the sign
 * models (bim 17 vs 7.6ms, asl 15 vs 4.2ms, spell 4 vs 0.05ms) - the
 * worker's loadOnDeviceModels() benchmarks both and picks the winner.
 * Landmark detection keeps the GPU delegate (12 vs 42ms).
 *
 * ?debug=1 shows the per-stage avg/p95 table, delegate/EP truth,
 * crossOriginIsolated/SharedArrayBuffer/threads, and the ONNX run rate.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const CAM_W = 640;
const CAM_H = 480;
const FPS_MEASURE_WINDOW_S = 3;   // runtime fallback probe window
const PROBE_FPS_THRESHOLD = 12;   // below this: fall back to server mode

/** Shared debug state (also exposed as window.__isyaratku). */
export const debugStats = {
  enabled: false,
  stages: {},                 // {landmarks, features, onnxGloss: {avgMs, p95Ms, n}}
  env: null,
  landmarkerDelegate: null,
  epReport: null,
  chosenEP: null,
  onnxRunsPerSec: 0,
  frames: 0,
  fps: 0,
  firstFps: [],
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
  const lastTsRef = useRef(0);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const [status, setStatus] = useState("idle"); // idle|loading|live|error
  const [backend, setBackend] = useState(null);
  const [perf, setPerf] = useState(null);       // {fps, latencyMs}
  const statsRef = useRef({ startedAt: 0, frames: 0, lastAt: 0 });
  const workerInitErrorRef = useRef(null);      // worker-side init failures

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

      // 2. the recognition worker (loads models, benchmarks EPs). Bounded
      // wait: a worker that fails to come up (module error, OOM) rejects
      // so start()'s catch falls back to the server path instead of
      // hanging the camera button forever.
      const worker = new Worker(
        new URL("./recognizer.worker.js", import.meta.url),
        { type: "module" });
      workerRef.current = worker;
      const ready = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          cleanup();
          reject(new Error("on-device worker init timeout"));
        }, 120000);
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
      debugStats.landmarkerDelegate = ready.landmarkerDelegate;
      debugStats.landmarkerReport = ready.landmarkerReport;
      debugStats.epReport = ready.epReport;
      debugStats.chosenEP = ready.chosenEP;
      debugStats.env = ready.env;
      setBackend(ready.chosenEP ? ready.chosenEP.bim : null);

      runningRef.current = true;
      statsRef.current = { startedAt: 0, frames: 0, lastAt: 0 };
      debugStats.firstFps = [];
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
      onEventRef.current && onEventRef.current({ type: "landmarks", landmarks: msg.landmarks });
    } else if (msg.type === "event") {
      onEventRef.current && onEventRef.current(msg.event);
    } else if (msg.type === "stats") {
      debugStats.stages = {
        landmarks: msg.landmarks,
        features: msg.features,
        onnxGloss: msg.onnxGloss,
      };
      debugStats.frames = msg.frames;
      debugStats.fps = msg.fps;
      debugStats.onnxRunsPerSec = msg.onnxRunsPerSec;
      debugStats.firstFps.push(msg.fps);
      setPerf({ fps: Math.round(msg.fps), latencyMs: Math.round(msg.landmarks.avgMs || 0) });
    } else if (msg.type === "spellCommit") {
      onEventRef.current && onEventRef.current({ type: "spellCommit", word: msg.word });
    } else if (msg.type === "delegateSwitch") {
      debugStats.landmarkerDelegate = msg.to;
      console.warn(`on-device: landmarker ${msg.from} -> ${msg.to} (live avg ${msg.liveAvgMs}ms)`);
    } else if (msg.type === "delegateSwitched") {
      debugStats.landmarkerDelegate = msg.delegate;
    } else if (msg.type === "initError") {
      busyRef.current = false;
      console.warn("on-device worker init failed:", msg.error);
      workerInitErrorRef.current = msg.error;
    } else if (msg.type === "error") {
      busyRef.current = false;
      console.warn("on-device worker:", msg.error);
    }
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
    setStatus("idle");
  }, []);

  useEffect(() => () => stop(), []);

  /** Capture loop: one TRANSFERABLE VideoFrame per camera frame. The
   * rVFC callback receives the frame's metadata - and the video element
   * exposes the current frame via new VideoFrame(video), which is
   * transferable to the worker with ZERO copy and no createImageBitmap
   * GPU sync (that sync was the 2 FPS bottleneck on some Chrome/driver
   * combos: 400+ ms per bitmap). latest-frame-wins: a busy worker skips
   * the frame (never queued). */
  const sendFrame = useCallback((video, ts) => {
    if (busyRef.current) return;
    const worker = workerRef.current;
    if (!worker || video.videoWidth === 0 || video.readyState < 2) return;
    busyRef.current = true;
    try {
      const frame = new VideoFrame(video);   // zero-copy, transferable
      worker.postMessage({ type: "frame", frame, ts }, [frame]);
    } catch {
      // VideoFrame constructor unavailable/failed: fall back to bitmap
      // (older browsers) asynchronously
      createImageBitmap(video).then((bitmap) => {
        const w = workerRef.current;
        if (!w) { bitmap.close(); busyRef.current = false; return; }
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

  /** Runtime fallback probe: average fps after warm-up. Returns null
   * while measuring, true/false when decided. The FIRST worker stats
   * posts include session warm-up (first ONNX runs, GC), so the probe
   * discards the leading samples and judges on the most recent 2s. */
  const measureInitialFps = useCallback(() => {
    const s = debugStats.firstFps;
    if (s.length < 8) return null;              // still measuring (2 Hz posts)
    const recent = s.slice(-4);                 // last ~2s, post-warm-up
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
    return avg >= PROBE_FPS_THRESHOLD;
  }, []);

  return { videoRef, status, backend, perf, start, stop, setMode,
           spellCommit, measureInitialFps };
}
