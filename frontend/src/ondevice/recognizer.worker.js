/**
 * Recognition worker: MediaPipe + ONNX inference, OFF the main thread.
 * Supports:
 *   - Raise/drop clip segmentation + end-of-clip classification (#1)
 *   - Auto-alphabet SpellMLP routing alongside BIM/ASL (#2)
 *   - Zero landmark overlay serialization unless emitLandmarks=true (#3)
 */

let state = null;
let summarize = null;

self.onmessage = async (ev) => {
  const msg = ev.data;
  try {
    if (msg.type === "init") {
      await init(Boolean(msg.debug), Boolean(msg.emitLandmarks));
      self.postMessage({
        type: "ready",
        backend: state.backend,
        landmarkerDelegate: state.engine.name,
        landmarkerRequested: state.landmarkerRequested,
        landmarkerReport: state.landmarkerReport,
        epReport: state.epReport,
        chosenEP: state.chosenEP,
        gl: state.gl,
        env: state.env,
        engineName: state.engineName,
      });
      return;
    }
    if (msg.type === "frame") {
      const src = msg.frame || msg.bitmap;
      const receivedAt = performance.now();
      if (!state || state.busy) {
        if (state) state.dropped += 1;
        if (src && src.close) src.close();
        return;
      }
      state.busy = true;
      state.busySince = performance.now();
      try {
        await processFrame(src, msg.ts, receivedAt);
      } finally {
        if (state) {
          state.busyMs += performance.now() - state.busySince;
          state.busy = false;
        }
        if (src && src.close) src.close();
      }
      return;
    }
    if (msg.type === "mode") {
      if (state && state.recog) state.recog.setMode(msg.mode);
      return;
    }
    if (msg.type === "reset") {
      if (state && state.recog) state.recog.reset();
      return;
    }
    if (msg.type === "probeSlow") {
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
      state = null;
      return;
    }
  } catch (e) {
    self.postMessage({ type: "initError", error: String((e && e.message) || e) });
  }
};

async function init(debug, emitLandmarks) {
  try {
    self.postMessage({ type: "initTrace", step: "imports" });
    const [
      { loadOnDeviceModels },
      { OnDeviceRecognizer },
      { normalizeHand63 },
      { envFacts, summary },
      { extractHolistic, extractPoseHands, extractHand63FromRow, overlayFromKp },
    ] = await Promise.all([
      import("./models"),
      import("./recognizer"),
      import("./preprocess"),
      import("./profiling"),
      import("./landmarks"),
    ]);
    self.postMessage({ type: "initTrace", step: "imports-done" });
    const models = await loadOnDeviceModels((step) => {
      self.postMessage({ type: "initTrace", step });
    }, debug);

    const recog = new OnDeviceRecognizer({
      mode: "BIM",
      infer: async (clip) => {
        const useAsl = recog.mode === "ASL" && models.asl;
        return (useAsl ? models.asl : models.bim).top3(clip);
      },
      spellInfer: models.spell ? async (hand63) => models.spell.predict(hand63) : null,
      onEvent: (e) => self.postMessage({ type: "event", event: e }),
    });

    state = {
      engine: models.landmarker,
      engineName: models.engineName,
      engineByDelegate: models.landmarkerByDelegate || {},
      landmarkerDelegate: models.engineName,
      landmarkerRequested: models.landmarkerRequested,
      landmarkerReport: models.landmarkerReport,
      switchAvgMs: models.switchAvgMs,
      extract: models.engineName === "pose+hand-cpu" ? extractPoseHands : extractHolistic,
      extractPoseHands,
      extractHolistic,
      extractHand63FromRow,
      normalizeHand63,
      overlayFromKp,
      emitLandmarks: Boolean(emitLandmarks),
      bim: models.bim,
      asl: models.asl,
      spell: models.spell,
      backend: models.backend,
      epReport: models.epReport,
      gl: models.gl,
      chosenEP: {
        bim: models.bim.providerLabel,
        asl: models.asl ? models.asl.providerLabel : null,
        spell: models.spell ? models.spell.providerLabel : null,
      },
      env: envFacts(),
      recog,
      busy: false,
      busyMs: 0,
      busySince: 0,
      dropped: 0,
      kpRow: new Float32Array(258),
      inferCountdown: 0,
      stats: { lm: [], feat: [], infer: [], queue: [] },
      lmTimes: [],
      results: [],
      lastStatsAt: 0,
      startedAt: 0,
      frames: 0,
      onnxRuns: 0,
      switched: false,
    };
    summarize = summary;
    self.postMessage({ type: "initTrace", step: "recog-ready" });
  } catch (e) {
    self.postMessage({ type: "initError", error: String((e && e.message) || e) });
    throw e;
  }
}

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
  const queueWait = tFrame - receivedAt;

  // ---- landmarks: every frame ---------------------------------------------
  const tLm0 = performance.now();
  const { source, blitMs } = toLandmarkerSource(frame);
  const res = s.engine.detect(source, ts);
  const tLm1 = performance.now();
  s.lmTimes.push(tLm1 - tLm0);
  if (s.lmTimes.length > 120) s.lmTimes.shift();

  // ---- feature build ------------------------------------------------------
  const tFeat0 = performance.now();
  const row = s.extract(res, s.kpRow);
  const overlay = s.emitLandmarks ? s.overlayFromKp(row) : null;

  // Pull normalized 63-float vector directly from the 258-float frame whenever
  // SpellMLP might run (dedicated SPELL mode OR anchored single-hand BIM/ASL)
  const needsHand63 =
    s.recog.mode === "SPELL" ||
    s.recog.clipOwner === "SPELL" ||
    s.recog.clipOwner === "UNDECIDED";
  const hand63 = needsHand63 ? s.extractHand63FromRow(row, s.normalizeHand63) : null;
  const tFeat1 = performance.now();

  // ---- ONNX + raise/drop clip state machine -------------------------------
  // Live preview inference runs every 3rd frame; end-of-clip classification on
  // drop runs immediately regardless of cadence inside recog.feed().
  s.inferCountdown -= 1;
  const cadenceReady = s.inferCountdown <= 0;
  if (cadenceReady) s.inferCountdown = 3;

  const tInfer0 = performance.now();
  const feedOut = await s.recog.feed(
    s.recog.mode === "SPELL" ? null : row.slice(),
    hand63,
    { inferNow: cadenceReady }
  );
  const ranOnnx = Boolean(feedOut && (feedOut.ranSignInfer || feedOut.ranSpellInfer));
  const tInfer1 = performance.now();

  // ---- stats + frame completion ack (landmarks only if ?debug=1) ----------
  const st = s.stats;
  s.frames += 1;
  if (ranOnnx) s.onnxRuns += 1;
  st.queue.push(queueWait);
  st.lm.push(tLm1 - tLm0);
  st.blit = st.blit || [];
  st.blit.push(blitMs);
  st.feat.push(tFeat1 - tFeat0);
  if (ranOnnx) st.infer.push(tInfer1 - tInfer0);
  for (const k of ["queue", "lm", "blit", "feat", "infer"]) {
    if (st[k].length > 120) st[k].shift();
  }
  if (!s.startedAt) s.startedAt = tFrame;

  const tPost0 = performance.now();
  if (s.emitLandmarks) {
    self.postMessage({ type: "landmarks", landmarks: overlay });
  } else {
    self.postMessage({ type: "frameDone" });
  }
  const tPost1 = performance.now();
  st.postResult = st.postResult || [];
  st.postResult.push(tPost1 - tPost0);
  if (st.postResult.length > 120) st.postResult.shift();
  s.results.push({ t: tPost1 });
  if (s.results.length > 240) s.results.shift();

  maybeSwitchEngine();
  postStats();
}

function maybeSwitchEngine() {
  const s = state;
  if (!s.switchAvgMs || s.switched || s.lmTimes.length < 30) return;
  const recent = s.lmTimes.slice(-30);
  const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
  if (avg < s.switchAvgMs) return;
  const alt = Object.values(s.engineByDelegate || {}).find(
    (eng) => eng && eng.name !== s.engine.name
  );
  if (!alt) {
    s.switched = true;
    self.postMessage({ type: "noAlternateEngine" });
    return;
  }
  s.engine = alt;
  s.extract = alt.name === "pose+hand-cpu" ? s.extractPoseHands : s.extractHolistic;
  s.switched = true;
  self.postMessage({
    type: "delegateSwitch",
    from: s.engineName,
    to: alt.name,
    liveAvgMs: +avg.toFixed(1),
  });
  s.engineName = alt.name;
}

function postStats() {
  const s = state;
  const now = performance.now();
  if (now - s.lastStatsAt <= 500) return;
  s.lastStatsAt = now;
  const st = s.stats;
  const secs = Math.max((now - s.startedAt) / 1000, 0.001);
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
    onnxRunsPerSec: +(s.onnxRuns / secs).toFixed(1),
    frames: s.frames,
    dropped: s.dropped,
    busyPct: +((s.busyMs / 1000 / secs) * 100).toFixed(1),
    engine: s.engine.name,
  });
}
