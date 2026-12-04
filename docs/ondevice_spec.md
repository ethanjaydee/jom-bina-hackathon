# Server-Side Recognition Pipeline Spec

The browser captures camera frames and previews them locally. All landmark
detection, SignNet/Spell inference, hold logic, and gloss assembly run on the
Python server. The server returns predictions and normalized 2D landmarks for
the HUD and overlay; no recognition models are downloaded or run in the
browser.

## Frame and recognition path

1. `/demo` captures an unmirrored 640×480 camera frame and previews the
   mirrored image locally.
2. The browser resizes each frame to 256×192, encodes JPEG at quality 0.55,
   and sends the bytes over `/ws/stream`. The browser permits up to two
   requests in flight. The server's one-slot latest-frame buffer replaces
   unread frames, avoiding an accumulating backlog.
3. The server reuses its Holistic landmarker in VIDEO mode with monotonically
   increasing timestamps. It extracts the 258-feature vector, normalizes and
   resamples the active sequence, then runs the selected BIM, ASL, or Spell
   model. PyTorch inference stays on the main thread.
4. The response includes the current prediction, gloss and sentence state,
   and compact normalized landmarks. The browser draws the returned points
   over its local preview. The overlay uses red nodes, white rings/lines, and
   same-side arm/hand connections.

`POST /api/predict_frame` remains available for multipart JPEG clients. With
`ISYARATKU_FRAME_SOURCE=local` (the default), `/api/start` without the
`source=browser` override opens the server's local webcam; desktop `demo.py`
also continues to use the local webcam. Set
`ISYARATKU_FRAME_SOURCE=browser` for cloud deployments without a server
camera. `/api/profile` reports optional per-stage timings when the server is
started with `ISYARATKU_PROFILE=1`.

## Feature layout and left/right convention

The training data uses MediaPipe Holistic's anatomical slots from
**unmirrored** frames:

| Features | Contents |
|---|---|
| `0..132` | Pose, 33 × (x, y, z, visibility) |
| `132..195` | Anatomical left hand, 21 × (x, y, z) |
| `195..258` | Anatomical right hand, 21 × (x, y, z) |

Missing hands are represented by 63 zero values in that hand's block. Pose
visibility affects drawing only; low-visibility points are returned as null
slots so landmark indices remain stable.

* Pose landmark 15 is the signer's anatomical **left wrist** (usually image
  right in an unmirrored frame); landmark 16 is the anatomical **right wrist**.
* The left-hand block is anchored to pose landmark 15; the right-hand block
  is anchored to pose landmark 16. Never swap slots based on the mirrored
  display or connect a hand to the opposite-side arm.
* Mirror only the preview and overlay (`x → 1 − x`). Never mirror frames sent
  to the detector.
* The arm edges are 11→13→15 (left) and 12→14→16 (right). Hands connect to
  their same-side wrist. `tests/test_left_right.py` pins slot order, null-slot
  stability, and the drawn overlay with synthetic anatomy.

The held-out BIM measurement (1,484 clips / 93,040 frames) found the
left-hand wrist closest to pose 15 in 81.8% of measured frames (median
distance 0.082 shoulder-widths), and the right-hand wrist closest to pose 16
in 84.7% (median 0.076). Crossed-side pairings were over one shoulder-width
away.

## Model input and hold logic

The 258-feature sequence is normalized to 351 features by
`train.normalize()`: pose XYZ is shoulder-centered/scaled, and each hand
contributes body-relative and wrist-relative coordinates. Missing hands stay
zero after masking. BIM sequences are resampled to 64 frames; ASL sequences
to 30 frames.

The server-side `GlossHoldTracker` requires the same qualifying top
prediction for at least 0.35 seconds and three agreeing classifier runs.
Confidence averaging can shorten the hold to 0.25 seconds at the configured
high-confidence threshold. A 0.1-second grace bridges brief prediction
flicker; hands leaving the frame release the hold. A 1.6-second hands-away
pause ends the sentence. Spell mode uses its own 1-second letter dwell,
duplicate cooldown, and 2.5-second hands-away auto-commit.

## Runtime assets

The server uses the root `holistic_landmarker.task` and `hand_landmarker.task`
files. The Docker image copies both to `/app`; keep their filenames and paths
in sync with `server.py` and `demo.py`. Model weights and labels remain under
`out/` and are not browser assets.
