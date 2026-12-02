import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev server proxies /api and /video_feed to the FastAPI backend, so the
// React app and the MJPEG stream share one origin during development.
//
// COOP/COEP headers: onnxruntime-web's WASM backend uses SharedArrayBuffer
// for multi-threading, which requires cross-origin isolation. All assets
// here are same-origin (self-hosted models/wasm), so require-corp is safe.
export default defineConfig({
  plugins: [react()],
  // ES-module workers: recognizer.worker.js dynamically imports the
  // MediaPipe/ONNX modules (code-split worker chunks need format "es")
  worker: { format: "es" },
  server: {
    port: 5173,
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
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
