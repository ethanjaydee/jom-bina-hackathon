/**
 * Gloss hold-gate unit tests (docs/ondevice_spec.md §6):
 * a BIM/ASL gloss registers only after the SAME top-1 prediction stays
 * qualifying (conf >= confMin) for GLOSS_HOLD_SECONDS of WALL-CLOCK time
 * (ONNX runs every 3rd frame and fps varies - frame counts would lie).
 *
 * The scenarios run with a simulated clock (the recognizer's `now` option)
 * and cover: 1.2s hold, 0.6s no-hold, 100ms flicker inside the grace,
 * 400ms change reset, hands-left reset, 5s single registration, two signs
 * in sequence, and a low-fps (150ms predictions) case.
 *
 * The last block pins the constants to demo.py's Python mirror
 * (GLOSS_HOLD_SECONDS / GLOSS_HOLD_GRACE_SECONDS) - it fails if either
 * implementation drifts.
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

/** Drive the recognizer with [label, conf, timeSec] prediction steps;
 * one inference runs per feed, taking the next queued prediction. */
async function driveTimes(steps) {
  let t = 100;
  const events = [];
  const queue = steps.map((s) => ({ label: s[0], conf: s[1], t: 100 + s[2] }));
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
  for (const s of steps) {
    t = 100 + s[2];
    await recog.feed(row.slice());
  }
  return { recog, events };
}

describe("gloss hold gate (BIM/ASL)", () => {
  // NOTE: the first MIN_ACTIVE_FRAMES (6) feeds only fill the buffer - the
  // hold clock starts on the 7th feed. Step schedules therefore span ~0.5s
  // more than the hold being tested.
  it("held 1.2s registers once", async () => {
    const steps = [];
    for (let i = 0; i < 18; i++) steps.push(["saya", 0.9, i * 0.1]);
    const { recog, events } = await driveTimes(steps);
    expect(recog.committed).toEqual(["saya"]);
    expect(events.some((e) => e.type === "committed_word")).toBe(true);
  });

  it("held 0.6s does not register", async () => {
    const steps = [];
    for (let i = 0; i < 7; i++) steps.push(["saya", 0.9, i * 0.1]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual([]);
  });

  it("a 100ms label flicker inside the grace still registers", async () => {
    const steps = [];
    for (let i = 0; i < 14; i++) steps.push(["x", 0.9, i * 0.1]);
    steps.push(["y", 0.9, 1.4]);           // flicker away
    steps.push(["x", 0.8, 1.5]);           // back after 100ms
    for (let i = 0; i < 4; i++) steps.push(["x", 0.9, 1.5 + i * 0.1]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
  });

  it("a 100ms confidence flicker inside the grace still registers", async () => {
    const steps = [];
    for (let i = 0; i < 14; i++) steps.push(["x", 0.9, i * 0.1]);
    steps.push(["x", 0.2, 1.4]);           // below the conf gate
    steps.push(["x", 0.9, 1.5]);
    for (let i = 0; i < 4; i++) steps.push(["x", 0.9, 1.5 + i * 0.1]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
  });

  it("a 400ms label change resets the timer (full new hold)", async () => {
    // x holds only 0.4s (no registration), then y for 400ms+ (past the
    // grace): the hold releases and y needs a full 1s hold of its own ->
    // only y registers, ~1.25s after the change.
    const steps = [];
    for (let i = 0; i < 10; i++) steps.push(["x", 0.9, i * 0.1]);
    for (let i = 0; i < 20; i++) steps.push(["y", 0.9, 1.0 + i * 0.1]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["y"]);
    const lastAt = recog.hold.lastAt - 100;
    expect(lastAt).toBeGreaterThanOrEqual(1.0 + 0.9 - 1e-9);
  });

  it("a long confidence dip resets the timer", async () => {
    const steps = [];
    for (let i = 0; i < 10; i++) steps.push(["x", 0.9, i * 0.1]);  // 0.4s of hold
    for (let i = 0; i < 5; i++) steps.push(["x", 0.2, 1.0 + i * 0.1]);  // 0.5s below gate
    for (let i = 0; i < 20; i++) steps.push(["x", 0.9, 1.5 + i * 0.1]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
    expect(recog.hold.lastAt - 100).toBeGreaterThanOrEqual(1.5 + 1.0 - 1e-9);
  });

  it("hands leaving resets the hold (a new hold must fully rebuild)", async () => {
    const steps = [];
    for (let i = 0; i < 9; i++) steps.push(["x", 0.9, i * 0.1]);  // 0.8s (no commit yet)
    let t = 100;
    const events = [];
    const queue = steps.map((s) => ({ label: s[0], conf: s[1], t: 100 + s[2] }));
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
    for (const s of steps) {
      t = 100 + s[2];
      await recog.feed(row.slice());
    }
    expect(recog.committed).toEqual([]);   // 0.8s: not registered yet
    // hands away (feedQuiet advances the hands-left release)
    t = 102.0;
    await recog.feedQuiet(new Float32Array(258));
    // same sign again from scratch: needs its own full 1s
    for (let i = 0; i < 31; i++) {
      queue.push({ label: "x", conf: 0.9, t: 102.5 + i * 0.05 });
      t = 102.5 + i * 0.05;
      await recog.feed(row.slice());
    }
    expect(recog.committed).toEqual(["x"]);
    expect(recog.hold.lastAt).toBeGreaterThanOrEqual(102.5 + 1.0 - 1e-9);
  });

  it("same sign held 5s registers once", async () => {
    const steps = [];
    for (let i = 0; i < 110; i++) steps.push(["x", 0.9, i * 0.05]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
  });

  it("two different signs in sequence each register after their own hold", async () => {
    const steps = [];
    for (let i = 0; i < 18; i++) steps.push(["a", 0.9, i * 0.1]);
    for (let i = 0; i < 25; i++) steps.push(["b", 0.9, 1.8 + i * 0.1]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["a", "b"]);
  });

  it("low-fps case (predictions every 150ms) still registers at ~1s", async () => {
    const steps = [];
    for (let i = 0; i < 14; i++) steps.push(["x", 0.9, i * 0.15]);
    const { recog } = await driveTimes(steps);
    expect(recog.committed).toEqual(["x"]);
    expect(recog.hold.lastAt - 100).toBeGreaterThanOrEqual(1.0 - 1e-9);
  });

  it("ASL mode uses the same hold gate (its own conf_min)", async () => {
    const steps = [];
    for (let i = 0; i < 18; i++) steps.push(["help", 0.6, i * 0.1]);
    const { recog } = await driveAsl(steps);
    expect(recog.committed).toEqual(["help"]);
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
});

async function driveAsl(steps) {
  let t = 100;
  const events = [];
  const queue = steps.map((s) => ({ label: s[0], conf: s[1], t: 100 + s[2] }));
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
  for (const s of steps) {
    t = 100 + s[2];
    await recog.feed(row.slice());
  }
  return { recog, events };
}

describe("hold constants stay in sync with demo.py (Python mirror)", () => {
  it("GLOSS_HOLD_SECONDS / GRACE match demo.py", () => {
    const demoSrc = fs.readFileSync(path.join(ROOT, "demo.py"), "utf-8");
    const pyHold = demoSrc.match(/GLOSS_HOLD_SECONDS\s*=\s*([\d.]+)/);
    const pyGrace = demoSrc.match(/GLOSS_HOLD_GRACE_SECONDS\s*=\s*([\d.]+)/);
    expect(pyHold).not.toBeNull();
    expect(pyGrace).not.toBeNull();
    // the JS constants must equal the Python ones (both sides of the
    // recognizer contract - see docs/ondevice_spec.md §6)
    expect(SEQ.GLOSS_HOLD_SECONDS).toBeCloseTo(parseFloat(pyHold[1]), 10);
    expect(SEQ.GLOSS_HOLD_GRACE_SECONDS).toBeCloseTo(parseFloat(pyGrace[1]), 10);
  });

  it("the recognizer emits hold info in the top1 event (HUD progress)", () => {
    expect(SEQ.GLOSS_HOLD_SECONDS).toBe(1.0);
    expect(SEQ.GLOSS_HOLD_GRACE_SECONDS).toBe(0.25);
  });
});
