/**
 * Elevated cosmic feature card — gold / teal / cyan accent variants with the
 * signature top gradient ribbon + starburst icon, matching the landing grid.
 */
const ACCENTS = {
  gold: { color: "#e3b23c", glow: "rgba(227, 178, 60,0.25)", border: "rgba(227, 178, 60,0.3)" },
  teal: { color: "#2fa8a0", glow: "rgba(47, 168, 160,0.25)", border: "rgba(47, 168, 160,0.3)" },
  cyan: { color: "#45c6d8", glow: "rgba(69, 198, 216,0.25)", border: "rgba(69, 198, 216,0.3)" },
};

export default function FeatureCard({ accent = "gold", icon, title, children, footer }) {
  const a = ACCENTS[accent] || ACCENTS.gold;
  return (
    <div
      className="rounded-3xl p-7 shadow-xl relative overflow-hidden flex flex-col justify-between transition-all group"
      style={{ background: "rgba(19,26,66,0.9)", border: `1px solid ${a.border}` }}
    >
      <div
        className="absolute top-0 left-0 right-0"
        style={{ height: 6, background: `linear-gradient(to right, ${a.color}, ${a.color}99)`, boxShadow: `0 0 12px ${a.glow.replace("0.25", "0.6")}` }}
      />
      <div>
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5 transition-transform group-hover:scale-110"
          style={{ background: `${a.color}33`, border: `1px solid ${a.border}`, color: a.color, boxShadow: `0 0 16px ${a.glow}` }}
        >
          {icon}
        </div>
        <h3 className="font-display text-on-surface mb-2 flex items-center gap-1.5" style={{ fontSize: "1.5rem" }}>
          {title} <span style={{ color: a.color, fontSize: "0.875rem" }}>✦</span>
        </h3>
        <p className="font-body-sm text-on-surface-variant leading-relaxed">{children}</p>
      </div>
      {footer && (
        <div className="mt-6 p-3 rounded-2xl flex items-center gap-3" style={{ background: "#112142", border: "1px solid rgba(34,44,84,0.4)" }}>
          {footer}
        </div>
      )}
    </div>
  );
}
