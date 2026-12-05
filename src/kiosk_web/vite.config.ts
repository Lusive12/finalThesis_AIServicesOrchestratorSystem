import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

// The orchestrator (FastAPI) runs on :8000. In dev, Vite proxies API + WebSocket
// calls there so the UI talks to the real orchestrator (mock or real adapters).
// In production the built `dist/` is served by FastAPI at /kiosk/.
const ORCHESTRATOR = process.env.ORCHESTRATOR_URL ?? "http://127.0.0.1:8000";

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/kiosk/" : "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    host: "127.0.0.1",
    proxy: {
      "/api": ORCHESTRATOR,
      "/services": ORCHESTRATOR,
      "/health": ORCHESTRATOR,
      "/ws": { target: ORCHESTRATOR.replace(/^http/, "ws"), ws: true },
    },
  },
  build: {
    outDir: "dist",
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ["three", "@react-three/fiber", "@react-three/drei"],
        },
      },
    },
  },
}));
