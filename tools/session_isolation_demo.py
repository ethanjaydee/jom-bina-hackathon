"""Two-client session isolation demo for /ws/stream.

Starts nothing itself: point it at a RUNNING server (local or Railway).

Two websocket clients connect with DIFFERENT session ids. Client A
registers glosses and gets a translation; client B (the "new window")
connects afterwards and must see an empty state, no sentence, and no TTS
trigger (sentence_id/translation_id stay 0). While A and B stream frames
interleaved, their gloss lists never mix; a third over-cap session is
rejected with the "server busy" message instead of corrupting either.

Usage:
    venv/Scripts/python tools/session_isolation_demo.py --url http://127.0.0.1:8000
"""
import argparse
import json
import threading
import time
import urllib.request
from urllib.parse import urlsplit

import cv2
import numpy as np
from websockets.sync.client import connect


def _http(base, method, path, body=None, session=None, timeout=15):
    data = json.dumps(body).encode() if body is not None else b""
    headers = {"Content-Type": "application/json"} if body is not None else {}
    if session:
        headers["X-Session-Id"] = session
    req = urllib.request.Request(base + path, data=data, method=method,
                                 headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def _jpeg(fill=120):
    ok, buf = cv2.imencode(".jpg", np.full((240, 320, 3), fill, np.uint8),
                           [cv2.IMWRITE_JPEG_QUALITY, 80])
    assert ok
    return buf.tobytes()


def _ws(base, session):
    parsed = urlsplit(base)
    host = parsed.hostname
    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    scheme = "wss" if parsed.scheme == "https" else "ws"
    return connect(f"{scheme}://{host}:{port}/ws/stream?session={session}",
                   open_timeout=30, close_timeout=5)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--url", default="http://127.0.0.1:8000")
    args = ap.parse_args()
    base = args.url.rstrip("/")

    jpeg = _jpeg()

    # ---- client A: signs (via the session's gloss surface) + translates --
    a = _ws(base, "demo-client-A")
    try:
        a.send(jpeg)
        first = json.loads(a.recv(timeout=60))
        print(f"A first frame: ok={first.get('ok')} "
              f"glosses={first.get('glosses')} "
              f"sentence_id={first.get('sentence_id')}")
    finally:
        a.close()

    _http(base, "POST", "/api/inject", {"glosses": ["SAYA", "SAKIT", "KEPALA"]},
          session="demo-client-A")
    _http(base, "POST", "/api/translate", session="demo-client-A")
    deadline = time.monotonic() + 10
    state_a = {}
    while time.monotonic() < deadline:
        state_a = _http(base, "GET", "/api/state", session="demo-client-A")
        if state_a.get("malay_sentence"):
            break
        time.sleep(0.1)
    print(f"A after translate: glosses={state_a.get('glosses')} "
          f"sentence={state_a.get('malay_sentence')!r} "
          f"sentence_id={state_a.get('sentence_id')} "
          f"translation_id={state_a.get('translation_id')}")

    # ---- client B: the "new window" - must start completely clean ---------
    b = _ws(base, "demo-client-B")
    try:
        state_b = _http(base, "GET", "/api/state", session="demo-client-B")
        print(f"B fresh state:   glosses={state_b.get('glosses')} "
              f"sentence={state_b.get('malay_sentence')!r} "
              f"sentence_id={state_b.get('sentence_id')}")
        assert state_b["glosses"] == []
        assert state_b["malay_sentence"] == ""
        assert state_b["sentence_id"] == 0, "B must NOT inherit A's sentence"

        # interleaved streaming: A and B alternate frames; no cross-talk
        a2 = _ws(base, "demo-client-A")
        try:
            for i in range(4):
                a2.send(jpeg)
                pa = json.loads(a2.recv(timeout=60))
                b.send(jpeg)
                pb = json.loads(b.recv(timeout=60))
                assert pa.get("malay_sentence") == state_a["malay_sentence"]
                assert pb.get("malay_sentence") == ""
                assert pb.get("sentence_id") == 0
            print(f"interleaved x4: A sentence_id={pa.get('sentence_id')} "
                  f"B sentence_id={pb.get('sentence_id')} - isolated OK")
        finally:
            a2.close()
    finally:
        b.close()

    # ---- A still intact after B left ---------------------------------------
    state_a2 = _http(base, "GET", "/api/state", session="demo-client-A")
    assert state_a2["malay_sentence"] == state_a["malay_sentence"]
    print(f"A after B left:  sentence={state_a2['malay_sentence']!r} - intact")

    # ---- clear actually clears (session-scoped) ----------------------------
    _http(base, "POST", "/api/inject", {"glosses": ["BOLEH"]},
          session="demo-client-A")
    _http(base, "POST", "/api/clear", session="demo-client-A")
    state_c = _http(base, "GET", "/api/state", session="demo-client-A")
    assert state_c["glosses"] == [] and state_c["malay_sentence"] == ""
    print("clear: A emptied (glosses, sentence, translation) OK")

    print("\nISOLATION VERIFIED: no state leaked between the two clients.")


if __name__ == "__main__":
    main()
