import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev server proxies /api and /video_feed to the FastAPI backend, so the
// React app and the MJPEG stream share one origin during development.
//
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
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
