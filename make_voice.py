"""
Make one Malay audio clip per sign word, once, so the demo can play them instantly offline.

Needs internet and:  py -3.11 -m pip install edge-tts
Run:  py -3.11 make_voice.py        (reads out/labels.json, writes voice/<word>.mp3)

Re-running only makes clips that are missing. To redo one word, delete its mp3 first.
Listen to all of them once. If a word sounds wrong, add a respelling to SPOKEN below
and rerun after deleting that word's mp3.
"""
import asyncio
import json
import re
import sys
from pathlib import Path

import edge_tts

VOICE = "ms-MY-YasminNeural"   # Malay (Malaysia) female; the male voice is ms-MY-OsmanNeural
RATE = "-10%"                  # slightly slower is clearer for single words
LABELS_PATH = "out/labels.json"
OUT = Path("voice")

# Respellings for words the voice reads wrongly, e.g. {"somegloss": "how it should be said"}
SPOKEN = {}


def clip_name(gloss):
    """File name for a word's audio. Must match demo.py."""
    return re.sub(r"[^\w\-]+", "_", gloss)


def spoken(gloss):
    return SPOKEN.get(gloss, re.sub(r"[_\-]+", " ", gloss))


async def make_one(gloss, sem):
    path = OUT / f"{clip_name(gloss)}.mp3"
    err = None
    for _ in range(3):
        try:
            if sem is not None:
                async with sem:
                    await edge_tts.Communicate(spoken(gloss), VOICE, rate=RATE).save(str(path))
            else:
                await edge_tts.Communicate(spoken(gloss), VOICE, rate=RATE).save(str(path))
            return gloss, True
        except Exception as e:  # network hiccup: wait and retry
            err = e
            await asyncio.sleep(1.5)
    print(f"failed: {gloss}: {err}", file=sys.stderr)
    return gloss, False


async def main():
    if not Path(LABELS_PATH).is_file():
        raise SystemExit(f"Labels file not found: {LABELS_PATH} - run train.py first.")
    classes = json.load(open(LABELS_PATH, encoding="utf-8"))["classes"]
    OUT.mkdir(exist_ok=True)
    todo = [g for g in classes if not (OUT / f"{clip_name(g)}.mp3").exists()]
    print(f"{len(classes)} words, {len(todo)} to make")
    sem = asyncio.Semaphore(4)
    results = await asyncio.gather(*(make_one(g, sem) for g in todo))
    failed = [g for g, ok in results if not ok]
    print(f"done: {len(todo) - len(failed)} made, {len(failed)} failed")
    if failed:
        print("Rerun to retry:", ", ".join(failed))


if __name__ == "__main__":
    asyncio.run(main())
