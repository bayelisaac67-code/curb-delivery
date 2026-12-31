import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
// "vite build" makes the real app. "vite build --mode demo" makes the preview that needs no server.
export default defineConfig(({ mode }) => mode === "demo" ? { root: "demo", base: "./", plugins: [react()], build: { outDir: "../dist-demo", emptyOutDir: true } } : { base: "./", plugins: [react()] });
