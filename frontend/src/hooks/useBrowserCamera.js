/**
 * Cloud-mode camera capture: getUserMedia() + canvas -> JSON /api/predict_keypoints.
 *
 * The browser-side MediaPipe tracker (useMediaPipeTracker) extracts the
 * 258-float keypoint vector locally; this hook streams those keypoints to
 * the server, which runs the SignNet / ASL / Spell inference on its main
 * thread and returns the live prediction snapshot (current sign, glosses,
 * landmarks for the overlay). The VISUAL feed stays the local <video>
 * element (zero round-trip, never flickers).
 *
 * getUserMedia requests lightweight 640x480@30 dimensions: MediaPipe and the
 * capture JPEG both process 4x fewer pixels than a 720p/1080p track, which
 * keeps the tracker at its steady 20-25 FPS cadence.
 *
 * Out-of-order response protection: every request carries a monotonic `seq`,
 * a response with seq older than the newest one already applied is discarded
 * (a late packet can never overwrite newer HUD predictions or glosses), and
 * at most one request is in flight at a time so the interval loop never
 * queues overlapping requests. The in-flight flag is released in a finally
 * block so a network failure can never stall the loop.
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
  const keypointsRef = useRef(null);  // latest MediaPipe keypoint payloads
  const [status, setStatus] = useState("idle"); // idle|requesting|live|error
  const [prediction, setPrediction] = useState(null); // latest applied response

  // setKeypoints: the MediaPipe tracker (useMediaPipeTracker) publishes its
  // latest 258-float vector / (63,) spell vector here so every
  // /api/predict_keypoints request carries live keypoints.
  const setKeypoints = useCallback((kp) => {
    keypointsRef.current = kp;
  }, []);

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
      // lightweight track: 640x480@30 is plenty for landmark detection and
      // keeps both the browser tracker and the server JPEG path fast
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 },
          facingMode: "user",
        },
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
          const payload = { seq, frame: await _blobToBase64(blob) };
          // attach the latest browser-side MediaPipe keypoints (258-vector
          // for BIM/ASL + 63-vector for Spell) to every prediction request
          const kp = keypointsRef.current;
          if (kp) {
            if (kp.keypoints258) payload.keypoints = Array.from(kp.keypoints258);
            if (kp.hand63) payload.hand63 = Array.from(kp.hand63);
          }
          const r = await fetch("/api/predict_keypoints", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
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
          // ALWAYS release the gate: a thrown fetch/toBlob error must never
          // stall the prediction loop permanently.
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

  return { videoRef, status, prediction, start, stop, setKeypoints };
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
