/**
 * On-device preprocessing: exact JS port of train.py's normalize() and
 * resample() (see docs/ondevice_spec.md §4-5). Every operation is
 * float32-order-identical to the Python:
 *   raw (T,258) -> normalize -> (T,351) -> resample -> (fixed_len,351)
 *
 * Layout of 258: pose 33x(x,y,z,vis) | left hand 21x(x,y,z) | right 21x3.
 * Layout of 351: pose_xyz 99 | lh_body 63 | rh_body 63 | lh_rel 63 | rh_rel 63.
 *
 * Left/right convention: the left-hand block pairs with pose wrist 15 and
 * the right-hand block with pose wrist 16 (anatomical, unmirrored frames -
 * measured on the training validation split, docs/ondevice_spec.md §1).
 */

export const POSE_LM = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
};

/** normalize(raw T x 258) -> (T, 351). Mirrors train.normalize() exactly:
 * center = per-frame mid-shoulder, scale = median 2D shoulder width of the
 * clip (min 1e-3, fallback 0.2), missing hands stay exactly zero. */
export function normalize(raw) {
  const T = raw.length;
  const out = new Float32Array(T * 351);
  // gather 2D shoulder widths for the clip-wide median scale
  const widths = [];
  for (let t = 0; t < T; t++) {
    const row = raw[t];
    const lsx = row[11 * 4], lsy = row[11 * 4 + 1];
    const rsx = row[12 * 4], rsy = row[12 * 4 + 1];
    const w = Math.hypot(lsx - rsx, lsy - rsy);
    if (w > 1e-4) widths.push(w);
  }
  let scale;
  if (widths.length > 0) {
    widths.sort((a, b) => a - b);
    const mid = Math.floor(widths.length / 2);
    scale = widths.length % 2 ? widths[mid] : (widths[mid - 1] + widths[mid]) / 2;
  } else {
    scale = 0.2;
  }
  scale = Math.max(scale, 1e-3);

  for (let t = 0; t < T; t++) {
    const row = raw[t];
    const cx = (row[11 * 4] + row[12 * 4]) / 2;
    const cy = (row[11 * 4 + 1] + row[12 * 4 + 1]) / 2;
    const cz = (row[11 * 4 + 2] + row[12 * 4 + 2]) / 2;
    const o = t * 351;
    // pose xyz (drop visibility): (p - center) / scale
    for (let i = 0; i < 33; i++) {
      out[o + i * 3] = (row[i * 4] - cx) / scale;
      out[o + i * 3 + 1] = (row[i * 4 + 1] - cy) / scale;
      out[o + i * 3 + 2] = (row[i * 4 + 2] - cz) / scale;
    }
    // hands: body-relative (+ present mask), then wrist-relative
    for (const [base, handOff] of [[132, 99], [195, 162]]) {
      let present = false;
      for (let i = 0; i < 63; i++) if (row[base + i] !== 0) { present = true; break; }
      const mask = present ? 1 : 0;
      const wristX = row[base], wristY = row[base + 1], wristZ = row[base + 2];
      const bodyOff = handOff;
      const relOff = handOff === 99 ? 225 : 288;
      for (let i = 0; i < 21; i++) {
        const j = base + i * 3;
        const x = (row[j] - cx) / scale * mask;
        const y = (row[j + 1] - cy) / scale * mask;
        const z = (row[j + 2] - cz) / scale * mask;
        out[o + bodyOff + i * 3] = x;
        out[o + bodyOff + i * 3 + 1] = y;
        out[o + bodyOff + i * 3 + 2] = z;
        out[o + relOff + i * 3] = (row[j] - wristX) / scale * mask;
        out[o + relOff + i * 3 + 1] = (row[j + 1] - wristY) / scale * mask;
        out[o + relOff + i * 3 + 2] = (row[j + 2] - wristZ) / scale * mask;
      }
    }
  }
  return out;
}

/** Linear resample (T, D) -> (L, D); the exact train.resample() semantics
 * (identity when T==L, repeat when T==1). x is a flat Float32Array of T*D. */
export function resample(x, T, D, L) {
  if (T === L) return x;
  if (T === 1) {
    const out = new Float32Array(L * D);
    for (let l = 0; l < L; l++)
      for (let d = 0; d < D; d++) out[l * D + d] = x[d];
    return out;
  }
  const out = new Float32Array(L * D);
  for (let l = 0; l < L; l++) {
    const src = (l * (T - 1)) / (L - 1);
    const lo = Math.floor(src);
    const hi = Math.min(lo + 1, T - 1);
    const w = src - lo;
    for (let d = 0; d < D; d++) {
      out[l * D + d] = x[lo * D + d] * (1 - w) + x[hi * D + d] * w;
    }
  }
  return out;
}

/** Full inference preprocessing: raw clip (array of (258,) Float32Array or
 * one flat (T*258,) array) -> flat (fixed_len, 351) model input. */
export function predictReady(clip, fixedLen) {
  const rows = Array.isArray(clip) && clip.length > 0 && typeof clip[0] === "number"
    ? (() => {
        const flat = clip;
        const T = flat.length / 258;
        const r = [];
        for (let t = 0; t < T; t++) r.push(flat.subarray(t * 258, (t + 1) * 258));
        return r;
      })()
    : clip;
  const T = rows.length;
  const norm = normalize(rows);
  return { data: resample(norm, T, 351, fixedLen), T };
}

/** Spell hand63: 21 landmarks -> wrist-relative, palm-scaled (63,).
 * EXACT port of server.normalize_hand63 / prepare_spell.py. */
export function normalizeHand63(lms) {
  // lms: array of 21 {x, y, z}
  const pts = new Float32Array(63);
  for (let i = 0; i < 21; i++) {
    pts[i * 3] = lms[i].x; pts[i * 3 + 1] = lms[i].y; pts[i * 3 + 2] = lms[i].z;
  }
  const wx = pts[0], wy = pts[1], wz = pts[2];
  // scale = mean wrist->knuckle distance of landmarks 1,5,9,13,17
  let s = 0;
  for (const i of [1, 5, 9, 13, 17]) {
    s += Math.hypot(pts[i * 3] - wx, pts[i * 3 + 1] - wy, pts[i * 3 + 2] - wz);
  }
  s /= 5;
  if (s < 1e-6) return null;
  const out = new Float32Array(63);
  for (let i = 0; i < 21; i++) {
    out[i * 3] = (pts[i * 3] - wx) / s;
    out[i * 3 + 1] = (pts[i * 3 + 1] - wy) / s;
    out[i * 3 + 2] = (pts[i * 3 + 2] - wz) / s;
  }
  return out;
}

/** Hand-present test on a (258,) row: any non-zero in the 63-block. */
export function handsPresent(row) {
  for (const base of [132, 195]) {
    for (let i = 0; i < 63; i++) if (row[base + i] !== 0) return true;
  }
  return false;
}
