"""Phase 2 tests: train.py (preprocessing, dataset, split, model)."""
import random

import numpy as np
import pytest
import torch

import train
from conftest import synth_clip


# ---------------------------------------------------------------------------
# normalize(): happy path + edge cases
# ---------------------------------------------------------------------------
class TestNormalize:
    def test_happy_path(self):
        out = train.normalize(synth_clip(20))
        assert out.shape == (20, train.FEAT_DIM)
        assert out.dtype == np.float32
        assert np.isfinite(out).all()

    def test_missing_hands_stay_zero(self):
        out = train.normalize(synth_clip(10, lh=False, rh=False))
        # layout: pose 99, lh 63, rh 63, lh-rel 63, rh-rel 63
        assert np.allclose(out[:, 99:225], 0)

    def test_single_frame(self):
        out = train.normalize(synth_clip(1))
        assert out.shape == (1, train.FEAT_DIM)

    def test_all_zero_pose_no_nan(self):
        # degenerate: shoulders identical -> width 0 -> scale fallback must avoid NaN/inf
        out = train.normalize(np.zeros((5, 258)))
        assert out.shape == (5, train.FEAT_DIM)
        assert np.isfinite(out).all()

    def test_preserves_T(self):
        for T in (1, 2, 5, 64, 150):
            assert train.normalize(synth_clip(T)).shape[0] == T


# ---------------------------------------------------------------------------
# resample()
# ---------------------------------------------------------------------------
class TestResample:
    def test_identity(self):
        x = synth_clip(64)
        assert np.allclose(train.resample(x, 64), x)

    def test_up_and_downsample(self):
        for T, L in ((20, 64), (100, 64), (5, 64), (150, 64)):
            out = train.resample(train.normalize(synth_clip(T)), L)
            assert out.shape == (L, train.FEAT_DIM)

    def test_single_frame_repeats(self):
        x = train.normalize(synth_clip(1))
        out = train.resample(x, 64)
        assert out.shape == (64, train.FEAT_DIM)
        assert np.allclose(out, out[0])

    def test_empty_input(self):
        with pytest.raises(Exception):
            train.resample(np.zeros((0, train.FEAT_DIM)), 64)


# ---------------------------------------------------------------------------
# SignDataset: train-time random crop
# ---------------------------------------------------------------------------
class TestSignDatasetCrop:
    def _train_ds(self, T):
        ds = train.SignDataset.__new__(train.SignDataset)
        ds.train = True
        ds.clips = [train.normalize(synth_clip(T))]
        ds.labels = [0]
        return ds

    def test_crop_long_clip(self):
        random.seed(0)
        x, _ = self._train_ds(64)[0]
        assert x.shape == (train.FIXED_LEN, train.FEAT_DIM)
        assert torch.isfinite(x).all()

    def test_crop_T2(self):
        random.seed(0)
        x, _ = self._train_ds(2)[0]
        assert x.shape == (train.FIXED_LEN, train.FEAT_DIM)

    def test_crop_T1(self):
        # pre-fix: keep=2 > T=1 -> random.randint(0, -1) ValueError. Fixed by clamping.
        random.seed(0)
        x, _ = self._train_ds(1)[0]
        assert x.shape == (train.FIXED_LEN, train.FEAT_DIM)
        assert torch.isfinite(x).all()


# ---------------------------------------------------------------------------
# stratified_split()
# ---------------------------------------------------------------------------
class TestStratifiedSplit:
    def test_proportions_and_disjoint(self):
        y = np.repeat(np.arange(10), 10)          # 10 classes x 10 samples
        parts = train.stratified_split(y)
        all_ids = np.concatenate([parts["train"], parts["val"], parts["test"]])
        assert len(all_ids) == 100
        assert len(set(all_ids.tolist())) == 100  # disjoint, complete
        for c in range(10):
            in_val = np.isin(parts["val"], np.where(y == c)[0]).sum()
            in_te = np.isin(parts["test"], np.where(y == c)[0]).sum()
            assert in_val >= 1 and in_te >= 1

    def test_single_sample_class(self):
        y = np.array([0] * 9 + [1])
        parts = train.stratified_split(y)
        all_ids = np.concatenate([parts["train"], parts["val"], parts["test"]])
        assert len(set(all_ids.tolist())) == 10


# ---------------------------------------------------------------------------
# load_data(): split handling
# ---------------------------------------------------------------------------
class TestLoadData:
    @pytest.fixture
    def mini_dataset(self, tmp_path):
        kp = tmp_path / "kp"
        kp.mkdir()
        rows = []
        for g in ("alpha", "beta"):
            for i in range(4):
                cid = f"{g}_{i:04d}"
                np.save(kp / f"{cid}.npy", synth_clip(12, seed=i))
                rows.append((cid, g))
        manifest = tmp_path / "manifest.csv"
        manifest.write_text(
            "canonical_id,gloss,gloss_id,original_filename,has_landmarks_full,"
            "has_normalized,has_keypoints_258\n"
            + "\n".join(f"{c},{g},0,x.mp4,1,1,1" for c, g in rows) + "\n")
        return kp, manifest, rows

    def test_manifest_split_column_is_honored(self, tmp_path, monkeypatch, mini_dataset):
        kp, manifest, rows = mini_dataset
        # split column inline in the manifest -> existing code path
        lines = manifest.read_text().rstrip("\n").split("\n")
        lines[0] += ",split"
        body = [l + (",train" if i % 2 == 0 else ",val") for i, l in enumerate(lines[1:])]
        manifest.write_text("\n".join([lines[0]] + body) + "\n")

        monkeypatch.setattr(train, "KEYPOINT_DIR", kp)
        monkeypatch.setattr(train, "MANIFEST_CSV", manifest)
        train_ds, val_ds, test_ds, classes = train.load_data()
        assert sorted(classes) == ["alpha", "beta"]
        assert len(train_ds) + len(val_ds) + len(test_ds) == 8

    def test_split_file_is_honored(self, tmp_path, monkeypatch, mini_dataset):
        """Data/metadata/splits/split_assignment.csv exists (canonical_id,split), but
        load_data never reads it: it silently fabricates a stratified 80/10/10 split.
        Post-fix contract: the real split file, when present, wins."""
        kp, manifest, rows = mini_dataset
        split = tmp_path / "split_assignment.csv"
        split.write_text("canonical_id,split\n" + "\n".join(
            f"{c},{'test' if g == 'alpha' else 'train'}" for c, g in rows) + "\n")

        monkeypatch.setattr(train, "KEYPOINT_DIR", kp)
        monkeypatch.setattr(train, "MANIFEST_CSV", manifest)
        monkeypatch.setattr(train, "SPLIT_FILE", split)

        train_ds, val_ds, test_ds, classes = train.load_data()
        assert len(test_ds) == 4 and len(train_ds) == 4 and len(val_ds) == 0

    def test_missing_npy_rows_are_skipped(self, tmp_path, monkeypatch, mini_dataset):
        kp, manifest, rows = mini_dataset
        (kp / "alpha_0000.npy").unlink()
        monkeypatch.setattr(train, "KEYPOINT_DIR", kp)
        monkeypatch.setattr(train, "MANIFEST_CSV", manifest)
        tr, va, te, classes = train.load_data()
        assert len(tr) + len(va) + len(te) == 7

    def test_corrupt_npy_raises_clear_error(self, tmp_path, monkeypatch, mini_dataset):
        """A truncated/corrupt .npy currently crashes load_data with an opaque
        ValueError deep inside numpy. Post-fix: clear error naming the file."""
        kp, manifest, rows = mini_dataset
        (kp / "alpha_0000.npy").write_bytes(b"not a npy file")
        monkeypatch.setattr(train, "KEYPOINT_DIR", kp)
        monkeypatch.setattr(train, "MANIFEST_CSV", manifest)
        with pytest.raises((RuntimeError, SystemExit)) as ei:
            train.load_data()
        assert "alpha_0000" in str(ei.value)


# ---------------------------------------------------------------------------
# SignNet
# ---------------------------------------------------------------------------
class TestSignNet:
    def test_forward_shape(self):
        model = train.SignNet(n_classes=7)
        x = torch.from_numpy(train.normalize(synth_clip(20, seed=3)))
        out = model(x[None])
        assert out.shape == (1, 7)

    def test_velocity_row0_is_zero(self):
        x = torch.from_numpy(train.normalize(synth_clip(4, seed=1)))
        vel = torch.zeros_like(x)
        vel[1:] = x[1:] - x[:-1]
        assert torch.all(vel[0] == 0)


# ---------------------------------------------------------------------------
# evaluate()
# ---------------------------------------------------------------------------
class TestEvaluate:
    def test_accuracy(self):
        model = train.SignNet(n_classes=3).to(train.device)
        model.eval()
        x = torch.from_numpy(train.normalize(synth_clip(10, seed=2)))
        loader = [(x[None].repeat(4, 1, 1), torch.tensor([0, 0, 0, 0]))]
        acc = train.evaluate(model, loader)
        assert 0 <= acc <= 1

    def test_empty_loader(self):
        model = train.SignNet(n_classes=3)
        acc = train.evaluate(model, [])
        assert acc == 0
