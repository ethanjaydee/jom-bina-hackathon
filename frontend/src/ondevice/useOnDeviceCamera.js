/**
 * useOnDeviceCamera: the on-device recognition loop for /demo.
 *
 * Pipeline per camera frame (docs/ondevice_spec.md, EXACT contract):
 *   video (UNMIRRORED, 640x480 4:3) -> MediaPipe Holistic (VIDEO mode,
 *   GPU delegate w/ CPU fallback, rVFC-driven) -> (258,) keypoint row
 *   (preallocated, zero per-frame allocations) -> OnDeviceRecognizer
 *   (sliding window, consistency gate, spell dwell) -> ONNX SignNet/Spell
 *   (onnxruntime-web, WebGPU or WASM-SIMD) -> gloss events.
 *
 * Finished sentences are sent to the EXISTING translation endpoint as a
 * gloss list (no frames, no keypoints leave the browser). TTS unchanged.
 *
 * The loop mirrors useBrowserCamera's capture discipline: rVFC when
 * available, rAF fallback, camera released on stop/unmount.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { extractHolistic, overlayFromKp } from "./landmarks";
import { normalizeHand63 } from "./preprocess";
import { OnDeviceRecognizer, SEQ } from "./recognizer";

const CAM_W = 640;
const CAM_H = 480;

export default function useOnDeviceCamera(onEvent) {
  const videoRef = useRef(null);
  const runningRef = useRef(false);
  const vfcIdRef = useRef(null);
  const rafRef = useRef(null);
  const streamRef = useRef(null);
  const modelsRef = useRef(null);       // { landmarker, bim, asl, spell }
  const recognizerRef = useRef(null);
  const kpRowRef = useRef(new Float32Array(258));
  const lastTsRef = useRef(0);
  const busyRef = useRef(false);        // one inference in flight at a time
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const [status, setStatus] = useState("idle"); // idle|loading|live|error
  const [backend, setBackend] = useState(null);
  const [perf, setPerf] = useState(null);       // {fps, latencyMs, stages}
  const framesRef = useRef({ n: 0, lastAt: 0, stages: { lm: 0, infer: 0 } });

  const start = useCallback(async () => {
    if (runningRef.current) return;
    setStatus("loading");
    try {
      // 1. camera FIRST (permission prompt before model download)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: CAM_W },
          height: { ideal: CAM_H },       // 4:3 - matches the 258-kep training data
          frameRate: { ideal: 60, min: 30 },
        },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (!v) return;
      v.srcObject = stream;
      await v.play().catch(() => {});

      // 2. models (lazy import so the server-fallback page never loads them)
      const { loadOnDeviceModels } = await import("./models");
      const models = await loadOnDeviceModels((p) => setStatus(`loading:${p}`));
      modelsRef.current = models;
      setBackend(models.backend);

      // 3. recognizer wired to the ONNX models
      const recog = new OnDeviceRecognizer({
        mode: "BIM",
        infer: async (clip) => {
          const m = modelsRef.current;
          const useAsl = recog.mode === "ASL" && m.asl;
          const model = useAsl ? m.asl : m.bim;
          return model.top3(clip);
        },
        spellInfer: async (hand63) => modelsRef.current.spell.predict(hand63),
        onEvent: (ev) => onEventRef.current && onEventRef.current(ev),
      });
      recognizerRef.current = recog;

      runningRef.current = true;
      setStatus("live");
      driveLoop(v);
    } catch (e) {
      setStatus("error");
      throw e;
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
    modelsRef.current = null;    // sessions and landmarker GC'd on page leave
    setStatus("idle");
  }, []);

  useEffect(() => () => stop(), []);

  /** The per-frame engine: landmarker -> kp row -> recognizer -> ONNX.
   * Also publishes the overlay landmarks (same wire format as the server
   * path: null-preserved pose slots + anatomical hand blocks) so the /demo
   * canvas renders identically in on-device and server modes. */
  const processFrame = useCallback(async (video, timestampMs) => {
    const models = modelsRef.current;
    const recog = recognizerRef.current;
    if (!models || !recog || busyRef.current) return;
    busyRef.current = true;
    try {
      const t0 = performance.now();
      const res = models.landmarker.detectForVideo(video, timestampMs);
      const t1 = performance.now();
      const row = extractHolistic(res, kpRowRef.current);
      // overlay landmarks: publish the raw 258-row in the server wire format
      const overlay = overlayFromKp(row);
      onEventRef.current && onEventRef.current({ type: "landmarks", landmarks: overlay });

      if (recog.mode === "SPELL") {
        // spell: hand63 from either hand block (hand-agnostic)
        let hand63 = null;
        const lh = res.leftHandLandmarks && res.leftHandLandmarks[0];
        const rh = res.rightHandLandmarks && res.rightHandLandmarks[0];
        const lms = lh || rh;
        if (lms && lms.length === 21) hand63 = normalizeHand63(lms);
        await recog.feed(null, hand63);
      } else {
        // feed a COPY: the row is reused next frame while inference is async
        await recog.feed(row.slice());
      }
      const t2 = performance.now();
      const st = framesRef.current;
      st.n += 1;
      st.stages.lm = st.stages.lm * 0.9 + (t1 - t0) * 0.1;
      st.stages.infer = st.stages.infer * 0.9 + (t2 - t1) * 0.1;
      const now = performance.now();
      if (st.lastAt) {
        const dt = (now - st.lastAt) / 1000;
        setPerf({
          fps: Math.round(1 / Math.max(dt, 0.001)),
          latencyMs: Math.round(t2 - t0),
          lmMs: Math.round(st.stages.lm * 10) / 10,
          inferMs: Math.round(st.stages.infer * 10) / 10,
        });
      }
      st.lastAt = now;
    } finally {
      busyRef.current = false;
    }
  }, []);

  const driveLoop = useCallback((video) => {
    if (!runningRef.current) return;
    const useVFC = typeof video.requestVideoFrameCallback === "function";
    const tick = () => {
      if (!runningRef.current) return;
      const now = performance.now();
      const ts = Math.max(lastTsRef.current + 1, Math.round(now));  // monotonic
      lastTsRef.current = ts;
      // fire-and-forget: busyRef skips a frame if inference is still running
      processFrame(video, ts);
      if (useVFC) {
        vfcIdRef.current = video.requestVideoFrameCallback(() => tick());
      } else {
        rafRef.current = requestAnimationFrame(() => tick());
      }
    };
    tick();
  }, [processFrame]);

  const setMode = useCallback((mode) => {
    const recog = recognizerRef.current;
    if (recog) recog.setMode(mode);
  }, []);

  return { videoRef, status, backend, perf, start, stop, setMode };
}
