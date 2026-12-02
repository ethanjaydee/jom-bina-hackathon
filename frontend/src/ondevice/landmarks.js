/**
 * Browser landmark extraction -> the 258-float vector, in the SAME
 * anatomical left/right convention the models were trained on
 * (docs/ondevice_spec.md §1): left-hand block pairs with pose wrist 15,
 * right-hand block with pose wrist 16, computed on UNMIRRORED frames.
 *
 * MediaPipe tasks-vision JS output: holistic.landmarks[0] (33 pose),
 * holistic.handLandmarks[0] (left), [1] (right) - the JS Holistic
 * Landmarker already emits ANATOMICAL slots (same as Python). For the
 * Pose+Hand fallback, hand slots are assigned by wrist proximity to
 * pose wrists 15/16 (never by handedness label - that assumes a
 * selfie-mirrored image and flips on our unmirrored frames).
 */

export const POSE_WRIST_LEFT = 15;
export const POSE_WRIST_RIGHT = 16;

/** HolisticLandmarker result -> (258,) Float32Array (preallocated).
 * res.landmarks: [pose(33)], res.faceLandmarks, res.leftHandLandmarks,
 * res.rightHandLandmarks (JS API naming). */
export function extractHolistic(res, out) {
  out.fill(0);
  const pose = res.landmarks && res.landmarks[0];
  if (pose && pose.length === 33) {
    for (let i = 0; i < 33; i++) {
      out[i * 4] = pose[i].x;
      out[i * 4 + 1] = pose[i].y;
      out[i * 4 + 2] = pose[i].z;
      out[i * 4 + 3] = pose[i].visibility !== undefined ? pose[i].visibility : 0.9;
    }
  }
  writeHand(out, 132, res.leftHandLandmarks && res.leftHandLandmarks[0]);
  writeHand(out, 195, res.rightHandLandmarks && res.rightHandLandmarks[0]);
  return out;
}

function writeHand(out, base, lms) {
  if (!lms || lms.length !== 21) return;    // missing hand stays all zeros
  for (let i = 0; i < 21; i++) {
    out[base + i * 3] = lms[i].x;
    out[base + i * 3 + 1] = lms[i].y;
    out[base + i * 3 + 2] = lms[i].z;
  }
}

/** Pose + Hand landmarkers fallback: pose result + hand results ->
 * (258,) vector, hands assigned to slots by WRIST PROXIMITY to pose
 * wrists 15/16 (the trained convention; handedness labels are ignored
 * because they assume a mirrored input). `hands` is the HandLandmarker
 * result.landmarks array (0..N hands, no side info). */
export function extractPoseHands(poseLms, hands, out) {
  out.fill(0);
  let lw, rw;
  if (poseLms && poseLms.length === 33) {
    for (let i = 0; i < 33; i++) {
      out[i * 4] = poseLms[i].x;
      out[i * 4 + 1] = poseLms[i].y;
      out[i * 4 + 2] = poseLms[i].z;
      out[i * 4 + 3] = poseLms[i].visibility !== undefined ? poseLms[i].visibility : 0.9;
    }
    lw = { x: poseLms[POSE_WRIST_LEFT].x, y: poseLms[POSE_WRIST_LEFT].y };
    rw = { x: poseLms[POSE_WRIST_RIGHT].x, y: poseLms[POSE_WRIST_RIGHT].y };
  }
  if (!lw || !hands || hands.length === 0) return out;
  // assign each detected hand to the left/right slot by wrist distance
  const used = { left: false, right: false };
  for (const lms of hands) {
    if (!lms || lms.length !== 21) continue;
    const w = lms[0];
    let slot = null;
    const dL = Math.hypot(w.x - lw.x, w.y - lw.y);
    const dR = Math.hypot(w.x - rw.x, w.y - rw.y);
    if (dL <= dR && !used.left) slot = 132;        // left block
    else if (dR < dL && !used.right) slot = 195;   // right block
    else if (!used.left) slot = 132;               // both taken: nearest free
    else if (!used.right) slot = 195;
    if (slot === null) continue;
    used[slot === 132 ? "left" : "right"] = true;
    writeHand(out, slot, lms);
  }
  return out;
}

/** Overlay landmarks in the server wire format (null-preserved pose slots,
 * hands keyed by anatomical side) from a 258-vector - for the /demo canvas. */
export function overlayFromKp(kp) {
  const pose = [];
  let posePresent = false;
  for (let i = 0; i < 132; i++) if (kp[i] !== 0) { posePresent = true; break; }
  for (let i = 0; i < 33; i++) {
    if (!posePresent) { pose.push(null); continue; }
    const vis = kp[i * 4 + 3];
    pose.push(vis >= 0.5 ? [round4(kp[i * 4]), round4(kp[i * 4 + 1])] : null);
  }
  const hand = (base) => {
    let present = false;
    for (let i = 0; i < 63; i++) if (kp[base + i] !== 0) { present = true; break; }
    const pts = [];
    for (let i = 0; i < 21; i++) {
      pts.push(present ? [round4(kp[base + i * 3]), round4(kp[base + i * 3 + 1])] : null);
    }
    return present ? pts : [];
  };
  return { pose, left_hand: hand(132), right_hand: hand(195) };
}

function round4(v) { return Math.round(v * 10000) / 10000; }
