/* Static server for the built site: bun site/serve.ts <dir> [port]. */

import { resolve, sep } from "node:path";

const [root = "site/dist", portArg = "8765"] = process.argv.slice(2);
const base = resolve(root);
const port = Number(portArg);
// Same as BASE_PATH in build.py: the 404 page's <base> points here.
const PREFIX = "/discrete-math-course";

if (!Number.isInteger(port) || port <= 0) throw new Error(`Плохой порт: ${portArg}`);

async function notFound(): Promise<Response> {
  const file = Bun.file(resolve(base, "404.html"));
  if (!(await file.exists())) return new Response("Not found", { status: 404 });
  return new Response(file, {
    status: 404,
    headers: { "cache-control": "no-store", "content-type": "text/html; charset=utf-8" },
  });
}

let server;
try {
  server = Bun.serve({
    port,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url);
      let path;
      try {
        path = decodeURIComponent(url.pathname);
      } catch {
        return new Response("Bad request", { status: 400 });
      }
      if (path.includes("\0")) return new Response("Bad request", { status: 400 });
      if (path === PREFIX || path.startsWith(`${PREFIX}/`)) path = path.slice(PREFIX.length) || "/";
      if (path.endsWith("/")) path += "index.html";
      let target = resolve(base, "." + path);
      if (target !== base && !target.startsWith(base + sep)) return notFound();

      let file = Bun.file(target);
      if (!(await file.exists())) {
        target = resolve(target, "index.html");
        if (!target.startsWith(base + sep)) return notFound();
        file = Bun.file(target);
        if (!(await file.exists())) return notFound();
      }
      return new Response(file, { headers: { "cache-control": "no-store" } });
    },
  });
} catch (error) {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "EADDRINUSE") {
    console.error(`serve: порт ${port} занят, запустите just site-serve ${port + 1} или остановите другой сервер`);
    process.exit(1);
  }
  throw error;
}

console.log(`serve: ${server.url} → ${base}`);

process.on("SIGINT", async () => {
  await server.stop();
  process.exit(0);
});
