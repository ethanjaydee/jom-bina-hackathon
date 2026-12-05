"""Tests for translator.py (ILMU GLM 5.3 Flash integration) and its
non-blocking wiring into demo.py's SentenceBuilder completion path.

All HTTP is mocked; nothing here touches the network.
"""
import queue
import threading
import time
import unittest.mock as mock

import pytest

import translator


def api_response(text):
    """A minimal ILMU chat-completions JSON payload."""
    return {"choices": [{"message": {"content": text}}]}


@pytest.fixture
def with_key(monkeypatch):
    monkeypatch.setattr(translator, "ILMU_API_KEY", "test-key-123")


@pytest.fixture
def no_key(monkeypatch):
    monkeypatch.setattr(translator, "ILMU_API_KEY", "")


class FakeClient:
    """Stand-in for httpx.Client whose .post returns a canned response.
    NOTE: .post takes the payload as `json` (translator._post calls
    client.post(url, json=..., headers=...) - httpx's post(url, json=...) form)."""

    last_payload = None

    def __init__(self, response=None, raise_exc=None, transport=None):
        self._response = response
        self._raise = raise_exc

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def post(self, url, json=None, headers=None):
        FakeClient.last_payload = {"url": url, "json": json, "headers": headers}
        if self._raise:
            raise self._raise
        return self._response


class FakeResponse:
    def __init__(self, data, status=200):
        self._data, self.status_code = data, status

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError(f"HTTP {self.status_code}")

    def json(self):
        return self._data


# ---------------------------------------------------------------------------
# offline_fallback()
# ---------------------------------------------------------------------------
class TestOfflineFallback:
    def test_plain_statement(self):
        assert translator.offline_fallback(["SAYA", "SAKIT", "KEPALA", "DEMAM"]) \
            == "saya sakit kepala demam."

    def test_question_word_moves_front(self):
        assert translator.offline_fallback(["NAMA", "ANDA", "APA"]) == "apa nama anda?"

    def test_empty_list(self):
        assert translator.offline_fallback([]) == ""

    def test_none_and_garbage(self):
        assert translator.offline_fallback(None) == ""
        assert translator.offline_fallback(["", "  "]) == ""
        assert translator.offline_fallback(["nasi_lemak"]) == "nasi lemak."

    def test_never_raises(self):
        translator.offline_fallback([123, None, "OK"])


# ---------------------------------------------------------------------------
# translate(): successful API path
# ---------------------------------------------------------------------------
class TestTranslateSuccess:
    def test_happy_path(self, with_key, monkeypatch):
        resp = FakeResponse(api_response("Saya mengalami sakit kepala dan demam."))
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client", lambda timeout: FakeClient(resp))
        out = translator.translate(["SAYA", "SAKIT", "KEPALA", "DEMAM"])
        assert out == "Saya mengalami sakit kepala dan demam."
        sent = FakeClient.last_payload
        assert sent["url"] == translator.ILMU_URL
        assert sent["json"]["model"] == "ilmu-glm-5.3-flash"
        assert sent["json"]["temperature"] == 0.2
        assert sent["json"]["max_tokens"] == 512   # reasoning tokens + sentence must fit
        assert sent["headers"]["Authorization"] == "Bearer test-key-123"
        sys_msg = sent["json"]["messages"][0]["content"]
        assert "Bahasa Isyarat Malaysia" in sys_msg
        assert sent["json"]["messages"][1]["content"] == "SAYA SAKIT KEPALA DEMAM"

    def test_strips_quotes_and_labels(self, with_key, monkeypatch):
        resp = FakeResponse(api_response('"Ayat: Saya sakit kepala."'))
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client", lambda timeout: FakeClient(resp))
        assert translator.translate(["SAYA", "SAKIT", "KEPALA"]) == "Saya sakit kepala."

    def test_empty_model_output_falls_back(self, with_key, monkeypatch):
        resp = FakeResponse(api_response(""))
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client", lambda timeout: FakeClient(resp))
        out = translator.translate(["SAYA", "SUKA", "MAKAN"])
        assert out == "saya suka makan."

    def test_empty_gloss_list_skips_api(self, with_key):
        # no HTTP mock needed: must not attempt any request
        assert translator.translate([]) == ""


# ---------------------------------------------------------------------------
# translate(): failure modes -> offline fallback, never raises
# ---------------------------------------------------------------------------
class TestTranslateFailures:
    def _run(self, monkeypatch, exc=None, resp=None):
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client",
                            lambda timeout: FakeClient(resp, raise_exc=exc))
        return translator.translate(["SAYA", "SAKIT", "KEPALA", "DEMAM"])

    def test_timeout(self, with_key, monkeypatch):
        import httpx as _hx
        out = self._run(monkeypatch, exc=_hx.TimeoutException("timed out"))
        assert out == "saya sakit kepala demam."

    def test_http_500(self, with_key, monkeypatch):
        out = self._run(monkeypatch, exc=RuntimeError("HTTP 500"))
        assert out == "saya sakit kepala demam."

    def test_http_500_via_raise_for_status(self, with_key, monkeypatch):
        resp = FakeResponse({"error": "server error"}, status=500)
        out = self._run(monkeypatch, resp=resp)
        assert out == "saya sakit kepala demam."

    def test_malformed_json(self, with_key, monkeypatch):
        resp = FakeResponse({"no_choices_here": True})
        out = self._run(monkeypatch, resp=resp)
        assert out == "saya sakit kepala demam."

    def test_missing_api_key(self, no_key, monkeypatch):
        # even with a working "API", no key -> immediate fallback
        resp = FakeResponse(api_response("Saya sakit kepala."))
        out = self._run(monkeypatch, resp=resp)
        assert out == "saya sakit kepala demam."

    def test_no_http_client_installed(self, with_key, monkeypatch):
        monkeypatch.setattr(translator, "_HTTP", None)
        out = translator.translate(["SAYA", "SUKA"])
        assert out == "saya suka."


# ---------------------------------------------------------------------------
# demo.SentenceTranslator: non-blocking integration
# ---------------------------------------------------------------------------
class TestSentenceTranslator:
    def test_submit_returns_immediately(self, with_key, monkeypatch):
        import demo

        # a translation "API" that blocks for 2s if it ran on the main thread
        slow = FakeClient(FakeResponse(api_response("Saya sakit kepala.")))

        def slow_client(timeout):
            time.sleep(0.5)
            return slow

        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client", slow_client)

        st = demo.SentenceTranslator(speaker=None, enabled=True)
        t0 = time.perf_counter()
        st.submit(["SAYA", "SAKIT", "KEPALA"])
        elapsed = time.perf_counter() - t0
        assert elapsed < 0.1                       # must not block the frame loop
        assert st.glosses == "SAYA SAKIT KEPALA"
        assert st.sentence == "Menterjemah..."

        # background thread finishes within a generous timeout
        deadline = time.perf_counter() + 5
        while st.sentence == "Menterjemah..." and time.perf_counter() < deadline:
            time.sleep(0.02)
        assert st.sentence == "Saya sakit kepala."

    def test_duplicate_submission_ignored_while_busy(self, monkeypatch):
        import demo
        release = threading.Event()
        calls = []

        class BlockingClient:
            def __init__(self, timeout):
                pass

            def __enter__(self):
                return self

            def __exit__(self, *a):
                return False

            def post(self, url, json=None, headers=None):
                calls.append(json["messages"][1]["content"])
                release.wait(2)
                return FakeResponse(api_response("A."))

        monkeypatch.setattr(translator, "ILMU_API_KEY", "k")
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client", BlockingClient)

        st = demo.SentenceTranslator(speaker=None, enabled=True)
        st.submit(["SAYA", "SUKA"])
        time.sleep(0.05)
        st.submit(["SAYA", "SUKA"])                # duplicate while in flight
        st.submit(["AYAM", "MAKAN"])               # different, also skipped
        release.set()
        deadline = time.perf_counter() + 5
        while (st._busy or st.sentence in ("Menterjemah...", "")) and time.perf_counter() < deadline:
            time.sleep(0.02)
        assert len(calls) == 1                     # exactly one HTTP request
        # "A." reflects none of the gloss meanings (SAYA SUKA) -> the output
        # guard rejects it and the offline template is used instead
        assert st.sentence == "saya suka."

    def test_disabled_mode(self):
        import demo
        st = demo.SentenceTranslator(speaker=None, enabled=False)
        st.submit(["SAYA", "SUKA"])
        assert st.glosses == "SAYA SUKA"
        assert st.sentence == ""                   # no Menterjemah... state

    def test_empty_submit_is_noop(self):
        import demo
        st = demo.SentenceTranslator(speaker=None, enabled=True)
        st.submit([])
        st.submit(None)
        assert st.glosses == "" and st.sentence == ""

    def test_sentencebuilder_completion_feeds_translator(self, with_key, monkeypatch):
        """Integration: SentenceBuilder.check() finalizes a sequence exactly as in
        demo.main(); the resulting word list is what gets translated."""
        import demo
        resp = FakeResponse(api_response("Saya mengalami sakit kepala."))
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client", lambda timeout: FakeClient(resp))

        b = demo.SentenceBuilder()
        b.add([("saya", 0.9)], now=100.0)
        b.add([("sakit", 0.8)], now=100.5)
        b.add([("kepala", 0.7)], now=101.0)
        done = b.check(101.0 + demo.SENTENCE_PAUSE + 0.01, busy=False)
        assert done is not None

        st = demo.SentenceTranslator(speaker=None, enabled=True)
        st.submit([s[0][0] for s in done])
        deadline = time.perf_counter() + 5
        while st.sentence == "Menterjemah..." and time.perf_counter() < deadline:
            time.sleep(0.02)
        assert st.sentence == "Saya mengalami sakit kepala."


# ---------------------------------------------------------------------------
# Output guard: hallucination / overlong / multi-sentence replies -> fallback
# ---------------------------------------------------------------------------
class TestOutputGuard:
    def _translate(self, monkeypatch, reply, glosses, source_lang="bim"):
        monkeypatch.setattr(translator, "ILMU_API_KEY", "k")
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        resp = FakeResponse(api_response(reply))
        monkeypatch.setattr(translator.httpx, "Client",
                            lambda timeout: FakeClient(resp))
        return translator.translate(glosses, source_lang=source_lang)

    def test_hallucinated_extra_words_fall_back(self, monkeypatch):
        # adds a place + a fact + a second sentence: none of it is in the glosses
        out = self._translate(monkeypatch,
                              "Saya tinggal di Kuala Lumpur dan suka makan. "
                              "Sila beritahu saya jika anda perlukan bantuan.",
                              ["SAYA", "NAMA", "ALI"])
        assert out == "saya nama ali."          # offline template, marked fallback

    def test_overlong_reply_falls_back(self, monkeypatch):
        out = self._translate(monkeypatch, "Saya " + "sangat " * 40 + "sakit.",
                              ["SAYA", "SAKIT"])
        assert out == "saya sakit."

    def test_multiple_sentences_fall_back(self, monkeypatch):
        out = self._translate(monkeypatch,
                              "Nama saya Ali. Apa khabar semua?",
                              ["SAYA", "NAMA", "ALI"])
        # _clean keeps the first sentence; the guard then rejects it for a
        # follow-up ("Apa khabar semua?" is NEW content) -> offline template
        assert out == "saya nama ali."

    def test_reasonable_reply_passes(self, monkeypatch):
        out = self._translate(monkeypatch, "Nama saya Ali.",
                              ["SAYA", "NAMA", "ALI"])
        assert out == "Nama saya Ali."

    def test_function_words_allowed(self, monkeypatch):
        # grammatical glue is allowed; content stays within the glosses
        out = self._translate(monkeypatch, "Sakit kepala saya adalah teruk.",
                              ["SAYA", "SAKIT", "KEPALA"])
        assert out == "Sakit kepala saya adalah teruk."

    def test_clean_drops_follow_up_text(self, monkeypatch):
        # one sentence + trailing explanation: the raw guard rejects the
        # reply (a second sentence is follow-up text) -> offline fallback
        out = self._translate(monkeypatch,
                              "Saya sakit kepala. Terjemahan ini dalam Bahasa Melayu.",
                              ["SAYA", "SAKIT", "KEPALA"])
        assert out == "saya sakit kepala."

    def test_prompt_forbids_new_content_words(self, monkeypatch):
        captured = {}

        class CaptureClient(FakeClient):
            def post(self, url, json=None, headers=None):
                captured.update(json or {})
                return FakeResponse(api_response("Saya sakit."))

        monkeypatch.setattr(translator, "ILMU_API_KEY", "k")
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client",
                            lambda timeout: CaptureClient(None))
        translator.translate(["SAYA", "SAKIT"])
        sys = captured["messages"][0]["content"]
        assert "DILARANG" in sys or "hanya" in sys.lower()

    def test_asl_source_lang_is_respected(self, monkeypatch):
        captured = {}

        class CaptureClient(FakeClient):
            def post(self, url, json=None, headers=None):
                captured.update(json or {})
                return FakeResponse(api_response("Hospital di mana?"))

        monkeypatch.setattr(translator, "ILMU_API_KEY", "k")
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client",
                            lambda timeout: CaptureClient(None))
        out = translator.translate(["WHERE", "HOSPITAL"], source_lang="asl")
        assert out == "Hospital di mana?"
        sys_msg = captured["messages"][0]["content"]
        assert "ASL" in sys_msg                       # the ASL-aware prompt
        assert captured["messages"][1]["content"] == "WHERE HOSPITAL"

    def test_temperature_is_low(self, monkeypatch):
        captured = {}

        class CaptureClient(FakeClient):
            def post(self, url, json=None, headers=None):
                captured.update(json or {})
                return FakeResponse(api_response("Saya sakit."))

        monkeypatch.setattr(translator, "ILMU_API_KEY", "k")
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client",
                            lambda timeout: CaptureClient(None))
        translator.translate(["SAYA", "SAKIT"])
        assert 0 <= captured["temperature"] <= 0.2


# ---------------------------------------------------------------------------
# _run_translation: session snapshot -> ILMU request (server integration)
# ---------------------------------------------------------------------------
class TestRunTranslationRequest:
    def _session(self):
        import server
        return server.Session("sess-t1", None, server.AppState())

    def test_request_contains_exactly_the_snapshot_glosses(self, monkeypatch):
        import server
        captured = {}
        resp = FakeResponse(api_response("Nama saya Ali."))

        class CaptureClient(FakeClient):
            def post(self, url, json=None, headers=None):
                captured.update(json or {})
                return resp

        monkeypatch.setattr(translator, "ILMU_API_KEY", "k")
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client",
                            lambda timeout: CaptureClient(None))
        session = self._session()
        session.state.glosses = ["SAYA", "NAMA", "ALI"]
        assert server._run_translation(["SAYA", "NAMA", "ALI"],
                                       session=session) is True
        # the request carries EXACTLY the three snapshot words - no history,
        # no other fields, no previous sentences
        assert captured["messages"][1]["content"] == "SAYA NAMA ALI"
        assert session.state.malay_sentence == "Nama saya Ali."
        assert session.state.glosses == []          # snapshot removed

    def test_empty_gloss_list_makes_no_ilmu_call(self, monkeypatch):
        import server
        calls = []

        class SpyClient(FakeClient):
            def post(self, url, json=None, headers=None):
                calls.append(json)
                return FakeResponse(api_response("x."))

        monkeypatch.setattr(translator, "ILMU_API_KEY", "k")
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client",
                            lambda timeout: SpyClient(None))
        session = self._session()
        session.state.glosses = ["SAYA"]
        assert server._run_translation([], session=session) is False
        assert calls == []                           # never called with an empty list
        assert session.state.malay_sentence == ""    # nothing published

    def test_words_registered_in_flight_do_not_leak_into_request(self, monkeypatch):
        import server
        import threading as _th
        started = _th.Event()
        release = _th.Event()
        captured = {}

        class BlockingClient(FakeClient):
            def post(self, url, json=None, headers=None):
                started.set()
                release.wait(5)
                captured.update(json or {})
                return FakeResponse(api_response("Saya sakit."))

        monkeypatch.setattr(translator, "ILMU_API_KEY", "k")
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client",
                            lambda timeout: BlockingClient(None))
        session = self._session()
        session.state.glosses = ["SAYA", "SAKIT"]
        t = _th.Thread(target=server._run_translation,
                       args=(["SAYA", "SAKIT"],),
                       kwargs={"session": session}, daemon=True)
        t.start()
        assert started.wait(2)
        # new words land WHILE the request is in flight...
        session.state.glosses.append("KEPALA")
        release.set()
        t.join(5)
        # ...but the request that went out held only the snapshot
        assert captured["messages"][1]["content"] == "SAYA SAKIT"
        # and the newer word survives the publish
        assert session.state.glosses == ["KEPALA"]

    def test_translation_id_arrives_with_sentence_never_before(self, monkeypatch):
        import server
        import threading as _th
        release = _th.Event()
        started = _th.Event()

        class BlockingClient(FakeClient):
            def post(self, url, json=None, headers=None):
                started.set()
                release.wait(5)
                return FakeResponse(api_response("Saya sakit."))

        monkeypatch.setattr(translator, "ILMU_API_KEY", "k")
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client",
                            lambda timeout: BlockingClient(None))
        session = self._session()
        session.state.glosses = ["SAYA", "SAKIT"]
        t = _th.Thread(target=server._run_translation,
                       args=(["SAYA", "SAKIT"],),
                       kwargs={"session": session}, daemon=True)
        t.start()
        assert started.wait(2)
        # WHILE the request is in flight: id must still be 0 (old bug: the id
        # was bumped at request time, so /api/state showed a new id with no
        # sentence - the frontend marked it seen and stayed silent)
        with session.state.lock:
            assert session.state.translation_id == 0
            assert session.state.malay_sentence == ""
        release.set()
        t.join(5)
        # after publish: id and sentence are there TOGETHER
        with session.state.lock:
            assert session.state.translation_id == 1
            assert session.state.malay_sentence == "Saya sakit."

    def test_debug_fields_carry_exact_glosses_and_reply(self, monkeypatch):
        import server
        resp = FakeResponse(api_response("Saya sakit."))
        monkeypatch.setattr(translator, "ILMU_API_KEY", "k")
        monkeypatch.setattr(translator, "_HTTP", "httpx")
        monkeypatch.setattr(translator.httpx, "Client",
                            lambda timeout: FakeClient(resp))
        session = self._session()
        session.state.glosses = ["SAYA", "SAKIT"]
        server._run_translation(["SAYA", "SAKIT"], session=session)
        snap = server._snapshot(session.state)
        assert snap["requested_glosses"] == ["SAYA", "SAKIT"]
        assert snap["translation_reply"] == "Saya sakit."

    def test_offline_fallback_publishes_id_together_too(self, monkeypatch):
        import server
        monkeypatch.setattr(translator, "ILMU_API_KEY", "")
        session = self._session()
        session.state.glosses = ["SAYA", "NAMA", "ALI"]
        assert server._run_translation(["SAYA", "NAMA", "ALI"],
                                       session=session) is True
        with session.state.lock:
            assert session.state.translation_id == 1
            assert session.state.malay_sentence == "saya nama ali."
            assert session.state.translation_source == "fallback"


# ---------------------------------------------------------------------------
# Speaker.synthesize: sentence TTS (mocked edge-tts)
# ---------------------------------------------------------------------------
class TestSpeakerSynthesize:
    def test_synthesize_success(self, tmp_path):
        import demo
        import edge_tts

        class FakeCommunicate:
            def __init__(self, text, voice, rate):
                self.text = text

            async def save(self, path):
                with open(path, "wb") as f:
                    f.write(b"mp3")

        with mock.patch.object(edge_tts, "Communicate",
                               lambda text, voice, rate: FakeCommunicate(text, voice, rate)):
            sp = demo.Speaker.__new__(demo.Speaker)
            out = sp.synthesize("Saya sakit kepala.", cache_dir=tmp_path)
        assert out is not None and out.exists()
        assert out.read_bytes() == b"mp3"
        # second call is served from cache (no re-synthesis)
        with mock.patch.object(edge_tts, "Communicate",
                               lambda *a, **k: pytest.fail("should not be called")):
            out2 = sp.synthesize("Saya sakit kepala.", cache_dir=tmp_path)
        assert out2 == out

    def test_synthesize_offline_returns_none(self, tmp_path):
        import demo
        import edge_tts

        class FailingCommunicate:
            def __init__(self, *a):
                pass

            async def save(self, path):
                raise RuntimeError("no network")

        with mock.patch.object(edge_tts, "Communicate", lambda *a, **k: FailingCommunicate()):
            sp = demo.Speaker.__new__(demo.Speaker)
            out = sp.synthesize("Ayat.", cache_dir=tmp_path)
        assert out is None
        assert not list(tmp_path.glob("*.mp3"))     # partial file cleaned up

    def test_synthesize_empty_sentence(self, tmp_path):
        import demo
        sp = demo.Speaker.__new__(demo.Speaker)
        assert sp.synthesize("", cache_dir=tmp_path) is None

    def _idle_speaker(self, tmp_path):
        """A Speaker with a real queue but no player thread consuming it."""
        import demo
        sp = demo.Speaker.__new__(demo.Speaker)
        sp.folder = tmp_path
        sp.q = queue.Queue()
        sp.ok = True
        return sp

    def test_speak_falls_back_to_word_clips(self, tmp_path):
        """When synthesis is unavailable, _speak queues the per-word clips."""
        import demo
        (tmp_path / "saya.mp3").write_bytes(b"x")
        (tmp_path / "suka.mp3").write_bytes(b"x")
        sp = self._idle_speaker(tmp_path)

        st = demo.SentenceTranslator(speaker=sp, enabled=True)
        with mock.patch.object(sp, "synthesize", return_value=None):
            st._speak(["saya", "suka"], "saya suka")
        assert sp.q.qsize() == 2                   # one clip per word
        while sp.q.qsize():
            sp.q.get_nowait()

    def test_speak_uses_synthesized_file(self, tmp_path):
        import demo
        sp = self._idle_speaker(tmp_path)
        audio = tmp_path / "sent.mp3"
        audio.write_bytes(b"y")

        st = demo.SentenceTranslator(speaker=sp, enabled=True)
        with mock.patch.object(sp, "synthesize", return_value=audio):
            st._speak(["saya"], "Saya sakit kepala.")
        assert sp.q.qsize() == 1
        assert sp.q.get_nowait() == str(audio.resolve())
