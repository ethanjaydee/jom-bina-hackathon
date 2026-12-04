"""Phase 2 tests: demo.py (extraction, segmentation, sentences, speaker, classify)."""
import ctypes
import time
import unittest.mock as mock

import numpy as np
import pytest

import demo
from conftest import FakeLandmark, FakeRes, fake_hand, fake_pose, synth_clip
from train import SignNet


# ---------------------------------------------------------------------------
# extract()
# ---------------------------------------------------------------------------
class TestExtract:
    def test_all_present(self):
        f = demo.extract(FakeRes(fake_pose(), fake_hand(), fake_hand()))
        assert f.shape == (258,)
        assert np.isfinite(f).all()

    def test_nothing_present(self):
        f = demo.extract(FakeRes(None, None, None))
        assert f.shape == (258,)
        assert np.all(f == 0)

    def test_only_right_hand(self):
        f = demo.extract(FakeRes(fake_pose(), None, fake_hand()))
        assert np.abs(f[132:195]).sum() == 0
        assert np.abs(f[195:258]).sum() > 0


# ---------------------------------------------------------------------------
# hands_raised()
# ---------------------------------------------------------------------------
class TestHandsRaised:
    @staticmethod
    def pose_with_wrists(left_y=0.8, right_y=0.8):
        pose = fake_pose()
        pose[15] = FakeLandmark(0.4, left_y, 0.0, 0.9)
        pose[16] = FakeLandmark(0.6, right_y, 0.0, 0.9)
        return pose

    def test_no_hands(self):
        assert demo.hands_raised(FakeRes(self.pose_with_wrists(), None, None)) is False

    def test_raised_hand(self):
        assert demo.hands_raised(FakeRes(
            self.pose_with_wrists(left_y=0.2), fake_hand(0.2), None)) is True

    def test_lowered_hand(self):
        assert demo.hands_raised(FakeRes(
            self.pose_with_wrists(left_y=0.8), fake_hand(1.0), None)) is False

    def test_hand_without_visible_hips_uses_frame_boundary(self):
        assert demo.hands_raised(FakeRes(None, fake_hand(0.2), None)) is True
        assert demo.hands_raised(FakeRes(None, fake_hand(0.95), None)) is False


# ---------------------------------------------------------------------------
# SignSegmenter
# ---------------------------------------------------------------------------
class TestSignSegmenter:
    def test_idle_never_emits(self):
        seg = demo.SignSegmenter()
        for _ in range(100):
            assert seg.update(np.zeros(258), False) is None

    def test_full_sign_emits_clip(self):
        seg = demo.SignSegmenter()
        feat = np.full(258, 0.1, np.float32)
        for _ in range(demo.START_FRAMES):
            assert seg.update(feat, True) is None
        assert seg.recording is True
        for _ in range(30):
            assert seg.update(feat, True) is None
        out = None
        for _ in range(demo.END_FRAMES):
            out = seg.update(feat, False)
        assert out is not None
        assert out.ndim == 2 and out.shape[1] == 258
        assert demo.MIN_LEN <= out.shape[0]

    def test_short_twitch_discarded(self):
        seg = demo.SignSegmenter()
        feat = np.full(258, 0.1, np.float32)
        for _ in range(demo.START_FRAMES):
            seg.update(feat, True)
        out = None
        for _ in range(demo.END_FRAMES):
            out = seg.update(feat, False)
        assert out is None   # 3+10-7=6 frames < MIN_LEN

    def test_max_len_forces_end(self):
        seg = demo.SignSegmenter()
        feat = np.full(258, 0.1, np.float32)
        out, n = None, 0
        while out is None and n < 2000:
            out = seg.update(feat, True)
            n += 1
        assert out is not None
        assert n <= demo.MAX_LEN + demo.START_FRAMES + 2


# ---------------------------------------------------------------------------
# SentenceBuilder
# ---------------------------------------------------------------------------
class TestSentenceBuilder:
    def test_flush_after_pause(self):
        b = demo.SentenceBuilder()
        cands = [("saya", 0.9), ("ada", 0.05), ("air", 0.03)]
        b.add(cands, now=100.0)
        assert b.check(100.0 + demo.SENTENCE_PAUSE + 0.01, busy=False) == [cands]
        assert b.check(200.0, busy=False) is None

    def test_busy_keeps_sentence_alive(self):
        b = demo.SentenceBuilder()
        b.add([("saya", 0.9)], now=100.0)
        t = 100.0 + demo.SENTENCE_PAUSE + 0.01
        assert b.check(t, busy=True) is None          # busy refreshes the timer
        assert b.check(t + demo.SENTENCE_PAUSE - 0.5, busy=False) is None
        assert b.check(t + demo.SENTENCE_PAUSE + 0.01, busy=False) == [[("saya", 0.9)]]

    def test_empty_never_flushes(self):
        b = demo.SentenceBuilder()
        assert b.check(time.time() + 999, busy=False) is None

    def test_low_conf_marker(self):
        b = demo.SentenceBuilder()
        b.add([("saya", 0.9)], now=0)
        b.add([("ada", 0.2)], now=0)
        text = b.text()
        assert text.startswith("saya") and "?" in text


# ---------------------------------------------------------------------------
# clip_name()
# ---------------------------------------------------------------------------
class TestClipName:
    @pytest.mark.parametrize("gloss,expected", [
        ("nasi lemak", "nasi_lemak"),
        ("apa-khabar", "apa-khabar"),
        ("saya", "saya"),
    ])
    def test_examples(self, gloss, expected):
        assert demo.clip_name(gloss) == expected
        import make_voice
        assert make_voice.clip_name(gloss) == expected  # the two must stay in sync


# ---------------------------------------------------------------------------
# Speaker
# ---------------------------------------------------------------------------
class TestSpeaker:
    def test_missing_word_is_logged_not_queued(self, tmp_path, capsys):
        sp = demo.Speaker(folder=tmp_path)
        try:
            sp.say("nonexistent_word_xyz")
            assert sp.q.empty()
            assert "nonexistent_word_xyz" in capsys.readouterr().out
        finally:
            sp.close()

    def test_existing_word_is_queued(self, tmp_path):
        (tmp_path / "saya.mp3").write_bytes(b"")
        sp = demo.Speaker(folder=tmp_path)
        try:
            sp.say("saya")
            assert sp.q.qsize() == 1
            sp.q.get_nowait()  # drain so the daemon thread stays idle
        finally:
            sp.close()

    def test_say_when_disabled_is_silent(self, tmp_path, capsys):
        sp = demo.Speaker(folder=tmp_path)
        try:
            sp.ok = False
            sp.say("whatever")
            assert sp.q.empty()
        finally:
            sp.close()

    def test_close_stops_worker_thread(self, tmp_path):
        """close() must actually end the MCI worker: a lingering daemon
        blocked in queue.get() crashes the process when a later TestClient
        portal thread is garbage-collected (Windows access violation)."""
        sp = demo.Speaker(folder=tmp_path)
        assert sp._thread.is_alive()
        sp.close()
        assert not sp._thread.is_alive()

    def test_play_failure_still_closes_alias(self):
        """MCI 'play' can fail (codec/driver hiccup). The current _run loop only
        closes the alias when open succeeded AND play ran; a play failure is fine
        (close still runs) but an open failure LEAKS nothing... the real leak is:
        open failure -> return != 0 -> 'close clip' never issued even though the
        alias may exist. Post-fix contract: close is always attempted, and a
        failed open must be reported, not swallowed."""
        sp = demo.Speaker.__new__(demo.Speaker)
        calls = []

        def fake_mci(cmd, *a):
            calls.append(cmd)
            if cmd.startswith("open"):
                return 1  # simulate open failure
            return 0

        class FakeWinmm:
            mciSendStringW = staticmethod(fake_mci)

        class FakeWindll:
            winmm = FakeWinmm()

        with mock.patch.object(demo.ctypes, "windll", FakeWindll(), create=True):
            sp._play_one("fake.mp3")
        assert any(c.startswith("close") for c in calls)

    def test_play_alias_desync_after_failure(self):
        """Two consecutive failing clips must not wedge the queue or the alias:
        _play_one returns (it does not wait forever), and every clip gets a close."""
        sp = demo.Speaker.__new__(demo.Speaker)
        calls = []

        def fake_mci(cmd, *a):
            calls.append(cmd)
            return 1  # every call fails

        class FakeWinmm:
            mciSendStringW = staticmethod(fake_mci)

        class FakeWindll:
            winmm = FakeWinmm()

        with mock.patch.object(demo.ctypes, "windll", FakeWindll(), create=True):
            sp._play_one("a.mp3")
            sp._play_one("b.mp3")
        assert calls.count("close clip") == 2

    def test_still_works_after_mci_play_fails(self, capsys):
        """Error path must be visible (logged), not silent."""
        sp = demo.Speaker.__new__(demo.Speaker)
        calls = []

        def fake_mci(cmd, *a):
            calls.append(cmd)
            if cmd.startswith("play"):
                return 1
            return 0

        class FakeWinmm:
            mciSendStringW = staticmethod(fake_mci)

        class FakeWindll:
            winmm = FakeWinmm()

        with mock.patch.object(demo.ctypes, "windll", FakeWindll(), create=True):
            sp._play_one("x.mp3")
        assert any(c.startswith("play") for c in calls)
        assert "x.mp3" in capsys.readouterr().err or "x.mp3" in capsys.readouterr().out


# ---------------------------------------------------------------------------
# classify()
# ---------------------------------------------------------------------------
class TestClassify:
    def test_happy_path(self):
        model = SignNet(n_classes=5)
        model.eval()
        out = demo.classify(model, synth_clip(20, seed=3), ["a", "b", "c", "d", "e"])
        assert len(out) == 3
        assert out[0][1] >= out[1][1] >= out[2][1]
        w, c = out[0]
        assert w in "abcde" and 0 <= c <= 1

    def test_topk_capped_at_n_classes(self):
        """117 classes in production, but if labels.json were rebuilt with < 3
        classes, topk(3) raises RuntimeError and kills the live loop. Post-fix:
        at most n_classes candidates are returned."""
        model = SignNet(n_classes=2)
        model.eval()
        out = demo.classify(model, synth_clip(20, seed=4), ["a", "b"])
        assert len(out) <= 2
        assert out[0][1] >= out[1][1]


# ---------------------------------------------------------------------------
# demo.main() startup errors (mocked; no camera needed)
# ---------------------------------------------------------------------------
class TestDemoMainStartup:
    def _patched(self, monkeypatch, labels, model):
        monkeypatch.setattr(demo, "LABELS_PATH", labels)
        monkeypatch.setattr(demo, "MODEL_PATH", model)

    def test_missing_labels(self, tmp_path, monkeypatch):
        self._patched(monkeypatch, str(tmp_path / "nope.json"), "out/best.pt")
        with pytest.raises((FileNotFoundError, SystemExit)) as ei:
            demo.main()
        assert "labels" in str(ei.value).lower() or "nope" in str(ei.value)

    def test_missing_model(self, tmp_path, monkeypatch):
        self._patched(monkeypatch, "out/labels.json", str(tmp_path / "nope.pt"))
        with pytest.raises((FileNotFoundError, SystemExit)) as ei:
            demo.main()
        assert "nope" in str(ei.value) or "model" in str(ei.value)

    def test_model_arch_mismatch(self, tmp_path, monkeypatch):
        """labels.json with a different class count than best.pt was trained on
        -> load_state_dict raises size mismatch. Post-fix: actionable message."""
        torch = pytest.importorskip("torch")
        model = SignNet(n_classes=9)
        torch.save(model.state_dict(), tmp_path / "m.pt")
        monkeypatch.setattr(demo, "LABELS_PATH", "out/labels.json")   # 117 classes
        monkeypatch.setattr(demo, "MODEL_PATH", str(tmp_path / "m.pt"))
        with pytest.raises((RuntimeError, SystemExit)) as ei:
            demo.main()
        assert "classes" in str(ei.value).lower() or "model" in str(ei.value).lower() or "mismatch" in str(ei.value).lower()
