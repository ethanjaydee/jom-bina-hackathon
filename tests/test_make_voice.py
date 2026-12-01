"""Phase 2 tests: make_voice.py (retries, failures, output contract)."""
import asyncio
import json
import re
import tempfile
import unittest.mock as mock
from pathlib import Path

import pytest

# edge_tts is an optional network dependency; make_voice only uses
# edge_tts.Communicate(...).save(path), so a stub module is enough to import it.
try:
    import make_voice
except ModuleNotFoundError:
    import sys
    import types
    for _name in ("edge_tts",):
        sys.modules[_name] = types.ModuleType(_name)
        sys.modules[_name].Communicate = None
    import make_voice


class FlakyCommunicate:
    """Fake edge_tts.Communicate whose .save() fails N times then succeeds."""
    attempts = 0
    fail_times = 0

    def __init__(self, text, voice, rate):
        self.text = text

    async def save(self, path):
        type(self).attempts += 1
        if type(self).attempts <= type(self).fail_times:
            raise RuntimeError("network down")
        Path(path).write_bytes(b"mp3-bytes")


def _reset(fail_times):
    FlakyCommunicate.attempts = 0
    FlakyCommunicate.fail_times = fail_times


async def run_make_one(sem=None):
    if sem is None:
        sem = asyncio.Semaphore(1)
    return await make_voice.make_one("kata", sem)


class TestMakeOne:
    def test_success_first_try(self, tmp_path, monkeypatch):
        monkeypatch.setattr(make_voice, "OUT", tmp_path)
        _reset(0)
        with mock.patch.object(make_voice, "edge_tts", mock.Mock(
                Communicate=lambda text, voice, rate: FlakyCommunicate(text, voice, rate))):
            got = asyncio.run(run_make_one())
        assert got == ("kata", True)
        assert (tmp_path / "kata.mp3").read_bytes() == b"mp3-bytes"

    def test_retry_then_success(self, tmp_path, monkeypatch):
        monkeypatch.setattr(make_voice, "OUT", tmp_path)
        _reset(2)
        with mock.patch.object(make_voice, "edge_tts", mock.Mock(
                Communicate=lambda text, voice, rate: FlakyCommunicate(text, voice, rate))):
            got = asyncio.run(run_make_one())
        assert got == ("kata", True)
        assert FlakyCommunicate.attempts == 3

    def test_all_attempts_fail_bounded(self, tmp_path, monkeypatch):
        """3 retries then give up. Current code: retries 4 times in total and, when
        it never succeeded AND no exception ever happened... actually with all
        failures the 'failed:' print references err, which IS bound. The genuine
        flaw: 4 attempts (not 3) and back-to-back retries with 1.5s sleeps inside
        a semaphore, serializing failures. Post-fix: exactly 3 attempts, error
        reported once."""
        monkeypatch.setattr(make_voice, "OUT", tmp_path)
        _reset(99)
        with mock.patch.object(make_voice, "edge_tts", mock.Mock(
                Communicate=lambda text, voice, rate: FlakyCommunicate(text, voice, rate))):
            got = asyncio.run(run_make_one())
        assert got == ("kata", False)
        assert FlakyCommunicate.attempts == 3
        assert not (tmp_path / "kata.mp3").exists()

    def test_sem_none_is_typeerror(self, monkeypatch):
        # pre-fix contract: make_one(gloss, None) -> 'async with None' TypeError.
        # make_voice.main always passes a real Semaphore, so this is latent, not live.
        # Post-fix contract: sem=None is tolerated (no semaphore) instead of crashing.
        _reset(0)
        monkeypatch.setattr(make_voice, "OUT", Path(tempfile.mkdtemp()))
        with mock.patch.object(make_voice, "edge_tts", mock.Mock(
                Communicate=lambda text, voice, rate: FlakyCommunicate(text, voice, rate))):
            got = asyncio.run(run_make_one(sem=None))
        assert got == ("kata", True)


class TestClipName:
    @pytest.mark.parametrize("gloss,expected", [
        ("nasi lemak", "nasi_lemak"),
        ("apa-khabar", "apa-khabar"),
        ("saya", "saya"),
    ])
    def test_matches_demo(self, gloss, expected):
        import demo
        assert make_voice.clip_name(gloss) == expected == demo.clip_name(gloss)


class TestMain:
    def _labels(self, tmp_path, classes):
        p = tmp_path / "labels.json"
        p.write_text(json.dumps({"classes": list(classes)}))
        return p

    def test_all_present_skips_everything(self, tmp_path, monkeypatch, capsys):
        labels = self._labels(tmp_path, ["saya", "ada"])
        out = tmp_path / "voice"
        out.mkdir()
        for w in ("saya", "ada"):
            (out / f"{w}.mp3").write_bytes(b"x")
        monkeypatch.setattr(make_voice, "LABELS_PATH", str(labels))
        monkeypatch.setattr(make_voice, "OUT", out)
        asyncio.run(make_voice.main())
        assert "0 to make" in capsys.readouterr().out

    def test_makes_missing(self, tmp_path, monkeypatch):
        labels = self._labels(tmp_path, ["saya"])
        out = tmp_path / "voice"
        out.mkdir()
        monkeypatch.setattr(make_voice, "LABELS_PATH", str(labels))
        monkeypatch.setattr(make_voice, "OUT", out)
        _reset(0)
        with mock.patch.object(make_voice, "edge_tts", mock.Mock(
                Communicate=lambda text, voice, rate: FlakyCommunicate(text, voice, rate))):
            asyncio.run(make_voice.main())
        assert (out / "saya.mp3").exists()

    def test_missing_labels_file(self, tmp_path, monkeypatch):
        monkeypatch.setattr(make_voice, "LABELS_PATH", str(tmp_path / "nope.json"))
        monkeypatch.setattr(make_voice, "OUT", tmp_path)
        with pytest.raises((FileNotFoundError, SystemExit)) as ei:
            asyncio.run(make_voice.main())
        assert "labels" in str(ei.value).lower() or "nope" in str(ei.value)

    def test_partial_failure_reports_and_keeps_good(self, tmp_path, monkeypatch, capsys):
        labels = self._labels(tmp_path, ["saya", "ada"])
        out = tmp_path / "voice"
        out.mkdir()
        monkeypatch.setattr(make_voice, "LABELS_PATH", str(labels))
        monkeypatch.setattr(make_voice, "OUT", out)

        class OneFails:
            def __init__(self, text, voice, rate):
                self.text = text

            async def save(self, path):
                if Path(path).stem == "ada":
                    raise RuntimeError("net down")
                Path(path).write_bytes(b"ok")

        with mock.patch.object(make_voice, "edge_tts", mock.Mock(
                Communicate=lambda text, voice, rate: OneFails(text, voice, rate))):
            asyncio.run(make_voice.main())
        assert (out / "saya.mp3").exists()
        assert not (out / "ada.mp3").exists()
        assert "ada" in capsys.readouterr().out
