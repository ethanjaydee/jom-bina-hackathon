# IsyaratKu cloud deployment image (Railway / any Docker host).
# Multi-stage: node builds the React frontend, python serves the FastAPI app
# + MediaPipe + SignNet inference. Browser mode (ISYARATKU_FRAME_SOURCE=
# browser) reads JPEG frames from the visitor's webcam via /api/predict_frame.

# ---- stage 1: build the React frontend ------------------------------------
FROM node:20-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
# npm ci with a shell-level retry loop + verbose error output: the
# Railway builder intermittently failed npm ci with an empty error body
# (registry fetch flakiness; the same lockfile built fine the day
# before). 3 attempts with backoff, then the build fails loudly.
RUN for i in 1 2 3; do \
      echo "npm ci attempt $i" && \
      npm ci --no-audit --no-fund --loglevel=warn \
        --fetch-retries=5 --fetch-retry-maxtimeout=120000 \
        --fetch-timeout=600000 \
        --registry=https://registry.npmjs.org/ && break; \
      code=$?; echo "npm ci failed (exit $code), attempt $i/3"; \
      [ "$i" = "3" ] && exit $code; sleep 15; \
    done
COPY frontend/ ./
# vite output goes to dist/ (standard)
RUN npm run build

# ---- stage 2: python runtime ----------------------------------------------
FROM python:3.13-slim
WORKDIR /app

# System libraries MediaPipe/OpenCV link against on a headless server.
# MediaPipe's native lib pulls the full GL stack: libGLESv2, libEGL, libGL.
RUN apt-get update && apt-get install -y --no-install-recommends \
      libgl1 libegl1 libgles2 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements-deploy.txt ./
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements-deploy.txt

# app code + model artifacts (voice/ clips are desktop-demo only - excluded)
COPY server.py translator.py train.py demo.py ./
COPY out/ out/
COPY holistic_landmarker.task hand_landmarker.task ./

# built SPA from stage 1
COPY --from=frontend /build/dist frontend/dist

ENV ISYARATKU_FRAME_SOURCE=browser \
    PYTHONUNBUFFERED=1

EXPOSE 8000
# Single worker is MANDATORY: the sliding sequence buffer, SentenceBuilder and
# all live state live in-process. --workers 1 (uvicorn default, pinned here)
# keeps every request on the same memory so predictions never flicker across
# separate worker processes. sh -c resolves $PORT at runtime (Railway injects
# it); local Docker defaults to 8000.
CMD ["sh", "-c", "python -m uvicorn server:app --host 0.0.0.0 --port \"${PORT:-8000}\" --workers 1"]
