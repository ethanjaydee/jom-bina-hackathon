/**
 * Constellations forming in the background — a single thread travels
 * dot-to-dot through each pattern's stars (stroke-dash draw animation),
 * every star pops in as the line reaches it, the finished constellation
 * holds and glows, then dissolves and the cycle repeats. All timing lives
 * in theme.css (ik-const-* keyframes); patterns here only set layout,
 * cycle duration, and start delay. Patterns have exactly 6 nodes — the
 * CSS pop keyframes are fixed per node position. Purely decorative,
 * positioned inside the Starfield backdrop.
 */

const PATTERNS = [
  {
    // Big-dipper-like arc, upper left
    left: "4%", top: "10%", width: "26vw",
    nodes: [[6, 62], [24, 44], [42, 48], [58, 34], [76, 40], [92, 22]],
    cycle: "16s", delay: "0s",
  },
  {
    // Zigzag trail, right side
    left: "62%", top: "42%", width: "30vw",
    nodes: [[8, 70], [26, 40], [44, 58], [62, 26], [80, 44], [94, 18]],
    cycle: "19s", delay: "6s",
  },
  {
    // Low sweeping arc near the bottom
    left: "22%", top: "64%", width: "34vw",
    nodes: [[4, 30], [22, 58], [40, 66], [58, 52], [76, 62], [94, 40]],
    cycle: "21s", delay: "11s",
  },
];

function Constellation({ nodes, cycle, delay }) {
  return (
    <svg
      className="ik-constellation"
      style={{ "--const-cycle": cycle, "--const-delay": delay }}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* The travelling thread: one polyline whose dash draws itself
          through every star, dot to dot */}
      <polyline
        className="ik-constellation-path"
        points={nodes.map(([x, y]) => `${x},${y}`).join(" ")}
        pathLength="100"
        stroke="rgba(69,198,216,0.7)"
        strokeWidth="0.5"
      />
      {/* Stars pop in as the thread reaches each one; nth-child in the CSS
          assigns each position its pop timing */}
      {nodes.map(([x, y], i) => (
        <circle key={i} className="ik-constellation-node" cx={x} cy={y} r="1.6" />
      ))}
    </svg>
  );
}

export default function FormingConstellations() {
  return (
    <>
      {PATTERNS.map((p, i) => (
        <div
          key={i}
          className="absolute pointer-events-none"
          style={{ left: p.left, top: p.top, width: p.width, height: p.width * 0.42 }}
        >
          <Constellation nodes={p.nodes} cycle={p.cycle} delay={p.delay} />
        </div>
      ))}
    </>
  );
}
