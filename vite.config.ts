import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
// 빌드 출력: VITE_BUILD_OUT_DIR 미설정 시 dist, 설정 시 해당 경로(예: Firebase public)
export default defineConfig(({ mode }) => ({
  build: {
    outDir: process.env.VITE_BUILD_OUT_DIR || "dist",
    emptyOutDir: process.env.VITE_BUILD_OUT_DIR ? false : true, // Firebase public 등 외부 경로는 비우지 않음
  },
  server: {
    host: "127.0.0.1",
    port: 8080,
    strictPort: true,
    hmr: { host: "127.0.0.1", clientPort: 8080, overlay: false },
    proxy: {
      "/api": { target: "http://127.0.0.1:9443", changeOrigin: true },
    },
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
