# IsyaratKu cloud deployment image (Railway / any Docker host).
# Multi-stage: node builds the React frontend, python serves the FastAPI app
# + MediaPipe + SignNet inference. Browser mode (ISYARATKU_FRAME_SOURCE=
# browser) reads JPEG frames from the visitor's webcam via /api/predict_frame.

# ---- stage 1: build the React frontend ------------------------------------
FROM node:20-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
# --ignore-scripts: onnxruntime-node (a devDependency used ONLY by the
# local vitest parity tests) has a postinstall that downloads CUDA
# provider binaries from NuGet and hard-fails inside a linux container
# ("Failed to find runtimes/win-x64/native/libonnxruntime_providers_cuda.so").
# The deployed bundle never imports it (onnxruntime-web is the browser
# runtime). esbuild DOES need its postinstall, so run that one manually.
RUN npm ci --ignore-scripts --no-audit --no-fund \
      --fetch-retries=5 --fetch-retry-maxtimeout=120000 \
      --fetch-timeout=600000 \
      --registry=https://registry.npmjs.org/ \
 && node node_modules/esbuild/install.js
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

# app code + model artifacts. voice/ ships too: the /words page's play
# buttons and the demo.py speech use the pre-generated clips (~1.7 MB).
COPY server.py translator.py train.py train_asl.py train_spell.py \
     demo.py profiling.py ./
COPY out/ out/
COPY voice/ voice/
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
