import { Link } from "react-router-dom";

/**
 * The single, unified demo CTA: "Launch Live Translator".
 * Two variants: "hero" (large golden primary) and "nav" (compact navbar pill).
 * Renders as a Link to /demo.
 */
export default function LaunchButton({ variant = "hero" }) {
  const cls =
    variant === "nav" ? "ik-launch-btn ik-launch-btn--nav" : "ik-launch-btn ik-launch-btn--hero";
  return (
    <Link to="/demo" className={cls}>
      <span>Launch Live Translator ✦</span>
      <svg className={variant === "nav" ? "w-4 h-4" : "w-5 h-5"} fill="none" viewBox="0 0 24 24">
        <path
          d="M5 12h14M12 5l7 7-7 7"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.5"
        />
      </svg>
    </Link>
  );
}
