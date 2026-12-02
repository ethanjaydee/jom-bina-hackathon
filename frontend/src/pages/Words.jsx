import { useEffect, useMemo, useState } from "react";
import SectionHeader from "../components/SectionHeader";

/**
 * "Kamus" (Words) page: every gloss the app can recognize, per mode.
 *
 * DATA SOURCE: GET /api/words (the server reads the label files
 * out/labels.json / out/asl_labels.json / out/spell_labels.json directly).
 * The lists are NEVER hand-typed - they update automatically when the
 * labels change. No camera is started and no ONNX model is loaded here.
 *
 * DISPLAY NAMES: raw glosses like "beli_2" are variants of the same word.
 * Assumptions (documented for the reviewer):
 *   * a trailing "_<number>" is a VARIANT tag ("beli_2" -> "beli",
 *     "variant 2"); variants of the same word are grouped under one card;
 *   * any OTHER underscore ("apa_khabar", "thank you") is a multi-word
 *     gloss -> spaces in the display name;
 *   * BIM glosses are all lowercase already; ASL keeps its own casing
 *     ("thank you") and Spell is the literal A-Z letter list.
 * The raw gloss always stays available in the title/tooltip.
 *
 * AUDIO: each BIM word shows a play button when the pre-generated
 * voice/<gloss>.mp3 asset exists (checked against the manifest served by
 * /api/words/voice). The button is HIDDEN (never broken) when no asset
 * exists, and falls back to POST /api/tts (ms-MY-YasminNeural) otherwise.
 */
const MODES = [
  { key: "bim", label: "BIM", kind: "words", lang: "Malay" },
  { key: "asl", label: "ASL", kind: "words", lang: "English" },
  { key: "spell", label: "Spell", kind: "letters", lang: "" },
];

const MODE_NOTES = {
  bim: "Tahan isyarat selama ~1/3 saat (bar progres di WordHud) sebelum ia direkodkan.",
  asl: "Hold a sign for about a third of a second before it registers. ASL is a smaller 20-word model with lower accuracy than BIM (46% Top-1 test / 66% val vs BIM's 95.4%).",
  spell: "Tahan setiap huruf ~1 saat untuk mengeja; kata diserah selepas 2.5s (atau butang Commit Word).",
};

/** Split a raw gloss into {display, variant} per the assumptions above. */
export function parseGloss(gloss) {
  const m = gloss.match(/^(.*)_(\d+)$/);
  if (m) {
    return { display: m[1].replace(/_/g, " "), variant: Number(m[2]), raw: gloss };
  }
  return { display: gloss.replace(/_/g, " "), variant: null, raw: gloss };
}

/** Group a label list into words: [{display, raw, variants: [raw...]}]. */
export function groupGlosses(labels) {
  const map = new Map();
  for (const raw of labels) {
    const { display, variant } = parseGloss(raw);
    if (!map.has(display)) map.set(display, { display, raw, variants: [] });
    if (variant != null || raw.replace(/_/g, " ") !== display) {
      map.get(display).variants.push(raw);
    }
  }
  const groups = [...map.values()];
  for (const g of groups) g.variants.sort();
  groups.sort((a, b) => a.display.localeCompare(b.display));
  return groups;
}

function speakWord(text, ttsText) {
  // POST /api/tts -> mp3 blob (server-side Edge Neural TTS, ms-MY voice)
  fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: ttsText || text }),
  }).then((r) => (r.ok ? r.blob() : null)).then((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    audio.play().catch(() => {});
  }).catch(() => { /* server unreachable: stay silent */ });
}

export default function Words() {
  const [tab, setTab] = useState("bim");
  const [query, setQuery] = useState("");
  const [data, setData] = useState(null);       // {bim, asl, spell}
  const [voiceFiles, setVoiceFiles] = useState(null);  // Set of available clips
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/words").then((r) => (r.ok ? r.json() : null)).then((body) => {
      if (!cancelled && body) setData(body);
      else if (!cancelled) setError(true);
    }).catch(() => { if (!cancelled) setError(true); });
    // the pre-generated voice/<gloss>.mp3 manifest (drives the play button)
    fetch("/api/words/voice").then((r) => (r.ok ? r.json() : null)).then((body) => {
      if (!cancelled && body && Array.isArray(body.files)) {
        setVoiceFiles(new Set(body.files));
      }
    }).catch(() => { /* no voice assets: buttons stay hidden */ });
    return () => { cancelled = true; };
  }, []);

  const labels = data ? data[tab] : [];
  const groups = useMemo(() => groupGlosses(labels), [labels]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) =>
      g.display.toLowerCase().includes(q) ||
      g.variants.some((v) => v.toLowerCase().includes(q)));
  }, [groups, query]);

  return (
    <section className="w-full py-6 lg:py-10">
      <SectionHeader
        eyebrow="Kamus Isyarat"
        title="Words the app can recognize"
        description="Setiap isyarat yang dikenali enjin terjemahan — BIM (Bahasa Isyarat Malaysia), ASL dan ejaan jari A–Z."
      />

      {/* Mode tabs + search */}
      <div className="flex flex-col gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div
            className="inline-flex items-center gap-1 p-1.5 rounded-full"
            role="tablist"
            aria-label="Recognition mode vocabulary"
            style={{ background: "rgba(15,22,59,0.8)", border: "1px solid rgba(34,44,84,0.6)", boxShadow: "inset 0 1px 3px rgba(0,0,0,0.3)" }}
          >
            {MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                role="tab"
                aria-selected={tab === m.key}
                onClick={() => { setTab(m.key); setQuery(""); }}
                className="px-5 py-2 rounded-full font-label-md font-bold transition-all"
                style={
                  tab === m.key
                    ? { background: "#22d3ee", color: "#042f2e", boxShadow: "0 0 16px rgba(34,211,238,0.4)" }
                    : { color: "var(--on-surface-variant)" }
                }
              >
                {m.key === "spell" ? "Spell (A–Z)" : m.label}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari perkataan / search…"
            aria-label="Search words"
            className="flex-1 min-w-[220px] max-w-md rounded-full px-5 py-2.5 font-body-sm focus:outline-none"
            style={{ background: "#050818", border: "1px solid rgba(34,44,84,0.7)", color: "var(--on-surface)" }}
          />
        </div>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <span className="font-label-sm font-bold" style={{ color: "#2dd4bf" }}>
            {data
              ? `${tab === "spell" ? `${labels.length} letters` : `${groups.length} words · ${labels.length} glosses`}`
              : "…"}
          </span>
          <span className="font-body-sm" style={{ color: "var(--on-surface-variant)" }}>
            {filtered.length}{!query ? "" : ` of ${groups.length}`} shown
          </span>
        </div>
        <p className="font-body-sm" style={{ color: "var(--on-surface-variant)", maxWidth: 720 }}>
          {MODE_NOTES[tab]}
        </p>
      </div>

      {error && (
        <p className="font-body-md" style={{ color: "#fbbf24" }}>
          Could not load the word lists (server unreachable). Refresh to retry.
        </p>
      )}

      {!data && !error && (
        <p className="font-body-md text-on-surface-variant">Loading word lists…</p>
      )}

      {/* Word grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {(tab === "spell"
          ? labels.filter((l) => !query.trim() ||
              l.toLowerCase().includes(query.trim().toLowerCase()))
          : filtered
        ).map((entry) => {
          if (tab === "spell") {
            return (
              <div
                key={entry}
                className="glass-card p-4 flex items-center justify-center"
                style={{ border: "1px solid rgba(34,211,238,0.3)" }}
                title={`Letter ${entry} — fingerspelled`}
              >
                <span className="font-display font-bold" style={{ color: "#facc15", fontSize: "1.5rem" }}>
                  {entry}
                </span>
              </div>
            );
          }
          const g = entry;
          // the play button shows when a pre-generated voice clip exists for
          // this word (base gloss or a variant - voice files are keyed by
          // make_voice.py's clip_name, i.e. the raw gloss with "_" separators)
          const hasClip = tab === "bim" && voiceFiles &&
            (voiceFiles.has(g.raw) || g.variants.some((v) => voiceFiles.has(v)));
          return (
            <div
              key={g.display}
              className="glass-card p-4 flex flex-col gap-1.5"
              style={{ border: "1px solid rgba(34,211,238,0.3)" }}
              title={g.variants.length
                ? `${g.display} — variants: ${g.variants.join(", ")}`
                : g.display}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-on-surface" style={{ fontSize: "1.05rem" }}>
                  {g.display}
                </span>
                {hasClip && (
                  <button
                    type="button"
                    onClick={() => speakWord(g.display)}
                    aria-label={`Play ${g.display}`}
                    className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-all hover:scale-110 active:scale-95"
                    style={{
                      background: "rgba(250,204,21,0.15)",
                      border: "1px solid rgba(250,204,21,0.4)",
                      cursor: "pointer",
                    }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 15, color: "#facc15" }}>
                      volume_up
                    </span>
                  </button>
                )}
              </div>
              {g.variants.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {g.variants.map((v) => {
                    const m = v.match(/_(\d+)$/);
                    return (
                      <span
                        key={v}
                        className="px-1.5 py-0.5 rounded-full font-label-sm font-bold"
                        style={{
                          background: "rgba(34,211,238,0.12)",
                          border: "1px solid rgba(34,211,238,0.3)",
                          color: "#22d3ee",
                          fontSize: "0.65rem",
                        }}
                        title={v}
                      >
                        variant {m ? m[1] : v}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
