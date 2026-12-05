import { Link, NavLink } from "react-router-dom";
import LaunchButton from "./LaunchButton";

const NAV_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/how-it-works", label: "How it works" },
  { to: "/features", label: "Features" },
  { to: "/words", label: "Words" },
  { to: "/community", label: "Community & Accessibility" },
  { to: "/mission", label: "Our mission" },
];

export default function Navbar() {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex flex-col">
      {/* Celestial Announcement Ribbon */}
      <aside
        aria-label="Announcement"
        className="w-full px-margin-mobile lg:px-margin py-2 flex items-center justify-center gap-2 text-center shadow-lg relative overflow-hidden"
        style={{
          background: "rgba(16,23,61,0.95)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(34,211,238,0.2)",
        }}
      >
        <span className="inline-flex items-center gap-1.5 font-label-sm font-bold tracking-wide text-tertiary">
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor" style={{ color: "#facc15" }}>
            <path d="M12 0L14.8 9.2L24 12L14.8 14.8L12 24L9.2 14.8L0 12L9.2 9.2L12 0Z" />
          </svg>
          ✦ Live Gesture Recognition &amp; Real-time Two-Way Translation is now in Open Beta ✦
        </span>
        <Link
          to="/demo"
          className="hidden sm:inline font-body-sm font-semibold text-primary transition-colors hover:text-tertiary"
          style={{ textDecoration: "none" }}
        >
          — Try the live translator
        </Link>
      </aside>

      {/* Navbar */}
      <div
        className="w-full"
        style={{
          background: "rgba(5,8,24,0.85)",
          backdropFilter: "blur(24px)",
          borderBottom: "1px solid rgba(31,42,94,0.8)",
          boxShadow: "0 4px 24px rgba(5,8,24,0.6)",
        }}
      >
        <div className="h-20 mx-auto px-margin-mobile lg:px-margin flex items-center justify-between gap-4" style={{ maxWidth: 1440 }}>
          {/* Brand Wordmark */}
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:rotate-12"
                style={{
                  background: "linear-gradient(to bottom right, #facc15, #ca8a04)",
                  boxShadow: "0 0 16px rgba(250,204,21,0.5)",
                }}
              >
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor" style={{ color: "#422006" }}>
                  <path d="M12 1.5L14.5 8.5L22 10.5L16.5 15.5L18.5 22.5L12 18.5L5.5 22.5L7.5 15.5L2 10.5L9.5 8.5L12 1.5Z" />
                </svg>
              </div>
              <span className="font-display font-bold text-on-surface flex items-center gap-1" style={{ fontSize: 26, letterSpacing: "-0.02em" }}>
                IsyaratKu
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" style={{ color: "#facc15" }}>
                  <path d="M12.3 2a10 10 0 0 0 9.7 12.3 10 10 0 1 1-12-12 7.7 7.7 0 0 0 2.3-.3z" />
                  <circle cx="17" cy="7" r="1.5" fill="#fef08a" />
                  <circle cx="20" cy="11" r="1" fill="#fef08a" />
                </svg>
                <span className="text-lg starry-glow-yellow">✨</span>
              </span>
              <span className="hidden xl:inline font-label-sm font-semibold text-on-surface-variant tracking-wide">
                BIM &amp; ASL → Bahasa Melayu
              </span>
            </Link>
          </div>

          {/* Navigation Links */}
          <nav
            className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full"
            style={{
              background: "rgba(15,22,59,0.7)",
              border: "1px solid rgba(34,44,84,0.6)",
              boxShadow: "inset 0 1px 3px rgba(0,0,0,0.3)",
            }}
          >
            {NAV_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `ik-nav-link${isActive ? " active" : ""}`}>
                {l.label}
              </NavLink>
            ))}
          </nav>

          {/* Single unified CTA (no profile icon) */}
          <div className="flex items-center gap-3">
            <LaunchButton variant="nav" />
          </div>
        </div>
      </div>
    </header>
  );
}
