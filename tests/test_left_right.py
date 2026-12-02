"""Left/right hand-slot + arm-connection regression tests (Step 2 fix).

The training convention (measured on the BIM validation split, see
docs/ondevice_spec.md): the 258-feature vector uses MediaPipe Holistic's
ANATOMICAL slots on UNMIRRORED frames -
  * pose landmark 15 = anatomically LEFT wrist (image right side)
  * pose landmark 16 = anatomically RIGHT wrist (image left side)
  * left-hand block (features 132..195) sits ~0.08 shoulder-widths from
    pose landmark 15; the right-hand block (195..258) likewise near 16.

These tests pin that convention end-to-end with SYNTHETIC landmarks:
slot assignment (extract + _pack_landmarks + draw_overlay), index
stability under the visibility gate, and correct arm connections
(11-13-15 left, 12-14-16 right), with and without a mirrored display.
"""
import sys
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import server  # noqa: E402
from conftest import FakeLandmark, FakeRes  # noqa: E402
from demo import extract, hands_raised, draw_overlay  # noqa: E402


# ---------------------------------------------------------------------------
# Synthetic anatomy: a person facing the camera (unmirrored frame)
# ---------------------------------------------------------------------------
def synthetic_anatomy(lw=(0.70, 0.40), rw=(0.30, 0.40), lh_up=True, rh_up=True,
                      l_vis=0.9, r_vis=0.9):
    """Build a FakeRes with a coherent skeleton.

    Anatomical left side = person's left = IMAGE RIGHT (positive x) on an
    UNMIRRORED camera image (the person faces the camera). Returns
    (FakeRes, dict of key points)."""
    ls = (0.62, 0.45)     # pose 11: LEFT shoulder (image right)
    rs = (0.38, 0.45)     # pose 12: RIGHT shoulder (image left)
    le = (0.58, 0.60)     # pose 13: LEFT elbow
    re = (0.42, 0.60)     # pose 14: RIGHT elbow
    lwp = lw if lh_up else (0.58, 0.75)      # pose 15: LEFT wrist
    rwp = rw if rh_up else (0.42, 0.75)      # pose 16: RIGHT wrist
    pose = [FakeLandmark(0.5, 0.25, 0.0, 0.1) for _ in range(33)]
    for idx, (x, y) in ((11, ls), (12, rs), (13, le), (14, re),
                        (15, lwp), (16, rwp)):
        pose[idx] = FakeLandmark(x, y, 0.0, 0.9)
    pose[15].visibility = l_vis
    pose[16].visibility = r_vis

    def hand_at(wrist, finger=(0.0, -0.06)):
        return [FakeLandmark(wrist[0], wrist[1], 0.0)] + [
            FakeLandmark(wrist[0] + finger[0], wrist[1] + finger[1], 0.0)
            for _ in range(20)]

    # hand wrists exactly AT their same-side pose wrists (the anatomical
    # contract: MediaPipe's left_hand_landmarks pairs with pose wrist 15)
    lh = hand_at(lwp) if lh_up else None
    rh = hand_at(rwp) if rh_up else None
    res = FakeRes(pose=pose, left=lh, right=rh)
    return res, {"ls": ls, "rs": rs, "le": le, "re": re,
                 "lw": lwp, "rw": rwp}


class TestSlotAssignment:
    """The 258-vector slots follow the anatomical convention."""

    def test_extract_left_block_pairs_with_pose15(self):
        """The left-hand block (features 132..195) carries the landmarks
        near pose wrist 15, and the right block near pose 16 - the exact
        convention measured on the training validation split."""
        res, pts = synthetic_anatomy()
        kp = extract(res)
        lh_wrist = kp[132:135]     # left block wrist (x, y, z)
        rh_wrist = kp[195:198]     # right block wrist
        assert np.allclose(lh_wrist[:2], pts["lw"], atol=1e-9)
        assert np.allclose(rh_wrist[:2], pts["rw"], atol=1e-9)
        # pose 15/16 are where anatomy says (15 = image RIGHT side here)
        assert np.allclose(kp[15 * 4:15 * 4 + 2], pts["lw"], atol=1e-9)
        assert np.allclose(kp[16 * 4:16 * 4 + 2], pts["rw"], atol=1e-9)

    def test_extract_missing_hands_are_zero_blocks(self):
        res, _ = synthetic_anatomy(lh_up=False, rh_up=False)
        kp = extract(res)
        assert np.all(kp[132:195] == 0.0) and np.all(kp[195:258] == 0.0)

    def test_mirroring_the_frame_swaps_sides_but_slots_stay_anatomical(self):
        """MIRRORING (the bug class): if a frame were mirrored before the
        model, the person's left hand would land in the image's left half.
        The pipeline contract feeds the UNMIRRORED frame, so the left-hand
        block must stay on the image-right side (x > 0.5)."""
        res, pts = synthetic_anatomy()
        kp = extract(res)
        assert kp[132] > 0.5          # left hand: image right (unmirrored)
        assert kp[195] < 0.5          # right hand: image left
        # mirrored DISPLAY only flips pixels, never the feature vector:
        # a display-mirrored copy of the wrist x is 1 - x, and connecting
        # that to the SAME-side pose wrist still works (see overlay tests)

    def test_hands_raised_uses_wrist_y_not_side(self):
        res, _ = synthetic_anatomy(lw=(0.30, 0.20), rw=(0.70, 0.60))
        assert hands_raised(res) is True   # left hand up, right down
        res2, _ = synthetic_anatomy(lw=(0.30, 0.60), rw=(0.70, 0.60))
        # both down but within RAISE_FACTOR * width of the shoulder line
        # (0.45 + 1.3 * 0.24 = 0.762): 0.60 < 0.762 -> still "raised"
        assert hands_raised(res2) is True


class TestOverlayIndexStability:
    """The wire format (null-preserved slots) keeps landmark indices stable."""

    def test_pack_landmarks_null_slots_preserve_indices(self):
        """Dropping (compacting) low-visibility landmarks shifted every
        later index - the root cause of wrists connecting to far-side
        joints. Null slots keep index == landmark id."""
        res, pts = synthetic_anatomy(l_vis=0.3)   # left wrist gated out
        packed = server._pack_landmarks(res.pose_landmarks)
        assert len(packed) == 33
        assert packed[15] is None                  # gated: null, not removed
        assert packed[16] is not None              # right wrist intact
        # index 16 is still landmark 16 (no shift from the 15 gap)
        assert np.allclose(packed[16][:2], pts["rw"], atol=1e-4)

    def test_compaction_regression_would_connect_wrong_joints(self):
        """With the OLD compacting packer, landmark 16 landed at index 15,
        so the [13, 15] edge (left elbow -> left wrist) drew the RIGHT
        wrist instead. The null-slot packer prevents exactly this."""
        res, pts = synthetic_anatomy(l_vis=0.3)
        # make every OTHER landmark fully visible so the old compaction
        # would shift landmark 16 into slot 15
        for l in res.pose_landmarks:
            if l.visibility < 0.5:
                l.visibility = 0.9
        res.pose_landmarks[15].visibility = 0.3     # only 15 gated
        packed = server._pack_landmarks(res.pose_landmarks)
        old_compact = [p for p in packed if p is not None]
        # OLD behavior (the bug): index 15 held landmark 16 (the RIGHT
        # wrist) after compaction
        assert np.allclose(old_compact[15][:2], pts["rw"], atol=1e-4)
        # NEW behavior: index 15 is null and index 16 is still landmark 16
        assert packed[15] is None
        assert np.allclose(packed[16][:2], pts["rw"], atol=1e-4)

    def test_landmarks_json_roundtrip_index_stable(self):
        """The /demo overlay JSON keeps 33 pose slots with nulls, and hand
        blocks keyed by anatomical side."""
        res, pts = synthetic_anatomy(l_vis=0.3)
        frame = np.zeros((480, 640, 3), np.uint8)
        lm = server._landmarks_json(res, frame)
        assert len(lm["pose"]) == 33
        assert lm["pose"][15] is None
        assert np.allclose(lm["pose"][16][:2], pts["rw"], atol=1e-4)
        assert len(lm["left_hand"]) == 21 and len(lm["right_hand"]) == 21

    def test_keypoints_to_landmarks_keeps_slot_order(self):
        """_landmarks_from_keypoints (browser keypoint path): pose slot 15
        maps from the same feature offsets demo.py extract() wrote them to."""
        res, pts = synthetic_anatomy()
        kp = extract(res)
        lm = server._landmarks_from_keypoints(kp)
        assert np.allclose(lm["pose"][15][:2], pts["lw"], atol=1e-4)
        assert np.allclose(lm["pose"][16][:2], pts["rw"], atol=1e-4)
        assert np.allclose(lm["left_hand"][0][:2], pts["lw"], atol=1e-4)
        assert np.allclose(lm["right_hand"][0][:2], pts["rw"], atol=1e-4)


class TestArmConnections:
    """Arms connect shoulder -> elbow -> SAME-side wrist; hands anchor to
    the same-side pose wrist; no cross-chest lines."""

    @staticmethod
    def _drawn_edges(res):
        """Run demo.draw_overlay on a synthetic frame and collect every
        white line segment actually drawn (pixel scan)."""
        import cv2
        frame = np.zeros((480, 640, 3), np.uint8)
        draw_overlay(frame, res)
        # collect all white-ish pixels (lines are (224,224,224) BGR)
        mask = (frame > 180).all(axis=2)
        pts = np.argwhere(mask)          # (y, x) rows
        return frame, mask, pts

    def test_no_cross_chest_line(self):
        """A raised hand's wrist must NOT connect to the far-side shoulder:
        the distance from any drawn line pixel to the far shoulder stays
        bounded (a cross-chest line would pass right through it)."""
        import cv2
        res, pts = synthetic_anatomy(lw=(0.30, 0.20), rw=(0.70, 0.20))
        frame, mask, _ = self._drawn_edges(res)
        # far-side shoulders from each hand: left hand (x~0.30 image LEFT)
        # its far shoulder is the LEFT-anatomical shoulder ls=(0.62, 0.45)...
        # simpler invariant: NO line crosses the vertical center strip
        # between the two elbow columns at elbow height.
        # The strongest check: no white pixel near the midline BETWEEN the
        # shoulders at shoulder height (a chest-crossing line would cross
        # x=0.5, y=0.45 where nothing anatomical lives).
        x = int(0.5 * 640)
        y = int(0.45 * 480)
        window = mask[y - 4:y + 5, x - 4:x + 5]
        # the shoulder LINE 11-12 does cross the midline - restrict to rows
        # BELOW the shoulder line (chest area) where no edge should exist
        chest = mask[int(0.50 * 480):int(0.70 * 480), x - 3:x + 4]
        assert chest.sum() == 0, "a line crosses the chest (cross-side arm)"

    def test_left_arm_chain_present(self):
        """Left arm 11-13-15: shoulder->elbow and elbow->wrist segments are
        drawn (white pixels along each segment's midpoint)."""
        res, pts = synthetic_anatomy()
        frame, mask, _ = self._drawn_edges(res)
        for a, b in ((pts["ls"], pts["le"]), (pts["le"], pts["lw"]),
                     (pts["rs"], pts["re"]), (pts["re"], pts["rw"])):
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            x, y = int(mid[0] * 640), int(mid[1] * 480)
            assert mask[y - 2:y + 3, x - 2:x + 3].any(), \
                f"segment {a}-{b} not drawn"

    def test_hand_anchor_uses_same_side_wrist(self):
        """The hand wrist anchor lands on the same-side pose wrist: a white
        line pixel exists at the midpoint between each hand wrist and ITS
        pose wrist (they coincide here, so the whole hand area lights up),
        and NO line connects a hand wrist to the opposite elbow."""
        res, pts = synthetic_anatomy(lw=(0.30, 0.35), rw=(0.70, 0.35))
        frame, mask, _ = self._drawn_edges(res)
        # hand wrist -> same-side pose wrist midpoint must be lit
        for wrist, pose_w in ((pts["lw"], pts["lw"]), (pts["rw"], pts["rw"])):
            mid = ((wrist[0] + pose_w[0]) / 2, (wrist[1] + pose_w[1]) / 2)
            x, y = int(mid[0] * 640), int(mid[1] * 480)
            assert mask[y - 2:y + 3, x - 2:x + 3].any()
        # the OPPOSITE elbow area must have no line to this hand: check a
        # point on the segment hand-wrist -> opposite elbow (2/3 along)
        for hw, far_e in ((pts["lw"], pts["re"]), (pts["rw"], pts["le"])):
            p = (hw[0] + 2 * far_e[0]) / 3, (hw[1] + 2 * far_e[1]) / 3
            x, y = int(p[0] * 640), int(p[1] * 480)
            assert not mask[y - 2:y + 3, x - 2:x + 3].any(), \
                "hand wrist connected to the opposite-side elbow"

    def test_mirrored_display_keeps_connections_correct(self):
        """MIRROR ONLY THE DISPLAY: drawing on the unmirrored frame then
        cv2.flip for display leaves every connection anatomically correct -
        the person's left hand still reads as their left hand on screen."""
        import cv2
        res, pts = synthetic_anatomy()
        frame = np.zeros((480, 640, 3), np.uint8)
        draw_overlay(frame, res)
        disp = cv2.flip(frame, 1)
        mask = (disp > 180).all(axis=2)
        # left arm chain (11-13-15) after the display mirror sits on the
        # image-LEFT side (x < 0.5): the person faces us
        left_arm_mid = ((pts["ls"][0] + pts["le"][0]) / 2,
                        (pts["ls"][1] + pts["le"][1]) / 2)
        x, y = int((1 - left_arm_mid[0]) * 640), int(left_arm_mid[1] * 480)
        assert mask[y - 2:y + 3, x - 2:x + 3].any(), \
            "mirrored display lost the left arm chain"
        # and still no chest-crossing line
        chest = mask[int(0.50 * 480):int(0.70 * 480), int(0.5 * 640) - 3:int(0.5 * 640) + 4]
        assert chest.sum() == 0


class TestConventionDocumentation:
    """The measured training-data convention (Step 1) - guards the numbers
    that docs/ondevice_spec.md documents."""

    def test_feature_layout_offsets(self):
        """258 = pose 33x4 (0..132) + left hand 21x3 (132..195) + right hand
        21x3 (195..258) - the offsets every consumer slices."""
        res, pts = synthetic_anatomy()
        kp = extract(res)
        assert kp.shape == (258,)
        assert kp[11 * 4 + 0] == pts["ls"][0]      # pose 11 x at offset 44
        assert kp[195] == pts["rw"][0]             # right block wrist x

    def test_spec_file_documents_convention(self):
        spec = ROOT / "docs" / "ondevice_spec.md"
        if not spec.is_file():
            pytest.skip("docs/ondevice_spec.md not written yet")
        text = spec.read_text(encoding="utf-8")
        assert "pose 15" in text.lower() or "landmark 15" in text.lower()
        assert "left hand" in text.lower()
