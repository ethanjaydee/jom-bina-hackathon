/**
 * Cloud-mode camera capture: getUserMedia() + canvas -> JPEG -> /api/predict.
 *
 * The server (deployed with ISYARATKU_FRAME_SOURCE=browser) feeds these
 * browser frames into the same MediaPipe/SignNet pipeline, so the VISITOR's
 * webcam does the recognition. The VISUAL feed is the local <video> element
 * itself (zero round-trip, never flickers); only the lightweight JSON
 * prediction (current sign / glosses / landmarks) comes back from the server
 * and is drawn on the transparent canvas overlay + HUD.
 *
 * Out-of-order response protection: every request carries a monotonic `seq`,
 * a response with seq older than the newest one already applied is discarded
 * (a late packet can never overwrite newer HUD predictions or glosses), and
 * at most one request is in flight at a time so the setInterval loop never
 * queues overlapping requests.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const SEND_INTERVAL_MS = 100;   // ~10 inference requests/sec (video stays 30fps local)
const FRAME_WIDTH = 640;

export default function useBrowserCamera(active) {
  const videoRef = useRef(null);      // VISIBLE local webcam element (mirrored)
  const captureRef = useRef(null);    // offscreen capture canvas (never mounted)
  const timerRef = useRef(null);
  const seqRef = useRef(0);           // monotonic request counter
  const inFlightRef = useRef(false);  // one request at a time, never queue
  const lastAppliedSeqRef = useRef(0); // discard responses older than this
  const [status, setStatus] = useState("idle"); // idle|requesting|live|error
  const [prediction, setPrediction] = useState(null); // latest applied response

  const stop = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    inFlightRef.current = false;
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

      // offscreen capture canvas: scaled JPEG snapshots of the local video
      const capture = document.createElement("canvas");
      captureRef.current = capture;

      const sendFrame = async () => {
        if (inFlightRef.current) return;   // never overlap requests
        const v2 = videoRef.current;
        const canvas = captureRef.current;
        if (!canvas || !v2 || !v2.videoWidth) return;
        inFlightRef.current = true;
        seqRef.current += 1;
        const seq = seqRef.current;
        try {
          const scale = FRAME_WIDTH / v2.videoWidth;
          canvas.width = FRAME_WIDTH;
          canvas.height = Math.round(v2.videoHeight * scale);
          canvas.getContext("2d").drawImage(v2, 0, 0, canvas.width, canvas.height);
          const blob = await new Promise((resolve) =>
            canvas.toBlob(resolve, "image/jpeg", 0.8));
          if (!blob) return;
          const r = await fetch("/api/predict", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ seq, frame: await _blobToBase64(blob) }),
          });
          if (!r.ok) return;
          const body = await r.json();
          // stale response guard: a late packet must never rewind the HUD
          if (body && typeof body.seq === "number" && body.seq >= lastAppliedSeqRef.current) {
            lastAppliedSeqRef.current = body.seq;
            setPrediction(body);
          }
        } catch {
          /* server briefly unreachable - the next tick retries */
        } finally {
          inFlightRef.current = false;
        }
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

  return { videoRef, status, prediction, start, stop };
}

async function _blobToBase64(blob) {
  const buf = await blob.arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(buf);
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}
