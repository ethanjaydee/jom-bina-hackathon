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
  mode: "BIM",
  gating_state: "ready",
  raise_diag: null,
  spelled_word: "",
  spell_letter: null,
};

export default function useLiveState(enabled) {
  const [state, setState] = useState(INITIAL);
  const timer = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;

    const poll = async () => {
      try {
        const r = await fetch("/api/state");
        if (r.ok && !cancelled) setState(await r.json());
      } catch { /* server briefly unreachable - next tick retries */ }
    };

    poll();                          // immediate first snapshot
    timer.current = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer.current);
    };
  }, [enabled]);

  return state;
}
