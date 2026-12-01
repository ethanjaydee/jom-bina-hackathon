import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer
      className="relative z-10 w-full py-space-xl"
      style={{ background: "#050818", borderTop: "1px solid rgba(34,211,238,0.2)" }}
    >
      <div className="mx-auto px-margin-mobile lg:px-margin" style={{ maxWidth: 1440 }}>
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-6">
          <div className="flex flex-col gap-2 max-w-md">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#facc15" }}>
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" style={{ color: "#422006" }}>
                  <path d="M12 2l2.4 6.8L21.5 10l-5.3 4.8 1.6 7.2L12 18.2 6.2 22l1.6-7.2L2.5 10l7.1-1.2z" />
                </svg>
              </div>
              <span className="font-display font-bold text-on-surface flex items-center gap-1" style={{ fontSize: 24, letterSpacing: "-0.02em" }}>
                IsyaratKu
                <svg className="w-4 h-4 inline-block" viewBox="0 0 24 24" fill="currentColor" style={{ color: "#facc15" }}>
                  <path d="M12.3 2a10 10 0 0 0 9.7 12.3 10 10 0 1 1-12-12 7.7 7.7 0 0 0 2.3-.3z" />
                </svg>
                <span className="text-sm">✨</span>
              </span>
            </div>
            <p className="font-body-sm text-on-surface-variant leading-relaxed">
              Bridging conversations between Deaf and hearing communities everywhere with
              respectful, frictionless multi-modal technology.
            </p>
          </div>

          <nav className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            {[
              { to: "/community", label: "Accessibility Statement" },
              { to: "/mission", label: "Our Mission" },
              { to: "/how-it-works", label: "How It Works" },
            ].map((l) => (
              <Link key={l.to} to={l.to} className="font-label-sm font-semibold text-on-surface-variant transition-colors hover:text-tertiary" style={{ textDecoration: "none" }}>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 text-center sm:text-left" style={{ borderTop: "1px solid rgba(34,44,84,0.4)" }}>
          <p className="font-label-sm text-on-surface-variant">
            © 2025 IsyaratKu Project. Engineered with dignified accessibility and celestial clarity.
          </p>
          <p className="font-label-sm text-on-surface-variant">
            BIM &amp; ASL → Bahasa Melayu · powered by sovereign Malaysian AI (ILMU)
          </p>
        </div>
      </div>
    </footer>
  );
}
