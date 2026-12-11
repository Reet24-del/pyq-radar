import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { offlinePlugin } from "./tools/sw-plugin.ts";

// base "./" makes every asset URL relative, so the built site works from any path, including the GitHub Pages
// project path /pyq-radar/ (https://reet24-del.github.io/pyq-radar/).
export default defineConfig({
  plugins: [react(), offlinePlugin({ transformersDist: "node_modules/@huggingface/transformers/dist" })],
  base: "./",
  test: { include: ["test/**/*.test.ts"] },
} as any);
