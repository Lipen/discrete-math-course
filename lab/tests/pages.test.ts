/* Build gates: catalog integrity, page wiring, no legacy globals. */

import { describe, expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { catalog } from "../src/catalog";
import { FACETS } from "../src/core/tags";

const pagesDir = join(import.meta.dir, "..", "src", "pages");

async function pageFiles(): Promise<string[]> {
  return (await readdir(pagesDir)).sort();
}

async function svelteSources(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await svelteSources(path)));
    else if (entry.name.endsWith(".svelte")) files.push(path);
  }
  return files;
}

describe("svelte TeX attributes", () => {
  test("quoted tex attributes do not contain mustache braces", async () => {
    const files = await svelteSources(join(import.meta.dir, "..", "src"));
    expect(files.length).toBeGreaterThan(0);
    const offenders: string[] = [];
    for (const file of files) {
      const source = await readFile(file, "utf8");
      const match = /(?:tex|text|leftTex|rightTex|hint|explanation)=["'][^"']*\{/.exec(source);
      if (match) offenders.push(`${file}: ${match[0].slice(0, 80)}`);
    }
    expect(offenders).toEqual([]);
  });
});

describe("catalog", () => {
  test("ids, modules and files are consistent", async () => {
    const ids = new Set<string>();
    for (const lab of catalog.labs) {
      expect(ids.has(lab.id)).toBe(false);
      ids.add(lab.id);
      expect(catalog.byId.get(lab.id)).toBe(lab);
      expect(catalog.modules.some((module) => module.id === lab.module)).toBe(true);
      expect(Object.keys(lab.tags).sort()).toEqual(FACETS.map((facet) => facet.key).sort());
      const labels = FACETS.map((facet) => lab.tags[facet.key]);
      for (const label of labels) {
        expect(label.trim()).toBe(label);
        expect(label.length).toBeGreaterThan(0);
        expect(label.length).toBeLessThanOrEqual(28);
      }
      expect(new Set(labels).size).toBe(FACETS.length);
    }
  });

  test("every catalog page exists with a matching entry module", async () => {
    const files = await pageFiles();
    for (const lab of catalog.labs) {
      expect(files).toContain(lab.file);
      expect(files).toContain(lab.file.replace(".html", ".ts"));
    }
  });

  test("there are no pages missing from the catalog", async () => {
    const files = (await pageFiles()).filter((name) => name.endsWith(".html") && name !== "index.html");
    expect(files.length).toBe(catalog.labs.length);
    for (const file of files) {
      expect(catalog.labs.some((lab) => lab.file === file)).toBe(true);
    }
  });

  test("top labs are a small curated set", () => {
    const top = catalog.labs.filter((lab) => lab.top).map((lab) => lab.id);
    expect(top.length).toBeGreaterThan(0);
    expect(top.length).toBeLessThan(catalog.labs.length / 2);
  });
});

describe("page wiring", () => {
  test("every page uses the shared head and Vite module entries", async () => {
    const files = (await pageFiles()).filter((name) => name.endsWith(".html"));
    for (const file of files) {
      const html = await readFile(join(pagesDir, file), "utf8");
      expect(html).toContain("<!-- @head -->");
      expect(html).not.toContain("<script>");
      expect(html).not.toContain('src="lab-core.js"');
      expect(html).not.toContain('src="lab-math.js"');
      expect(html).not.toContain("catalog.js");
      expect(html).not.toContain('src="lab-site.js"');
      expect(html).not.toContain('src="site.js"');
      const page = file.replace(".html", "");
      expect(html).not.toContain(`src="${page}.js"`);
      expect(html).not.toContain("katex");
      expect(html).not.toContain("/vendor/");
      const siteScript = '<script type="module" src="../entries/site.ts"></script>';
      const pageScript = `<script type="module" src="./${page}.ts"></script>`;
      expect(html).toContain(siteScript);
      expect(html).toContain(pageScript);
      expect(html.indexOf(siteScript)).toBeLessThan(html.indexOf(pageScript));
    }
  });

  test("every page stylesheet resolves to a source file", async () => {
    const staticDir = join(import.meta.dir, "..", "src", "static");
    const problems: string[] = [];
    for (const file of (await pageFiles()).filter((name) => name.endsWith(".html"))) {
      const html = await readFile(join(pagesDir, file), "utf8");
      const hrefs = Array.from(html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g), (match) => match[1]);
      for (const href of hrefs) {
        if (!href.startsWith("../static/")) {
          problems.push(`${file}: ${href}`);
          continue;
        }
        const asset = join(staticDir, href.slice("../static/".length));
        if (!(await Bun.file(asset).exists())) problems.push(`${file}: ${href}`);
      }
    }
    expect(problems).toEqual([]);
  });

  test("no page module uses the old global namespaces", async () => {
    const files = (await pageFiles()).filter((name) => name.endsWith(".ts"));
    for (const file of files) {
      const source = await readFile(join(pagesDir, file), "utf8");
      expect(source).not.toContain("window.Lab");
      expect(source).not.toContain("window.Logic");
      expect(source).not.toContain("window.FOL");
      expect(source).not.toContain("window.Sets");
      expect(source).not.toContain("window.LAB_CATALOG");
    }
  });

  test("every must(#id) points at an id present in the page", async () => {
    const problems: string[] = [];
    for (const file of await pageFiles()) {
      if (!file.endsWith(".ts")) continue;
      const source = await readFile(join(pagesDir, file), "utf8");
      const html = await readFile(join(pagesDir, file.replace(".ts", ".html")), "utf8");
      for (const match of source.matchAll(/must(?:<[^>]+>)?\(\s*["'`]#([\w-]+)["'`]/g)) {
        const id = match[1];
        if (!html.includes(`id="${id}"`)) problems.push(`${file}: #${id}`);
      }
    }
    expect(problems).toEqual([]);
  });

  test("page markup has one language, one h1 and unique ids", async () => {
    const problems: string[] = [];
    for (const file of await pageFiles()) {
      if (!file.endsWith(".html")) continue;
      const html = await readFile(join(pagesDir, file), "utf8");
      if (!html.includes('<html lang="ru">')) problems.push(`${file}: нет lang="ru"`);
      const h1 = html.match(/<h1\b/g)?.length || 0;
      if (h1 !== 1) problems.push(`${file}: заголовков h1 ${h1}`);
      const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]);
      const unique = new Set(ids);
      if (unique.size !== ids.length) {
        const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
        problems.push(`${file}: повторяются id ${Array.from(new Set(duplicates)).join(", ")}`);
      }
      if (
        /\son(?:click|input|change|submit|keydown|keyup|mousedown|mouseup|mouseover|mouseout|focus|blur)=/i.test(html)
      ) {
        problems.push(`${file}: обработчик записан в разметке`);
      }
    }
    expect(problems).toEqual([]);
  });

  test("every lab page carries its own header label and footer", async () => {
    const problems: string[] = [];
    for (const lab of catalog.labs) {
      const html = await readFile(join(pagesDir, lab.file), "utf8");
      const here = html.match(/<span class="here">([^<]+)<\/span>/)?.[1]?.trim();
      const footer = html.match(/<footer class="footer">([^<]+)<\/footer>/)?.[1]?.trim();
      if (!here) problems.push(`${lab.file}: нет метки раздела`);
      if (!footer) problems.push(`${lab.file}: пустой footer`);
    }
    expect(problems).toEqual([]);
  });

  test("pages with static formulas import the math renderer", async () => {
    const problems: string[] = [];
    for (const file of await pageFiles()) {
      if (!file.endsWith(".html")) continue;
      const html = await readFile(join(pagesDir, file), "utf8");
      if (!html.includes("data-tex=")) continue;
      const source = await readFile(join(pagesDir, file.replace(".html", ".ts")), "utf8");
      if (!source.includes("core/math")) problems.push(file);
    }
    expect(problems).toEqual([]);
  });

  test("querySelector ids used for required nodes exist too", async () => {
    const problems: string[] = [];
    for (const file of await pageFiles()) {
      if (!file.endsWith(".ts")) continue;
      const source = await readFile(join(pagesDir, file), "utf8");
      const html = await readFile(join(pagesDir, file.replace(".ts", ".html")), "utf8");
      for (const match of source.matchAll(/querySelector(?:<[^>]+>)?\(\s*["'`]#([\w-]+)["'`]/g)) {
        const id = match[1];
        if (!html.includes(`id="${id}"`)) problems.push(`${file}: #${id}`);
      }
    }
    expect(problems).toEqual([]);
  });
});
