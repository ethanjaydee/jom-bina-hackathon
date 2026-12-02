/**
 * Local webcam preview + binary WebSocket frame stream for /demo.
 *
 * The user's camera renders DIRECTLY in a mirrored <video autoPlay playsInline
 * muted /> (60 FPS constraints, 640x360) - the browser composites every frame
 * locally, so the preview is a zero-lag native feed. No ML ever runs in
 * JavaScript.
 *
 * Capture: frames are grabbed exactly when the camera produces them, via
 * video.requestVideoFrameCallback (rVFC) when available - every displayed
 * frame is captured once, at presentation time - and via requestAnimationFrame
 * otherwise. Frames are drawn to a 256x192 OffscreenCanvas (alpha: false,
 * opaque 2D context) and sent as JPEG 0.55 binary WebSocket messages to
 * WS /ws/stream.
 *
 * Pipeline depth: up to MAX_IN_FLIGHT frames may be awaiting a response.
 * With one in flight the loop rate is capped at 1/latency (measured
 * ~44ms round-trip -> ~22 FPS); two in flight overlaps each round-trip
 * with the next inference, riding the server's ~35ms Holistic floor.
 * In-flight slots are released per response (matched by seq) or by the
 * STALE_TIMEOUT_MS safety timer if a response is lost, so the stream
 * always self-heals. Responses older than the newest applied one are
 * discarded so a late packet can never rewind the HUD.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const CAPTURE_WIDTH = 256;    // inference size: matches the server's fast-path
                             // STREAM_INFER_SIZE (256x192, INTER_LINEAR there)
const CAPTURE_HEIGHT = 192;
const JPEG_QUALITY = 0.55;    // landmarks survive 0.55 comfortably; ~45%
                             // smaller payload than 0.8 -> faster toBlob + send
const MAX_IN_FLIGHT = 2;      // frames awaiting a response at once
const STALE_TIMEOUT_MS = 500; // safety: release slots if responses are lost

function makeOffscreenCanvas() {
  // OffscreenCanvas decouples capture from the DOM/compositor: the JPEG
  // encode runs off the main render path. alpha:false skips the alpha
  // channel entirely - the camera frame is opaque, so this is a free
  // ~25% cut on draw + readback bandwidth.
  try {
    const c = new OffscreenCanvas(CAPTURE_WIDTH, CAPTURE_HEIGHT);
    const ctx = c.getContext("2d", { alpha: false, desynchronized: true });
    if (ctx) return { canvas: c, offscreen: true, ctx };
  } catch { /* browser without OffscreenCanvas: fall back below */ }
  const c = document.createElement("canvas");
  c.width = CAPTURE_WIDTH;
  c.height = CAPTURE_HEIGHT;
  return { canvas: c, offscreen: false, ctx: null };
}

export default function useBrowserCamera(active, onPrediction) {
  const videoRef = useRef(null);      // VISIBLE local webcam element (mirrored)
  const captureRef = useRef(null);    // offscreen capture canvas (never mounted)
  const wsRef = useRef(null);         // WebSocket to /ws/stream
  const timerRef = useRef(null);      // rAF fallback handle
  const vfcIdRef = useRef(null);      // requestVideoFrameCallback handle
  const seqRef = useRef(0);           // monotonic message counter
  const inFlightRef = useRef(new Map()); // seq -> {sentAt} awaiting response
  const loopActiveRef = useRef(false);
  const lastAppliedSeqRef = useRef(0); // discard responses older than this
  const onPredictionRef = useRef(onPrediction);
  onPredictionRef.current = onPrediction;
  const [status, setStatus] = useState("idle"); // idle|requesting|live|error
  const [prediction, setPrediction] = useState(null); // latest applied response
  const [perf, setPerf] = useState(null);            // {fps, latencyMs}

  const stop = useCallback(() => {
    loopActiveRef.current = false;
    if (timerRef.current) {
      cancelAnimationFrame(timerRef.current);
      timerRef.current = null;
    }
    const v = videoRef.current;
    if (v && typeof v.cancelVideoFrameCallback === "function" &&
        vfcIdRef.current != null) {
      try { v.cancelVideoFrameCallback(vfcIdRef.current); } catch { /* already gone */ }
      vfcIdRef.current = null;
    }
    const ws = wsRef.current;
    if (ws) {
      try { ws.close(); } catch { /* already closed */ }
      wsRef.current = null;
    }
    if (v && v.srcObject) {
      v.srcObject.getTracks().forEach((t) => t.stop());
      v.srcObject = null;
    }
    setStatus("idle");
  }, []);

  const start = useCallback(async () => {
    setStatus("requesting");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus("error");
      return;
    }
    try {
      // 30 FPS 640x480 (4:3) capture constraints: the browser delivers camera
      // frames as soon as the sensor produces them (rVFC wakes per frame), so
      // the preview and the inference stream both ride the camera's full rate.
      // 4:3 (not 16:9): the capture canvas is 256x192 (4:3) - requesting a
      // 16:9 stream would drawImage-stretch every frame horizontally, and
      // stretched geometry measurably degrades landmark quality (the training
      // data is 4:3 webcam video, e.g. WLASL).
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 60, min: 30 },
        },
        audio: false,
      });
      const v = videoRef.current;
      if (!v) return;
      v.srcObject = stream;
      await v.play().catch(() => {});

      const { canvas, offscreen } = makeOffscreenCanvas();
      captureRef.current = canvas;
      const drawCtx = offscreen
        ? canvas.getContext("2d", { alpha: false, desynchronized: true })
        : canvas.getContext("2d", { alpha: false });

      // Binary WebSocket stream: JPEG bytes in, compact JSON out.
      const proto = window.location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${proto}://${window.location.host}/ws/stream`);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      let frameCount = 0;               // perf counters (kept on this closure)
      let lastFrameAt = 0;

      const releaseSlot = (seq) => {
        if (seq != null) inFlightRef.current.delete(seq);
        else inFlightRef.current.clear();
      };

      const handleResponse = (raw) => {
        let body = null;
        try { body = JSON.parse(raw); } catch { return; }
        // responses arrive per submitted frame; drop the OLDEST slot (the
        // server processes submissions strictly in order)
        const oldest = inFlightRef.current.keys().next();
        const seq = oldest.done ? null : oldest.value;
        const slot = seq != null ? inFlightRef.current.get(seq) : null;
        releaseSlot(seq);
        // stale response guard: a late packet must never rewind the HUD
        if (!body) return;
        if (typeof seq === "number" && seq < lastAppliedSeqRef.current) {
          return;
        }
        if (typeof seq === "number") lastAppliedSeqRef.current = seq;
        frameCount += 1;
        const now = performance.now();
        if (lastFrameAt && slot) {
          const dt = (now - lastFrameAt) / 1000;   // seconds between responses
          setPerf({
            fps: Math.round(1 / Math.max(dt, 0.001)),
            latencyMs: Math.round(now - slot.sentAt),
          });
        }
        lastFrameAt = now;
        if (onPredictionRef.current) {
          onPredictionRef.current(body);
        } else {
          setPrediction(body);
        }
      };

      const sendFrame = () => {
        // drop slots whose responses were lost (server down / GC pause):
        // bounded staleness, never a stalled stream
        const now = performance.now();
        for (const [s, slot] of inFlightRef.current) {
          if (now - slot.sentAt > STALE_TIMEOUT_MS) inFlightRef.current.delete(s);
        }
        if (inFlightRef.current.size >= MAX_IN_FLIGHT) return;
        const v2 = videoRef.current;
        const canvas2 = captureRef.current;
        if (!canvas2 || !v2 || !v2.videoWidth || ws.readyState !== 1) return;
        seqRef.current += 1;
        const seq = seqRef.current;
        const sentAt = performance.now();
        inFlightRef.current.set(seq, { sentAt });
        const ch = Math.round(canvas2.width * v2.videoHeight / v2.videoWidth);
        if (canvas2.height !== ch) canvas2.height = ch;
        drawCtx.drawImage(v2, 0, 0, canvas2.width, canvas2.height);
        const encode = offscreen
          ? () => canvas2.convertToBlob({ type: "image/jpeg", quality: JPEG_QUALITY })
          : () => new Promise((resolve) =>
              canvas2.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
        encode().then((blob) => {
          if (!blob || ws.readyState !== 1) {
            releaseSlot(seq);             // socket died mid-capture
            return;
          }
          blob.arrayBuffer().then((buf) => {
            ws.send(buf);
          }).catch(() => { releaseSlot(seq); });
        }).catch(() => { releaseSlot(seq); });
      };

      ws.onmessage = (ev) => {
        handleResponse(ev.data);
      };
      ws.onerror = () => { inFlightRef.current.clear(); };
      ws.onclose = () => { inFlightRef.current.clear(); };

      // Capture driver: requestVideoFrameCallback wakes exactly once per
      // camera frame (no duplicate captures, no missed frames between rAF
      // ticks); rAF fallback for browsers without rVFC.
      const useVFC = typeof v.requestVideoFrameCallback === "function";
      const driveVFC = () => {
        if (!loopActiveRef.current || !useVFC) return;
        vfcIdRef.current = v.requestVideoFrameCallback(() => {
          sendFrame();
          driveVFC();                       // schedule the NEXT camera frame
        });
      };
      const driveRAF = () => {
        if (!loopActiveRef.current || useVFC) return;
        timerRef.current = requestAnimationFrame(() => {
          sendFrame();
          driveRAF();
        });
      };
      ws.onopen = () => {
        loopActiveRef.current = true;
        if (useVFC) driveVFC();
        else driveRAF();
        setStatus("live");
      };
    } catch {
      setStatus("error");    // permission denied / no camera
    }
  }, []);

  useEffect(() => {
    if (active) start();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return { videoRef, status, prediction, perf, start, stop };
}
