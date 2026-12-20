import { existsSync, readdirSync } from "node:fs";
import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig, type Plugin, transformWithOxc } from "vite";

const labRoot = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(labRoot, "src");
const pagesDir = resolve(srcDir, "pages");

const pageInputs = Object.fromEntries(
  readdirSync(pagesDir)
    .filter((name) => name.endsWith(".html"))
    .sort()
    .map((name) => [name.slice(0, -".html".length), resolve(pagesDir, name)]),
);

if (Object.keys(pageInputs).length === 0) throw new Error("В src/pages не найдено ни одной HTML-страницы");

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

function inlineTheme(): Plugin {
  return {
    name: "inline-theme",
    async transformIndexHtml(html, context) {
      if (!html.includes("<!-- @head -->")) throw new Error(`${context.filename}: нет маркера <!-- @head -->`);
      const entry = resolve(srcDir, "entries", "theme.ts");
      const source = await readFile(entry, "utf8");
      const result = await transformWithOxc(source, entry, { lang: "ts" });
      const output = html.replace("<!-- @head -->", `<script>${result.code.trim()}</script>`);
      if (output.includes("<!-- @")) throw new Error(`${context.filename}: остался необработанный маркер`);
      return output;
    },
  };
}

function flatPages(): Plugin {
  return {
    name: "flat-pages",
    async writeBundle(options) {
      if (!options.dir) return;
      const nested = resolve(options.dir, "src", "pages");
      if (!existsSync(nested)) return;
      const names = await readdir(nested);
      const htmlPages = names.filter((name) => name.endsWith(".html"));
      for (const name of htmlPages) {
        const html = await readFile(join(nested, name), "utf8");
        await writeFile(resolve(options.dir, name), html.replaceAll("../../", "./"));
      }
      await rm(resolve(options.dir, "src"), { recursive: true, force: true });
      const expected = Object.keys(pageInputs).length;
      if (htmlPages.length !== expected) {
        throw new Error(`Собрано ${htmlPages.length} HTML-страниц вместо ${expected}`);
      }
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
          const isPageDir = pathname.startsWith("/src/pages/");
          const looksLikeAsset = pathname.includes(".") && !pathname.endsWith(".html");
          if (looksLikeAsset || pathname.startsWith("/@")) return next();
          if (
            !isPageDir &&
            (pathname.startsWith("/src/") ||
              pathname.startsWith("/node_modules/") ||
              pathname.startsWith("/vendor/") ||
              pathname.startsWith("/public/"))
          ) {
            return next();
          }
          const pageName = isPageDir ? pathname.slice("/src/pages/".length) : pathname.slice(1);
          const target = resolve(pagesDir, pageName);
          if (target.startsWith(pagesDir + sep) && existsSync(target)) return next();
          try {
            const shownPath = escapeHtml(pathname);
            const source = `<!doctype html>
<html lang="ru" data-section="lab">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Лаборатория не найдена · Лаборатории</title>
<!-- @head -->
<link rel="stylesheet" href="/src/static/lab.css">
<link rel="stylesheet" href="/lab-404.css">
</head>
<body>
<div class="lab-404-page" data-404="lab">
  <header class="lab-404-top">
    <a class="lab-404-brand" href="/src/pages/index.html">
      <span class="lab-404-mark" aria-hidden="true">ДМ</span>
      <span class="lab-404-brand-text"><b>Дискретная математика</b><small>Лаборатории</small></span>
    </a>
    <nav class="lab-404-nav" aria-label="Навигация по лабораториям">
      <a href="/src/pages/index.html">Каталог</a>
    </nav>
  </header>
  <main id="lab-404" class="lab-404">
    <div class="lab-404-grid">
      <div class="lab-404-copy">
        <p class="lab-404-kicker">404 · маршрут не найден</p>
        <h1>Такой лаборатории нет</h1>
        <p class="lab-404-lead">Страница не входит в каталог или адрес набран с опечаткой. Открой список лабораторий и выбери нужный стенд.</p>
        <p class="lab-404-path"><span>Запрошенный адрес</span><code id="lab-404-path">${shownPath}</code></p>
        <div class="lab-404-actions">
          <a class="lab-404-btn lab-404-btn-primary" href="/src/pages/index.html">К каталогу лабораторий</a>
        </div>
      </div>
      <div class="lab-404-art" aria-hidden="true">
        <span class="lab-404-num">404</span>
        <span class="lab-404-axis">адрес не найден в каталоге</span>
      </div>
    </div>
  </main>
  <footer class="lab-404-foot">Лаборатории · Дискретная математика</footer>
</div>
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

function devIndexRedirect(): Plugin {
  return {
    name: "dev-index-redirect",
    configureServer(server) {
      return () => {
        server.middlewares.use((req, res, next) => {
          if (req.method !== "GET" && req.method !== "HEAD") return next();
          const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
          const flatPage = pathname.endsWith(".html") && !pathname.startsWith("/src/pages/") ? pathname.slice(1) : null;
          if (pathname === "/" || pathname === "/index.html") {
            res.statusCode = 302;
            res.setHeader("Location", "/src/pages/index.html");
            res.end();
            return;
          }
          if (flatPage && existsSync(resolve(pagesDir, flatPage))) {
            res.statusCode = 302;
            res.setHeader("Location", `/src/pages/${flatPage}`);
            res.end();
            return;
          }
          next();
        });
      };
    },
  };
}

export default defineConfig({
  root: labRoot,
  base: "./",
  appType: "mpa",
  publicDir: resolve(labRoot, "public"),
  plugins: [
    inlineTheme(),
    flatPages(),
    devIndexRedirect(),
    labNotFound(),
    svelte({ configFile: false, compilerOptions: { runes: true } }),
  ],
  server: {
    port: Number(process.env.PORT || 8765),
    strictPort: true,
    fs: { allow: [labRoot] },
  },
  build: {
    outDir: resolve(labRoot, "dist"),
    emptyOutDir: true,
    sourcemap: true,
    rollupOptions: {
      input: pageInputs,
    },
  },
});
