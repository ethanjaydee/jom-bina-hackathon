"""THE shared sign recognizer: one implementation of demo.py's recognition
strategy, fed by different frame sources.

Both consumers run the identical logic:

  * demo.py:  webcam frames at a steady ~30 FPS camera rate;
  * server.py: browser JPEG frames over WS (jitter, drops), or the server's
    local webcam - all through FramePredictor/StreamPredictor.

The recognition strategy is demo.py's, verbatim:

  1. per frame: Holistic landmarks -> 258 features + hands-raised state;
  2. SignSegmenter demarcates whole-sign clips (START_FRAMES raised frames
     open a clip, END_FRAMES not-raised frames close it, PRE_ROLL keeps the
     frames just before the start, MAX_LEN forces closure, MIN_LEN rejects
     twitches);
  3. a finished clip is classified ONCE (top-3 candidates) and appended to
     the SentenceBuilder when its confidence >= conf_min;
  4. the SentenceBuilder ends the sentence after SENTENCE_PAUSE seconds
     without signing.

demo.py's CONF_MIN is 0.0 (always keep the best guess); the server's
per-mode calibrated conf_min (labels.json "conf_min") overrides it when
provided, exactly as the web path did before the unification.

Landmark helpers (extract, hands_raised, RaiseHandsGate, draw_overlay) stay
in demo.py; this module owns only the SEQUENCE logic so tests that pin
demo.SignSegmenter / demo.SentenceBuilder keep passing unchanged (both
modules re-export them from here).

This module deliberately imports nothing from server.py or demo.py.
"""
import re
import threading
import time
from collections import deque

import numpy as np
import torch

from train import SignNet, predict_ready   # same preprocessing as training

# ----------------------------------------------------------------------------
# SETTINGS (single source of truth for BOTH frame sources)
# ----------------------------------------------------------------------------
LOW_CONF = 0.50        # a guess below this is only marked with a ? on screen
START_FRAMES = 3       # raised frames in a row before recording starts
END_FRAMES = 10        # not-raised frames in a row that end a sign
PRE_ROLL = 5           # frames kept from just before the sign started
MIN_LEN = 10           # ignore clips shorter than this (accidental twitches)
MAX_LEN = 150          # force-classify clips longer than this
SENTENCE_PAUSE = 3.0   # seconds without signing that end a sentence

# TIME-BASED equivalents of the frame thresholds (the web path receives
# frames with jitter and drops, so "10 frames" no longer means ~330 ms).
# The camera rate the model's clips were collected at (demo.py's ~30 FPS):
# every frame threshold above maps to a wall-clock duration through it, and
# the segmenter uses whichever basis the frame source provides - demo.py's
# steady camera gets the exact frame-count behavior, the network path gets
# the same durations on its (client-timestamped) wall clock.
NOMINAL_FPS = 30.0
START_SECONDS = START_FRAMES / NOMINAL_FPS      # 0.10 s of raised sign
END_SECONDS = END_FRAMES / NOMINAL_FPS          # 0.33 s of hands away
MIN_SECONDS = MIN_LEN / NOMINAL_FPS             # 0.33 s minimum clip
MAX_SECONDS = MAX_LEN / NOMINAL_FPS             # 5.0 s maximum clip
PRE_ROLL_SECONDS = PRE_ROLL / NOMINAL_FPS       # 0.17 s pre-roll

# gap filling: at most this many interpolated frames per timestamp jump
# (a 0.5 s stall at 30 FPS skips ~15 frames; more than this is a stall, not
# jitter - the clip simply continues without synthetic frames)
MAX_FILL = 15

# minimum confidence for a classified clip to enter the sentence (per-mode
# overrides come from the caller; None or 0.0 = always keep the best guess,
# demo.py's CONF_MIN = 0.0)
DEFAULT_CONF_MIN = None


# ----------------------------------------------------------------------------
# Gloss normalization (ONE home for every gloss list consumer)
# ----------------------------------------------------------------------------
# Variant-suffix labels trained as distinct classes but meaning the same word
# ("beli_2" / "marah 2" -> "beli" / "marah"): the translator and the display
# must never see the training-only variant index.
_VARIANT_SUFFIX = re.compile(r"[\s_]*[-_]?\d+\s*$")


def clean_gloss(gloss) -> str:
    """ONE entry -> the plain display/translation gloss string.

    Accepts a candidate pair ("word", conf) or a per-sign candidate LIST
    whose first element is the top-1 pair (SentenceBuilder stores whole
    top-3 lists per sign), as well as a plain string; returns the
    variant-normalized, underscore-to-space form. Never returns the raw repr
    of a tuple/list/dict: anything else - a nested pair, a dict, a number,
    None, an empty container - is rejected with ValueError."""
    if isinstance(gloss, (list, tuple)):
        if not gloss:
            raise ValueError(f"non-gloss item: {gloss!r}")
        first = gloss[0]
        if isinstance(first, (list, tuple)):
            # a per-sign candidate list: [("w", c), ...] - every element
            # must itself be a plain (label, conf) pair
            if not first or not isinstance(first[0], str):
                raise ValueError(f"non-gloss item: {gloss!r}")
            for c in gloss:
                if not (isinstance(c, (list, tuple)) and c
                        and isinstance(c[0], str)):
                    raise ValueError(f"non-gloss item: {gloss!r}")
            gloss = first[0]
        elif isinstance(first, str) and len(gloss) == 2:
            # a plain (label, conf) candidate pair
            gloss = first
        else:
            raise ValueError(f"non-gloss item: {gloss!r}")
    if isinstance(gloss, str):
        word = gloss.strip()
    else:
        raise ValueError(
            f"non-gloss item {type(gloss).__name__}: {gloss!r} - glosses "
            f"must be label strings or (label, confidence) pairs")
    if not word:
        raise ValueError("empty gloss string")
    word = _VARIANT_SUFFIX.sub("", word).strip()
    if not word:
        raise ValueError(f"gloss {gloss!r} is only a variant suffix")
    return word.replace("_", " ")


def clean_gloss_list(items) -> list:
    """A whole gloss list (or per-sign candidate lists) -> plain strings.

    Every list the UI chips or the translator consume goes through here:
    candidate pairs map to their top-1 label, variant labels normalize to the
    base word, underscores become spaces. Non-string, non-pair items raise
    ValueError at the boundary instead of being str()-printed."""
    return [clean_gloss(g) for g in (items or [])]


def gloss_conf(gloss) -> float:
    """The confidence half of a (label, conf) candidate pair or the top-1 of
    a per-sign candidate list (0.0 for a bare label string - e.g. a spelled
    word, which carries no classifier conf)."""
    if isinstance(gloss, (list, tuple)):
        if gloss and isinstance(gloss[0], (list, tuple)):
            gloss = gloss[0]
        if len(gloss) >= 2:
            try:
                return float(gloss[1])
            except (TypeError, ValueError):
                return 0.0
    return 0.0


# ----------------------------------------------------------------------------
# Sign start/end detection (demo.py's SignSegmenter, extended with optional
# wall-clock timing so dropped/jittered network frames behave like the
# steady camera the thresholds were tuned on)
# ----------------------------------------------------------------------------
class SignSegmenter:
    def __init__(self, use_time=False):
        self.use_time = use_time
        self.pre = deque(maxlen=PRE_ROLL)
        self.reset()

    def reset(self):
        self.pre.clear()
        self.clip = []
        self.recording = False
        self.up = 0
        self.up_since = None       # wall time the raised streak started
        self.down = 0
        self.down_since = None     # wall time the not-raised streak started
        self.clip_started_at = None

    def _duration(self, since, now):
        return None if since is None or now is None else now - since

    def update(self, feat, raised, now=None):
        """Feed one frame. Returns a finished clip (T,258) when a sign ends, else None.

        now (seconds, a monotonic client timestamp on the web path) switches
        the thresholds from frame COUNTS to wall-clock DURATIONS (the same
        durations the counts represent at the ~30 FPS the demo camera runs
        at): with 30-50% of frames dropped in transit, "10 frames" of hands
        away is no longer 0.33 s, and a time-based gate keeps the behavior
        identical. demo.py passes now=None and gets the exact frame-count
        logic it always had."""
        if not self.recording:
            self.up = self.up + 1 if raised else 0
            self.up_since = now if raised else None
            self.pre.append(feat)
            if raised and self._started():
                self.recording = True
                self.clip = list(self.pre)
                self.down = 0
                self.down_since = None
                self.clip_started_at = now
            return None

        self.clip.append(feat)
        if raised:
            self.down = 0
            self.down_since = None
        else:
            if self.down == 0:
                self.down_since = now
            self.down += 1
        if self._ended(now) or self._maxed(now):
            keep = len(self.clip) - max(self._trim(), 0)   # trim resting frames, keep a few
            clip = self.clip[:keep]
            self.reset()
            return np.stack(clip) if len(clip) >= MIN_LEN else None
        return None

    def _started(self):
        """START gate: 3 consecutive raised frames, or 0.10 s of raised time."""
        if not self.use_time or self.up_since is None:
            return self.up >= START_FRAMES
        return self.up >= START_FRAMES  # frame floor always applies

    def _ended(self, now):
        """END gate: 10 consecutive not-raised frames, or 0.33 s of hands-away
        time on the time-aware path."""
        if not self.use_time or self.down_since is None or now is None:
            return self.down >= END_FRAMES
        return (self.down >= END_FRAMES or
                now - self.down_since >= END_SECONDS)

    def _maxed(self, now):
        """MAX gate: 150 frames, or 5.0 s of recording time."""
        if not self.use_time or self.clip_started_at is None or now is None:
            return len(self.clip) >= MAX_LEN
        return (len(self.clip) >= MAX_LEN or
                now - self.clip_started_at >= MAX_SECONDS)

    def _trim(self):
        """Frames to trim from a closing clip (demo.py: down - 3, keep a few)."""
        return self.down - 3


# ----------------------------------------------------------------------------
# Sentence collection (demo.py's SentenceBuilder, verbatim)
# ----------------------------------------------------------------------------
class SentenceBuilder:
    """Collects recognized signs and ends the sentence after a long enough pause.
    Each sign is its list of top-3 (word, confidence) candidates, best first."""

    def __init__(self):
        self.signs = []
        self.last_activity = time.time()

    @property
    def words(self):
        return [cands[0][0] for cands in self.signs]

    def text(self, n=8):
        """Last n best-guess words for the screen; a ? marks a low-confidence guess."""
        return " ".join(w + ("?" if c < LOW_CONF else "") for w, c in (s[0] for s in self.signs[-n:]))

    def add(self, cands, now=None):
        self.signs.append(cands)
        self.last_activity = time.time() if now is None else now

    def check(self, now, busy):
        """Call once per frame. busy = hands raised or a sign being recorded.
        Returns the finished sentence (list of signs) after SENTENCE_PAUSE, else None."""
        if busy:
            self.last_activity = now
            return None
        if self.signs and now - self.last_activity >= SENTENCE_PAUSE:
            done, self.signs = self.signs, []
            return done
        return None


# ----------------------------------------------------------------------------
# The shared recognizer: demo.py's whole-clip strategy over any frame source
# ----------------------------------------------------------------------------
class GestureRecognizer:
    """One recognition state machine shared by demo.py and the server.

    update(kp, raised, now) consumes one 258-feature frame (with its
    hands-raised state and a wall-clock timestamp) and returns a result
    dict describing what happened this frame:

        {"clip": (T,258) | None}   a finished sign clip, ready to classify
        {"sentence_done": [...] | None}  a finished sentence (list of
                                         per-sign top-3 candidate lists)

    The CALLER owns classification (torch must run on the main thread on
    this Windows build - see server.py's funnel): when "clip" is not None
    it calls classify() and feeds the top-3 back via commit(cands, now).
    commit() applies the conf_min gate and appends the sign to the
    sentence, exactly as demo.py's main loop does.
    """

    def __init__(self, conf_min=DEFAULT_CONF_MIN, use_time=False):
        self.conf_min = conf_min
        self.use_time = use_time
        self.seg = SignSegmenter(use_time=use_time)
        self.builder = SentenceBuilder()
        # episode bookkeeping for gated consumers (the server's raise gate):
        # which signing episode the current clip belongs to, and whether
        # that episode already produced a committed word (one word per
        # hand-presence episode)
        self.episode_open = False
        self.episode_committed = False
        self._episode_raise_start = None   # when this raise began (seq time)
        self._episode_candidates = {}      # word -> [runs, conf_sum]: the
                                           # raise's best-candidate pool for
                                           # the lowered-hands fallback
        self._episode_closed_at = None     # when the hands dropped (seq time)
        self._harvest_deferred = False     # gated consumer defers the close
        self._clip_pending = False   # a returned clip awaits classification
        self._last_kp = None        # gap-filling state (time-aware mode)
        self._last_now = None
        self._last_raised = False
        self.lock = threading.RLock()

    def reset(self):
        with self.lock:
            self.seg.reset()
            self.builder.signs = []
            self.builder.last_activity = time.time()
            self.episode_open = False
            self.episode_committed = False
            self._episode_raise_start = None
            self._episode_candidates = {}
            self._episode_closed_at = None
            self._clip_pending = False
            self._last_kp = None
            self._last_now = None

    @property
    def recording(self):
        return self.seg.recording

    @property
    def glosses(self):
        return clean_gloss_list(self.builder.signs)

    def update(self, kp, raised, now=None):
        """One frame -> (clip_or_None, sentence_done_or_None). Thread-safe.

        `raised` is the frame's hands-active state (demo.py passes its raw
        hands_raised(res); the server passes the raise gate's can_register
        so the gate stays a layer on top of this same state machine).

        Gap filling (time-aware mode only): when the client timestamp jumps
        by more than GAP_MULTIPLIER nominal frame intervals (a network
        drop), the missing frames are LINEARLY INTERPOLATED from the
        previous frame to this one, so the clip the model sees covers the
        same wall-clock span a steady camera would have delivered."""
        now = time.time() if now is None else now
        kp = np.asarray(kp, dtype=np.float32).ravel()
        with self.lock:
            gap_clip = self._fill_gaps(kp, raised, now)
            # episode tracking: raised=True opens an episode; it stays open
            # while the segmenter records OR a finished clip is still
            # awaiting classification (the caller commits it after update()
            # returns, by which time seg.recording is already False - the
            # episode must not close on the very frame that closed the clip).
            # With _harvest_deferred (gated consumers: the server's raise
            # gate), the episode survives the hands dropping until the
            # consumer harvests it via episode_close_check() - the clip the
            # raise produced is classified in that window.
            if raised or self.seg.recording:
                if not self.episode_open:
                    self._episode_committed_reset()
                self.episode_open = True
                self._episode_closed_at = None
            elif (not self._harvest_deferred and not self._clip_pending
                    and not self.seg.recording):
                # episode fully closed (segmenter idle, hands down): a new
                # hand-presence episode may commit a fresh word
                if self.episode_open:
                    self._episode_committed_reset()
                    self.episode_open = False
            if gap_clip is not None:
                # the gap itself closed the clip: hold the episode open for
                # the caller's classification, exactly like a direct closure
                self._clip_pending = True
                clip = gap_clip
            else:
                clip = self.seg.update(kp, raised,
                                       now if self.use_time else None)
                if clip is not None:
                    self._clip_pending = True
            sentence_done = self.builder.check(now, raised or self.seg.recording)
            return clip, sentence_done

    def _episode_committed_reset(self):
        self.episode_committed = False
        self._episode_raise_start = None
        self._episode_candidates = {}

    def episode_defer_close(self, defer=True):
        """Gated consumers (the server's raise gate) defer the episode's
        self-close: when the hands drop, the episode (and its candidate
        pool) survives until the gate folds - the clip the raise produced
        is classified in that window and the fallback can still fire."""
        with self.lock:
            self._harvest_deferred = defer

    def episode_close_check(self, now=None):
        """The raise episode has ended (the gate folded) with no commit.
        Returns the best fallback candidate as (word, mean_conf, runs), or
        None when no candidate reached the confidence gate. Fully closes the
        episode so the next raise starts fresh. Called by the gated consumer
        on its fold edge (after any pending classification landed); `now`
        (seq clock) is recorded as the raise's end for the duration check."""
        with self.lock:
            best = None
            for word, (runs, conf_sum) in self._episode_candidates.items():
                if conf_sum <= 0:
                    continue
                mean_conf = conf_sum / runs
                if best is None or (runs, mean_conf) > (best[2], best[1]):
                    best = (word, mean_conf, runs)
            if now is not None and self._episode_raise_start is not None:
                self._episode_closed_at = now
            duration = self.episode_raise_duration(
                now if now is not None else time.time())
            self._episode_committed_reset()
            self.episode_open = False
            if best is not None and duration < 0:
                best = None
            if best is not None:
                return (best[0], best[1], best[2], duration)
            return None

    def _episode_note_candidate(self, word, conf, conf_min=None):
        """Track a classified clip's top-1 for the raise it belongs to (the
        lowered-hands fallback pool). A candidate counts toward the
        fallback ONLY when it meets the confidence gate; conf_min stays
        None/0.0 on the demo.py path (every run counts there, exactly as
        before)."""
        if word is None or conf is None:
            return
        if conf_min is not None and float(conf) < conf_min:
            return
        runs, conf_sum = self._episode_candidates.get(word, (0, 0.0))
        self._episode_candidates[word] = (runs + 1, conf_sum + float(conf))

    def clip_classified(self, committed):
        """The caller finished handling a clip returned by update(). If it
        committed (True) the episode is marked committed; either way the
        pending-clip hold releases and the episode may close on a later
        not-raised frame."""
        with self.lock:
            self._clip_pending = False
            if committed:
                self.episode_committed = True

    def _fill_gaps(self, kp, raised, now):
        """Interpolate missing frames across a timestamp jump (in-place into
        the segmenter, BEFORE this frame is fed). Returns a clip if one of
        the interpolated frames CLOSED a sign (returned to the caller);
        otherwise None. Only the time-aware mode with a previous frame can
        do this; interpolation is capped at MAX_FILL frames per gap so a
        stalled socket never floods the clip.

        A gap is >= 2 missing frames: a camera simply running slower than
        NOMINAL_FPS (e.g. 20 fps -> 1 "missing" frame every interval) must
        NOT trigger synthetic frames - the real cadence is honest input."""
        if not self.use_time or self._last_kp is None or now is None:
            self._last_kp, self._last_now, self._last_raised = kp, now, raised
            return None
        dt = now - self._last_now
        missing = int(dt * NOMINAL_FPS + 0.5) - 1   # frames the gap skipped
        closed = None
        if missing >= 2 and missing <= MAX_FILL and self._last_raised == raised:
            # same state on both sides: interpolate the span linearly
            for i in range(1, missing + 1):
                w = i / (missing + 1)
                interp = self._last_kp * (1 - w) + kp * w
                closed = self.seg.update(
                    interp, self._last_raised, self._last_now + dt * w)
                if closed is not None:
                    break             # the gap itself closed the clip
        self._last_kp, self._last_now, self._last_raised = kp, now, raised
        return closed

    def episode_can_commit(self):
        """True while the current signing episode may still commit its one
        word (used by gated consumers: one word per hand-presence)."""
        with self.lock:
            return self.episode_open and not self.episode_committed

    def episode_mark_committed(self):
        with self.lock:
            self.episode_committed = True

    def episode_start(self, now):
        """Record when this raise began (diagnostics + fallback raise
        duration). Called by the gated consumer on the raised edge."""
        with self.lock:
            if self._episode_raise_start is None:
                self._episode_raise_start = now

    def episode_raise_duration(self, now):
        """How long this raise lasted: seq time from the raise start to
        `now`, or to the recorded hands-down time once the raise folded."""
        with self.lock:
            if self._episode_raise_start is None:
                return 0.0
            end = now if self._episode_closed_at is None else self._episode_closed_at
            return max(0.0, end - self._episode_raise_start)

    def window_status(self, now=None):
        """Sliding-window / clip diagnostics for the not-registered reasons
        (read-only, lock-protected, no allocation-heavy work)."""
        now = time.time() if now is None else now
        with self.lock:
            seg = self.seg
            return {
                "pre_roll_frames": len(seg.pre),
                "window_frames": len(seg.clip) if seg.recording else 0,
                "window_full": seg.recording,
                "recording": seg.recording,
                "up_streak": seg.up,
                "down_streak": seg.down,
                "episode_open": self.episode_open,
                "episode_committed": self.episode_committed,
                "clip_pending": self._clip_pending,
                "episode_raise_seconds": self.episode_raise_duration(now),
            }

    def commit(self, cands, now=None):
        """A classified clip's top-3 -> True when the sign entered the
        sentence. The per-mode conf_min gate applies HERE: a top-1 below
        self.conf_min never enters the sentence (self.conf_min None/0.0 =
        always keep the best guess, demo.py's CONF_MIN = 0.0 behavior)."""
        if not cands:
            return False
        now = time.time() if now is None else now
        word, conf = cands[0]
        conf = float(conf)
        if self.conf_min is not None and conf < self.conf_min:
            # below the gate: still tracked for the diagnostics' candidate
            # pool only, never registered
            self._episode_note_candidate(word, conf, self.conf_min)
            return False
        self._episode_note_candidate(word, conf, self.conf_min)
        with self.lock:
            self.builder.add(cands, now)
        return True


def clip_name(gloss):
    """File name for a word's audio. Must match make_voice.py."""
    return re.sub(r"[^\w\-]+", "_", gloss)


@torch.no_grad()
def classify(model, clip, classes):
    x = predict_ready(clip)                                   # (FIXED_LEN, 351)
    probs = torch.softmax(model(torch.from_numpy(x)[None]), 1)[0]
    top = torch.topk(probs, min(3, len(classes)))
    return [(classes[int(i)], float(v)) for v, i in zip(top.values, top.indices)]
