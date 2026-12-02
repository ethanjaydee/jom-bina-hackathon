/**
 * Recognition worker: MediaPipe Holistic + ONNX inference, OFF the main
 * thread. The main thread posts {type:"frame", bitmap, ts} (transferable
 * ImageBitmap); the worker keeps ONLY the newest frame (latest-frame-wins:
 * slow inference drops frames, never queues) and posts back landmarks +
 * recognition events. All model loads and the EP benchmark run here.
 *
 * The worker is import.meta.url-based (Vite bundles it); inside it we
 * dynamically import the heavy modules so the main bundle stays lean.
 */

let state = null;   // { landmarker, recog, bim, asl, spell, ... }

self.onmessage = async (ev) => {
  const msg = ev.data;
  try {
    if (msg.type === "init") {
      await init(msg.debug);
      self.postMessage({ type: "ready", backend: state.backend,
                         landmarkerDelegate: state.landmarkerDelegate,
                         landmarkerReport: state.landmarkerReport,
                         epReport: state.epReport,
                         chosenEP: state.chosenEP,
                         env: state.env });
      return;
    }
    if (msg.type === "frame") {
      // latest-frame-wins: process only if idle; otherwise the incoming
      // frame is dropped HERE (closed immediately - a leaked VideoFrame
      // pins GPU memory and can stall the camera pipeline)
      if (state.busy) {
        const src = msg.frame || msg.bitmap;
        src.close && src.close();
        return;
      }
      state.busy = true;
      try {
        const source = msg.frame || msg.bitmap;   // VideoFrame or ImageBitmap
        await processFrame(source, msg.ts);
      } finally {
        state.busy = false;
        const src = msg.frame || msg.bitmap;
        src.close && src.close();
      }
      return;
    }
    if (msg.type === "mode") {
      if (state && state.recog) state.recog.setMode(msg.mode);
      return;
    }
    if (msg.type === "spellCommit") {
      if (state && state.recog) {
        const word = state.recog.spellCommit();
        self.postMessage({ type: "spellCommit", word });
      }
      return;
    }
    if (msg.type === "stop") {
      state = null;    // sessions + landmarker become GC-able
      return;
    }
  } catch (e) {
    self.postMessage({ type: "initError", error: String(e && e.message || e) });
  }
};

async function init(debug) {
  try {
    // dynamic imports: heavy modules load inside the worker only
    const [{ loadOnDeviceModels }, { OnDeviceRecognizer },
           { normalizeHand63 }, { envFacts }] = await Promise.all([
      import("./models"), import("./recognizer"),
      import("./preprocess"), import("./profiling"),
    ]);
    const models = await loadOnDeviceModels(() => {}, debug);
    const recog = new OnDeviceRecognizer({
      mode: "BIM",
      infer: async (clip) => {
        const useAsl = recog.mode === "ASL" && models.asl;
        return (useAsl ? models.asl : models.bim).top3(clip);
      },
      spellInfer: async (hand63) => models.spell.predict(hand63),
      onEvent: (e) => self.postMessage({ type: "event", event: e }),
    });
    state = {
      landmarker: models.landmarker, landmarkerDelegate: models.landmarkerDelegate,
      landmarkerByDelegate: models.landmarkerByDelegate || {},
      landmarkerReport: models.landmarkerReport,
      bim: models.bim, asl: models.asl, spell: models.spell,
      backend: models.backend, epReport: models.epReport,
      chosenEP: { bim: models.bim.providerLabel, asl: models.asl.providerLabel,
                  spell: models.spell.providerLabel },
      env: envFacts(),
      recog, busy: false,
      kpRow: new Float32Array(258),
      inferCountdown: 0,
      // per-stage stats posted back at ~2 Hz
      stats: { lm: [], feat: [], infer: [], frames: 0, onnxRuns: 0, startedAt: 0 },
      lastStatsAt: 0,
    };
  } catch (e) {
    // surface init failures to the main thread (which falls back to the
    // server path) instead of silently never becoming "ready"
    self.postMessage({ type: "initError", error: String(e && e.message || e) });
    throw e;
  }
}

// Reused draw target: some MediaPipe builds only accept canvas-like
// sources, so a transferred VideoFrame/ImageBitmap is drawn here first
// (2D blit, no readback). Created once per worker, resized as needed.
let drawCanvas = null;
let drawCtx = null;

function toLandmarkerSource(frame) {
  if (typeof HTMLVideoElement !== "undefined" && frame instanceof HTMLVideoElement) {
    return { source: frame, blitMs: 0 };
  }
  const w = frame.displayWidth || frame.width;
  const h = frame.displayHeight || frame.height;
  if (!drawCanvas) {
    drawCanvas = new OffscreenCanvas(w, h);
    drawCtx = drawCanvas.getContext("2d", { alpha: false, desynchronized: true });
  } else if (drawCanvas.width !== w || drawCanvas.height !== h) {
    drawCanvas.width = w;
    drawCanvas.height = h;
  }
  const t0 = performance.now();
  drawCtx.drawImage(frame, 0, 0, w, h);
  const blitMs = performance.now() - t0;
  return { source: drawCanvas, blitMs };
}

async function processFrame(frame, ts) {
  const s = state;
  const tFrame = performance.now();

  // ---- landmarks: every frame (GPU delegate ~12ms measured) ------------
  const tLm0 = performance.now();
  const { source, blitMs } = toLandmarkerSource(frame);
  if (blitMs > 4) s.stats.blit = (s.stats.blit || []);
  if (blitMs > 4 && s.stats.blit) {
    s.stats.blit.push(blitMs);
    if (s.stats.blit.length > 120) s.stats.blit.shift();
  }
  const res = s.landmarker.detectForVideo(source, ts);
  const tLm1 = performance.now();

  // ---- feature build ------------------------------------------------------
  const tFeat0 = performance.now();
  const { extractHolistic, overlayFromKp } = await import("./landmarks");
  const row = extractHolistic(res, s.kpRow);
  const overlay = overlayFromKp(row);
  const lh = res.leftHandLandmarks && res.leftHandLandmarks[0];
  const rh = res.rightHandLandmarks && res.rightHandLandmarks[0];
  let hand63 = null;
  if (s.recog.mode === "SPELL") {
    const lms = lh || rh;
    if (lms && lms.length === 21) hand63 = normalizeHand63(lms);
  }
  const tFeat1 = performance.now();

  // ---- ONNX + gloss logic: every INFER_EVERY frames, hands visible ------
  // Server semantics (FramePredictor): inference runs every INFER_EVERY
  // frames while >= MIN_ACTIVE_FRAMES hand frames are buffered; frames
  // without hands still feed the buffer (the pause clock needs them) but
  // never trigger inference. The recognizer owns that gate via its
  // feed(); the worker's countdown suppresses MODEL calls between runs.
  let handsNow = false;
  for (let i = 132; i < 258; i++) if (row[i] !== 0) { handsNow = true; break; }
  s.inferCountdown -= 1;
  const cadenceReady = s.inferCountdown <= 0;
  if (cadenceReady) s.inferCountdown = 3;      // INFER_EVERY = 3

  const tInfer0 = performance.now();
  if (s.recog.mode === "SPELL") {
    if (cadenceReady) await s.recog.feed(null, hand63);
    else if (hand63) await s.recog.feedDwellOnly(hand63);
  } else if (cadenceReady) {
    await s.recog.feed(row.slice());
  } else {
    await s.recog.feedQuiet(row.slice());      // buffer/pause clock only
  }
  const shouldInfer = cadenceReady && (s.recog.mode === "SPELL" ? !!hand63 : handsNow);
  const tInfer1 = performance.now();

  // ---- stats + post landmarks back (main thread draws) -------------------
  const st = s.stats;
  st.frames += 1;
  if (shouldInfer) st.onnxRuns += 1;
  st.lm.push(tLm1 - tLm0); st.feat.push(tFeat1 - tFeat0);
  if (shouldInfer) st.infer.push(tInfer1 - tInfer0);
  if (st.lm.length > 120) { st.lm.shift(); st.feat.shift(); }
  if (st.infer.length > 120) st.infer.shift();
  if (!st.startedAt) st.startedAt = tFrame;

  const now = performance.now();
  if (now - s.lastStatsAt > 500) {
    s.lastStatsAt = now;
    const secs = (now - st.startedAt) / 1000;
    self.postMessage({
      type: "stats",
      landmarks: summary(st.lm),
      features: summary(st.feat),
      onnxGloss: summary(st.infer),
      blit: st.blit ? summary(st.blit) : null,
      fps: st.frames / Math.max(secs, 0.001),
      onnxRunsPerSec: +((st.onnxRuns / Math.max(secs, 0.001)).toFixed(1)),
      frames: st.frames,
    });
  }

  self.postMessage({ type: "landmarks", landmarks: overlay });
}

function summary(arr) {
  if (!arr.length) return { avgMs: 0, p95Ms: 0, n: 0 };
  const s = [...arr].sort((a, b) => a - b);
  return {
    avgMs: +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2),
    p95Ms: +s[Math.min(s.length - 1, Math.floor(s.length * 0.95))].toFixed(2),
    n: arr.length,
  };
}
