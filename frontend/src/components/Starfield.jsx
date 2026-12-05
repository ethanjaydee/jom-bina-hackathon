/**
 * Fixed cosmic starfield backdrop — a deep "Sea from Space" navy sky with
 * soft nebula haze, scattered golden four-point stars (with occasional
 * long cross-sparkle flares like the reference painting), faint
 * constellation threads, twinkling glyph stars, slow-rotating star
 * spheres, and shooting stars streaking across the sky.
 * Purely decorative, pointer-events-none, z-index -20.
 *
 * PERFORMANCE: pass simple={true} on performance-critical routes (/demo).
 * The rich mode's continuously-running animations (shooting stars, rotating
 * spheres, stroke-draw constellations) are compositing-heavy and starve the
 * demo page's camera capture loop; simple mode renders only a static
 * gradient haze so /demo keeps its full budget for the 30 FPS stream.
 */

import StarSphere from "./StarSphere";
import FormingConstellations from "./FormingConstellations";

// Deterministic pseudo-random placement: same sky on every render, no
// hydration flicker, no Math.random() in the render path.
const STARS = Array.from({ length: 34 }, (_, i) => ({
  left: (i * 37.7 + 11) % 100,        // scattered, never clustered
  top: (i * 53.3 + 7) % 100,
  size: 5 + ((i * 7) % 9),
  delay: ((i * 13) % 40) / 10,        // 0.0–3.9 s
  duration: 3.5 + ((i * 11) % 40) / 10, // 3.5–7.4 s
  flare: i % 7 === 3,                 // every 7th star gets cross rays
}));

/* One golden four-point star; flare stars get long thin cross rays. */
function Star({ x, y, size, delay, duration, flare }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {flare && (
        <g stroke="#f0c55a" strokeWidth="0.7" opacity="0.55">
          <line x1={-size * 1.9} x2={size * 1.9} y1="0" y2="0" />
          <line y1={-size * 1.9} y2={size * 1.9} x1="0" x2="0" />
        </g>
      )}
      <path
        d={`M0,${-size} Q${size * 0.18},${-size * 0.18} ${size},0 Q${size * 0.18},${size * 0.18} 0,${size} Q${-size * 0.18},${size * 0.18} ${-size},0 Q${-size * 0.18},${-size * 0.18} 0,${-size} Z`}
        fill="#f0c55a"
        style={{ filter: "drop-shadow(0 0 4px rgba(240,197,90,0.8))" }}
      />
      <circle r={size * 0.16} fill="#fff8e1" />
      <animate
        attributeName="opacity"
        values="0.45;1;0.45"
        dur={`${duration}s`}
        begin={`${delay}s`}
        repeatCount="indefinite"
      />
    </g>
  );
}

export default function Starfield({ simple = false }) {
  if (simple) {
    // /demo performance mode: one static gradient, nothing else. No
    // animated elements behind the backdrop-filter glass cards, so the
    // compositor never steals frames from the camera capture loop.
    return (
      <div className="fixed inset-0 pointer-events-none -z-20 overflow-hidden select-none">
        <div
          className="absolute inset-0"
          style={{
            background: [
              "radial-gradient(ellipse at 70% 15%, rgba(69,198,216,0.10), transparent 50%)",
              "radial-gradient(ellipse at 20% 65%, rgba(227,178,60,0.07), transparent 55%)",
              "radial-gradient(circle at 10% 10%, rgba(19,38,78,0.8), transparent 60%)",
            ].join(","),
          }}
        />
      </div>
    );
  }
  return (
    <div className="fixed inset-0 pointer-events-none -z-20 overflow-hidden select-none">
      {/* Deep celestial haze — soft teal/gold nebulosity over midnight navy,
          echoing the watercolour texture of the reference sky */}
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

      {/* Scattered golden star field + faint constellation threads */}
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
        {[
          [140, 160, 6, 0.2, 5.2, false], [420, 90, 9, 1.1, 6.1, true],
          [680, 240, 5, 2.3, 4.6, false], [900, 130, 12, 0.5, 7.0, true],
          [1120, 330, 7, 1.7, 5.5, false], [1300, 90, 8, 0.1, 6.4, false],
          [240, 480, 10, 2.8, 5.8, false], [560, 620, 6, 0.9, 4.4, false],
          [820, 540, 13, 1.4, 6.8, true], [1180, 700, 6, 0.3, 5.1, false],
          [1420, 480, 9, 2.0, 6.2, false], [1500, 200, 5, 1.0, 4.8, false],
          [340, 780, 8, 0.6, 5.6, false], [1020, 860, 10, 1.9, 6.6, false],
          [1300, 820, 7, 0.4, 5.3, false], [100, 700, 6, 1.5, 4.9, false],
        ].map(([x, y, size, delay, duration, flare], i) => (
          <Star key={i} x={`${x}`} y={`${y}`} size={size} delay={delay} duration={duration} flare={flare} />
        ))}
      </svg>

      {/* Slow-rotating star spheres — the spin of the old swirl discs,
          rebuilt from stars */}
      <StarSphere className="hidden md:block absolute opacity-50" style={{ width: 340, top: "6%", right: "3%" }} />
      <StarSphere className="hidden md:block absolute opacity-35" style={{ width: 260, top: "58%", left: "-60px" }} />

      {/* Shooting stars — staggered meteors streaking across the sky */}
      {[
        { top: "8%", left: "45%", delay: "1.5s", duration: "7s", dx: "55vw", dy: "32vh", angle: "-30deg" },
        { top: "20%", left: "-5%", delay: "4.5s", duration: "8s", dx: "60vw", dy: "35vh", angle: "-30deg" },
        { top: "4%", left: "10%", delay: "8s", duration: "7.5s", dx: "50vw", dy: "28vh", angle: "-29deg" },
        { top: "32%", left: "62%", delay: "12s", duration: "9s", dx: "45vw", dy: "26vh", angle: "-30deg" },
        { top: "55%", left: "5%", delay: "16s", duration: "8.5s", dx: "55vw", dy: "30vh", angle: "-29deg" },
        { top: "12%", left: "70%", delay: "21s", duration: "8s", dx: "40vw", dy: "24vh", angle: "-31deg" },
      ].map((s, i) => (
        <span
          key={`meteor-${i}`}
          className="ik-shooting-star"
          style={{
            top: s.top,
            left: s.left,
            "--delay": s.delay,
            "--duration": s.duration,
            "--dx": s.dx,
            "--dy": s.dy,
            "--angle": s.angle,
          }}
        />
      ))}

      {/* Constellations forming dot to dot — threads travel between stars,
          nodes pop in as reached, hold, then dissolve and repeat */}
      <FormingConstellations />

      {/* Scattered twinkling star glyphs (starry-night site's .star layer) */}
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
