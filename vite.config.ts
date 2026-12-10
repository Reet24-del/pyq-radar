import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" makes every asset URL relative, so the built site works from any path, including the GitHub Pages
// project path /pyq-radar/ (https://reet24-del.github.io/pyq-radar/).
export default defineConfig({ plugins: [react()], base: "./", test: { include: ["test/**/*.test.ts"] } } as any);
