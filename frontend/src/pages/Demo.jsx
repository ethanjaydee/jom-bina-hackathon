import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import WordHud from "../components/WordHud";
import HandIllustration from "../components/HandIllustration";
import useLiveState from "../hooks/useLiveState";
import useBrowserCamera from "../hooks/useBrowserCamera";
import { shouldAutoSpeak } from "../lib/autoSpeak";

const STATUS_TEXT = {
  idle: "Kamera sedia — tekan Launch Kamera",
  detecting: "Mengesan isyarat...",
  translating: "Menterjemah dengan ILMU...",
  ready: "Ayat sedia ✦",
};

// ---- per-page-load session id --------------------------------------------
// Generated fresh on every mount of /demo and never persisted: a reload or a
// new window is a NEW visitor to the server, so recognition/sentence/
// translation state can never leak from a previous page load. Sent with
// every request (X-Session-Id) and the /ws/stream handshake.
function makeSessionId() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function post(path, body, sessionId) {
  try {
    const headers = {};
    if (body) headers["Content-Type"] = "application/json";
    if (sessionId) headers["X-Session-Id"] = sessionId;
    const r = await fetch(path, {
      method: "POST",
      headers,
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
//
// Timing guards (the "previous translation's audio" bug): each speak() call
// keys the request by the EXACT text it was given, aborts any older
// in-flight TTS fetch, stops the previous audio element BEFORE starting the
// new one, and ignores its own fetch result if a newer speak() superseded
// it in the meantime - a stale reply can never play over the current
// sentence.
let currentAudio = null;
let currentSpeakToken = 0;
let currentSpeakAbort = null;

function stopAudio() {
  if (currentAudio) {
    try { currentAudio.pause(); currentAudio.currentTime = 0; } catch { /* already stopped */ }
    if (currentAudio.src && currentAudio.src.startsWith("blob:")) {
      URL.revokeObjectURL(currentAudio.src);
    }
    currentAudio = null;
  }
  if (currentSpeakAbort) {
    try { currentSpeakAbort.abort(); } catch { /* already aborted */ }
    currentSpeakAbort = null;
  }
}

async function speak(text) {
  if (!text) return;
  // stop the previous audio AND abort its in-flight fetch first: the new
  // sentence's audio must never queue behind or overlap the old one
  const token = ++currentSpeakToken;
  stopAudio();
  const abort = new AbortController();
  currentSpeakAbort = abort;
  try {
    const r = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: abort.signal,
    });
    if (r.ok) {
      const blob = await r.blob();
      // stale guard: a newer speak() superseded this one - drop this audio
      if (token !== currentSpeakToken) return;
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      currentAudio = audio;
      audio.onended = () => { URL.revokeObjectURL(url); if (currentAudio === audio) currentAudio = null; };
      await audio.play();
      return;
    }
  } catch { /* aborted (superseded) or server unreachable - fall through */ }
  // stale guard for the fallback path too: a superseded request stays silent
  if (token !== currentSpeakToken) return;
  // offline-only last resort
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ms-MY";
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  }
}

export default function Demo() {
  const [camActive, setCamActive] = useState(false);   // <video> mounted?
  const [isToggling, setIsToggling] = useState(false); // start/stop in flight
  const [mode, setMode] = useState("BIM");
  const [flash, setFlash] = useState("");
  const [chat, setChat] = useState([]);           // {kind, label, text}
  const [input, setInput] = useState("");
  // per-page-load session: one id for every fetch + the WS handshake.
  // useRef (not state): stable across renders, unique per mount, and a
  // remount (route change back to /demo) generates a NEW one.
  const sessionIdRef = useRef(makeSessionId());
  const sessionId = sessionIdRef.current;
  // TTS auto-speak gate: the highest translation REQUEST id this page has
  // SEEN LIVE (from a response to a request made in THIS session). A stored
  // sentence from /api/state hydration has a translation_id, but the id is
  // never routed through here until a live response carries it - so
  // hydration, reconnects and route changes never auto-speak.
  const lastSpokenTranslationId = useRef(0);
  const lastSentence = useRef("");
  const toggleCooldown = useRef(null);            // 400ms post-transition timer
  const toggleInFlight = useRef(false);           // true only while a call runs

  const live = useLiveState(true, sessionId);
  const flashTimer = useRef(null);
  const overlayCanvasRef = useRef(null);          // transparent landmark overlay
  const rafOverlayRef = useRef(null);             // overlay rAF handle
  const landmarksRef = useRef(null);              // latest server landmarks snapshot
  const prevLmRef = useRef(null);                 // previous snapshot (lerp source)
  const dispLmRef = useRef(null);                 // displayed (interpolated) landmarks
  const handlePrediction = useCallback((pred) => {
    if (pred && pred.landmarks) {
      // keep the previous snapshot for the 60 FPS lerp: the overlay glides
      // toward each new server frame instead of snapping to it
      prevLmRef.current = dispLmRef.current || pred.landmarks;
      landmarksRef.current = pred.landmarks;
    } else if (pred && pred.transient !== true) {
      prevLmRef.current = null;
      landmarksRef.current = null;
      dispLmRef.current = null;
    }
  }, []);
  const browserCam = useBrowserCamera(false, handlePrediction, sessionId);

  const flashStatus = useCallback((text) => {
    setFlash(text);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(""), 1800);
  }, []);

  // stop any TTS audio when leaving the page; the unmount cleanup below also
  // cancels all timers so a remount starts completely fresh
  useEffect(() => () => stopAudio(), []);

  // ---- camera lifecycle -------------------------------------------------
  const startCamera = useCallback(async () => {
    if (toggleInFlight.current) return;
    toggleInFlight.current = true;
    setIsToggling(true);
    try {
      const result = await post("/api/start?source=browser", undefined, sessionId);
      if (result && result.ok) {
        browserCam.start();
        setCamActive(true);
        flashStatus("Kamera dimulakan 🎥");
      } else {
        flashStatus("Kamera tidak tersedia");
      }
    } finally {
      toggleInFlight.current = false;
      clearTimeout(toggleCooldown.current);
      toggleCooldown.current = setTimeout(() => setIsToggling(false), 400);
    }
  }, [browserCam, flashStatus]);

  const stopCamera = useCallback(async () => {
    if (toggleInFlight.current) return;
    toggleInFlight.current = true;
    setIsToggling(true);
    try {
      setCamActive(false);
      browserCam.stop();
      await post("/api/camera/stop", undefined, sessionId);
    } finally {
      toggleInFlight.current = false;
      clearTimeout(toggleCooldown.current);
      toggleCooldown.current = setTimeout(() => setIsToggling(false), 400);
    }
  }, [browserCam]);

  const effectiveActive = camActive && browserCam.status === "live";

  // auto-start when entering /demo; stop when navigating away (cleanup +
  // pagehide beacon for hard navigation/close).
  useEffect(() => {
    startCamera();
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
      clearTimeout(flashTimer.current);
      stopAudio();               // no TTS bleeds into the next page/route
      lastSentence.current = "";
      landmarksRef.current = null;
      dispLmRef.current = null;
      prevLmRef.current = null;
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- auto-speak new sentences + chat bubble ----------------------------
  // Auto-speak fires ONLY for a translation produced by a request made in
  // THIS page's session: the server assigns the per-session translation_id
  // ATOMICALLY WITH the sentence at publish time, so a payload carrying a
  // NEW id carries that id's OWN sentence. The decision is the pure
  // shouldAutoSpeak() (tested in frontend tests): first translation speaks,
  // the second speaks the SECOND text, a re-polled stored sentence (id
  // already seen, e.g. after hydration or reconnect) stays silent, and an
  // id without a sentence is not consumed so its real sentence still
  // speaks when it lands. Replay stays user-initiated (handleReplay).
  useEffect(() => {
    if (shouldAutoSpeak(live.translation_id, live.malay_sentence,
                        lastSpokenTranslationId.current)) {
      lastSpokenTranslationId.current = live.translation_id;
      lastSentence.current = live.malay_sentence;
      speak(live.malay_sentence);
      setChat((c) => [...c, { kind: "incoming", label: "Maya (via BIM Camera)", text: live.malay_sentence }]);
    }
  }, [live.translation_id, live.malay_sentence]);

  // ---- actions -----------------------------------------------------------
  const handleModeSwitch = async (m) => {
    if (m === mode) return;
    const prev = mode;
    setMode(m);
    const r = await post("/api/mode", { mode: m }, sessionId);
    if (!r || !r.ok) setMode(prev);       // revert on failure
    else flashStatus(
      m === "BIM" ? "Mod BIM aktif ✦" :
      m === "ASL" ? "Mod ASL aktif ✦" : "Mod Spell aktif ✦");
  };

  const handleCommitWord = async () => {
    const r = await post("/api/spell/commit", undefined, sessionId);
    if (r && r.ok) flashStatus(`Kata "${r.word}" dimasukkan ✦`);
    else flashStatus("Tiada perkataan untuk dimasukkan");
  };

  const handleTranslate = async () => {
    flashStatus("Menterjemah dengan ILMU...");
    await post("/api/translate", undefined, sessionId);
  };

  const handleClear = async () => {
    const r = await post("/api/clear", undefined, sessionId);
    if (r && r.ok) {
      // mirror the server's reset exactly: no stale chips, no stale sentence
      lastSentence.current = "";
      setChat([]);
      landmarksRef.current = null;
    }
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
  const spellLetterLive = mode === "Spell" ? live.spell_letter : null;
  const spelledWordLive = mode === "Spell" ? live.spelled_word : "";
  // ?debug=1: the "why is nothing registering" diagnostic overlay (the
  // server's raise_diag: gate state, reason code, zone/window/hold facts)
  const debugInfo = new URLSearchParams(window.location.search).get("debug") === "1";
  const raiseDiag = live.raise_diag;

  // ---- skeleton overlay canvas (60 FPS rAF + lerp smoothing) -------------
  // The overlay runs in its own requestAnimationFrame loop: every display
  // frame, the drawn landmarks are LINEARLY INTERPOLATED (lerp factor 0.65)
  // toward the latest server snapshot, so the skeleton glides at a fluid
  // 60 FPS even though recognition updates at the pipeline's real rate.
  // Landmark points arrive from WS /ws/stream (3-decimal normalized 2D
  // coords, extracted server-side by the original Python MediaPipe Holistic
  // pipeline - no ML runs in the browser) and are drawn mirrored (x -> 1-x)
  // so the nodes sit 1:1 on the user's fingers in the mirrored preview.
  //
  // LOOK: this mirrors demo.py's drawing EXACTLY - the same MediaPipe
  // draw_landmarks() default look: RED filled dots (one per landmark, with
  // a thin WHITE ring) connected by thin WHITE lines. The overlay skeleton
  // is arm-focused (nose->shoulder fan, shoulder line, each arm
  // 11-13-15 / 12-14-16, 21-point hand skeletons, each hand wrist anchored
  // to the SAME-SIDE pose wrist) - a hand is never connected to the
  // opposite-side shoulder/elbow. Low-visibility landmarks arrive as null
  // slots (index-stable), so connections always reference the right joints.
  useEffect(() => {
    if (!effectiveActive) return undefined;
    const canvas = overlayCanvasRef.current;
    const video = browserCam.videoRef.current;
    if (!canvas || !video) return undefined;
    const ctx = canvas.getContext("2d");

    // POSE skeleton for the overlay: a MINIMAL, arm-focused edge list built
    // from MediaPipe landmark indices (0=nose, 11/12 shoulders, 13/14 elbows,
    // 15/16 wrists). The demo.py POSE_LANDMARKS face/leg clusters are NOT
    // drawn (they clutter the card and were the source of misassigned lines).
    // Edges connect BY LANDMARK INDEX; the pose list keeps null slots for
    // low-visibility landmarks (server contract), so indices never shift.
    const POSE_CONNECTIONS = [
      [0, 11], [0, 12],           // neck fan: nose -> each shoulder (no face mesh)
      [11, 12],                   // shoulder line
      [11, 13], [13, 15],         // LEFT arm: shoulder -> elbow -> wrist
      [12, 14], [14, 16],         // RIGHT arm: shoulder -> elbow -> wrist
    ];
    // MediaPipe HAND_CONNECTIONS topology (21 edges)
    const HAND_CONNECTIONS = [
      [0, 1], [1, 2], [2, 3], [3, 4],
      [0, 5], [5, 6], [6, 7], [7, 8],
      [5, 9], [9, 10], [10, 11], [11, 12],
      [9, 13], [13, 14], [14, 15], [15, 16],
      [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
    ];
    // demo.py / draw_landmarks defaults: red dots + white lines. MediaPipe's
    // WHITE is (224,224,224) BGR; a pure #ffffff reads the same at 2px.
    const DOT_COLOR = "#ff0000";
    const RING_COLOR = "#ffffff";
    const LINE_COLOR = "#ffffff";
    // demo.py draws radius-2 dots / thickness-2 lines on 640x480 video.
    // Scale by canvas WIDTH so the look matches at any element size.
    const dotRadius = () => Math.max(2, canvas.width / 320);
    const lineWidth = () => Math.max(1.5, canvas.width / 320);
    // TIME-BASED smoothing: 0.65 of the remaining distance closed per 60 Hz
    // display frame, so the glide speed is identical on 60 / 120 / 144 Hz
    // screens (a fixed per-frame factor would run 2x faster at 120 Hz).
    const LERP_60 = 0.65;
    const FRAME_60_MS = 1000 / 60;
    const pointX = (point) => Array.isArray(point) ? point[0] : point && point.x;
    const pointY = (point) => Array.isArray(point) ? point[1] : point && point.y;
    const isValidPoint = (point) => point &&
      Number.isFinite(pointX(point)) && Number.isFinite(pointY(point));

    // lerp two point lists (previous displayed -> latest server snapshot),
    // scaled by the actual display-frame dt; lists of different length
    // (hand appeared/disappeared) snap to the new. Null slots (low-visibility
    // landmarks) are preserved as null so landmark indices stay stable.
    const lerpPts = (from, to, dtMs) => {
      if (!to || !to.length) return to || [];
      if (!from || from.length !== to.length) return to;
      const t = 1 - Math.pow(1 - LERP_60, dtMs / FRAME_60_MS);   // frame-rate independent
      return to.map((p, i) => {
        if (!isValidPoint(p)) return p;               // null slot stays null
        if (!isValidPoint(from[i])) return p;         // appeared this frame
        return [
          from[i][0] + (p[0] - from[i][0]) * t,
          from[i][1] + (p[1] - from[i][1]) * t,
        ];
      });
    };
    const lerpLm = (from, to, dtMs) => {
      if (!from || !to) return to;
      return {
        pose: lerpPts(from.pose, to.pose, dtMs),
        left_hand: lerpPts(from.left_hand || from.leftHand, to.left_hand || to.leftHand, dtMs),
        right_hand: lerpPts(from.right_hand || from.rightHand, to.right_hand || to.rightHand, dtMs),
      };
    };

    // One generic renderer for both pose and hand: draw the given edge
    // topology as white lines, then red-filled dots (with white rings) on
    // every supplied point - exactly the draw_landmarks() order and look.
    const drawGroup = (pts, connections) => {
      if (!pts || !pts.length) return;
      // x is mirrored (1 - x): the <video> preview is CSS-mirrored, the
      // MODEL always sees the unmirrored frame (left/right never swap)
      const px = (p) => (1 - pointX(p)) * canvas.width;
      const py = (p) => pointY(p) * canvas.height;
      const lw = lineWidth();
      const r = dotRadius();
      ctx.strokeStyle = LINE_COLOR;
      ctx.lineWidth = lw;
      for (const [a, b] of connections) {
        const pa = pts[a];
        const pb = pts[b];
        if (!isValidPoint(pa) || !isValidPoint(pb)) continue;
        ctx.beginPath();
        ctx.moveTo(px(pa), py(pa));
        ctx.lineTo(px(pb), py(pb));
        ctx.stroke();
      }
      // dots AFTER lines (aesthetically better - same as draw_landmarks):
      // white ring at r*1.2 (min r+1), red fill at r.
      // Low-visibility slots are null and are skipped (not drawn).
      for (const p of pts) {
        if (!isValidPoint(p)) continue;
        ctx.beginPath();
        ctx.arc(px(p), py(p), Math.max(r + 1, r * 1.2), 0, Math.PI * 2);
        ctx.strokeStyle = RING_COLOR;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px(p), py(p), r, 0, Math.PI * 2);
        ctx.fillStyle = DOT_COLOR;
        ctx.fill();
      }
    };

    // Arm anchors: connect each hand's WRIST (landmark 0) to the pose wrist
    // of the SAME side (15 = left, 16 = right) when the hand block exists -
    // never to the opposite-side shoulder/elbow. The hand blocks are already
    // anatomically slotted server-side (left_hand/left wrist, right_hand/
    // right wrist), so the same-sided anchor keeps the skeleton coherent.
    const drawHandsWithArmAnchor = (lm) => {
      const pose = lm.pose;
      const lh = lm.left_hand || lm.leftHand;
      const rh = lm.right_hand || lm.rightHand;
      const anchorEdges = (hand, wristIdx) => {
        if (!hand || !hand.length || !pose) return [];
        const wrist = pose[wristIdx];
        return isValidPoint(wrist) ? [[wristIdx, "wrist-anchor"]] : [];
      };
      // draw each hand skeleton + its same-side wrist anchor line
      const drawHand = (hand, wristIdx) => {
        if (!hand || !hand.length) return;
        const anchor = (pose && isValidPoint(pose[wristIdx])) ? pose[wristIdx] : null;
        const px = (p) => (1 - pointX(p)) * canvas.width;
        const py = (p) => pointY(p) * canvas.height;
        if (anchor) {
          ctx.strokeStyle = LINE_COLOR;
          ctx.lineWidth = lineWidth();
          ctx.beginPath();
          ctx.moveTo(px(anchor), py(anchor));
          ctx.lineTo(px(hand[0]), py(hand[0]));
          ctx.stroke();
        }
        drawGroup(hand, HAND_CONNECTIONS);
      };
      drawHand(lh, 15);
      drawHand(rh, 16);
    };

    let lastDrawAt = performance.now();
    const draw = () => {
      rafOverlayRef.current = requestAnimationFrame(draw);
      const now = performance.now();
      const dtMs = now - lastDrawAt;
      lastDrawAt = now;
      browserCam.recordProfileStage("display_frame_interval_ms", dtMs);
      const drawStartedAt = performance.now();
      // sync the pixel buffer to the video's intrinsic size EVERY frame:
      // a stale 300x150 default buffer stretches/misplaces landmarks
      if (video.videoWidth && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // smooth 60 FPS glide: blend the displayed landmarks toward the
      // latest server snapshot (read from the ref, no re-render churn).
      // dtMs-scaled lerp keeps the glide locked to 60 FPS-equivalent speed
      // on any display refresh rate.
      const lm = landmarksRef.current;
      if (!lm) {
        dispLmRef.current = null;
        browserCam.recordProfileStage("overlay_draw_ms", performance.now() - drawStartedAt);
        return;
      }
      const prev = dispLmRef.current;
      dispLmRef.current = prev ? lerpLm(prev, lm, dtMs) : lm;
      const shown = dispLmRef.current;
      drawGroup(shown.pose, POSE_CONNECTIONS);
      drawHandsWithArmAnchor(shown);
      browserCam.recordProfileStage("overlay_draw_ms", performance.now() - drawStartedAt);
    };
    draw();
    return () => {
      if (rafOverlayRef.current) cancelAnimationFrame(rafOverlayRef.current);
      rafOverlayRef.current = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      dispLmRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveActive, browserCam.videoRef, browserCam.recordProfileStage]);

  return (
    <section className="w-full py-6 lg:py-10 relative">
      {/* Mode toggle (BIM | ASL | Spell) */}
      <div className="flex justify-center items-center gap-3 mb-6 flex-wrap">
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
                  ? { background: "#45c6d8", color: "#042f2e", boxShadow: "0 0 16px rgba(69, 198, 216,0.4)" }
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
        <Link to="/words" className="ik-chip-btn" style={{ textDecoration: "none" }}>
          <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#e3b23c" }}>menu_book</span>
          See all words
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter lg:gap-10 items-start">
        {/* ============ Left Column: Live camera + recognition ============ */}
        <div className="lg:col-span-7 flex flex-col gap-5 relative">
          {/* Hanging Star Ornaments */}
          <div className="absolute -top-7 right-8 flex items-start gap-4 z-20 pointer-events-none">
            <div className="flex flex-col items-center swaying-star">
              <div className="w-[1.5px] h-6" style={{ background: "linear-gradient(to bottom, rgba(69, 198, 216,0.2), rgba(227, 178, 60,0.6), #e3b23c)" }} />
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="#e3b23c" style={{ filter: "drop-shadow(0 0 8px rgba(227, 178, 60,0.8))" }}>
                <path d="M12 2l2.4 6.8L21.5 10l-5.3 4.8 1.6 7.2L12 18.2 6.2 22l1.6-7.2L2.5 10l7.1-1.2z" />
              </svg>
            </div>
            <div className="flex flex-col items-center swaying-star-2">
              <div className="w-[1.5px] h-10" style={{ background: "linear-gradient(to bottom, rgba(69, 198, 216,0.2), rgba(69, 198, 216,0.6), #45c6d8)" }} />
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#45c6d8" style={{ filter: "drop-shadow(0 0 8px rgba(69, 198, 216,0.8))" }}>
                <path d="M12 0L14 8L22 10L15 15L17 23L12 18L7 23L9 15L2 10L10 8z" />
              </svg>
            </div>
          </div>

          {/* Main Translator Card */}
          <div className="w-full glass-card p-5 lg:p-7 relative" style={{ border: "1px solid rgba(69, 198, 216,0.3)" }}>
            {/* Card Header HUD */}
            <div className="flex items-center justify-between pb-4" style={{ borderBottom: "1px solid rgba(34,44,84,0.6)" }}>
              <div className="flex items-center gap-3">
                <div>
                  <h3 className="font-display text-on-surface leading-tight flex items-center gap-1.5" style={{ fontSize: "1.125rem" }}>
                    Translator Langsung <span style={{ color: "#e3b23c", fontSize: "0.75rem" }}>✨</span>
                  </h3>
                  <p className="font-label-sm font-semibold" style={{ color: "#2fa8a0" }}>{statusLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => (effectiveActive ? stopCamera() : startCamera())}
                disabled={isToggling}
                className="ik-chip-btn"
                style={{
                  padding: "0.375rem 0.875rem",
                  color: effectiveActive ? "#2fa8a0" : "#fbbf24",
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
                    can never flicker against a delayed cloud echo. All
                    landmark detection runs in the Python MediaPipe
                    Holistic pipeline on the server (/ws/stream);
                    the transparent canvas overlay on top just draws the
                    lightweight 2D points returned for each frame. */}
                <video
                  ref={(el) => {
                    browserCam.videoRef.current = el;
                  }}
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
                    objectFit: "cover",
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
                  spellLetter={spellLetterLive}
                  spelledWord={spelledWordLive}
                />

                {browserCam.status === "error" && (
                  <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 px-6 text-center" style={{ background: "rgba(5,8,24,0.85)" }}>
                    <span className="material-symbols-outlined" style={{ color: "#e3b23c", fontSize: 32 }}>videocam_off</span>
                    <p className="font-body-md text-on-surface">Camera access was denied or is unavailable.</p>
                    <p className="font-body-sm text-on-surface-variant">Allow camera permission in your browser, then click Launch Kamera.</p>
                  </div>
                )}

                {effectiveActive && mode !== "Spell" && (
                  <div
                    className="absolute bottom-3 right-3 z-10 pointer-events-none font-label-sm"
                    aria-live="polite"
                    style={{
                      width: "min(38%, 15rem)",
                      padding: "0.35rem 0.5rem",
                      borderRadius: "0.5rem",
                      border: "1px solid rgba(255,255,255,0.18)",
                      background: "rgba(5,8,24,0.76)",
                      backdropFilter: "blur(6px)",
                      WebkitBackdropFilter: "blur(6px)",
                      color: "rgba(255,255,255,0.94)",
                      textAlign: "right",
                      lineHeight: 1.3,
                      textShadow: "0 1px 3px rgba(0,0,0,0.95)",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {live.gating_state === "registered"
                      ? (raiseDiag?.reason_detail
                          ? `${raiseDiag.reason_detail} — lower hands`
                          : "Registered — lower hands")
                      : live.gating_state === "raised"
                        ? "Signing..."
                        : "Raise hands to sign"}
                  </div>
                )}

                {/* ?debug=1: "why is nothing registering" diagnostic chip.
                    Monospace, top-left, under the WordHud: one reason code +
                    the gate/window/hold facts the server's raise_diag keeps.
                    Not rendered at all without the flag. */}
                {effectiveActive && debugInfo && mode !== "Spell" && raiseDiag && (
                  <div
                    className="absolute top-2 left-2 z-10 pointer-events-none"
                    style={{
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      fontSize: "0.62rem",
                      lineHeight: 1.35,
                      color: "rgba(212,250,255,0.92)",
                      background: "rgba(3,6,20,0.82)",
                      border: "1px solid rgba(69, 198, 216,0.35)",
                      borderRadius: "0.4rem",
                      padding: "0.3rem 0.45rem",
                      maxWidth: "62%",
                      whiteSpace: "pre-line",
                      overflowWrap: "anywhere",
                    }}
                  >
                    <div style={{ color: raiseDiag.reason === "registered" ? "#4ade80" : "#e3b23c" }}>
                      {`gate:${raiseDiag.gate_state} reason:${raiseDiag.reason}`}
                    </div>
                    <div>{`zone L ${raiseDiag.zone?.left?.in_zone ?? "–"} R ${raiseDiag.zone?.right?.in_zone ?? "–"} (L y ${raiseDiag.zone?.left?.y ?? "–"}/b ${raiseDiag.zone?.left?.boundary ?? "–"})`}</div>
                    <div>{`win:${raiseDiag.window?.window_frames ?? 0}f rec:${raiseDiag.window?.recording ? 1 : 0} ep_open:${raiseDiag.window?.episode_open ? 1 : 0}`}</div>
                    {live.requested_glosses ? (
                      <div style={{ color: "rgba(42,211,191,0.9)" }}>{`sent to translator: [${live.requested_glosses.join(" ")}]`}</div>
                    ) : null}
                    {live.translation_reply ? (
                      <div style={{ color: "rgba(52,211,153,0.9)" }}>{`reply: ${live.translation_reply}`}</div>
                    ) : null}
                    <div>{`top1:${raiseDiag.top1 ?? "–"} ${((raiseDiag.top_conf ?? 0)).toFixed(2)}/${raiseDiag.conf_min?.toFixed?.(2) ?? "–"} agree:${raiseDiag.agree_runs ?? 0}`}</div>
                    <div>{`hold:${(raiseDiag.hold_elapsed ?? 0).toFixed?.(2) ?? 0}/${raiseDiag.hold_required ?? "–"}s flips/s:${raiseDiag.gate_flips_per_second ?? 0}`}</div>
                  </div>
                )}

                {/* Live server latency and FPS, clear of the WordHud. */}
                {effectiveActive && (
                  <div
                    className="absolute bottom-3 left-3 z-10 font-label-sm font-bold pointer-events-none flex items-center gap-2"
                    style={{
                      color: "rgba(47, 168, 160,0.75)",
                      background: "rgba(5,8,24,0.45)",
                      borderRadius: 999,
                      padding: "0.2rem 0.55rem",
                      letterSpacing: "0.02em",
                      opacity: 0.85,
                    }}
                  >
                    {browserCam.perf ? (
                      `~${browserCam.perf.fps} FPS • ${browserCam.perf.latencyMs} ms`
                    ) : null}
                  </div>
                )}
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
                Camera frames are processed by the server and the camera stops when you leave this page.
              </p>
            </div>
          </div>

          {/* Accumulated gloss chips */}
          <div className="glass-card p-5 lg:p-6" style={{ border: "1px solid rgba(47, 168, 160,0.3)" }}>
            <h3 className="font-display text-on-surface leading-tight flex items-center gap-1.5 pb-3 mb-3" style={{ fontSize: "1.0625rem", borderBottom: "1px solid rgba(34,44,84,0.6)" }}>
              <span className="material-symbols-outlined" style={{ color: "#2fa8a0", fontSize: 20 }}>polyline</span>
              Recognised Glosses <span style={{ color: "#e3b23c", fontSize: "0.75rem" }}>✨</span>
            </h3>
            {live.glosses?.length ? (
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
            <div className="flex flex-wrap items-center gap-3 mt-4">
              {mode === "Spell" && (
                <button type="button" onClick={handleCommitWord} className="ik-chip-btn" style={{ padding: "0.375rem 0.875rem" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#2fa8a0" }}>done_all</span>
                  Commit Word
                </button>
              )}
              <button type="button" onClick={handleClear} className="ik-chip-btn" style={{ padding: "0.375rem 0.875rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#2fa8a0" }}>mop</span>
                Clear ✦
              </button>
              <button type="button" onClick={handleTranslate} className="ik-chip-btn" style={{ padding: "0.375rem 0.875rem" }}>
                <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#e3b23c" }}>auto_awesome</span>
                Translate Now
              </button>
            </div>
          </div>
        </div>

        {/* ============ Right Column: translation + chat ============ */}
        <div className="lg:col-span-5 flex flex-col gap-5 relative">
          {/* ILMU Malay Translation Card */}
          <div className="w-full glass-card p-5 lg:p-6" style={{ border: "1px solid rgba(47, 168, 160,0.3)" }}>
            <div className="flex items-center justify-between pb-3" style={{ borderBottom: "1px solid rgba(34,44,84,0.6)" }}>
              <h3 className="font-display text-on-surface leading-tight flex items-center gap-1.5" style={{ fontSize: "1.125rem" }}>
                <span className="material-symbols-outlined" style={{ color: "#e3b23c", fontSize: 20 }}>auto_awesome</span>
                Terjemahan ILMU <span style={{ color: "#e3b23c", fontSize: "0.75rem" }}>✨</span>
              </h3>
              <button type="button" onClick={handleReplay} className="ik-chip-btn">
                <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#e3b23c" }}>replay</span>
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
                <span className="gloss-chip" style={{ color: live.translation_source === "ilmu" ? "#e3b23c" : "#2fa8a0" }}>
                  {live.translation_source === "ilmu" ? "ILMU GLM 5.3 Flash" : "Offline fallback"}
                </span>
              </div>
            )}
          </div>

          {/* Live Chat Stream */}
          <div className="w-full glass-card p-5 lg:p-6 flex flex-col" style={{ border: "1px solid rgba(69, 198, 216,0.3)" }}>
            <h3 className="font-display text-on-surface leading-tight flex items-center gap-1.5 pb-3 mb-3" style={{ fontSize: "1.125rem", borderBottom: "1px solid rgba(34,44,84,0.6)" }}>
              <span className="material-symbols-outlined" style={{ color: "#45c6d8", fontSize: 20 }}>forum</span>
              A Little Conversation <span style={{ color: "#e3b23c", fontSize: "0.75rem" }}>✨</span>
            </h3>
            <div className="flex flex-col gap-3 overflow-y-auto pr-1" style={{ maxHeight: 288 }}>
              {chat.length === 0 && (
                <p className="font-body-sm text-on-surface-variant" style={{ fontStyle: "italic" }}>
                  Recognised sentences and voice replies appear here...
                </p>
              )}
              {chat.map((m, i) => (
                <div key={i} className={m.kind === "incoming" ? "flex flex-col items-start gap-1 max-w-[90%]" : "flex flex-col items-end gap-1 max-w-[90%] self-end"}>
                  <span className={`font-label-sm font-bold flex items-center gap-1 ${m.kind === "incoming" ? "" : ""}`} style={{ color: m.kind === "incoming" ? "#2fa8a0" : "#45c6d8" }}>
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
                            background: "linear-gradient(to right, #2fa8a0, #20b2aa)",
                            color: "#032822",
                            borderRadius: "1rem 1rem 1rem 0.25rem",
                          }
                        : {
                            background: "#1a3161",
                            border: "1px solid rgba(69, 198, 216,0.5)",
                            color: "var(--on-surface)",
                            borderRadius: "1rem 1rem 0.25rem 1rem",
                            boxShadow: "0 0 12px rgba(69, 198, 216,0.2)",
                          }
                    }
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            {/* Composer HUD */}
            <div className="mt-4 pt-2.5 rounded-2xl p-2.5" style={{ background: "#112142", border: "1px solid rgba(34,44,84,0.6)" }}>
              <div className="flex items-center gap-1.5 mb-2 px-1 flex-wrap">
                <button
                  type="button"
                  onClick={toggleMic}
                  className="ik-chip-btn"
                  style={listening ? { color: "#e3b23c", borderColor: "rgba(227, 178, 60,0.5)" } : undefined}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#45c6d8" }}>graphic_eq</span>
                  {listening ? "Listening..." : "Voice-to-Text"}
                </button>
                <Link to="/how-it-works" className="ik-chip-btn" style={{ textDecoration: "none" }}>
                  <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#2fa8a0" }}>polyline</span>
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
                  style={{ background: "#060d20", border: "1px solid rgba(34,44,84,0.5)", color: "var(--on-surface)" }}
                  placeholder="Type or use the mic to reply..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <button
                  aria-label="Send message"
                  type="submit"
                  className="w-10 h-10 rounded-xl flex items-center justify-center transition-all flex-shrink-0 hover:scale-105 active:scale-95"
                  style={{ background: "#e3b23c", color: "#422006", boxShadow: "0 0 12px rgba(227, 178, 60,0.5)", border: "none", cursor: "pointer" }}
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
