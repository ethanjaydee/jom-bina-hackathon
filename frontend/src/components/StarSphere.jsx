/**
 * Rotating constellation sphere — a slowly spinning globe of stars with
 * dashed orbit threads and twinkling nodes, echoing the old swirl discs
 * but built entirely from star elements. Purely decorative.
 */
const OUTER = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
const INNER = [15, 75, 135, 195, 255, 315];

const tipPath = (size) =>
  `M0,${-size} Q${size * 0.2},${-size * 0.2} ${size},0 Q${size * 0.2},${size * 0.2} 0,${size} Q${-size * 0.2},${size * 0.2} ${-size},0 Q${-size * 0.2},${-size * 0.2} 0,${-size} Z`;

function StarNode({ x, y, size, fill = "#f0c55a" }) {
  return (
    <g transform={`translate(${x}, ${y})`} style={{ filter: "drop-shadow(0 0 4px rgba(240,197,90,0.8))" }}>
      <path d={tipPath(size)} fill={fill} />
      <circle r={size * 0.16} fill="#fff8e1" />
    </g>
  );
}

export default function StarSphere({ className = "", style = {} }) {
  const R = 100; // outer ring radius
  const r = 65;  // inner ring radius
  return (
    <div className={`pointer-events-none ${className}`} style={style} aria-hidden="true">
      <svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg" className="ik-orbit w-full h-full">
        {/* orbit threads */}
        <circle cx="110" cy="110" r={R} stroke="rgba(69,198,216,0.3)" strokeWidth="0.8" strokeDasharray="2 6" />
        <circle cx="110" cy="110" r={r} stroke="rgba(240,197,90,0.28)" strokeWidth="0.8" strokeDasharray="2 5" />
        {/* outer ring stars */}
        {OUTER.map((deg, i) => {
          const a = (deg * Math.PI) / 180;
          return <StarNode key={`o${i}`} x={110 + R * Math.cos(a)} y={110 + R * Math.sin(a)} size={i % 3 === 0 ? 6 : 4.5} />;
        })}
        {/* inner ring stars (teal accents) */}
        {INNER.map((deg, i) => {
          const a = (deg * Math.PI) / 180;
          return <StarNode key={`i${i}`} x={110 + r * Math.cos(a)} y={110 + r * Math.sin(a)} size={i % 2 === 0 ? 5 : 3.5} fill={i % 2 === 0 ? "#f0c55a" : "#45c6d8"} />;
        })}
        {/* golden core */}
        <StarNode x={110} y={110} size={10} />
      </svg>
    </div>
  );
}
