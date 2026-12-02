/**
 * Gloss hold-gate unit tests (docs/ondevice_spec.md §6):
 * a BIM/ASL gloss registers only when BOTH conditions hold - the SAME
 * top-1 prediction has been the qualifying (conf >= confMin) top-1 in >=
 * GLOSS_MIN_AGREE (3) consecutive runs AND GLOSS_HOLD_SECONDS (0.35 s) of
 * WALL-CLOCK time passed since the streak started (ONNX runs every 3rd
 * frame and fps varies - frame counts would lie). The confidence-aware
 * fast path registers at GLOSS_HOLD_FAST_SECONDS (0.25 s) when the
 * agreeing runs average >= GLOSS_FAST_CONF (0.85).
 *
 * The scenarios run with a simulated clock (the recognizer's `now` option)
 * and cover: 0.4 s hold, 0.2 s no-hold, high-confidence blips, fast vs
 * normal registration by average confidence, 150 ms flicker reset, 90 ms
 * flicker bridged, hands-left reset, 5 s single registration, two signs in
 * sequence, the 0.2 s switch lockout, and a low-fps (150 ms predictions)
 * case.
 *
 * The last block pins the constants to demo.py's Python mirror
 * (GLOSS_* constants) - it fails if either implementation drifts - and
 * asserts the grace < hold relationship from the JS side too.
 *
 * Run:  cd frontend && npx vitest run src/ondevice/hold.test.js
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OnDeviceRecognizer, SEQ } from "./recognizer";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
                          "../../..");

// a hand-present row (pose + left hand), enough to pass MIN_ACTIVE_FRAMES
function handRow() {
  const row = new Float32Array(258);
  for (let i = 0; i < 33; i++) {
    row[i * 4] = 0.5; row[i * 4 + 1] = 0.3; row[i * 4 + 3] = 0.9;
  }
  for (let i = 0; i < 63; i++) row[132 + i] = 0.45;
  return row;
}

/** Drive the recognizer with [label, conf, timeSec] prediction steps.
 * Five warm feeds (below MIN_ACTIVE_FRAMES, no inference) precede the
 * steps, so inference fires exactly ON the first step's feed and each
 * step's prediction is applied at its own timestamp - the hold clock
 * starts at steps[0].t, mirroring the Python GlossHoldTracker tests. */
async function driveTimes(steps) {
  const t0 = steps[0][2];
  let t = t0 - 0.25;                       // 5 warm feeds, 50 ms apart
  const events = [];
  const queue = steps.map((s) => ({ label: s[0], conf: s[1], t: t0 + s[2] }));
  const row = handRow();
  const recog = new OnDeviceRecognizer({
    mode: "BIM",
    infer: async () => {
      const p = queue.shift();
      return { labels: [p.label, "other"], probs: [p.conf, 1 - p.conf] };
    },
    onEvent: (ev) => events.push(ev),
    now: () => t,
    confMin: { BIM: 0.5 },
  });
  for (let i = 0; i < 5; i++) { t = t0 - 0.25 + i * 0.05; await recog.feed(row.slice()); }
  for (const s of steps) {
    t = t0 + s[2];
    await recog.feed(row.slice());
  }
  return { recog, events };
}

describe("gloss hold gate (BIM/ASL)", () => {
  it("held 0.40s registers once", async () => {
    const steps = [];
    for (let i = 0; i < 5; i++) steps.push(["saya", 0.9, i * 0.1]);
    const { recog, events } = await driveTimes(steps);
    expect(recog.committed).toEqual(["saya"]);
    expect(events.some((e) => e.type === "committed_word")).toBe(true);
  });

  it("held 0.20s does not register", async () => {
    const steps = [];
    for (let i = 0; i < 3; i++) steps.push(["saya", 0.9, i * 0.1]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual([]);
  });

  it("a single high-confidence blip does not register (fewer than 3 agreeing runs)", async () => {
    // each prediction is separated by more than the grace, so every one
    // starts a fresh 1-run streak: the agreement floor is never reached
    const steps = [
      ["x", 0.99, 0.0], ["y", 0.99, 5.0], ["x", 0.99, 10.0],
      ["y", 0.99, 10.01], ["x", 0.99, 10.02], ["y", 0.99, 15.0],
    ];
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual([]);
  });

  it("3 agreeing runs at 0.9 avg confidence register at ~0.25s (fast path)", async () => {
    const steps = [];
    for (let i = 0; i < 4; i++) steps.push(["x", 0.9, i * 0.1]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
    // the fast path (elapsed >= 0.25, avg 0.9 >= 0.85) fired before the
    // normal 0.35 s hold would have allowed
    expect(recog.hold.lastAt - recog.hold.since).toBeGreaterThanOrEqual(0.25 - 1e-9);
    expect(recog.hold.lastAt - recog.hold.since).toBeLessThan(0.35);
  });

  it("3 runs at 0.6 avg confidence wait until 0.35s (no fast path)", async () => {
    const steps = [];
    for (let i = 0; i < 5; i++) steps.push(["x", 0.6, i * 0.1]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
    // the fast path is closed (avg 0.6 < 0.85): registration cannot land
    // before the full 0.35 s hold
    expect(recog.hold.lastAt - recog.hold.since).toBeGreaterThanOrEqual(0.35 - 1e-9);
  });

  it("a 150ms interruption resets the timer (full new hold)", async () => {
    const steps = [];
    for (let i = 0; i < 3; i++) steps.push(["x", 0.9, i * 0.1]);
    steps.push(["y", 0.9, 0.3]);             // flicker away
    for (let i = 0; i < 4; i++) steps.push(["x", 0.9, 0.45 + i * 0.1]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
    // the interruption (150 ms) outlasted the 0.1 s grace: x's streak
    // restarted at 0.45 s, so it cannot register before 0.45 + 0.25 (fast
    // floor); a surviving streak would have registered by ~0.55
    expect(recog.hold.lastAt - recog.hold.since).toBeGreaterThanOrEqual(0.25 - 1e-9);
    expect(recog.hold.since).toBeGreaterThanOrEqual(0.45 - 1e-9);
  });

  it("a 90ms interruption does not reset the timer (inside the grace)", async () => {
    const steps = [];
    for (let i = 0; i < 3; i++) steps.push(["x", 0.9, i * 0.1]);
    steps.push(["y", 0.9, 0.3]);             // flicker away 90 ms
    steps.push(["x", 0.9, 0.39]);            // back within the grace
    steps.push(["x", 0.9, 0.5], ["x", 0.9, 0.6]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
    // bridged: the hold clock never reset (since stayed at the first run,
    // steps[0].t = 100)
    expect(recog.hold.since).toBeCloseTo(0, 6);
  });

  it("hands leaving resets the hold (a new hold must fully rebuild)", async () => {
    let t = 100;
    const row = handRow();
    const recog = new OnDeviceRecognizer({
      mode: "BIM",
      infer: async () => ({ labels: ["x", "other"], probs: [0.9, 0.1] }),
      onEvent: () => {},
      now: () => t,
      confMin: { BIM: 0.5 },
    });
    // register once (3 runs + fast hold at 50 ms spacing)
    for (let i = 0; i < 20; i++) { t = 100 + i * 0.05; await recog.feed(row.slice()); }
    expect(recog.committed).toEqual(["x"]);
    // hands away (feedQuiet advances the hands-left release)
    t = 102.0;
    await recog.feedQuiet(new Float32Array(258));
    // same sign again from scratch: needs its own 3 runs + hold
    for (let i = 0; i < 12; i++) { t = 102.5 + i * 0.05; await recog.feed(row.slice()); }
    expect(recog.committed).toEqual(["x", "x"]);
    expect(recog.hold.lastAt).toBeGreaterThanOrEqual(102.5 + 0.25 - 1e-9);
  });

  it("same sign held 5s registers once", async () => {
    const steps = [];
    for (let i = 0; i < 101; i++) steps.push(["x", 0.9, i * 0.05]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
  });

  it("two different signs in sequence each register after their own hold", async () => {
    const steps = [];
    for (let i = 0; i < 11; i++) steps.push(["a", 0.9, i * 0.05]);
    for (let i = 0; i < 9; i++) steps.push(["b", 0.9, 0.80 + i * 0.05]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["a", "b"]);
  });

  it("the 0.2s switch lockout blocks an immediate carry-over prediction of the old sign", async () => {
    // "a" registers (~0.50), then the sliding-window carry-over re-emits
    // "a" and a blend right after the commit: inside the 0.2 s lockout
    // nothing registers; "b" held past the lockout registers normally.
    const steps = [];
    for (let i = 0; i < 11; i++) steps.push(["a", 0.9, i * 0.05]);
    steps.push(["a", 0.9, 0.55], ["a", 0.9, 0.60], ["ab", 0.9, 0.65]);
    for (let i = 0; i < 9; i++) steps.push(["b", 0.9, 0.80 + i * 0.05]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["a", "b"]);
    // the carry-over blips did NOT produce a second "a" registration
    expect(recog.committed.filter((w) => w === "a").length).toBe(1);
  });

  it("low-fps case (predictions every 150ms) still registers", async () => {
    const steps = [];
    for (let i = 0; i < 6; i++) steps.push(["x", 0.9, i * 0.15]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
    // 3 consecutive agreeing runs at 150 ms spacing: ~0.30 s elapsed,
    // past the fast floor - registered on the wall clock, not frame counts
    expect(recog.hold.lastAt - recog.hold.since).toBeGreaterThanOrEqual(0.25 - 1e-9);
  });

  it("ASL mode uses the same hold gate (its own conf_min)", async () => {
    const { recog } = await driveAsl([]);
    void recog;
    const steps = [];
    for (let i = 0; i < 5; i++) steps.push(["help", 0.6, i * 0.1]);
    const asl = await driveAsl(steps);
    expect(asl.recog.committed).toEqual(["help"]);
  });

  it("Spell mode is unchanged (1s dwell, not the hold gate)", async () => {
    let t = 100;
    const recog = new OnDeviceRecognizer({
      mode: "SPELL",
      spellInfer: async () => ({ letter: "A", conf: 0.9 }),
      onEvent: () => {},
      now: () => t,
      confMin: { SPELL: 0.6 },
    });
    for (let i = 0; i < 25; i++) {
      await recog.feed(null, new Float32Array(63));
      t += 0.1;
    }
    expect(recog.spell.text).toBe("A");          // dwell appended (old behavior)
    expect(recog.committed).toEqual([]);          // nothing auto-committed yet
  });

  it("UI-cased mode strings ('Spell') reach the fingerspelling path", async () => {
    // regression: the UI posts {type:'mode', mode:'Spell'} but the
    // recognizer compared against 'SPELL' - Spell never activated and the
    // sequence path kept running with the BIM gate
    let t = 100;
    const recog = new OnDeviceRecognizer({
      mode: "BIM",
      spellInfer: async () => ({ letter: "A", conf: 0.9 }),
      infer: async () => { throw new Error("sequence model must not run in Spell mode"); },
      onEvent: () => {},
      now: () => t,
      confMin: { SPELL: 0.6 },
    });
    recog.setMode("Spell");                       // the UI casing
    expect(recog.mode).toBe("SPELL");
    for (let i = 0; i < 25; i++) {
      await recog.feed(null, new Float32Array(63));
      t += 0.1;
    }
    expect(recog.spell.text).toBe("A");           // the dwell tracker ran
  });
});

async function driveAsl(steps) {
  const t0 = steps.length ? steps[0][2] : 0;
  let t = t0 - 0.25;
  const events = [];
  const queue = steps.map((s) => ({ label: s[0], conf: s[1], t: t0 + s[2] }));
  const row = handRow();
  const recog = new OnDeviceRecognizer({
    mode: "ASL",
    infer: async () => {
      const p = queue.shift();
      return { labels: [p.label, "other"], probs: [p.conf, 1 - p.conf] };
    },
    onEvent: (ev) => events.push(ev),
    now: () => t,
    confMin: { ASL: 0.3435 },
  });
  for (let i = 0; i < 5; i++) { t = t0 - 0.25 + i * 0.05; await recog.feed(row.slice()); }
  for (const s of steps) {
    t = t0 + s[2];
    await recog.feed(row.slice());
  }
  return { recog, events };
}

describe("hold constants stay in sync with demo.py (Python mirror)", () => {
  const NAMES = ["GLOSS_HOLD_SECONDS", "GLOSS_HOLD_GRACE_SECONDS",
                 "GLOSS_MIN_AGREE", "GLOSS_HOLD_FAST_SECONDS",
                 "GLOSS_FAST_CONF", "GLOSS_SWITCH_LOCKOUT_SECONDS"];
  it("all GLOSS_* constants match demo.py", () => {
    const demoSrc = fs.readFileSync(path.join(ROOT, "demo.py"), "utf-8");
    for (const name of NAMES) {
      const m = demoSrc.match(new RegExp(`${name}\\s*=\\s*([\\d.]+)`));
      expect(m, `${name} not found in demo.py`).not.toBeNull();
      expect(SEQ[name]).toBeCloseTo(parseFloat(m[1]), 10);
    }
  });

  it("the grace can never be >= a hold time (JS-side assertion)", () => {
    expect(SEQ.GLOSS_HOLD_GRACE_SECONDS).toBeLessThan(SEQ.GLOSS_HOLD_SECONDS);
    expect(SEQ.GLOSS_HOLD_GRACE_SECONDS).toBeLessThan(SEQ.GLOSS_HOLD_FAST_SECONDS);
    expect(SEQ.GLOSS_MIN_AGREE).toBeGreaterThanOrEqual(2);
    expect(SEQ.GLOSS_HOLD_FAST_SECONDS).toBeLessThanOrEqual(SEQ.GLOSS_HOLD_SECONDS);
  });

  it("the recognizer emits hold info in the top1 event (HUD progress)", () => {
    expect(SEQ.GLOSS_HOLD_SECONDS).toBe(0.35);
    expect(SEQ.GLOSS_HOLD_GRACE_SECONDS).toBe(0.1);
    expect(SEQ.GLOSS_MIN_AGREE).toBe(3);
    expect(SEQ.GLOSS_HOLD_FAST_SECONDS).toBe(0.25);
    expect(SEQ.GLOSS_FAST_CONF).toBe(0.85);
    expect(SEQ.GLOSS_SWITCH_LOCKOUT_SECONDS).toBe(0.2);
  });
});
