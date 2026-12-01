/**
 * IsyaratKu live wiring - connects the Stitch UI to the FastAPI backend.
 * Vanilla JS, no frameworks. All Stitch styling/classes stay untouched;
 * we only fill in text and add elements that reuse the existing classes.
 *
 * Backend contract (server.py):
 *   GET  /video_feed   - annotated MJPEG stream
 *   GET  /api/state    - {glosses, current_sign, status, malay_sentence,
 *                         translation_source, sentence_id}
 *   POST /api/clear    - reset glosses + sentence
 *   POST /api/translate- translate the current gloss buffer now
 */
(function initIsyaratKu() {
  "use strict";

  // ------------------------------------------------------------------ utils
  const $ = (id) => document.getElementById(id);
  const POLL_MS = 250;

  const STATUS_TEXT = {
    idle: "Live ASL Stream Active",
    detecting: "Mengesan isyarat...",
    translating: "Menterjemah dengan ILMU...",
    ready: "Ayat sedia ✦",
  };

  // ------------------------------------------------------------- speech (TTS)
  let lastSpokenId = 0;
  function speak(text, { replay = false } = {}) {
    if (!text || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel(); // one voice at a time; replay replaces it
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ms-MY";
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
    if (replay) flashStatus("Memainkan semula ayat 🔊");
  }

  function flashStatus(text) {
    const el = $("statusIndicator");
    if (!el) return;
    const original = el.textContent;
    el.textContent = text;
    setTimeout(() => { el.textContent = original; }, 1800);
  }

  // ---------------------------------------------------------- camera feed
  function connectVideoFeed() {
    const holder = $("trackingCanvas");
    if (!holder) return;
    const img = document.createElement("img");
    img.alt = "Live hand tracking";
    // match the Stitch tracking box's look: fill the rounded container
    img.className = "absolute inset-0 w-full h-full object-cover z-20 rounded-xl";
    img.src = "/video_feed";
    let loaded = false;
    img.addEventListener("load", () => { loaded = true; });
    // if the webcam is busy/absent, the stream stays empty - remove the img
    // so the original decorative constellation SVG stays visible instead.
    img.addEventListener("error", () => img.remove());
    setTimeout(() => { if (!loaded) img.remove(); }, 5000);
    holder.appendChild(img);
  }

  // --------------------------------------------------------------- chat view
  const INCOMING_TMPL = (label, text) => `
    <span class="font-label-sm text-label-sm text-secondary font-bold flex items-center gap-1">
      <span class="material-symbols-outlined text-[14px]">sign_language</span> ${label} ✦
    </span>
    <div class="bg-gradient-to-r from-secondary to-[#20b2aa] text-[#032822] px-4 py-2.5 rounded-2xl rounded-bl-sm font-body-md text-body-md font-semibold shadow-md">
      ${escapeHtml(text)}
    </div>`;

  const OUTGOING_TMPL = (label, text) => `
    <span class="font-label-sm text-label-sm text-primary font-bold flex items-center gap-1">
      <span class="material-symbols-outlined text-[14px]">mic</span> ${label} ✦
    </span>
    <div class="bg-surface-container-high border border-primary/50 text-on-surface px-4 py-2.5 rounded-2xl rounded-br-sm font-body-md text-body-md shadow-[0_0_12px_rgba(34,211,238,0.2)]">
      ${escapeHtml(text)}
    </div>`;

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function addBubble(kind, label, text) {
    const chat = $("demoChatContainer");
    if (!chat) return;
    const wrapper = document.createElement("div");
    wrapper.className = kind === "incoming"
      ? "flex flex-col items-start gap-1 max-w-[90%]"
      : "flex flex-col items-end gap-1 max-w-[90%] self-end";
    wrapper.innerHTML = kind === "incoming"
      ? INCOMING_TMPL(label, text) : OUTGOING_TMPL(label, text);
    chat.appendChild(wrapper);
    chat.scrollTop = chat.scrollHeight;
  }

  // ------------------------------------------------------------- state poll
  function renderGlossChips(glosses) {
    const recognized = $("recognizedText");
    if (recognized) {
      recognized.textContent = glosses.length
        ? `Recognized: "${glosses.join(" / ")}" ✦`
        : `Recognized: "..." ✦`;
    }
  }

  function renderState(s) {
    renderGlossChips(s.glosses || []);

    const status = $("statusIndicator");
    if (status && STATUS_TEXT[s.status]) status.textContent = STATUS_TEXT[s.status];

    // auto-speak each new sentence, and show it as an ASL bubble
    if (s.sentence_id > lastSpokenId && s.malay_sentence) {
      lastSpokenId = s.sentence_id;
      lastSentence = s.malay_sentence;
      addBubble("incoming", "Maya (via BIM Camera)", s.malay_sentence);
      speak(s.malay_sentence);
    }
  }

  async function pollState() {
    try {
      const r = await fetch("/api/state");
      if (r.ok) renderState(await r.json());
    } catch { /* server briefly unreachable - next tick retries */ }
  }

  // -------------------------------------------------------------- controls
  async function post(path) {
    try {
      const r = await fetch(path, { method: "POST" });
      return r.ok ? await r.json() : null;
    } catch { return null; }
  }

  let lastSentence = "";

  function wireButtons() {
    // camera toggle already toggles its own label (Stitch script) - nothing to do.

    // Translate Now: the "Quick Signs" composer chip becomes the manual trigger
    let translateBtn = null;
    document.querySelectorAll("button").forEach((b) => {
      if (b.textContent.includes("Quick Signs")) translateBtn = b;
    });
    if (translateBtn) {
      translateBtn.addEventListener("click", async () => {
        flashStatus("Menterjemah dengan ILMU...");
        await post("/api/translate");
      });
    }

    // Replay: append a small replay control under the chat, styled like the
    // composer chips, so the demo can re-speak the last sentence.
    const composer = document.querySelector(".mt-4.pt-2\\.5");
    if (composer) {
      const row = composer.querySelector(".flex");
      const replayBtn = document.createElement("button");
      replayBtn.className = "px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface-variant hover:text-on-surface text-label-sm font-semibold flex items-center gap-1 transition-colors border border-outline-variant/40";
      replayBtn.innerHTML = '<span class="material-symbols-outlined text-[14px] text-tertiary">replay</span> Ulang Ayat';
      replayBtn.addEventListener("click", () => {
        const text = lastSentence;
        if (text) speak(text, { replay: true });
        else flashStatus("Tiada ayat untuk dimainkan");
      });
      if (row) row.appendChild(replayBtn);
    }

    // Clear: the camera header button doubles as reset when camera is OFF is
    // ambiguous - instead bind Clear to the "Sign Video" composer chip.
    let clearBtn = null;
    document.querySelectorAll("button").forEach((b) => {
      if (b.textContent.includes("Sign Video")) clearBtn = b;
    });
    if (clearBtn) {
      clearBtn.addEventListener("click", async () => {
        await post("/api/clear");
        lastSentence = "";
        flashStatus("Dibersihkan ✨");
      });
    }

    // typed messages still render locally (Stitch behavior), but also show
    // the hearing-user side properly via the real reply bubble style.
    const form = $("chatForm");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = $("chatInput");
        const val = input && input.value.trim();
        if (!val) return;
        addBubble("outgoing", "Alex (Voice-to-Text)", val);
        input.value = "";
      });
    }
  }

  // ------------------------------------------------------ speech recognition
  function wireMicReply() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const input = $("chatInput");
    if (!input) return;

    const recognition = new SR();
    recognition.lang = "ms-MY";
    recognition.interimResults = true;
    recognition.continuous = false;

    // the Stitch input placeholder invites voice input; start listening on
    // focus + a keypress of space (as the placeholder suggests), plus the
    // "Voice-to-Text" chip for an explicit toggle.
    let listening = false;
    function startListening() {
      if (listening) return;
      try {
        recognition.start();
        listening = true;
        flashStatus("Mendengar balasan anda... 🎤");
      } catch { /* already started */ }
    }

    recognition.addEventListener("result", (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        text += e.results[i][0].transcript;
      }
      input.value = text.trim();
      if (e.results[e.results.length - 1].isFinal) {
        listening = false;
      }
    });
    recognition.addEventListener("end", () => { listening = false; });
    recognition.addEventListener("error", () => { listening = false; });

    let voiceChip = null;
    document.querySelectorAll("button").forEach((b) => {
      if (b.textContent.includes("Voice-to-Text")) voiceChip = b;
    });
    if (voiceChip) {
      voiceChip.addEventListener("click", () => {
        if (listening) { recognition.stop(); listening = false; }
        else startListening();
      });
    }
  }

  // ------------------------------------------------------------------ start
  connectVideoFeed();
  wireButtons();
  wireMicReply();
  setInterval(pollState, POLL_MS);
  pollState();
})();
