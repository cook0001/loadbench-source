import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import process from "node:process";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig(() => ({
  plugins: [react()],

  clearScreen: false,

  server: {
    port: 1430,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1431,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },

  build: {
    sourcemap: false,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom")) {
            return "react-vendor";
          }
          if (id.includes("node_modules/lucide-react")) {
            return "icons-vendor";
          }
          if (id.includes("/src/data/projectiles.json")) {
            return "data-projectiles";
          }
          if (id.includes("/src/data/cartridges.json")) {
            return "data-cartridges";
          }
          if (id.includes("/src/data/propellants.json") || id.includes("/src/data/primers.json")) {
            return "data-propellants";
          }
        },
      },
    },
  },
}));
