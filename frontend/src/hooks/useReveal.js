import { useEffect, useRef } from "react";

/**
 * Scroll-reveal entrance (from the static starry-night site's
 * IntersectionObserver): attach the returned ref to any block element and it
 * fades + rises in once when scrolled into view.
 *
 * Honors prefers-reduced-motion: the observer never runs and the CSS layer
 * (theme.css @media rule) renders .reveal fully visible with no transition.
 *
 * @param {{ threshold?: number, once?: boolean }} [options]
 */
export default function useReveal(options = {}) {
  const { threshold = 0.15, once = true } = options;
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === "undefined") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("reveal-visible");
      return undefined;
    }
    el.classList.add("reveal");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("reveal-visible");
            if (once) observer.unobserve(entry.target);
          }
        }
      },
      { threshold }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, once]);

  return ref;
}
