import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "credentialless",
    },
    proxy: {
      "/wisp/": {
        target: "ws://localhost:8080",
        ws: true,
      },
      "/api/": {
        target: "http://localhost:8080",
      },
      "/uv/": {
        target: "http://localhost:8080",
      },
      "/baremux/": {
        target: "http://localhost:8080",
      },
      "/epoxy/": {
        target: "http://localhost:8080",
      },
      "/libcurl/": {
        target: "http://localhost:8080",
      },
    },
  },
});