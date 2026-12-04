/**
 * Browser landmark extraction -> the 258-float vector, in the SAME
 * anatomical left/right convention the models were trained on
 * (docs/ondevice_spec.md §1): left-hand block pairs with pose wrist 15,
 * right-hand block with pose wrist 16, computed on UNMIRRORED frames.
 */

export const POSE_SHOULDER_LEFT = 11;
export const POSE_SHOULDER_RIGHT = 12;
export const POSE_WRIST_LEFT = 15;
export const POSE_WRIST_RIGHT = 16;

export const LEFT_HAND_BASE = 132;
export const RIGHT_HAND_BASE = 195;

// Defaults calibrated to 4:3 upper-body webcam framing (y=0 top, y=1 bottom).
// Hysteresis (drop > raise) prevents chatter when wrists hover near lower chest.
const DEFAULT_SHOULDER_Y = 0.44;
const DEFAULT_SHOULDER_CENTER_X = 0.5;
const DEFAULT_SHOULDER_WIDTH = 0.28;
const RAISE_OFFSET_SW = 0.95;   // raised when wrist.y < shoulderY + 0.95 * shoulderW
const DROP_OFFSET_SW = 1.15;    // dropped when wrist.y > shoulderY + 1.15 * shoulderW
const CHEST_TOP_OFFSET_SW = 0.35;
const CHEST_HALF_WIDTH_SW = 0.95;

/** The tasks-vision HolisticLandmarker returns each part as an array of people
 * ([[lm, lm, ...]]); older/other builds return the flat list. Accept both. */
function firstSet(v) {
  if (!v || v.length === 0) return null;
  return Array.isArray(v[0]) ? v[0] : v;
}

/** HolisticLandmarker result -> (258,) Float32Array (preallocated).
 * NOTE: the pose lives in `res.poseLandmarks` (NOT `res.landmarks`, which is
 * the PoseLandmarker field and is undefined on a HolisticLandmarker result). */
export function extractHolistic(res, out) {
  out.fill(0);
  const pose = firstSet(res.poseLandmarks || res.landmarks);
  if (pose && pose.length === 33) {
    for (let i = 0; i < 33; i++) {
      out[i * 4] = pose[i].x;
      out[i * 4 + 1] = pose[i].y;
      out[i * 4 + 2] = pose[i].z;
      out[i * 4 + 3] = pose[i].visibility !== undefined ? pose[i].visibility : 0.9;
    }
  }
  writeHand(out, LEFT_HAND_BASE, firstSet(res.leftHandLandmarks));
  writeHand(out, RIGHT_HAND_BASE, firstSet(res.rightHandLandmarks));
  return out;
}

function writeHand(out, base, lms) {
  if (!lms || lms.length !== 21) return;
  for (let i = 0; i < 21; i++) {
    out[base + i * 3] = lms[i].x;
    out[base + i * 3 + 1] = lms[i].y;
    out[base + i * 3 + 2] = lms[i].z;
  }
}

/** Pose + Hand landmarkers fallback: hands assigned by wrist proximity to
 * pose wrists 15/16 (ignores mirrored handedness labels). */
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
  const used = { left: false, right: false };
  for (const lms of hands) {
    if (!lms || lms.length !== 21) continue;
    const w = lms[0];
    let slot = null;
    const dL = Math.hypot(w.x - lw.x, w.y - lw.y);
    const dR = Math.hypot(w.x - rw.x, w.y - rw.y);
    if (dL <= dR && !used.left) slot = LEFT_HAND_BASE;
    else if (dR < dL && !used.right) slot = RIGHT_HAND_BASE;
    else if (!used.left) slot = LEFT_HAND_BASE;
    else if (!used.right) slot = RIGHT_HAND_BASE;
    if (slot === null) continue;
    used[slot === LEFT_HAND_BASE ? "left" : "right"] = true;
    writeHand(out, slot, lms);
  }
  return out;
}

/** True if the 63-float hand block at `base` (132 or 195) is populated. */
export function isHandBlockPresent(kp, base) {
  if (!kp) return false;
  for (let i = 0; i < 63; i++) {
    if (kp[base + i] !== 0) return true;
  }
  return false;
}

/** Reconstruct 21 {x, y, z} landmarks from a 258-float row block. */
export function handLandmarksFromRow(kp, base) {
  if (!isHandBlockPresent(kp, base)) return null;
  const lms = new Array(21);
  for (let i = 0; i < 21; i++) {
    lms[i] = {
      x: kp[base + i * 3],
      y: kp[base + i * 3 + 1],
      z: kp[base + i * 3 + 2],
    };
  }
  return lms;
}

/**
 * Pull the normalized 63-float hand vector directly from a 258-float frame
 * for SpellMLP.
 *
 * `normalizeFn` should be `normalizeHand63` from `./preprocess` for exact
 * training parity; if omitted, falls back to wrist-centered max-distance
 * normalization. `side` can be "auto" (prefers the single raised hand, else
 * first present hand), "left", or "right".
 */
export function extractHand63FromRow(kp, normalizeFn = null, side = "auto") {
  if (!kp) return null;
  let base = null;
  if (side === "left") {
    base = isHandBlockPresent(kp, LEFT_HAND_BASE) ? LEFT_HAND_BASE : null;
  } else if (side === "right") {
    base = isHandBlockPresent(kp, RIGHT_HAND_BASE) ? RIGHT_HAND_BASE : null;
  } else {
    const geom = analyzeUpperBody(kp);
    if (geom.activeHand) {
      base = geom.activeHand.base;
    } else if (geom.left.present) {
      base = LEFT_HAND_BASE;
    } else if (geom.right.present) {
      base = RIGHT_HAND_BASE;
    }
  }
  if (base === null) return null;
  const lms = handLandmarksFromRow(kp, base);
  if (!lms) return null;
  if (typeof normalizeFn === "function") {
    return normalizeFn(lms);
  }
  // Built-in fallback normalization (wrist-relative, max-norm scaled)
  const out = new Float32Array(63);
  const wx = lms[0].x;
  const wy = lms[0].y;
  const wz = lms[0].z;
  let maxDist = 1e-6;
  for (let i = 0; i < 21; i++) {
    const dx = lms[i].x - wx;
    const dy = lms[i].y - wy;
    const dz = lms[i].z - wz;
    out[i * 3] = dx;
    out[i * 3 + 1] = dy;
    out[i * 3 + 2] = dz;
    const d = Math.hypot(dx, dy, dz);
    if (d > maxDist) maxDist = d;
  }
  for (let i = 0; i < 63; i++) out[i] /= maxDist;
  return out;
}

/**
 * Compute shoulder-anchored raise/drop lines and per-hand chest-space
 * kinematics from a 258-float frame (using pose shoulders 11 and 12).
 */
export function analyzeUpperBody(kp, opts = {}) {
  const raiseOffsetSw = opts.raiseOffsetSw ?? RAISE_OFFSET_SW;
  const dropOffsetSw = opts.dropOffsetSw ?? DROP_OFFSET_SW;
  const minVis = opts.minShoulderVis ?? 0.35;

  const lsIdx = POSE_SHOULDER_LEFT * 4;
  const rsIdx = POSE_SHOULDER_RIGHT * 4;
  const hasL = kp && kp[lsIdx + 3] >= minVis && (kp[lsIdx] !== 0 || kp[lsIdx + 1] !== 0);
  const hasR = kp && kp[rsIdx + 3] >= minVis && (kp[rsIdx] !== 0 || kp[rsIdx + 1] !== 0);

  let shoulderY = DEFAULT_SHOULDER_Y;
  let shoulderCenterX = DEFAULT_SHOULDER_CENTER_X;
  let shoulderWidth = DEFAULT_SHOULDER_WIDTH;
  const hasPose = Boolean(hasL || hasR);

  if (hasL && hasR) {
    shoulderY = (kp[lsIdx + 1] + kp[rsIdx + 1]) * 0.5;
    shoulderCenterX = (kp[lsIdx] + kp[rsIdx]) * 0.5;
    const sw = Math.hypot(kp[lsIdx] - kp[rsIdx], kp[lsIdx + 1] - kp[rsIdx + 1]);
    shoulderWidth = Math.max(0.14, Math.min(0.65, sw));
  } else if (hasL) {
    shoulderY = kp[lsIdx + 1];
    shoulderCenterX = kp[lsIdx] - DEFAULT_SHOULDER_WIDTH * 0.5;
  } else if (hasR) {
    shoulderY = kp[rsIdx + 1];
    shoulderCenterX = kp[rsIdx] + DEFAULT_SHOULDER_WIDTH * 0.5;
  }

  const raiseY = Math.min(0.92, shoulderY + raiseOffsetSw * shoulderWidth);
  const dropY = Math.min(0.96, shoulderY + dropOffsetSw * shoulderWidth);
  const chestTopY = Math.max(0.02, shoulderY - CHEST_TOP_OFFSET_SW * shoulderWidth);
  const chestHalfW = CHEST_HALF_WIDTH_SW * shoulderWidth;

  const inspectHand = (side, base) => {
    const present = isHandBlockPresent(kp, base);
    if (!present) {
      return { side, base, present: false, wrist: null, raised: false, dropped: true, inChestSpace: false };
    }
    const wrist = { x: kp[base], y: kp[base + 1], z: kp[base + 2] };
    const raised = wrist.y < raiseY;
    const dropped = wrist.y > dropY;
    const inChestSpace =
      wrist.y >= chestTopY &&
      wrist.y <= dropY &&
      Math.abs(wrist.x - shoulderCenterX) <= chestHalfW;
    return { side, base, present: true, wrist, raised, dropped, inChestSpace };
  };

  const left = inspectHand("left", LEFT_HAND_BASE);
  const right = inspectHand("right", RIGHT_HAND_BASE);
  const raisedCount = (left.raised ? 1 : 0) + (right.raised ? 1 : 0);
  const presentCount = (left.present ? 1 : 0) + (right.present ? 1 : 0);
  const anyPresent = presentCount > 0;
  const anyRaised = raisedCount > 0;
  // All visible hands are below the drop line (or no hands visible at all)
  const allDropped = (!left.present || left.dropped) && (!right.present || right.dropped);

  let activeHand = null;
  if (left.raised && !right.raised) activeHand = left;
  else if (right.raised && !left.raised) activeHand = right;
  else if (left.raised && right.raised) activeHand = left.wrist.y <= right.wrist.y ? left : right;

  return {
    hasPose,
    shoulderY,
    shoulderCenterX,
    shoulderWidth,
    raiseY,
    dropY,
    left,
    right,
    presentCount,
    raisedCount,
    anyPresent,
    anyRaised,
    allDropped,
    activeHand,
  };
}

/** Overlay landmarks in the server wire format (only called when ?debug=1). */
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
    const present = isHandBlockPresent(kp, base);
    if (!present) return [];
    const pts = [];
    for (let i = 0; i < 21; i++) {
      pts.push([round4(kp[base + i * 3]), round4(kp[base + i * 3 + 1])]);
    }
    return pts;
  };
  return { pose, left_hand: hand(LEFT_HAND_BASE), right_hand: hand(RIGHT_HAND_BASE) };
}

function round4(v) { return Math.round(v * 10000) / 10000; }
