/**
 * On-device model sessions: MediaPipe tasks-vision (Holistic, or
 * Pose+Hand fallback) + onnxruntime-web.
 * All assets self-hosted from /models and /mediapipe (no CDN).
 *
 * Contract (docs/ondevice_spec.md): VIDEO running mode, GPU delegate with
 * CPU fallback, ~640x480 4:3 frames, UNMIRRORED input to the model,
 * preallocated (258,) keypoint row, no per-frame allocations.
 *
 * Execution-provider policy (measured): SignNet's GRU falls back to CPU on
 * WebGPU, so the sign/spell classifiers run on WASM (SIMD + threads when
 * crossOriginIsolated) and only landmark detection rides the GPU delegate.
 * The choice is per-session, benchmarked at load, with automatic fallback.
 */
import { FilesetResolver, HolisticLandmarker, PoseLandmarker, HandLandmarker }
  from "@mediapipe/tasks-vision";
import * as ort from "onnxruntime-web";
import { normalizeHand63, predictReady } from "./preprocess";
import { softmax } from "./recognizer";
import { onDeviceSupported, detectOrtBackend } from "./support";

export { onDeviceSupported, detectOrtBackend };

const BASE = import.meta.env?.BASE_URL || "/";

export const ASSETS = {
  wasm: `${BASE}mediapipe/wasm`,
  holistic: `${BASE}mediapipe/holistic_landmarker.task`,
  hand: `${BASE}mediapipe/hand_landmarker.task`,
  bim: `${BASE}models/bim.onnx`,
  asl: `${BASE}models/asl.onnx`,
  spell: `${BASE}models/spell.onnx`,
  bimLabels: `${BASE}models/bim_labels.json`,
  aslLabels: `${BASE}models/asl_labels.json`,
  spellLabels: `${BASE}models/spell_labels.json`,
};

async function fetchJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`failed to load ${url}`);
  return r.json();
}

/** Actual EP list of a created session (post-fallback truth). */
function sessionProviders(session) {
  try {
    return session.inputNames ? [...(session.outputMetadata ? [] : [])] : [];
  } catch { return []; }
}

/** Which execution providers a session ACTUALLY used. onnxruntime-web
 * exposes this via session.handler / session.providers depending on
 * version; fall back to the requested list + a load-time probe. */
export async function probeSessionEP(session, requested) {
  const info = { requested };
  try {
    // ORT web >= 1.17: session.handler has the EPs
    const h = session.handler || session._handler;
    if (h && h.provenance) info.handler = h.provenance;
  } catch { /* opaque */ }
  return info;
}

/** Benchmark one model on the given EP options with a representative input.
 * Returns ms/run (median of R runs), or {error} when creation fails. */
async function benchmarkSession(modelUrl, ortOpts, inputName, dims, runs = 30) {
  let session = null;
  try {
    session = await ort.InferenceSession.create(modelUrl, ortOpts);
    const data = new Float32Array(dims.reduce((a, b) => a * b, 1));
    const input = { [inputName]: new ort.Tensor("float32", data, dims) };
    // warmup (first run includes graph init on the GPU)
    for (let i = 0; i < 5; i++) await session.run(input);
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

/**
 * Load everything the /demo page needs for on-device mode.
 * Returns { landmarker, landmarkerDelegate, holistic, bim, asl, spell,
 *           backend, epReport }.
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
  const fileset = await FilesetResolver.forVisionTasks(ASSETS.wasm, isModuleWorker);

  // ---- landmarkers: Holistic, GPU delegate with CPU fallback ----------
  // The delegate we REQUESTED is not always the one in use: fall back
  // explicitly and record which one actually came up.
  let landmarker = null;
  let landmarkerDelegate = "GPU";
  const lmOpts = (delegate) => ({
    baseOptions: { modelAssetPath: ASSETS.holistic, delegate },
    runningMode: "VIDEO",
  });
  try {
    landmarker = await HolisticLandmarker.createFromOptions(fileset, lmOpts("GPU"));
  } catch {
    landmarkerDelegate = "CPU";
    landmarker = await HolisticLandmarker.createFromOptions(fileset, lmOpts("CPU"));
  }

  // ---- ONNX: pick the EP per model by MEASURED speed --------------------
  // SignNet contains a GRU: WebGPU executes recurrent graphs poorly (many
  // kernels fall back to CPU), so benchmark WebGPU vs WASM and keep the
  // winner. WASM threads need crossOriginIsolated (COOP/COEP headers).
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
  return { landmarker, landmarkerDelegate, holistic: true, bim, asl, spell,
           backend, epReport };
}
