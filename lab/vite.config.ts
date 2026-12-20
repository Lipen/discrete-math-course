import { existsSync } from "node:fs";
import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig, type Plugin, transformWithOxc } from "vite";

const labRoot = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(labRoot, "src");
const pagesDir = resolve(srcDir, "pages");

const pageInputs = {
  index: resolve(pagesDir, "index.html"),
  latches: resolve(pagesDir, "latches.html"),
  sat: resolve(pagesDir, "sat.html"),
};
const pageNames = new Set(Object.values(pageInputs).map((file) => basename(file)));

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

function pilotPages(): Plugin {
  return {
    name: "pilot-pages",
    configureServer(server) {
      return () => {
        server.middlewares.use((req, res, next) => {
          if (req.method !== "GET" && req.method !== "HEAD") return next();
          const url = new URL(req.url ?? "/", "http://localhost");
          let pathname: string;
          try {
            pathname = decodeURIComponent(url.pathname);
          } catch {
            return next();
          }
          const redirect = (location: string) => {
            res.statusCode = 302;
            res.setHeader("Location", location);
            res.end();
          };
          if (pathname === "/") {
            redirect("/src/pages/index.html");
            return;
          }
          if (pathname.endsWith(".html") && !pathname.startsWith("/src/pages/")) {
            const name = pathname.slice(1);
            if (pageNames.has(name) && existsSync(resolve(pagesDir, name))) {
              redirect(`/src/pages${pathname}${url.search}`);
              return;
            }
          }
          next();
        });
      };
    },
    async writeBundle(options) {
      if (!options.dir) return;
      const nested = resolve(options.dir, "src", "pages");
      if (!existsSync(nested)) return;
      for (const name of await readdir(nested)) {
        if (!name.endsWith(".html")) continue;
        const html = await readFile(join(nested, name), "utf8");
        await writeFile(resolve(options.dir, name), html.replaceAll("../../", "./"));
      }
      await rm(resolve(options.dir, "src"), { recursive: true, force: true });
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
          const pageName = pathname.startsWith("/src/pages/")
            ? pathname.slice("/src/pages/".length)
            : pathname.slice(1);
          const pageTarget = resolve(pagesDir, pageName);
          if (pageNames.has(pageName) && pageTarget.startsWith(pagesDir + sep) && existsSync(pageTarget)) {
            return next();
          }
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
      <a class="btn btn-primary" href="/src/pages/index.html">К каталогу лабораторий</a>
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
  plugins: [
    inlineTheme(),
    pilotPages(),
    labNotFound(),
    svelte({ configFile: false, compilerOptions: { runes: true } }),
  ],
  server: {
    fs: { allow: [labRoot] },
  },
  build: {
    outDir: resolve(labRoot, "dist-pilot"),
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      input: pageInputs,
    },
  },
});
