"""API/integration tests for server.py.

The camera worker and translator are mocked so the tests exercise the HTTP
contract without a webcam or network.
"""
import threading
import unittest.mock as mock
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent

import server  # noqa: E402
from server import STATE, _run_translation  # noqa: E402


@pytest.fixture
def client():
    """TestClient with the camera worker stubbed out (no webcam in CI)."""
    with mock.patch.object(server.CameraWorker, "start"), \
         mock.patch.object(server.CameraWorker, "stop"), \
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
        with mock.patch.object(server.WORKER, "start") as m_start, \
             mock.patch.object(server.WORKER, "is_running", return_value=False):
            r = client.post("/api/start")
        assert r.status_code == 200 and r.json()["ok"] is False
        m_start.assert_called_once()

    def test_start_camera_when_already_running(self, client):
        """A second /api/start while live reports ok without re-spawning."""
        with mock.patch.object(server.WORKER, "start") as m_start, \
             mock.patch.object(server.WORKER, "is_running", return_value=True):
            r = client.post("/api/start")
        assert r.status_code == 200 and r.json()["ok"] is True
        m_start.assert_not_called()

    def test_start_camera_without_model_stays_idle(self, client):
        """No model loaded (missing weights): /api/start reports not-ok."""
        server.WORKER.thread = None
        server.WORKER.model = None
        with mock.patch.object(server.WORKER, "start") as m_start:
            r = client.post("/api/start")
        assert r.status_code == 200
        assert r.json() == {"ok": False}
        m_start.assert_called_once()

    def test_stop_camera_when_not_running(self, client):
        server.WORKER.thread = None
        r = client.post("/api/stop")
        assert r.status_code == 200 and r.json()["ok"] is True
        assert STATE.frame_jpeg is None

    def test_camera_stop_beacon_releases_webcam(self, client):
        """/api/camera/stop (sendBeacon target, no body) stops a live worker."""
        with mock.patch.object(server.WORKER, "is_running", return_value=True), \
             mock.patch.object(server.WORKER, "stop") as m_stop:
            r = client.post("/api/camera/stop")     # no JSON body, like sendBeacon
        assert r.status_code == 200 and r.json()["ok"] is True
        m_stop.assert_called_once()

    def test_video_feed_acquires_camera_lazily(self, client):
        """Opening /video_feed with the camera off starts the worker."""
        with mock.patch.object(server.WORKER, "is_running", return_value=False), \
             mock.patch.object(server.WORKER, "start") as m_start:
            server.video_feed()
        m_start.assert_called_once()



def fake_translate(text):
    """translator.translate stand-in that never touches the network."""
    def _translate(glosses):
        return text
    return _translate


# ---------------------------------------------------------------------------
# static frontend
# ---------------------------------------------------------------------------
class TestStaticFrontend:
    def test_landing_is_static_showcase(self, client):
        """/ serves the illustration landing page with NO demo bindings."""
        r = client.get("/")
        assert r.status_code == 200
        assert "IsyaratKu" in r.text
        # static showcase content present (hand-artwork, no ids)
        assert "Neural Constellation" not in r.text or "starlight" in r.text
        assert "Constellation Hand Tracking" in r.text      # illustration card
        assert 'href="/demo"' in r.text                     # CTA to the demo page
        # zero demo functionality on the landing page
        assert "app.js" not in r.text                     # no wiring script
        assert "video_feed" not in r.text                 # no camera stream
        for hook in ("demoChatContainer", "trackingCanvas", "camToggleBtn",
                     "chatForm", "chatInput", "statusIndicator"):
            assert f'id="{hook}"' not in r.text, f"demo hook leaked to /: {hook}"

    def test_demo_page_served(self, client):
        """/demo carries the live translator UI and app.js wiring."""
        r = client.get("/demo")
        assert r.status_code == 200
        assert 'src="/static/app.js"' in r.text
        assert "sendBeacon" in r.text                     # pagehide camera release
        for hook in ("trackingCanvas", "recognizedText", "statusIndicator",
                     "camToggleBtn", "camStatusText", "chatForm", "chatInput",
                     "demoChatContainer", "malayTranslation", "launchDemoBtn"):
            assert f'id="{hook}"' in r.text, f"missing demo id hook: {hook}"

    def test_demo_shares_landing_styles(self):
        """/demo uses the exact same head/fonts/styles as the landing page."""
        index = (ROOT / "frontend" / "index.html").read_text(encoding="utf-8")
        demo = (ROOT / "frontend" / "demo.html").read_text(encoding="utf-8")

        def head_of(html):
            return html.split("</head>")[0]
        head_index, head_demo = head_of(index), head_of(demo)
        # both pages load the identical Google Fonts and Tailwind setup
        for needle in ("Material+Symbols+Outlined", "Fredoka", "Nunito",
                       "Quicksand", "cdn.tailwindcss.com", "tailwind-config"):
            assert needle in head_index and needle in head_demo, needle

    def test_app_js_served_and_guarded(self, client):
        r = client.get("/static/app.js")
        assert r.status_code == 200
        assert "video_feed" in r.text
        assert "speechSynthesis" in r.text
        # the demo-page guard: no-op when the workspace markup is absent
        assert 'getElementById("demoChatContainer")' in r.text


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

    def test_state_reflects_locked_values(self, client):
        with STATE.lock:
            STATE.glosses = ["SAYA", "SAKIT", "KEPALA"]
            STATE.current_sign = ("sakit", 0.87)
            STATE.status = "detecting"
        s = client.get("/api/state").json()
        assert s["glosses"] == ["SAYA", "SAKIT", "KEPALA"]
        assert s["current_sign"] == {"gloss": "sakit", "confidence": 0.87}
        assert s["status"] == "detecting"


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
# /video_feed
# ---------------------------------------------------------------------------
class TestVideoFeed:
    def _first_chunk(self):
        import asyncio

        async def pull():
            gen = server.mjpeg_frames()
            chunk = await gen.__anext__()
            await gen.aclose()
            return chunk

        return asyncio.run(pull())

    def test_stream_chunk_format(self, client):
        with STATE.lock:
            STATE.frame_jpeg = b"\xff\xd8FAKEJPEG\xff\xd9"
        first = self._first_chunk()
        assert b"--frame" in first
        assert b"Content-Type: image/jpeg" in first
        assert b"\xff\xd8FAKEJPEG\xff\xd9" in first

    def test_stream_keepalive_when_no_frame(self, client):
        with STATE.lock:
            STATE.frame_jpeg = None
        first = self._first_chunk()
        assert b"--frame" in first           # keepalive chunk, never blocks
        assert b"\xff\xd8" not in first

    def test_endpoint_returns_streaming_response(self, client):
        from fastapi.responses import StreamingResponse
        r = server.video_feed()
        assert isinstance(r, StreamingResponse)
        assert r.media_type.startswith("multipart/x-mixed-replace")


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
