/**
 * Cloud-mode camera capture: getUserMedia() + canvas -> JPEG -> WebSocket.
 *
 * The server (deployed with ISYARATKU_FRAME_SOURCE=browser) feeds these
 * browser frames into the same MediaPipe/SignNet pipeline, so the VISITOR's
 * webcam does the recognition. The annotated result still comes back via
 * the /video_feed MJPEG stream.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const SEND_INTERVAL_MS = 33;   // ~30 fps to the server
const FRAME_WIDTH = 640;

export default function useBrowserCamera(active) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const wsRef = useRef(null);
  const timerRef = useRef(null);
  const [status, setStatus] = useState("idle"); // idle|requesting|live|error

  const stop = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (wsRef.current) {
      try { wsRef.current.close(); } catch { /* already closed */ }
      wsRef.current = null;
    }
    const v = videoRef.current;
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
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: FRAME_WIDTH }, facingMode: "user" },
        audio: false,
      });
      const v = videoRef.current;
      if (!v) return;
      v.srcObject = stream;
      await v.play().catch(() => {});

      const proto = window.location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${proto}://${window.location.host}/ws/frames`);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      await new Promise((resolve, reject) => {
        ws.onopen = resolve;
        ws.onerror = reject;
        setTimeout(() => reject(new Error("ws timeout")), 5000);
      }).catch(() => {
        setStatus("error");
        stream.getTracks().forEach((t) => t.stop());
        return;
      });

      const sendFrame = () => {
        const canvas = canvasRef.current;
        const v2 = videoRef.current;
        if (!canvas || !v2 || !v2.videoWidth) return;
        const scale = FRAME_WIDTH / v2.videoWidth;
        canvas.width = FRAME_WIDTH;
        canvas.height = Math.round(v2.videoHeight * scale);
        canvas.getContext("2d").drawImage(v2, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (blob && wsRef.current && wsRef.current.readyState === 1) {
              blob.arrayBuffer().then((buf) => wsRef.current.send(buf));
            }
          },
          "image/jpeg",
          0.8
        );
      };
      timerRef.current = setInterval(sendFrame, SEND_INTERVAL_MS);
      setStatus("live");
    } catch {
      setStatus("error");    // permission denied / no camera
    }
  }, []);

  useEffect(() => {
    if (active) start();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return { videoRef, canvasRef, status, start, stop };
}
