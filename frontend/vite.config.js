import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev server proxies /api and /video_feed to the FastAPI backend, so the
// React app and the MJPEG stream share one origin during development.
//
// COOP/COEP headers are OFF by default (Step-2 measurement): COI is not
// needed for performance (single-threaded WASM SignNet = 6.7 ms) and can
// disturb MediaPipe's GPU-delegate WebGL path on some drivers. Opt in for
// A/B testing with ISYARATKU_COI=1 vite dev.
export default defineConfig({
  plugins: [react()],
  // ES-module workers: recognizer.worker.js dynamically imports the
  // MediaPipe/ONNX modules (code-split worker chunks need format "es")
  worker: { format: "es" },
  server: {
    port: 5173,
    headers: process.env.ISYARATKU_COI === "1"
      ? {
          "Cross-Origin-Opener-Policy": "same-origin",
          "Cross-Origin-Embedder-Policy": "require-corp",
        }
      : {},
    proxy: {
      "/api": { target: "http://localhost:8000", changeOrigin: true },
      "/video_feed": { target: "http://localhost:8000", changeOrigin: true },
      "/ws": { target: "ws://localhost:8000", ws: true },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
