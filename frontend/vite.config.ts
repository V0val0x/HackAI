import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Bind to loopback by default so the dev server isn't exposed on LAN.
    // Use `npm run dev -- --host 0.0.0.0` for LAN demos (see RUNBOOK).
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/v1": "http://localhost:8000",
      "/dashboard": "http://localhost:8000",
      "/health": "http://localhost:8000"
    }
  }
});
