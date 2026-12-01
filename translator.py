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

QUESTION_GLOSSES = {"APA", "SIAPA", "BILA", "MANA", "KENAPA", "BAGAIMANA", "BERAPA", "[QUESTION]"}

SYSTEM_PROMPT = (
    "Anda seorang penterjemah Bahasa Isyarat Malaysia (BIM) ke Bahasa Melayu. "
    "Anda akan menerima senarai gloss BIM dalam bentuk kata kunci (contohnya "
    "SAYA SAKIT KEPALA DEMAM). Tugas anda:\n"
    "1. Bina SATU ayat Bahasa Melayu yang sopan, semula jadi dan lengkap dari "
    "senarai gloss itu (contoh: SAYA SAKIT KEPALA DEMAM -> Saya mengalami sakit "
    "kepala dan demam.).\n"
    "2. Jika gloss soalan muncul (APA, SIAPA, BILA, MANA, KENAPA, BAGAIMANA, "
    "BERAPA atau [QUESTION]), susun jawapan sebagai ayat tanya yang betul "
    "(contoh: NAMA ANDA APA -> Apa nama anda?).\n"
    "3. Keluarkan HANYA ayat Bahasa Melayu terakhir, tanpa tanda petik, tanpa "
    "penjelasan, tanpa markdown."
)


def offline_fallback(glosses: list) -> str:
    """Readable phrase from raw glosses when the API is unavailable.
    Never raises, works fully offline."""
    words = [str(g).strip().replace("_", " ") for g in (glosses or []) if str(g).strip()]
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
    text = re.sub(r"^[\"'`*]+|[\"'`*]+$", "", text)      # surrounding quotes/bold
    text = re.sub(r"^```[a-z]*\s*|\s*```$", "", text)     # code fences
    text = re.sub(r"^(Ayat|Bahasa|BM|Terjemahan)\s*:\s*", "", text, flags=re.IGNORECASE)
    return text.strip()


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

    Uses ILMU GLM 5.3 Flash when ILMU_API_KEY is set and reachable within
    TIMEOUT seconds; otherwise falls back to offline_fallback(). Never raises.
    """
    fallback = offline_fallback(glosses)
    if not glosses or not ILMU_API_KEY:
        return fallback
    try:
        prompt = " ".join(str(g).upper().strip() for g in glosses)
        system = SYSTEM_PROMPT
        if source_lang and str(source_lang).lower() == "asl":
            system = SYSTEM_PROMPT + (
                "\nGloss yang diterima adalah ASL (American Sign Language) dalam "
                "bahasa Inggeris (contohnya HELP ME, WHERE HOSPITAL). Terjemah "
                "maknanya ke Bahasa Melayu yang semula jadi (contoh: HELP ME -> "
                "\"Tolong saya.\", WHERE HOSPITAL -> \"Hospital di mana?\")."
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
        sentence = _clean(text)
        return sentence or fallback
    except Exception as e:             # timeout, HTTP error, bad JSON, no client...
        print(f"(translation offline: {type(e).__name__}: {e})", file=sys.stderr)
        return fallback
