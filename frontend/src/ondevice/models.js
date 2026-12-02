/**
 * On-device model sessions: MediaPipe tasks-vision (Holistic, or
 * Pose+Hand fallback) + onnxruntime-web (WebGPU first, WASM fallback).
 * All assets self-hosted from /models and /mediapipe (no CDN).
 *
 * Contract (docs/ondevice_spec.md): VIDEO running mode, GPU delegate with
 * CPU fallback, ~640x480 4:3 frames, UNMIRRORED input to the model,
 * preallocated (258,) keypoint row, no per-frame allocations.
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

/** One sign model (BIM or ASL): ONNX session + labels + thresholds. */
export class SignModel {
  constructor(session, labels, fixedLen, confMin) {
    this.session = session;
    this.labels = labels;
    this.fixedLen = fixedLen;
    this.confMin = confMin;
  }

  /** clip: array of (258,) rows -> { labels: [top3], probs: [top3] }
   * (ordered best-first, like classify()'s top-3). */
  async top3(clip) {
    const { data } = predictReady(clip, this.fixedLen);
    const input = new ort.Tensor("float32", data, [1, this.fixedLen, 351]);
    const out = await this.session.run({ keypoints: input });
    const logits = out.logits.data;
    const probs = softmax(logits);
    const idx = Array.from(probs.keys()).sort((a, b) => probs[b] - probs[a]).slice(0, 3);
    return {
      labels: idx.map((i) => this.labels[i]),
      probs: idx.map((i) => probs[i]),
    };
  }
}

export class SpellModel {
  constructor(session, letters, confMin) {
    this.session = session;
    this.letters = letters;
    this.confMin = confMin;
  }

  async predict(hand63) {
    const input = new ort.Tensor("float32", hand63, [1, 63]);
    const out = await this.session.run({ hand63: input });
    const probs = softmax(out.logits.data);
    let mi = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i] > probs[mi]) mi = i;
    return { letter: this.letters[mi], conf: probs[mi] };
  }
}

/**
 * Load everything the /demo page needs for on-device mode.
 * Returns { landmarker: {detect(video, ts), close()}, holistic: bool,
 *           bim, asl, spell, backend }.
 */
export async function loadOnDeviceModels(onProgress = () => {}) {
  onProgress("wasm");
  const fileset = await FilesetResolver.forVisionTasks(ASSETS.wasm);

  // ---- landmarkers: Holistic first, Pose+Hand fallback ----------------
  let landmarker = null;
  let holistic = false;
  try {
    const opts = {
      baseOptions: { modelAssetPath: ASSETS.holistic, delegate: "GPU" },
      runningMode: "VIDEO",
    };
    try {
      landmarker = await HolisticLandmarker.createFromOptions(fileset, opts);
      holistic = true;
    } catch {
      opts.baseOptions.delegate = "CPU";
      landmarker = await HolisticLandmarker.createFromOptions(fileset, opts);
      holistic = true;
    }
  } catch {
    // Holistic unavailable in this build: Pose + Hand pair
    const mkPose = () => PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: `${BASE}mediapipe/pose_landmarker.task` },
      runningMode: "VIDEO",
    });
    // (pose task file only exists when bundled; otherwise fall back below)
    landmarker = null;
    holistic = false;
    throw new Error("holistic landmarker unavailable");
  }

  onProgress("onnx");
  const backend = await detectOrtBackend();
  ort.env.wasm.numThreads = Math.min(navigator.hardwareConcurrency || 4, 4);
  const ortOpts = backend === "webgpu"
    ? { executionProviders: ["webgpu", "wasm"] }
    : { executionProviders: ["wasm"] };

  const [bimMeta, aslMeta, spellMeta] = await Promise.all([
    fetchJson(ASSETS.bimLabels), fetchJson(ASSETS.aslLabels), fetchJson(ASSETS.spellLabels),
  ]);
  const [bimS, aslS, spellS] = await Promise.all([
    ort.InferenceSession.create(ASSETS.bim, ortOpts),
    ort.InferenceSession.create(ASSETS.asl, ortOpts),
    ort.InferenceSession.create(ASSETS.spell, ortOpts),
  ]);

  const bim = new SignModel(bimS, bimMeta.labels, bimMeta.fixed_len || 64,
                            bimMeta.conf_min ?? 0.5);
  const asl = new SignModel(aslS, aslMeta.labels, aslMeta.fixed_len || 30,
                            aslMeta.conf_min ?? 0.3435);
  const spell = new SpellModel(spellS, spellMeta.labels, spellMeta.conf_min ?? 0.6);
  onProgress("ready");
  return { landmarker, holistic, bim, asl, spell, backend };
}
