/* Watch src, rebuild, and serve dist on http://localhost:8765. */

import { watch } from "node:fs";
import { resolve, sep } from "node:path";
import { build, distDir, srcDir } from "./build";

await build();

const NO_CACHE = {
  "Cache-Control": "no-cache, no-store, must-revalidate",
};
let rebuilding: Promise<void> | null = null;

const server = Bun.serve({
  port: Number(process.env.PORT || 8765),
  async fetch(request) {
    if (rebuilding) await rebuilding;
    const path = decodeURIComponent(new URL(request.url).pathname);
    const target = resolve(distDir, "." + (path === "/" ? "/index.html" : path));
    if (target !== distDir && !target.startsWith(distDir + sep)) {
      return new Response("Not found", { status: 404, headers: NO_CACHE });
    }
    const file = Bun.file(target);
    if (!(await file.exists())) return new Response("Not found", { status: 404, headers: NO_CACHE });
    return new Response(file, { headers: NO_CACHE });
  },
});

console.log(`dev: ${server.url}`);

function rebuild(): Promise<void> {
  if (rebuilding) return rebuilding;
  rebuilding = build()
    .catch((error) => {
      console.error(String(error));
    })
    .finally(() => {
      rebuilding = null;
    });
  return rebuilding;
}

let timer: Timer | undefined;
watch(srcDir, { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    void rebuild();
  }, 150);
});

process.on("SIGINT", async () => {
  await server.stop();
  process.exit(0);
});
