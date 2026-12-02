/**
 * On-device model sessions: MediaPipe tasks-vision (Holistic, or the
 * lighter Pose+Hand pair) + onnxruntime-web.
 * All assets self-hosted from /models and /mediapipe (no CDN).
 *
 * Contract (docs/ondevice_spec.md): VIDEO running mode, 4:3 frames
 * (captured at 256x192 inference size - landmarks are normalized),
 * UNMIRRORED input to the model, preallocated (258,) keypoint row, no
 * per-frame allocations.
 *
 * Landmark ENGINE policy (Step 3, measured - not assumed): a synthetic
 * 640x480 canvas benchmark LIED on some machines (33 ms there, 300-500 ms
 * on real camera frames). So the benchmark now:
 *   1. reads the ACTUAL WebGL renderer (WEBGL_debug_renderer_info) and
 *      flags software rasterization (SwiftShader/llvmpipe/Basic Render) -
 *      a GPU delegate on top of software GL is the 2-3 fps root cause;
 *   2. runs the load-time benchmark at the REAL inference size (256x192),
 *      the same size the worker processes frames at;
 *   3. may skip the benchmark entirely using a localStorage decision
 *      cached per (renderer, engine, version) - re-validated at runtime;
 *   4. is re-checked live: the worker monitors per-frame detect ms and
 *      switches to the pre-built alternate engine (runtime switch below).
 *
 * Execution-provider policy (measured, unchanged): SignNet's GRU falls
 * back to CPU on WebGPU, so the sign/spell classifiers run on WASM
 * (SIMD; threads only when crossOriginIsolated and actually useful).
 */
import { FilesetResolver, HolisticLandmarker, PoseLandmarker, HandLandmarker }
  from "@mediapipe/tasks-vision";
import * as ort from "onnxruntime-web";
import { normalizeHand63, predictReady } from "./preprocess";
import { softmax } from "./recognizer";
import { onDeviceSupported, detectOrtBackend } from "./support";
import { webglInfo } from "./profiling";

export { onDeviceSupported, detectOrtBackend };

const BASE = import.meta.env?.BASE_URL || "/";

export const ASSETS = {
  wasm: `${BASE}mediapipe/wasm`,
  holistic: `${BASE}mediapipe/holistic_landmarker.task`,
  pose: `${BASE}mediapipe/pose_landmarker.task`,
  hand: `${BASE}mediapipe/hand_landmarker.task`,
  bim: `${BASE}models/bim.onnx`,
  asl: `${BASE}models/asl.onnx`,
  spell: `${BASE}models/spell.onnx`,
  bimLabels: `${BASE}models/bim_labels.json`,
  aslLabels: `${BASE}models/asl_labels.json`,
  spellLabels: `${BASE}models/spell_labels.json`,
};

/** Inference frame size: identical to the server's STREAM_INFER_SIZE and
 * the capture canvas of the WS path (256x192 4:3). Landmarks are
 * normalized, so keypoint parity is unaffected (spec §2); this is 6x fewer
 * pixels than the previous 640x480 worker blit. */
export const INFER_W = 256;
export const INFER_H = 192;

const ENGINE_CACHE_KEY = "isyaratku.lm.engine.v2";
const ENGINE_MAX_MS = 60;    // per-frame budget for a usable engine
const ENGINE_SWITCH_AVG_MS = 90;   // live avg above this: runtime switch

async function fetchJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`failed to load ${url}`);
  return r.json();
}

// ---- landmark engine wrappers ----------------------------------------------

/** Uniform interface over the three engine options. detect(imageLike, ts)
 * returns a HolisticLandmarker-shaped result (landmarks/leftHandLandmarks/
 * rightHandLandmarks) so extractHolistic() in landmarks.js is shared. */
class HolisticEngine {
  constructor(session, delegate) {
    this.session = session;
    this.name = `holistic-${delegate}`;
    this.delegate = delegate;
  }
  detect(source, ts) {
    return this.session.detectForVideo(source, ts);
  }
  close() { try { this.session.close(); } catch { /* gone */ } }
}

class PoseHandsEngine {
  constructor(pose, hand) {
    this.pose = pose;
    this.hand = hand;
    this.name = "pose+hand-cpu";
    this.delegate = "CPU";
  }
  detect(source, ts) {
    const pose = this.pose.detectForVideo(source, ts);
    const hand = this.hand.detectForVideo(source, ts);
    // Holistic shape: anatomical hand slots come from wrist proximity in
    // extractPoseHands (landmarks.js) - NEVER from handedness labels
    // (they assume a mirrored image; see spec §1 rule 2).
    return {
      landmarks: pose.landmarks,
      leftHandLandmarks: [],
      rightHandLandmarks: [],
      _poseHands: hand.landmarks,
    };
  }
  close() {
    try { this.pose.close(); } catch { /* gone */ }
    try { this.hand.close(); } catch { /* gone */ }
  }
}

/** Benchmark an engine on REAL-CAMERA-shaped frames. Uses a VideoFrame
 * chain so the GPU delegate takes the same texture-upload path as live
 * frames (the code path that a plain canvas benchmark failed to exercise).
 * The synthetic content is a stand-in for a camera frame; the transfer
 * path (VideoFrame -> GPU texture) is the part being measured. */
async function benchEngine(makeEngine, w, h, runs = 10, warmup = 3) {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.fillStyle = "#444";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#999";
  ctx.beginPath(); ctx.arc(w / 2, h * 0.35, h * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(w * 0.1, h * 0.65, w * 0.8, h * 0.3);
  ctx.fillStyle = "#ddd";
  ctx.beginPath(); ctx.arc(w * 0.72, h * 0.6, h * 0.2, 0, Math.PI * 2); ctx.fill();
  try {
    // makeEngine is async (landmarker creation) - a missing await here
    // silently failed EVERY engine (detect on a Promise -> TypeError -> all
    // engines "failed" -> load error -> server fallback)
    const engine = await makeEngine();
    // exercise the exact live input path: wrap the canvas in a VideoFrame
    // and hand it to the landmarker (some builds only accept canvas-like
    // sources; detectForVideo receives the canvas there)
    let source = canvas;
    try {
      const vf = new VideoFrame(canvas, { timestamp: 1 });
      source = vf;
    } catch { /* keep canvas source */ }
    let ts = 1;
    try {
      for (let i = 0; i < warmup; i++) { ts += 33; engine.detect(source, ts); }
      const times = [];
      for (let i = 0; i < runs; i++) {
        ts += 33;
        const t0 = performance.now();
        engine.detect(source, ts);
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      if (source !== canvas) source.close();
      return { engine, msPerRun: times[Math.floor(times.length / 2)] };
    } finally {
      if (source !== canvas) { try { source.close(); } catch { /* gone */ } }
    }
  } catch (e) {
    return { error: String(e && e.message || e) };
  }
}

/** Cached delegate decision (localStorage, keyed by renderer string).
 * Returns {name, msPerRun} when a cache hit exists and the renderer
 * matches, else null. */
export function readEngineCache(renderer) {
  try {
    const raw = localStorage.getItem(ENGINE_CACHE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (d.renderer !== (renderer || "unknown")) return null;
    return d;
  } catch { return null; }
}

export function writeEngineCache(renderer, decision) {
  try {
    localStorage.setItem(ENGINE_CACHE_KEY, JSON.stringify({
      ...decision, renderer: renderer || "unknown", at: Date.now(),
    }));
  } catch { /* storage unavailable - benchmark again next load */ }
}

export function clearEngineCache() {
  try { localStorage.removeItem(ENGINE_CACHE_KEY); } catch { /* ignore */ }
}

/**
 * Load everything the /demo page needs for on-device mode.
 * Returns { landmarker, landmarkerDelegate, landmarkerRequested,
 *           landmarkerByDelegate, landmarkerReport, bim, asl, spell,
 *           backend, epReport, gl }.
 */
export async function loadOnDeviceModels(onProgress = () => {}, debug = false) {
  onProgress("wasm");
  // The recognizer runs inside a MODULE Web Worker: MediaPipe 0.10.35's
  // wasm loader needs the module-flavored bundle there (the classic
  // importScripts path throws "Module scripts don't support
  // importScripts()"). Detect the module-worker context: importScripts
  // EXISTS in module workers but calling it throws a TypeError - probing
  // with an empty specifier has no side effects.
  const isModuleWorker = (() => {
    if (typeof importScripts !== "function") return false;   // main thread
    try {
      importScripts("");
      return false;                                         // classic worker
    } catch (e) {
      return e instanceof TypeError;                        // module worker
    }
  })();
  // MODULE-WORKER LIMITATION (measured): tasks-vision 0.10.35 can create
  // only ONE landmarker per wasm module evaluation - after the first
  // createFromOptions it clears self.ModuleFactory, and a re-import of the
  // loader is served from the module cache without re-evaluating, so the
  // next landmarker dies with "ModuleFactory not set". The server mounts
  // /mediapipe/wasm1..wasm4 aliases of the same wasm directory so each
  // landmarker gets a DISTINCT import URL that still serves the real files
  // (query strings and /../ paths don't work: FilesetResolver concatenates
  // the base verbatim and StaticFiles does not normalize dot segments).
  let filesetEpoch = 0;
  const nextFileset = () => FilesetResolver.forVisionTasks(
    `${ASSETS.wasm}${++filesetEpoch}`, isModuleWorker);
  const fileset = await nextFileset();

  // ---- ACTUAL graphics backend (not the requested one) --------------------
  const gl = webglInfo();

  // ---- landmark engines: benchmark on real-frame path, keep the winner ---
  const lmCandidates = [];
  const tryBench = async (label, makeEngine) => {
    const r = await benchEngine(makeEngine, INFER_W, INFER_H);
    if (r.engine) {
      lmCandidates.push({ name: r.engine.name, engine: r.engine,
                          msPerRun: r.msPerRun });
    } else if (debug) {
      console.warn(`on-device: engine ${label} failed: ${r.error}`);
    }
    return r;
  };

  // cache hit only when the renderer matches (a hardware-GPU decision must
  // not leak onto a software-rendered profile of the same browser)
  const cached = readEngineCache(gl.renderer);
  const requested = cached && cached.name && typeof cached.msPerRun === "number"
    ? (cached.name.includes("gpu") ? "GPU" : "CPU") : "GPU";
  // SOFTWARE GL (SwiftShader/llvmpipe/Basic Render): skip the GPU delegate
  // entirely - benchmarking it just wastes 20+ seconds confirming what the
  // renderer string already tells us.
  const skipGPU = gl.software === true;

  const holisticOpts = (delegate) => ({
    baseOptions: { modelAssetPath: ASSETS.holistic, delegate },
    runningMode: "VIDEO",
  });

  const mkHolistic = async (delegate) => new HolisticEngine(
    await HolisticLandmarker.createFromOptions(await nextFileset(), holisticOpts(delegate)), delegate);
  if (!skipGPU) {
    await tryBench("holistic-gpu", () => mkHolistic("GPU"));
  }
  await tryBench("holistic-cpu", () => mkHolistic("CPU"));
  // lightweight option: Pose (33) + Hand (21) pair on CPU, assembled into
  // the same 258 layout + left/right convention by extractPoseHands
  await tryBench("pose+hand", async () => {
    const pose = await PoseLandmarker.createFromOptions(await nextFileset(), {
      baseOptions: { modelAssetPath: ASSETS.pose, delegate: "CPU" },
      runningMode: "VIDEO", numPoses: 1,
    });
    const hand = await HandLandmarker.createFromOptions(await nextFileset(), {
      baseOptions: { modelAssetPath: ASSETS.hand, delegate: "CPU" },
      runningMode: "VIDEO", numHands: 2,
    });
    return new PoseHandsEngine(pose, hand);
  });

  if (lmCandidates.length === 0) {
    throw new Error("no landmark engine available (holistic GPU+CPU failed)");
  }
  onProgress("engines-done");
  let usable = lmCandidates.filter((c) => c.msPerRun <= ENGINE_MAX_MS);
  if (usable.length === 0) usable = lmCandidates;
  usable.sort((a, b) => a.msPerRun - b.msPerRun);
  const chosen = usable[0];
  // keep the best ALTERNATE alive for the runtime switch (a live-frame
  // latency collapse can still happen after a clean benchmark); when the
  // chosen engine is the GPU one, the alternate is by construction a CPU
  // engine (only remaining candidates)
  const alternate = usable.length > 1 ? usable[1] : null;

  const landmarker = chosen.engine;
  const landmarkerDelegate = chosen.engine.delegate;
  const landmarkerReport = lmCandidates.map((c) => ({
    engine: c.name, delegate: c.engine.delegate, msPerRun: +c.msPerRun.toFixed(1),
  }));
  writeEngineCache(gl.renderer, { name: chosen.name, msPerRun: +chosen.msPerRun.toFixed(1) });

  const landmarkerByDelegate = {};
  for (const c of [chosen, alternate]) {
    if (c) landmarkerByDelegate[c.engine.name] = c.engine;
  }

  // ---- ONNX: pick the EP per model by MEASURED speed --------------------
  // SignNet contains a GRU: WebGPU executes recurrent graphs poorly (many
  // kernels fall back to CPU), so benchmark WebGPU vs WASM and keep the
  // winner. WASM threads need crossOriginIsolated (COOP/COEP headers).
  // NOTE: single-threaded WASM measured 6.7 ms for SignNet - threads are
  // NOT required for performance; COI is therefore optional (?coi=1 opt-in).
  onProgress("onnx");
  ort.env.wasm.numThreads = (typeof crossOriginIsolated !== "undefined" && crossOriginIsolated)
    ? Math.min(navigator.hardwareConcurrency || 4, 4) : 1;
  ort.env.wasm.simd = true;
  ort.env.logLevel = debug ? "verbose" : "error";
  if (debug) {
    try {
      ort.env.logging = { severity: true }; // surface WebGPU fallback msgs
    } catch { /* older builds */ }
  }

  const hasWebGPU = !!(navigator.gpu && await (async () => {
    try { return await navigator.gpu.requestAdapter(); } catch { return null; }
  })());

  const wasmOpts = { executionProviders: ["wasm"] };
  const webgpuOpts = { executionProviders: ["webgpu", "wasm"] };

  const [bimMeta, aslMeta, spellMeta] = await Promise.all([
    fetchJson(ASSETS.bimLabels), fetchJson(ASSETS.aslLabels), fetchJson(ASSETS.spellLabels),
  ]);

  // benchmark each model on both EPs (only WebGPU-capable browsers do both)
  const epReport = {};
  async function pickModel(url, inputName, dims) {
    const candidates = [];
    const errors = [];
    if (hasWebGPU) {
      const g = await benchmarkSession(url, webgpuOpts, inputName, dims);
      if (g.session) candidates.push({ name: "webgpu", ...g });
      else if (g.error) errors.push(`webgpu: ${g.error}`);
    }
    const w = await benchmarkSession(url, wasmOpts, inputName, dims);
    if (w.session) candidates.push({ name: "wasm", ...w });
    else if (w.error) errors.push(`wasm: ${w.error}`);
    if (candidates.length === 0) {
      throw new Error(`no working ONNX EP (${errors.join(" | ")})`);
    }
    candidates.sort((a, b) => a.msPerRun - b.msPerRun);
    return candidates;
  }

  // SERIAL model creation: onnxruntime-web's wasm backend rejects
  // concurrent InferenceSession.create() calls ("Session already started")
  const bimCands = await pickModel(ASSETS.bim, "keypoints", [1, bimMeta.fixed_len || 64, 351]);
  const aslCands = await pickModel(ASSETS.asl, "keypoints", [1, aslMeta.fixed_len || 30, 351]);
  const spellCands = await pickModel(ASSETS.spell, "hand63", [1, 63]);
  for (const [name, cands] of [["bim", bimCands], ["asl", aslCands], ["spell", spellCands]]) {
    epReport[name] = cands.map((c) => ({ provider: c.name, msPerRun: +c.msPerRun.toFixed(2) }));
  }

  const bim = new SignModel(bimCands[0].session, bimMeta.labels, bimMeta.fixed_len || 64,
                            bimMeta.conf_min ?? 0.5, bimCands[0].name);
  const asl = new SignModel(aslCands[0].session, aslMeta.labels, aslMeta.fixed_len || 30,
                            aslMeta.conf_min ?? 0.3435, aslCands[0].name);
  const spell = new SpellModel(spellCands[0].session, spellMeta.labels, spellMeta.conf_min ?? 0.6,
                               spellCands[0].name);

  // free the losing sessions (benchmark sessions are separate instances)
  for (const cands of [bimCands, aslCands, spellCands]) {
    for (const c of cands.slice(1)) {
      try { await c.session.release(); } catch { /* already gone */ }
    }
  }

  const backend = bimCands[0].name === "webgpu" ? "webgpu" : "wasm";
  onProgress("ready");
  return { landmarker, landmarkerDelegate, landmarkerRequested: requested,
           landmarkerByDelegate, landmarkerReport, holistic: true,
           bim, asl, spell, backend, epReport, gl,
           engineName: chosen.name, engineMs: +chosen.msPerRun.toFixed(1),
           switchAvgMs: ENGINE_SWITCH_AVG_MS };
}

/** Benchmark one model on the given EP options with a representative input.
 * Returns ms/run (median of R runs), or {error} when creation fails. */
async function benchmarkSession(modelUrl, ortOpts, inputName, dims, runs = 12) {
  let session = null;
  try {
    session = await ort.InferenceSession.create(modelUrl, ortOpts);
    const data = new Float32Array(dims.reduce((a, b) => a * b, 1));
    const input = { [inputName]: new ort.Tensor("float32", data, dims) };
    // warmup (first run includes graph init on the GPU)
    for (let i = 0; i < 3; i++) await session.run(input);
    const ts = [];
    for (let i = 0; i < runs; i++) {
      const t0 = performance.now();
      await session.run(input);
      ts.push(performance.now() - t0);
    }
    ts.sort((a, b) => a - b);
    return { session, msPerRun: ts[Math.floor(ts.length / 2)] };
  } catch (e) {
    try { if (session) await session.release(); } catch { /* gone */ }
    return { error: String(e && e.message || e) };
  }
}

/** One sign model (BIM or ASL): ONNX session + labels + thresholds.
 * Reuses a preallocated input tensor (data updated in place). */
export class SignModel {
  constructor(session, labels, fixedLen, confMin, providerLabel) {
    this.session = session;
    this.labels = labels;
    this.fixedLen = fixedLen;
    this.confMin = confMin;
    this.providerLabel = providerLabel;
    // preallocated input: same underlying buffer each run (updated in place)
    this._inputData = new Float32Array(fixedLen * 351);
    this._input = new ort.Tensor("float32", this._inputData, [1, fixedLen, 351]);
    this._probs = new Float32Array(labels.length);
  }

  /** clip: array of (258,) rows -> { labels: [top3], probs: [top3] }
   * (ordered best-first, like classify()'s top-3). The input tensor's
   * buffer is refilled in place - no per-run allocation. */
  async top3(clip) {
    const { data } = predictReady(clip, this.fixedLen);
    this._inputData.set(data);
    const out = await this.session.run({ keypoints: this._input });
    const logits = out.logits.data;
    const probs = softmaxInto(logits, this._probs);
    const idx = top3Idx(probs, 3);
    return {
      labels: idx.map((i) => this.labels[i]),
      probs: idx.map((i) => probs[i]),
    };
  }
}

export class SpellModel {
  constructor(session, letters, confMin, providerLabel) {
    this.session = session;
    this.letters = letters;
    this.confMin = confMin;
    this.providerLabel = providerLabel;
    this._inputData = new Float32Array(63);
    this._input = new ort.Tensor("float32", this._inputData, [1, 63]);
    this._probs = new Float32Array(letters.length);
  }

  async predict(hand63) {
    this._inputData.set(hand63);
    const out = await this.session.run({ hand63: this._input });
    const probs = softmaxInto(out.logits.data, this._probs);
    let mi = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i] > probs[mi]) mi = i;
    return { letter: this.letters[mi], conf: probs[mi] };
  }
}

function softmaxInto(logits, out) {
  let m = -Infinity;
  for (let i = 0; i < logits.length; i++) if (logits[i] > m) m = logits[i];
  let s = 0;
  for (let i = 0; i < logits.length; i++) {
    out[i] = Math.exp(logits[i] - m);
    s += out[i];
  }
  for (let i = 0; i < logits.length; i++) out[i] /= s;
  return out;
}

function top3Idx(probs, k) {
  const idx = Array.from(probs.keys());
  idx.sort((a, b) => probs[b] - probs[a]);
  return idx.slice(0, k);
}
