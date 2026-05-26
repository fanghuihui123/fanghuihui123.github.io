import { defineConfig } from "vite";

export default defineConfig({
  base: "/",
  // MediaPipe Tasks Vision 会动态加载 WASM 文件，避免被依赖预构建干扰。
  optimizeDeps: {
    exclude: ["@mediapipe/tasks-vision"],
  },
  server: {
    host: true,
  },
});
