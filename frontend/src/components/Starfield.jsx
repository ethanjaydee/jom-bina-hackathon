/**
 * Fixed cosmic starfield backdrop — "Sea from Space" palette version of the
 * original cheap backdrop: soft nebula haze gradients, faint constellation
 * threads, static dust + four-point stars, and CSS-only twinkling glyphs.
 *
 * PERFORMANCE: this layer renders behind /demo's camera loop. It must stay
 * compositing-cheap — NO shooting stars, rotating star spheres, stroke-draw
 * constellations, per-star SVG <animate>, or drop-shadow filters on animated
 * elements (that overhaul measurably dropped the demo below its stable
 * 30 FPS). The only animations are the .ik-star glyphs' opacity/scale
 * keyframes, which the compositor handles without repaints.
 * Purely decorative, pointer-events-none, z-index -20.
 */

// Deterministic pseudo-random placement: same sky on every render, no
// hydration flicker, no Math.random() in the render path.
const STARS = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37.7 + 11) % 100,        // scattered, never clustered
  top: (i * 53.3 + 7) % 100,
  size: 5 + ((i * 7) % 9),
  delay: ((i * 13) % 40) / 10,        // 0.0–3.9 s
  duration: 3.5 + ((i * 11) % 40) / 10, // 3.5–7.4 s
}));

export default function Starfield() {
  return (
    <div className="fixed inset-0 pointer-events-none -z-20 overflow-hidden select-none">
      {/* Deep celestial haze — soft teal/gold nebulosity over midnight navy */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            "radial-gradient(ellipse at 70% 15%, rgba(69,198,216,0.10), transparent 50%)",
            "radial-gradient(ellipse at 20% 65%, rgba(227,178,60,0.07), transparent 55%)",
            "radial-gradient(circle at 85% 80%, rgba(47,168,160,0.09), transparent 48%)",
            "radial-gradient(circle at 10% 10%, rgba(19,38,78,0.8), transparent 60%)",
          ].join(","),
        }}
      />

      {/* Scattered static star field + faint constellation threads (all
          static paint — nothing here animates) */}
      <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
        <g opacity="0.22" stroke="#45c6d8" strokeDasharray="2 5" strokeWidth="0.7">
          <line x1="12%" x2="19%" y1="18%" y2="28%" />
          <line x1="19%" x2="27%" y1="28%" y2="24%" />
          <line x1="72%" x2="81%" y1="14%" y2="22%" />
          <line x1="81%" x2="88%" y1="22%" y2="16%" />
          <line x1="14%" x2="22%" y1="72%" y2="80%" />
          <line x1="68%" x2="77%" y1="65%" y2="76%" />
        </g>
        {/* Tiny dust stars — the dense faint speckle from the reference */}
        {[
          ["8%", "12%", 0.5, 1], ["15%", "32%", 0.4, 0.8], ["28%", "18%", 0.5, 0.9],
          ["34%", "42%", 0.6, 1.1], ["48%", "14%", 0.4, 0.8], ["56%", "26%", 0.5, 1],
          ["64%", "40%", 0.4, 0.9], ["78%", "30%", 0.6, 1.2], ["84%", "8%", 0.5, 0.8],
          ["92%", "38%", 0.4, 0.9], ["10%", "58%", 0.5, 1], ["24%", "66%", 0.6, 1.2],
          ["38%", "84%", 0.4, 0.8], ["52%", "68%", 0.5, 1], ["66%", "88%", 0.4, 0.9],
          ["82%", "72%", 0.5, 1], ["90%", "92%", 0.4, 0.8], ["44%", "8%", 0.4, 0.7],
          ["70%", "55%", 0.4, 0.8], ["6%", "44%", 0.4, 0.8],
        ].map(([cx, cy, opacity, r], i) => (
          <circle key={i} cx={cx} cy={cy} fill="#f0c55a" opacity={opacity} r={r} />
        ))}
        {/* A few static four-point stars (no filters, no <animate>) */}
        {[
          [140, 160, 5], [420, 90, 7], [680, 240, 4], [900, 130, 9],
          [1120, 330, 6], [1300, 90, 6], [240, 480, 8], [560, 620, 5],
          [820, 540, 10], [1180, 700, 5], [1420, 480, 7], [340, 780, 6],
        ].map(([x, y, size], i) => (
          <path
            key={i}
            transform={`translate(${x}, ${y})`}
            d={`M0,${-size} Q${size * 0.18},${-size * 0.18} ${size},0 Q${size * 0.18},${size * 0.18} 0,${size} Q${size * 0.18},${size * 0.18} ${-size},0 Q${size * 0.18},${-size * 0.18} 0,${-size} Z`}
            fill="#f0c55a"
            opacity="0.75"
          />
        ))}
      </svg>

      {/* Scattered twinkling star glyphs — the only animation in this layer:
          CSS opacity/scale keyframes, compositor-friendly, no filters */}
      {STARS.map((s, i) => (
        <span
          key={i}
          className="ik-star"
          style={{
            left: `${s.left}%`,
            top: `${s.top}%`,
            fontSize: `${s.size}px`,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.duration}s`,
          }}
        >
          {"✦"}
        </span>
      ))}
    </div>
  );
}
