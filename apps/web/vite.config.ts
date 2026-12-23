import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Phaser (~1,5 MB) được tách riêng và chỉ tải khi vào màn chơi.
  build: { chunkSizeWarningLimit: 1600 },
  server: {
    proxy: { "/api": "http://localhost:3000" },
  },
});
