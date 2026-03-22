import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const base =
  process.env.VITE_BASE && process.env.VITE_BASE.length > 0
    ? process.env.VITE_BASE.endsWith("/")
      ? process.env.VITE_BASE
      : `${process.env.VITE_BASE}/`
    : "./";

export default defineConfig({
  root: __dirname,
  publicDir: "public",
  build: {
    outDir: path.resolve(__dirname, "../dist-web"),
    emptyOutDir: true,
    sourcemap: true,
  },
  base,
});
