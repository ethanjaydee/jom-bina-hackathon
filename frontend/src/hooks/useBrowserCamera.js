/**
 * Local webcam preview + binary WebSocket frame stream for /demo.
 *
 * The user's camera renders DIRECTLY in a mirrored <video autoPlay playsInline
 * muted /> (60 FPS constraints, 640x480) - the browser composites every frame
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

export default function useBrowserCamera(active, onPrediction, sessionId) {
  const videoRef = useRef(null);      // VISIBLE local webcam element (mirrored)
  const captureRef = useRef(null);    // offscreen capture canvas (never mounted)
  const wsRef = useRef(null);         // WebSocket to /ws/stream
  const pingWsRef = useRef(null);     // separate socket keeps RTT off the frame path
  const pingTimerRef = useRef(null);
  const pingSeqRef = useRef(0);
  const pendingPingsRef = useRef(new Map());
  const timerRef = useRef(null);      // rAF fallback handle
  const vfcIdRef = useRef(null);      // requestVideoFrameCallback handle
  const seqRef = useRef(0);           // monotonic message counter
  const inFlightRef = useRef(new Map()); // seq -> {sentAt} awaiting response
  const loopActiveRef = useRef(false);
  const lastAppliedSeqRef = useRef(0); // discard responses older than this
  const onPredictionRef = useRef(onPrediction);
  onPredictionRef.current = onPrediction;
  const profileRef = useRef(null);
  const profileEnabled = new URLSearchParams(window.location.search).get("debug") === "1";
  const [status, setStatus] = useState("idle"); // idle|requesting|live|error
  const [prediction, setPrediction] = useState(null); // latest applied response
  const [perf, setPerf] = useState(null);            // {fps, latencyMs}

  const recordProfileStage = useCallback((name, valueMs) => {
    const profile = profileRef.current;
    if (!profile || !Number.isFinite(valueMs)) return;
    const values = profile.stages[name] || (profile.stages[name] = []);
    if (values.length >= 5000) values.shift();
    values.push(valueMs);
  }, []);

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
    if (pingTimerRef.current) {
      clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
    const pingWs = pingWsRef.current;
    if (pingWs) {
      try { pingWs.close(); } catch { /* already closed */ }
      pingWsRef.current = null;
    }
    pendingPingsRef.current.clear();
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
      if (profileEnabled) {
        profileRef.current = {
          enabled: true,
          startedAt: performance.now(),
          stages: {},
        };
        window.__ISYARATKU_PROFILE__ = profileRef.current;
      }

      const { canvas, offscreen } = makeOffscreenCanvas();
      captureRef.current = canvas;
      const drawCtx = offscreen
        ? canvas.getContext("2d", { alpha: false, desynchronized: true })
        : canvas.getContext("2d", { alpha: false });

      // Binary WebSocket stream: JPEG bytes in, compact JSON out. The
      // X-Session-Id subprotocol header routes this socket to its OWN
      // server-side session (its own recognizer state + landmarker), so a
      // second visitor's stream never shares ours.
      const proto = window.location.protocol === "https:" ? "wss" : "ws";
      const wsUrl = new URL(`${proto}://${window.location.host}/ws/stream`);
      if (sessionId) wsUrl.searchParams.set("session", sessionId);
      const ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      const pingWs = new WebSocket(`${proto}://${window.location.host}/ws/ping`);
      pingWsRef.current = pingWs;
      pingWs.onmessage = (event) => {
        let body;
        try { body = JSON.parse(event.data); } catch { return; }
        if (body.type !== "pong") return;
        const sentAt = pendingPingsRef.current.get(body.id);
        if (sentAt == null) return;
        pendingPingsRef.current.delete(body.id);
        const rttMs = performance.now() - sentAt;
        recordProfileStage("websocket_ping_rtt_ms", rttMs);
        fetch("/api/profile/rtt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rtt_ms: rttMs }),
        }).catch(() => {});
      };
      pingTimerRef.current = setInterval(() => {
        if (pingWs.readyState !== WebSocket.OPEN) return;
        const now = performance.now();
        for (const [id, sentAt] of pendingPingsRef.current) {
          if (now - sentAt > 15000) pendingPingsRef.current.delete(id);
        }
        if (pendingPingsRef.current.size) return;
        pingSeqRef.current += 1;
        const id = pingSeqRef.current;
        pendingPingsRef.current.set(id, now);
        pingWs.send(JSON.stringify({ type: "ping", id }));
      }, 5000);

      let lastFrameAt = 0;
      let lastVideoFrameAt = null;

      const releaseSlot = (seq) => {
        if (seq != null) inFlightRef.current.delete(seq);
        else inFlightRef.current.clear();
      };

      const handleResponse = (raw) => {
        const receivedAt = performance.now();
        const responseStartedAt = receivedAt;
        let body = null;
        try { body = JSON.parse(raw); } catch { return; }
        recordProfileStage("response_parse_ms", performance.now() - responseStartedAt);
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
        const now = receivedAt;
        if (lastFrameAt && slot) {
          const dt = (now - lastFrameAt) / 1000;   // seconds between responses
          recordProfileStage("tracking_frame_interval_ms", dt * 1000);
          recordProfileStage("end_to_end_latency_ms", now - slot.sentAt);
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
        recordProfileStage("response_receive_apply_ms", performance.now() - responseStartedAt);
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
        const captureStartedAt = performance.now();
        drawCtx.drawImage(v2, 0, 0, canvas2.width, canvas2.height);
        recordProfileStage("canvas_capture_ms", performance.now() - captureStartedAt);
        // CLIENT TIMESTAMP: the monotonic ms when THIS camera frame was
        // captured (rVFC presentationTime when available). The server
        // builds its time-based sequence logic on this clock, so network
        // jitter/drops cannot distort the sign segmentation timing.
        const frameTimeMs = lastVideoFrameAt != null
          ? lastVideoFrameAt
          : sentAt;
        const encode = offscreen
          ? () => canvas2.convertToBlob({ type: "image/jpeg", quality: JPEG_QUALITY })
          : () => new Promise((resolve) =>
              canvas2.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
        const encodeStartedAt = performance.now();
        encode().then((blob) => {
          recordProfileStage("jpeg_encode_ms", performance.now() - encodeStartedAt);
          if (!blob || ws.readyState !== 1) {
            releaseSlot(seq);             // socket died mid-capture
            return;
          }
          const uploadStartedAt = performance.now();
          blob.arrayBuffer().then((buf) => {
            recordProfileStage("upload_buffer_prepare_ms", performance.now() - uploadStartedAt);
            const sendStartedAt = performance.now();
            // binary frame format: 4-byte little-endian client timestamp
            // (ms, monotonic) followed by the JPEG bytes
            const payload = new Uint8Array(4 + buf.byteLength);
            new DataView(payload.buffer).setUint32(0, Math.min(
              Math.max(Math.round(frameTimeMs), 0), 0xFFFFFFFF), true);
            payload.set(new Uint8Array(buf), 4);
            ws.send(payload);
            recordProfileStage("websocket_send_call_ms", performance.now() - sendStartedAt);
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
        vfcIdRef.current = v.requestVideoFrameCallback((callbackNow, metadata) => {
          const frameAt = metadata && Number.isFinite(metadata.presentationTime)
            ? metadata.presentationTime : callbackNow;
          if (lastVideoFrameAt != null) {
            recordProfileStage("camera_frame_interval_ms", frameAt - lastVideoFrameAt);
          }
          lastVideoFrameAt = frameAt;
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
  }, [profileEnabled, recordProfileStage, sessionId]);

  useEffect(() => {
    if (active) start();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return { videoRef, status, prediction, perf, start, stop, recordProfileStage };
}
