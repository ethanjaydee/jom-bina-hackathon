/**
 * useOnDeviceCamera: the on-device recognition loop for /demo.
 *
 * Forwards emitLandmarks (false by default, true on ?debug=1) into worker init,
 * tracks live raise/drop signingState + auto-spelled word for the HUD, and
 * keeps completed-result e2e profiling intact even when landmarks are hidden.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { probeDecision, debugTables } from "./profiling";

const CAM_W = 640;
const CAM_H = 480;

/** Shared debug state (also exposed as window.__isyaratku). */
export const debugStats = {
  enabled: false,
  stages: {},
  main: {},
  worker: {},
  e2e: null,
  env: null,
  gl: null,
  landmarkerDelegate: null,
  landmarkerRequested: null,
  lmReport: null,
  epReport: null,
  chosenEP: null,
  onnxRunsPerSec: 0,
  frames: 0,
  fps: 0,
  firstFps: [],
  resultSamples: [],
  frozenAtMs: null,
};
if (typeof window !== "undefined") {
  window.__isyaratku = debugStats;
}

export default function useOnDeviceCamera(onEvent, options = {}) {
  const videoRef = useRef(null);
  const runningRef = useRef(false);
  const vfcIdRef = useRef(null);
  const rafRef = useRef(null);
  const streamRef = useRef(null);
  const workerRef = useRef(null);
  const busyRef = useRef(false);
  const sentAtRef = useRef(0);
  const lastTsRef = useRef(0);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;
  const emitLandmarksRef = useRef(Boolean(options.emitLandmarks));
  emitLandmarksRef.current = Boolean(options.emitLandmarks);

  const perfRef = useRef({
    vfc: [],
    bitmap: [],
    post: [],
    dropped: 0,
    lastVfcAt: 0,
  });

  const [status, setStatus] = useState("idle"); // idle|loading|live|error
  const [backend, setBackend] = useState(null);
  const [perf, setPerf] = useState(null);
  const [signingState, setSigningState] = useState("IDLE"); // IDLE|SIGNING|SPELLING
  const [clipOwner, setClipOwner] = useState(null);         // null|UNDECIDED|SIGN|SPELL
  const [spelledWord, setSpelledWord] = useState("");
  const [spellLetter, setSpellLetter] = useState(null);     // {letter, conf, progress}

  const statsRef = useRef({ startedAt: 0, frames: 0, lastAt: 0 });
  const workerInitErrorRef = useRef(null);
  const probeRetryRef = useRef(null);

  const pushRing = (arr, v) => {
    arr.push(v);
    if (arr.length > 120) arr.shift();
  };

  const recordFrameCompletion = useCallback(() => {
    busyRef.current = false;
    if (sentAtRef.current) {
      const now = performance.now();
      debugStats.resultSamples.push({ t: now, e2eMs: now - sentAtRef.current });
      if (debugStats.resultSamples.length > 240) debugStats.resultSamples.shift();
      sentAtRef.current = 0;
    }
  }, []);

  /** Worker messages: frameDone/landmarks, recognition events, stats (2 Hz). */
  const handleWorkerMessage = useCallback((msg) => {
    if (!msg) return;
    if (msg.type === "frameDone") {
      recordFrameCompletion();
      return;
    }
    if (msg.type === "landmarks") {
      recordFrameCompletion();
      if (emitLandmarksRef.current) {
        onEventRef.current && onEventRef.current({ type: "landmarks", landmarks: msg.landmarks });
      }
    } else if (msg.type === "event") {
      const ev = msg.event;
      if (ev) {
        if (ev.type === "state") {
          setSigningState(ev.signingState || "IDLE");
          setClipOwner(ev.owner ?? null);
        } else if (ev.type === "spell_letter") {
          setSpellLetter({ letter: ev.letter, conf: ev.conf ?? 0, progress: ev.progress ?? 0 });
          setSpelledWord(ev.word || "");
        } else if (ev.type === "spell_appended") {
          setSpellLetter({ letter: ev.letter, conf: ev.conf ?? 0, progress: 1 });
          setSpelledWord(ev.word || "");
        } else if (ev.type === "spell_cleared" || ev.type === "spellCommit") {
          setSpellLetter(null);
          setSpelledWord("");
        }
      }
      onEventRef.current && onEventRef.current(ev);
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
      setPerf({
        fps: Math.round(msg.fps),
        latencyMs: Math.round(debugStats.e2e ? debugStats.e2e.avgMs : 0),
      });
    } else if (msg.type === "spellCommit") {
      setSpellLetter(null);
      setSpelledWord("");
      onEventRef.current && onEventRef.current({ type: "spellCommit", word: msg.word });
    } else if (msg.type === "delegateSwitch") {
      debugStats.landmarkerDelegate = msg.to;
      debugStats.probe = { healthy: null, reason: "switched" };
      console.warn(`on-device: engine ${msg.from} -> ${msg.to} (live avg ${msg.liveAvgMs}ms)`);
    } else if (msg.type === "noAlternateEngine") {
      debugStats.noAlternateEngine = true;
    } else if (msg.type === "initTrace") {
      debugStats.initTrace = debugStats.initTrace || [];
      debugStats.initTrace.push(msg.step + "@" + Math.round(performance.now()));
    } else if (msg.type === "initError") {
      busyRef.current = false;
      console.warn("on-device worker init failed:", msg.error);
      workerInitErrorRef.current = msg.error;
      debugStats.initError = msg.error;
    } else if (msg.type === "error") {
      busyRef.current = false;
      console.warn("on-device worker:", msg.error);
    }
  }, [recordFrameCompletion]);

  const sendFrame = useCallback((video, ts) => {
    const p = perfRef.current;
    if (p.lastVfcAt) pushRing(p.vfc, performance.now() - p.lastVfcAt);
    p.lastVfcAt = performance.now();
    if (busyRef.current) {
      p.dropped += 1;
      return;
    }
    const worker = workerRef.current;
    if (!worker || video.videoWidth === 0 || video.readyState < 2) return;
    busyRef.current = true;
    const t0 = performance.now();
    try {
      const frame = new VideoFrame(video);
      sentAtRef.current = performance.now();
      pushRing(p.post, sentAtRef.current - t0);
      worker.postMessage({ type: "frame", frame, ts }, [frame]);
    } catch {
      const tB = performance.now();
      createImageBitmap(video)
        .then((bitmap) => {
          const w = workerRef.current;
          pushRing(perfRef.current.bitmap, performance.now() - tB);
          if (!w) { bitmap.close(); busyRef.current = false; return; }
          sentAtRef.current = performance.now();
          w.postMessage({ type: "frame", bitmap, ts }, [bitmap]);
        })
        .catch(() => { busyRef.current = false; });
    }
  }, []);

  const driveLoop = useCallback((video) => {
    if (!runningRef.current) return;
    const useVFC = typeof video.requestVideoFrameCallback === "function";
    const tick = () => {
      if (!runningRef.current) return;
      const now = performance.now();
      const ts = Math.max(lastTsRef.current + 1, Math.round(now));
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

  const start = useCallback(async () => {
    if (runningRef.current) return;
    const debugOn = new URLSearchParams(window.location.search).get("debug") === "1";
    debugStats.enabled = debugOn;
    const emitLandmarks = options.emitLandmarks !== undefined
      ? Boolean(options.emitLandmarks)
      : debugOn;
    emitLandmarksRef.current = emitLandmarks;

    setStatus("loading");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: CAM_W },
          height: { ideal: CAM_H },
          frameRate: { ideal: 60, min: 30 },
        },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (!v) return;
      v.srcObject = stream;
      await v.play().catch(() => {});

      const worker = new Worker(
        new URL("./recognizer.worker.js", import.meta.url),
        { type: "module" }
      );
      workerRef.current = worker;
      const ready = await new Promise((resolve, reject) => {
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
        worker.postMessage({ type: "init", debug: debugOn, emitLandmarks });
      });

      debugStats.readyReceived = true;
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
      probeRetryRef.current = performance.now() + 2500;
      setSigningState("IDLE");
      setClipOwner(null);
      setSpelledWord("");
      setSpellLetter(null);
      setStatus("live");
      driveLoop(v);
    } catch (e) {
      setStatus("error");
      throw e;
    }
  }, [driveLoop, handleWorkerMessage, options.emitLandmarks]);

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
      workerRef.current.terminate();
      workerRef.current = null;
    }
    busyRef.current = false;
    setSigningState("IDLE");
    setClipOwner(null);
    setSpelledWord("");
    setSpellLetter(null);
    setStatus("idle");
  }, []);

  useEffect(() => () => stop(), [stop]);

  const setMode = useCallback((mode) => {
    setSigningState("IDLE");
    setClipOwner(null);
    setSpelledWord("");
    setSpellLetter(null);
    if (workerRef.current) workerRef.current.postMessage({ type: "mode", mode });
  }, []);

  const reset = useCallback(() => {
    setSigningState("IDLE");
    setClipOwner(null);
    setSpelledWord("");
    setSpellLetter(null);
    if (workerRef.current) workerRef.current.postMessage({ type: "reset" });
  }, []);

  const spellCommit = useCallback(() => {
    if (!workerRef.current) return "";
    workerRef.current.postMessage({ type: "spellCommit" });
    return null;
  }, []);

  const measureInitialFps = useCallback(() => {
    const decision = probeDecision(debugStats.resultSamples, performance.now());
    if (decision) debugStats.probe = decision;
    if (!decision) {
      probeRetryRef.current = Math.min(
        probeRetryRef.current || performance.now() + 2500,
        performance.now() + 2500
      );
      return null;
    }
    return decision.healthy;
  }, []);

  return {
    videoRef,
    status,
    backend,
    perf,
    signingState,
    clipOwner,
    spelledWord,
    spellLetter,
    start,
    stop,
    reset,
    setMode,
    spellCommit,
    measureInitialFps,
    requestEngineSwitch,
    probeNextAt: () => probeRetryRef.current,
  };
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
function dumpTablesOnceInAWhile() {
  const now = performance.now();
  if (now - lastDumpAt < 5000) return;
  lastDumpAt = now;
  const tables = debugTables(debugStats);
  if (!tables) return;
  console.table(tables.stages);
  console.table([tables.env]);
}