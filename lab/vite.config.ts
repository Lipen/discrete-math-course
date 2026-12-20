import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig, type Plugin, transformWithOxc } from "vite";

const labRoot = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(labRoot, "src");

function inlineTheme(): Plugin {
  return {
    name: "inline-theme",
    async transformIndexHtml(html) {
      if (!html.includes("<!-- @head -->")) return html;
      const entry = resolve(srcDir, "entries", "theme.ts");
      const source = await readFile(entry, "utf8");
      const result = await transformWithOxc(source, entry, { lang: "ts" });
      return html.replace("<!-- @head -->", `<script>${result.code.trim()}</script>`);
    },
  };
}

export default defineConfig({
  root: labRoot,
  base: "./",
  appType: "mpa",
  publicDir: resolve(srcDir, "static"),
  plugins: [inlineTheme(), svelte({ configFile: false, compilerOptions: { runes: true } })],
  server: {
    fs: { allow: [labRoot] },
  },
  build: {
    outDir: resolve(labRoot, "dist-pilot"),
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      input: {
        index: resolve(labRoot, "index.html"),
        latches: resolve(labRoot, "latches.html"),
        sat: resolve(labRoot, "sat.html"),
      },
    },
  },
});
