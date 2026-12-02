import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import WordHud from "../components/WordHud";
import HandIllustration from "../components/HandIllustration";
import useLiveState from "../hooks/useLiveState";
import useBrowserCamera from "../hooks/useBrowserCamera";
import useOnDeviceCamera from "../ondevice/useOnDeviceCamera";
import { onDeviceSupported } from "../ondevice/support";
import { SEQ } from "../ondevice/recognizer";
import DebugOverlay from "../components/DebugOverlay";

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

export default function Demo() {
  const [camActive, setCamActive] = useState(false);   // <video> mounted?
  const [isToggling, setIsToggling] = useState(false); // start/stop in flight
  const [mode, setMode] = useState("BIM");
  const [flash, setFlash] = useState("");
  const [chat, setChat] = useState([]);           // {kind, label, text}
  const [input, setInput] = useState("");
  const lastSpokenId = useRef(0);
  const lastSentence = useRef("");
  const stopRequested = useRef(false);            // user asked for OFF: no retries
  const toggleCooldown = useRef(null);            // 400ms post-transition timer
  const toggleInFlight = useRef(false);           // true only while a call runs
  // on-device (default) vs server (fallback) recognition mode
  const [onDevice, setOnDevice] = useState(null); // null=probing, true/false
  const [onDeviceBackend, setOnDeviceBackend] = useState(null);
  const onDeviceRef = useRef(null);
  const onDeviceGlossesRef = useRef([]);          // glosses accumulated on-device
  const onDeviceSpellRef = useRef({ letter: null, conf: 0, word: "" });

  const live = useLiveState(true);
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
  // ---- on-device recognition events ---------------------------------------
  // The same HUD state the server path publishes via /api/state, mirrored
  // locally: top-1 prediction, committed glosses, spell letter/word, and
  // finished sentences -> existing translation endpoint + TTS.
  const [onDeviceCamStatus, setOnDeviceCamStatus] = useState("idle");
  const [onDeviceCamPerf, setOnDeviceCamPerf] = useState(null);
  const onDeviceCamSharedRef = useRef(null);     // <video> element (shared ref)
  const handleOnDeviceEvent = useCallback((ev) => {
    if (!ev) return;
    if (ev.type === "landmarks") {
      prevLmRef.current = dispLmRef.current || ev.landmarks;
      landmarksRef.current = ev.landmarks;
      return;
    }
    if (ev.type === "top1") {
      onDeviceSpellRef.current.letter = null;
      setHudSign({ gloss: ev.label, confidence: ev.conf });
      // hold progress (WordHud rAF reads this ref; no React state churn):
      // the recognizer reports the hold window in SECONDS (its own clock);
      // only the fill FRACTION matters, so clock origins never mix
      const holdApi = holdUiRef.current;
      if (holdApi && ev.mode !== "SPELL") {
        const since = ev.holdLabel === ev.label && ev.holdSince ? ev.holdSince : 0;
        // holdTarget is the hold the current streak races (the confidence
        // fast path shortens it); predictions below the agreement floor
        // send since=0 -> the bar stays empty (no flicker at this short hold)
        holdApi.setHold(ev.label && since
          ? { label: ev.label, since,
              fraction: Math.max(0, Math.min((ev.now - since) / (ev.holdTarget || SEQ.GLOSS_HOLD_SECONDS), 1)) }
          : null);
      }
      return;
    }
    if (ev.type === "committed_word") {
      onDeviceGlossesRef.current = [...onDeviceGlossesRef.current, ev.label];
      return;
    }
    if (ev.type === "spell_appended") {
      onDeviceSpellRef.current = { letter: ev.letter, conf: ev.conf ?? 0, word: ev.word };
      return;
    }
    if (ev.type === "spellCommit" && ev.word) {
      onDeviceGlossesRef.current = [...onDeviceGlossesRef.current, ev.word];
      onDeviceSpellRef.current = { letter: null, conf: 0, word: "" };
      post("/api/inject", { glosses: [ev.word] });
      setChat((c) => [...c, { kind: "incoming", label: "Maya (via BIM Camera)", text: ev.word }]);
      return;
    }
    if (ev.type === "sentence" && ev.words && ev.words.length) {
      // send ONLY the gloss list to the existing translation endpoint
      post("/api/inject", { glosses: ev.words });
      const text = ev.words.join(" ");
      setChat((c) => [...c, { kind: "incoming", label: "Maya (via BIM Camera)", text }]);
    }
  }, []);
  const [hudSign, setHudSign] = useState(null);   // local (on-device) current sign
  const holdUiRef = useRef(null);                 // WordHud hold-progress API

  const browserCam = useBrowserCamera(false, handlePrediction); // server fallback path
  // on-device loop: idle until start(); the heavy MediaPipe/ONNX bundle is
  // dynamically imported inside start(), so the server-mode page stays lean
  const onDeviceCam = useOnDeviceCamera(handleOnDeviceEvent);
  const onDeviceCamRef = useRef(onDeviceCam);
  onDeviceCamRef.current = onDeviceCam;
  // track the on-device loop's live status/perf for the HUD (rerender-safe)
  useEffect(() => {
    setOnDeviceCamStatus(onDeviceCam.status);
    if (onDeviceCam.perf) setOnDeviceCamPerf(onDeviceCam.perf);
    if (onDeviceCam.backend) setOnDeviceBackend(onDeviceCam.backend);
  }, [onDeviceCam.status, onDeviceCam.perf, onDeviceCam.backend]);

  const flashStatus = useCallback((text) => {
    setFlash(text);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(""), 1800);
  }, []);

  // stop any TTS audio when leaving the page
  useEffect(() => () => stopAudio(), []);

  // ---- camera lifecycle -------------------------------------------------
  // ON-DEVICE MODE (default when the browser supports it): landmarks +
  // SignNet/Spell inference run entirely in the visitor's browser (MediaPipe
  // tasks-vision + ONNX, self-hosted assets); only finished gloss lists go
  // to the server (translation). SERVER MODE (fallback): the browser streams
  // JPEG frames to /ws/stream, where the Python MediaPipe Holistic pipeline
  // runs - same left/right conventions, same models.
  // The VISIBLE feed is the local <video> itself in BOTH modes (zero-lag
  // preview); isToggling + a 400ms cooldown make overlapping requests
  // impossible.
  const probeOnDevice = useCallback(async () => {
    if (onDeviceRef.current !== null) return onDeviceRef.current;
    const supported = onDeviceSupported();
    onDeviceRef.current = supported;
    setOnDevice(supported);
    return supported;
  }, []);

  // ---- runtime performance fallback probe ---------------------------------
  // Judge the on-device loop on COMPLETED-RESULT throughput (frames the
  // worker has finished and RETURNED, not camera frames and not frames
  // posted to a busy worker) plus p50 end-to-end latency. The decision
  // logic is probeDecision() in ondevice/profiling.js (unit-tested with
  // simulated slow results). The probe RETRIES while undecidable: the old
  // one-shot t=6s timer silently passed on slow machines because fewer
  // than 8 stats samples had arrived - exactly the machines that needed
  // the fallback. It also gives the worker's runtime engine switch (GPU ->
  // CPU delegate) a chance to rescue the session BEFORE giving up on
  // on-device mode, and re-arms after a switch so the alternate engine is
  // judged on its own numbers.
  const perfProbeRef = useRef(null);
  const probeSustainRef = useRef(null);          // retry interval handle
  const clearProbeTimers = useCallback(() => {
    clearTimeout(perfProbeRef.current);
    perfProbeRef.current = null;
    clearInterval(probeSustainRef.current);
    probeSustainRef.current = null;
  }, []);
  const startServerFallback = useCallback(() => {
    try { onDeviceCamRef.current.stop(); } catch { /* already stopped */ }
    onDeviceRef.current = false;
    setOnDevice(false);
    setCamActive(false);
    clearProbeTimers();
    post("/api/start?source=browser").then((r) => {
      if (r && r.ok) {
        browserCam.start();
        setCamActive(true);
        flashStatus("Mod pelayan (peranti perlahan)");
      }
    });
  }, [browserCam, flashStatus, clearProbeTimers]);
  const schedulePerfProbe = useCallback(() => {
    clearProbeTimers();
    let switchAttempted = false;                 // requested one engine switch
    let switchDeadline = 0;                      // grace window after a switch
    const judge = () => {
      if (stopRequested.current) { clearProbeTimers(); return; }
      const cam = onDeviceCamRef.current;
      const healthy = cam.measureInitialFps();
      if (healthy === true) {
        clearProbeTimers();                      // healthy: stop probing
        return;
      }
      if (healthy === false && !stopRequested.current) {
        // BEFORE giving up on on-device mode: force the worker's engine
        // switch (GPU -> CPU delegate) once and judge the NEW engine with
        // a ~6s grace window - the slow engine was the measured problem,
        // the alternate may well sustain 15+ fps.
        const now = performance.now();
        if (!switchAttempted) {
          switchAttempted = true;
          if (cam.requestEngineSwitch && cam.requestEngineSwitch()) {
            switchDeadline = now + 6000;         // judge the alternate engine
            return;                              // keep the interval running
          }
        }
        if (now < switchDeadline) return;        // still inside the grace window
        startServerFallback();
      }
      // healthy === null: still measuring - the interval retries
    };
    perfProbeRef.current = setTimeout(() => {
      perfProbeRef.current = null;
      judge();
      probeSustainRef.current = setInterval(judge, 2500);
    }, 5000);                                    // first attempt after warm-up
  }, [clearProbeTimers, startServerFallback]);

  const startCamera = useCallback(async () => {
    if (toggleInFlight.current) return;           // overlap guard (precise)
    toggleInFlight.current = true;
    setIsToggling(true);
    stopRequested.current = false;
    const cam = onDeviceCamRef.current;           // stable on-device loop
    try {
      const useOnDevice = await probeOnDevice();
      if (useOnDevice) {
        // on-device: no server camera session, everything local. NOTE:
        // restarts re-use the SAME worker pipeline (the landmarker is
        // created once per session; mode changes never re-create it).
        await cam.start();
        setCamActive(true);
        schedulePerfProbe();                      // runtime fallback probe
        flashStatus("Kamera dimulakan 🎥 (on-device)");
      } else {
        const r = await post("/api/start?source=browser");
        if (r && r.ok) {
          browserCam.start();
          setCamActive(true);
          flashStatus("Kamera dimulakan 🎥");
        } else {
          flashStatus("Kamera tidak tersedia");
        }
      }
    } catch (e) {
      // on-device failed mid-flight (model download, GPU init, ...):
      // fall back to the server pipeline for this session
      try {
        cam.stop();
      } catch { /* already stopped */ }
      onDeviceRef.current = false;
      setOnDevice(false);
      const r = await post("/api/start?source=browser");
      if (r && r.ok) {
        browserCam.start();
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
  }, [browserCam, flashStatus, probeOnDevice, schedulePerfProbe]);

  const stopCamera = useCallback(async () => {
    if (toggleInFlight.current && !stopRequested.current) return;
    toggleInFlight.current = true;
    setIsToggling(true);
    stopRequested.current = true;           // we WANT off: no auto-retries
      try {
        setCamActive(false);                  // unmount local <video> FIRST
        if (onDeviceRef.current) {
          clearProbeTimers();
          onDeviceCamRef.current.stop();      // releases camera + models
        } else {
          browserCam.stop();
          await post("/api/camera/stop");
        }
      } finally {
      toggleInFlight.current = false;
      clearTimeout(toggleCooldown.current);
      toggleCooldown.current = setTimeout(() => setIsToggling(false), 400);
    }
  }, [browserCam]);

  const effectiveActive = camActive && (onDeviceRef.current
    ? onDeviceCamRef.current.status === "live"
    : browserCam.status === "live");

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
      clearProbeTimers();
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    // both engines switch: the server mode state AND the local recognizer
    onDeviceGlossesRef.current = [];
    onDeviceSpellRef.current = { letter: null, conf: 0, word: "" };
    if (onDeviceRef.current) onDeviceCamRef.current.setMode(m);
    const r = await post("/api/mode", { mode: m });
    if (!r || !r.ok) setMode(prev);       // revert on failure
    else flashStatus(
      m === "BIM" ? "Mod BIM aktif ✦" :
      m === "ASL" ? "Mod ASL aktif ✦" : "Mod Spell aktif ✦");
  };

  const handleCommitWord = async () => {
    if (onDeviceRef.current) {
      // the worker commits asynchronously and posts the word back via the
      // spellCommit event; use the live buffer for the immediate flash
      const word = onDeviceSpellRef.current.word;
      onDeviceCamRef.current.spellCommit();
      if (word) {
        flashStatus(`Kata "${word}" dimasukkan ✦`);
        return;
      }
      flashStatus("Tiada perkataan untuk dimasukkan");
      return;
    }
    const r = await post("/api/spell/commit");
    if (r && r.ok) flashStatus(`Kata "${r.word}" dimasukkan ✦`);
    else flashStatus("Tiada perkataan untuk dimasukkan");
  };

  const handleTranslate = async () => {
    flashStatus("Menterjemah dengan ILMU...");
    if (onDeviceRef.current && onDeviceGlossesRef.current.length) {
      // on-device: push the locally accumulated gloss list for translation
      await post("/api/inject", { glosses: onDeviceGlossesRef.current });
      return;
    }
    await post("/api/translate");
  };

  const handleClear = async () => {
    await post("/api/clear");
    lastSentence.current = "";
    setChat([]);
    landmarksRef.current = null;
    onDeviceGlossesRef.current = [];
    onDeviceSpellRef.current = { letter: null, conf: 0, word: "" };
    setHudSign(null);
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
  // current sign: on-device mode keeps it locally (the server never sees
  // frames); server mode reads /api/state as before
  const currentSign = onDeviceRef.current ? hudSign : live.current_sign;
  const spellLetterLive = mode === "Spell"
    ? (onDeviceRef.current
        ? (onDeviceSpellRef.current.letter
            ? { letter: onDeviceSpellRef.current.letter,
                confidence: onDeviceSpellRef.current.conf }
            : null)
        : live.spell_letter)
    : null;
  const spelledWordLive = mode === "Spell"
    ? (onDeviceRef.current ? onDeviceSpellRef.current.word : live.spelled_word)
    : "";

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
    const video = (onDeviceCamRef.current ? onDeviceCamRef.current.videoRef.current : null)
      || browserCam.videoRef.current;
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
        return;
      }
      const prev = dispLmRef.current;
      dispLmRef.current = prev ? lerpLm(prev, lm, dtMs) : lm;
      const shown = dispLmRef.current;
      drawGroup(shown.pose, POSE_CONNECTIONS);
      drawHandsWithArmAnchor(shown);
    };
    draw();
    return () => {
      if (rafOverlayRef.current) cancelAnimationFrame(rafOverlayRef.current);
      rafOverlayRef.current = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      dispLmRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveActive, browserCam.videoRef]);

  // ?debug=1: the profiling overlay (reads module-level stats, no React
  // churn in the frame loop itself)
  const showDebug = typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("debug") === "1";

  return (
    <section className="w-full py-6 lg:py-10 relative">
      {showDebug && <DebugOverlay />}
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
        <Link to="/words" className="ik-chip-btn" style={{ textDecoration: "none" }}>
          <span className="material-symbols-outlined" style={{ fontSize: 14, color: "#facc15" }}>menu_book</span>
          See all words
        </Link>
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
                    can never flicker against a delayed cloud echo. All
                    landmark detection runs in the ORIGINAL Python MediaPipe
                    Holistic pipeline on the server (POST /api/predict_frame);
                    the transparent canvas overlay on top just draws the
                    lightweight 2D points that endpoint returns. */}
                <video
                  ref={(el) => {
                    // shared ref: on-device hook or server-stream hook
                    browserCam.videoRef.current = el;
                    if (onDeviceCamRef.current) {
                      onDeviceCamRef.current.videoRef.current = el;
                    }
                    if (onDeviceCamSharedRef.current) onDeviceCamSharedRef.current = el;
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
                  onHoldRef={holdUiRef}
                />

                {(browserCam.status === "error" || onDeviceCamStatus === "error") && (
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

                {/* live latency/FPS readout — bottom-left, clear of the
                    top-left WordHud card and the bottom-right visualizer.
                    In on-device mode it also shows the small "On-device"
                    engine tag (next to FPS, per the mode contract). */}
                {effectiveActive && (
                  <div
                    className="absolute bottom-3 left-3 z-10 font-label-sm font-bold pointer-events-none flex items-center gap-2"
                    style={{
                      color: "rgba(45,212,191,0.75)",
                      background: "rgba(5,8,24,0.45)",
                      borderRadius: 999,
                      padding: "0.2rem 0.55rem",
                      letterSpacing: "0.02em",
                      opacity: 0.85,
                    }}
                  >
                    {onDeviceRef.current && onDeviceCamPerf ? (
                      <>
                        <span
                          className="px-2 py-0.5 rounded-full"
                          style={{
                            background: "rgba(34,211,238,0.18)",
                            border: "1px solid rgba(34,211,238,0.4)",
                            color: "#22d3ee",
                            fontSize: "0.65rem",
                            letterSpacing: "0.04em",
                          }}
                        >
                          On-device{onDeviceBackend ? ` · ${onDeviceBackend}` : ""}
                        </span>
                        ~{onDeviceCamPerf.fps} FPS • {onDeviceCamPerf.latencyMs} ms
                      </>
                    ) : browserCam.perf ? (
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
            {(onDeviceRef.current ? onDeviceGlossesRef.current : live.glosses)?.length ? (
              <div className="flex flex-wrap gap-2">
                {(onDeviceRef.current ? onDeviceGlossesRef.current : live.glosses).map((g, i) => (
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
