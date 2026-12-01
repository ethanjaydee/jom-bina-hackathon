import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import WordHud from "../components/WordHud";
import HandIllustration from "../components/HandIllustration";
import useLiveState from "../hooks/useLiveState";
import useBrowserCamera from "../hooks/useBrowserCamera";
import useMediaPipeTracker from "../hooks/useMediaPipeTracker";

const STATUS_TEXT = {
  idle: "Kamera sedia — tekan Launch Kamera",
  detecting: "Mengesan isyarat...",
  translating: "Menterjemah dengan ILMU...",
  ready: "Ayat sedia ✦",
};

async function post(path, body) {
  try {
    const r = await fetch(path, {
      method: "POST",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

// ---- neural Malay TTS playback (POST /api/tts -> mp3 blob) ---------------
// Windows has no native ms-MY speechSynthesis voice, so the browser fallback
// reads Malay with an English accent. The server's Edge Neural TTS
// (ms-MY-YasminNeural) is the primary voice; speechSynthesis is only the
// offline last resort.
let currentAudio = null;

function stopAudio() {
  if (currentAudio) {
    try { currentAudio.pause(); currentAudio.currentTime = 0; } catch { /* already stopped */ }
    if (currentAudio.src && currentAudio.src.startsWith("blob:")) {
      URL.revokeObjectURL(currentAudio.src);
    }
    currentAudio = null;
  }
}

async function speak(text) {
  if (!text) return;
  stopAudio();
  try {
    const r = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (r.ok) {
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      currentAudio = audio;
      audio.onended = () => { URL.revokeObjectURL(url); if (currentAudio === audio) currentAudio = null; };
      await audio.play();
      return;
    }
  } catch { /* server unreachable - fall through to speechSynthesis */ }
  // offline-only last resort
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ms-MY";
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  }
}

// ---- local (desktop) mode preview -----------------------------------------
// Local mode: the server's OWN webcam runs the recognition pipeline, and the
// page renders a browser preview of the same camera directly (mirrored) on
// the shared videoRef so the MediaPipe tracker + overlay work identically.

export default function Demo() {
  const [camActive, setCamActive] = useState(false);   // <video> mounted?
  const [isToggling, setIsToggling] = useState(false); // start/stop in flight
  const [mode, setMode] = useState("BIM");
  const [flash, setFlash] = useState("");
  const [chat, setChat] = useState([]);           // {kind, label, text}
  const [input, setInput] = useState("");
  const [frameSource, setFrameSource] = useState("local");   // local | browser
  const lastSpokenId = useRef(0);
  const lastSentence = useRef("");
  const stopRequested = useRef(false);            // user asked for OFF: no retries
  const toggleCooldown = useRef(null);            // 400ms post-transition timer
  const toggleInFlight = useRef(false);           // true only while a call runs

  const live = useLiveState(true);
  const flashTimer = useRef(null);
  const browserCam = useBrowserCamera(false);     // local webcam + /api/predict loop
  const overlayCanvasRef = useRef(null);          // transparent landmark overlay
  const rafOverlayRef = useRef(null);             // overlay rAF handle

  const flashStatus = useCallback((text) => {
    setFlash(text);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(""), 1800);
  }, []);

  // stop any TTS audio when leaving the page
  useEffect(() => () => stopAudio(), []);

  // ask the server which frame source it expects (local webcam vs browser
  // stream) - deployed instances run in browser mode.
  useEffect(() => {
    fetch("/api/source")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => { if (s && s.source) setFrameSource(s.source); })
      .catch(() => {});
  }, []);

  // ---- camera lifecycle -------------------------------------------------
  // The VISIBLE feed is the local <video> itself (no server round-trip, so
  // the picture can never flicker or jump against a delayed cloud stream).
  // POST /api/start only arms the server-side recognition pipeline; frames
  // for inference go via useBrowserCamera's /api/predict loop.
  // isToggling + a 400ms cooldown make overlapping requests impossible.
  const startCamera = useCallback(async () => {
    if (toggleInFlight.current) return;           // overlap guard (precise)
    toggleInFlight.current = true;
    setIsToggling(true);
    stopRequested.current = false;
    try {
      if (frameSource === "browser") {
        // cloud mode: the browser captures its own webcam (local display +
        // /api/predict inference loop) and arms the server worker.
        browserCam.start();
      }
      const r = await post("/api/start");
      if (r && r.ok) {
        setCamActive(true);
        flashStatus("Kamera dimulakan 🎥");
      } else {
        flashStatus("Kamera tidak tersedia");
      }
    } finally {
      toggleInFlight.current = false;
      // brief cooldown so a rapid stop->start (or double click) can't race
      clearTimeout(toggleCooldown.current);
      toggleCooldown.current = setTimeout(() => setIsToggling(false), 400);
    }
  }, [frameSource, browserCam, flashStatus]);

  const stopCamera = useCallback(async () => {
    if (toggleInFlight.current && !stopRequested.current) return;
    toggleInFlight.current = true;
    setIsToggling(true);
    stopRequested.current = true;           // we WANT off: no auto-retries
    try {
      setCamActive(false);                  // unmount local <video> FIRST
      if (frameSource === "browser") browserCam.stop();
      await post("/api/camera/stop");
    } finally {
      toggleInFlight.current = false;
      clearTimeout(toggleCooldown.current);
      toggleCooldown.current = setTimeout(() => setIsToggling(false), 400);
    }
  }, [frameSource, browserCam]);

  const effectiveActive = frameSource === "browser"
    ? camActive && browserCam.status === "live"
    : camActive;

  // Browser-side MediaPipe HandLandmarker + PoseLandmarker: 21 nodes per
  // hand + pose, drawn on the overlay in real time (and fed to
  // /api/predict_keypoints as the 258-float keypoint vector in browser
  // mode). Tracks in BOTH modes so the local-mode preview also shows the
  // skeleton overlay. Spell mode skips the pose landmarker entirely.
  const tracker = useMediaPipeTracker(browserCam.videoRef, effectiveActive, mode);
  // publish the tracker's latest keypoints to the prediction request loop
  useEffect(() => {
    browserCam.setKeypoints(tracker.status === "ready" ? tracker.latest : null);
  }, [tracker.status, tracker.latest, browserCam]);

  // local-mode preview: while the camera is active, mirror the machine's own
  // webcam onto the shared <video> (browser mode gets its stream from
  // browserCam.start() instead - this effect must not fight it).
  const previewStreamRef = useRef(null);
  useEffect(() => {
    if (frameSource === "browser" || !effectiveActive) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: "user" },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        previewStreamRef.current = stream;
        const v = browserCam.videoRef.current;
        if (v) {
          v.srcObject = stream;
          v.play().catch(() => {});
        }
      } catch { /* camera unavailable - the illustration stays visible */ }
    })();
    return () => {
      cancelled = true;
      const stream = previewStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frameSource, effectiveActive, browserCam.videoRef]);

  // auto-start when entering /demo; stop when navigating away (cleanup +
  // pagehide beacon for hard navigation/close).
  useEffect(() => {
    if (frameSource) startCamera();
    const onLeave = () => {
      try { navigator.sendBeacon("/api/camera/stop"); } catch { /* best effort */ }
    };
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("beforeunload", onLeave);
      clearTimeout(toggleCooldown.current);
      toggleCooldown.current = null;
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frameSource]);

  // ---- auto-speak new sentences + chat bubble ----------------------------
  useEffect(() => {
    if (live.sentence_id > lastSpokenId.current && live.malay_sentence) {
      lastSpokenId.current = live.sentence_id;
      lastSentence.current = live.malay_sentence;
      speak(live.malay_sentence);
      setChat((c) => [...c, { kind: "incoming", label: "Maya (via BIM Camera)", text: live.malay_sentence }]);
    }
  }, [live.sentence_id, live.malay_sentence]);

  // ---- actions -----------------------------------------------------------
  const handleModeSwitch = async (m) => {
    if (m === mode) return;
    const prev = mode;
    setMode(m);
    const r = await post("/api/mode", { mode: m });
    if (!r || !r.ok) setMode(prev);       // revert on failure
    else flashStatus(
      m === "BIM" ? "Mod BIM aktif ✦" :
      m === "ASL" ? "Mod ASL aktif ✦" : "Mod Spell aktif ✦");
  };

  const handleCommitWord = async () => {
    const r = await post("/api/spell/commit");
    if (r && r.ok) flashStatus(`Kata "${r.word}" dimasukkan ✦`);
    else flashStatus("Tiada perkataan untuk dimasukkan");
  };

  const handleTranslate = async () => {
    flashStatus("Menterjemah dengan ILMU...");
    await post("/api/translate");
  };

  const handleClear = async () => {
    await post("/api/clear");
    lastSentence.current = "";
    setChat([]);
    flashStatus("Dibersihkan ✨");
  };

  const handleReplay = () => {
    if (lastSentence.current) {
      speak(lastSentence.current);
      flashStatus("Memainkan semula ayat 🔊");
    } else {
      flashStatus("Tiada ayat untuk dimainkan");
    }
  };

  const sendMessage = (text) => {
    const val = text.trim();
    if (!val) return;
    setChat((c) => [...c, { kind: "outgoing", label: "Alex (Voice-to-Text)", text: val }]);
  };

  // ---- hearing-user mic reply (SpeechRecognition, ms-MY) -----------------
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return undefined;
    const rec = new SR();
    rec.lang = "ms-MY";
    rec.interimResults = true;
    rec.continuous = false;
    rec.addEventListener("result", (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) text += e.results[i][0].transcript;
      setInput(text.trim());
    });
    rec.addEventListener("end", () => setListening(false));
    rec.addEventListener("error", () => setListening(false));
    recognitionRef.current = rec;
    return () => { try { rec.stop(); } catch { /* not started */ } };
  }, []);

  const toggleMic = () => {
    const rec = recognitionRef.current;
    if (!rec) { flashStatus("Pelayar tidak menyokong suara"); return; }
    if (listening) { rec.stop(); setListening(false); }
    else {
      try {
        rec.start();
        setListening(true);
        flashStatus("Mendengar balasan anda... 🎤");
      } catch { /* already started */ }
    }
  };

  const statusLabel = flash || STATUS_TEXT[live.status] || STATUS_TEXT.idle;
  const currentSign = live.current_sign;

  // live Top-1 + buffer fill from the keypoint prediction loop (raw model
  // output BEFORE thresholds): shows the recognition working in real time
  const pred = browserCam.prediction;
  const rawTop = pred && pred.raw_top_sign ? {
    sign: pred.raw_top_sign,
    conf: pred.raw_confidence,
    fill: pred.buffer_fill,
  } : null;

  // ---- skeleton overlay canvas -------------------------------------------
  // Every animation frame, the overlay canvas bitmap is synced to the
  // <video>'s intrinsic size (canvas.width = video.videoWidth) and the
  // browser-side MediaPipe landmarks (normalized coords) are drawn mirrored
  // (scaleX(-1), i.e. x -> 1-x) so nodes sit 1:1 on the user's fingers in
  // the mirrored preview.
  useEffect(() => {
    if (!effectiveActive) return undefined;
    const canvas = overlayCanvasRef.current;
    const video = browserCam.videoRef.current;
    if (!canvas || !video) return undefined;
    const ctx = canvas.getContext("2d");

    // MediaPipe hand skeleton topology (21 landmarks)
    const HAND_CONNECTIONS = [
      [0, 1], [1, 2], [2, 3], [3, 4],
      [0, 5], [5, 6], [6, 7], [7, 8],
      [5, 9], [9, 10], [10, 11], [11, 12],
      [9, 13], [13, 14], [14, 15], [15, 16],
      [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
    ];
    const handColor = "rgba(250, 204, 21, 0.95)";

    const drawHand = (pts) => {
      if (!pts || pts.length < 21) return;
      ctx.strokeStyle = handColor;
      ctx.lineWidth = 2;
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = pts[a];
        const pb = pts[b];
        if (!pa || !pb) continue;
        ctx.beginPath();
        ctx.moveTo((1 - pa.x) * canvas.width, pa.y * canvas.height);
        ctx.lineTo((1 - pb.x) * canvas.width, pb.y * canvas.height);
        ctx.stroke();
      }
      // bright circular node for EVERY landmark (all 21)
      ctx.fillStyle = handColor;
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc((1 - p.x) * canvas.width, p.y * canvas.height, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const draw = () => {
      rafOverlayRef.current = requestAnimationFrame(draw);
      // sync the pixel buffer to the video's intrinsic size EVERY frame:
      // a stale 300x150 default buffer stretches/misplaces landmarks
      if (video.videoWidth && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // read the tracker's LATEST landmarks from its ref (no re-render churn)
      const lm = tracker.latest.current.landmarks;
      if (!lm) return;
      // pose: faint constellation dots (teal)
      ctx.fillStyle = "rgba(45, 212, 191, 0.85)";
      if (lm.pose) {
        for (const p of lm.pose) {
          ctx.beginPath();
          ctx.arc((1 - p.x) * canvas.width, p.y * canvas.height, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      drawHand(lm.leftHand);
      drawHand(lm.rightHand);
    };
    draw();
    return () => {
      if (rafOverlayRef.current) cancelAnimationFrame(rafOverlayRef.current);
      rafOverlayRef.current = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frameSource, effectiveActive, browserCam.videoRef, tracker.latest]);

  return (
    <section className="w-full py-6 lg:py-10 relative">
      {/* Mode toggle (BIM | ASL | Spell) */}
      <div className="flex justify-center mb-6">
        <div
          className="inline-flex items-center gap-1 p-1.5 rounded-full"
          role="tablist"
          aria-label="Sign language mode"
          style={{ background: "rgba(15,22,59,0.8)", border: "1px solid rgba(34,44,84,0.6)", boxShadow: "inset 0 1px 3px rgba(0,0,0,0.3)" }}
        >
          {[["BIM", "sign_language"], ["ASL", "translate"], ["Spell", "abc"]].map(([m, icon]) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => handleModeSwitch(m)}
              className="px-5 py-2 rounded-full font-label-md font-bold transition-all flex items-center gap-1.5"
              style={
                mode === m
                  ? { background: "#22d3ee", color: "#042f2e", boxShadow: "0 0 16px rgba(34,211,238,0.4)" }
                  : { color: "var(--on-surface-variant)" }
              }
            >
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                {icon}
              </span>
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter lg:gap-10 items-start">
        {/* ============ Left Column: Live camera + recognition ============ */}
        <div className="lg:col-span-7 flex flex-col gap-5 relative">
          {/* Hanging Star Ornaments */}
          <div className="absolute -top-7 right-8 flex items-start gap-4 z-20 pointer-events-none">
            <div className="flex flex-col items-center swaying-star">
              <div className="w-[1.5px] h-6" style={{ background: "linear-gradient(to bottom, rgba(34,211,238,0.2), rgba(250,204,21,0.6), #facc15)" }} />
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="#facc15" style={{ filter: "drop-shadow(0 0 8px rgba(250,204,21,0.8))" }}>
                <path d="M12 2l2.4 6.8L21.5 10l-5.3 4.8 1.6 7.2L12 18.2 6.2 22l1.6-7.2L2.5 10l7.1-1.2z" />
              </svg>
            </div>
            <div className="flex flex-col items-center swaying-star-2">
              <div className="w-[1.5px] h-10" style={{ background: "linear-gradient(to bottom, rgba(34,211,238,0.2), rgba(34,211,238,0.6), #22d3ee)" }} />
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#22d3ee" style={{ filter: "drop-shadow(0 0 8px rgba(34,211,238,0.8))" }}>
                <path d="M12 0L14 8L22 10L15 15L17 23L12 18L7 23L9 15L2 10L10 8z" />
              </svg>
            </div>
          </div>

          {/* Main Translator Card */}
          <div className="w-full glass-card p-5 lg:p-7 relative" style={{ border: "1px solid rgba(34,211,238,0.3)" }}>
            {/* Card Header HUD */}
            <div className="flex items-center justify-between pb-4" style={{ borderBottom: "1px solid rgba(34,44,84,0.6)" }}>
              <div className="flex items-center gap-3">
                <div>
                  <h3 className="font-display text-on-surface leading-tight flex items-center gap-1.5" style={{ fontSize: "1.125rem" }}>
                    Translator Langsung <span style={{ color: "#facc15", fontSize: "0.75rem" }}>✨</span>
                  </h3>
                  <p className="font-label-sm font-semibold" style={{ color: "#2dd4bf" }}>{statusLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => (effectiveActive ? stopCamera() : startCamera())}
                disabled={isToggling}
                className="ik-chip-btn"
                style={{
                  padding: "0.375rem 0.875rem",
                  color: effectiveActive ? "#2dd4bf" : "#fbbf24",
                  opacity: isToggling ? 0.6 : 1,
                  cursor: isToggling ? "not-allowed" : "pointer",
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 16 }}>{effectiveActive ? "videocam" : "videocam_off"}</span>
                {isToggling ? "..." : effectiveActive ? "Camera ON" : "Camera OFF"}
              </button>
            </div>

            {/* Live video wrapper — the feed NEVER collapses to 0px height */}
            <div
              className="relative w-full rounded-2xl p-3.5 overflow-hidden my-4"
              style={{ background: "#090e29", border: "1px solid rgba(34,44,84,0.8)", boxShadow: "inset 0 2px 8px rgba(0,0,0,0.4)" }}
            >
              <div
                className="relative w-full rounded-xl overflow-hidden"
                style={{ height: "min(58vh, 420px)", background: "rgba(5,8,24,0.9)", border: "1px solid rgba(34,44,84,0.4)" }}
              >
                {/* Local webcam rendered DIRECTLY (single element, mirrored):
                    zero server round-trip for video pixels, so the picture
                    can never flicker against a delayed cloud MJPEG echo.
                    The transparent canvas overlay on top draws the browser-
                    side MediaPipe skeleton landmarks. Both frame-source
                    modes drive the SAME video element so the tracker +
                    overlay always follow the visible feed. */}
                <video
                  ref={browserCam.videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="live-feed-img absolute inset-0"
                  style={{
                    zIndex: 1,
                    transform: "scaleX(-1)",
                    visibility: effectiveActive ? "visible" : "hidden",
                  }}
                />
                <canvas
                  ref={overlayCanvasRef}
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    pointerEvents: "none",
                    zIndex: 2,
                  }}
                />
                {!effectiveActive && <HandIllustration className="opacity-60" />}

                {/* Word HUD overlay — always present over feed or artwork */}
                <WordHud
                  currentSign={effectiveActive ? currentSign : null}
                  mode={mode}
                  status={live.status}
                  spellLetter={mode === "Spell" ? live.spell_letter : null}
                  spelledWord={mode === "Spell" ? live.spelled_word : ""}
                />

                {/* MediaPipe tracker status pill — transparent tracking state */}
                {effectiveActive && (
                  <div
                    className="absolute top-3 left-3 z-30 px-3 py-1.5 rounded-full font-label-sm font-bold pointer-events-none flex items-center gap-1.5"
                    style={{
                      background: "rgba(5,8,24,0.85)",
                      border: `1px solid ${tracker.status === "error" ? "rgba(248,113,113,0.7)" : "rgba(34,211,238,0.5)"}`,
                      color: tracker.status === "error" ? "#f87171" : "#2dd4bf",
                    }}
                  >
                    <span
                      className="inline-block w-2 h-2 rounded-full"
                      style={{
                        background: tracker.status === "ready" ? "#2dd4bf"
                          : tracker.status === "error" ? "#f87171" : "#facc15",
                        boxShadow: tracker.status === "ready" ? "0 0 6px rgba(45,212,191,0.9)" : "none",
                      }}
                    />
                    {tracker.status === "loading" && "Loading MediaPipe..."}
                    {tracker.status === "ready" && `Tracking Ready • Hands: ${tracker.handCount}`}
                    {tracker.status === "error" && (tracker.error || "MediaPipe failed to load")}
                    {tracker.status === "idle" && "Camera idle"}
                  </div>
                )}

                {/* Live Top-1 prediction HUD — raw model output + buffer
                    fill, rendered live so recognition is verifiable
                    end-to-end even before a word commits into glosses. */}
                {effectiveActive && rawTop && (
                  <div
                    className="absolute bottom-3 left-3 z-30 px-3 py-1.5 rounded-full font-label-sm font-bold pointer-events-none flex items-center gap-2"
                    style={{
                      background: "rgba(5,8,24,0.85)",
                      border: "1px solid rgba(250,204,21,0.5)",
                      color: "#facc15",
                    }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 14 }}>visibility</span>
                    Reading: {rawTop.sign} ({Math.round((rawTop.conf || 0) * 100)}%)
                    <span
                      className="px-2 py-0.5 rounded-full font-label-sm font-bold"
                      style={{ background: "rgba(45,212,191,0.2)", border: "1px solid rgba(45,212,191,0.45)", color: "#2dd4bf" }}
                    >
                      {rawTop.fill}
                    </span>
                  </div>
                )}

                {frameSource === "browser" && browserCam.status === "error" && (
                  <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 px-6 text-center" style={{ background: "rgba(5,8,24,0.85)" }}>
                    <span className="material-symbols-outlined" style={{ color: "#facc15", fontSize: 32 }}>videocam_off</span>
                    <p className="font-body-md text-on-surface">Camera access was denied or is unavailable.</p>
                    <p className="font-body-sm text-on-surface-variant">Allow camera permission in your browser, then click Launch Kamera.</p>
                  </div>
                )}

                {/* audio visualizer bars corner */}
                <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1 pointer-events-none">
                  <span className="w-1 h-3 rounded-full" style={{ background: "#2dd4bf" }} />
                  <span className="w-1 h-5 rounded-full" style={{ background: "#facc15" }} />
                  <span className="w-1 h-4 rounded-full" style={{ background: "#22d3ee" }} />
                  <span className="w-1 h-2 rounded-full" style={{ background: "#2dd4bf" }} />
                </div>
              </div>
            </div>

            {/* Launch / camera actions */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => (effectiveActive ? stopCamera() : startCamera())}
                disabled={isToggling}
                className="ik-launch-btn ik-launch-btn--hero"
                style={{
                  fontSize: "1.0625rem",
                  padding: "0.875rem 1.75rem",
                  opacity: isToggling ? 0.6 : 1,
                  cursor: isToggling ? "not-allowed" : "pointer",
                }}
              >
                <span>{isToggling ? "Sebentar..." : effectiveActive ? "Hentikan Kamera ✦" : "Launch Kamera ✦"}</span>
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24">
                  <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" />
                </svg>
              </button>
              <p className="font-body-sm text-on-surface-variant">
                Camera starts only when you launch it — and releases the moment you leave this page.
              </p>
            </div>
          </div>

          {/* Accumulated gloss chips */}
          <div className="glass-card p-5 lg:p-6" style={{ border: "1px solid rgba(45,212,191,0.3)" }}>
            <h3 className="font-display text-on-surface leading-tight flex items-center gap-1.5 pb-3 mb-3" style={{ fontSize: "1.0625rem", borderBottom: "1px solid rgba(34,44,84,0.6)" }}>
              <span className="material-symbols-outlined" style={{ color: "#2dd4bf", fontSize: 20 }}>polyline</span>
              Recognised Glosses <span style={{ color: "#facc15", fontSize: "0.75rem" }}>✨</span>
            </h3>
            {live.glosses && live.glosses.length ? (
              <div className="flex flex-wrap gap-2">
                {live.glosses.map((g, i) => (
                  <span key={`${g}-${i}`} className="gloss-chip">{g}</span>
                ))}
              </div>
            ) : (
              <p className="font-body-sm text-on-surface-variant" style={{ fontStyle: "italic" }}>
                Glosses will appear here as signs are recognised...
              </p>
            )}
            <div className="flex flex-wrap gap-3 mt-4">
              {mode === "Spell" && (
                <button type="button" onClick={handleCommitWord} className="ik-chip-btn" style={{ padding: "0.375rem 0.875rem" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#2dd4bf" }}>done_all</span>
                  Commit Word
                </button>
              )}
              <button type="button" onClick={handleClear} className="ik-chip-btn" style={{ padding: "0.375rem 0.875rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#2dd4bf" }}>mop</span>
                Clear ✦
              </button>
              <button type="button" onClick={handleTranslate} className="ik-chip-btn" style={{ padding: "0.375rem 0.875rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#facc15" }}>auto_awesome</span>
                Translate Now
              </button>
            </div>
          </div>
        </div>

        {/* ============ Right Column: translation + chat ============ */}
        <div className="lg:col-span-5 flex flex-col gap-5 relative">
          {/* ILMU Malay Translation Card */}
          <div className="w-full glass-card p-5 lg:p-6" style={{ border: "1px solid rgba(45,212,191,0.3)" }}>
            <div className="flex items-center justify-between pb-3" style={{ borderBottom: "1px solid rgba(34,44,84,0.6)" }}>
              <h3 className="font-display text-on-surface leading-tight flex items-center gap-1.5" style={{ fontSize: "1.125rem" }}>
                <span className="material-symbols-outlined" style={{ color: "#facc15", fontSize: 20 }}>auto_awesome</span>
                Terjemahan ILMU <span style={{ color: "#facc15", fontSize: "0.75rem" }}>✨</span>
              </h3>
              <button type="button" onClick={handleReplay} className="ik-chip-btn">
                <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#facc15" }}>replay</span>
                Ulang Ayat
              </button>
            </div>
            <div className="py-4 font-body-md text-on-surface leading-relaxed" style={{ minHeight: "3rem" }}>
              {live.malay_sentence ? (
                live.malay_sentence
              ) : (
                <em className="text-on-surface-variant">
                  Ayat akan muncul di sini selepas isyarat dikenali...
                </em>
              )}
            </div>
            {live.translation_source && (
              <div className="flex items-center gap-2">
                <span className="gloss-chip" style={{ color: live.translation_source === "ilmu" ? "#facc15" : "#2dd4bf" }}>
                  {live.translation_source === "ilmu" ? "ILMU GLM 5.3 Flash" : "Offline fallback"}
                </span>
              </div>
            )}
          </div>

          {/* Live Chat Stream */}
          <div className="w-full glass-card p-5 lg:p-6 flex flex-col" style={{ border: "1px solid rgba(34,211,238,0.3)" }}>
            <h3 className="font-display text-on-surface leading-tight flex items-center gap-1.5 pb-3 mb-3" style={{ fontSize: "1.125rem", borderBottom: "1px solid rgba(34,44,84,0.6)" }}>
              <span className="material-symbols-outlined" style={{ color: "#22d3ee", fontSize: 20 }}>forum</span>
              A Little Conversation <span style={{ color: "#facc15", fontSize: "0.75rem" }}>✨</span>
            </h3>
            <div className="flex flex-col gap-3 overflow-y-auto pr-1" style={{ maxHeight: 288 }}>
              {chat.length === 0 && (
                <p className="font-body-sm text-on-surface-variant" style={{ fontStyle: "italic" }}>
                  Recognised sentences and voice replies appear here...
                </p>
              )}
              {chat.map((m, i) => (
                <div key={i} className={m.kind === "incoming" ? "flex flex-col items-start gap-1 max-w-[90%]" : "flex flex-col items-end gap-1 max-w-[90%] self-end"}>
                  <span className={`font-label-sm font-bold flex items-center gap-1 ${m.kind === "incoming" ? "" : ""}`} style={{ color: m.kind === "incoming" ? "#2dd4bf" : "#22d3ee" }}>
                    <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                      {m.kind === "incoming" ? "sign_language" : "mic"}
                    </span>
                    {m.label} ✦
                  </span>
                  <div
                    className="px-4 py-2.5 font-body-md font-semibold shadow-md"
                    style={
                      m.kind === "incoming"
                        ? {
                            background: "linear-gradient(to right, #2dd4bf, #20b2aa)",
                            color: "#032822",
                            borderRadius: "1rem 1rem 1rem 0.25rem",
                          }
                        : {
                            background: "#1b2354",
                            border: "1px solid rgba(34,211,238,0.5)",
                            color: "var(--on-surface)",
                            borderRadius: "1rem 1rem 0.25rem 1rem",
                            boxShadow: "0 0 12px rgba(34,211,238,0.2)",
                          }
                    }
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            {/* Composer HUD */}
            <div className="mt-4 pt-2.5 rounded-2xl p-2.5" style={{ background: "#0f163b", border: "1px solid rgba(34,44,84,0.6)" }}>
              <div className="flex items-center gap-1.5 mb-2 px-1 flex-wrap">
                <button
                  type="button"
                  onClick={toggleMic}
                  className="ik-chip-btn"
                  style={listening ? { color: "#facc15", borderColor: "rgba(250,204,21,0.5)" } : undefined}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#22d3ee" }}>graphic_eq</span>
                  {listening ? "Listening..." : "Voice-to-Text"}
                </button>
                <Link to="/how-it-works" className="ik-chip-btn" style={{ textDecoration: "none" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#2dd4bf" }}>polyline</span>
                  How it works
                </Link>
              </div>
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(input);
                  setInput("");
                }}
              >
                <input
                  className="flex-1 text-on-surface font-body-sm rounded-xl px-4 py-2.5 focus:outline-none"
                  style={{ background: "#050818", border: "1px solid rgba(34,44,84,0.5)", color: "var(--on-surface)" }}
                  placeholder="Type or use the mic to reply..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <button
                  aria-label="Send message"
                  type="submit"
                  className="w-10 h-10 rounded-xl flex items-center justify-center transition-all flex-shrink-0 hover:scale-105 active:scale-95"
                  style={{ background: "#facc15", color: "#422006", boxShadow: "0 0 12px rgba(250,204,21,0.5)", border: "none", cursor: "pointer" }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
