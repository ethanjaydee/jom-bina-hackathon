// shouldAutoSpeak() decision-table tests (node --test, zero deps).
// Run: node --test test/
import test from "node:test";
import assert from "node:assert/strict";
import { shouldAutoSpeak } from "../src/lib/autoSpeak.js";

test("first translation of a session plays (id 1 > 0, sentence present)", () => {
  assert.equal(shouldAutoSpeak(1, "Nama saya Ali.", 0), true);
});

test("second translation plays the SECOND text (id 2 with its own sentence)", () => {
  assert.equal(shouldAutoSpeak(2, "Saya sakit kepala.", 1), true);
});

test("no play on load: id 0 with or without a stored sentence", () => {
  assert.equal(shouldAutoSpeak(0, "", 0), false);
  // a hydrated sentence without an id was never produced by a request
  assert.equal(shouldAutoSpeak(0, "Saya sakit.", 0), false);
});

test("stale/re-polled translation (id already spoken) stays silent", () => {
  assert.equal(shouldAutoSpeak(1, "Nama saya Ali.", 1), false);
  assert.equal(shouldAutoSpeak(1, "Nama saya Ali.", 3), false);
});

test("id without a sentence is not consumed (real sentence still speaks later)", () => {
  // cannot normally occur (atomic publish); if it ever does, stay silent
  assert.equal(shouldAutoSpeak(2, "", 1), false);
  // ...and the same id with its sentence still speaks when it lands
  assert.equal(shouldAutoSpeak(2, "Ayat kedua.", 1), true);
});

test("whitespace-only sentence does not play", () => {
  assert.equal(shouldAutoSpeak(1, "   ", 0), false);
});

test("non-numeric ids are treated as 0 (defensive)", () => {
  assert.equal(shouldAutoSpeak(undefined, "x", 0), false);
  assert.equal(shouldAutoSpeak(null, "x", 0), false);
  assert.equal(shouldAutoSpeak("abc", "x", 0), false);
});

test("string ids are coerced (API may deliver numbers as strings)", () => {
  assert.equal(shouldAutoSpeak("1", "Nama saya Ali.", "0"), true);
});
