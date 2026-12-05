/**
 * Realtime /api/state poller for the live translator.
 * Polls every POLL_MS and exposes the latest snapshot.
 */
import { useEffect, useRef, useState } from "react";

const POLL_MS = 200;

const INITIAL = {
  glosses: [],
  current_sign: null,
  status: "idle",
  malay_sentence: "",
  translation_source: "",
  sentence_id: 0,
  translation_id: 0,
  requested_glosses: null,
  translation_reply: "",
  mode: "BIM",
  gating_state: "ready",
  raise_diag: null,
  spelled_word: "",
  spell_letter: null,
}

export default function useLiveState(enabled, sessionId) {
  const [state, setState] = useState(INITIAL);
  const timer = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    // a NEW session id (page load / remount) always starts from the clean
    // INITIAL state, never from the previous session's snapshot
    setState(INITIAL);

    const poll = async () => {
      try {
        const headers = sessionId ? { "X-Session-Id": sessionId } : undefined;
        const r = await fetch("/api/state", { headers, cache: "no-store" });
        if (r.ok && !cancelled) setState(await r.json());
      } catch { /* server briefly unreachable - next tick retries */ }
    };

    poll();                          // immediate first snapshot
    timer.current = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer.current);
    };
  }, [enabled, sessionId]);

  return state;
}
