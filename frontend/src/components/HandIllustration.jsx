/**
 * The decorative Constellation Hand illustration — 21 hand landmarks drawn
 * as a clean star chart: crisp thin sky-lines, uniform luminous gold nodes
 * with soft halos, and four-point star tips on the fingertips (matching
 * the tidy hand-tracking reference).
 * Pure artwork: zero interactive controls.
 */

// Landmark skeleton (MediaPipe-style connections), in viewBox units.
const LINES = [
  // wrist → palm base
  [160, 125, 135, 100], [160, 125, 152, 92], [160, 125, 168, 92], [160, 125, 185, 98],
  // thumb
  [135, 100, 115, 82], [115, 82, 105, 62], [105, 62, 98, 45],
  // index
  [152, 92, 148, 68], [148, 68, 145, 48], [145, 48, 142, 30],
  // middle
  [168, 92, 168, 64], [168, 64, 168, 42], [168, 42, 168, 24],
  // ring
  [185, 98, 190, 72], [190, 72, 192, 52], [192, 52, 194, 38],
  // pinky
  [185, 98, 208, 84], [208, 84, 218, 70], [218, 70, 225, 56],
];

// Joint nodes (everything except the fingertip star tips).
const JOINTS = [
  [160, 125, 5.5], [135, 100, 3.5], [152, 92, 3.5], [168, 92, 3.5], [185, 98, 3.5],
  [115, 82, 3], [105, 62, 3], [148, 68, 3], [145, 48, 3],
  [168, 64, 3], [168, 42, 3], [190, 72, 3], [192, 52, 3],
  [208, 84, 3], [218, 70, 3],
];

// Fingertips rendered as four-point stars.
const TIPS = [
  [98, 39, 7], [142, 24, 7], [168, 18, 8], [194, 32, 6], [225, 50, 7],
];

const tipPath = (size) =>
  `M0,${-size} Q${size * 0.18},${-size * 0.18} ${size},0 Q${size * 0.18},${size * 0.18} 0,${size} Q${-size * 0.18},${size * 0.18} ${-size},0 Q${-size * 0.18},${-size * 0.18} 0,${-size} Z`;

export default function HandIllustration({ className = "" }) {
  return (
    <svg className={`w-full h-full relative z-10 ${className}`} viewBox="0 0 320 140" xmlns="http://www.w3.org/2000/svg">
      {/* Crisp constellation lines */}
      <g stroke="rgba(69,198,216,0.75)" strokeLinecap="round" strokeWidth="1.1">
        {LINES.map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} x2={x2} y1={y1} y2={y2} />
        ))}
      </g>

      {/* Soft halo under the whole hand */}
      <ellipse cx="160" cy="90" rx="85" ry="55" fill="rgba(69,198,216,0.06)" />

      {/* Joint nodes: gold core + faint halo ring */}
      {JOINTS.map(([cx, cy, r], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r={r + 3} fill="rgba(227,178,60,0.18)" />
          <circle cx={cx} cy={cy} r={r} fill="#e3b23c" style={{ filter: "drop-shadow(0 0 4px rgba(227,178,60,0.8))" }} />
          <circle cx={cx} cy={cy} r={r * 0.35} fill="#fff8e1" />
        </g>
      ))}

      {/* Fingertip stars */}
      {TIPS.map(([cx, cy, size], i) => (
        <g key={i} transform={`translate(${cx}, ${cy})`} style={{ filter: "drop-shadow(0 0 5px rgba(227,178,60,0.9))" }}>
          <path d={tipPath(size)} fill="#e3b23c" />
          <circle r={size * 0.16} fill="#fff8e1" />
        </g>
      ))}
    </svg>
  );
}
