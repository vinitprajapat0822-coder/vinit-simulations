import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const packageRoot = fileURLToPath(new URL(".", import.meta.url));
const repositoryRoot = resolve(packageRoot, "../..");

/** Emits a route-loadable ESM runtime to the static site without touching index.html. */
export default defineConfig({
  root: packageRoot,
  base: "/",
  publicDir: false,
  resolve: { dedupe: ["react", "react-dom", "three"] },
  build: {
    outDir: resolve(repositoryRoot, "assets/vsh-3d"),
    emptyOutDir: true,
    manifest: "manifest.json",
    sourcemap: true,
    target: "es2022",
    cssCodeSplit: true,
    rolldownOptions: {
      input: resolve(packageRoot, "src/index.ts"),
      output: {
        entryFileNames: "vsh-3d-labs.js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
