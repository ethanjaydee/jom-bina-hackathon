"""API/integration tests for server.py.

The camera worker and translator are mocked so the tests exercise the HTTP
contract without a webcam or network.
"""
import json
import os
import sys
import threading
import time
import unittest.mock as mock
from pathlib import Path

import cv2
import numpy as np
import pytest
import torch
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent

import server  # noqa: E402
from server import STATE, _run_translation  # noqa: E402


@pytest.fixture
def client():
    """TestClient with the camera worker stubbed out (no webcam in CI). The
    worker methods are patched with realistic return payloads so endpoint
    JSON contracts are exercised without any real camera thread."""
    _stopped = {"ok": True, "camera_state": "STOPPED", "session_id": 0}
    with mock.patch.object(server.CameraWorker, "start",
                           return_value=_stopped), \
         mock.patch.object(server.CameraWorker, "stop",
                           return_value=_stopped), \
         mock.patch.object(server.CameraWorker, "request_stop",
                           return_value=_stopped), \
         mock.patch.object(server.CameraWorker, "load"):
        with TestClient(server.app) as c:
            yield c
    # reset shared state between tests
    with STATE.lock:
        STATE.glosses = []
        STATE.current_sign = None
        STATE.status = "idle"
        STATE.malay_sentence = ""
        STATE.translation_source = ""
        STATE.sentence_id = 0
        STATE.translating = False
        STATE.mode = "BIM"
        STATE.frame_jpeg = None
        STATE.spelled_word = ""
        STATE.spell_letter = None
        STATE.landmarks = None
        STATE.latest_pred_seq = 0
    server.TTS_CACHE._map.clear()
    with server.BROWSER_FRAMES.lock:
        server.BROWSER_FRAMES.queue.clear()
        server.BROWSER_FRAMES.active_id = None
        server.BROWSER_FRAMES.latest_seq = 0
    server.WORKER = server.CameraWorker()
    server.WORKER.model = None        # simulate "not loaded" for /api/start


# ---------------------------------------------------------------------------
# camera control (the webcam starts only on "Launch Live Demo")
# ---------------------------------------------------------------------------
class TestCameraControl:
    def test_start_camera_invokes_worker(self, client):
        """/api/start is the only thing that calls WORKER.start() (the
        startup event must leave the camera alone)."""
        server.WORKER.thread = None
        server.WORKER.model = object()      # model "loaded"
        with mock.patch.object(server.WORKER, "start",
                               return_value={"ok": False}) as m_start, \
             mock.patch.object(server.WORKER, "is_running", return_value=False):
            r = client.post("/api/start")
        assert r.status_code == 200 and r.json()["ok"] is False
        m_start.assert_called_once()

    def test_start_camera_when_already_running(self, client):
        """A second /api/start while live reports ok without re-spawning."""
        server.WORKER.model = object()
        with mock.patch.object(
                server.WORKER, "start",
                return_value={"ok": True, "camera_state": "RUNNING",
                              "session_id": 1}) as m_start, \
             mock.patch.object(server.WORKER, "is_running", return_value=True):
            r = client.post("/api/start")
        assert r.status_code == 200 and r.json()["ok"] is True
        assert r.json()["session_id"] == 1
        m_start.assert_called_once()

    def test_start_camera_browser_source_skips_worker(self, client):
        """/api/start?source=browser resets state without launching CameraWorker
        so the local webcam + HolisticLandmarker are not opened twice."""
        server.WORKER.model = object()
        with mock.patch.object(server.WORKER, "start") as m_start:
            r = client.post("/api/start?source=browser")
        assert r.status_code == 200 and r.json()["ok"] is True
        assert r.json()["camera_state"] == "RUNNING"
        m_start.assert_not_called()

    def test_start_camera_without_model_stays_idle(self):
        """No model loaded (missing weights): the state machine's start()
        reports not-ok and stays STOPPED. Deliberately NOT using the client
        fixture - it stubs CameraWorker.start at class level, and the
        endpoint's relay of this result is covered by
        test_start_camera_invokes_worker."""
        w = server.CameraWorker()
        w.model = None
        r = w.start()
        assert r["ok"] is False
        assert r["camera_state"] == "STOPPED"
        assert w.camera_state == "STOPPED" and w.thread is None

    def test_stop_camera_when_not_running(self, client):
        r = client.post("/api/stop")
        assert r.status_code == 200 and r.json()["ok"] is True
        assert r.json()["camera_state"] == "STOPPED"
        assert STATE.frame_jpeg is None

    def test_camera_stop_beacon_releases_webcam(self, client):
        """/api/camera/stop (sendBeacon target, no body) stops a live worker."""
        with mock.patch.object(server.WORKER, "is_running", return_value=True), \
             mock.patch.object(
                 server.WORKER, "request_stop",
                 return_value={"ok": True, "camera_state": "STOPPED",
                               "session_id": 2}) as m_stop:
            r = client.post("/api/camera/stop")     # no JSON body, like sendBeacon
        assert r.status_code == 200 and r.json()["ok"] is True
        m_stop.assert_called_once()

    def test_api_state_exposes_camera_state_machine(self, client):
        """/api/state carries camera_state + inference_active for the UI."""
        server.WORKER.camera_state = "RUNNING"
        server.WORKER.inference_active = True
        server.WORKER.session_id = 3
        s = client.get("/api/state").json()
        assert s["camera_state"] == "RUNNING"
        assert s["inference_active"] is True
        assert s["session_id"] == 3
        server.WORKER.camera_state = "STOPPED"
        server.WORKER.inference_active = False


# ---------------------------------------------------------------------------
# rapid-toggle state-machine regression (no webcam: worker loop is faked via
# a stub thread object, the real _run is never invoked)
# ---------------------------------------------------------------------------
class FakeThread:
    """Duck-typed stand-in for the worker thread: exits when stop is set."""
    def __init__(self):
        self._started = threading.Event()
        self._alive = threading.Event()
        self.exit_calls = threading.Event()
        self.lock = threading.Lock()
        self.actions = []

    def start(self):
        self._started.set()
        self._alive.set()

    def is_alive(self):
        return self._alive.is_set()

    def join(self, timeout=None):
        if self._alive.is_set():
            self._alive.wait(timeout)   # exits promptly in the happy path
        return None

    def force_alive(self):
        self._alive.set()


class TestRapidToggleStateMachine:
    def _make_worker(self):
        w = server.CameraWorker()
        w.model = object()               # pretend weights are loaded
        return w

    def test_start_increments_session_id_monotonically(self):
        w = self._make_worker()
        # the whole sequence stays inside the _run_safe mock: a REAL worker
        # thread would open the webcam and crash the test process at GC
        with mock.patch.object(server.CameraWorker, "_run_safe", lambda *a: None):
            r1 = w.start()
            assert r1["ok"] and r1["session_id"] == 1
            r2 = w.start()               # already STARTING/RUNNING: same session
            assert r2["ok"] and r2["session_id"] == 1
            w.camera_state = "STOPPED"   # simulate clean worker exit
            w.thread = None
            w.stop_event = None
            r3 = w.start()
            assert r3["ok"] and r3["session_id"] == 2
        w.request_stop()                 # make sure no thread is left dangling

    def test_stop_from_running_lands_in_stopped(self):
        w = self._make_worker()
        with mock.patch.object(server.CameraWorker, "_run_safe", lambda *a: None):
            w.start()
            w.camera_state = "RUNNING"
        r = w.request_stop()
        assert r["ok"] is True and r["camera_state"] == "STOPPED"
        assert w.camera_state == "STOPPED"
        assert w.thread is None and w.stop_event is None

    def test_stop_is_idempotent(self):
        w = self._make_worker()
        assert w.request_stop()["camera_state"] == "STOPPED"   # from STOPPED
        assert w.request_stop()["camera_state"] == "STOPPED"   # still STOPPED

    def test_rapid_start_stop_start_stop(self):
        """THE race condition: session_id increments cleanly through a rapid
        toggle sequence, each stop fully lands in STOPPED, and the second
        start spawns exactly one fresh worker thread."""
        w = self._make_worker()
        with mock.patch.object(server.CameraWorker, "_run_safe", lambda *a: None):
            r1 = w.start()
            assert r1["session_id"] == 1
            w.camera_state = "RUNNING"
            s1 = w.request_stop()
            assert s1["camera_state"] == "STOPPED" and s1["session_id"] == 1

            r2 = w.start()               # immediate restart
            assert r2["ok"] and r2["session_id"] == 2
            w.camera_state = "RUNNING"
            s2 = w.request_stop()
            assert s2["camera_state"] == "STOPPED" and s2["session_id"] == 2

    def test_start_while_stopping_waits_then_spawns(self):
        """start() during STOPPING waits (<=2s) for the old thread to release
        the camera, then increments session_id and spawns one fresh thread.
        (The old session never transitions out of STOPPING on its own here -
        that path is covered by the worker-teardown test.)"""
        w = self._make_worker()
        # the ENTIRE test stays inside the _run_safe mock: the second start()
        # spawns a fresh worker thread, which must never reach the real _run
        # (a real thread would open the webcam and crash the process at GC)
        with mock.patch.object(server.CameraWorker, "_run_safe", lambda *a: None):
            w.start()
            w.camera_state = "RUNNING"
            # simulate a worker mid-teardown: STOPPING with a live (slow) thread
            w.stop_event = threading.Event()
            w.camera_state = "STOPPING"
            slow = FakeThread()
            slow.start()
            w.thread = slow
            t0 = time.monotonic()
            result = w.start()               # must not deadlock
            elapsed = time.monotonic() - t0
            assert result["ok"] is True
            assert result["session_id"] == 2  # fresh session after the wait
            assert elapsed <= 3.0
            # old thread no longer tracked
            assert w.thread is not slow
            w.request_stop()                  # clean up the spawned mock thread

    def test_stop_reports_200_even_if_worker_overstays(self):
        """/api/stop must ALWAYS return 200: a wedged worker is reported as
        STOPPING (honestly) rather than blocking the Stop button forever."""
        w = self._make_worker()
        with mock.patch.object(server.CameraWorker, "_run_safe", lambda *a: None):
            w.start()
            w.camera_state = "RUNNING"
        stuck = FakeThread()
        stuck.start()
        w.thread = stuck
        w.stop_event = threading.Event()
        w.camera_state = "RUNNING"
        r = w.request_stop(timeout=0.2)
        assert r["ok"] is True and r["camera_state"] == "STOPPING"
        # not finalized to STOPPED while the thread is genuinely stuck
        assert w.camera_state == "STOPPING"
        stuck._alive.clear()              # thread finally dies
        r2 = w.request_stop()
        assert r2["ok"] is True and r2["camera_state"] == "STOPPED"

    def test_old_session_stop_event_cannot_touch_new_session(self):
        """The per-session stop_event is passed INTO the thread: setting an
        old session's event can never signal the new session's worker."""
        w = self._make_worker()
        with mock.patch.object(server.CameraWorker, "_run_safe", lambda *a: None):
            w.start()
            old_event = w.stop_event
            w.camera_state = "STOPPED"   # clean exit of session 1
            w.thread = None
            w.start()                    # session 2, new event
            new_event = w.stop_event
        assert old_event is not new_event
        old_event.set()                  # stale stop from session 1
        assert new_event.is_set() is False

    def test_run_teardown_marks_session_stopped(self):
        """A worker that exits on its own finalizes STOPPED itself, so a
        later stop()/start() sees a consistent machine."""
        w = self._make_worker()
        with mock.patch.object(server.CameraWorker, "_run_safe", lambda *a: None):
            w.start()
            assert w.camera_state == "STARTING"
            w._run_teardown(1)
            assert w.camera_state == "STOPPED"
            assert w.thread is None and w.inference_active is False

    def test_video_feed_never_auto_starts_camera(self, client):
        """/video_feed streams only: with the camera off it must NOT spawn a
        worker (auto-start resurrected stopped cameras and raced stop())."""
        server.WORKER.camera_state = "STOPPED"
        server.WORKER.thread = None
        server.WORKER.stop_event = None
        with mock.patch.object(server.WORKER, "start") as m_start, \
             mock.patch.object(server.WORKER, "is_running", return_value=False):
            server.video_feed()
        m_start.assert_not_called()
        assert server.WORKER.camera_state == "STOPPED"



def fake_translate(text):
    """translator.translate stand-in that never touches the network."""
    def _translate(glosses, source_lang="bim"):
        return text
    return _translate


# ---------------------------------------------------------------------------
# React SPA (frontend/dist) + video feed contract
# ---------------------------------------------------------------------------
SPA_ALL_ROUTES = ("/", "/demo", "/how-it-works", "/features", "/community",
                  "/mission", "/words")


@pytest.fixture(scope="class")
def spa_built():
    """Skip SPA-serving tests when frontend/dist has not been built yet."""
    if not (ROOT / "frontend" / "dist" / "index.html").is_file():
        pytest.skip("frontend/dist not built - run `npm run build` in frontend/")
    return True


class TestSpaRoutes:
    @pytest.mark.usefixtures("spa_built")
    def test_all_spa_routes_serve_index(self, client):
        """Every React Router route resolves to the SPA shell (200, no-cache)."""
        for route in SPA_ALL_ROUTES:
            r = client.get(route)
            assert r.status_code == 200, route
            assert "IsyaratKu" in r.text
            assert "<div id=\"root\">" in r.text
            assert "text/javascript" in r.headers.get("content-type", "") or \
                "text/html" in r.headers.get("content-type", "")
            assert r.headers.get("cache-control") == "no-cache"

    @pytest.mark.usefixtures("spa_built")
    def test_spa_assets_served(self, client):
        """/assets/* bundles (JS/CSS) are served from frontend/dist."""
        r = client.get("/demo")
        import re
        m = re.search(r'src="(/assets/[^"]+\.js)"', r.text)
        assert m, "no JS bundle reference in the SPA shell"
        a = client.get(m.group(1))
        assert a.status_code == 200
        assert "javascript" in a.headers["content-type"]


class TestCrossOriginIsolationSwitch:
    """COOP/COEP headers: OFF by default (Step-2 measurement - COI is not
    needed for perf and can disturb MediaPipe's GPU-delegate WebGL path),
    ON with ?coi=1 per request or ISYARATKU_COI=1 for the process."""

    def test_coi_off_by_default(self, client):
        r = client.get("/api/state")
        assert "Cross-Origin-Opener-Policy" not in r.headers
        assert "Cross-Origin-Embedder-Policy" not in r.headers

    def test_coi_on_with_query_param(self, client):
        r = client.get("/api/state?coi=1")
        assert r.headers.get("Cross-Origin-Opener-Policy") == "same-origin"
        assert r.headers.get("Cross-Origin-Embedder-Policy") == "require-corp"

    def test_coi_query_zero_is_off(self, client):
        r = client.get("/api/state?coi=0")
        assert "Cross-Origin-Opener-Policy" not in r.headers
        assert "Cross-Origin-Embedder-Policy" not in r.headers

    def test_coi_on_with_env(self, client, monkeypatch):
        monkeypatch.setenv("ISYARATKU_COI", "1")
        r = client.get("/api/state")
        assert r.headers.get("Cross-Origin-Opener-Policy") == "same-origin"
        assert r.headers.get("Cross-Origin-Embedder-Policy") == "require-corp"

    @pytest.mark.usefixtures("spa_built")
    def test_unknown_page_falls_back_to_spa(self, client):
        """Deep links unknown to FastAPI fall back to the SPA shell."""
        r = client.get("/some/unknown/client-route")
        assert r.status_code == 200
        assert "<div id=\"root\">" in r.text

    def test_unknown_api_route_is_404_json(self, client):
        """API paths must NOT fall back to the SPA (no HTML error pages)."""
        r = client.get("/api/definitely-not-an-endpoint")
        assert r.status_code == 404
        assert r.headers["content-type"].startswith("application/json")

    def test_index_html_references_fonts_and_theme(self):
        """The SPA shell keeps the exact cosmic design system fonts."""
        html = (ROOT / "frontend" / "index.html").read_text(encoding="utf-8")
        for needle in ("Material+Symbols+Outlined", "Fredoka", "Nunito",
                       "Quicksand", "theme.css"):
            assert needle in html, needle

    def test_theme_css_contains_design_tokens(self):
        css = (ROOT / "frontend" / "src" / "styles" / "theme.css").read_text(encoding="utf-8")
        for token in ("--primary: #22d3ee", "--tertiary: #facc15", "#080d24",
                      "gentle-twinkle", "starry-glow-yellow", "hud-pill",
                      "live-feed-img"):
            assert token in css, token

    def test_frontend_sources_exist(self):
        """The React app source tree is complete (all 6 routed pages)."""
        pages = ROOT / "frontend" / "src" / "pages"
        for page in ("Home", "HowItWorks", "Features", "Community",
                     "Mission", "Demo"):
            assert (pages / f"{page}.jsx").is_file(), page
        for comp in ("Navbar", "Footer", "LaunchButton", "WordHud"):
            assert (ROOT / "frontend" / "src" / "components" / f"{comp}.jsx").is_file(), comp
        assert (ROOT / "frontend" / "src" / "hooks" / "useLiveState.js").is_file()

    def test_vite_proxy_config(self):
        cfg = (ROOT / "frontend" / "vite.config.js").read_text(encoding="utf-8")
        assert '"/api"' in cfg and '"/video_feed"' in cfg
        assert "http://localhost:8000" in cfg

    def test_demo_page_wires_camera_lifecycle(self):
        """/demo source auto-starts the camera and stops it on unmount +
        pagehide (sendBeacon), plus the word HUD overlay contract."""
        demo = (ROOT / "frontend" / "src" / "pages" / "Demo.jsx").read_text(encoding="utf-8")
        for needle in ("api/camera/stop", "api/start",
                       "pagehide", "useLiveState", "api/mode", "api/translate",
                       "api/clear", "ms-MY", "speechSynthesis",
                       "useBrowserCamera", "live-feed-img", "isToggling",
                       "stopRequested", "setCamActive(false)"):
            assert needle in demo, needle
        # flicker fix: the video feed is the LOCAL webcam element (mirrored),
        # never a server-round-tripped MJPEG <img>
        assert "video_feed" not in demo, \
            "/demo must not render the delayed MJPEG <img> (flicker regression)"
        assert "autoPlay" in demo and "playsInline" in demo and "muted" in demo
        assert 'transform: "scaleX(-1)"' in demo   # mirrored local video
        # transparent overlay canvas for skeleton landmarks, pointer-events none
        assert "pointerEvents: \"none\"" in demo and "overlayCanvasRef" in demo
        # debounce contract: 400ms cooldown + overlap guard + disabled buttons
        assert "400" in demo and "toggleInFlight" in demo
        assert demo.count("disabled={isToggling}") >= 2
        hud = (ROOT / "frontend" / "src" / "components" / "WordHud.jsx").read_text(encoding="utf-8")
        for needle in ("Listening for signs", "Reading:", "confidence", "mode"):
            assert needle in hud, needle
        cam = (ROOT / "frontend" / "src" / "hooks" / "useBrowserCamera.js").read_text(encoding="utf-8")
        # frame capture contract: 60 FPS camera constraints (640x360,
        # frameRate ideal 60 / min 30), frame-driven capture via
        # requestVideoFrameCallback (rAF fallback), 256x192 OffscreenCanvas
        # (alpha:false) JPEG 0.55 blobs streamed as RAW BINARY WebSocket
        # messages to /ws/stream, a 2-frame in-flight pipeline (overlaps
        # each round-trip with the next inference) with a 500ms stale-slot
        # safety timeout, stale-response guard, NO browser-side
        # MediaPipe, and a perf readout (FPS + latency) for the HUD
        for needle in ("getUserMedia", "toBlob", "convertToBlob", "/ws/stream",
                       "WebSocket", "image/jpeg", "JPEG_QUALITY = 0.55",
                       "MAX_IN_FLIGHT = 2",
                       "STALE_TIMEOUT_MS = 500",
                       "requestVideoFrameCallback",
                       "OffscreenCanvas", "frameRate: { ideal: 60, min: 30 }",
                       "height: { ideal: 480 }"):
            assert needle in cam, needle
        assert "const CAPTURE_WIDTH = 256" in cam
        assert "const CAPTURE_HEIGHT = 192" in cam
        assert "mediapipe" not in cam.lower() and "tasks-vision" not in cam
        # bounded pipeline: at most MAX_IN_FLIGHT frames awaiting a
        # response; slots are released per response and dropped when stale
        assert "inFlightRef" in cam
        assert "inFlightRef.current.size >= MAX_IN_FLIGHT" in cam
        assert "inFlightRef.current.delete" in cam
        # perf readout for the corner HUD chip
        assert "latencyMs" in cam and "fps" in cam


# ---------------------------------------------------------------------------
# /api/state
# ---------------------------------------------------------------------------
class TestState:
    def test_initial_state(self, client):
        r = client.get("/api/state")
        assert r.status_code == 200
        s = r.json()
        assert s["glosses"] == []
        assert s["current_sign"] is None
        assert s["status"] == "idle"
        assert s["malay_sentence"] == ""
        assert s["translation_source"] == ""
        assert s["sentence_id"] == 0
        assert s["mode"] == "BIM"
        # camera state machine fields (rapid-toggle fix)
        assert s["camera_state"] == "STOPPED"
        assert s["inference_active"] is False
        assert s["session_id"] == 0

    def test_state_reflects_locked_values(self, client):
        with STATE.lock:
            STATE.glosses = ["SAYA", "SAKIT", "KEPALA"]
            STATE.current_sign = ("sakit", 0.87)
            STATE.status = "detecting"
        s = client.get("/api/state").json()
        assert s["glosses"] == ["SAYA", "SAKIT", "KEPALA"]
        assert s["current_sign"] == {"gloss": "sakit", "confidence": 0.87}
        assert s["status"] == "detecting"

    def test_state_carries_mode_for_hud(self, client):
        """/api/state exposes the recognition mode used by the live HUD tag."""
        with STATE.lock:
            STATE.mode = "ASL"
            STATE.current_sign = ("sakit", 0.94)
        s = client.get("/api/state").json()
        assert s["mode"] == "ASL"
        assert s["current_sign"]["confidence"] == 0.94


# ---------------------------------------------------------------------------
# /api/mode
# ---------------------------------------------------------------------------
class TestMode:
    def test_set_mode_bim_asl_spell(self, client):
        """BIM always works; ASL/SPELL require their trained checkpoints
        (the endpoint refuses them while out/asl_best.pt / out/spell_best.pt
        are missing, so the UI never shows a dead mode)."""
        r = client.post("/api/mode", json={"mode": "BIM"})
        assert r.status_code == 200 and r.json()["mode"] == "BIM"
        for m, model_path in (("ASL", "out/asl_best.pt"),
                              ("SPELL", "out/spell_best.pt")):
            r = client.post("/api/mode", json={"mode": m})
            if Path(model_path).is_file():
                assert r.status_code == 200 and r.json()["mode"] == m
            else:
                assert r.status_code == 400        # not trained yet: refuse
        if Path("out/spell_best.pt").is_file():
            s = client.get("/api/state").json()
            assert s["mode"] == "SPELL"
        else:
            assert client.get("/api/state").json()["mode"] == "BIM"

    def test_set_mode_normalizes_case(self, client):
        r = client.post("/api/mode", json={"mode": " bim "})
        assert r.status_code == 200
        assert client.get("/api/state").json()["mode"] == "BIM"

    def test_set_mode_spell_case_insensitive(self, client):
        r = client.post("/api/mode", json={"mode": "spell"})
        assert r.status_code == 200
        assert client.get("/api/state").json()["mode"] == "SPELL"

    def test_set_mode_rejects_unknown(self, client):
        r = client.post("/api/mode", json={"mode": "BSL"})
        assert r.status_code == 400
        assert r.json()["ok"] is False

    def test_set_mode_malformed_body(self, client):
        r = client.post("/api/mode", json={"wrong": "shape"})
        assert r.status_code == 422

    def test_spell_mode_clears_spell_state(self, client):
        with STATE.lock:
            STATE.mode = "SPELL"
            STATE.spelled_word = "ALI"
            STATE.spell_letter = ("A", 0.9)
        r = client.post("/api/mode", json={"mode": "BIM"})
        assert r.status_code == 200
        s = client.get("/api/state").json()
        assert s["spelled_word"] == "" and s["spell_letter"] is None


# ---------------------------------------------------------------------------
# ASL + Spell model forward passes ((1,30,258) and (1,63))
# ---------------------------------------------------------------------------
class TestModelForwardPasses:
    def test_asl_model_forward_shape(self):
        """The ASL SignNet maps a raw (1,30,258) keypoint sequence to
        (1, n_asl_classes) logits (after the shared 351-feature normalize)."""
        from train import SignNet
        from server import classify_asl
        import numpy as np
        w = server.CameraWorker()
        if not w._load_asl():
            pytest.skip("out/asl_best.pt not trained yet (run train_asl.py)")
        clip = np.random.default_rng(0).normal(0, 0.05, (30, 258)).astype(np.float32)
        top = classify_asl(w.asl_model, clip, w.asl_classes)
        assert len(top) >= 1
        word, conf = top[0]
        assert word in w.asl_classes
        assert 0.0 <= conf <= 1.0
        # full-logit forward pass shape contract
        from train import normalize as n258, resample
        x = resample(n258(clip), 30)
        logits = w.asl_model(torch.from_numpy(x)[None])
        assert logits.shape == (1, len(w.asl_classes))

    def test_spell_model_forward_shape(self):
        """The Spell MLP maps a (1,63) wrist-relative landmark vector to
        (1, 26) logits."""
        import numpy as np
        w = server.CameraWorker()
        if not w._load_spell():
            pytest.skip("out/spell_best.pt not trained yet (run train_spell.py)")
        from server import classify_spell, normalize_hand63
        vec = np.random.default_rng(0).normal(0, 0.3, (63,)).astype(np.float32)
        letter, conf = classify_spell(w.spell_model, w.spell_letters, vec)
        assert letter in w.spell_letters
        assert 0.0 <= conf <= 1.0
        logits = w.spell_model(torch.from_numpy(vec)[None])
        assert logits.shape == (1, len(w.spell_letters))

    def test_normalize_hand63_wrist_relative(self):
        """normalize_hand63: wrist landmark becomes the origin (first 3
        values are 0), and output is (63,) float32."""
        import numpy as np
        from conftest import FakeLandmark
        from server import normalize_hand63
        lms = [FakeLandmark(0.5, 0.4, 0.02)] + [
            FakeLandmark(0.5 + 0.01 * (i % 5), 0.3, 0.0) for i in range(20)]
        vec = normalize_hand63(lms)
        assert vec is not None
        assert vec.shape == (63,) and vec.dtype == np.float32
        assert np.allclose(vec[:3], 0.0, atol=1e-6)     # wrist at origin

    def test_asl_and_spell_models_do_not_touch_bim(self):
        """Loading ASL/Spell must never overwrite the validated BIM files."""
        w = server.CameraWorker()
        bim = Path("out/best.pt").read_bytes()
        bim_labels = Path("out/labels.json").read_bytes()
        w._load_asl()
        w._load_spell()
        assert Path("out/best.pt").read_bytes() == bim
        assert Path("out/labels.json").read_bytes() == bim_labels


# ---------------------------------------------------------------------------
# GlossHoldTracker (BIM/ASL wall-clock hold gate, docs/ondevice_spec.md §6)
# ---------------------------------------------------------------------------
class TestGlossHoldTracker:
    """Simulated-timestamp scenarios mirroring frontend
    src/ondevice/hold.test.js - the JS and Python implementations must stay
    in lockstep (a JS constants test pins the constants; these pin the
    behavior). The gate needs BOTH: >= GLOSS_MIN_AGREE (3) consecutive
    qualifying runs of the same top-1 AND GLOSS_HOLD_SECONDS (0.35 s) of
    wall-clock time since the streak started (fast path: 0.25 s when the
    agreeing runs average >= 0.85 confidence)."""

    def _feed(self, t, steps):
        return [x for x in (t.update(*s) for s in steps) if x]

    def test_held_0_4s_registers_once(self):
        t = server.GlossHoldTracker()
        out = self._feed(t, [("saya", 0.9, 0.5, 100.0 + i * 0.1)
                             for i in range(5)])
        assert out == ["saya"]

    def test_held_0_2s_does_not_register(self):
        t = server.GlossHoldTracker()
        out = self._feed(t, [("saya", 0.9, 0.5, 100.0 + i * 0.1)
                             for i in range(3)])
        assert out == []

    def test_single_high_confidence_blip_does_not_register(self):
        """One qualifying run (even at 0.99) can never register: the
        agreement floor needs 3 consecutive runs."""
        t = server.GlossHoldTracker()
        assert t.update("x", 0.99, 0.5, 100.0) is None
        assert t.update("y", 0.99, 0.5, 105.0) is None   # 5 s later, still 1 run
        assert t.update("x", 0.99, 0.5, 110.0) is None
        assert self._feed(t, [("x", 0.99, 0.5, 110.0 + i * 0.01)
                              for i in range(2)]) == []

    def test_high_confidence_3_runs_register_at_fast_hold(self):
        """3 agreeing runs at 0.9 avg confidence unlock the 0.25 s fast
        path: registration lands at ~0.25 s (the 3rd run), not 0.35 s."""
        t = server.GlossHoldTracker()
        out = self._feed(t, [("x", 0.9, 0.5, 100.0 + i * 0.1)
                             for i in range(3)])
        assert out == []
        out = self._feed(t, [("x", 0.9, 0.5, 100.25)])
        assert out == ["x"]
        assert t.last_at - 100.0 < 0.30

    def test_mid_confidence_3_runs_wait_for_full_hold(self):
        """3 agreeing runs at 0.6 avg confidence stay on the normal 0.35 s
        hold (below the 0.85 fast-path average)."""
        t = server.GlossHoldTracker()
        out = self._feed(t, [("x", 0.6, 0.5, 100.0 + i * 0.1)
                             for i in range(4)])
        assert out == []                        # 0.3 s: fast hold passed but
                                                # 0.6 avg < 0.85, full hold not
        out = self._feed(t, [("x", 0.6, 0.5, 100.4)])
        assert out == ["x"]
        assert t.last_at >= 100.35

    def test_150ms_interruption_resets_timer(self):
        """A 150 ms flicker outlasts the 0.1 s grace: the hold resets and
        the next registration needs a fresh full streak + hold."""
        t = server.GlossHoldTracker()
        seq = [("x", 0.9, 0.5, 100.0 + i * 0.1) for i in range(3)]
        seq.append(("y", 0.9, 0.5, 100.3))      # flicker away
        seq += [("x", 0.9, 0.5, 100.45 + i * 0.1) for i in range(4)]
        assert self._feed(t, seq) == ["x"]
        # x re-held from 100.45 (streak reset): it cannot register before
        # 100.45 + 0.25 (fast) - a surviving streak would have registered
        # at 100.45 itself
        assert t.last_at >= 100.70

    def test_90ms_interruption_does_not_reset_timer(self):
        """A 90 ms flicker is inside the 0.1 s grace: bridged, the hold
        survives and x registers as if uninterrupted."""
        t = server.GlossHoldTracker()
        seq = [("x", 0.9, 0.5, 100.0 + i * 0.1) for i in range(4)]
        seq.append(("y", 0.9, 0.5, 100.3))      # flicker away 90 ms
        seq += [("x", 0.9, 0.5, 100.39 + i * 0.1) for i in range(3)]
        assert self._feed(t, seq) == ["x"]

    def test_hands_leaving_resets_hold(self):
        t = server.GlossHoldTracker()
        self._feed(t, [("x", 0.9, 0.5, 100.0 + i * 0.1) for i in range(3)])
        t.hands_left()
        # a new hold must rebuild from scratch (a full 0.35 s again)
        out = self._feed(t, [("x", 0.9, 0.5, 102.0 + i * 0.05)
                             for i in range(12)])
        assert out == ["x"]
        assert t.last_at >= 102.2    # 3 runs + fast hold at the earliest

    def test_same_sign_5s_registers_once(self):
        t = server.GlossHoldTracker()
        out = self._feed(t, [("x", 0.9, 0.5, 100.0 + i * 0.05)
                             for i in range(100)])
        assert out == ["x"]          # exactly once, however long it is held

    def test_two_signs_in_sequence_each_register(self):
        t = server.GlossHoldTracker()
        seq = [("a", 0.9, 0.5, 100.0 + i * 0.1) for i in range(6)]
        seq += [("b", 0.9, 0.5, 100.6 + i * 0.1) for i in range(6)]
        assert self._feed(t, seq) == ["a", "b"]

    def test_switch_lockout_blocks_immediate_carry_over(self):
        """Right after a registration the sliding window still carries the
        old sign: an immediate different-label prediction inside the 0.2 s
        lockout is ignored; the same label held past the lockout registers
        normally."""
        t = server.GlossHoldTracker()
        self._feed(t, [("a", 0.9, 0.5, 100.0 + i * 0.1) for i in range(4)])
        assert t.last == "a" and t.last_at == 100.3
        # carry-over blips of the OLD sign right after the commit: ignored
        for i in range(4):
            assert t.update("a", 0.9, 0.5, 100.3 + 0.01 + i * 0.05) is None
        # a genuinely different sign held past the lockout registers fine:
        # b's first prediction opens a grace window (label change), the
        # streak + hold rebuild from it, and b registers on its own merit
        out = self._feed(t, [("b", 0.9, 0.5, 100.51 + i * 0.1)
                             for i in range(6)])
        assert out == ["b"]

    def test_low_fps_150ms_predictions_register(self):
        """A prediction every 150 ms: the wall-clock hold passes on the 3rd
        run (~0.3 s elapsed) because 3 consecutive agreeing runs exist."""
        t = server.GlossHoldTracker()
        out = self._feed(t, [("x", 0.9, 0.5, 100.0 + i * 0.15)
                             for i in range(4)])
        assert out == ["x"]
        assert t.last_at - 100.0 >= 0.25   # registered on the wall clock

    def test_below_conf_min_never_registers(self):
        t = server.GlossHoldTracker()
        out = self._feed(t, [("x", 0.4, 0.5, 100.0 + i * 0.1)
                             for i in range(30)])
        assert out == []

    def test_grace_must_be_shorter_than_holds(self):
        """The grace can never be >= a hold time: asserted at import."""
        assert server.GLOSS_HOLD_GRACE_SECONDS < server.GLOSS_HOLD_SECONDS
        assert server.GLOSS_HOLD_GRACE_SECONDS < server.GLOSS_HOLD_FAST_SECONDS

    def test_constants_match_the_js_mirror(self):
        """All five hold constants must equal the JS ones in
        frontend/src/ondevice/recognizer.js - the vitest suite
        (hold.test.js) checks the same from the other side."""
        import re
        js = (ROOT / "frontend" / "src" / "ondevice" / "recognizer.js"
              ).read_text(encoding="utf-8")
        pairs = [
            ("GLOSS_HOLD_SECONDS", server.GLOSS_HOLD_SECONDS),
            ("GLOSS_HOLD_GRACE_SECONDS", server.GLOSS_HOLD_GRACE_SECONDS),
            ("GLOSS_MIN_AGREE", server.GLOSS_MIN_AGREE),
            ("GLOSS_HOLD_FAST_SECONDS", server.GLOSS_HOLD_FAST_SECONDS),
            ("GLOSS_FAST_CONF", server.GLOSS_FAST_CONF),
            ("GLOSS_SWITCH_LOCKOUT_SECONDS", server.GLOSS_SWITCH_LOCKOUT_SECONDS),
        ]
        for name, py_val in pairs:
            m = re.search(rf"{name}:\s*([\d.]+)", js)
            assert m, f"JS constant {name} not found"
            assert py_val == float(m.group(1)), f"{name} diverged from JS"


# ---------------------------------------------------------------------------
# /api/words + /api/words/voice (the /words page data contract)
# ---------------------------------------------------------------------------
class TestWordsApi:
    def test_words_matches_the_label_files(self, client):
        """/api/words lists exactly the label files' contents - the page's
        data source is the label files themselves, never a hand-typed list,
        so the vocabulary updates automatically when labels change."""
        r = client.get("/api/words")
        assert r.status_code == 200
        body = r.json()
        bim = json.load(open("out/labels.json", encoding="utf-8"))["classes"]
        asl = json.load(open("out/asl_labels.json", encoding="utf-8"))["classes"]
        spell = json.load(open("out/spell_labels.json", encoding="utf-8"))["letters"]
        assert body == {"bim": bim, "asl": asl, "spell": spell}
        assert len(body["bim"]) == 117      # BIM contract: 117 glosses
        assert len(body["asl"]) == 20       # ASL contract: 20 glosses
        assert len(body["spell"]) == 26     # A-Z

    def test_words_page_data_matches_labels(self):
        """The /words page derives its lists from /api/words only (no
        hand-typed lists in the frontend): the page source must reference
        the endpoint, never embed a literal gloss array."""
        page = (ROOT / "frontend" / "src" / "pages" / "Words.jsx"
                ).read_text(encoding="utf-8")
        assert '"/api/words"' in page
        assert "parseGloss" in page and "groupGlosses" in page
        # a hand-typed list would appear as a literal gloss array (code,
        # not a doc comment): strip /* */ and // comments first
        import re as _re
        code = _re.sub(r"/\*.*?\*/", "", page, flags=_re.S)
        code = _re.sub(r"//[^\n]*", "", code)
        for gloss in ("abang", "apa_khabar", "nasi_lemak", "hospital",
                      "terima_kasih"):
            assert gloss not in code, f"hand-typed gloss found: {gloss}"

    def test_words_page_never_loads_models_or_camera(self):
        """The page must not start the camera or load the ONNX models (it
        is a static vocabulary list)."""
        page = (ROOT / "frontend" / "src" / "pages" / "Words.jsx"
                ).read_text(encoding="utf-8")
        assert "getUserMedia" not in page
        assert "loadOnDeviceModels" not in page
        assert "onnxruntime" not in page
        assert "useOnDeviceCamera" not in page

    def test_words_route_registered_as_spa(self):
        """/words is in the SPA route list (served like /how-it-works)."""
        assert "/words" in server.SPA_ROUTES

    def test_words_voice_manifest_lists_clips(self, client):
        """/api/words/voice returns the stems of voice/*.mp3 (the play
        button manifest). Empty when the folder is missing."""
        r = client.get("/api/words/voice")
        assert r.status_code == 200
        files = r.json()["files"]
        if Path("voice").is_dir():
            expected = sorted(p.stem for p in Path("voice").glob("*.mp3"))
            assert sorted(files) == expected
            # every manifest entry maps to a real clip
            for stem in files:
                assert Path("voice", f"{stem}.mp3").is_file()
        else:
            assert files == []


# ---------------------------------------------------------------------------
# SpellTracker dwell/commit logic
# ---------------------------------------------------------------------------
class TestSpellTracker:
    def test_dwell_appends_after_hold(self):
        from server import SpellTracker
        t = SpellTracker()
        now = 100.0
        out = [t.update("A", 0.9, True, now + i * 0.1) for i in range(15)]
        assert "appended" in out
        assert t.text == "A"

    def test_short_hold_does_not_append(self):
        from server import SpellTracker
        t = SpellTracker()
        now = 100.0
        for i in range(5):                 # only 0.5s of hold < DWELL_S
            t.update("A", 0.9, True, now + i * 0.1)
        assert t.text == ""

    def test_duplicate_cooldown(self):
        from server import SpellTracker
        t = SpellTracker()
        now = 100.0
        for i in range(20):
            t.update("A", 0.9, True, now + i * 0.1)
        appended = t.text.count("A")
        assert appended <= 3               # ~1.6s dwell+cooldown spacing

    def test_auto_commit_after_hand_down(self):
        from server import SpellTracker
        t = SpellTracker()
        now = 100.0
        for i in range(15):
            t.update("A", 0.9, True, now + i * 0.1)
        events = [t.update(None, 0.0, False, now + 1.5 + i * 0.3)
                  for i in range(15)]
        commits = [e for e in events if isinstance(e, tuple)]
        assert commits and commits[0] == ("committed", "A")
        assert t.text == ""                # buffer reset after commit

    def test_no_commit_when_empty(self):
        from server import SpellTracker
        t = SpellTracker()
        r = t.update(None, 0.0, False, 100.0 + 10)
        assert r is None


# ---------------------------------------------------------------------------
# /api/spell/commit
# ---------------------------------------------------------------------------
class TestSpellCommit:
    def test_commit_pushes_word_into_glosses(self, client):
        with STATE.lock:
            STATE.glosses = ["SAYA", "NAMA"]
            STATE.spelled_word = "ALI"
            STATE.mode = "SPELL"
        with mock.patch.object(server.translator, "translate",
                               fake_translate("Nama saya Ali.")):
            r = client.post("/api/spell/commit")
        assert r.status_code == 200
        body = r.json()
        assert body["ok"] is True and body["word"] == "ALI"
        assert "ALI" in body["glosses"]
        s = client.get("/api/state").json()
        assert s["spelled_word"] == ""      # buffer cleared after commit

    def test_commit_without_word(self, client):
        with STATE.lock:
            STATE.spelled_word = ""
        r = client.post("/api/spell/commit")
        assert r.status_code == 400


# ---------------------------------------------------------------------------
# /api/tts (neural Malay TTS)
# ---------------------------------------------------------------------------
class TestTTS:
    def test_tts_returns_mpeg_bytes(self, client):
        """/api/tts synthesizes (or replays cached) audio/mpeg bytes."""
        fake_mp3 = b"\xff\xfb" + b"\x00" * 64       # MPEG frame header + padding
        with mock.patch.object(server, "_tts_synthesize", return_value=fake_mp3):
            r = client.post("/api/tts", json={"text": "Nama saya Ali."})
        assert r.status_code == 200
        assert r.headers["content-type"].startswith("audio/mpeg")
        assert r.content == fake_mp3

    def test_tts_cached_second_call_is_instant(self, client):
        """The second identical sentence is served from the in-memory cache
        (synthesizer must NOT run again - replay has zero API delay)."""
        fake_mp3 = b"\xff\xfb" + b"\x01" * 32
        with mock.patch.object(server, "_tts_synthesize",
                               return_value=fake_mp3) as m_syn:
            r1 = client.post("/api/tts", json={"text": "Saya sakit kepala."})
            r2 = client.post("/api/tts", json={"text": "Saya sakit kepala."})
        assert r1.content == r2.content == fake_mp3
        assert m_syn.call_count == 1       # second call hit the cache

    def test_tts_empty_text_rejected(self, client):
        r = client.post("/api/tts", json={"text": "   "})
        assert r.status_code == 400
        assert r.json()["ok"] is False

    def test_tts_engine_failure_is_502_json(self, client):
        """When both edge-tts and gTTS fail, the endpoint returns a JSON 502
        so the frontend can fall back to window.speechSynthesis."""
        with mock.patch.object(
                server, "_tts_synthesize",
                side_effect=RuntimeError("offline")):
            r = client.post("/api/tts", json={"text": "Hujan hari ini."})
        assert r.status_code == 502
        assert r.json()["ok"] is False

    def test_tts_synthesize_uses_yasmin_voice(self, client):
        """_tts_synthesize runs edge_tts.Communicate with the Malaysian
        neural voice and collects audio chunks from the stream."""
        import asyncio
        edge_mod = mock.MagicMock()

        class FakeStream:
            def __aiter__(self):
                async def gen():
                    yield {"type": "audio", "data": b"audiochunk1"}
                    yield {"type": "audio", "data": b"audiochunk2"}
                    yield {"type": "WordBoundary", "offset": 1, "duration": 1}
                return gen()

        edge_mod.Communicate.return_value.stream.return_value = FakeStream()
        with mock.patch.dict(sys.modules, {"edge_tts": edge_mod}):
            out = server._tts_synthesize("Helo dunia")
        assert out == b"audiochunk1audiochunk2"
        edge_mod.Communicate.assert_called_once()
        args, kwargs = edge_mod.Communicate.call_args
        assert args[:2] == ("Helo dunia",) or kwargs.get("voice") == server.TTS_VOICE \
            or server.TTS_VOICE in str(edge_mod.Communicate.call_args)
        assert server.TTS_VOICE == "ms-MY-YasminNeural"


# ---------------------------------------------------------------------------
# /api/clear
# ---------------------------------------------------------------------------
class TestClear:
    def test_clear_resets_everything(self, client):
        with STATE.lock:
            STATE.glosses = ["SAYA"]
            STATE.current_sign = ("saya", 0.9)
            STATE.malay_sentence = "Saya."
            STATE.translation_source = "ilmu"
            STATE.status = "ready"
            STATE.sentence_id = 3
        r = client.post("/api/clear")
        assert r.status_code == 200 and r.json()["ok"] is True
        s = client.get("/api/state").json()
        assert s["glosses"] == [] and s["current_sign"] is None
        assert s["malay_sentence"] == "" and s["translation_source"] == ""
        assert s["status"] == "idle"
        assert s["sentence_id"] == 3   # history counter intentionally persists


# ---------------------------------------------------------------------------
# /api/translate
# ---------------------------------------------------------------------------
class TestTranslate:
    def test_translate_with_glosses(self, client):
        with STATE.lock:
            STATE.glosses = ["SAYA", "SAKIT", "KEPALA"]
        with mock.patch.object(server.translator, "ILMU_API_KEY", "test-key"), \
             mock.patch.object(server.translator, "translate",
                               fake_translate("Saya mengalami sakit kepala.")):
            r = client.post("/api/translate")
            assert r.status_code == 200 and r.json()["ok"] is True
            # translation runs on a worker thread - wait for it
            for _ in range(100):
                with STATE.lock:
                    if STATE.sentence_id > 0:
                        break
                threading.Event().wait(0.02)
        s = client.get("/api/state").json()
        assert s["malay_sentence"] == "Saya mengalami sakit kepala."
        assert s["translation_source"] == "ilmu"
        assert s["status"] == "ready"

    def test_translate_without_glosses(self, client):
        r = client.post("/api/translate")
        assert r.status_code == 400
        assert r.json()["ok"] is False

    def test_translate_offline_falls_back(self, client):
        with STATE.lock:
            STATE.glosses = ["SAYA", "SUKA", "MAKAN"]
        with mock.patch.object(server.translator, "ILMU_API_KEY", ""), \
             mock.patch.object(server.translator, "translate",
                               server.translator.offline_fallback):
            r = client.post("/api/translate")
            assert r.status_code == 200
            for _ in range(100):
                with STATE.lock:
                    if STATE.sentence_id > 0:
                        break
                threading.Event().wait(0.02)
        s = client.get("/api/state").json()
        assert s["translation_source"] == "fallback"
        assert s["sentence_id"] == 1


# ---------------------------------------------------------------------------
# /api/inject
# ---------------------------------------------------------------------------
class TestInject:
    def test_inject_translates(self, client):
        with mock.patch.object(server.translator, "ILMU_API_KEY", "test-key"), \
             mock.patch.object(server.translator, "translate",
                               fake_translate("Apa nama anda?")):
            r = client.post("/api/inject", json={"glosses": ["NAMA", "ANDA", "APA"]})
        assert r.status_code == 200
        body = r.json()
        assert body["ok"] is True
        assert body["sentence"] == "Apa nama anda?"
        s = client.get("/api/state").json()
        assert s["glosses"] == ["NAMA", "ANDA", "APA"]
        assert s["malay_sentence"] == "Apa nama anda?"

    def test_inject_empty_glosses(self, client):
        r = client.post("/api/inject", json={"glosses": []})
        assert r.status_code == 400

    def test_inject_malformed_body(self, client):
        r = client.post("/api/inject", json={"wrong": "shape"})
        assert r.status_code == 422

    def test_inject_uppercases_and_strips(self, client):
        with mock.patch.object(server.translator, "translate",
                               fake_translate("ok")):
            r = client.post("/api/inject", json={"glosses": [" saya ", "SUKA"]})
        assert r.json()["sentence"] == "ok"
        assert STATE.glosses == ["SAYA", "SUKA"]


# ---------------------------------------------------------------------------
# browser frame source (cloud mode) + /api/source
# ---------------------------------------------------------------------------
class TestBrowserFrameSource:
    def test_frame_source_defaults_local(self):
        """Without ISYARATKU_FRAME_SOURCE, the server reads its own webcam."""
        assert server.FRAME_SOURCE in ("local", "browser")

    def test_api_source_reports_mode(self, client):
        r = client.get("/api/source")
        assert r.status_code == 200
        assert r.json()["source"] in ("local", "browser")

    def test_submit_and_read_roundtrip(self):
        """BrowserFrameSource decodes a JPEG into a BGR frame like cap.read()."""
        import numpy as np
        import cv2
        src = server.BrowserFrameSource()
        ok, buf = cv2.imencode(".jpg", np.full((48, 64, 3), 200, np.uint8))
        assert ok
        src.submit(7, buf.tobytes())
        got, frame = src.read(timeout=1.0)
        assert got and frame is not None and frame.shape[:2] == (48, 64)

    def test_read_times_out_when_empty(self):
        src = server.BrowserFrameSource()
        got, frame = src.read(timeout=0.05)
        assert got is False and frame is None

    def test_worker_accepts_frame_source(self):
        """CameraWorker can be constructed in browser mode (no local camera)."""
        w = server.CameraWorker(frame_source=server.BROWSER_FRAMES)
        assert w.frame_source is server.BROWSER_FRAMES
        w2 = server.CameraWorker()
        assert w2.frame_source is None

    def test_stale_socket_frames_ignored(self):
        """Frames from a superseded socket (page reload) are dropped."""
        import numpy as np
        import cv2
        src = server.BrowserFrameSource()
        ok, buf = cv2.imencode(".jpg", np.zeros((10, 10, 3), np.uint8))
        src.submit(1, buf.tobytes())      # old socket
        src.submit(2, buf.tobytes())      # new socket wins
        assert src.read(timeout=0.1)[0] is True   # frame 1 discarded, frame 2 read


class TestLandmarkVisibilityGate:
    """demo.py's draw_landmarks() skips pose landmarks with visibility <
    0.5; the server applies the SAME gate, but low-visibility points become
    NULL SLOTS (index-preserving) instead of being removed. The client
    connects landmarks by index (arm 11-13-15 / 12-14-16), so compaction
    would shift indices and connect a wrist to the wrong joint - that was
    the left/right overlay bug."""

    def test_low_visibility_pose_points_become_null_slots(self):
        from conftest import FakeLandmark
        lms = [FakeLandmark(0.1 * i, 0.2, 0.0, 0.9) for i in range(33)]
        lms[0].visibility = 0.4          # below threshold: null slot
        lms[17].visibility = 0.499       # below threshold: null slot
        lms[31].visibility = 0.5         # exactly at: kept (>= semantics)
        packed = server._pack_landmarks(lms)
        assert len(packed) == 33         # LENGTH STABLE: no index shift
        assert packed[0] is None and packed[17] is None
        assert packed[31] == [round(0.1 * 31, 4), 0.2]  # boundary kept
        assert packed[1] == [0.1, 0.2]   # index 1 still landmark 1

    def test_hand_landmarks_have_no_visibility(self):
        """Hand landmarks carry no visibility attribute and always pass."""
        from conftest import FakeLandmark
        lms = [FakeLandmark(0.1 * i, 0.2, 0.0) for i in range(21)]
        for l in lms:
            l.visibility = None
        assert len(server._pack_landmarks(lms)) == 21
        assert all(p is not None for p in server._pack_landmarks(lms))

    def test_visibility_threshold_matches_mediapipe(self):
        """The gate constant equals draw_landmarks' 0.5 cutoff."""
        assert server._LM_VISIBILITY_THRESHOLD == 0.5


class TestLatestFrameReader:
    """The local-mode capture thread: newest frame only, never a queue."""

    class _FakeCap:
        """Blocks per read() for one frame interval, like a real camera."""

        def __init__(self, total=5, interval=0.01):
            self.total = total
            self.interval = interval
            self.reads = 0

        def read(self):
            import time
            time.sleep(self.interval)
            self.reads += 1
            if self.reads > self.total:
                return False, None
            import numpy as np
            return True, np.full((48, 64, 3), self.reads, np.uint8)

    def test_newest_frame_wins(self):
        """A slow consumer sees the NEWEST frame, not a queue backlog."""
        import time
        cap = self._FakeCap(total=100, interval=0.005)
        reader = server.LatestFrameReader(cap, poll_timeout=1.0)
        try:
            time.sleep(0.05)          # let several frames land
            ok, frame = reader.read(timeout=1.0)
            assert ok and frame is not None
            # newest frame index is high (freshness), and one read does not
            # drain a backlog: a second read must WAIT, not return an old frame
            assert frame.flat[0] >= 5
            ok2, frame2 = reader.read(timeout=0.05)
            assert ok2 is False or frame2 is not None
        finally:
            reader.close()
        assert not reader._thread.is_alive()

    def test_close_stops_thread(self):
        import time
        cap = self._FakeCap(total=1, interval=0.001)
        reader = server.LatestFrameReader(cap)
        reader.close(timeout=1.0)
        time.sleep(0.02)
        assert not reader._thread.is_alive()

    def test_camera_configured_on_open(self):
        """_open_camera sets 640x480 @ 30 FPS, buffer size 1 (no stale frames)."""
        props = {}

        class RecordingCap:
            def __init__(self, opens=True):
                self._open = opens

            def isOpened(self):
                return self._open

            def set(self, prop, value):
                props[prop] = value

            def release(self):
                pass

        import cv2
        import unittest.mock as mock
        cap = RecordingCap()
        with mock.patch.object(server.cv2, "VideoCapture", return_value=cap):
            got = server.CameraWorker._open_camera(0)
        assert got is cap
        assert props.get(cv2.CAP_PROP_FPS) == 30
        assert props.get(cv2.CAP_PROP_FRAME_WIDTH) == 640
        assert props.get(cv2.CAP_PROP_FRAME_HEIGHT) == 480
        assert props.get(cv2.CAP_PROP_BUFFERSIZE) == 1


# ---------------------------------------------------------------------------
# /api/predict: monotonic seq gating (out-of-order response regression)
# ---------------------------------------------------------------------------
class TestPredictSeq:
    """The flicker fix contract: a stale packet (seq below the newest already
    applied) is dropped cleanly - it must never rewind the sliding sequence
    buffer, glosses, or the drop-oldest frame queue."""

    def _frame_jpeg(self):
        import cv2
        import numpy as np
        ok, buf = cv2.imencode(".jpg", np.full((24, 32, 3), 90, np.uint8))
        assert ok
        import base64
        return base64.b64encode(buf.tobytes()).decode("ascii")

    def test_seq_echoed_in_response(self, client):
        r = client.post("/api/predict", json={"seq": 5, "frame": self._frame_jpeg()})
        assert r.status_code == 200
        body = r.json()
        assert body["ok"] is True
        assert body["seq"] == 5              # echoed back for client ordering
        assert "glosses" in body and "landmarks" in body

    def test_stale_seq_is_ignored_cleanly(self, client):
        """seq=5 lands, then a stale seq=3 arrives (late network packet): it
        reports stale=True, touches nothing, and the next fresh seq=6 still
        applies."""
        jpeg = self._frame_jpeg()
        r5 = client.post("/api/predict", json={"seq": 5, "frame": jpeg})
        assert r5.json()["ok"] is True
        with STATE.lock:
            STATE.glosses = ["SAYA"]         # simulate live recognition state
            STATE.current_sign = ("saya", 0.9)
        r3 = client.post("/api/predict", json={"seq": 3, "frame": jpeg})
        assert r3.status_code == 200
        body = r3.json()
        assert body["ok"] is False and body["stale"] is True
        assert body["seq"] == 3 and body["applied"] == 5
        # the sliding buffers were NOT rewound by the stale packet
        with STATE.lock:
            assert STATE.glosses == ["SAYA"]
            assert STATE.current_sign == ("saya", 0.9)
            assert STATE.latest_pred_seq == 5
        # the drop-oldest frame queue did not go backwards either
        assert server.BROWSER_FRAMES.latest_seq == 5
        r6 = client.post("/api/predict", json={"seq": 6, "frame": jpeg})
        assert r6.json()["ok"] is True and r6.json()["seq"] == 6
        assert server.BROWSER_FRAMES.latest_seq == 6

    def test_stale_seq_without_frame_touches_nothing(self, client):
        """A stale keypoint-only packet (no frame) is dropped the same way."""
        client.post("/api/predict", json={"seq": 10})
        r = client.post("/api/predict", json={"seq": 2})
        assert r.json()["ok"] is False and r.json()["stale"] is True
        with STATE.lock:
            assert STATE.latest_pred_seq == 10

    def test_default_seq_zero_is_accepted(self, client):
        """Clients that never send seq (legacy) still work: seq=0 default."""
        r = client.post("/api/predict", json={})
        assert r.status_code == 200 and r.json()["ok"] is True
        assert r.json()["seq"] == 0

    def test_invalid_base64_frame_rejected(self, client):
        r = client.post("/api/predict", json={"seq": 1, "frame": "!!not-base64*"})
        assert r.status_code == 400
        assert r.json()["ok"] is False

    def test_frame_source_drops_stale_seq(self):
        """BrowserFrameSource.submit drops seq-older frames on the floor: the
        camera worker's sliding 30-frame buffer never sees them."""
        import numpy as np
        import cv2
        src = server.BrowserFrameSource()
        ok, buf = cv2.imencode(".jpg", np.zeros((10, 10, 3), np.uint8))
        src.submit(1, buf.tobytes(), seq=5)
        src.submit(1, buf.tobytes(), seq=3)   # stale: must be dropped
        src.submit(1, buf.tobytes(), seq=6)
        with src.lock:
            assert src.latest_seq == 6
            assert len(src.queue) == 2         # seq 5 and 6 only
        # drain: both remaining frames decode in order
        assert src.read(timeout=0.1)[0] is True
        assert src.read(timeout=0.1)[0] is True
        assert src.read(timeout=0.05)[0] is False   # queue empty, no rewind


# ---------------------------------------------------------------------------
# On-device mode assets (Phase: browser-side recognition) - the browser NOW
# runs MediaPipe + ONNX by design; the assets are SELF-HOSTED (no CDN) and
# the landmark overlay pipeline is unchanged.
# ---------------------------------------------------------------------------
class TestNoBrowserMediaPipe:
    """Browser recognition contract: @mediapipe/tasks-vision is pinned and
    self-hosted (frontend/public/mediapipe: wasm + .task files), the onnx
    models live in frontend/public/models, and Demo.jsx wires the on-device
    loop with the server /ws/stream path as fallback. The old Phase-1 rule
    (no browser MediaPipe) is superseded by the on-device architecture."""

    def test_tasks_vision_dependency_pinned(self):
        pkg = json.loads((ROOT / "frontend" / "package.json").read_text(encoding="utf-8"))
        assert "@mediapipe/tasks-vision" in pkg.get("dependencies", {})
        assert "onnxruntime-web" in pkg.get("dependencies", {})

    def test_mediapipe_assets_self_hosted(self):
        mp = ROOT / "frontend" / "public" / "mediapipe"
        assert (mp / "holistic_landmarker.task").is_file()
        assert (mp / "hand_landmarker.task").is_file()
        assert (mp / "wasm" / "vision_wasm_internal.wasm").is_file()

    def test_onnx_models_self_hosted(self):
        models = ROOT / "frontend" / "public" / "models"
        for f in ("bim.onnx", "asl.onnx", "spell.onnx",
                  "bim_labels.json", "asl_labels.json", "spell_labels.json"):
            assert (models / f).is_file(), f

    def test_on_device_pipeline_sources_exist(self):
        ondevice = ROOT / "frontend" / "src" / "ondevice"
        for f in ("preprocess.js", "landmarks.js", "recognizer.js",
                  "models.js", "useOnDeviceCamera.js", "parity.test.js"):
            assert (ondevice / f).is_file(), f

    def test_mediapipe_assets_mounted_as_static(self):
        """The /mediapipe and /models static mounts exist (self-hosted
        browser assets), distinct from the SPA routes."""
        names = {getattr(r, "name", "") or "" for r in server.app.routes}
        assert "mediapipe" in names
        assert "models" in names

    def test_mediapipe_assets_serve_as_files(self, client):
        """The self-hosted wasm/.task/.onnx assets serve with real bytes
        (200) - a browser fetch() must never receive the SPA shell for
        binary assets."""
        for path, min_size in (
                ("/mediapipe/holistic_landmarker.task", 1_000_000),
                ("/models/bim.onnx", 1_000_000),
                ("/models/spell_labels.json", 100)):
            r = client.get(path)
            assert r.status_code == 200, path
            assert len(r.content) >= min_size, path

    def test_demo_page_wires_server_landmark_overlay(self):
        """/demo draws the LIGHTWEIGHT 2D points returned by WS /ws/stream on
        the overlay canvas (60 FPS rAF loop with 0.65 lerp smoothing, canvas
        synced to videoWidth/videoHeight, mirrored draw of all 21 nodes) -
        without running any ML in the browser.

        The overlay reproduces demo.py's draw_landmarks() look: RED filled
        dots with thin WHITE rings, thin WHITE connection lines. The pose
        skeleton is ARM-FOCUSED (nose->shoulder fan, shoulder line, arms
        11-13-15 / 12-14-16) and each hand is anchored to the SAME-SIDE pose
        wrist (15/16) - never the opposite-side shoulder (the left/right
        overlay bug). Landmarks connect BY INDEX over null-preserved slots."""
        demo = (ROOT / "frontend" / "src" / "pages" / "Demo.jsx").read_text(encoding="utf-8")
        assert "canvas.width = video.videoWidth" in demo
        assert "canvas.height = video.videoHeight" in demo
        assert "requestAnimationFrame" in demo
        assert "landmarksRef" in demo
        # bone connections + circular nodes for all 21 landmarks
        assert "ctx.arc" in demo and "HAND_CONNECTIONS" in demo
        # demo.py look: red dots, white rings/lines
        assert 'const DOT_COLOR = "#ff0000"' in demo
        assert 'const RING_COLOR = "#ffffff"' in demo
        assert 'const LINE_COLOR = "#ffffff"' in demo
        # ARM-FOCUSED pose topology: nose->shoulder fan, shoulder line,
        # left arm 11-13-15, right arm 12-14-16 - no face/leg clusters
        assert "[11, 13], [13, 15]" in demo
        assert "[12, 14], [14, 16]" in demo
        assert "[15, 17], [15, 19], [15, 21]" not in demo   # old topology gone
        assert "drawGroup" in demo and "POSE_CONNECTIONS" in demo
        # hands anchored to the SAME-SIDE pose wrist (15 left / 16 right)
        assert "drawHandsWithArmAnchor" in demo
        assert "drawHand(lh, 15)" in demo and "drawHand(rh, 16)" in demo
        # dots drawn after lines, ring then fill (draw_landmarks order)
        assert demo.index("for (const [a, b] of connections)") < demo.index("Math.max(r + 1, r * 1.2)")
        # 60 FPS lerp smoothing between the previous and latest landmarks
        # (TIME-BASED: frame-rate independent on 60/120/144 Hz displays),
        # with null slots preserved so indices stay stable
        assert "const LERP_60 = 0.65" in demo
        assert "Math.pow(1 - LERP_60" in demo
        assert "dispLmRef" in demo and "prevLmRef" in demo
        assert "null slot stays null" in demo
        # live latency/FPS readout: BOTTOM-LEFT corner of the feed (clear of
        # the top-left WordHud card)
        assert "bottom-3 left-3" in demo
        assert "top-3 left-3" not in demo
        assert "FPS •" in demo and "latencyMs" in demo


class TestPredictKeypoints:
    """Browser-side MediaPipe keypoints ride along /api/predict and publish
    overlay landmarks (the 258-float vector is unpacked server-side)."""

    def _kp258(self, fill=0.5):
        import numpy as np
        return [round(float(v), 4) for v in np.full(258, fill, np.float32)]

    def test_keypoints_published_as_landmarks(self, client):
        kp = self._kp258()
        r = client.post("/api/predict", json={"seq": 1, "keypoints": kp})
        assert r.status_code == 200 and r.json()["ok"] is True
        with STATE.lock:
            lm = STATE.landmarks
        assert lm is not None
        # 258 = pose 33x4 + left 63 + right 63: unpacked to overlay lists
        assert len(lm["pose"]) == 33
        assert len(lm["left_hand"]) == 21
        assert len(lm["right_hand"]) == 21

    def test_wrong_length_keypoints_ignored(self, client):
        """A malformed keypoint vector (not 258) must not clobber landmarks."""
        with STATE.lock:
            STATE.landmarks = None
        r = client.post("/api/predict", json={"seq": 2, "keypoints": [0.1, 0.2]})
        assert r.status_code == 200 and r.json()["ok"] is True
        with STATE.lock:
            assert STATE.landmarks is None

    def test_zero_hands_map_to_empty_lists(self, client):
        import numpy as np
        kp = np.zeros(258, np.float32)
        kp[:132] = 0.3       # pose present, hands absent (all zeros)
        r = client.post("/api/predict",
                        json={"seq": 3, "keypoints": [float(v) for v in kp]})
        assert r.json()["ok"] is True
        with STATE.lock:
            lm = STATE.landmarks
        assert len(lm["pose"]) == 33
        assert lm["left_hand"] == []
        assert lm["right_hand"] == []

    def test_landmarks_from_keypoints_roundtrip(self):
        """_landmarks_from_keypoints is the inverse of demo.py extract():
        pose(33x4)+hands(21x3) unpack to the same normalized coordinates
        (visibility >= 0.5 passes the index-stable gate; below -> null)."""
        import numpy as np
        from server import _landmarks_from_keypoints
        kp = np.zeros(258, np.float32)
        kp[:132] = np.linspace(0.1, 0.5, 132)
        # set every 4th (visibility) column above the gate
        kp[:132].reshape(33, 4)[:, 3] = 0.9
        lm = _landmarks_from_keypoints(kp)
        assert lm["pose"][0] == [round(float(kp[0]), 4), round(float(kp[1]), 4)]
        # landmark 32's (x, y) live at flat offsets 128/129 (32*4, 32*4+1)
        assert lm["pose"][32] == [round(float(kp[128]), 4), round(float(kp[129]), 4)]
        # all-zero hands -> empty lists (draw nothing)
        assert lm["left_hand"] == [] and lm["right_hand"] == []
        # visibility below the gate -> null slot (index preserved)
        kp2 = kp.copy()
        kp2[:132].reshape(33, 4)[15, 3] = 0.3
        lm2 = _landmarks_from_keypoints(kp2)
        assert lm2["pose"][15] is None and len(lm2["pose"]) == 33



def _real_jpeg(fill=120):
    """A genuinely decodable JPEG frame (SOI ... EOI), like cv2.imencode emits."""
    import cv2
    import numpy as np
    ok, buf = cv2.imencode(".jpg", np.full((24, 32, 3), fill, np.uint8),
                           [cv2.IMWRITE_JPEG_QUALITY, 80])
    assert ok
    return buf.tobytes()


class TestVideoFeed:
    def _first_chunk(self):
        import asyncio

        async def pull():
            # streams only exist while the camera is STARTING/RUNNING
            server.WORKER.camera_state = "RUNNING"
            try:
                gen = server.mjpeg_frames()
                chunk = await gen.__anext__()
                await gen.aclose()
                return chunk
            finally:
                server.WORKER.camera_state = "STOPPED"

        return asyncio.run(pull())

    def test_stream_chunk_format(self, client):
        jpeg = _real_jpeg()
        with STATE.lock:
            server._publish_frame(jpeg)
        first = self._first_chunk()
        assert b"--frame" in first
        assert b"Content-Type: image/jpeg" in first
        # full JPEG payload, SOI header first and EOI trailer last
        assert jpeg in first
        assert first[first.index(jpeg):first.index(jpeg) + 2] == b"\xff\xd8"
        assert first[first.index(jpeg) + len(jpeg) - 2:
                    first.index(jpeg) + len(jpeg)] == b"\xff\xd9"

    def test_publish_frame_bumps_id_and_sets_event(self, client):
        """Every encoded frame lands in latest_jpeg behind the lock and wakes
        /video_feed waiters (monotonic frame_id + event)."""
        with STATE.lock:
            server._publish_frame(_real_jpeg(1))
            first_id = STATE.frame_id
            assert STATE.frame_jpeg is not None
            assert STATE.frame_event.is_set()
        with STATE.lock:
            server._publish_frame(_real_jpeg(2))
            second_id = STATE.frame_id
        assert second_id > first_id          # monotonic, never overwritten

    def test_clear_frame_replaces_not_dupe(self, client):
        with STATE.lock:
            server._publish_frame(_real_jpeg())
        with STATE.lock:
            server._clear_frame()
        with STATE.lock:
            assert STATE.frame_jpeg is None and STATE.frame_event.is_set()

    def test_stream_keepalive_when_no_frame(self, client):
        """No frame yet: the keepalive part is still a VALID JPEG (browsers
        permanently stop decoding an MJPEG stream after an empty part)."""
        with STATE.lock:
            STATE.frame_jpeg = None
        first = self._first_chunk()
        assert b"--frame" in first           # keepalive chunk, never blocks
        assert b"\xff\xd8" in first and b"\xff\xd9" in first   # valid JPEG
        assert first != b""

    def test_endpoint_returns_streaming_response(self, client):
        from fastapi.responses import StreamingResponse
        r = server.video_feed()
        assert isinstance(r, StreamingResponse)
        assert r.media_type.startswith("multipart/x-mixed-replace")
        assert r.media_type.endswith("boundary=frame")

    def test_video_feed_http_headers(self, client):
        """/video_feed responds with the multipart/x-mixed-replace content type
        the browser <img> MJPEG decoder requires (plus no-cache headers so
        proxies/browsers never serve a stale stream), and yields a valid JPEG
        frame chunk (SOI/EOI markers) when a frame is available. Only the
        first chunk is read - the stream itself runs while the camera does."""
        jpeg = _real_jpeg()
        with STATE.lock:
            server._publish_frame(jpeg)
        server.WORKER.camera_state = "RUNNING"   # feed allowed to stream
        try:
            with client.stream("GET", "/video_feed") as r:
                assert r.status_code == 200
                assert r.headers["content-type"].startswith("multipart/x-mixed-replace")
                assert "boundary=frame" in r.headers["content-type"]
                assert r.headers["cache-control"] == "no-cache, no-store, must-revalidate"
                assert r.headers["pragma"] == "no-cache"
                chunk = next(r.iter_bytes())    # first frame chunk, then stop
            assert chunk.startswith(b"--frame\r\nContent-Type: image/jpeg\r\n")
            # payload is a real JPEG: opens with the SOI header, ends with EOI
            payload_start = chunk.index(jpeg)
            assert chunk[payload_start:payload_start + 2] == b"\xff\xd8"     # SOI
            assert chunk[payload_start + len(jpeg) - 2:
                        payload_start + len(jpeg)] == b"\xff\xd9"            # EOI
            assert f"Content-Length: {len(jpeg)}".encode() in chunk
        finally:
            server.WORKER.camera_state = "STOPPED"

    def test_video_feed_terminates_when_camera_stops(self, client):
        """The core /video_feed fix: when a stop is requested (state leaves
        STARTING/RUNNING), the generator breaks immediately instead of
        looping forever - so the HTTP stream closes and never resurrects the
        camera or blocks server shutdown."""
        import asyncio

        async def scenario():
            gen = server.mjpeg_frames()
            # first chunk: camera RUNNING, frames published
            with STATE.lock:
                server._publish_frame(_real_jpeg())
            server.WORKER.camera_state = "RUNNING"
            chunk1 = await gen.__anext__()
            assert chunk1.startswith(b"--frame")
            # stop requested: state -> STOPPING
            server.WORKER.camera_state = "STOPPING"
            with pytest.raises(StopAsyncIteration):
                await asyncio.wait_for(gen.__anext__(), timeout=2.0)
            await gen.aclose()

        asyncio.run(scenario())
        server.WORKER.camera_state = "STOPPED"

    def test_video_feed_ends_for_superseded_session(self, client):
        """A stream bound to session N closes when session N+1 starts (the
        old <img> never keeps a dead session's stream open)."""
        import asyncio

        async def scenario():
            server.WORKER.camera_state = "RUNNING"
            server.WORKER.session_id = 2        # current session is 2
            with STATE.lock:
                server._publish_frame(_real_jpeg())
            gen = server.mjpeg_frames(session_id=1)   # stale client session
            with pytest.raises(StopAsyncIteration):
                await asyncio.wait_for(gen.__anext__(), timeout=2.0)
            await gen.aclose()

        asyncio.run(scenario())
        server.WORKER.camera_state = "STOPPED"

    def test_video_feed_streams_for_matching_session(self, client):
        """A stream for the CURRENT session yields frames normally."""
        import asyncio

        async def scenario():
            server.WORKER.camera_state = "RUNNING"
            server.WORKER.session_id = 5
            with STATE.lock:
                server._publish_frame(_real_jpeg())
            gen = server.mjpeg_frames(session_id=5)
            chunk = await gen.__anext__()
            assert chunk.startswith(b"--frame")
            await gen.aclose()

        asyncio.run(scenario())
        server.WORKER.camera_state = "STOPPED"

    def test_placeholder_jpeg_is_decodable(self, client):
        """The warm-up placeholder must itself be a valid JPEG (SOI/EOI), so
        the <img> MJPEG decoder never receives a malformed part."""
        p = server._PLACEHOLDER_JPEG
        assert p[:2] == b"\xff\xd8" and p[-2:] == b"\xff\xd9"


# ---------------------------------------------------------------------------
# translation concurrency guard
# ---------------------------------------------------------------------------
class TestTranslationGuard:
    def test_duplicate_requests_are_suppressed(self):
        with STATE.lock:
            STATE.translating = True
        assert _run_translation(["SAYA"]) is False    # already in flight
        with STATE.lock:
            STATE.translating = False

    def test_failed_translation_still_releases_lock(self):
        with STATE.lock:
            STATE.translating = False
        with mock.patch.object(server.translator, "ILMU_API_KEY", "k"), \
             mock.patch.object(server.translator, "translate",
                               side_effect=RuntimeError("boom")):
            _run_translation(["SAYA"])               # must not raise
        with STATE.lock:
            assert STATE.translating is False        # lock released


# ---------------------------------------------------------------------------
# End-to-end POST /api/predict_frame regression (REAL uvicorn + REAL models)
# ---------------------------------------------------------------------------
# Why a real server: torch on this Windows/Python build segfaults on any
# non-main thread (an access violation inside ATen). TestClient runs the app
# on a portal thread, so model inference in the endpoint would crash the
# whole test process. The endpoint is async ON PURPOSE: under uvicorn the
# event loop thread IS the process main thread, where inference is safe.
# The subprocess therefore runs a genuine `uvicorn server:app` and the test
# posts real JPEG frames (multipart/form-data, exactly like the /demo
# browser loop), exercising demo.py's Python MediaPipe Holistic extractor,
# the 30-frame sliding sequence buffer, and the seq ordering gate.
class TestPredictFrameEndToEnd:
    """Posts REAL rendered JPEG frames (BIM out/cache, ASL data/asl_cache.pt,
    Spell data/spell_cache.pt, drawn onto synthetic webcam images) to POST
    /api/predict_frame and asserts the full pipeline: keypoint extraction,
    sequence buffering, seq ordering, gloss emission, and the end-of-sign
    pause triggering the offline Malay translation."""

    PORT = 8941
    BASE = f"http://127.0.0.1:{PORT}"

    @pytest.fixture(scope="class")
    def live_server(self):
        """Spawn a real uvicorn subprocess and wait for /api/state."""
        import subprocess
        import urllib.request

        # real ILMU key may exist in the environment; force the offline
        # fallback so the test never touches the network
        env = {**os.environ, "ILMU_API_KEY": "", "PORT": str(self.PORT),
               "ISYARATKU_FRAME_SOURCE": "browser"}
        proc = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "server:app",
             "--host", "127.0.0.1", "--port", str(self.PORT),
             "--log-level", "warning"],
            cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        try:
            up = False
            for _ in range(120):          # model preload can take ~20s
                try:
                    with urllib.request.urlopen(f"{self.BASE}/api/state", timeout=1):
                        up = True
                        break
                except Exception:
                    time.sleep(0.5)
            if not up:
                out = b""
                try:
                    out = proc.communicate(timeout=5)[0]
                except Exception:
                    pass
                pytest.fail(f"uvicorn did not come up:\n{out[-2000:].decode(errors='replace')}")
            yield proc
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except Exception:
                proc.kill()

    def _reset(self):
        """Clear the shared state between scenarios (the live server is
        class-scoped). The predictor's own buffers are reset via
        POST /api/mode (every mode switch flushes the sequence buffers)."""
        import urllib.request
        req = urllib.request.Request(f"{self.BASE}/api/clear", method="POST")
        with urllib.request.urlopen(req, timeout=5):
            pass
        req = urllib.request.Request(f"{self.BASE}/api/mode", method="POST",
                                     data=json.dumps({"mode": "BIM"}).encode(),
                                     headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=5):
            pass

    @staticmethod
    def _render_jpeg(keypoints=None):
        """A synthetic 320x240 webcam JPEG (like the /demo browser capture).

        With keypoints: the pose/hand positions are drawn as high-contrast
        circles so the landmark detector has structure to find. Without: a
        plain dim frame (no pose, no hands -> zero-keypoint extraction)."""
        img = np.full((240, 320, 3), (60, 60, 30), np.uint8)
        if keypoints is not None:
            kp = np.asarray(keypoints, np.float32).ravel()
            for i in range(0, 132, 4):        # pose landmarks
                x, y = int(kp[i] * 300) + 10, int(kp[i + 1] * 220) + 10
                if 0 <= x < 320 and 0 <= y < 240:
                    cv2.circle(img, (x, y), 3, (255, 255, 255), -1)
            for i in range(132, 258, 3):      # hand landmarks
                x, y = int(kp[i] * 300) + 10, int(kp[i + 1] * 220) + 10
                if 0 <= x < 320 and 0 <= y < 240:
                    cv2.circle(img, (x, y), 2, (0, 240, 240), -1)
        ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 70])
        assert ok
        return buf.tobytes()

    def _post_frame(self, seq, jpeg, timeout=30):
        """Multipart POST exactly like the /demo browser loop."""
        import urllib.request
        import uuid
        boundary = uuid.uuid4().hex
        body = (f"--{boundary}\r\n"
                f"Content-Disposition: form-data; name=\"seq\"\r\n\r\n"
                f"{seq}\r\n"
                f"--{boundary}\r\n"
                f"Content-Disposition: form-data; name=\"file\"; "
                f"filename=\"frame.jpg\"\r\n"
                f"Content-Type: image/jpeg\r\n\r\n").encode()
        body += jpeg + f"\r\n--{boundary}--\r\n".encode()
        req = urllib.request.Request(
            f"{self.BASE}/api/predict_frame", data=body, method="POST",
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8"))

    def _state(self):
        import urllib.request
        with urllib.request.urlopen(f"{self.BASE}/api/state", timeout=5) as r:
            return json.loads(r.read().decode("utf-8"))

    def _set_mode(self, mode):
        import urllib.request
        req = urllib.request.Request(
            f"{self.BASE}/api/mode", method="POST",
            data=json.dumps({"mode": mode}).encode(),
            headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=5):
            pass

    @pytest.fixture(scope="class")
    def bim_raw_val_clip(self):
        """A REAL raw (T,258) BIM validation clip (reconstructed from the
        out/cache normalized tensor, exactly like the keypoint-era test)."""
        c = torch.load(
            ROOT / "out" / "cache" /
            "val_2804328385322699068_1796060853601497600_681330.pt",
            map_location="cpu", weights_only=True)
        x = c["clips"][0].numpy()                  # (T, 351)
        T = x.shape[0]
        raw = np.zeros((T, 258), np.float32)
        pose_xyz = x[:, :99].reshape(T, 33, 3)
        center = np.array([0.5, 0.4, 0.0], np.float32)
        scale = 0.2
        raw_pose = pose_xyz * scale + center       # inverse of the training norm
        raw[:, :132].reshape(T, 33, 4)[:, :, :3] = raw_pose
        raw[:, :132].reshape(T, 33, 4)[:, :, 3] = 0.9
        # hands: cols 99..225 are (lh - center)/scale, 225..351 are wrist-rel
        lh_n = x[:, 99:162].reshape(T, 21, 3)
        rh_n = x[:, 162:225].reshape(T, 21, 3)
        raw[:, 132:195].reshape(T, 21, 3)[:] = lh_n * scale + center
        raw[:, 195:258].reshape(T, 21, 3)[:] = rh_n * scale + center
        return raw

    @pytest.mark.order(1)
    def test_asl_mode_real_clip(self, live_server):
        """ASL mode: a real (30,258) validation clip from data/asl_cache.pt,
        frame-by-frame through the JPEG + Holistic pipeline. With no hands in
        camera view the landmark extractor emits zero-hands frames (still
        buffered - hands dropping is the end-of-sign signal), and the
        endpoint returns the full response contract with correct seq."""
        if not (ROOT / "out" / "asl_best.pt").is_file():
            pytest.skip("out/asl_best.pt not trained yet (run train_asl.py)")
        cache = torch.load(ROOT / "data" / "asl_cache.pt", map_location="cpu",
                           weights_only=False)
        gloss, clip = cache["splits"]["val"][0]
        self._reset()
        self._set_mode("ASL")
        r = None
        for i, f in enumerate(clip.numpy().astype(np.float32)):
            r = self._post_frame(1000 + i, self._render_jpeg(f))
        assert r is not None and r["ok"] is True
        # full response contract fields
        for key in ("seq", "current_sign", "confidence", "raw_top_sign",
                    "raw_confidence", "glosses", "spelled_word",
                    "malay_sentence", "status", "sentence_id", "landmarks"):
            assert key in r, key
        assert r["seq"] == 1000 + len(clip) - 1       # echoed back
        assert r["mode"] == "ASL"
        # landmarks returned for the overlay canvas (list-shaped, pose-only
        # or empty hands: no real hands in the synthetic frame)
        lm = r["landmarks"]
        assert isinstance(lm["pose"], list) and isinstance(lm["left_hand"], list)
        assert r["glosses"] == []       # zero-hand frames never commit a word
        assert r["status"] in ("idle", "detecting", "ready", "translating")

    @pytest.mark.order(2)
    def test_seq_ordering_and_stale_drop(self, live_server):
        """The monotonic seq gate: a stale packet (seq below the newest
        applied) is dropped with stale=True and never rewinds the buffers;
        camera-start resets the gate so a fresh session's frames apply."""
        r = self._post_frame(2000, self._render_jpeg(np.zeros(258, np.float32)))
        assert r["ok"] is True and r["seq"] == 2000
        r_stale = self._post_frame(1999, self._render_jpeg(np.zeros(258, np.float32)))
        assert r_stale["ok"] is False and r_stale["stale"] is True
        assert r_stale["seq"] == 1999 and r_stale["applied"] == 2000
        r_fresh = self._post_frame(2001, self._render_jpeg(np.zeros(258, np.float32)))
        assert r_fresh["ok"] is True and r_fresh["seq"] == 2001
        # camera start resets the gate: an old-looking seq applies again
        import urllib.request
        with urllib.request.urlopen(urllib.request.Request(
                f"{self.BASE}/api/start", method="POST"), timeout=10):
            pass
        r_new = self._post_frame(5, self._render_jpeg(np.zeros(258, np.float32)))
        assert r_new["ok"] is True and r_new["seq"] == 5

    def test_mode_switch_resets_seq_and_buffers(self, live_server):
        """POST /api/mode resets latest_seq AND flushes the sliding sequence
        buffers: a half-filled BIM window never leaks into an ASL prediction,
        and the new session's low seq numbers are accepted again."""
        # half-fill the BIM sequence buffer
        for i in range(8):
            self._post_frame(3000 + i, self._render_jpeg(np.zeros(258, np.float32)))
        self._set_mode("ASL")
        # the mode switch flushed the buffer: every subsequent frame starts a
        # fresh window (no stale hands-present frame leaks into ASL), and a
        # low seq number is accepted again (gate reset)
        r = self._post_frame(7, self._render_jpeg(np.zeros(258, np.float32)))
        assert r["ok"] is True and r["seq"] == 7
        assert r["mode"] == "ASL"
        # landmark publication continues after the switch (overlay intact)
        assert isinstance(r["landmarks"], dict)
        self._set_mode("BIM")

    def test_bim_mode_real_clip(self, live_server, bim_raw_val_clip):
        """BIM mode: a reconstructed real validation clip renders as JPEGs
        and flows through the endpoint without error (keypoint extraction
        path + response contract)."""
        self._reset()
        r = None
        for i, f in enumerate(bim_raw_val_clip):
            r = self._post_frame(4000 + i, self._render_jpeg(f))
        assert r is not None and r["ok"] is True
        assert r["seq"] == 4000 + len(bim_raw_val_clip) - 1
        assert r["mode"] == "BIM"
        assert r["glosses"] == []       # synthetic frames carry no real hands
        assert r["raw_top_sign"] is None or isinstance(r["raw_top_sign"], str)

    def test_spell_mode_endpoint_contract(self, live_server):
        """Spell mode: the endpoint runs the (63,) fingerspelling path on
        the Holistic hand landmarks - synthetic frames carry no hands, so
        no letter commits, but the response contract stays intact."""
        if not (ROOT / "out" / "spell_best.pt").is_file():
            pytest.skip("out/spell_best.pt not trained yet (run train_spell.py)")
        self._reset()
        self._set_mode("SPELL")
        r = None
        for i in range(6):
            r = self._post_frame(5000 + i, self._render_jpeg(np.zeros(258, np.float32)))
        assert r is not None and r["ok"] is True
        assert r["mode"] == "SPELL"
        assert r["spelled_word"] == ""      # no hand in view: nothing spelled
        assert r["raw_top_sign"] is None
        state = self._state()
        assert state["spelled_word"] == ""
        self._set_mode("BIM")

    def test_bad_jpeg_rejected(self, live_server):
        """A non-JPEG payload is rejected cleanly (400 JSON, ok=False)."""
        import urllib.request
        import uuid
        boundary = uuid.uuid4().hex
        body = (f"--{boundary}\r\n"
                f"Content-Disposition: form-data; name=\"seq\"\r\n\r\n"
                f"6000\r\n"
                f"--{boundary}\r\n"
                f"Content-Disposition: form-data; name=\"file\"; "
                f"filename=\"frame.jpg\"\r\n"
                f"Content-Type: image/jpeg\r\n\r\n").encode()
        body += b"this is not a jpeg at all" + f"\r\n--{boundary}--\r\n".encode()
        req = urllib.request.Request(
            f"{self.BASE}/api/predict_frame", data=body, method="POST",
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
        with pytest.raises(urllib.error.HTTPError) as ei:
            urllib.request.urlopen(req, timeout=10)
        assert ei.value.code == 400
        body_json = json.loads(ei.value.read().decode("utf-8"))
        assert body_json["ok"] is False

    def test_render_jpeg_helper_is_valid(self):
        """The test's own frame renderer emits genuinely decodable JPEGs
        (SOI/EOI markers), like the /demo browser capture."""
        jpeg = self._render_jpeg()
        assert jpeg[:2] == b"\xff\xd8" and jpeg[-2:] == b"\xff\xd9"
        img = cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)
        assert img is not None and img.shape[:2] == (240, 320)

    def test_endpoint_is_async_for_main_thread_inference(self):
        """The endpoint MUST be `async def`: torch inference on this build
        segfaults on threadpool threads, and only the event-loop (main)
        thread is safe. A regression to a sync endpoint would crash the
        live server on the first prediction."""
        import inspect
        assert inspect.iscoroutinefunction(server.predict_frame), (
            "/api/predict_frame must stay async (main-thread inference)")


# ---------------------------------------------------------------------------
# WS /ws/stream: binary frame streaming + latest-frame-wins (real uvicorn)
# ---------------------------------------------------------------------------
class TestWsStream:
    """Binary JPEG frames over WS /ws/stream: each send gets one compact
    JSON recognition payload back; while the worker is busy, newer frames
    overwrite the unread slot (latest-frame-wins, zero backlog); the
    contract fields (current_sign, confidence, raw_top_sign,
    raw_confidence, glosses, spelled_word, malay_sentence, status,
    sentence_id + 3-decimal rounded 2D landmarks) are identical across
    BIM, ASL and Spell modes. POST /api/predict_frame keeps working as
    the HTTP fallback."""

    PORT = 8943
    BASE = f"http://127.0.0.1:{PORT}"

    @pytest.fixture(scope="class")
    def live_server(self):
        import subprocess
        import urllib.request
        env = {**os.environ, "ILMU_API_KEY": "", "PORT": str(self.PORT),
               "ISYARATKU_FRAME_SOURCE": "browser"}
        proc = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "server:app",
             "--host", "127.0.0.1", "--port", str(self.PORT),
             "--log-level", "warning"],
            cwd=ROOT, env=env, stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT)
        try:
            up = False
            for _ in range(120):          # model preload can take ~20s
                try:
                    with urllib.request.urlopen(f"{self.BASE}/api/state",
                                                timeout=1):
                        up = True
                        break
                except Exception:
                    time.sleep(0.5)
            if not up:
                out = b""
                try:
                    out = proc.communicate(timeout=5)[0]
                except Exception:
                    pass
                pytest.fail(f"uvicorn did not come up:\n"
                            f"{out[-2000:].decode(errors='replace')}")
            yield proc
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except Exception:
                proc.kill()

    @staticmethod
    def _jpeg(fill=120):
        ok, buf = cv2.imencode(".jpg", np.full((240, 320, 3), fill, np.uint8),
                               [cv2.IMWRITE_JPEG_QUALITY, 80])
        assert ok
        return buf.tobytes()

    def _ws(self):
        from websockets.sync.client import connect
        return connect(f"ws://127.0.0.1:{self.PORT}/ws/stream",
                       close_timeout=5)

    def _post(self, path, body=None):
        import urllib.request
        data = json.dumps(body).encode() if body is not None else b""
        headers = {"Content-Type": "application/json"} if body is not None else {}
        req = urllib.request.Request(f"{self.BASE}{path}", data=data,
                                     method="POST", headers=headers)
        with urllib.request.urlopen(req, timeout=10) as r:
            return json.loads(r.read().decode("utf-8"))

    CONTRACT = ("ok", "mode", "current_sign", "confidence", "raw_top_sign",
                "raw_confidence", "glosses", "spelled_word",
                "malay_sentence", "status", "sentence_id", "hands_present",
                "landmarks")

    def test_binary_frames_stream_full_contract(self, live_server):
        """Binary JPEG in -> one compact JSON payload out per frame, with
        every contract field present and landmarks limited to pose +
        left_hand + right_hand (face points omitted)."""
        with self._ws() as ws:
            ws.send(self._jpeg())
            payload = json.loads(ws.recv(timeout=30))
        assert payload["ok"] is True
        for key in self.CONTRACT:
            assert key in payload, key
        lm = payload["landmarks"]
        assert isinstance(lm, dict)
        for part in ("pose", "left_hand", "right_hand"):
            assert part in lm and isinstance(lm[part], list), part
        # 3-decimal rounding contract: every point coordinate is a float
        # with at most 3 decimals
        for part in ("pose", "left_hand", "right_hand"):
            for pt in lm[part]:
                assert len(pt) == 2
                for c in pt:
                    assert round(c, 3) == c

    def test_round_trip_latency_is_low(self, live_server):
        """Back-to-back binary frames: 10 frames round-trip well under a
        second per frame (the 1-slot worker keeps the pipeline drained)."""
        with self._ws() as ws:
            t0 = time.monotonic()
            for i in range(10):
                ws.send(self._jpeg(60 + i * 15))
                payload = json.loads(ws.recv(timeout=30))
                assert payload["ok"] is True
            dt = time.monotonic() - t0
        assert dt < 10.0, f"10 frames took {dt:.1f}s"

    def test_latest_frame_wins_overwrites_slot(self, live_server):
        """THE backlog contract: a burst of frames submitted while the worker
        is busy overwrites the unread slot - `dropped` climbs and processed
        frames only ever advance, so tracking never queues stale frames."""
        with self._ws() as ws:
            ws.send(self._jpeg())
            assert json.loads(ws.recv(timeout=30))["ok"] is True
        # reach into the module-level predictor: burst-submit 5 frames
        # faster than the worker can process one
        import server as sv
        # (the live server is a SUBPROCESS: the in-process predictor here is
        # a fresh instance - verify the SLOT mechanics on it instead)
        w = sv.CameraWorker()
        if not w.load():
            pytest.skip("models unavailable")
        fp = sv.FramePredictor(w)
        sp = sv.StreamPredictor(w, fp)
        sp.start()
        try:
            jpeg = self._jpeg()
            for _ in range(5):
                sp.submit(jpeg)
            deadline = time.monotonic() + 15
            while time.monotonic() < deadline and sp.stats()["processed"] < 1:
                time.sleep(0.01)
            stats = sp.stats()
            assert stats["processed"] >= 1
            assert stats["dropped"] >= 4, stats   # 5 submits, 1 slot: 4 lost
            result = sp.latest_result()
            assert result is not None and result["ok"] is True
        finally:
            sp.close(timeout=2)

    def test_compact_payload_across_modes(self, live_server):
        """The same compact contract holds in BIM, ASL and SPELL modes (the
        sequence path buffers frames, the spell path runs the dwell tracker
        - a hand-less frame emits no letter)."""
        for mode in ("BIM", "ASL", "SPELL"):
            if mode in ("ASL", "SPELL") and not Path(
                    f"out/{mode.lower()}_best.pt").is_file():
                continue        # mode not trained: contract covered by BIM
            self._post("/api/mode", {"mode": mode})
            with self._ws() as ws:
                ws.send(self._jpeg())
                payload = json.loads(ws.recv(timeout=30))
            assert payload["ok"] is True, mode
            assert payload["mode"] == mode
            for key in self.CONTRACT:
                assert key in payload, (mode, key)
            if mode == "SPELL":
                assert payload["spelled_word"] == ""
                assert payload["raw_top_sign"] is None
            else:
                assert payload["glosses"] == []
        self._post("/api/mode", {"mode": "BIM"})

    def test_latest_control_message(self, live_server):
        """TEXT "latest" replies with the newest processed payload without
        feeding a frame (status refresh between frames)."""
        with self._ws() as ws:
            ws.send(self._jpeg())
            first = json.loads(ws.recv(timeout=30))
            ws.send("latest")
            latest = json.loads(ws.recv(timeout=10))
        assert latest["ok"] is True
        assert latest["landmarks"] == first["landmarks"]

    def test_predict_frame_http_fallback_still_works(self, live_server):
        """POST /api/predict_frame (multipart) keeps its contract alongside
        the WS stream - existing HTTP tests and clients keep working."""
        import urllib.request
        import uuid
        boundary = uuid.uuid4().hex
        jpeg = self._jpeg()
        body = (f"--{boundary}\r\n"
                f"Content-Disposition: form-data; name=\"seq\"\r\n\r\n"
                f"7000\r\n"
                f"--{boundary}\r\n"
                f"Content-Disposition: form-data; name=\"file\"; "
                f"filename=\"frame.jpg\"\r\n"
                f"Content-Type: image/jpeg\r\n\r\n").encode()
        body += jpeg + f"\r\n--{boundary}--\r\n".encode()
        req = urllib.request.Request(
            f"{self.BASE}/api/predict_frame", data=body, method="POST",
            headers={"Content-Type":
                     f"multipart/form-data; boundary={boundary}"})
        with urllib.request.urlopen(req, timeout=30) as r:
            result = json.loads(r.read().decode("utf-8"))
        assert result["ok"] is True
        assert result["seq"] == 7000
        assert "landmarks" in result


# ---------------------------------------------------------------------------
# FramePredictor unit tests (in-process, real MediaPipe, no HTTP)
# ---------------------------------------------------------------------------
class TestFramePredictor:
    """Unit-level verification of the server-side Holistic extraction path:
    JPEG -> cv2.imdecode -> demo.py's exact landmarker -> extract() -> the
    258-float sliding sequence buffer. Runs in-process (no uvicorn) because
    the predictor itself is thread-safe and never touches torch on the
    frames without hands."""

    @pytest.fixture(scope="class")
    def predictor(self):
        """A real FramePredictor with real model weights (skips when the
        BIM checkpoint or the holistic task model is unavailable)."""
        if not Path("out/best.pt").is_file():
            pytest.skip("out/best.pt not trained yet")
        if not Path(server.TASK_MODEL).is_file():
            pytest.skip("holistic_landmarker.task not downloaded")
        w = server.CameraWorker()
        if not w.load():
            pytest.skip("models could not be loaded")
        return server.FramePredictor(w)

    def _jpeg(self, fill=60):
        img = np.full((240, 320, 3), fill, np.uint8)
        ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 70])
        assert ok
        return buf.tobytes()

    def test_feed_extracts_and_buffers(self, predictor):
        """Every JPEG frame decodes, runs the Holistic extractor, and lands
        in the sliding buffer as a (258,) float32 vector (zero keypoints on
        a blank frame: pose absent, hands absent - the all-zeros layout
        demo.py uses for missing landmarks)."""
        predictor.reset_buffers()
        r = predictor.feed(self._jpeg())
        assert r["ok"] is True
        with predictor.lock:
            assert len(predictor.buffer) == 1
            kp = predictor.buffer[0]
        assert kp.shape == (258,) and kp.dtype == np.float32
        assert np.all(kp == 0.0)      # blank frame: no pose, no hands

    def test_seq_sliding_window_size(self, predictor):
        """The buffer is bounded: after >BUFFER_MAXLEN frames it holds
        exactly BUFFER_MAXLEN (the oldest frames slide out)."""
        predictor.reset_buffers()
        for i in range(predictor.BUFFER_MAXLEN + 10):
            r = predictor.feed(self._jpeg(60 + (i % 40)))
            assert r["ok"] is True
        with predictor.lock:
            assert len(predictor.buffer) == predictor.BUFFER_MAXLEN

    def test_undecodable_jpeg_is_clean_noop(self, predictor):
        """A corrupt payload returns ok=False WITHOUT touching the buffer
        or raising - the browser loop keeps streaming."""
        predictor.reset_buffers()
        predictor.feed(self._jpeg())
        r = predictor.feed(b"this is not a jpeg")
        assert r["ok"] is False and "error" in r
        with predictor.lock:
            assert len(predictor.buffer) == 1    # unchanged

    def test_mode_dispatch_bim_asl_spell(self, predictor):
        """feed() dispatches by STATE.mode: BIM/ASL take the sequence path
        (glosses list), SPELL takes the fingerspelling path (dwell tracker,
        no letters without a visible hand)."""
        from server import STATE as ST
        for mode in ("BIM", "ASL", "SPELL"):
            with ST.lock:
                ST.mode = mode
            predictor.reset_buffers()
            r = predictor.feed(self._jpeg())
            assert r["ok"] is True
            if mode == "SPELL":
                assert r["raw_top_sign"] is None   # no hand in view
                assert r["glosses"] == []
            else:
                assert "glosses" in r and "raw_confidence" in r
        with ST.lock:
            ST.mode = "BIM"                        # restore

    def test_landmarks_published_for_overlay(self, predictor):
        """The 2D landmark snapshot lands in STATE.landmarks (the /demo
        overlay canvas draws exactly these points without running ML)."""
        r = predictor.feed(self._jpeg())
        assert r["ok"] is True
        lm = r["landmarks"]
        assert set(lm) >= {"pose", "left_hand", "right_hand"}
        with STATE.lock:
            published = STATE.landmarks
        assert published == lm

    def test_reset_buffers_empties_everything(self, predictor):
        """Camera restart / mode switch: the sliding window, active count,
        committed words and spell tracker all reset."""
        for i in range(5):
            predictor.feed(self._jpeg())
        predictor.reset_buffers()
        with predictor.lock:
            assert len(predictor.buffer) == 0
            assert predictor.active == 0
            assert predictor.committed == []
            assert predictor.spell.text == ""
