import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Agent } from "node:http";

const currentDir = fileURLToPath(new URL('../', import.meta.url));
const fileSharingAgent = new Agent({ keepAlive: true });

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  root: currentDir,
  base: "/",
  server: {
    port: 1421,
    host: "127.0.0.1",
    proxy: {
      "/auth": "http://127.0.0.1:8080",
      "/sync": "http://127.0.0.1:8080",
      "/admin/api/file-sharing": { target: "http://127.0.0.1:8080", agent: fileSharingAgent },
      "/admin/api": "http://127.0.0.1:8080",
      "/api/v1/admin-updates": { target: "http://127.0.0.1:8080", ws: true },
      "/api/v1/admin": "http://127.0.0.1:8080",
      "/browser-home": "http://127.0.0.1:8080",
      "/browser-extensions": "http://127.0.0.1:8080",
      "/shared-files": "http://127.0.0.1:8080",
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsDir: "admin-assets",
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      input: resolve(currentDir, "admin.html"),
      output: {
        manualChunks: {
          antd: ["antd"],
          icons: ["lucide-react"],
        },
      },
    },
  },
});
