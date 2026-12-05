/**
 * Decorative constellation cluster — a small network of stars connected by
 * faint lines, with each node gently twinkling (opacity + glow pulse via
 * the shared gentle-twinkle animation). Replaces the old spinning swirl
 * spheres. Purely decorative.
 */

// Deterministic layout: [x, y, size, twinkleClass]
const NODES = [
  [10, 70, 4, ""],
  [50, 40, 6, "twinkle-star"],
  [95, 55, 4.5, "twinkle-star-delayed"],
  [140, 25, 7, "twinkle-star-fast"],
  [185, 60, 5, "twinkle-star-delayed"],
  [225, 35, 5.5, "twinkle-star"],
  [262, 75, 4, "twinkle-star-fast"],
];

const LINKS = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [1, 4],
];

const tipPath = (size) =>
  `M0,${-size} Q${size * 0.2},${-size * 0.2} ${size},0 Q${size * 0.2},${size * 0.2} 0,${size} Q${-size * 0.2},${size * 0.2} ${-size},0 Q${-size * 0.2},${-size * 0.2} 0,${-size} Z`;

export default function ConstellationCluster({ className = "", style = {} }) {
  return (
    <svg className={`pointer-events-none ${className}`} style={style} viewBox="0 0 280 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      {/* connecting threads */}
      <g stroke="rgba(69,198,216,0.35)" strokeWidth="0.8" strokeDasharray="2 4">
        {LINKS.map(([a, b], i) => (
          <line key={i} x1={NODES[a][0]} y1={NODES[a][1]} x2={NODES[b][0]} y2={NODES[b][1]} />
        ))}
      </g>
      {/* twinkling star nodes */}
      {NODES.map(([x, y, size, twinkle], i) => (
        <g key={i} transform={`translate(${x}, ${y})`} className={twinkle || undefined} style={{ filter: "drop-shadow(0 0 5px rgba(240,197,90,0.8))" }}>
          <path d={tipPath(size)} fill="#f0c55a" />
          <circle r={size * 0.16} fill="#fff8e1" />
        </g>
      ))}
    </svg>
  );
}
