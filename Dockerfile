# IsyaratKu cloud deployment image (Railway / any Docker host).
# Multi-stage: node builds the React frontend, python serves the FastAPI app
# + MediaPipe + SignNet inference. Browser mode (ISYARATKU_FRAME_SOURCE=
# browser) reads frames from the visitor's webcam via WebSocket.

# ---- stage 1: build the React frontend ------------------------------------
FROM node:20-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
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
COPY holistic_landmarker.task ./

# built SPA from stage 1
COPY --from=frontend /build/dist frontend/dist

ENV ISYARATKU_FRAME_SOURCE=browser \
    PYTHONUNBUFFERED=1

EXPOSE 8000
CMD ["python", "-m", "uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
