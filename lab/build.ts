/* Build the static lab: bundles from src, pages with shared head, vendored assets. */

import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { BunPlugin } from "bun";
import { compile } from "svelte/compiler";

export const labRoot = import.meta.dir;
export const srcDir = join(labRoot, "src");
export const distDir = join(labRoot, "dist");

const svelteCss: string[] = [];
const sveltePlugin: BunPlugin = {
  name: "svelte",
  setup(build) {
    build.onResolve({ filter: /\.svelte$/ }, (args) => {
      const base = args.importer ? dirname(args.importer) : srcDir;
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
      if (result.css?.code) svelteCss.push(result.css.code);
      return { contents: result.js.code, loader: "js" };
    });
  },
};

async function moduleEntries(dir: string): Promise<string[]> {
  const names = await readdir(dir);
  return names.filter((name) => name.endsWith(".ts")).map((name) => join(dir, name));
}

async function checkReferences(page: string, html: string, missing: string[]): Promise<void> {
  const refs = [
    ...Array.from(html.matchAll(/<script src="([^"]+)"/g), (match) => match[1]),
    ...Array.from(html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g), (match) => match[1]),
  ];
  for (const ref of refs) {
    if (ref.startsWith("http")) continue;
    if (!(await Bun.file(join(distDir, ref)).exists())) missing.push(`${page} -> ${ref}`);
  }
}

export async function build(): Promise<void> {
  const started = performance.now();
  svelteCss.length = 0;
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });

  const entrypoints = [
    ...(await moduleEntries(join(srcDir, "pages"))),
    ...(await moduleEntries(join(srcDir, "entries"))),
  ];
  const result = await Bun.build({
    entrypoints,
    outdir: distDir,
    naming: "[name].js",
    target: "browser",
    format: "iife",
    minify: true,
    sourcemap: "linked",
    plugins: [sveltePlugin],
  });
  if (!result.success) {
    for (const log of result.logs) console.error(log);
    throw new Error("Бандлы не собрались.");
  }

  await cp(join(srcDir, "static", "lab.css"), join(distDir, "lab.css"));
  await cp(join(srcDir, "static", "labs-base.css"), join(distDir, "labs-base.css"));
  await cp(join(srcDir, "static", "karnaugh.css"), join(distDir, "karnaugh.css"));
  await cp(join(srcDir, "static", "encodings.css"), join(distDir, "encodings.css"));
  await cp(join(srcDir, "static", "deduction.css"), join(distDir, "deduction.css"));
  await cp(join(srcDir, "static", "sat.css"), join(distDir, "sat.css"));
  await cp(join(srcDir, "static", "reed-muller.css"), join(distDir, "reed-muller.css"));
  await cp(join(srcDir, "static", "reed-solomon.css"), join(distDir, "reed-solomon.css"));
  await cp(join(srcDir, "static", "rsa.css"), join(distDir, "rsa.css"));
  await cp(join(srcDir, "static", "flow.css"), join(distDir, "flow.css"));
  await cp(join(srcDir, "static", "computation.css"), join(distDir, "computation.css"));
  await cp(join(srcDir, "static", "combinatorics.css"), join(distDir, "combinatorics.css"));
  if (svelteCss.length) {
    const cssPath = join(distDir, "karnaugh.css");
    await writeFile(cssPath, (await readFile(cssPath, "utf8")) + "\n" + svelteCss.join("\n"));
  }
  await cp(join(srcDir, "static", "fonts"), join(distDir, "fonts"), { recursive: true });
  await cp(join(srcDir, "static", "vendor"), join(distDir, "vendor"), { recursive: true });

  const head = (await readFile(join(srcDir, "partials", "head.html"), "utf8")).trimEnd();
  const pages = (await readdir(join(srcDir, "pages"))).filter((name) => name.endsWith(".html"));
  const missing: string[] = [];
  const strict = process.argv.includes("--strict");
  const pending: string[] = [];

  for (const page of pages) {
    const source = await readFile(join(srcDir, "pages", page), "utf8");
    if (!source.includes("<!-- @head -->")) {
      if (strict) throw new Error(`${page}: нет маркера <!-- @head -->`);
      pending.push(page);
      continue;
    }
    const html = source.replace("<!-- @head -->", head);
    if (html.includes("<!-- @")) throw new Error(`${page}: остался необработанный маркер`);
    await writeFile(join(distDir, page), html);
    await checkReferences(page, html, missing);
  }
  if (missing.length) throw new Error("Страницы ссылаются на отсутствующие файлы:\n" + missing.join("\n"));

  const bundles = result.outputs
    .map((output) => ({ name: output.path.split("/").pop() || "", size: output.size }))
    .filter((output) => output.name.endsWith(".js"))
    .sort((a, b) => b.size - a.size);
  const total = bundles.reduce((sum, bundle) => sum + bundle.size, 0);
  const maps = result.outputs
    .filter((output) => output.path.endsWith(".map"))
    .reduce((sum, output) => sum + output.size, 0);

  console.log(
    `страниц: ${pages.length - pending.length}/${pages.length}, бандлов: ${bundles.length}, JS: ${(total / 1024).toFixed(1)} KiB, карты: ${(maps / 1024).toFixed(0)} KiB`,
  );
  if (pending.length) console.warn(`не переведены (нет <!-- @head -->): ${pending.join(", ")}`);
  for (const bundle of bundles.slice(0, 5))
    console.log(`  ${bundle.name.padEnd(24)} ${(bundle.size / 1024).toFixed(1)} KiB`);
  console.log(`сборка: ${(performance.now() - started).toFixed(0)} ms`);
}

if (import.meta.main) await build();
