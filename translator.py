"""
Gloss-to-Bahasa-Melayu sentence translation via ILMU GLM 5.3 Flash.

The live demo recognizes individual BIM signs as raw glosses (e.g.
["SAYA", "SAKIT", "KEPALA", "DEMAM"]). Sign language glosses are keyword-like
and uninflected, so they are shown as-is but translated into one natural,
grammatically complete Malay sentence before being spoken.

Usage from the demo (background thread):
    sentence = translator.translate(["SAYA", "SAKIT", "KEPALA", "DEMAM"])
    # -> "Saya mengalami sakit kepala dan demam."
    # or, if ILMU_API_KEY is missing / Wi-Fi drops / request times out:
    #    "Saya sakit kepala demam" (offline_fallback, never raises)
"""
import os
import re
import sys

try:                                   # optional: only needed for ILMU_API_KEY
    from dotenv import load_dotenv
    _HAS_DOTENV = True
except ImportError:
    _HAS_DOTENV = False

try:                                   # optional: any of these HTTP clients
    import httpx
    _HTTP = "httpx"
except ImportError:
    try:
        import requests
        _HTTP = "requests"
    except ImportError:
        _HTTP = None

from recognizer import clean_gloss, clean_gloss_list

if _HAS_DOTENV:
    load_dotenv()                      # reads .env if present, no-op otherwise

ILMU_API_KEY = os.getenv("ILMU_API_KEY", "")
ILMU_MODEL = os.getenv("ILMU_MODEL", "ilmu-glm-5.3-flash")
ILMU_URL = "https://api.ilmu.ai/v1/chat/completions"
TIMEOUT = 8.0                         # seconds; the reasoning model's first call
                                      # can take ~5s (warm calls ~1s). Never set
                                      # below 5 or live translations time out.
MAX_TOKENS = 512                      # reasoning tokens + the sentence both must fit:
                                      # with 80 the model burns the budget on
                                      # chain-of-thought and the answer gets cut off
TEMPERATURE = 0.2

# Output guard: a reply longer than this (in characters) for its gloss count
# is treated as hallucinated elaboration and falls back to the offline
# template. One short sentence per ~4 glosses, generous margin.
MAX_CHARS_PER_GLOSS = 45
MAX_CHARS_FLOOR = 60

QUESTION_GLOSSES = {"APA", "SIAPA", "BILA", "MANA", "KENAPA", "BAGAIMANA", "BERAPA", "[QUESTION]"}

SYSTEM_PROMPT = (
    "Anda seorang penterjemah Bahasa Isyarat Malaysia (BIM) ke Bahasa Melayu. "
    "Anda akan menerima senarai gloss BIM dalam bentuk kata kunci (contohnya "
    "SAYA NAMA ALI). Tugas anda:\n"
    "1. Bina SATU ayat Bahasa Melayu yang PENDEK dan semula jadi dari senarai "
    "gloss itu sahaja (contoh: SAYA NAMA ALI -> Nama saya Ali.).\n"
    "2. GUNA HANYA MAKSUD gloss yang diberikan. Anda BOLEH menambah kata "
    "tugas/gramatikal sahaja (contoh: di, yang, saya, adalah, ialah, dan, "
    "ke, untuk, dengan) supaya ayat bersusunan betul. DILARANG sama sekali "
    "menambah kata kandungan baharu, nama, tempat, nombor, ucapan, "
    "penjelasan, atau apa-apa maklumat yang TIADA dalam senarai gloss.\n"
    "3. Jika gloss soalan muncul (APA, SIAPA, BILA, MANA, KENAPA, BAGAIMANA, "
    "BERAPA atau [QUESTION]), susun sebagai ayat tanya yang betul (contoh: "
    "NAMA ANDA APA -> Apa nama anda?).\n"
    "4. Keluarkan SATU ayat sahaja - tanpa ayat kedua, tanpa tanda petik, "
    "tanpa label, tanpa penjelasan, tanpa markdown. Jangan tambah teks "
    "selepas ayat."
)


def _normalize_glosses(glosses: list) -> list:
    """Validate + normalize the gloss list at the translator boundary.

    The translator's interface is STRINGS ONLY: entries may be plain label
    strings or (label, conf) candidate pairs (normalized to the clean
    top-1 label, variant suffixes like "beli_2" stripped, underscores
    turned to spaces); anything else - a nested candidate list, a dict, a
    number - raises TypeError so it can NEVER be str()-printed into the
    ILMU request or the fallback sentence."""
    try:
        return clean_gloss_list(glosses)
    except ValueError as e:
        raise TypeError(f"translate(): {e}") from e


def offline_fallback(glosses: list) -> str:
    """Readable phrase from raw glosses when the API is unavailable.
    Never raises, works fully offline. Glosses are normalized through the
    same validated list the ILMU request uses (plain strings, variant
    labels mapped to the base word); a non-string entry a caller smuggled
    past the boundary is dropped, not str()-printed."""
    try:
        words = _normalize_glosses(glosses)
    except TypeError:
        return ""
    if not words:
        return ""
    is_question = any(w.upper() in QUESTION_GLOSSES for w in words)
    phrase = " ".join(w.lower() for w in words)
    # a light BM fallback ordering: move the question word to the front
    for q in ("APA", "SIAPA", "BILA", "MANA", "KENAPA", "BAGAIMANA", "BERAPA"):
        if q.lower() in phrase.split():
            parts = phrase.split()
            parts.remove(q.lower())
            phrase = q.lower() + " " + " ".join(parts)
            break
    return phrase.strip() + ("?" if is_question else ".")


def _clean(text: str) -> str:
    """Strip the model's occasional quotation marks / markdown / labels."""
    text = text.strip()
    text = re.sub(r"^```[a-z]*\s*|\s*```$", "", text)     # code fences
    text = re.sub(r"[\"'`*]+", "", text)                  # any quotes/bold
    text = re.sub(r"^(Ayat|Bahasa|BM|Terjemahan)\s*:\s*", "", text, flags=re.IGNORECASE)
    # drop anything after the first sentence terminator (follow-up text,
    # explanations) so only ONE sentence can ever survive
    m = re.match(r"^(.+?[.?!])", text, flags=re.DOTALL)
    if m:
        text = m.group(1)
    return text.strip()


def _single_sentence(text: str) -> bool:
    """True when the text contains at most one sentence."""
    body = text.strip().rstrip(".!?")
    return all(ch not in ".!?" for ch in body)


def _max_chars(n_glosses: int) -> int:
    """Length budget: a hallucinated reply runs long for its gloss count."""
    return max(MAX_CHARS_FLOOR, n_glosses * MAX_CHARS_PER_GLOSS)


_FUNCTION_WORDS = {
    # Malay grammatical function words the guard tolerates (any content
    # word must come from the glosses themselves)
    "di", "ke", "dari", "yang", "dan", "atau", "saya", "awak", "anda", "itu",
    "ini", "adalah", "ialah", "mem", "meng", "ber", "ter", "untuk", "dengan",
    "pada", "akan", "tidak", "telah", "sudah", "pun", "lagi", "juga", "oleh",
    "seorang", "seseorang", "apakah", "kah", "nya", "apa", "siapa", "bila",
    "mana", "kenapa", "bagaimana", "berapa", "kerana", "sebab", "ia",
}


def _gloss_meaning_reflected(sentence: str, glosses: list) -> bool:
    """Heuristic content check: at least half the gloss meanings must be
    recognizable in the sentence. A gloss counts as reflected when one of
    its tokens (or a common Malay affix-derivation of it) appears in the
    sentence - the translator is allowed to inflect gloss words
    (makan -> makan/makanan, sakit -> sakit), so the match is
    prefix-tolerant (min 4 chars) rather than exact."""
    tokens = [t for t in re.split(r"[^a-zA-Z0-9]+", sentence.lower()) if t]
    if not tokens:
        return False
    words = set(tokens)
    reflected = 0
    for gloss in glosses:
        label = clean_gloss(gloss) if not isinstance(gloss, str) else gloss
        parts = [p.lower() for p in label.replace("_", " ").split()
                 if len(p) >= 3]
        if not parts:
            parts = [label.lower()]
        hit = any(
            w in words
            or (len(w) >= 4 and any(t.startswith(w[: max(4, len(w) - 2)])
                                    for t in tokens))
            for w in parts
        )
        if hit:
            reflected += 1
    return reflected >= max(1, (len(glosses) + 1) // 2)


def _looks_hallucinated(sentence: str, glosses: list) -> str:
    """Output guard. Returns "" when the reply is acceptable, else a reason
    string (logged) that makes the caller fall back to the offline
    template."""
    if not sentence:
        return "empty reply"
    if not _single_sentence(sentence):
        return "multiple sentences"
    if len(sentence) > _max_chars(len(glosses or [1])):
        return f"too long ({len(sentence)} chars for {len(glosses)} glosses)"
    if not _gloss_meaning_reflected(sentence, glosses):
        return "gloss meanings not reflected"
    return ""


def _looks_hallucinated_raw(text: str, glosses: list) -> str:
    """Raw-reply guard (before _clean truncation): a reply that contains a
    second sentence - greeting, explanation, or follow-up - is rejected
    wholesale; so is a raw reply already past the length budget. Quotes and
    markdown are stripped first so a quoted one-sentence reply is not
    miscounted (its trailing quote hides the final terminator)."""
    stripped = re.sub(r"[\"'`*]+", "", (text or "").strip())
    stripped = re.sub(r"^```[a-z]*\s*|\s*```$", "", stripped).strip()
    if not stripped:
        return "empty reply"
    if not _single_sentence(stripped):
        return "multiple sentences"
    if len(stripped) > _max_chars(len(glosses or [1])):
        return f"too long ({len(stripped)} chars for {len(glosses)} glosses)"
    return ""


def _post(payload: dict) -> dict:
    """POST to ILMU with whichever HTTP client is installed."""
    headers = {"Authorization": f"Bearer {ILMU_API_KEY}",
               "Content-Type": "application/json"}
    if _HTTP == "httpx":
        with httpx.Client(timeout=TIMEOUT) as client:
            r = client.post(ILMU_URL, json=payload, headers=headers)
            r.raise_for_status()
            return r.json()
    if _HTTP == "requests":
        r = requests.post(ILMU_URL, json=payload, headers=headers, timeout=TIMEOUT)
        r.raise_for_status()
        return r.json()
    raise RuntimeError("no HTTP client installed (pip install httpx)")


def translate(glosses: list, source_lang: str = "bim") -> str:
    """Gloss list -> one natural Bahasa Melayu sentence.

    source_lang "bim": glosses are Bahasa Isyarat Malaysia keywords.
    source_lang "asl": glosses are American Sign Language English keywords
    (e.g. HELP ME) and are translated into natural Malay.

    The interface accepts ONLY plain gloss strings (or (label, conf) pairs,
    normalized to their clean top-1 label): anything else raises TypeError
    at this boundary - a candidate list, dict or number is never str()-ed
    into the request. The ILMU request carries only the clean glosses and
    the source language, nothing else.

    Uses ILMU GLM 5.3 Flash when ILMU_API_KEY is set and reachable within
    TIMEOUT seconds; otherwise falls back to offline_fallback(). Never
    raises (except the TypeError above for a malformed gloss list).
    """
    glosses = _normalize_glosses(glosses)
    fallback = offline_fallback(glosses)
    if not glosses or not ILMU_API_KEY:
        return fallback
    try:
        prompt = " ".join(g.upper().strip() for g in glosses)
        system = SYSTEM_PROMPT
        if source_lang and str(source_lang).lower() == "asl":
            system = SYSTEM_PROMPT + (
                "\nGloss yang diterima adalah ASL (American Sign Language) dalam "
                "bahasa Inggeris (contohnya HELP ME, WHERE HOSPITAL). Terjemah "
                "MAKSUD gloss itu sahaja ke SATU ayat Bahasa Melayu yang pendek "
                "(contoh: HELP ME -> \"Tolong saya.\", WHERE HOSPITAL -> "
                "\"Hospital di mana?\"). Jangan tambah sebarang maklumat baharu."
            )
        payload = {
            "model": ILMU_MODEL,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
            "temperature": TEMPERATURE,
            "max_tokens": MAX_TOKENS,
        }
        data = _post(payload)
        message = data["choices"][0]["message"]
        # reasoning models may put text in reasoning_content with empty content
        text = message.get("content") or ""
        if not text.strip():
            raise ValueError("empty completion content (model hit token limit?)")
        # log the EXACT clean gloss strings sent and the raw reply
        # (ISYARATKU_PROFILE surface; the API key is never printed)
        print(f"ilmu request glosses={glosses} source={source_lang} "
              f"raw_reply={text!r}", file=sys.stderr, flush=True)
        # the multi-sentence check runs on the RAW reply: a model that adds
        # a second sentence (greeting/explanation/follow-up) is rejected
        # wholesale rather than silently truncated
        reason = _looks_hallucinated_raw(text, glosses)
        if reason:
            print(f"ilmu reply rejected ({reason}): {text!r} -> "
                  f"offline fallback {fallback!r}", file=sys.stderr, flush=True)
            return fallback
        sentence = _clean(text)
        reason = _looks_hallucinated(sentence, glosses)
        if reason:
            print(f"ilmu reply rejected ({reason}): {sentence!r} -> "
                  f"offline fallback {fallback!r}", file=sys.stderr, flush=True)
            return fallback
        return sentence or fallback
    except Exception as e:             # timeout, HTTP error, bad JSON, no client...
        print(f"(translation offline: {type(e).__name__}: {e})", file=sys.stderr)
        return fallback
