/**
 * Recognition worker: MediaPipe + ONNX inference, OFF the main thread.
 * The main thread posts {type:"frame", bitmap|frame, ts} (a transferable
 * ImageBitmap/VideoFrame); the worker keeps ONLY the newest frame
 * (latest-frame-wins: slow inference drops frames, never queues) and
 * posts back landmarks + recognition events. All model loads and the
 * engine/EP benchmarks run here.
 *
 * Per-frame instrumentation (Step 1): every stage is timed and reported at
 * 2 Hz in the "stats" message - queue wait (postMessage receipt -> detect
 * start), blit, detect, feature build, ONNX+gloss, result postMessage,
 * plus worker busy % and completed-results-per-second (the number the
 * runtime fallback probe judges on). End-to-end latency is measured on
 * the MAIN thread (its clock has a different time origin than the
 * worker's - clocks are never mixed).
 *
 * Runtime delegate re-validation (Step 3): if live detect averages exceed
 * switchAvgMs for a sustained window, the worker swaps to the pre-built
 * alternate engine (built at init, never re-created mid-session) and
 * reports the switch.
 */

let state = null;   // { landmarker, recog, bim, asl, spell, ... }
let summarize = null;   // profiling.summary, bound at init

self.onmessage = async (ev) => {
  const msg = ev.data;
  try {
    if (msg.type === "init") {
      await init(msg.debug);
      self.postMessage({ type: "ready", backend: state.backend,
                         landmarkerDelegate: state.engine.name,
                         landmarkerRequested: state.landmarkerRequested,
                         landmarkerReport: state.landmarkerReport,
                         epReport: state.epReport,
                         chosenEP: state.chosenEP,
                         gl: state.gl,
                         env: state.env,
                         engineName: state.engineName });
      return;
    }
    if (msg.type === "frame") {
      const src = msg.frame || msg.bitmap;
      // queue wait is worker-clock (performance.now() has a DIFFERENT time
      // origin in a worker than on the main thread - never mix them)
      const receivedAt = performance.now();
      // latest-frame-wins: process only if idle; otherwise the incoming
      // frame is dropped HERE (closed immediately - a leaked VideoFrame
      // pins GPU memory and can stall the camera pipeline)
      if (state.busy) {
        state.dropped += 1;
        if (src && src.close) src.close();
        return;
      }
      state.busy = true;
      state.busySince = performance.now();
      try {
        await processFrame(src, msg.ts, receivedAt);
      } finally {
        state.busyMs += performance.now() - state.busySince;
        state.busy = false;
        if (src && src.close) src.close();
      }
      return;
    }
    if (msg.type === "mode") {
      if (state && state.recog) state.recog.setMode(msg.mode);
      return;
    }
    if (msg.type === "probeSlow") {
      // the runtime probe is about to give up on on-device mode: force the
      // engine switch NOW (if an alternate exists and we haven't switched)
      // so the slow engine is replaced before any server fallback
      if (state && !state.switched) {
        state.lmTimes = (state.lmTimes || []).concat([Infinity]);
        maybeSwitchEngine();
      }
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
      state = null;    // sessions + landmarkers become GC-able
      return;
    }
  } catch (e) {
    self.postMessage({ type: "initError", error: String(e && e.message || e) });
  }
};

async function init(debug) {
  try {
    // dynamic imports: heavy modules load inside the worker only
    self.postMessage({ type: "initTrace", step: "imports" });
    const [{ loadOnDeviceModels }, { OnDeviceRecognizer },
           { normalizeHand63 }, { envFacts, summary },
           { extractHolistic, extractPoseHands, overlayFromKp }] =
      await Promise.all([
        import("./models"), import("./recognizer"),
        import("./preprocess"), import("./profiling"),
        import("./landmarks"),
      ]);
    self.postMessage({ type: "initTrace", step: "imports-done" });
    const models = await loadOnDeviceModels((step) => {
      // init trace: step markers surface WHERE a stalled/failed init stops
      // (visible via window.__isyaratku.initTrace with ?debug=1)
      self.postMessage({ type: "initTrace", step });
    }, debug);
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
      engine: models.landmarker,           // { detect(source, ts), name, delegate }
      engineName: models.engineName,
      engineByDelegate: models.landmarkerByDelegate || {},
      landmarkerDelegate: models.engineName,
      landmarkerRequested: models.landmarkerRequested,
      landmarkerReport: models.landmarkerReport,
      switchAvgMs: models.switchAvgMs,
      extract: models.engineName === "pose+hand-cpu" ? extractPoseHands : extractHolistic,
      extractPoseHands, extractHolistic, overlayFromKp,
      bim: models.bim, asl: models.asl, spell: models.spell,
      backend: models.backend, epReport: models.epReport, gl: models.gl,
      chosenEP: { bim: models.bim.providerLabel, asl: models.asl.providerLabel,
                  spell: models.spell.providerLabel },
      env: envFacts(),
      recog, busy: false, busyMs: 0, busySince: 0, dropped: 0,
      kpRow: new Float32Array(258),
      inferCountdown: 0,
      // per-stage stats posted back at ~2 Hz
      stats: { lm: [], feat: [], infer: [], queue: [] },
      lmTimes: [],                          // live delegate health window
      results: [],                          // [{t}] completed-result times
      lastStatsAt: 0, startedAt: 0, frames: 0, onnxRuns: 0, switched: false,
    };
    summarize = summary;
    self.postMessage({ type: "initTrace", step: "recog-ready" });
  } catch (e) {
    // surface init failures to the main thread (which falls back to the
    // server path) instead of silently never becoming "ready"
    self.postMessage({ type: "initError", error: String(e && e.message || e) });
    throw e;
  }
}

// Reused draw target: some MediaPipe builds only accept canvas-like
// sources, so a transferred VideoFrame/ImageBitmap is drawn here first
// (2D blit, no readback). Created once per worker at the INFERENCE size
// (256x192 - same as the server path), never resized after the first frame.
let drawCanvas = null;
let drawCtx = null;
const INFER_SIZE = { w: 256, h: 192 };

function toLandmarkerSource(frame) {
  if (typeof HTMLVideoElement !== "undefined" && frame instanceof HTMLVideoElement) {
    return { source: frame, blitMs: 0 };
  }
  const w = INFER_SIZE.w;
  const h = INFER_SIZE.h;
  if (!drawCanvas) {
    drawCanvas = new OffscreenCanvas(w, h);
    drawCtx = drawCanvas.getContext("2d", { alpha: false, desynchronized: true });
  }
  const t0 = performance.now();
  drawCtx.drawImage(frame, 0, 0, w, h);
  const blitMs = performance.now() - t0;
  return { source: drawCanvas, blitMs };
}

async function processFrame(frame, ts, receivedAt) {
  const s = state;
  const tFrame = performance.now();
  // queue wait = time the frame spent between postMessage and processing
  // start (worker clock; receivedAt was stamped at message receipt)
  const queueWait = tFrame - receivedAt;

  // ---- landmarks: every frame --------------------------------------------
  const tLm0 = performance.now();
  const { source, blitMs } = toLandmarkerSource(frame);
  const res = s.engine.detect(source, ts);
  const tLm1 = performance.now();
  s.lmTimes.push(tLm1 - tLm0);
  if (s.lmTimes.length > 120) s.lmTimes.shift();

  // ---- feature build ------------------------------------------------------
  const tFeat0 = performance.now();
  const row = s.extract(res, s.kpRow);
  const overlay = s.overlayFromKp(row);
  let hand63 = null;
  if (s.recog.mode === "SPELL") {
    // pick the hand by the same slot logic the row used: first non-zero block
    let lms = null;
    if (row[132] !== 0 || row[133] !== 0 || row[134] !== 0) {
      lms = res._poseHands ? handFromRow(row, 132) : (res.leftHandLandmarks && res.leftHandLandmarks[0]);
    } else if (row[195] !== 0 || row[196] !== 0 || row[197] !== 0) {
      lms = res._poseHands ? handFromRow(row, 195) : (res.rightHandLandmarks && res.rightHandLandmarks[0]);
    }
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
  // e2e latency is measured MAIN-thread-side (capture -> result receipt):
  // the worker clock and main-thread clock have different origins. The
  // worker records only worker-clock spans (queue wait, stages).
  const st = s.stats;
  s.frames += 1;
  if (shouldInfer) s.onnxRuns += 1;
  st.queue.push(queueWait);
  st.lm.push(tLm1 - tLm0);
  st.blit = st.blit || [];
  st.blit.push(blitMs);
  st.feat.push(tFeat1 - tFeat0);
  if (shouldInfer) st.infer.push(tInfer1 - tInfer0);
  for (const k of ["queue", "lm", "blit", "feat", "infer"]) {
    if (st[k].length > 120) st[k].shift();
  }
  if (!s.startedAt) s.startedAt = tFrame;

  const tPost0 = performance.now();
  self.postMessage({ type: "landmarks", landmarks: overlay });
  const tPost1 = performance.now();
  st.postResult = st.postResult || [];
  st.postResult.push(tPost1 - tPost0);
  if (st.postResult.length > 120) st.postResult.shift();
  s.results.push({ t: tPost1 });
  if (s.results.length > 240) s.results.shift();

  maybeSwitchEngine();
  postStats();
}

/** Hand landmarks (21 {x,y,z}) reconstructed from a filled row block, for
 * the pose+hand engine (its raw hand arrays carry no slot identity after
 * extractPoseHands, but the filled block IS the chosen hand). */
function handFromRow(row, base) {
  const lms = [];
  for (let i = 0; i < 21; i++) {
    lms.push({ x: row[base + i * 3], y: row[base + i * 3 + 1], z: row[base + i * 3 + 2] });
  }
  return lms;
}

/** Runtime engine re-validation (Step 3): if live detect ms blow past
 * switchAvgMs on a sustained window (and we are not already on the
 * alternate), swap to the pre-built alternate engine. The window is short
 * (30 frames) so the switch happens well BEFORE the runtime fallback probe
 * gives up on on-device mode - at 3 fps, 30 frames is ~10s, inside the
 * probe's first judgment window. */
function maybeSwitchEngine() {
  const s = state;
  if (!s.switchAvgMs || s.switched || s.lmTimes.length < 30) return;
  const recent = s.lmTimes.slice(-30);
  const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
  if (avg < s.switchAvgMs) return;
  const alt = Object.values(s.engineByDelegate || {}).find(
    (eng) => eng && eng.name !== s.engine.name);
  if (!alt) {
    s.switched = true;
    // no alternate engine: tell the probe so it can decide without waiting
    self.postMessage({ type: "noAlternateEngine" });
    return;
  }
  s.engine = alt;
  s.extract = alt.name === "pose+hand-cpu" ? s.extractPoseHands : s.extractHolistic;
  s.switched = true;
  self.postMessage({ type: "delegateSwitch", from: s.engineName, to: alt.name,
                     liveAvgMs: +avg.toFixed(1) });
  s.engineName = alt.name;
}

function postStats() {
  const s = state;
  const now = performance.now();
  if (now - s.lastStatsAt <= 500) return;
  s.lastStatsAt = now;
  const st = s.stats;
  const secs = Math.max((now - s.startedAt) / 1000, 0.001);
  // completed-results/s over the last ~3s: the number the runtime probe
  // judges on (worker-side view, corroborates the main-thread's)
  const recentRes = s.results.filter((r) => now - r.t <= 3000);
  const oldest = recentRes.length ? recentRes[0].t : now - 3000;
  const resFps = +(recentRes.length / Math.max((now - oldest) / 1000, 0.5)).toFixed(1);
  self.postMessage({
    type: "stats",
    landmarks: summarize(st.lm),
    features: summarize(st.feat),
    onnxGloss: summarize(st.infer),
    blit: summarize(st.blit),
    queueWait: summarize(st.queue),
    postResult: summarize(st.postResult),
    fps: resFps,
    onnxRunsPerSec: +((s.onnxRuns / secs).toFixed(1)),
    frames: s.frames,
    dropped: s.dropped,
      busyPct: +((s.busyMs / 1000 / secs) * 100).toFixed(1),
    engine: s.engine.name,
  });
}
