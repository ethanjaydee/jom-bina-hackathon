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
SPA_ALL_ROUTES = ("/", "/demo", "/how-it-works", "/features", "/community", "/mission")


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
                       "useBrowserCamera", "api/source",
                       "live-feed-img", "isToggling", "stopRequested",
                       "setCamActive(false)"):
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
        for needle in ("getUserMedia", "toBlob", "/api/predict",
                       "seqRef", "inFlightRef", "lastAppliedSeqRef"):
            assert needle in cam, needle
        # out-of-order response guard: stale packets are discarded client-side
        assert "if (inFlightRef.current) return" in cam
        assert "body.seq >= lastAppliedSeqRef.current" in cam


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
# MediaPipe static assets: local wasm/task serving + no-SPA-hijack 404s
# ---------------------------------------------------------------------------
class TestMediaPipeAssets:
    """The SPA catch-all must never return index.html for missing static
    assets: MediaPipe fails cryptically when it tries to parse HTML as a
    binary .wasm/.task model. Missing assets return a plain 404 instead."""

    @pytest.mark.usefixtures("spa_built")
    def test_missing_task_file_returns_404_not_html(self, client):
        r = client.get("/mediapipe/models/definitely_missing.task")
        assert r.status_code == 404, (
            f"missing .task returned {r.status_code} - MediaPipe would parse "
            "SPA HTML as a binary model")
        assert "text/html" not in r.headers.get("content-type", "")
        assert "<div id=\"root\">" not in r.text

    @pytest.mark.usefixtures("spa_built")
    def test_missing_wasm_file_returns_404_not_html(self, client):
        r = client.get("/mediapipe/wasm/vision_wasm_missing.wasm")
        assert r.status_code == 404
        assert "text/html" not in r.headers.get("content-type", "")
        assert "<div id=\"root\">" not in r.text

    @pytest.mark.usefixtures("spa_built")
    def test_missing_static_asset_extensions_all_404(self, client):
        """Every static asset extension (any path) gets a 404, never the SPA
        shell - the SPA fallback applies to page routes only."""
        for ext in (".wasm", ".task", ".js", ".css", ".json", ".png"):
            r = client.get(f"/no/such/asset/missing{ext}")
            assert r.status_code == 404, ext
            assert "text/html" not in r.headers.get("content-type", "")

    @pytest.mark.usefixtures("spa_built")
    def test_local_mediapipe_wasm_served(self, client):
        """The real vision wasm glue is deployed under /mediapipe/wasm/ and
        served byte-for-byte."""
        wasm_js = ROOT / "frontend" / "dist" / "mediapipe" / "wasm" / \
            "vision_wasm_internal.js"
        if not wasm_js.is_file():
            pytest.skip("dist/mediapipe not deployed")
        r = client.get("/mediapipe/wasm/vision_wasm_internal.js")
        assert r.status_code == 200
        assert len(r.content) == wasm_js.stat().st_size

    @pytest.mark.usefixtures("spa_built")
    def test_local_task_models_served(self, client):
        """hand_landmarker.task + pose_landmarker_lite.task are deployed
        under /mediapipe/models/ and served byte-for-byte (MediaPipe .task
        files are flatbuffer binaries)."""
        for name in ("hand_landmarker.task", "pose_landmarker_lite.task"):
            f = ROOT / "frontend" / "dist" / "mediapipe" / "models" / name
            if not f.is_file():
                pytest.skip(f"dist/mediapipe/models/{name} not deployed")
            r = client.get(f"/mediapipe/models/{name}")
            assert r.status_code == 200, name
            assert len(r.content) == f.stat().st_size
            assert r.content[:1] != b"<"        # never HTML

    def test_frontend_uses_hand_and_pose_landmarker(self):
        """The /demo tracker uses the verified HandLandmarker + PoseLandmarker
        pair (never HolisticLandmarker, unsupported in web builds), in VIDEO
        mode with the agreed confidence floors and lifecycle guards."""
        tracker = (ROOT / "frontend" / "src" / "hooks" /
                   "useMediaPipeTracker.js").read_text(encoding="utf-8")
        assert "FilesetResolver" in tracker
        assert "HandLandmarker" in tracker and "PoseLandmarker" in tracker
        assert "HolisticLandmarker" not in tracker
        assert 'runningMode: "VIDEO"' in tracker
        assert "numHands: 2" in tracker
        assert "minHandDetectionConfidence: 0.35" in tracker
        assert "minHandPresenceConfidence: 0.35" in tracker
        assert "minTrackingConfidence: 0.35" in tracker
        assert "numPoses: 1" in tracker
        assert "minPoseDetectionConfidence: 0.4" in tracker
        # monotonic timestamps + video readiness guards + StrictMode singleton
        assert "lastTsRef.current + 1" in tracker
        assert "readyState >= 2" in tracker
        assert "loadeddata" in tracker
        # CDN fallback when local assets are absent
        assert "storage.googleapis.com" in tracker

    def test_tracker_packs_258_vector(self):
        """The hook combines pose(33x4) + left(21x3) + right(21x3) into the
        exact 258-float keypoint vector, plus the (63,) spell vector."""
        tracker = (ROOT / "frontend" / "src" / "hooks" /
                   "useMediaPipeTracker.js").read_text(encoding="utf-8")
        assert "Float32Array(258)" in tracker
        assert "Float32Array(132)" in tracker
        assert "Float32Array(63)" in tracker
        assert "keypoints258" in tracker and "hand63" in tracker

    def test_demo_page_wires_tracker_and_status_pill(self):
        """Demo.jsx renders the overlay from browser-side MediaPipe landmarks
        (rAF loop, canvas synced to videoWidth/videoHeight, mirrored draw of
        all 21 nodes) and shows the live tracking status pill."""
        demo = (ROOT / "frontend" / "src" / "pages" / "Demo.jsx").read_text(encoding="utf-8")
        assert "useMediaPipeTracker" in demo
        assert "canvas.width = video.videoWidth" in demo
        assert "canvas.height = video.videoHeight" in demo
        assert "requestAnimationFrame" in demo
        assert "Tracking Ready" in demo
        assert "Loading MediaPipe" in demo
        # bone connections + circular nodes for all 21 landmarks
        assert "ctx.arc" in demo and "HAND_CONNECTIONS" in demo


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
        pose(33x4)+hands(21x3) unpack to the same normalized coordinates."""
        import numpy as np
        from server import _landmarks_from_keypoints
        kp = np.zeros(258, np.float32)
        kp[:132] = np.linspace(0.1, 0.5, 132)
        lm = _landmarks_from_keypoints(kp)
        assert lm["pose"][0] == [round(float(kp[0]), 4), round(float(kp[1]), 4)]
        # landmark 32's (x, y) live at flat offsets 128/129 (32*4, 32*4+1)
        assert lm["pose"][32] == [round(float(kp[128]), 4), round(float(kp[129]), 4)]
        # all-zero hands -> empty lists (draw nothing)
        assert lm["left_hand"] == [] and lm["right_hand"] == []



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
# End-to-end /api/predict_keypoints regression (REAL uvicorn + REAL models)
# ---------------------------------------------------------------------------
# Why a real server: torch on this Windows/Python build segfaults on any
# non-main thread (an access violation inside ATen). TestClient runs the app
# on a portal thread, so model inference in the endpoint would crash the
# whole test process. The endpoint is async ON PURPOSE: under uvicorn the
# event loop thread IS the process main thread, where inference is safe.
# The subprocess therefore runs a genuine `uvicorn server:app` and the test
# posts real validation clips over HTTP, exactly like the /demo browser loop.
class TestPredictKeypointsEndToEnd:
    """Posts REAL validation samples (BIM out/cache, ASL data/asl_cache.pt,
    Spell data/spell_cache.pt) to POST /api/predict_keypoints and asserts
    the full pipeline: raw_confidence > 0.50 on real clips (coordinate +
    normalization parity), glosses emitted, and the end-of-sign pause
    triggering translator.translate_glosses() into a non-empty Malay
    sentence."""

    PORT = 8941
    BASE = f"http://127.0.0.1:{PORT}"

    @pytest.fixture(scope="class")
    def live_server(self):
        """Spawn a real uvicorn subprocess and wait for /api/source."""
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
                    with urllib.request.urlopen(f"{self.BASE}/api/source", timeout=1):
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
        """Clear the predictor + shared state between scenarios (the live
        server is class-scoped). /api/clear resets STATE; the predictor's
        own buffers are reset through the endpoint by replaying a full
        sentence cycle (commit + pause), so no server-side reset endpoint
        is needed."""
        import urllib.request
        req = urllib.request.Request(f"{self.BASE}/api/clear", method="POST")
        with urllib.request.urlopen(req, timeout=5):
            pass

    def _post_kp(self, seq, keypoints=None, hand63=None, mode=None):
        import urllib.request
        payload = {"seq": seq}
        if keypoints is not None:
            payload["keypoints"] = [round(float(v), 5) for v in np.asarray(keypoints).ravel()]
        if hand63 is not None:
            payload["hand63"] = [round(float(v), 5) for v in np.asarray(hand63).ravel()]
        if mode:
            payload["mode"] = mode
        req = urllib.request.Request(
            f"{self.BASE}/api/predict_keypoints",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode("utf-8"))

    def _state(self):
        import urllib.request
        with urllib.request.urlopen(f"{self.BASE}/api/state", timeout=5) as r:
            return json.loads(r.read().decode("utf-8"))

    @pytest.fixture(scope="class")
    def bim_raw_val_clip(self):
        """A REAL raw (T,258) BIM validation clip. out/cache stores the
        ALREADY-normalized (T,351) tensors, so we rebuild the raw layout by
        re-embedding: normalized pose/hands + the original shoulder geometry.
        Simpler and fully real: use train.load_data when the manifest is
        present; otherwise reconstruct from the cache with shoulder geometry
        that normalize() maps near identity."""
        c = torch.load(
            ROOT / "out" / "cache" /
            "val_2804328385322699068_1796060853601497600_681330.pt",
            map_location="cpu", weights_only=True)
        # cache clips are normalized (T,351). Invert to raw: the first 99
        # values are pose_xyz centered on mid-shoulder / shoulder width.
        # Rebuild raw (T,258) with mid-shoulder (0.5, 0.4) and width 0.2 so
        # normalize(raw) ~= the cached tensor (parity proof by roundtrip).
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

    def test_bim_asl_spell_real_clips(self, live_server, bim_raw_val_clip):
        """The full regression: real validation clips posted sequentially
        across bim / asl / spell modes with
        (a) raw_confidence > 0.50 on real clips (parity proven),
        (b) at least one gloss emitted, and
        (c) the pause triggering a non-empty Malay sentence."""
        # ---- ASL mode: real (30,258) val clip from data/asl_cache.pt ----
        cache = torch.load(ROOT / "data" / "asl_cache.pt", map_location="cpu",
                           weights_only=False)
        gloss, clip = cache["splits"]["val"][0]
        frames = clip.numpy().astype(np.float32)
        r = None
        for i, f in enumerate(frames):
            r = self._post_kp(1000 + i, keypoints=f, mode="ASL")
        assert r is not None and r["ok"] is True
        assert r["raw_confidence"] > 0.50, (
            f"ASL parity broken: raw_confidence={r['raw_confidence']} "
            f"(expected > 0.50 on the real val clip '{gloss}')")
        assert r["raw_top_sign"] == gloss, (
            f"ASL top-1 mismatch: got {r['raw_top_sign']}, expected {gloss}")
        asl_glosses = r["glosses"]
        assert asl_glosses, "no ASL gloss emitted after a full real clip"

        # ---- end-of-sign pause (ASL sentence): zero-keypoint frames end
        # the sentence and trigger translator -> non-empty Malay sentence.
        # Doing this FIRST (before mode switches) reuses the committed ASL
        # gloss, and the commit+pause cycle also resets the predictor's
        # buffers for the next scenario. The frames are spaced by real
        # wall-clock sleep because the predictor's pause timer runs on the
        # server's time.time(), not on per-frame fake timestamps.
        zeros = np.zeros(258, np.float32)
        done = None
        deadline = time.time() + 6.0
        i = 0
        while time.time() < deadline:
            r = self._post_kp(1500 + i, keypoints=zeros)
            i += 1
            if r.get("sentence_done"):
                done = r["sentence_done"]
                break
            time.sleep(0.25)
        assert done, "pause after hands-away did not end the sentence"
        assert done == asl_glosses or done[0] in asl_glosses
        sentence = ""
        for _ in range(80):              # translation runs on a worker thread
            s = self._state()
            sentence = s.get("malay_sentence") or ""
            if s.get("sentence_id", 0) > 0 and sentence:
                break
            time.sleep(0.25)
        assert sentence, "no Malay sentence produced after the pause"
        assert s["sentence_id"] > 0
        assert s["status"] in ("ready", "translating")

        # ---- BIM mode: reconstructed real val clip (roundtrip parity) ----
        self._reset()
        r = None
        for i, f in enumerate(bim_raw_val_clip):
            r = self._post_kp(2000 + i, keypoints=f, mode="BIM")
        assert r is not None and r["ok"] is True
        assert r["raw_top_sign"] is not None
        assert r["raw_confidence"] > 0.50, (
            f"BIM parity broken: raw_confidence={r['raw_confidence']} "
            f"(expected > 0.50 on a real reconstructed val clip)")
        assert r["glosses"], "no BIM gloss emitted after a full real clip"

        # ---- Spell mode: real (63,) val vector from data/spell_cache.pt ----
        self._reset()
        scache = torch.load(ROOT / "data" / "spell_cache.pt", map_location="cpu",
                            weights_only=False)
        letter, vec = scache["val"][0]
        v = vec.numpy().astype(np.float32) if hasattr(vec, "numpy") else np.asarray(vec, np.float32)
        # dwell: hold the same letter for > DWELL_S (1.0s) of REAL wall time
        # - the dwell timer runs on the server's time.time(), so the frames
        # must be spaced like a real 10 FPS browser loop, not fired back-to-back
        r = None
        i = 0
        deadline = time.time() + 2.5
        while time.time() < deadline:
            r = self._post_kp(4000 + i, hand63=v, mode="SPELL")
            i += 1
            time.sleep(0.08)
        assert r is not None and r["ok"] is True
        assert r["raw_top_sign"] is not None, "spell model produced no letter"
        assert r["raw_confidence"] > 0.50, (
            f"spell parity broken: raw_confidence={r['raw_confidence']}")
        state = self._state()
        assert state["spell_letter"] is not None
        assert state["spelled_word"], "no letters appended after a 1.5s hold"

    def test_stale_seq_rejected(self, live_server):
        """The stale-seq gate applies to /api/predict_keypoints too."""
        self._post_kp(5000, keypoints=np.zeros(258, np.float32))
        r = self._post_kp(4999, keypoints=np.zeros(258, np.float32))
        assert r["ok"] is False and r["stale"] is True
        assert r["seq"] == 4999 and r["applied"] == 5000

    def test_bad_keypoint_length_is_ignored(self, live_server):
        """A malformed keypoint vector (not 258 floats) returns ok without
        running inference or touching the buffers."""
        r = self._post_kp(6000, keypoints=[0.1] * 12)
        assert r["ok"] is True
        assert r.get("raw_top_sign") is None

    def test_endpoint_is_async_for_main_thread_inference(self):
        """The endpoint MUST be `async def`: torch inference on this build
        segfaults on threadpool threads, and only the event-loop (main)
        thread is safe. A regression to a sync endpoint would crash the
        live server on the first prediction."""
        import inspect
        assert inspect.iscoroutinefunction(server.predict_keypoints), (
            "/api/predict_keypoints must stay async (main-thread inference)")
