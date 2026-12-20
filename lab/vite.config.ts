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
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Лаборатория не найдена · Лаборатории</title>
<!-- @head -->
<link rel="stylesheet" href="/src/static/lab.css">
<style>
.notfound-kicker {
  margin: 0 0 14px;
  color: var(--accent);
  font-family: var(--mono);
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.notfound-path {
  display: grid;
  gap: 5px;
  max-width: 560px;
  margin: 22px 0 0;
  padding: 12px 15px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
}
.notfound-path span {
  color: var(--muted);
  font-family: var(--mono);
  font-size: 12.5px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.notfound-path code {
  overflow-wrap: anywhere;
  font-family: var(--mono);
  font-size: 13.5px;
}
</style>
</head>
<body class="hub-page">
<header class="hub-hero">
  <div>
    <p class="notfound-kicker">404 · страница не найдена</p>
    <h1>Такой лаборатории нет</h1>
    <p class="lead">Страница не входит в каталог или адрес набран с опечаткой. Открой список лабораторий и выбери нужный стенд.</p>
    <p class="notfound-path"><span>Запрошенный адрес</span><code>${shownPath}</code></p>
    <div class="hub-actions">
      <a class="btn btn-primary" href="/src/pages/index.html">К каталогу лабораторий</a>
    </div>
  </div>
  <div class="hero-poster" aria-hidden="true">
    <div class="poster-top"><span>маршрут</span><span>ДМ</span></div>
    <div class="poster-big">404</div>
    <div class="poster-caption">адреса нет в <b>каталоге</b></div>
  </div>
</header>
<footer class="footer">Лаборатории · Дискретная математика</footer>
<script type="module" src="/src/entries/site.ts"></script>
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
