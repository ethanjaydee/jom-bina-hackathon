/**
 * IsyaratKu live wiring - connects the Stitch UI to the FastAPI backend.
 * Vanilla JS, no frameworks. All Stitch styling/classes stay untouched;
 * we only fill in text and add elements that reuse the existing classes.
 *
 * Loaded ONLY by /demo (frontend/demo.html). The landing page (/) is a
 * static showcase with no script wiring at all.
 *
 * Backend contract (server.py):
 *   GET  /video_feed        - annotated MJPEG stream
 *   GET  /api/state         - {glosses, current_sign, status, malay_sentence,
 *                              translation_source, sentence_id}
 *   POST /api/start         - acquire the webcam and begin recognition
 *   POST /api/camera/stop   - release the webcam (sendBeacon on pagehide)
 *   POST /api/clear         - reset glosses + sentence
 *   POST /api/translate     - translate the current gloss buffer now
 */
(function initIsyaratKu() {
  "use strict";

  // -------------------------------------------------------- demo page guard
  // Initialize only when the live translator workspace is on this page.
  // The landing page (/) includes no app.js at all, but this guard also
  // protects against accidental inclusion and any non-demo route.
  const ROOT = document.getElementById("demoChatContainer");
  if (!ROOT || !document.getElementById("trackingCanvas")) return;

  // ------------------------------------------------------------------ utils
  const $ = (id) => document.getElementById(id);
  const POLL_MS = 250;

  const STATUS_TEXT = {
    idle: "Kamera sedia — tekan Launch Kamera",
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
  // The camera stays off until the user launches the live demo; nothing
  // requests /video_feed (and so no webcam light) before that.
  let feedImg = null;
  let camActive = false;

  function setFeedVisible(visible) {
    if (feedImg) feedImg.style.display = visible ? "" : "none";
  }

  function connectVideoFeed() {
    if (feedImg) return;          // already connected
    const holder = $("trackingCanvas");
    if (!holder) return;
    const img = document.createElement("img");
    img.alt = "Live hand tracking";
    // match the Stitch tracking box's look: fill the rounded container
    img.className = "absolute inset-0 w-full h-full object-cover z-20 rounded-xl";
    img.src = "/video_feed";
    img.style.display = "none";   // hidden until the camera actually starts
    img.addEventListener("error", () => { img.remove(); feedImg = null; });
    holder.appendChild(img);
    feedImg = img;
  }

  async function startCamera() {
    connectVideoFeed();           // create the (hidden) stream element now
    const r = await post("/api/start");
    if (r && r.ok) {
      camActive = true;
      setFeedVisible(true);
      updateCamToggle();
      flashStatus("Kamera dimulakan 🎥");
    } else {
      flashStatus("Kamera tidak tersedia");
    }
  }

  async function stopCamera() {
    const r = await post("/api/camera/stop");
    if (r && r.ok) {
      camActive = false;
      setFeedVisible(false);
      updateCamToggle();
      flashStatus("Kamera dihentikan");
    }
  }

  function updateCamToggle() {
    const text = $("camStatusText");
    const btn = $("camToggleBtn");
    if (text) text.textContent = camActive ? "Camera ON" : "Camera OFF";
    if (btn) {
      btn.classList.toggle("text-secondary", camActive);
      btn.classList.toggle("text-amber-300", !camActive);
    }
  }

  function wireCamToggle() {
    // The Stitch camToggleBtn only relabeled itself; now it actually
    // starts/stops the server-side webcam. When off, the decorative
    // constellation SVG shows again instead of a frozen last frame.
    const btn = $("camToggleBtn");
    if (!btn) return;
    // replace the Stitch label-only handler with the real one
    const clone = btn.cloneNode(true);
    btn.replaceWith(clone);
    clone.addEventListener("click", () => {
      if (camActive) stopCamera(); else startCamera();
    });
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

    // show the translated sentence in the ILMU card
    const translation = $("malayTranslation");
    if (translation && s.malay_sentence) {
      translation.textContent = s.malay_sentence;
    }

    // auto-speak each new sentence, and show it as a sign-language bubble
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

  // Launch Kamera button: kick off the webcam + live recognition.
  function wireDemoLaunchers() {
    const launch = $("launchDemoBtn");
    if (launch) {
      launch.addEventListener("click", (e) => {
        e.preventDefault();
        startCamera();
      });
    }
  }

  let lastSentence = "";

  function wireButtons() {
    // Translate Now: "Quick Signs" chip triggers a manual translation.
    const translateBtn = $("translateBtn");
    if (translateBtn) {
      translateBtn.addEventListener("click", async () => {
        flashStatus("Menterjemah dengan ILMU...");
        await post("/api/translate");
      });
    }

    // Replay: re-speak the last sentence (TTS).
    const replayBtn = $("replayBtn");
    if (replayBtn) {
      replayBtn.addEventListener("click", () => {
        const text = lastSentence;
        if (text) speak(text, { replay: true });
        else flashStatus("Tiada ayat untuk dimainkan");
      });
    }

    // Clear: "Sign Video" chip resets the recognition buffer.
    const clearBtn = $("clearBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", async () => {
        await post("/api/clear");
        lastSentence = "";
        const translation = $("malayTranslation");
        if (translation) {
          translation.innerHTML =
            '<em class="text-on-surface-variant">Ayat akan muncul di sini selepas isyarat dikenali...</em>';
        }
        flashStatus("Dibersihkan ✨");
      });
    }

    // typed messages render locally via the real reply bubble style.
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

    let voiceChip = $("voiceChip");
    if (voiceChip) {
      voiceChip.addEventListener("click", () => {
        if (listening) { recognition.stop(); listening = false; }
        else startListening();
      });
    }
  }

  // ------------------------------------------------------------------ start
  wireCamToggle();
  wireDemoLaunchers();
  wireButtons();
  wireMicReply();
  updateCamToggle();   // page loads with the camera off
  setInterval(pollState, POLL_MS);
  pollState();
})();
