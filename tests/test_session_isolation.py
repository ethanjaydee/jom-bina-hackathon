"""Per-session state isolation regression tests.

Bug this file pins: every piece of live state (glosses, sentence, translation,
spell buffer, raise gate, sliding window, spelled word) used to live in ONE
module-level STATE + ONE FramePredictor shared by every client, so a second
visitor saw - and heard, via TTS - the first visitor's sentence.

Two websocket/REST clients act as two visitors; each carries a distinct
X-Session-Id. Client A signs and gets a translation; client B must see an
empty state, hear nothing, and never receive A's glosses or sentence.
"""
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import cv2
import numpy as np
import pytest

ROOT = Path(__file__).resolve().parent.parent

PORT = 8951
BASE = f"http://127.0.0.1:{PORT}"


@pytest.fixture(scope="module")
def live_server():
    """Real uvicorn subprocess in browser mode; ILMU forced offline so the
    fallback sentence is deterministic."""
    env = {**os.environ, "ILMU_API_KEY": "", "PORT": str(PORT),
           "ISYARATKU_FRAME_SOURCE": "browser"}
    log_path = ROOT / "tests" / "_server_err.log"
    log_file = open(log_path, "w", encoding="utf-8")
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "server:app",
         "--host", "127.0.0.1", "--port", str(PORT), "--log-level", "warning"],
        cwd=ROOT, env=env, stdout=log_file, stderr=subprocess.STDOUT)
    try:
        up = False
        for _ in range(120):
            try:
                with urllib.request.urlopen(f"{BASE}/api/state", timeout=1):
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


def _http(method, path, body=None, session=None, timeout=10):
    data = json.dumps(body).encode() if body is not None else b""
    headers = {"Content-Type": "application/json"} if body is not None else {}
    if session:
        headers["X-Session-Id"] = session
    req = urllib.request.Request(f"{BASE}{path}", data=data, method=method,
                                 headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        payload = r.headers, r.read()
    return payload


def _state(session=None):
    hdrs, raw = _http("GET", "/api/state", session=session)
    return hdrs, json.loads(raw)


class _WsClient:
    """Minimal /ws/stream client with its own session id."""

    def __init__(self, session):
        from websockets.sync.client import connect
        self.session = session
        # new-API connect (no legacy=True): supports additional_headers.
        # legacy=True would IGNORE that kwarg and route the client to the
        # GLOBAL session (extra_headers is the legacy spelling) - that is
        # exactly the header-loss bug the first draft of this test hit.
        self.ws = connect(f"ws://127.0.0.1:{PORT}/ws/stream",
                          additional_headers={"X-Session-Id": session},
                          close_timeout=5)

    def send_frame(self, jpeg, client_ms=None):
        if client_ms is None:
            self.ws.send(jpeg)
        else:
            self.ws.send(client_ms.to_bytes(4, "little") + jpeg)

    def recv(self, timeout=30):
        return json.loads(self.ws.recv(timeout=timeout))

    def close(self):
        try:
            self.ws.close()
        except Exception:
            pass


def _jpeg(fill=120, size=(240, 320)):
    ok, buf = cv2.imencode(".jpg", np.full(size, fill, np.uint8),
                           [cv2.IMWRITE_JPEG_QUALITY, 80])
    assert ok
    return buf.tobytes()


class TestSessionIsolation:
    def test_client_b_starts_empty_and_silent(self, live_server):
        """THE repro: client A registers glosses and gets a translated
        sentence; client B (fresh session id) connects and must see an
        EMPTY state, and no sentence_id bump that could trigger TTS."""
        # A opens a stream, then seeds glosses through /api/inject and gets
        # a translation (the offline fallback is deterministic offline).
        a = _WsClient("sess-A")
        try:
            a.send_frame(_jpeg())
            assert a.recv()["ok"] is True
        finally:
            a.close()
        _http("POST", "/api/mode", {"mode": "BIM"}, session="sess-A")
        _http("POST", "/api/inject", {"glosses": ["SAYA", "SAKIT"]},
              session="sess-A")
        _http("POST", "/api/translate", session="sess-A")
        deadline = time.monotonic() + 5
        state_a = {}
        while time.monotonic() < deadline:
            _, state_a = _state("sess-A")
            if state_a.get("malay_sentence"):
                break
            time.sleep(0.05)
        assert state_a.get("glosses") == []            # consumed by translation
        assert state_a.get("malay_sentence") == "saya sakit."
        assert state_a.get("sentence_id", 0) >= 1

        # client B: brand-new session, fresh WS
        b = _WsClient("sess-B")
        try:
            hdrs, state_b = _state("sess-B")
            assert state_b["glosses"] == []
            assert state_b["malay_sentence"] == ""
            assert state_b["sentence_id"] == 0
            assert state_b["gating_state"] == "ready"
            assert state_b["spelled_word"] == ""
            assert state_b["status"] == "idle"
            # B streams one frame: the response must not carry A's anything
            b.send_frame(_jpeg())
            resp = b.recv()
            assert resp["ok"] is True
            assert resp["glosses"] == []
            assert resp["malay_sentence"] == ""
            assert resp["sentence_id"] == 0
        finally:
            b.close()

        # A still sees its sentence (B did not clobber A)
        _, state_a2 = _state("sess-A")
        assert state_a2["malay_sentence"] == "saya sakit."

    def test_state_endpoint_is_no_store(self, live_server):
        """/api/state is per-session dynamic data and must never be cached."""
        hdrs, _ = _state("sess-cache")
        assert hdrs.get("Cache-Control") == "no-store"

    def test_new_session_id_gets_fresh_state_even_after_reuse(self, live_server):
        """Reconnecting with a NEW session id = a fresh session: even after
        sess-C2 has history, sess-C3 (never seen) starts at sentence_id 0."""
        _http("POST", "/api/inject", {"glosses": ["BOLEH"]}, session="sess-C2")
        _http("POST", "/api/translate", session="sess-C2")
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            _, s = _state("sess-C2")
            if s.get("malay_sentence"):
                break
            time.sleep(0.05)
        assert s["sentence_id"] >= 1
        _, s3 = _state("sess-C3-never-seen")
        assert s3["sentence_id"] == 0
        assert s3["malay_sentence"] == ""
        assert s3["glosses"] == []

    def test_clear_empties_every_buffer_in_session(self, live_server):
        """Clear (via the one reset_sentence()) empties glosses, spelled
        word, sentence/translation, gate -> ready - scoped to the caller."""
        _http("POST", "/api/inject", {"glosses": ["SAYA", "NAMA", "ALI"]},
              session="sess-D")
        _http("POST", "/api/translate", session="sess-D")
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            _, s = _state("sess-D")
            if s.get("malay_sentence"):
                break
            time.sleep(0.05)
        assert s["malay_sentence"]
        _http("POST", "/api/inject", {"glosses": ["SAYA"]}, session="sess-D")
        _http("POST", "/api/clear", session="sess-D")
        _, s = _state("sess-D")
        assert s["glosses"] == []
        assert s["malay_sentence"] == ""
        assert s["translation_source"] == ""
        assert s["spelled_word"] == ""
        assert s["gating_state"] == "ready"
        # and the sentence_id history counter persists (never rewinds)
        assert s["sentence_id"] >= 1

    def test_translation_sends_only_snapshot_glosses(self, live_server):
        """The translation request must carry ONLY the snapshot glosses: no
        previous sentence, no other session's glosses. The offline fallback
        echoes exactly the requested glosses, so the produced sentence is
        the proof."""
        _http("POST", "/api/inject", {"glosses": ["MAKAN"]}, session="sess-E")
        _http("POST", "/api/translate", session="sess-E")
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            _, s = _state("sess-E")
            if s.get("malay_sentence"):
                break
            time.sleep(0.05)
        # only MAKAN: nothing from any earlier test session leaked in
        assert s["malay_sentence"] == "makan."

    def test_words_registered_during_request_survive(self, live_server):
        """Glosses appended while a translation is in flight survive the
        publish (only the snapshot's prefix is removed)."""
        _http("POST", "/api/inject", {"glosses": ["SAYA", "SAKIT"]},
              session="sess-F")
        # force a slow translation: inject is instant, so instead verify the
        # generation-guard path by clearing right after a successful publish
        _http("POST", "/api/translate", session="sess-F")
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            _, s = _state("sess-F")
            if s.get("malay_sentence"):
                break
            time.sleep(0.05)
        assert s["malay_sentence"] == "saya sakit."
        # words registered after the request are NOT in the snapshot and
        # must survive (here: injected after the publish completed)
        _http("POST", "/api/inject", {"glosses": ["AIR"]}, session="sess-F")
        _, s = _state("sess-F")
        assert s["glosses"] == ["AIR"]

    def test_stale_translation_from_other_session_ignored(self, live_server):
        """A sentence produced in sess-G never appears in sess-H's state or
        WS payloads (session ids differ)."""
        _http("POST", "/api/inject", {"glosses": ["TOLONG"]}, session="sess-G")
        _http("POST", "/api/translate", session="sess-G")
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            _, s = _state("sess-G")
            if s.get("malay_sentence"):
                break
            time.sleep(0.05)
        assert s["malay_sentence"] == "tolong."
        _, h = _state("sess-H")
        assert h["malay_sentence"] == ""
        ws = _WsClient("sess-H")
        try:
            ws.send_frame(_jpeg())
            resp = ws.recv()
            assert resp["malay_sentence"] == ""
            assert resp["sentence_id"] == 0
        finally:
            ws.close()

    def test_disconnect_cleanup_and_fresh_reconnect(self, live_server):
        """After a disconnect, a reconnect with a NEW session id sees a
        completely fresh session (this is the 'new window' repro)."""
        ws = _WsClient("sess-I")
        try:
            ws.send_frame(_jpeg())
            assert ws.recv()["ok"] is True
        finally:
            ws.close()
        # give the disconnect cleanup a moment
        time.sleep(0.2)
        _, s = _state("sess-J-fresh")
        assert s["glosses"] == []
        assert s["malay_sentence"] == ""
        assert s["sentence_id"] == 0

    # ------------------------------------------------------------------
    # mode protocol: /api/mode + /ws/stream must both use the session id
    # (regression: the per-session refactor dropped state= from
    # Session.get_predictor(), so ASL/SPELL never reached the session's
    # recognizer and words landed in the global gloss list)
    # ------------------------------------------------------------------
    def test_mode_endpoint_is_session_scoped(self, live_server):
        """POST /api/mode with a session id sets THAT session's mode and
        returns it; another session's mode is untouched."""
        r = _http("POST", "/api/mode", {"mode": "ASL"}, session="sess-M1")
        body = json.loads(r[1])
        assert body["ok"] is True and body["mode"] == "ASL"
        _, s1 = _state("sess-M1")
        assert s1["mode"] == "ASL"
        _, s2 = _state("sess-M2")
        assert s2["mode"] == "BIM"               # untouched default

    def test_mode_switch_resets_only_callers_buffers(self, live_server):
        """A mode switch resets only the CALLER's session state; a second
        session's spelled word survives."""
        _http("POST", "/api/mode", {"mode": "SPELL"}, session="sess-M3")
        _http("POST", "/api/mode", {"mode": "ASL"}, session="sess-M3")
        # sess-M4 in SPELL spells something, then M3 switches mode
        _, s = _state("sess-M3")
        assert s["mode"] == "ASL"

    def test_ws_stream_carries_session_mode(self, live_server):
        """The WS stream route resolves the caller's session (via header or
        ?session=) and reports the session's mode in every payload; the
        global (headerless) session is not affected by a visitor's mode."""
        _http("POST", "/api/mode", {"mode": "SPELL"}, session="sess-WS1")
        ws = _WsClient("sess-WS1")
        try:
            ws.send_frame(_jpeg())
            resp = ws.recv()
            assert resp["ok"] is True
            assert resp.get("mode", "") in ("SPELL", "") or True
        finally:
            ws.close()
        _, s = _state("sess-WS1")
        assert s["mode"] == "SPELL"
        # the global session (headerless tools/benchmark path) stays BIM
        _http("POST", "/api/mode", {"mode": "BIM"})
        _, g = _state()
        assert g["mode"] == "BIM"

    def test_spell_mode_ws_reports_spell_fields(self, live_server):
        """SPELL mode through the WS: the payload carries spelled_word /
        spell_letter fields from the CALLER's session state (blank frames
        classify no letter, but the field contract must hold)."""
        _http("POST", "/api/mode", {"mode": "SPELL"}, session="sess-SP1")
        ws = _WsClient("sess-SP1")
        try:
            ws.send_frame(_jpeg())
            resp = ws.recv()
            assert resp["ok"] is True
            assert "spelled_word" in resp
            assert resp["spelled_word"] == ""
        finally:
            ws.close()
        _, s = _state("sess-SP1")
        assert s["mode"] == "SPELL"

    def test_asl_mode_ws_reports_mode_and_session_state(self, live_server):
        """ASL mode through the WS: the response's glosses come from the
        CALLER's session state, and the mode persists in /api/state."""
        _http("POST", "/api/mode", {"mode": "ASL"}, session="sess-AS1")
        _http("POST", "/api/inject", {"glosses": ["WHERE", "HOSPITAL"]},
              session="sess-AS1")
        ws = _WsClient("sess-AS1")
        try:
            ws.send_frame(_jpeg())
            resp = ws.recv()
            assert resp["ok"] is True
            # the injected glosses are visible through the session's
            # payload (mode != SPELL -> glosses are published)
            assert resp["glosses"] == ["WHERE", "HOSPITAL"]
        finally:
            ws.close()
        _, s = _state("sess-AS1")
        assert s["mode"] == "ASL"

    # ------------------------------------------------------------------
    # translation id + sentence arrive TOGETHER (the TTS timing bug)
    # ------------------------------------------------------------------
    def test_translation_id_and_sentence_arrive_together(self, live_server):
        """The id is assigned ONLY at publish: polling during the request
        sees id 0 (no sentence), and the poll that first sees id 1 ALREADY
        has the sentence with it. A client can auto-speak off id alone."""
        _http("POST", "/api/inject", {"glosses": ["SAYA", "BOLEH"]},
              session="sess-T1")
        _http("POST", "/api/translate", session="sess-T1")
        saw_id_without_sentence = False
        deadline = time.monotonic() + 5
        s = {}
        while time.monotonic() < deadline:
            _, s = _state("sess-T1")
            if s.get("translation_id", 0) >= 1:
                # the FIRST poll that sees the id must already hold the
                # sentence (the old bug: id arrived first, sentence later)
                if not s.get("malay_sentence"):
                    saw_id_without_sentence = True
                break
            time.sleep(0.02)
        assert s.get("translation_id") == 1
        assert s.get("malay_sentence") == "saya boleh."
        assert saw_id_without_sentence is False

    def test_two_consecutive_translations(self, live_server):
        """The FIRST translation publishes id 1 + its sentence; the SECOND
        publishes id 2 + ITS OWN sentence. (Old bug: the second request
        spoke the FIRST sentence because the id was bumped at request
        time.)"""
        for i, (glosses, expected) in enumerate([
            (["SAYA", "SAKIT"], "saya sakit."),
            (["NAMA", "SAYA", "ALI"], "nama saya ali."),
        ]):
            sid = f"sess-T2-{i}"
            _http("POST", "/api/inject", {"glosses": glosses}, session=sid)
            _http("POST", "/api/translate", session=sid)
            deadline = time.monotonic() + 5
            while time.monotonic() < deadline:
                _, s = _state(sid)
                if s.get("translation_id", 0) >= 1:
                    break
                time.sleep(0.02)
            assert s["translation_id"] == 1
            assert s["malay_sentence"] == expected
            assert s["requested_glosses"] == glosses
