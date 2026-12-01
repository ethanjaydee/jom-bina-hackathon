# All live state (sliding sequence buffer, SentenceBuilder, frame cache) is
# in-process memory: exactly ONE uvicorn worker must serve all requests.
web: python -m uvicorn server:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1
