import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Forward /api straight through; the backend serves API routes under /api,
    // so dev matches production (no rewrite).
    proxy: { "/api": { target: "http://localhost:3001" } },
  },
});
