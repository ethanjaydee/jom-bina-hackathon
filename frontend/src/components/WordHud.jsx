/**
 * Word HUD overlay: glassmorphic pill floating over the live camera feed.
 * Shows the actively detected sign (gloss + confidence + mode) from
 * /api/state, or a subtle "Listening for signs..." idle indicator.
 * In Spell mode the live fingerspelled letter + spelled-word buffer take
 * over the pill (e.g. "Letter: A (96%)  Word: ALI").
 */
export default function WordHud({ currentSign, mode, status, spellLetter, spelledWord }) {
  const hasSign = currentSign && currentSign.gloss;
  const confidence = hasSign ? Math.round((currentSign.confidence || 0) * 100) : 0;
  const isSpell = mode === "Spell";

  return (
    <div className="absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-2 pointer-events-none">
      <div className="flex flex-col gap-1.5 max-w-[75%]">
        <div className="hud-pill flex items-center gap-2.5 px-4 py-2">
          <span
            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{
              background: hasSign ? "#e3b23c" : "#2fa8a0",
              boxShadow: `0 0 8px ${hasSign ? "#e3b23c" : "#2fa8a0"}`,
              animation: hasSign ? "gentle-twinkle 1.6s ease-in-out infinite" : undefined,
            }}
          />
          {isSpell ? (
            spellLetter ? (
              <>
                <span className="font-label-sm font-semibold text-on-surface-variant flex-shrink-0">Letter:</span>
                <span className="font-display  starry-glow-yellow" style={{ color: "#e3b23c", fontSize: "1.0625rem", letterSpacing: "0.02em" }}>
                  {spellLetter.letter}
                </span>
                <span
                  className="px-2 py-0.5 rounded-full font-label-sm font-bold flex-shrink-0"
                  style={{ background: "rgba(47, 168, 160,0.2)", border: "1px solid rgba(47, 168, 160,0.45)", color: "#2fa8a0" }}
                >
                  {Math.round((spellLetter.confidence || 0) * 100)}%
                </span>
                {spelledWord && (
                  <span className="font-display " style={{ color: "#45c6d8", fontSize: "1rem", letterSpacing: "0.06em" }}>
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
              <span className="font-display  starry-glow-yellow" style={{ color: "#e3b23c", fontSize: "1.0625rem", letterSpacing: "0.02em" }}>
                {currentSign.gloss}
              </span>
              <span
                className="px-2 py-0.5 rounded-full font-label-sm font-bold flex-shrink-0"
                style={{ background: "rgba(47, 168, 160,0.2)", border: "1px solid rgba(47, 168, 160,0.45)", color: "#2fa8a0" }}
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
      </div>

      {/* Active mode tag + status */}
      <div className="flex flex-col items-end gap-1.5">
        <span
          className="px-3 py-1 rounded-full font-label-sm font-bold hud-pill"
          style={{ color: mode === "BIM" ? "#45c6d8" : "#e3b23c" }}
        >
          {mode}
        </span>
        {status === "translating" && (
          <span className="px-3 py-1 rounded-full font-label-sm font-bold hud-pill twinkle-star" style={{ color: "#e3b23c" }}>
            ILMU…
          </span>
        )}
      </div>
    </div>
  );
}
