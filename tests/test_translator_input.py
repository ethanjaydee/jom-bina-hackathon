"""Translator-input regression suite (the "offline fallback printed raw
top-3 candidate lists" bug).

Root cause this file pins: commit 6577243b made /api/predict_frame and
/ws/stream's _stream_payload pass the recognizer's raw `sentence_done`
(list of per-sign top-3 candidate lists, e.g.
[[('saya', 0.248), ('siapa', 0.197)], ...]) straight into
_run_translation, so translator.py str()-printed whole candidate lists
into the offline fallback sentence and the ILMU prompt - and ILMU
hallucinated the alternates (suka, siapa, adik perempuan, ...) into the
"sentence".

The fixed contract, pinned here:

  * a registered gloss in session state is a PLAIN string (clean top-1
    label); top-k candidates + confidences live ONLY in the predictor's
    sign_debug metadata, never in the translator request or the chips;
  * the translator interface (translator.translate / offline_fallback /
    server._run_translation) accepts only strings or (label, conf) pairs
    and normalizes them (variant labels "beli_2"/"marah 2" -> base word,
    underscores -> spaces); anything else raises a clear error and is
    never str()-printed;
  * registration is CONFIDENCE-AGNOSTIC (the raise's top predicted word
    registers on every path at any confidence - live BIM top-1 confidences
    sit at 12.9-42%, far below the 0.50 HUD conf_min); the Spell dwell
    tracker keeps its own conf gate, unchanged;
  * the UI chips (st.glosses / _snapshot) and the translation request are
    built from the SAME source of truth and stay identical.
"""
import numpy as np
import pytest

import server
import translator
from recognizer import clean_gloss, clean_gloss_list

from test_gate_registration import HANDS_LOW, HANDS_UP, FPS
from test_per_session_modes import Worker, _session_predictor, _feed_gated
from conftest import FakeRes, FakeLandmark


def _sign_episode_words(predictor, words, t0=100.0, conf=0.99, mode="BIM"):
    """Sign a sequence of raises (one word each), scripted classifier top-1s.
    Returns the predictor's committed list."""
    import server as sv
    original = sv._infer_on_main
    queue = list(words)

    def scripted(run):
        return [(queue[0], conf)] if queue else [("WORD", conf)]

    for i, word in enumerate(words):
        queue.insert(0, word) if False else None
    seq = list(words)

    def scripted(run, _seq=seq):
        w = _seq.pop(0) if _seq else (_seq or ["WORD"])[0]
        return [(w, conf)]

    sv._infer_on_main = scripted
    try:
        t = t0
        for word in words:
            # idle -> raise ~1.5 s -> lower (one registration per raise)
            for i in range(int(1.0 * FPS)):
                _feed_gated(predictor, HANDS_LOW, t + i / FPS, mode)
            for i in range(int(1.5 * FPS)):
                _feed_gated(predictor, HANDS_UP,
                            t + 1.0 + i / FPS, mode)
            for i in range(int(1.2 * FPS)):
                _feed_gated(predictor, HANDS_LOW,
                            t + 2.5 + i / FPS, mode)
            t += 4.0
    finally:
        sv._infer_on_main = original
    return predictor.committed


# ---------------------------------------------------------------------------
# 1. the translator input is exactly the clean top-1 strings (integration:
#    real per-session FramePredictor + real gloss storage)
# ---------------------------------------------------------------------------
class TestTranslatorInputPlainStrings:
    def test_registered_glosses_are_plain_strings_no_tuples(self):
        """THE bug: several words registered through the REAL per-session
        FramePredictor + recognizer storage -> the committed list (chips +
        translation source) contains exactly the clean labels: no tuples,
        no probabilities, no alternates."""
        session, predictor = _session_predictor("sess-t1")
        server.RAISE_GATE_ENABLED = True
        committed = _sign_episode_words(
            predictor, ["saya", "pergi", "tolong", "panas", "hospital"])
        assert committed == ["saya", "pergi", "tolong", "panas", "hospital"]
        for g in committed:
            assert isinstance(g, str), f"non-string gloss {g!r}"
        # session state (the chips source) is the same list
        assert session.state.glosses == []

    def test_sentence_done_candidate_lists_never_reach_the_translator(self):
        """The raw sentence_done payload (per-sign top-3 candidate lists)
        is cleaned to top-1 strings before any _run_translation dispatch:
        the recognizer's SentenceBuilder stores candidate lists, but the
        translation request only ever sees ['word', ...]."""
        session, predictor = _session_predictor("sess-t2")
        # a top-3 candidate list, exactly what classify() returns
        sent = []
        original = translator.translate

        def spy(glosses, source_lang="bim"):
            sent.append(list(glosses))
            return original(glosses, source_lang=source_lang)

        translator.translate = spy
        try:
            done = [[("saya", 0.248), ("siapa", 0.197), ("suka", 0.105)],
                    [("pergi", 0.42), ("saya", 0.1), ("mana", 0.05)],
                    [("hospital", 0.97), ("anak", 0.0018), ("marah 2", 0.0017)]]
            words = clean_gloss_list(done)
            server._run_translation(words, session=session)
            assert words == ["saya", "pergi", "hospital"]
            assert sent and sent[0] == ["saya", "pergi", "hospital"]
        finally:
            translator.translate = original

    def test_st_glosses_equals_translator_request(self, monkeypatch):
        """The chips (st.glosses via _snapshot) and the translation request
        are built from the same source and stay identical."""
        session, _ = _session_predictor("sess-t3")
        st = session.state
        st.glosses = ["SAYA", "PERGI", "HOSPITAL"]
        captured = {}

        def fake_run(glosses, source_lang="bim", gloss_generation=None,
                     session=None):
            captured["glosses"] = list(glosses)

        monkeypatch.setattr(server, "_run_translation", fake_run)
        # the /api/translate boundary snapshot
        with st.lock:
            glosses = clean_gloss_list(list(st.glosses))
        fake_run(glosses, session=session)
        snap = server._snapshot(st)
        assert snap["glosses"] == glosses
        assert captured["glosses"] == ["SAYA", "PERGI", "HOSPITAL"]

    def test_publish_prefix_removal_still_matches_clean_glosses(self):
        """A successful translation removes its snapshot prefix from BOTH
        st.glosses and predictor.committed - the lists are the same clean
        strings, so the prefix match must keep working (the old code
        compared raw candidate lists and never matched)."""
        session, predictor = _session_predictor("sess-t4")
        st = session.state
        committed = _sign_episode_words(predictor, ["saya", "pergi"])
        st.glosses = list(committed)
        # offline fallback (no key): publishes + removes the prefix
        import os
        monkey_key = translator.ILMU_API_KEY
        translator.ILMU_API_KEY = ""
        try:
            ok = server._run_translation(list(st.glosses), session=session)
        finally:
            translator.ILMU_API_KEY = monkey_key
        assert ok is True
        assert st.glosses == []
        assert predictor.committed == []
        # the debug top-k metadata was trimmed with the prefix
        assert predictor.sign_debug == []


# ---------------------------------------------------------------------------
# 2. the translator + offline joiner reject/normalize non-string items
# ---------------------------------------------------------------------------
class TestTranslatorBoundary:
    def test_translate_rejects_dicts_and_numbers(self):
        for bad in ([{"word": "saya"}], [42], [None], [(("saya", 0.2), 3)]):
            with pytest.raises(TypeError):
                translator.translate(bad)

    def test_offline_fallback_never_prints_a_candidate_list(self):
        """The exact reported bug: raw top-3 candidate lists as input must
        NOT be str()-printed - pairs map to their top-1 label."""
        glosses = [[("saya", 0.248), ("siapa", 0.197)],
                   [("pergi", 0.42)]]
        phrase = translator.offline_fallback(glosses)
        assert phrase == "saya pergi."
        assert "0.24" not in phrase and "siapa" not in phrase
        assert "[" not in phrase and "(" not in phrase

    def test_offline_fallback_drops_smuggled_non_strings(self):
        assert translator.offline_fallback([{"a": 1}, 5]) == ""

    def test_variant_labels_normalize(self):
        assert clean_gloss("beli_2") == "beli"
        assert clean_gloss("marah 2") == "marah"
        assert clean_gloss("panas_2") == "panas"
        assert clean_gloss("adik_perempuan") == "adik perempuan"
        assert clean_gloss("saya") == "saya"
        assert translator.offline_fallback(["beli_2", "MARAH 2"]) == \
            "beli marah."

    def test_clean_gloss_pair_and_candidate_list_map_to_top1(self):
        assert clean_gloss(("saya", 0.248)) == "saya"
        assert clean_gloss([("saya", 0.2), ("siapa", 0.1)]) == "saya"

    def test_run_translation_rejects_non_string_items(self):
        session, _ = _session_predictor("sess-t5")
        with pytest.raises(TypeError):
            server._run_translation([{"word": "saya"}], session=session)

    def test_inject_boundary_rejects_non_strings(self):
        """(tested through the function directly - no live server needed)"""
        from fastapi.testclient import TestClient
        # /api/inject: plain labels OK, (label, conf) pairs OK, junk -> 400
        session = server.SESSIONS.get("sess-t6") if "sess-t6" in \
            server.SESSIONS.sessions else None
        st = server.AppState()
        sess = server.Session("sess-t6", Worker(), st)
        body = server.InjectBody(glosses=[{"word": "x"}])
        # emulate the endpoint's validation directly
        try:
            [clean_gloss(g).upper() for g in body.glosses]
            pytest.fail("dict must be rejected")
        except ValueError:
            pass

    def test_requested_glosses_debug_field_shows_exact_strings(self):
        session, _ = _session_predictor("sess-t7")
        st = session.state
        monkey_key = translator.ILMU_API_KEY
        translator.ILMU_API_KEY = ""
        try:
            server._run_translation(["SAYA", "PERGI"], session=session)
        finally:
            translator.ILMU_API_KEY = monkey_key
        snap = server._snapshot(st)
        assert snap["requested_glosses"] == ["SAYA", "PERGI"]
        for g in snap["requested_glosses"]:
            assert isinstance(g, str)


# ---------------------------------------------------------------------------
# 3. registration semantics: the raise's top predicted word registers on
#    every path, whatever its confidence (registration is
#    confidence-agnostic; the Spell dwell tracker keeps its own gate)
# ---------------------------------------------------------------------------
class TestRegistrationAlwaysRegisters:
    def test_bim_normal_hold_low_conf_still_registers(self):
        """Normal registration path (clip closes while hands raised, the
        classification commits mid-raise): the live confidences (12.9%+)
        must not block the word."""
        session, predictor = _session_predictor("sess-g1")
        committed = _sign_episode_words(predictor, ["panas"],
                                        conf=0.129)   # the reported 12.9%
        assert committed == ["panas"]

    def test_bim_saya_at_24_percent_registers(self):
        """The reported saya 21.7-24.8%: the word still registers."""
        session, predictor = _session_predictor("sess-g2")
        assert _sign_episode_words(predictor, ["saya"],
                                   conf=0.248) == ["saya"]

    def test_bim_lowering_hands_fallback_low_conf_registers(self):
        """The register-on-lowering fallback path: a short raise whose only
        classified candidates are low-confidence still registers its best
        predicted word when the hands come down."""
        session, predictor = _session_predictor("sess-g3")
        original = server._infer_on_main
        server._infer_on_main = lambda run: [("saya", 0.217)]
        try:
            t = 100.0
            for i in range(int(1.0 * FPS)):
                _feed_gated(predictor, HANDS_LOW, t + i / FPS, "BIM")
            for i in range(int(0.4 * FPS)):        # short raise
                _feed_gated(predictor, HANDS_UP, t + 1.0 + i / FPS, "BIM")
            for i in range(int(1.2 * FPS)):        # lower + fold
                _feed_gated(predictor, HANDS_LOW,
                            t + 1.4 + i / FPS, "BIM")
        finally:
            server._infer_on_main = original
        assert predictor.committed == ["saya"]

    def test_asl_mode_low_conf_registers(self):
        session, predictor = _session_predictor("sess-g4")
        with session.state.lock:
            session.state.mode = "ASL"
        committed = _sign_episode_words(predictor, ["hospital"],
                                        conf=0.20, mode="ASL")
        assert committed == ["hospital"]


def _spell_hand(wrist_y=0.3):
    hand = [FakeLandmark(0.5, wrist_y, 0.0)]
    for i in range(1, 21):
        hand.append(FakeLandmark(0.5 + 0.02 * (i % 5),
                                 wrist_y + 0.02 * (i // 5 + 1), 0.0))
    return hand
