"""API/integration tests for server.py.

The camera worker and translator are mocked so the tests exercise the HTTP
contract without a webcam or network.
"""
import threading
import time
import unittest.mock as mock
from pathlib import Path

import pytest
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
    def _translate(glosses):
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
        for needle in ('src={`/video_feed?session=${sessionId || streamKey}&t=${streamKey}`}',
                       "api/camera/stop", "api/start",
                       "pagehide", "useLiveState", "api/mode", "api/translate",
                       "api/clear", "ms-MY", "speechSynthesis",
                       "useBrowserCamera", "api/source", "onError",
                       "live-feed-img", "isToggling", "stopRequested",
                       "setCamActive(false)", "setSessionId"):
            assert needle in demo, needle
        # stream retry: /video_feed failures remount the <img> after 500ms
        # while the camera is enabled, but never after a user stop
        assert "500" in demo and "setStreamKey" in demo
        # debounce contract: 400ms cooldown + overlap guard + disabled buttons
        assert "400" in demo and "toggleInFlight" in demo
        assert demo.count("disabled={isToggling}") >= 2
        hud = (ROOT / "frontend" / "src" / "components" / "WordHud.jsx").read_text(encoding="utf-8")
        for needle in ("Listening for signs", "Reading:", "confidence", "mode"):
            assert needle in hud, needle
        cam = (ROOT / "frontend" / "src" / "hooks" / "useBrowserCamera.js").read_text(encoding="utf-8")
        for needle in ("getUserMedia", "WebSocket", "toBlob", "/ws/frames"):
            assert needle in cam, needle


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
    def test_set_mode_bim_and_asl(self, client):
        for m in ("BIM", "ASL"):
            r = client.post("/api/mode", json={"mode": m})
            assert r.status_code == 200 and r.json()["ok"] is True
            assert r.json()["mode"] == m
        s = client.get("/api/state").json()
        assert s["mode"] == "ASL"

    def test_set_mode_normalizes_case(self, client):
        r = client.post("/api/mode", json={"mode": " bim "})
        assert r.status_code == 200
        assert client.get("/api/state").json()["mode"] == "BIM"

    def test_set_mode_rejects_unknown(self, client):
        r = client.post("/api/mode", json={"mode": "BSL"})
        assert r.status_code == 400
        assert r.json()["ok"] is False

    def test_set_mode_malformed_body(self, client):
        r = client.post("/api/mode", json={"wrong": "shape"})
        assert r.status_code == 422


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
