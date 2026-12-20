import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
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

function labNotFound(): Plugin {
  return {
    name: "lab-not-found",
    configureServer(server) {
      return () => {
        server.middlewares.use(async (req, res, next) => {
          if (req.method !== "GET" && req.method !== "HEAD") return next();
          const accept = req.headers.accept ?? "";
          if (!accept.includes("text/html") && !accept.includes("*/*")) return next();
          let pathname: string;
          try {
            pathname = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
          } catch {
            return next();
          }
          if (!pathname.endsWith(".html")) return next();
          const target = resolve(labRoot, `.${pathname}`);
          if (target !== labRoot && !target.startsWith(labRoot + sep)) return next();
          if (existsSync(target)) return next();
          try {
            const source = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Страница не найдена · Лаборатории</title>
<!-- @head -->
<link rel="stylesheet" href="/src/static/lab.css">
</head>
<body class="hub-page">
<header class="hub-hero">
  <div>
    <h1>404</h1>
    <p class="lead">Такой лаборатории нет в каталоге или она ещё не перенесена в пилот.</p>
    <div class="hub-actions">
      <a class="btn btn-primary" href="/index.html">К каталогу лабораторий</a>
    </div>
  </div>
</header>
</body>
</html>`;
            const html = await server.transformIndexHtml(req.url ?? "/", source);
            res.statusCode = 404;
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.end(req.method === "HEAD" ? undefined : html);
          } catch (error) {
            next(error);
          }
        });
      };
    },
  };
}

export default defineConfig({
  root: labRoot,
  base: "./",
  appType: "mpa",
  publicDir: resolve(srcDir, "static"),
  plugins: [inlineTheme(), labNotFound(), svelte({ configFile: false, compilerOptions: { runes: true } })],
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
