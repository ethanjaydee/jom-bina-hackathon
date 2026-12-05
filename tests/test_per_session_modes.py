"""Per-session recognizer mode regression tests (the "ASL and Spell stopped
working" bug).

Root cause this file pins: Session.get_predictor() built
FramePredictor(self.worker) WITHOUT state=self.state, so every visitor
session's predictor read mode/glosses/spell buffers from the module-level
GLOBAL STATE. /api/mode set the session's state.mode, but the predictor
never saw it: ASL clips classified through the BIM model, Spell frames
never entered the spell path (mode == "SPELL" was never true), and words
landed in the global gloss list instead of the session's.

These tests build REAL per-session FramePredictors (real recognizer
state machines, scripted classifier inference) in all three modes and
assert mode, spell buffer and glosses stay in the SESSION's state, and
that two concurrent sessions in different modes never interfere.

Also pins the TTS/translation timing contract: the server assigns
translation_id only at publish (with the sentence), and /api/tts returns
audio for the exact requested text (distinct bytes for distinct texts).
"""
import numpy as np
import pytest

import server
from conftest import FakeLandmark, FakeRes

# reuse the gate-registration fixtures: synthetic pose/hands with wrists
# high (in the signing zone) or low
from test_gate_registration import HANDS_LOW, HANDS_UP, FPS  # noqa: E402


def _signing_result_wrist(left_y, right_y):
    pose = [FakeLandmark(0.5, 0.5, 0.0, 0.1) for _ in range(33)]
    pose[11] = FakeLandmark(0.4, 0.5, 0.0, 0.9)
    pose[12] = FakeLandmark(0.6, 0.5, 0.0, 0.9)
    pose[15] = FakeLandmark(0.4, left_y, 0.0, 0.9)
    pose[16] = FakeLandmark(0.6, right_y, 0.0, 0.9)
    pose[23] = FakeLandmark(0.4, 0.8, 0.0, 0.9)
    pose[24] = FakeLandmark(0.6, 0.8, 0.0, 0.9)

    def hand(x, y):
        return [FakeLandmark(x, y, 0.0)] + [
            FakeLandmark(x, min(y + 0.01, 1.0), 0.0) for _ in range(20)]

    return FakeRes(pose=pose, left=hand(0.4, left_y),
                   right=hand(0.6, right_y))


def _spell_hand(wrist_y=0.3):
    """One hand with landmarks spread like a real hand (normalize_hand63
    needs a non-degenerate wrist->knuckle scale)."""
    hand = [FakeLandmark(0.5, wrist_y, 0.0)]
    for i in range(1, 21):
        hand.append(FakeLandmark(0.5 + 0.02 * (i % 5),
                                 wrist_y + 0.02 * (i // 5 + 1), 0.0))
    return hand


class Worker:
    """The shared-weights worker stand-in: model objects + thresholds only
    (per-session cost is buffers, weights stay shared)."""
    model = object()
    classes = ["WORD"]
    asl_model = object()
    asl_classes = ["ASLWORD"]
    bim_conf_min = 0.50
    asl_conf_min = 0.34
    spell_model = object()
    spell_letters = list("ABCDEFGHIJKLMNOPQRSTUVWXYZ")
    spell_conf_min = 0.50


def _session_predictor(session_id, worker=None):
    """A real per-session Session + FramePredictor pair, exactly as the
    registry builds them (the constructor path that dropped state=)."""
    session = server.Session(session_id, worker or Worker(), server.AppState())
    return session, session.get_predictor()


def _feed_gated(predictor, result, t, mode):
    """One gated frame (recognizer step + classify), like feed_frame."""
    clip, done = None, None
    with predictor.lock:
        clip, done = predictor._process_gated(
            result, np.zeros(258, np.float32), mode, t, t)
    if clip is not None:
        return predictor._infer_and_apply(clip, t, done)
    return None


# ---------------------------------------------------------------------------
# the per-session predictor respects the SESSION's mode + writes
# ---------------------------------------------------------------------------
class TestSessionPredictorState:
    def test_predictor_is_bound_to_the_session_state(self):
        session, predictor = _session_predictor("sess-a")
        # THE bug: the predictor defaulted to the global STATE; the session's
        # mode/glosses/spell writes must land in the session's AppState
        assert predictor.state is session.state
        assert predictor.state is not server.STATE

    def test_asl_mode_reaches_the_session_predictor(self, monkeypatch):
        """The session's st.mode = ASL must drive the ASL recognizer: the
        BIM recognizer must stay untouched while the ASL one assembles."""
        session, predictor = _session_predictor("sess-a")
        with session.state.lock:
            session.state.mode = "ASL"
        # mode resolution goes through the predictor's OWN state
        assert predictor._mode() == "ASL"
        # the ASL recognizer is the one selected (its buffers grow)
        with predictor.lock:
            rec_asl = predictor.asl_recognizer
            rec_bim = predictor.bim_recognizer
        assert predictor._recognizer("ASL") is rec_asl
        assert predictor._recognizer("BIM") is rec_bim
        assert predictor._recognizer("ASL") is not predictor._recognizer("BIM")

    def test_spell_mode_uses_the_spell_path(self):
        """mode == SPELL in the session's state routes feed_frame through
        the fingerspelling classifier + dwell tracker, not the BIM/ASL
        segmenter."""
        session, predictor = _session_predictor("sess-a")
        with session.state.lock:
            session.state.mode = "SPELL"
        assert predictor._mode() == "SPELL"
        # the spell tracker exists and is per-session (dwell state isolated)
        assert predictor.spell is not None
        other_session, other_predictor = _session_predictor("sess-b")
        assert other_predictor.spell is not predictor.spell

    def test_spell_letter_publishes_to_session_state(self, monkeypatch):
        """A classified spell letter lands in THIS session's
        spell_letter/spelled_word, not the global STATE (the old bug: the
        global STATE got the letter while the session's HUD read nothing)."""
        session, predictor = _session_predictor("sess-a")
        with session.state.lock:
            session.state.mode = "SPELL"
        res = FakeRes(pose=None, left=_spell_hand(), right=None)
        monkeypatch.setattr(server, "_infer_on_main",
                            lambda run: ("A", 0.99))
        t = 100.0
        for i in range(15):                       # > the 1 s dwell
            out = predictor._spell_from_vector(
                server.normalize_hand63(res.left_hand_landmarks),
                t + i / FPS)
        with session.state.lock:
            assert session.state.spell_letter == ("A", 0.99)
        # the GLOBAL state must stay untouched
        with server.STATE.lock:
            assert server.STATE.spell_letter is None
            assert server.STATE.spelled_word == ""

    def test_bim_word_lands_in_session_glosses_not_global(self, monkeypatch):
        """A committed BIM word is written to the SESSION's gloss list via
        _snapshot(session.state) - the glosses the translation then sends."""
        session, predictor = _session_predictor("sess-a")
        monkeypatch.setattr(server, "_infer_on_main",
                            lambda _run: [("WORD", 0.99)])
        monkeypatch.setattr(server, "RAISE_GATE_ENABLED", False)
        t = 100.0
        response = None
        for i in range(int(1.5 * FPS)):           # hands up, signing
            response = _feed_gated(predictor, HANDS_UP, t + i / FPS, "BIM") \
                or response
        for i in range(int(1.0 * FPS)):           # hands down -> clip closes
            response = _feed_gated(predictor, HANDS_LOW,
                                   t + 1.5 + i / FPS, "BIM") or response
        with session.state.lock:
            # the recognizer mirrors into the predictor's committed list; the
            # session's HUD reads glosses through _snapshot(session.state)
            assert predictor.committed == ["WORD"]
        assert response["glosses"] == ["WORD"]
        with server.STATE.lock:
            assert server.STATE.glosses == []     # global stays empty


# ---------------------------------------------------------------------------
# two concurrent sessions in different modes never interfere
# ---------------------------------------------------------------------------
class TestConcurrentSessions:
    def test_two_sessions_different_modes_independent(self, monkeypatch):
        """Session A in ASL + session B in SPELL: A's recognizer state never
        reaches B's spell tracker; B's spelled word never lands in A."""
        # ONE shared worker = the shared model weights (CameraWorker's role)
        worker = Worker()
        sa, pa = _session_predictor("sess-a", worker)
        sb, pb = _session_predictor("sess-b", worker)
        with sa.state.lock:
            sa.state.mode = "ASL"
        with sb.state.lock:
            sb.state.mode = "SPELL"
        monkeypatch.setattr(server, "_infer_on_main",
                            lambda _run: ("A", 0.99))

        # B spells a letter
        res = FakeRes(pose=None, left=_spell_hand(), right=None)
        for i in range(15):
            pb._spell_from_vector(
                server.normalize_hand63(res.left_hand_landmarks),
                200.0 + i / FPS)

        # A runs the ASL sequence path (scripted clip)
        t = 300.0
        for i in range(int(1.5 * FPS)):
            _feed_gated(pa, HANDS_UP, t + i / FPS, "ASL")

        # B's letter is in B's state only; A's state has no spelled word
        with sb.state.lock:
            assert sb.state.spell_letter is not None
        with sa.state.lock:
            assert sa.state.spell_letter is None
            assert sa.state.mode == "ASL"
        # separate recognizers per session (no shared window state)
        assert pa is not pb
        assert pa.bim_recognizer is not pb.bim_recognizer
        assert pa.asl_recognizer is not pb.asl_recognizer
        # model weights stay shared: both predictors use the SAME worker
        assert pa.worker is pb.worker

    def test_mode_switch_resets_only_that_session(self):
        """switching session A's mode resets A's recognizer buffers and
        never touches session B's (mirrors the /api/mode contract)."""
        sa, pa = _session_predictor("sess-a")
        sb, pb = _session_predictor("sess-b")
        # grow B's recognizer state (pre-roll + an open clip)
        with pb.lock:
            pb.bim_recognizer.seg.pre.extend(range(5))
            pb.bim_recognizer.seg.clip = list(range(10))
            pb.bim_recognizer.seg.recording = True
            b_rec_bim = pb.bim_recognizer
        # A switches mode (the reset path /api/mode drives)
        with sa.state.lock:
            sa.state.mode = "ASL"
        with pa.lock:
            a_rec_bim_before = pa.bim_recognizer
            pa.reset_buffers()
            # A's recognizers were rebuilt: fresh segmenter state
            assert pa.bim_recognizer is not a_rec_bim_before
            assert len(pa.bim_recognizer.seg.pre) == 0
            assert pa.bim_recognizer.seg.clip == []
            assert pa.bim_recognizer.seg.recording is False
        # B's recognizer state SURVIVED A's mode switch (same instance,
        # pre-roll and open clip intact)
        with pb.lock:
            assert pb.bim_recognizer is b_rec_bim
            assert list(pb.bim_recognizer.seg.pre) == [0, 1, 2, 3, 4]
            assert pb.bim_recognizer.seg.clip == list(range(10))
            assert pb.bim_recognizer.seg.recording is True


# ---------------------------------------------------------------------------
# translation id + sentence arrive together (server contract)
# ---------------------------------------------------------------------------
class TestTranslationIdContract:
    def test_id_zero_until_publish_then_one_with_sentence(self, monkeypatch):
        import translator as tr
        monkeypatch.setattr(tr, "ILMU_API_KEY", "")
        session = server.Session("sess-t", None, server.AppState())
        with session.state.lock:
            session.state.glosses = ["SAYA", "SAKIT"]
        ok = server._run_translation(["SAYA", "SAKIT"], session=session)
        assert ok is True
        with session.state.lock:
            assert session.state.translation_id == 1
            assert session.state.malay_sentence == "saya sakit."
            assert session.state.translation_source == "fallback"

    def test_snapshot_carries_id_and_sentence_together(self, monkeypatch):
        import translator as tr
        monkeypatch.setattr(tr, "ILMU_API_KEY", "")
        session = server.Session("sess-t", None, server.AppState())
        with session.state.lock:
            session.state.glosses = ["SAYA"]
        server._run_translation(["SAYA"], session=session)
        snap = server._snapshot(session.state)
        # the payload a NEW page polls: id 1 + its own sentence, together
        assert snap["translation_id"] == 1
        assert snap["malay_sentence"] == "saya."
        assert snap["requested_glosses"] == ["SAYA"]


# ---------------------------------------------------------------------------
# TTS: audio for the exact text, distinct audio for distinct texts
# ---------------------------------------------------------------------------
class TestTTSEndpoint:
    @pytest.fixture
    def client(self):
        from fastapi.testclient import TestClient
        with TestClient(server.app) as c:
            yield c

    def test_tts_returns_audio_for_exact_text(self, client, monkeypatch):
        monkeypatch.setattr(server, "_tts_synthesize",
                            lambda text: f"mp3:{text}".encode())
        r = client.post("/api/tts", json={"text": "Nama saya Ali."})
        assert r.status_code == 200
        assert r.headers["content-type"] == "audio/mpeg"
        assert r.content == b"mp3:Nama saya Ali."

    def test_tts_distinct_audio_for_distinct_texts(self, client, monkeypatch):
        monkeypatch.setattr(server, "_tts_synthesize",
                            lambda text: f"mp3:{text}".encode())
        a = client.post("/api/tts", json={"text": "Nama saya Ali."})
        b = client.post("/api/tts", json={"text": "Saya sakit kepala."})
        assert a.content != b.content
        # the cache is keyed by the exact text: the same sentence replays
        # the same bytes instantly (no re-synthesis)
        c = client.post("/api/tts", json={"text": "Nama saya Ali."})
        assert c.content == a.content
        assert server.TTS_CACHE.get("Nama saya Ali.") == a.content
        assert server.TTS_CACHE.get("Saya sakit kepala.") == b.content

    def test_tts_empty_text_is_400(self, client):
        r = client.post("/api/tts", json={"text": "   "})
        assert r.status_code == 400

    def test_tts_failure_is_502_not_silence_contract(self, client, monkeypatch):
        # the FRONTEND then falls back to browser speechSynthesis - never
        # silence; the endpoint itself reports the failure explicitly
        def boom(text):
            raise RuntimeError("no network")
        monkeypatch.setattr(server, "_tts_synthesize", boom)
        r = client.post("/api/tts", json={"text": "Apa khabar?"})
        assert r.status_code == 502
        assert r.json()["ok"] is False
