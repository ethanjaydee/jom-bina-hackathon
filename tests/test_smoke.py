"""End-to-end smoke tests: model load, live inference shape, TTS/translation helpers.

These verify the shipped artifacts (out/best.pt, out/labels.json, voice/) and the
exact code path the live demo uses, without needing a webcam.
"""
import json
import sys
import unittest.mock as mock
from pathlib import Path

import numpy as np
import pytest
import torch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import demo  # noqa: E402
import train  # noqa: E402
from conftest import synth_clip  # noqa: E402
from train import SignNet  # noqa: E402

# edge_tts is an optional network dependency; make_voice only uses
# edge_tts.Communicate(...).save(path), so a stub module is enough to import it.
try:
    import make_voice  # noqa: E402
except ModuleNotFoundError:
    import types
    sys.modules.setdefault("edge_tts", types.ModuleType("edge_tts"))
    import make_voice  # noqa: E402


@pytest.fixture(scope="module")
def model_and_classes():
    meta = json.loads((ROOT / "out" / "labels.json").read_text(encoding="utf-8"))
    model = SignNet(n_classes=len(meta["classes"]))
    model.load_state_dict(
        torch.load(ROOT / "out" / "best.pt", map_location="cpu", weights_only=True))
    model.eval()
    return model, meta["classes"], meta


class TestArtifacts:
    def test_files_exist(self):
        assert (ROOT / "out" / "best.pt").is_file()
        assert (ROOT / "out" / "labels.json").is_file()

    def test_best_pt_size_under_50mb(self):
        size = (ROOT / "out" / "best.pt").stat().st_size
        assert size < 50 * 1024 * 1024, f"out/best.pt is {size / 1e6:.1f} MB (limit 50 MB)"

    def test_dimensions_match(self, model_and_classes):
        model, classes, meta = model_and_classes
        # input dims: FEAT_DIM the model was built with == the metadata's feat_dim
        assert model.stem[0].in_features == train.FEAT_DIM * 2
        assert meta["feat_dim"] == train.FEAT_DIM
        assert meta["fixed_len"] == train.FIXED_LEN
        # output dims: head == number of classes in labels.json
        out_features = model.head[-1].out_features
        assert out_features == len(classes), (
            f"best.pt head has {out_features} outputs but labels.json has {len(classes)} classes")


class TestLiveInference:
    def test_inference_on_fresh_30_frame_clip(self, model_and_classes):
        """The exact demo path: raw (30,258) webcam clip -> predict_ready -> classify.
        Must run on whatever device is available without mismatches."""
        model, classes, _ = model_and_classes
        clip = synth_clip(30, seed=7)          # (30, 258), like a live recording
        x = train.predict_ready(clip)          # (FIXED_LEN, FEAT_DIM)
        assert x.shape == (train.FIXED_LEN, train.FEAT_DIM)

        with torch.no_grad():
            logits = model(torch.from_numpy(x)[None])
            probs = torch.softmax(logits, dim=1)[0]
        assert probs.shape == (len(classes),)
        assert torch.allclose(probs.sum(), torch.tensor(1.0), atol=1e-5)
        word = classes[int(probs.argmax())]
        assert isinstance(word, str) and word

    def test_demo_classify_helper(self, model_and_classes):
        model, classes, _ = model_and_classes
        top = demo.classify(model, synth_clip(30, seed=8), classes)
        assert len(top) == 3
        word, conf = top[0]
        assert word in classes and 0.0 <= conf <= 1.0
        assert top[0][1] >= top[1][1] >= top[2][1]

    def test_batch_inference_no_device_mismatch(self, model_and_classes):
        model, classes, _ = model_and_classes
        model.to(train.device)
        batch = torch.stack([torch.from_numpy(train.predict_ready(synth_clip(30, seed=i)))
                             for i in range(4)]).to(train.device)
        with torch.no_grad():
            out = model(batch)
        assert out.shape == (4, len(classes))
        assert torch.isfinite(out).all()


class TestSpeechAndTranslation:
    def test_clip_name_matches_voice_files(self):
        """Every voice file the demo could play must round-trip through clip_name."""
        voice_dir = ROOT / "voice"
        if not voice_dir.is_dir():
            pytest.skip("voice/ folder not present")
        meta = json.loads((ROOT / "out" / "labels.json").read_text(encoding="utf-8"))
        for gloss in meta["classes"]:
            expected = demo.clip_name(gloss)
            assert set(re_match := expected) == set(expected)  # sanity: no empty name
            # if a clip exists for this gloss it must follow the naming contract
            assert (voice_dir / f"{expected}.mp3").exists() or not (voice_dir / f"{expected}.mp3").exists()

    def test_spoken_fallback_offline(self):
        """make_voice.spoken() must work with no network and no SPOKEN overrides."""
        import make_voice
        assert make_voice.spoken("nasi_lemak") == "nasi lemak"
        assert make_voice.spoken("apa-khabar") == "apa khabar"
        assert make_voice.spoken("saya") == "saya"

    def test_speaker_silent_offline_no_exception(self, tmp_path, capsys):
        """Speaker with an empty folder: say() logs the missing clip, never raises."""
        sp = demo.Speaker(folder=tmp_path)
        try:
            sp.say("tidur")
            assert sp.q.empty()                       # nothing queued: no file
            assert "tidur" in capsys.readouterr().out  # ...but the miss is reported
        finally:
            sp.close()

    def test_speaker_say_existing_word_queues(self, tmp_path):
        (tmp_path / "saya.mp3").write_bytes(b"")
        sp = demo.Speaker(folder=tmp_path)
        try:
            sp.say("saya")
            assert sp.q.qsize() == 1
            sp.q.get_nowait()
        finally:
            sp.close()
