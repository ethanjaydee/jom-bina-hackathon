/**
 * Fixed cosmic starfield backdrop — the exact layered SVG nebulae,
 * constellations and painterly swirls from the original Stitch pages,
 * plus the twinkling glyph stars from the static starry-night site.
 * Purely decorative, pointer-events-none, z-index -20.
 */

const STAR_GLYPHS = ["✦", "✧", "✶", "✷", "•"];
// Deterministic pseudo-random placement: same sky on every render, no
// hydration flicker, no Math.random() in the render path.
const STARS = Array.from({ length: 26 }, (_, i) => ({
  glyph: STAR_GLYPHS[i % STAR_GLYPHS.length],
  left: (i * 37.7 + 11) % 100,        // scattered, never clustered
  top: (i * 53.3 + 7) % 100,
  size: 6 + ((i * 7) % 10),
  delay: ((i * 13) % 40) / 10,        // 0.0–3.9 s
  duration: 3 + ((i * 11) % 40) / 10, // 3.0–6.9 s
}));

export default function Starfield() {
  return (
    <div className="fixed inset-0 pointer-events-none -z-20 overflow-hidden select-none">
      {/* Deep Celestial Atmospheric Gradients */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            "radial-gradient(ellipse at 70% 15%, rgba(34,211,238,0.15), transparent 50%)",
            "radial-gradient(ellipse at 20% 65%, rgba(250,204,21,0.10), transparent 55%)",
            "radial-gradient(circle at 85% 80%, rgba(45,212,191,0.12), transparent 48%)",
            "radial-gradient(circle at 10% 10%, rgba(27,35,84,0.8), transparent 60%)",
          ].join(","),
        }}
      />

      {/* Painterly Swirling Nebula Rings (Van Gogh-style arcs) */}
      <svg
        className="absolute -top-24 right-[-5%] opacity-35"
        style={{ width: 680, height: 680 }}
        fill="none"
        viewBox="0 0 500 500"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="250" cy="250" opacity="0.6" r="180" stroke="#22d3ee" strokeDasharray="14 12 6 10" strokeLinecap="round" strokeWidth="2.5" />
        <circle cx="250" cy="250" opacity="0.75" r="150" stroke="#facc15" strokeDasharray="18 10 4 12" strokeLinecap="round" strokeWidth="2.5" />
        <circle cx="250" cy="250" opacity="0.7" r="120" stroke="#2dd4bf" strokeDasharray="8 8 20 6" strokeLinecap="round" strokeWidth="3" />
        <circle cx="250" cy="250" opacity="0.85" r="90" stroke="#fde047" strokeDasharray="12 14" strokeLinecap="round" strokeWidth="3.5" />
        <circle cx="250" cy="250" opacity="0.9" r="60" stroke="#22d3ee" strokeDasharray="10 8" strokeLinecap="round" strokeWidth="3" />
        <circle cx="250" cy="250" fill="#facc15" opacity="0.4" r="30" />
        <circle cx="250" cy="250" fill="#fef08a" r="14" />
        <path d="M 250 70 C 350 70, 430 150, 430 250 C 430 330, 360 410, 270 410 C 180 410, 110 340, 120 250" opacity="0.5" stroke="#22d3ee" strokeDasharray="16 10" strokeWidth="2" />
        <path d="M 250 100 C 330 100, 400 170, 400 250 C 400 320, 330 380, 260 380" opacity="0.65" stroke="#facc15" strokeDasharray="20 12" strokeWidth="2" />
      </svg>

      {/* Left Lower Swirl Ring */}
      <svg
        className="absolute top-[48%] -left-36 opacity-25"
        style={{ width: 540, height: 540 }}
        fill="none"
        viewBox="0 0 400 400"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="200" cy="200" opacity="0.6" r="160" stroke="#22d3ee" strokeDasharray="10 14 6 10" strokeWidth="2.5" />
        <circle cx="200" cy="200" opacity="0.75" r="120" stroke="#facc15" strokeDasharray="16 8 4 12" strokeWidth="3" />
        <circle cx="200" cy="200" opacity="0.7" r="80" stroke="#2dd4bf" strokeDasharray="8 12" strokeWidth="2.5" />
        <circle cx="200" cy="200" fill="#fde047" opacity="0.6" r="20" />
      </svg>

      {/* Scattered Starfield & Constellation Lines */}
      <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <g opacity="0.3" stroke="#22d3ee" strokeDasharray="3 4" strokeWidth="0.8">
          <line x1="12%" x2="19%" y1="18%" y2="28%" />
          <line x1="19%" x2="27%" y1="28%" y2="24%" />
          <line x1="72%" x2="81%" y1="14%" y2="22%" />
          <line x1="81%" x2="88%" y1="22%" y2="16%" />
          <line x1="14%" x2="22%" y1="72%" y2="80%" />
          <line x1="68%" x2="77%" y1="65%" y2="76%" />
        </g>
        <g transform="translate(180, 160)">
          <path d="M0,-24 Q0,0 24,0 Q0,0 0,24 Q0,0 -24,0 Q0,0 0,-24 Z" fill="#facc15" />
          <circle cx="0" cy="0" fill="#ffffff" r="3.5" />
          <circle cx="0" cy="0" opacity="0.6" r="14" stroke="#fde047" strokeDasharray="2 2" strokeWidth="1" fill="none" />
        </g>
        <g transform="translate(680, 110)">
          <path d="M0,-18 Q0,0 18,0 Q0,0 0,18 Q0,0 -18,0 Q0,0 0,-18 Z" fill="#22d3ee" />
          <circle cx="0" cy="0" fill="#ffffff" r="2.5" />
        </g>
        <g transform="translate(1180, 220)">
          <path d="M0,-28 Q0,0 28,0 Q0,0 0,28 Q0,0 -28,0 Q0,0 0,-28 Z" fill="#facc15" />
          <circle cx="0" cy="0" fill="#ffffff" r="4" />
          <line opacity="0.6" stroke="#fef08a" strokeWidth="1.2" x1="0" x2="0" y1="-38" y2="38" />
          <line opacity="0.6" stroke="#fef08a" strokeWidth="1.2" x1="-38" x2="38" y1="0" y2="0" />
        </g>
        <g transform="translate(1320, 520)">
          <path d="M0,-16 Q0,0 16,0 Q0,0 0,16 Q0,0 -16,0 Q0,0 0,-16 Z" fill="#2dd4bf" />
          <circle cx="0" cy="0" fill="#ffffff" r="2.5" />
        </g>
        <g transform="translate(140, 740)">
          <path d="M0,-22 Q0,0 22,0 Q0,0 0,22 Q0,0 -22,0 Q0,0 0,-22 Z" fill="#facc15" />
          <circle cx="0" cy="0" fill="#ffffff" r="3" />
        </g>
        {[
          ["8%", "12%", "#fde047", 0.75, 1.5], ["15%", "32%", "#22d3ee", 0.6, 2],
          ["28%", "18%", "#dee0ff", 0.5, 1], ["34%", "42%", "#facc15", 0.8, 1.8],
          ["48%", "14%", "#2dd4bf", 0.6, 1.2], ["56%", "26%", "#fde047", 0.7, 2],
          ["64%", "40%", "#22d3ee", 0.6, 1.5], ["78%", "30%", "#facc15", 0.8, 2.2],
          ["84%", "8%", "#dee0ff", 0.7, 1.2], ["92%", "38%", "#22d3ee", 0.7, 1.8],
          ["10%", "58%", "#fde047", 0.6, 1.5], ["24%", "66%", "#22d3ee", 0.75, 2.2],
          ["38%", "84%", "#facc15", 0.7, 1.2], ["52%", "68%", "#dee0ff", 0.6, 1.8],
          ["66%", "88%", "#2dd4bf", 0.7, 2], ["82%", "72%", "#fde047", 0.8, 1.6],
          ["90%", "92%", "#22d3ee", 0.7, 1.4],
        ].map(([cx, cy, fill, opacity, r], i) => (
          <circle key={i} cx={cx} cy={cy} fill={fill} opacity={opacity} r={r} />
        ))}
      </svg>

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
          {s.glyph}
        </span>
      ))}

      {/* Crescent moon + sparkles accent */}
      <div className="absolute top-16 right-16 lg:right-32 opacity-90 pointer-events-none" style={{ width: 192, height: 192 }}>
        <svg className="w-full h-full" style={{ filter: "drop-shadow(0 0 24px rgba(250,204,21,0.5))" }} viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M68 18C44 22 28 43 30 68C32 93 54 110 78 106C58 104 46 88 47 70C48 52 60 30 78 22C74 19 71 18 68 18Z" fill="#facc15" stroke="#fef08a" strokeWidth="1.5" />
          <path d="M60 30C46 38 38 54 40 70" stroke="#fde047" strokeDasharray="4 4" strokeWidth="1.5" />
          <ellipse cx="48" cy="62" rx="5" ry="7" stroke="#ca8a04" strokeWidth="1" opacity="0.6" />
          <ellipse cx="55" cy="78" rx="3" ry="4" stroke="#ca8a04" strokeWidth="0.8" opacity="0.6" />
          <ellipse cx="45" cy="46" rx="3" ry="3" stroke="#ca8a04" strokeWidth="0.8" opacity="0.5" />
          <path d="M84 42L86 48L92 50L86 52L84 58L82 52L76 50L82 48Z" fill="#22d3ee" />
          <path d="M98 68L99 72L103 73L99 74L98 78L97 74L93 73L97 72Z" fill="#facc15" />
          <path d="M74 88L75 91L78 92L75 93L74 96L73 93L70 92L73 91Z" fill="#2dd4bf" />
        </svg>
      </div>
    </div>
  );
}
