// Auto-speak decision for the /demo page (pure, testable).
//
// Contract: the server assigns a per-session translation_id ONLY when the
// translated sentence is published, atomically with it - so an id and its
// sentence always arrive together in one /api/state payload. The decision
// below therefore needs nothing but the payload and the highest id this
// page has already spoken:
//
//   * first translation of a session: id 1 > 0, sentence present -> SPEAK
//   * second translation: id 2 > 1, its OWN sentence in the same payload
//     -> SPEAK the second text (never the previous one)
//   * stored sentence on load/reconnect/route change: the session id is
//     generated per page load, so a stored sentence with id > 0 can only
//     come from a request made by THIS page; a re-polled already-spoken
//     sentence has id <= lastSpokenId -> silent
//   * a sentence with id 0 (never translated / cleared) -> silent
//   * an id without a sentence cannot occur (atomic publish); if it ever
//     does, stay silent and leave the marker untouched so the real
//     sentence for that id still speaks when it lands.

export function shouldAutoSpeak(translationId, sentence, lastSpokenId) {
  const tid = Number(translationId) || 0;
  const seen = Number(lastSpokenId) || 0;
  if (tid <= 0) return false;          // no translation produced yet
  if (tid <= seen) return false;       // already spoken (or re-polled)
  if (!sentence || !String(sentence).trim()) return false;
  return true;
}
