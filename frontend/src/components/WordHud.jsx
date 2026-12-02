import { useEffect, useRef } from "react";
/**
 * Word HUD overlay: glassmorphic pill floating over the live camera feed.
 * Shows the actively detected sign (gloss + confidence + mode) from
 * /api/state, or a subtle "Listening for signs..." idle indicator.
 * In Spell mode the live fingerspelled letter + spelled-word buffer take
 * over the pill (e.g. "Letter: A (96%)  Word: ALI").
 *
 * HOLD PROGRESS (BIM/ASL only): a thin bar under the current word that
 * fills over SEQ.GLOSS_HOLD_SECONDS and turns solid when the sign registers.
 * The fill is driven by requestAnimationFrame + refs on a DOM node - never
 * per-frame React state (same contract as the landmark overlay canvas).
 * The recognizer's top1 event reports the hold window (label + since +
 * now in seconds); between events the rAF clock advances the fill.
 */
export default function WordHud({ currentSign, mode, status, spellLetter, spelledWord,
                                  onHoldRef }) {
  const hasSign = currentSign && currentSign.gloss;
  const confidence = hasSign ? Math.round((currentSign.confidence || 0) * 100) : 0;
  const isSpell = mode === "Spell";

  const holdBarRef = useRef(null);      // the fill <div> (width via style)
  const holdInfoRef = useRef(null);     // {label, since} set by the top1 event
  const rafRef = useRef(null);

  // the parent (Demo.jsx) registers this ref so its on-device event handler
  // can publish hold info WITHOUT re-rendering on every prediction
  if (onHoldRef) onHoldRef.current = { setHold: (info) => { holdInfoRef.current = info; } };

  useEffect(() => {
    if (isSpell) return undefined;      // Spell mode has its own dwell (no bar)
    let lastAt = performance.now();
    const tick = () => {
      rafRef.current = requestAnimationFrame(tick);
      const now = performance.now();
      const dt = (now - lastAt) / 1000;
      lastAt = now;
      const el = holdBarRef.current;
      if (!el) return;
      const info = holdInfoRef.current;
      if (!info || !info.label || !info.since) {
        el.style.transform = "scaleX(0)";
        el.style.background = "#2dd4bf";
        el.style.boxShadow = "none";
        return;
      }
      // main-thread performance.now()/1000 clock == the worker's now()
      // source modulo origin; the recognizer sends wall-clock seconds, so
      // the fraction is computed from the event's own timestamps. The
      // rAF tick interpolates between events so the short hold (0.25-0.35s)
      // fills smoothly instead of stepping every 3rd frame; a CSS
      // transition smooths the residual per-event jumps (no flash).
      const frac = Math.min(Math.max((info.fraction != null
        ? info.fraction + (info.live ? dt : 0)
        : 0), 0), 1);
      info.fraction = frac;
      info.live = true;
      el.style.transform = `scaleX(${frac})`;
      el.style.background = frac >= 1 ? "#facc15" : "#22d3ee";
      el.style.boxShadow = frac >= 1 ? "0 0 8px rgba(250,204,21,0.8)" : "none";
    };
    tick();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [isSpell]);

  return (
    <div className="absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-2 pointer-events-none">
      <div className="flex flex-col gap-1.5 max-w-[75%]">
        <div className="hud-pill flex items-center gap-2.5 px-4 py-2">
          <span
            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{
              background: hasSign ? "#facc15" : "#2dd4bf",
              boxShadow: `0 0 8px ${hasSign ? "#facc15" : "#2dd4bf"}`,
              animation: hasSign ? "gentle-twinkle 1.6s ease-in-out infinite" : undefined,
            }}
          />
          {isSpell ? (
            spellLetter ? (
              <>
                <span className="font-label-sm font-semibold text-on-surface-variant flex-shrink-0">Letter:</span>
                <span className="font-display font-bold starry-glow-yellow" style={{ color: "#facc15", fontSize: "1.0625rem", letterSpacing: "0.02em" }}>
                  {spellLetter.letter}
                </span>
                <span
                  className="px-2 py-0.5 rounded-full font-label-sm font-bold flex-shrink-0"
                  style={{ background: "rgba(45,212,191,0.2)", border: "1px solid rgba(45,212,191,0.45)", color: "#2dd4bf" }}
                >
                  {Math.round((spellLetter.confidence || 0) * 100)}%
                </span>
                {spelledWord && (
                  <span className="font-display font-bold" style={{ color: "#22d3ee", fontSize: "1rem", letterSpacing: "0.06em" }}>
                    {spelledWord}
                  </span>
                )}
              </>
            ) : (
              <span className="font-label-sm font-semibold text-on-surface-variant" style={{ opacity: 0.85 }}>
                {spelledWord
                  ? `Hold a letter still... (${spelledWord})`
                  : "Show a hand letter..."}
                <span className="twinkle-star">...</span>
              </span>
            )
          ) : hasSign ? (
            <>
              <span className="font-label-sm font-semibold text-on-surface-variant flex-shrink-0">Reading:</span>
              <span className="font-display font-bold starry-glow-yellow" style={{ color: "#facc15", fontSize: "1.0625rem", letterSpacing: "0.02em" }}>
                {currentSign.gloss}
              </span>
              <span
                className="px-2 py-0.5 rounded-full font-label-sm font-bold flex-shrink-0"
                style={{ background: "rgba(45,212,191,0.2)", border: "1px solid rgba(45,212,191,0.45)", color: "#2dd4bf" }}
              >
                {confidence}%
              </span>
            </>
          ) : (
            <span className="font-label-sm font-semibold text-on-surface-variant" style={{ opacity: 0.85 }}>
              Listening for signs<span className="twinkle-star">...</span>
            </span>
          )}
        </div>
        {/* hold progress: fills over SEQ.GLOSS_HOLD_SECONDS, solid when registered */}
        {!isSpell && (
          <div
            className="hud-pill overflow-hidden"
            style={{ height: 5, width: 140, borderRadius: 999, padding: 0, opacity: 0.9 }}
            aria-hidden="true"
          >
            <div
              ref={holdBarRef}
              style={{
                height: "100%", width: "100%", transformOrigin: "left center",
                transform: "scaleX(0)", background: "#22d3ee",
                transition: "transform 90ms linear", borderRadius: 999,
              }}
            />
          </div>
        )}
      </div>

      {/* Active mode tag + status */}
      <div className="flex flex-col items-end gap-1.5">
        <span
          className="px-3 py-1 rounded-full font-label-sm font-bold hud-pill"
          style={{ color: mode === "BIM" ? "#22d3ee" : "#facc15" }}
        >
          {mode}
        </span>
        {status === "translating" && (
          <span className="px-3 py-1 rounded-full font-label-sm font-bold hud-pill twinkle-star" style={{ color: "#facc15" }}>
            ILMU…
          </span>
        )}
      </div>
    </div>
  );
}
