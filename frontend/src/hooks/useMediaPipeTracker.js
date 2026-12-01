/**
 * Browser-side MediaPipe landmark tracking for the /demo page.
 *
 * Runs HandLandmarker + PoseLandmarker (the two verified tasks-vision web
 * models - the combined full-body detector is not available in the standard
 * web build) in VIDEO mode directly on the local <video> element, and
 * produces:
 *   - landmarks: {pose, leftHand, rightHand} in normalized coords, for the
 *     transparent overlay canvas drawn on top of the mirrored video;
 *   - keypoints258: Float32Array(258) — pose 33×4 + left hand 21×3 +
 *     right hand 21×3, the exact feature layout the server's SignNet models
 *     expect (demo.py extract()), sent alongside each prediction request;
 *   - hand63: Float32Array(63) — wrist-relative normalized hand vector for
 *     Spell mode (server normalize_hand63() runs its own normalization, so
 *     this is the raw xyz flattening of the primary hand).
 *
 * Performance contract (fixes the laggy-tracking regression):
 *   - GPU delegate requested for both landmarkers, CPU fallback only when
 *     GPU initialization throws (headless/VM WebGL stacks).
 *   - Detection runs on a steady ~20-25 FPS cadence (DETECT_INTERVAL_MS
 *     ~45ms) decoupled from the display refresh rate, so the overlay and
 *     <video> never fight the detector for the main thread.
 *   - In Spell mode only the HandLandmarker runs (PoseLandmarker is skipped
 *     entirely), halving per-frame compute for fingerspelling.
 *
 * Handedness parity with training: the models were trained on UNMIRRORED
 * frames where left_hand = the subject's anatomical LEFT hand. MediaPipe
 * (>= 0.10.5) labels handedness by anatomical side on the unflipped camera
 * image, so categoryName "Left" IS the subject's left hand. The visible
 * <video> is mirrored with scaleX(-1) for display only — the keypoint
 * vector must carry the UNMIRRORED coordinates.
 *
 * StrictMode safety: the landmarker pair lives in a MODULE-LEVEL SINGLETON
 * promise, so React's double mount/unmount cannot close an active
 * landmarker mid-stream; the second mount simply awaits the same instance.
 *
 * Timestamps: strictly increasing integers (performance.now() floors, bumped
 * by 1 when the clock stalls) so detectForVideo never throws the
 * monotonic-timestamp error.
 */
import { useEffect, useRef, useState } from "react";
import { FilesetResolver, HandLandmarker, PoseLandmarker } from "@mediapipe/tasks-vision";

// Local-first asset resolution with automatic CDN fallback: if the .wasm/.task
// files are not deployed under /mediapipe/, fall back to Google Storage /
// jsDelivr so tracking still initializes in every environment.
const WASM_LOCAL = "/mediapipe/wasm";
const WASM_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";
const HAND_MODEL_URLS = [
  "/mediapipe/models/hand_landmarker.task",
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
];
const POSE_MODEL_URLS = [
  "/mediapipe/models/pose_landmarker_lite.task",
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
];

// ~20-25 detections/sec: decoupled from the display refresh rate, low enough
// that detectForVideo + keypoint packing never saturate the main thread and
// starve the overlay/UI, high enough that the 12-frame server buffer fills
// in well under a second.
const DETECT_INTERVAL_MS = 45;

// Module-level singletons: the landmarker instances + the init promise.
// StrictMode's double effect reuses them; a failed init clears the promise
// so a remount can retry. Kept SEPARATELY so Spell mode can load the hand
// landmarker without paying for (or waiting on) the pose landmarker.
let sharedPromise = null;          // {handLandmarker, poseLandmarker}
let handOnlyPromise = null;        // {handLandmarker} (Spell mode fast path)

function firstAvailable(urls) {
  // Probe with a HEAD-ish range request; return the first URL that exists.
  return urls.reduce(
    (chain, url) =>
      chain.catch(() =>
        fetch(url, { method: "HEAD" }).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return url;
        })
      ),
    Promise.reject(new Error("no urls"))
  );
}

async function _resolveFileset() {
  // Try local wasm dir first, fall back to the jsDelivr CDN copy.
  try {
    const fileset = await FilesetResolver.forVisionTasks(WASM_LOCAL);
    // verify the SIMD wasm actually resolves (a dev server SPA fallback
    // would return index.html with a 200 and break loading later)
    const probe = await fetch(`${WASM_LOCAL}/vision_wasm_internal.wasm`, { method: "HEAD" });
    if (!probe.ok) throw new Error("local wasm missing");
    return fileset;
  } catch {
    return FilesetResolver.forVisionTasks(WASM_CDN);
  }
}

function _createHandLandmarker(fileset, handModel, delegate) {
  return HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: handModel, delegate },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.35,
    minHandPresenceConfidence: 0.35,
    minTrackingConfidence: 0.35,
  });
}

function _createPoseLandmarker(fileset, poseModel, delegate) {
  return PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: poseModel, delegate },
    runningMode: "VIDEO",
    numPoses: 1,
    minPoseDetectionConfidence: 0.4,
    minTrackingConfidence: 0.4,
  });
}

// GPU delegate first, CPU fallback: some headless/VM browsers have a WebGL
// stack that initializes then fails mid-detection, so a delegate error
// retries once on CPU instead of killing tracking entirely.
async function _createOrFallback(creator) {
  try {
    return await creator("GPU");
  } catch {
    return creator("CPU");
  }
}

async function _getHandLandmarker() {
  // hand landmarker only (Spell mode): pose is never even downloaded
  if (sharedPromise) return sharedPromise;
  if (handOnlyPromise) return handOnlyPromise;
  handOnlyPromise = (async () => {
    const fileset = await _resolveFileset();
    const handModel = await firstAvailable(HAND_MODEL_URLS);
    return { handLandmarker: await _createOrFallback(
      (delegate) => _createHandLandmarker(fileset, handModel, delegate)) };
  })();
  handOnlyPromise.catch(() => { handOnlyPromise = null; });
  return handOnlyPromise;
}

async function getSharedLandmarkers() {
  if (!sharedPromise) {
    sharedPromise = (async () => {
      const fileset = await _resolveFileset();
      const handModel = await firstAvailable(HAND_MODEL_URLS);
      const poseModel = await firstAvailable(POSE_MODEL_URLS);
      const handLandmarker = await _createOrFallback(
        (delegate) => _createHandLandmarker(fileset, handModel, delegate));
      const poseLandmarker = await _createOrFallback(
        (delegate) => _createPoseLandmarker(fileset, poseModel, delegate));
      return { handLandmarker, poseLandmarker };
    })();
    // A failed init must not poison the singleton forever: clear it so a
    // remount (or user retry) can try again.
    sharedPromise.catch(() => { sharedPromise = null; });
  }
  return sharedPromise;
}

function _packPose(poseLandmarks) {
  // 33 × (x, y, z, visibility) — matches demo.py extract()'s pose layout.
  const out = new Float32Array(132);
  if (poseLandmarks && poseLandmarks.length === 33) {
    for (let i = 0; i < 33; i++) {
      const l = poseLandmarks[i];
      out[i * 4] = l.x;
      out[i * 4 + 1] = l.y;
      out[i * 4 + 2] = l.z;
      out[i * 4 + 3] = l.visibility ?? 0;
    }
  }
  return out;
}

function _packHand(handLandmarks) {
  // 21 × (x, y, z); a missing hand stays all zeros, like the server expects.
  const out = new Float32Array(63);
  if (handLandmarks && handLandmarks.length === 21) {
    for (let i = 0; i < 21; i++) {
      const l = handLandmarks[i];
      out[i * 3] = l.x;
      out[i * 3 + 1] = l.y;
      out[i * 3 + 2] = l.z;
    }
  }
  return out;
}

function _wristNormalize63(handLandmarks) {
  // 21 landmarks -> (63,) wrist-relative, palm-scaled vector — the SAME
  // normalization as the server's normalize_hand63() (wrist = origin, scale
  // = mean wrist->knuckle distance of landmarks 1, 5, 9, 13, 17), so Spell
  // mode inference sees the training feature space.
  const raw = _packHand(handLandmarks);
  if (float32SumAbs(raw) < 1e-6) return null;
  const pts = [];
  for (let i = 0; i < 21; i++) pts.push([raw[i * 3], raw[i * 3 + 1], raw[i * 3 + 2]]);
  const [wx, wy, wz] = pts[0];
  const knuckleIdx = [1, 5, 9, 13, 17];
  let scale = 0;
  for (const k of knuckleIdx) {
    const p = pts[k];
    scale += Math.hypot(p[0] - wx, p[1] - wy, p[2] - wz);
  }
  scale /= knuckleIdx.length;
  if (scale < 1e-6) return null;
  const out = new Float32Array(63);
  for (let i = 0; i < 21; i++) {
    const p = pts[i];
    out[i * 3] = (p[0] - wx) / scale;
    out[i * 3 + 1] = (p[1] - wy) / scale;
    out[i * 3 + 2] = (p[2] - wz) / scale;
  }
  return out;
}

function float32SumAbs(arr) {
  let s = 0;
  for (let i = 0; i < arr.length; i++) s += Math.abs(arr[i]);
  return s;
}

function _splitByHandedness(hres) {
  // hres.handedness is parallel to hres.landmarks. Since tasks-vision
  // 0.10.5 the labels are ANATOMICAL on the unmirrored image: "Left" is
  // the subject's left hand, "Right" the subject's right — the exact
  // convention demo.py's Holistic extractor used to build the training
  // keypoints (left_hand slot 132..194, right_hand slot 195..257). The
  // visible <video> is mirrored for DISPLAY only; these normalized
  // coordinates must stay unflipped so the server's normalize() sees the
  // training feature space.
  const hands = { left: null, right: null };
  const lm = hres.landmarks || [];
  const hd = hres.handednesses || hres.handedness || [];
  for (let i = 0; i < lm.length; i++) {
    const label = hd[i] && hd[i][0] ? hd[i][0].categoryName : "";
    if (label === "Left") hands.left = lm[i];
    else if (label === "Right") hands.right = lm[i];
  }
  return hands;
}

function _waitLoadedData(video) {
  // Resolve once the <video> has real frame data: loadeddata fired AND
  // readyState >= 2 AND nonzero dimensions. Polls as a safety net because
  // srcObject can reach HAVE_CURRENT_DATA before any listener attaches.
  return new Promise((resolve) => {
    const ok = () => video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
    if (ok()) { resolve(); return; }
    const finish = () => {
      if (ok()) {
        clearInterval(poll);
        video.removeEventListener("loadeddata", finish);
        resolve();
      }
    };
    const poll = setInterval(finish, 100);
    video.addEventListener("loadeddata", finish);
  });
}

/**
 * @param {React.RefObject<HTMLVideoElement>} videoRef the live <video>
 * @param {boolean} active start tracking when true
 * @param {string} mode "BIM" | "ASL" | "SPELL" — Spell runs the hand
 *        landmarker only (the pose model is skipped, halving compute).
 */
export default function useMediaPipeTracker(videoRef, active, mode = "BIM") {
  const [landmarks, setLandmarks] = useState(null);  // {pose, leftHand, rightHand}
  const [handCount, setHandCount] = useState(0);
  const [mpStatus, setMpStatus] = useState("idle");  // idle|loading|ready|error
  const [mpError, setMpError] = useState("");
  const rafRef = useRef(null);
  const lastTsRef = useRef(0);
  const modeRef = useRef(mode);
  modeRef.current = mode;          // read inside the rAF loop without re-subscribing
  const latestRef = useRef({ landmarks: null, keypoints258: null, hand63: null, handCount: 0 });

  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    const video = videoRef.current;
    if (!video) return undefined;

    const loop = async () => {
      setMpStatus("loading");
      try {
        // readiness first: never call detectForVideo on an empty buffer
        await _waitLoadedData(video);
        if (cancelled) return;
        const wantPose = modeRef.current !== "SPELL";
        const { handLandmarker, poseLandmarker } = wantPose
          ? await getSharedLandmarkers()
          : await _getHandLandmarker();
        if (cancelled) return;

        let lastDetectAt = 0;
        const detect = () => {
          rafRef.current = requestAnimationFrame(detect);
          if (cancelled) return;
          if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
          // steady ~20-25 FPS detection cadence, decoupled from the display
          // refresh rate (rAF runs at 60-120Hz - detecting every tick
          // saturated the main thread and made the overlay lag)
          const t = performance.now();
          if (t - lastDetectAt < DETECT_INTERVAL_MS) return;
          lastDetectAt = t;

          // strictly increasing integer timestamps
          const now = Math.floor(t);
          const ts = now > lastTsRef.current ? now : lastTsRef.current + 1;
          lastTsRef.current = ts;

          try {
            const hres = handLandmarker.detectForVideo(video, ts);
            const needPose = modeRef.current !== "SPELL";
            // PoseLandmarker runs ONLY in BIM/ASL modes: Spell mode's
            // fingerspelling never uses pose, so skipping it halves the
            // per-frame MediaPipe compute.
            const pres = needPose && poseLandmarker
              ? poseLandmarker.detectForVideo(video, ts)
              : null;

            const hands = _splitByHandedness(hres);
            const pose = (pres && pres.landmarks && pres.landmarks[0]) || null;

            // 258-float vector: pose 33×4 + left 21×3 + right 21×3
            const keypoints258 = new Float32Array(258);
            keypoints258.set(_packPose(pose), 0);
            keypoints258.set(_packHand(hands.left), 132);
            keypoints258.set(_packHand(hands.right), 195);

            // (63,) wrist-relative hand vector for Spell mode: the primary
            // (first detected) hand, normalized exactly like the server's
            // normalize_hand63() (wrist origin + palm scale).
            const primary = hres.landmarks && hres.landmarks.length ? hres.landmarks[0] : null;
            const hand63 = primary ? _wristNormalize63(primary) : null;

            const nHands = (hres.landmarks || []).length;
            latestRef.current = {
              landmarks: { pose, leftHand: hands.left, rightHand: hands.right },
              keypoints258, hand63, handCount: nHands,
            };
            setLandmarks({ pose, leftHand: hands.left, rightHand: hands.right });
            setHandCount(nHands);
            setMpStatus((s) => (s === "ready" ? s : "ready"));
          } catch {
            // a single failed detection (e.g. mid-resolution change) must
            // not kill the loop; the next frame retries
          }
        };
        rafRef.current = requestAnimationFrame(detect);
      } catch (e) {
        if (cancelled) return;
        setMpStatus("error");
        setMpError(String((e && e.message) || e));
      }
    };
    loop();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, videoRef]);

  return { landmarks, handCount, status: mpStatus, error: mpError, latest: latestRef };
}
