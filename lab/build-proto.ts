/* Throwaway build for the Karnaugh-map format prototype. */

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { compile } from "svelte/compiler";

const root = import.meta.dir;
const protoDir = join(root, "proto");
const outDir = join(protoDir, "dist");
const styles: string[] = [];

const sveltePlugin = {
  name: "svelte",
  setup(build: {
    onResolve: (options: { filter: RegExp }, callback: (args: { path: string; importer: string }) => object) => void;
    onLoad: (
      options: { filter: RegExp; namespace: string },
      callback: (args: { path: string }) => Promise<{ contents: string; loader: string }>,
    ) => void;
  }) {
    build.onResolve({ filter: /\.svelte$/ }, (args) => {
      const base = args.importer ? dirname(args.importer) : protoDir;
      return { path: resolve(base, args.path), namespace: "svelte" };
    });
    build.onLoad({ filter: /.*/, namespace: "svelte" }, async (args) => {
      const source = await readFile(args.path, "utf8");
      const result = compile(source, {
        generate: "client",
        dev: false,
        filename: args.path,
        css: "external",
        runes: true,
      });
      if (result.css?.code) styles.push(result.css.code);
      return { contents: result.js.code, loader: "js" };
    });
  },
};

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const result = await Bun.build({
  entrypoints: [join(protoDir, "main.ts")],
  outdir: outDir,
  naming: "app.js",
  target: "browser",
  format: "iife",
  minify: false,
  sourcemap: "none",
  plugins: [sveltePlugin],
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  throw new Error("Прототип не собрался");
}

const base = await readFile(join(protoDir, "styles.css"), "utf8");
await writeFile(join(outDir, "proto.css"), base + "\n" + styles.join("\n"));

const html = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Прототип · Карты Карно</title>
  <link rel="stylesheet" href="../../src/static/vendor/katex/katex.min.css">
  <link rel="stylesheet" href="proto.css">
</head>
<body>
  <div id="app"></div>
  <script src="../../src/static/vendor/katex/katex.min.js"></script>
  <script src="app.js"></script>
</body>
</html>
`;
await writeFile(join(outDir, "index.html"), html);

console.log(`прототип: ${join(outDir, "index.html")}`);
console.log(`варианты: ?variant=workbench|tabs|live-theory|step-sandbox`);
console.log(`js: ${(result.outputs.find((output) => output.path.endsWith("app.js"))?.size ?? 0) / 1024} KiB`);
