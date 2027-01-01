/* Smoke pass over the built lab: every page loads clean and the shared layer works. */

import { readdir, readFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import type { Locator, Page } from "playwright";
import { catalog } from "../src/catalog";
import { launchBrowser } from "./browser";

const dist = resolve(import.meta.dir, "..", "dist");

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    const pathname = decodeURIComponent(new URL(request.url).pathname);
    if (pathname === "/favicon.ico") return new Response(null, { status: 204 });
    const target = resolve(dist, "." + (pathname === "/" ? "/index.html" : pathname));
    if (target !== dist && !target.startsWith(dist + sep)) return new Response("Not found", { status: 404 });
    const file = Bun.file(target);
    if (!(await file.exists())) return new Response("Not found", { status: 404 });
    return new Response(file);
  },
});
const baseUrl = `http://127.0.0.1:${server.port}`;
const failures: string[] = [];
const rows: string[] = [];
const expectedLabs = catalog.labs.length;
const expectedLogic = catalog.labsOf("logic").length;
const challengeAnswers: Record<string, string> = {
  "bdd.html": "7",
  "boolean-functions.html": "16",
  "bridges.html": "2",
  "cardinality.html": "6",
  "circuit.html": "4",
  "combinatorics.html": "3",
  "computation.html": "3",
  "deduction.html": "¬A",
  "encodings.html": "15",
  "fol.html": "2",
  "functions.html": "6",
  "generating-functions.html": "21",
  "graph-traversal.html": "2",
  "inclusion-exclusion.html": "9",
  "latches.html": "1",
  "minimization.html": "6",
  "order.html": "3",
  "relations.html": "3",
  "sat.html": "2",
  "semantics.html": "1",
  "sets.html": "4",
  "statements.html": "2",
};
const assetsDir = join(dist, "assets");
const cssFiles = (await readdir(assetsDir)).filter((name) => name.endsWith(".css"));
const labCss = (await Promise.all(cssFiles.map((name) => readFile(join(assetsDir, name), "utf8")))).join("\n");
for (const name of ["hotel-pop", "enc-new-row", "enc-fade-up"]) {
  if (!labCss.includes(`@keyframes ${name}`)) failures.push(`assets: @keyframes ${name} не загружен`);
}
if (labCss.includes("@@")) failures.push("assets: найден сломанный @@ at-rule");

async function arrowGaps(tab: Page, root: string, node: string, edge: string): Promise<number[]> {
  return tab.evaluate(
    ({ root, node, edge }) => {
      const nodes = Array.from(document.querySelectorAll(`${root} ${node}`)).map((element) => {
        let x = Number(element.getAttribute("cx"));
        let y = Number(element.getAttribute("cy"));
        if (element.getAttribute("cx") === null) {
          const match = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(element.getAttribute("transform") ?? "");
          if (match) {
            x = Number(match[1]);
            y = Number(match[2]);
          }
        }
        return { x, y };
      });
      return Array.from(document.querySelectorAll(`${root} ${edge}`)).map((element) => {
        let endX = Number(element.getAttribute("x2"));
        let endY = Number(element.getAttribute("y2"));
        if (element.tagName !== "line") {
          const numbers = (element.getAttribute("d") || "").match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
          endX = numbers.at(-2) ?? NaN;
          endY = numbers.at(-1) ?? NaN;
        }
        return Math.min(...nodes.map((item) => Math.hypot(endX - item.x, endY - item.y)));
      });
    },
    { root, node, edge },
  );
}

async function waitForFormulas(tab: Page): Promise<void> {
  await tab.waitForFunction(() => {
    const formulas = Array.from(document.querySelectorAll<HTMLElement>("mathwright-formula"));
    return formulas.every(
      (formula) => formula.hasAttribute("data-error") || Boolean(formula.shadowRoot?.querySelector("svg")),
    );
  });
}

const browser = await launchBrowser();
const pages = (await readdir(dist)).filter((name) => name.endsWith(".html")).sort();

for (const page of pages) {
  const tab = await browser.newPage();
  const errors: string[] = [];
  tab.on("pageerror", (error) => errors.push(error.message));
  tab.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  tab.on("requestfailed", (request) => errors.push(`requestfailed ${request.url()}`));
  tab.on("response", (response) => {
    if (response.status() >= 400) errors.push(`http ${response.status()} ${response.url()}`);
  });

  try {
    await tab.goto(`${baseUrl}/${page}`);
    if (page !== "index.html") await tab.waitForSelector("main .lab-app > *");
    if (page === "minimization.html") await tab.waitForSelector(".kmap-cell");
    if (page === "rsa.html") await tab.waitForSelector(".rsa-key-n");
    if (page === "flow.html") await tab.waitForSelector(".flow-svg");
    if (page === "computation.html") await tab.waitForSelector(".theory-app");
    if (page === "combinatorics.html") await tab.waitForSelector(".tw-table");
    if (page === "graph-traversal.html") await tab.waitForSelector(".graph-node");
    if (page === "bridges.html") await tab.waitForSelector(".graph-node");
    if (page === "latches.html") await tab.waitForSelector(".seq-app");
    if (page === "circuit.html") await tab.waitForSelector(".circ-editor-svg");
    if (page === "hamming.html") await tab.waitForSelector(".pos");
    if (page === "groups.html") await tab.waitForSelector(".grp-table");
    if (page === "cyclic-codes.html") await tab.waitForSelector(".cyc-word-item");
    if (page === "reed-muller.html") await tab.waitForSelector(".rm-received");
    if (page === "reed-solomon.html") await tab.waitForSelector(".rs-slot");
    await tab.waitForTimeout(200);
    await waitForFormulas(tab);

    const state = await tab.evaluate(() => {
      const count = (selector: string): number => document.querySelectorAll(selector).length;
      const text = (selector: string): string => (document.querySelector(selector)?.textContent || "").trim();
      const formulas = Array.from(document.querySelectorAll<HTMLElement>("mathwright-formula"));
      const formulaErrors = formulas
        .filter((node) => node.hasAttribute("data-error"))
        .map((node) => `${node.getAttribute("source") ?? ""}: ${node.getAttribute("data-error") ?? ""}`);
      const invalidDisplay = formulas
        .filter((node) => {
          const value = node.getAttribute("display");
          return value !== null && value !== "";
        })
        .map((node) => `${node.getAttribute("source") ?? ""}: ${node.getAttribute("display") ?? ""}`);
      const texNodes = count("[data-tex]");
      const unrenderedTex = Array.from(document.querySelectorAll<HTMLElement>("[data-tex]")).filter(
        (node) => !node.querySelector("mathwright-formula")?.shadowRoot?.querySelector("svg"),
      ).length;
      const textFontUrls = formulas
        .map((node) => node.getAttribute("text-font-url") ?? "")
        .filter((url) => url.length > 0);
      const customMathFonts = formulas.filter((node) => node.hasAttribute("font-url")).length;
      const unbracedSuperscripts = formulas
        .map((node) => node.getAttribute("source") ?? "")
        .filter((source) => /\^[-+]\w/.test(source));
      const missingTextFont = formulas.filter((node) => !node.getAttribute("text-font-url")).length;
      const missingSelectable = formulas.filter((node) => !node.hasAttribute("selectable")).length;
      const missingSelectableLayer = formulas.filter(
        (node) => !node.hasAttribute("data-error") && !node.shadowRoot?.querySelector(".mw-text-layer"),
      ).length;
      return {
        title: document.title,
        sitebar: count(".sitebar"),
        pager: count(".lab-pager"),
        theme: document.documentElement.dataset.theme || null,
        formulaErrors,
        invalidDisplay,
        textFontUrls,
        customMathFonts,
        unbracedSuperscripts,
        missingTextFont,
        missingSelectable,
        missingSelectableLayer,
        texNodes,
        unrenderedTex,
        main: (document.querySelector("main")?.textContent || "").trim().length,
        cards: count(".lab-card"),
        modules: count(".module-block"),
        buttons: count("button"),
        status: text(".status"),
        meter: text(".metric-row"),
        segmented: Array.from(document.querySelectorAll<HTMLElement>(".segmented[role='group']")).map((group) => ({
          id: group.id || group.className,
          active: group.querySelectorAll("button[aria-pressed='true']").length,
        })),
      };
    });

    if (!state.title) failures.push(`${page}: пустой заголовок`);
    if (state.sitebar !== 1) failures.push(`${page}: sitebar=${state.sitebar}`);
    if (!state.theme) failures.push(`${page}: тема не применена`);
    const assetGate = await tab.evaluate(async () => {
      await document.fonts.ready;
      const loaded = Array.from(document.fonts).some(
        (font) => font.family.replace(/["']/g, "") === "Golos Text" && font.status === "loaded",
      );
      return { font: document.fonts.check('14px "Golos Text"') && loaded };
    });
    if (!assetGate.font) failures.push(`${page}: шрифт Golos Text не загружен`);
    if (state.formulaErrors.length > 0)
      failures.push(`${page}: ошибки Mathwright: ${state.formulaErrors.slice(0, 2).join(" | ")}`);
    if (state.invalidDisplay.length > 0)
      failures.push(`${page}: некорректный атрибут display: ${state.invalidDisplay.slice(0, 2).join(" | ")}`);
    if (state.customMathFonts > 0)
      failures.push(`${page}: ${state.customMathFonts} формул задают font-url вместо встроенного Latin Modern Math`);
    if (state.unbracedSuperscripts.length > 0)
      failures.push(`${page}: superscript без скобок: ${state.unbracedSuperscripts.slice(0, 2).join(" | ")}`);
    if (state.missingTextFont > 0) failures.push(`${page}: ${state.missingTextFont} формул без text-font-url`);
    if (state.textFontUrls.some((url) => !url.includes("GolosText-Regular") || !url.endsWith(".ttf")))
      failures.push(`${page}: текстовый шрифт не Golos Text`);
    if (state.missingSelectable > 0) failures.push(`${page}: ${state.missingSelectable} формул без selectable`);
    if (state.missingSelectableLayer > 0)
      failures.push(`${page}: ${state.missingSelectableLayer} формул без текстового слоя выделения`);
    if (state.texNodes > 0 && state.unrenderedTex > 0)
      failures.push(`${page}: ${state.unrenderedTex} узлов data-tex остались без Mathwright`);
    if (state.main < 200) failures.push(`${page}: пустое содержимое (${state.main})`);
    for (const group of state.segmented) {
      if (group.active !== 1) failures.push(`${page}: ${group.id} активных кнопок ${group.active}`);
    }
    const challengeCount = await tab.locator(".lab-challenge").count();
    if (page !== "index.html" && challengeCount !== 1)
      failures.push(`${page}: карточек мини-вызова ${challengeCount}, ожидалась 1`);
    if (page !== "index.html") {
      if ((await tab.locator(".lab-header-mark").count()) !== 1)
        failures.push(`${page}: в шапке нет фирменного знака лаборатории`);
      if ((await tab.locator(".lab-meta .pill.module").count()) !== 1)
        failures.push(`${page}: в шапке нет метки модуля`);
    }
    if (challengeCount === 1) {
      const challengeFormulas = await tab.locator(".lab-challenge-formula mathwright-formula").count();
      if (challengeFormulas < 2)
        failures.push(`${page}: в мини-вызове отрендерено ${challengeFormulas} формул, ожидалось 2`);
      const challengeBorder = await tab.evaluate(() => {
        const formula = document.querySelector<HTMLElement>(".lab-challenge-formula");
        return formula ? getComputedStyle(formula).borderTopStyle : "";
      });
      if (challengeBorder !== "solid") failures.push(`${page}: challenge.css не подключён к странице`);
    }

    if (page === "index.html") {
      if (state.cards !== expectedLabs) failures.push(`${page}: карточек ${state.cards}, ожидалось ${expectedLabs}`);
      if ((await tab.locator("#random-lab").count()) !== 1) failures.push(`${page}: нет кнопки случайной лаборатории`);
      if ((await tab.locator("#hub-progress").count()) !== 1) failures.push(`${page}: нет прогресса мини-задач`);
      if (state.modules !== catalog.modules.length)
        failures.push(`${page}: модулей ${state.modules}, ожидалось ${catalog.modules.length}`);
      await tab.click(".filter[data-module='logic']");
      const visible = await tab.evaluate(
        () => Array.from(document.querySelectorAll<HTMLElement>(".lab-card")).filter((card) => !card.hidden).length,
      );
      if (visible !== expectedLogic)
        failures.push(`${page}: фильтр логики показал ${visible} карточек, ожидалось ${expectedLogic}`);
      await tab.locator('.poster-module[href="#module-structures"]').click();
      await tab.waitForTimeout(120);
      const posterVisible = await tab.evaluate(
        () => Array.from(document.querySelectorAll<HTMLElement>(".lab-card")).filter((card) => !card.hidden).length,
      );
      if (posterVisible !== expectedLabs)
        failures.push(`${page}: клик по разделу на постере показал ${posterVisible}, ожидалось ${expectedLabs}`);
      const structuresBlockVisible = await tab
        .locator("#module-structures")
        .evaluate((node) => !node.classList.contains("is-hidden"));
      if (!structuresBlockVisible) failures.push(`${page}: раздел структур скрыт после клика по постеру`);
      await tab.fill("#lab-search", "гильберт");
      await tab.waitForTimeout(60);
      const searchVisible = await tab.evaluate(
        () => Array.from(document.querySelectorAll<HTMLElement>(".lab-card")).filter((card) => !card.hidden).length,
      );
      if (searchVisible !== 1) failures.push(`${page}: поиск «гильберт» показал ${searchVisible}, ожидалось 1`);
      if (await tab.locator("#catalog-empty").isVisible())
        failures.push(`${page}: пустой результат показан при найденной лабе`);
      await tab.fill("#lab-search", "нетакойлабы");
      await tab.waitForTimeout(60);
      if (!(await tab.locator("#catalog-empty").isVisible()))
        failures.push(`${page}: пустой результат поиска не показан`);
      await tab.click("#catalog-reset");
      await tab.waitForTimeout(60);
      const resetVisible = await tab.evaluate(
        () => Array.from(document.querySelectorAll<HTMLElement>(".lab-card")).filter((card) => !card.hidden).length,
      );
      if (resetVisible !== expectedLabs)
        failures.push(`${page}: сброс поиска показал ${resetVisible}, ожидалось ${expectedLabs}`);
      const tagCount = await tab.locator(".lab-card .tag").count();
      if (tagCount !== expectedLabs * 3)
        failures.push(`${page}: бейджей на карточках ${tagCount}, ожидалось ${expectedLabs * 3}`);
      const legendCount = await tab.locator(".tag-legend .tag").count();
      if (legendCount !== 3) failures.push(`${page}: в легенде бейджей ${legendCount}, ожидалось 3`);
    } else {
      const facetCount = await tab
        .locator(".lab-meta .pill.facet-object, .lab-meta .pill.facet-lever, .lab-meta .pill.facet-check")
        .count();
      if (facetCount !== 3) failures.push(`${page}: бейджей-граней ${facetCount}, ожидалось 3`);
      if (state.pager !== 1) failures.push(`${page}: нет навигации по соседним лабораториям`);
    }

    if (page === "sets.html") {
      const status = await tab.locator("#identity-status").textContent();
      if (!status?.includes("Не тождество")) failures.push(`${page}: стартовое ложное тождество не найдено`);
      if ((await tab.locator("#pattern-table tr.is-mismatch").count()) !== 2)
        failures.push(`${page}: ожидалось два различающихся типа элементов`);
      if ((await tab.locator("#cube g[data-pattern]").count()) !== 8)
        failures.push(`${page}: куб не содержит восемь типов элементов`);
      await tab.click('#cube g[data-pattern="001"]');
      const witness = await tab.locator("#witness").textContent();
      if (!witness?.includes("Контрпример") || !witness.includes("001"))
        failures.push(`${page}: выбранный контрпример не показан`);
      if ((await tab.locator(".sets-model").count()) !== 1) failures.push(`${page}: конкретная модель не показана`);
      if ((await tab.locator(".sets-venn-node").count()) !== 8) failures.push(`${page}: диаграмма Венна не построена`);
      await tab.locator(".sets-model-preset").last().click();
      await tab.waitForTimeout(80);
      const modelVerdict = await tab.locator("#model-verdict").textContent();
      if (!modelVerdict?.includes("модели")) failures.push(`${page}: вердикт конкретной модели не обновлён`);
      await tab.click('.sets-case[data-case="distributive"]');
      const trueStatus = await tab.locator("#identity-status").textContent();
      if (!trueStatus?.includes("Тождество: совпало 8 из 8"))
        failures.push(`${page}: истинное тождество не доказано перебором`);
      if ((await tab.locator("#pattern-table tr.is-mismatch").count()) !== 0)
        failures.push(`${page}: у тождества остались различия`);
      await tab.fill("#right-input", "A ∩");
      await tab.waitForTimeout(60);
      const liveError = await tab.locator("#identity-status").textContent();
      if (!liveError?.includes("Ошибка")) failures.push(`${page}: битое выражение не объяснено сразу`);
      await tab.press("#right-input", "Enter");
      const error = await tab.locator("#identity-status").textContent();
      if (!error?.includes("Ошибка")) failures.push(`${page}: битое выражение не объяснено`);

      await tab.locator(".sets-model-preset").first().click();
      await tab.waitForTimeout(80);
      const synced = await tab
        .locator("#model-membership mathwright-formula")
        .evaluate(
          (node) =>
            node.hasAttribute("source-sync") &&
            node.hasAttribute("selectable") &&
            (node as HTMLElement & { getSourceRegions(): unknown[] }).getSourceRegions().length > 0,
        )
        .catch(() => false);
      if (!synced) failures.push(`${page}: формула принадлежности не в режиме source-sync`);
      await tab.evaluate(() =>
        document.querySelector("#model-membership")?.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      await tab.waitForTimeout(80);
      const target = await tab.evaluate(() => {
        const formula = document.querySelector("#model-membership mathwright-formula") as
          | (HTMLElement & {
              getSourceRegions(): Array<{
                span: { start: number; end: number };
                bounds: { left: number; right: number; top: number; bottom: number };
              }>;
            })
          | null;
        if (!formula) return null;
        const source = formula.getAttribute("source") ?? "";
        const regions = formula.getSourceRegions();
        const region = regions.find((item) => source.slice(item.span.start, item.span.end).trim() === "A");
        const svg = formula.shadowRoot?.querySelector("svg");
        const ctm = svg?.getScreenCTM();
        const viewBox = svg?.getAttribute("viewBox")?.split(" ").map(Number) ?? [];
        const maxRight = Math.max(...regions.map((item) => item.bounds.right));
        const pxPerEm = viewBox[2] / maxRight;
        const ascent = Math.max(...regions.map((item) => item.bounds.top));
        if (!region || !svg || !ctm || !Number.isFinite(pxPerEm)) return null;
        const point = svg.createSVGPoint();
        point.x = ((region.bounds.left + region.bounds.right) / 2) * pxPerEm;
        point.y = (ascent - (region.bounds.top + region.bounds.bottom) / 2) * pxPerEm;
        const screen = point.matrixTransform(ctm);
        return { x: screen.x, y: screen.y };
      });
      if (!target) failures.push(`${page}: не найдена область A на формуле принадлежности`);
      else {
        await tab.mouse.click(Math.round(target.x), Math.round(target.y));
        await tab.waitForTimeout(100);
      }
      const inspector = tab.locator(".formula-inspector");
      if ((await inspector.count()) !== 1) failures.push(`${page}: клик по формуле не открыл инспектор`);
      else {
        const fragment = (await inspector.locator(".fi-fragment code").textContent())?.trim();
        if (fragment !== "A") failures.push(`${page}: инспектор показал фрагмент ${fragment}`);
        const explain = (await inspector.locator(".fi-explain").textContent()) ?? "";
        if (!explain.includes("элемент 2") || !explain.includes("множество A"))
          failures.push(`${page}: пояснение фрагмента A не относится к элементу модели`);
        const meta = (await inspector.locator(".fi-meta").textContent()) ?? "";
        if (!meta.includes("атом") || !meta.includes("Глубина"))
          failures.push(`${page}: метаданные роли и глубины не показаны`);
        const highlight = async (): Promise<string> =>
          tab.evaluate(
            () =>
              document
                .querySelector("#model-membership mathwright-formula")
                ?.shadowRoot?.querySelector(".mw-source-highlight")
                ?.getAttribute("d") ?? "",
          );
        if (!(await highlight())) failures.push(`${page}: выбранный фрагмент не подсвечен на формуле`);
        await tab.evaluate(() => {
          const formula = document.querySelector("#model-membership mathwright-formula") as
            | (HTMLElement & { highlightSource(span: null): void })
            | null;
          formula?.highlightSource(null);
        });
        if (await highlight()) failures.push(`${page}: подсветка не снялась перед обратной проверкой`);
        await inspector.locator(".fi-fragment").click();
        await tab.waitForTimeout(60);
        if (!(await highlight())) failures.push(`${page}: кнопка фрагмента не вернула подсветку на формуле`);

        await tab.evaluate(() => {
          const formula = document.querySelector("#model-membership mathwright-formula");
          formula?.shadowRoot?.querySelector("svg")?.focus();
        });
        await tab.keyboard.press("ArrowRight");
        await tab.keyboard.press("Enter");
        await tab.waitForTimeout(80);
        const keyFragment = (await inspector.locator(".fi-fragment code").textContent())?.trim();
        if (keyFragment !== "x") failures.push(`${page}: клавиатурный выбор дал фрагмент ${keyFragment}`);

        await tab.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseUrl });
        await inspector.locator('[data-copy="tex"]').click();
        await tab.waitForTimeout(120);
        const texStatus = await inspector.locator(".fi-status").textContent();
        if (!texStatus?.includes("TeX")) failures.push(`${page}: нет подтверждения копирования TeX`);
        const clipTex = await tab.evaluate(() => navigator.clipboard.readText());
        if (!clipTex.includes("\\notin")) failures.push(`${page}: буфер обмена не получил TeX: ${clipTex}`);
        await inspector.locator('[data-copy="unicodemath"]').click();
        await tab.waitForTimeout(250);
        const clipUni = await tab.evaluate(() => navigator.clipboard.readText());
        if (!clipUni.includes("∉")) failures.push(`${page}: буфер обмена не получил UnicodeMath: ${clipUni}`);
        await inspector.locator('[data-copy="mathml"]').click();
        await tab.waitForTimeout(120);
        const clipMathml = await tab.evaluate(() => navigator.clipboard.readText());
        if (!clipMathml.includes("<math")) failures.push(`${page}: буфер обмена не получил MathML`);

        await tab.keyboard.press("Escape");
        await tab.waitForTimeout(80);
        if ((await inspector.count()) !== 0) failures.push(`${page}: Escape не снял выбор фрагмента`);
        if (await highlight()) failures.push(`${page}: Escape оставил подсветку на формуле`);

        await tab.evaluate(() => {
          const formula = document.querySelector("#model-membership mathwright-formula");
          formula?.shadowRoot?.querySelector("svg")?.focus();
        });
        await tab.keyboard.press("ArrowRight");
        await tab.keyboard.press("Enter");
        await tab.waitForSelector(".formula-inspector");
        await tab.locator('.sets-chip[data-element="3"]').click();
        await tab.waitForTimeout(80);
        if ((await inspector.count()) !== 0) failures.push(`${page}: смена элемента не сбросила инспектор`);
      }
    }

    if (page === "functions.html") {
      if ((await tab.locator(".fun-subtabs [role='tab']").count()) !== 4)
        failures.push(`${page}: нет четырёх суб-табов отображения`);
      if ((await tab.locator("#image-preimage").count()) !== 1)
        failures.push(`${page}: стартовый суб-таб образа и прообраза не показан`);
      if ((await tab.locator("#image-preimage .ip-set-expr mathwright-formula").count()) !== 6)
        failures.push(`${page}: подписи образов и прообразов не отрендерены как формулы`);
      if ((await tab.locator("#image-preimage .ip-set-value mathwright-formula").count()) !== 6)
        failures.push(`${page}: значения образов и прообразов не отрендерены как формулы`);
      if ((await tab.locator("#inverse-compose").count()) !== 0)
        failures.push(`${page}: композиция видна вне своего суб-таба`);
      await tab.getByRole("tab", { name: "Обратная и композиция", exact: true }).click();
      await tab.waitForTimeout(60);
      if ((await tab.locator("#inverse-compose").count()) !== 1)
        failures.push(`${page}: блок обратной функции и композиции не показан`);
      if ((await tab.locator("#inverse-status").count()) !== 1) failures.push(`${page}: статус обратимости не показан`);
      await tab.locator("#compose-map button").nth(1).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator("#composition-table tbody tr").count()) < 1)
        failures.push(`${page}: таблица композиции не построена`);
      if ((await tab.locator("#composition-verdict").count()) !== 1)
        failures.push(`${page}: вердикт композиции не показан`);
      await tab.evaluate(() => window.scrollTo(0, 700));
      await tab.waitForFunction(() => document.querySelector(".fun-subtabs .tabs-nav")?.classList.contains("is-stuck"));
      const stickyWrapTop = await tab
        .locator(".fun-subtabs")
        .evaluate((node) => Math.round(node.getBoundingClientRect().top));
      if (stickyWrapTop !== 55) failures.push(`${page}: обёртка суб-табов не липнет к панели (${stickyWrapTop})`);
      await tab.evaluate(() => window.scrollTo(0, 0));
    }

    if (page === "boolean-functions.html") {
      if ((await tab.locator(".bools-subtabs [role='tab']").count()) !== 3)
        failures.push(`${page}: нет трёх суб-табов представлений функции`);
      if ((await tab.locator("#canonical").count()) !== 0)
        failures.push(`${page}: канонические формы видны вне своего суб-таба`);
      await tab.getByRole("tab", { name: "Канонические формы", exact: true }).click();
      await tab.waitForTimeout(60);
      if ((await tab.locator("#canonical").count()) !== 1) failures.push(`${page}: блок канонических форм не показан`);
      if ((await tab.locator(".canon-term").count()) < 1) failures.push(`${page}: нет термов канонических форм`);
      await tab.locator(".canon-term").first().click();
      await tab.waitForTimeout(60);
      const witness = await tab.locator("#canon-witness").textContent();
      if (!witness?.includes("набор") || !witness.includes("строка"))
        failures.push(`${page}: свидетель канонического терма не показан`);
      if ((await tab.locator("#canon-metrics .metric").count()) !== 4)
        failures.push(`${page}: метрики канонических форм неполны`);
      await tab.locator('#arity button[data-value="4"]').click();
      await tab.getByRole("tab", { name: "Куб и карта", exact: true }).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".hc4-node").count()) !== 16)
        failures.push(`${page}: четырёхмерный гиперкуб не построен из 16 вершин`);
      if ((await tab.locator(".hc4-edge").count()) !== 32)
        failures.push(`${page}: четырёхмерный гиперкуб не построен из 32 рёбер`);
      const vertex = tab.locator(".hc4-node").first();
      const before = await vertex.getAttribute("aria-label");
      await vertex.click();
      await tab.waitForTimeout(60);
      const after = await vertex.getAttribute("aria-label");
      if (before === after) failures.push(`${page}: клик по вершине гиперкуба не переключил значение`);
      if ((await tab.locator(".hc4-twist input").count()) !== 1)
        failures.push(`${page}: нет управления 4D-поворотом гиперкуба`);
    }

    if (page === "reed-solomon.html") {
      if ((await tab.locator(".rs-slot").count()) !== 7) failures.push(`${page}: слово RS(7,k) не построено`);
      if ((await tab.locator(".rs-slot.is-error").count()) !== 2)
        failures.push(`${page}: две стартовые ошибки не отмечены`);
      const initial = await tab.locator(".rs-verdict").textContent();
      if (!initial?.includes("Ошибки 2")) failures.push(`${page}: стартовый пример не декодирован`);
      await tab.locator(".rs-preset-control select").selectOption("clean");
      await tab.waitForTimeout(80);
      await tab.locator(".rs-received select").first().selectOption("0");
      await tab.waitForTimeout(80);
      if ((await tab.locator(".rs-slot.is-error").count()) !== 1) failures.push(`${page}: ручная ошибка не отмечена`);
      await tab.getByRole("button", { name: "Перебор k точек", exact: true }).click();
      await tab.waitForTimeout(80);
      const brute = await tab.locator(".rs-verdict").textContent();
      if (!brute?.includes("Ошибки 1")) failures.push(`${page}: перебор не исправил ошибку`);
      await tab.getByRole("button", { name: "Берлекамп — Уэлч", exact: true }).click();
      await tab.getByRole("button", { name: "GF(16)", exact: true }).click();
      await tab.waitForTimeout(150);
      if ((await tab.locator(".rs-slot").count()) !== 15) failures.push(`${page}: GF(16) не построил слово длины 15`);
      if ((await tab.locator(".rs-field-table tbody tr").count()) !== 16)
        failures.push(`${page}: таблица GF(16) не из 16 элементов`);
      if ((await tab.getByRole("button", { name: "Перебор k точек", exact: true }).count()) !== 0)
        failures.push(`${page}: перебор k точек остался доступен для GF(16)`);
      if ((await tab.locator(".rs-brute-note").count()) !== 1)
        failures.push(`${page}: не объяснено отключение перебора для GF(16)`);
      await tab.getByRole("button", { name: "GF(8)", exact: true }).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".rs-slot").count()) !== 7)
        failures.push(`${page}: возврат к GF(8) не восстановил RS(7,k)`);
      const rsChallenge = tab.locator(".lab-challenge");
      if ((await rsChallenge.count()) !== 1) failures.push(`${page}: мини-вызов RS не показан`);
      await rsChallenge.locator("input").fill("0");
      await rsChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await rsChallenge.locator(".lab-challenge-feedback.is-bad").count()) !== 1)
        failures.push(`${page}: неверный ответ RS-вызова не отмечен`);
      if ((await rsChallenge.locator(".lab-challenge-feedback mathwright-formula").count()) < 1)
        failures.push(`${page}: подсказка RS-вызова не отрендерила математику`);
      await rsChallenge.locator("input").fill("7");
      await rsChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await rsChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1)
        failures.push(`${page}: верный ответ RS-вызова не принят`);
      await rsChallenge.getByRole("button", { name: "Показать ошибку на стенде", exact: true }).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".rs-slot.is-error").count()) !== 1)
        failures.push(`${page}: мини-вызов RS не выставил одну ошибку на стенде`);
      const rsVerdict = (await tab.locator(".rs-verdict").textContent()) ?? "";
      if (!rsVerdict.includes("Ошибки 1")) failures.push(`${page}: стенд RS не декодировал сценарий мини-вызова`);
    }

    if (page === "reed-muller.html") {
      if ((await tab.locator(".rm-received").count()) !== 8) failures.push(`${page}: стартовое слово m=3 не построено`);
      if ((await tab.locator(".rm-received.is-error").count()) !== 1)
        failures.push(`${page}: стартовая ошибка не отмечена`);
      const initial = await tab.locator(".rm-verdict").textContent();
      if (!initial?.includes("Ошибок 1")) failures.push(`${page}: стартовый вердикт неверен`);
      if ((await tab.locator(".rm-hamming-details").count()) !== 1)
        failures.push(`${page}: связь с Хэммингом не свёрнута в details`);
      await tab.locator(".rm-received").first().click();
      await tab.waitForTimeout(80);
      const worse = await tab.locator(".rm-verdict").textContent();
      if (!worse?.includes("Ничья") && !worse?.includes("гарантии нет"))
        failures.push(`${page}: вторая ошибка не вывела за t`);
      await tab.locator(".rm-preset-control .preset-picker-button").click();
      await tab.waitForSelector(".preset-picker-card");
      await tab.locator('.preset-picker-card[data-preset-id="mariner"]').click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".rm-received").count()) !== 32) failures.push(`${page}: Mariner RM(1,5) не построен`);
      const mariner = await tab.locator(".rm-verdict").textContent();
      if (!mariner?.includes("Ошибок 3")) failures.push(`${page}: Mariner не восстановил слово`);
      await tab.getByRole("button", { name: "Случайная функция" }).click();
      await tab.waitForTimeout(80);
      const customRmText = (await tab.locator(".rm-preset-control .preset-picker-button").textContent()) ?? "";
      if (
        !customRmText.includes("Своя функция") ||
        (await tab.locator(".rm-preset-control .preset-picker-button.is-custom").count()) !== 1
      ) {
        failures.push(`${page}: случайная функция не перевела пример в состояние «своя»`);
      }
      await tab.locator(".rm-preset-control .preset-picker-reset").click();
      await tab.waitForTimeout(100);
      const resetRmText = (await tab.locator(".rm-preset-control .preset-picker-button").textContent()) ?? "";
      const resetRmVerdict = (await tab.locator(".rm-verdict").textContent()) ?? "";
      if (
        !resetRmText.includes("Mariner 9: RM(1,5)") ||
        (await tab.locator(".rm-preset-control .preset-picker-button.is-custom").count()) !== 0 ||
        (await tab.locator(".rm-received").count()) !== 32 ||
        !resetRmVerdict.includes("Ошибок 3")
      ) {
        failures.push(`${page}: сброс примера не вернул Mariner с тремя ошибками`);
      }
      await tab.getByRole("tab", { name: "Семейство RM(r,m)" }).click();
      await tab.waitForTimeout(100);
      if ((await tab.evaluate(() => location.hash)) !== "#family")
        failures.push(`${page}: вкладка семейства не записалась в hash`);
      if ((await tab.locator(".rm-monomial").count()) !== 7) failures.push(`${page}: базис RM(3,2) неверен`);
      if ((await tab.locator(".rm-gen-cells .rm-cell").count()) !== 8)
        failures.push(`${page}: общий кодер RM не построил слово длины 8`);
      const genText = await tab.locator(".rm-gen-meta").textContent();
      if (!genText?.includes("Вес слова")) failures.push(`${page}: вес слова общего RM не показан`);
      const rmChallenge = tab.locator(".lab-challenge");
      if ((await rmChallenge.count()) !== 1) failures.push(`${page}: мини-вызов RM не показан`);
      await rmChallenge.locator("input").fill("10");
      await rmChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await rmChallenge.locator(".lab-challenge-feedback.is-bad").count()) !== 1)
        failures.push(`${page}: неверный ответ RM-вызова не отмечен`);
      if ((await rmChallenge.locator(".lab-challenge-feedback mathwright-formula").count()) < 1)
        failures.push(`${page}: подсказка RM-вызова не отрендерила математику`);
      await rmChallenge.locator("input").fill("11");
      await rmChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await rmChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1)
        failures.push(`${page}: верный ответ RM-вызова не принят`);
      await rmChallenge.getByRole("button", { name: "Показать RM(2,4) на стенде", exact: true }).click();
      await tab.waitForTimeout(80);
      const rmMetrics = await tab.locator("#panel-rm-family .rm-metric b").allTextContents();
      if (!rmMetrics.includes("16") || !rmMetrics.includes("11") || !rmMetrics.includes("4"))
        failures.push(`${page}: мини-вызов не выставил RM(2,4)`);
      const rmWeight = (await tab.locator(".rm-gen-meta").textContent()) ?? "";
      if (!rmWeight.includes("Вес слова 0")) failures.push(`${page}: мини-вызов RM оставил старые коэффициенты`);
    }

    if (page === "hamming.html") {
      if ((await tab.locator(".pos").count()) !== 28) failures.push(`${page}: кодовые слова не построены`);
      if ((await tab.locator(".hamming-app .tabs-nav [role='tab']").count()) !== 4)
        failures.push(`${page}: не четыре раздела лаборатории`);
      if ((await tab.locator(".hamming-app .help-trigger").count()) < 2)
        failures.push(`${page}: нет справки у разделов`);
      const initial = await tab.locator(".status").textContent();
      if (!initial?.includes("Ошибки нет")) failures.push(`${page}: начальный синдром не нулевой`);
      await tab.locator(".word-row.received .pos").first().click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".pos.error").count()) !== 1) failures.push(`${page}: ошибка не отмечена`);
      if ((await tab.locator(".pos.corrected").count()) !== 1) failures.push(`${page}: бит не исправлен`);
      const fixed = await tab.locator(".status").textContent();
      if (!fixed?.includes("Одна ошибка")) failures.push(`${page}: синдром не опознал одну ошибку`);

      if ((await tab.locator(".lab-challenge").count()) !== 1) failures.push(`${page}: мини-вызов не показан`);
      const hammingChallenge = tab.locator(".lab-challenge");
      await hammingChallenge.locator("input").fill("5");
      await hammingChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      await tab.waitForTimeout(60);
      if ((await hammingChallenge.locator(".lab-challenge-feedback.is-bad").count()) !== 1)
        failures.push(`${page}: неверный ответ мини-вызова не отмечен`);
      const badHint = (await hammingChallenge.locator(".lab-challenge-feedback").textContent()) ?? "";
      if (!badHint.includes("решение. Соберите"))
        failures.push(`${page}: в подсказке мини-вызова пропал пробел после точки`);
      if ((await hammingChallenge.locator(".lab-challenge-feedback mathwright-formula").count()) < 2)
        failures.push(`${page}: формулы подсказки мини-вызова не отрендерены`);
      await hammingChallenge.locator("input").fill("6");
      await hammingChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      await tab.waitForTimeout(60);
      if ((await hammingChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1)
        failures.push(`${page}: верный ответ мини-вызова не принят`);
      if ((await hammingChallenge.locator(".lab-challenge-solution").count()) !== 1)
        failures.push(`${page}: решение мини-вызова не раскрыто`);
      if ((await hammingChallenge.locator(".lab-challenge-solution mathwright-formula").count()) < 1)
        failures.push(`${page}: математика решения мини-вызова не отрендерена`);
      await hammingChallenge.getByRole("button", { name: "Показать этот случай на стенде", exact: true }).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".pos.error").count()) !== 1)
        failures.push(`${page}: стенд не получил ошибку из мини-вызова`);
      const challengeStatus = (await tab.locator(".status").textContent()) ?? "";
      if (!challengeStatus.includes("позицию 6")) failures.push(`${page}: стенд не показал позицию из мини-вызова`);
    }

    if (page === "groups.html") {
      if ((await tab.locator(".grp-app .tabs-nav [role='tab']").count()) !== 2)
        failures.push(`${page}: не два раздела лаборатории групп`);
      if ((await tab.locator(".grp-table .grp-cell").count()) !== 36)
        failures.push(`${page}: таблица Кэли S3 должна содержать 36 клеток`);
      if ((await tab.locator(".grp-axioms .grp-axiom.is-ok").count()) !== 4)
        failures.push(`${page}: у S3 должны быть отмечены четыре аксиомы`);
      await tab.getByRole("tab", { name: "Подгруппы и Лагранж", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".grp-coset").count()) !== 2)
        failures.push(`${page}: A3 должна давать два смежных класса в S3`);
      const lagrangeSources = await tab
        .locator(".grp-lagrange-box mathwright-formula")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("source") ?? ""));
      if (!lagrangeSources.some((source) => /6\s*=\s*2\s*\\cdot\s*3/.test(source)))
        failures.push(`${page}: равенство Лагранжа не показано`);
      if ((await tab.locator(".grp-lattice-node").count()) !== 6) failures.push(`${page}: решётка S3 не из 6 подгрупп`);
      if ((await tab.locator(".grp-lattice-edge").count()) !== 8)
        failures.push(`${page}: в решётке S3 не 8 рёбер покрытия`);
      await tab.locator('.grp-lattice-node[data-subgroup-key="0,1"]').click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".grp-coset").count()) !== 3)
        failures.push(`${page}: клик по вершине решётки не выбрал подгруппу размера 2`);
      if ((await tab.locator(".grp-lattice-node.is-active").count()) !== 1)
        failures.push(`${page}: активная подгруппа не подсвечена в решётке`);
      await tab.locator(".grp-subgroup-card").first().click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".grp-coset").count()) !== 6)
        failures.push(`${page}: тривиальная подгруппа должна давать шесть классов`);
      const groupsChallenge = tab.locator(".lab-challenge");
      if ((await groupsChallenge.count()) !== 1) failures.push(`${page}: мини-вызов групп не показан`);
      await groupsChallenge.locator("input").fill("3");
      await groupsChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await groupsChallenge.locator(".lab-challenge-feedback.is-bad").count()) !== 1)
        failures.push(`${page}: неверный ответ групп не отмечен`);
      if ((await groupsChallenge.locator(".lab-challenge-feedback mathwright-formula").count()) < 1)
        failures.push(`${page}: подсказка групп не отрендерила математику`);
      await groupsChallenge.locator("input").fill("4");
      await groupsChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await groupsChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1)
        failures.push(`${page}: верный ответ групп не принят`);
      await groupsChallenge.getByRole("button", { name: "Показать подгруппу на стенде", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".grp-coset").count()) !== 4) failures.push(`${page}: мини-вызов не выставил Z12 с H=⟨4⟩`);
      if ((await tab.locator(".grp-lattice-edge").count()) !== 7)
        failures.push(`${page}: решётка Z12 не пересчиталась на 7 рёбер`);
      if (
        (await tab.getByRole("tab", { name: "Подгруппы и Лагранж", exact: true }).getAttribute("aria-selected")) !==
        "true"
      )
        failures.push(`${page}: мини-вызов не открыл вкладку подгрупп`);
    }

    if (page === "cyclic-codes.html") {
      if ((await tab.locator(".cyc-app .tabs-nav [role='tab']").count()) !== 3)
        failures.push(`${page}: не три раздела лаборатории циклических кодов`);
      if ((await tab.locator(".cyc-metric").count()) !== 5) failures.push(`${page}: не пять параметров кода`);
      if ((await tab.locator(".cyc-word-item").count()) !== 16)
        failures.push(`${page}: код Хэмминга (7,4) должен показывать 16 слов`);
      if ((await tab.locator(".cyc-factor-chip").count()) !== 3)
        failures.push(`${page}: у x^7 + 1 должно быть три множителя`);
      await tab.locator(".cyc-preset-control .preset-picker-button").click();
      await tab.waitForSelector(".preset-picker-card");
      if ((await tab.locator(".preset-picker-card").count()) < 6)
        failures.push(`${page}: пресетов циклических кодов слишком мало`);
      await tab.locator('.preset-picker-card[data-preset-id="bch15"]').click();
      await tab.waitForTimeout(120);
      const badge = (await tab.locator(".cyc-badge").textContent()) ?? "";
      if (!badge.includes("n = 15") || !badge.includes("k = 7") || !badge.includes("d = 5"))
        failures.push(`${page}: БЧХ (15,7,5) не выбран пресетом`);
      await tab.getByRole("tab", { name: "Кодер и синдром", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".cyc-received-bit").count()) !== 15)
        failures.push(`${page}: принятое слово БЧХ должно иметь длину 15`);
      await tab.getByRole("button", { name: "Одна ошибка", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".cyc-received-bit.is-error").count()) !== 1)
        failures.push(`${page}: одиночная ошибка не отмечена в канале`);
      const status = (await tab.locator(".cyc-status-line").textContent()) ?? "";
      if (!status.includes("исправлена")) failures.push(`${page}: синдром не исправил одиночную ошибку`);
      await tab.getByRole("tab", { name: "Многочлены", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".cyc-division-steps li").count()) !== 1)
        failures.push(`${page}: пример деления x^5+x^3+1 на x^3+x+1 не показан`);
      const cycChallenge = tab.locator(".lab-challenge");
      if ((await cycChallenge.count()) !== 1) failures.push(`${page}: мини-вызов циклического кода не показан`);
      await cycChallenge.locator("input").fill("1101000");
      await cycChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await cycChallenge.locator(".lab-challenge-feedback.is-bad").count()) !== 1)
        failures.push(`${page}: неверное слово циклического вызова не отмечено`);
      if ((await cycChallenge.locator(".lab-challenge-feedback mathwright-formula").count()) < 1)
        failures.push(`${page}: подсказка циклического вызова не отрендерила математику`);
      await cycChallenge.locator("input").fill("1101001");
      await cycChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await cycChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1)
        failures.push(`${page}: верное слово циклического вызова не принято`);
      await cycChallenge.getByRole("button", { name: "Показать кодирование на стенде", exact: true }).click();
      await tab.waitForTimeout(80);
      const cycWord = await tab.locator(".cyc-word-display .lab-bit-cell").allTextContents();
      if (cycWord.join("") !== "1101001")
        failures.push(`${page}: мини-вызов не выставил систематическое слово 1101001`);
      if (!(await tab.locator("#panel-cyclic-coder").isVisible()))
        failures.push(`${page}: мини-вызов не открыл вкладку кодера`);
    }

    if (page === "combinatorics.html") {
      if ((await tab.locator(".tw-cell").count()) !== 12) failures.push(`${page}: клеток таблицы не 12`);
      const selected = (await tab.locator(".tw-selected-count").textContent()) ?? "";
      if (!selected.includes("36")) failures.push(`${page}: стартовый счёт не 36`);
      if ((await tab.locator(".tw-config").count()) !== 12) failures.push(`${page}: стартовых конфигураций не 12`);
      await tab.locator(".tw-cell").first().click();
      await tab.waitForTimeout(100);
      const anyCount = (await tab.locator(".tw-selected-count").textContent()) ?? "";
      if (!anyCount.includes("81")) failures.push(`${page}: после выбора any счёт не 81`);
      await tab.locator(".tw-cell").nth(3).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".tw-orbit-chip").count()) === 0)
        failures.push(`${page}: для неразличимых шаров не показаны размеры орбит`);
      await tab.locator(".tw-controls .seg").nth(0).locator("button").last().click();
      await tab.locator(".tw-controls .seg").nth(1).locator("button").last().click();
      await tab.waitForTimeout(180);
      const bigCount = await tab.locator(".tw-selected-count").textContent();
      if (!bigCount || bigCount.includes("∞") || bigCount.includes("Infinity"))
        failures.push(`${page}: крупный счёт не посчитан точно`);
      if ((await tab.locator(".tw-table .tw-cell").count()) !== 12)
        failures.push(`${page}: таблица 12 клеток сломалась на n=9, k=7`);
    }

    if (page === "inclusion-exclusion.html") {
      if ((await tab.locator(".ie-metric").count()) !== 4) failures.push(`${page}: метрик не 4`);
      if ((await tab.locator(".ie-balance-bar > span").count()) !== 2)
        failures.push(`${page}: полоса хороших и плохих объектов не построена`);
      if (!(await tab.locator(".ie-balance").getAttribute("aria-label"))?.includes("хороших"))
        failures.push(`${page}: у полосы хороших и плохих объектов нет подписи`);
      const hero = (await tab.locator(".ie-hero-count").textContent()) ?? "";
      if (!hero.includes("9")) failures.push(`${page}: стартовое число беспорядков не 9`);
      if ((await tab.locator(".ie-terms-table tbody tr").count()) === 0)
        failures.push(`${page}: таблица слагаемых пуста`);
      await tab.locator(".ie-preset-control select").selectOption("surjections");
      await tab.waitForTimeout(80);
      if (!(await tab.locator(".ie-controls").textContent())?.includes("Ящиков"))
        failures.push(`${page}: выбор семейства сюръекций не показал параметр k`);
      const ontoHero = (await tab.locator(".ie-hero-count").textContent()) ?? "";
      if (!ontoHero.includes("36")) failures.push(`${page}: стартовое число сюръекций не 36`);
      if (!(await tab.locator(".ie-verdict").textContent())?.includes("Совпало"))
        failures.push(`${page}: прямой перебор не совпал с формулой`);
      await tab.locator(".ie-preset-control select").selectOption("derangements");
      await tab.waitForTimeout(80);
    }

    if (page === "generating-functions.html") {
      const status = (await tab.locator("#gf-status").textContent()) ?? "";
      if (!status.includes("совпали") || !status.includes("16"))
        failures.push(`${page}: стартовая проверка P/Q не прошла`);
      if ((await tab.locator("#gf-sequence-table tbody tr").count()) !== 16)
        failures.push(`${page}: таблица последовательности не из 16 членов`);
      const fibRow = await tab.locator("#gf-sequence-table tbody tr").nth(4).locator("td").allTextContents();
      if (fibRow.join("|") !== "3|7") failures.push(`${page}: Fibonacci a_4/S_4 неверны: ${fibRow.join("|")}`);
      await tab.locator("#gf-preset").selectOption("geometric");
      await tab.waitForTimeout(100);
      const geoRow = await tab.locator("#gf-sequence-table tbody tr").nth(4).locator("td").allTextContents();
      if (geoRow.join("|") !== "16|31") failures.push(`${page}: геометрическая a_4/S_4 неверны: ${geoRow.join("|")}`);
      await tab.fill("#gf-coeff-0", "x");
      await tab.waitForTimeout(100);
      if (!((await tab.locator("#gf-status").textContent()) ?? "").includes("Ошибка"))
        failures.push(`${page}: неверный коэффициент не объяснён`);
      if ((await tab.locator("#gf-coeff-0").getAttribute("aria-invalid")) !== "true")
        failures.push(`${page}: неверный коэффициент не помечен aria-invalid`);
      await tab.fill("#gf-coeff-0", "3");
      await tab.waitForTimeout(100);
      if (!((await tab.locator("#gf-status").textContent()) ?? "").includes("совпали"))
        failures.push(`${page}: проверка P/Q не восстановилась после исправления`);
      await tab.getByRole("tab", { name: "Комбинаторные семейства", exact: true }).click();
      await tab.waitForTimeout(100);
      if (!((await tab.locator("#gf-central-status").textContent()) ?? "").includes("одинаковые"))
        failures.push(`${page}: центральные биномиальные коэффициенты не сошлись`);
      if ((await tab.locator("#gf-central-table tbody tr").count()) !== 12)
        failures.push(`${page}: таблица центральных биномиальных коэффициентов не из 12 строк`);
      if ((await tab.locator("#gf-coins-table tbody tr").count()) !== 14)
        failures.push(`${page}: таблица разбиений монетами не из 14 строк`);
      const beforeCoin = await tab.locator("#gf-coins-table tbody tr").nth(5).locator("td").first().textContent();
      if (beforeCoin !== "4") failures.push(`${page}: для монет 1,2,5 число разбиений 5 не 4`);
      await tab.getByRole("button", { name: "Монета 2", exact: true }).click();
      await tab.waitForTimeout(100);
      if (!((await tab.locator("#gf-coins-status").textContent()) ?? "").includes("совпала"))
        failures.push(`${page}: проверка разбиений монетами не прошла`);
      const afterCoin = await tab.locator("#gf-coins-table tbody tr").nth(5).locator("td").first().textContent();
      if (afterCoin !== "2") failures.push(`${page}: после снятия монеты 2 разбиений 5 не 2`);
    }

    if (page === "graph-traversal.html") {
      if ((await tab.locator(".graph-node").count()) !== 6) failures.push(`${page}: стартовый граф не из 6 вершин`);
      if ((await tab.locator(".gt-edge").count()) !== 7) failures.push(`${page}: стартовый граф не из 7 рёбер`);
      const bfsImmediate = (await tab.locator(".gt-verdict").textContent()) ?? "";
      if (!bfsImmediate.includes("открыто 6 из 6")) failures.push(`${page}: итог BFS не показан сразу`);
      if ((await tab.locator(".gt-step-buttons").count()) !== 0)
        failures.push(`${page}: шаговые кнопки видны в режиме результата обхода`);
      await tab.getByRole("button", { name: "По шагам", exact: true }).click();
      await tab.waitForTimeout(60);
      await tab.getByRole("button", { name: "Следующий шаг", exact: true }).click();
      await tab.getByRole("button", { name: "Следующий шаг", exact: true }).click();
      await tab.waitForTimeout(60);
      const bfsMid = (await tab.locator(".gt-message").textContent()) ?? "";
      if (!bfsMid.includes("дерево BFS")) failures.push(`${page}: шаг BFS не открыл вершину`);
      if ((await tab.locator(".gt-edge.is-tree").count()) === 0) failures.push(`${page}: дерево BFS не подсвечено`);
      await tab.getByRole("button", { name: "В конец", exact: true }).click();
      await tab.waitForTimeout(60);
      const bfsVerdict = (await tab.locator(".gt-verdict").textContent()) ?? "";
      if (!bfsVerdict.includes("открыто 6 из 6")) failures.push(`${page}: итог BFS не совпал`);
      await tab.getByRole("button", { name: "Результат", exact: true }).click();
      await tab.getByRole("button", { name: "DFS · рекурсия", exact: true }).click();
      await tab.waitForTimeout(60);
      const dfsVerdict = (await tab.locator(".gt-verdict").textContent()) ?? "";
      if (!dfsVerdict.includes("цикл")) failures.push(`${page}: DFS не нашёл цикл`);
      if ((await tab.locator(".gt-edge.is-back").count()) !== 2)
        failures.push(`${page}: обратные рёбра DFS не подсвечены`);
      await tab.locator(".gt-preset-control .preset-picker-button").click();
      await tab.locator('[data-preset-id="dag"]').click();
      await tab.waitForTimeout(80);
      const dagVerdict = (await tab.locator(".gt-verdict").textContent()) ?? "";
      if (!dagVerdict.includes("Топологический порядок"))
        failures.push(`${page}: DFS не выдал топологический порядок для DAG`);
      await tab.getByRole("button", { name: "без стрелок", exact: true }).click();
      await tab.waitForTimeout(60);
      if ((await tab.locator(".gt-step-buttons").count()) !== 0)
        failures.push(`${page}: смена ориентации включила пошаговый режим`);
      const gtBeforeDelete = await tab.locator(".graph-node").count();
      const gtEdgesBeforeDelete = await tab.locator(".gt-edge").count();
      await tab.locator(".graph-node").last().focus();
      await tab.keyboard.press("Delete");
      await tab.waitForTimeout(120);
      if ((await tab.locator(".graph-node").count()) !== gtBeforeDelete - 1)
        failures.push(`${page}: Delete не удалил вершину графа`);
      if ((await tab.locator(".gt-edge").count()) >= gtEdgesBeforeDelete)
        failures.push(`${page}: удаление вершины не убрало её рёбра`);
    }

    if (page === "bridges.html") {
      if ((await tab.locator(".graph-node").count()) !== 7) failures.push(`${page}: стартовый граф не из 7 вершин`);
      if ((await tab.locator(".br-edge").count()) !== 8) failures.push(`${page}: стартовый граф не из 8 рёбер`);
      if ((await tab.locator(".br-step-buttons").count()) !== 0)
        failures.push(`${page}: шаговые кнопки видны в режиме результата мостов`);
      const bridges = (await tab.locator(".br-count-card.is-bridge b").textContent()) ?? "";
      const articulations = (await tab.locator(".br-count-card.is-articulation b").textContent()) ?? "";
      if (!bridges.includes("2")) failures.push(`${page}: мостов не 2 сразу`);
      if (!articulations.includes("3")) failures.push(`${page}: точек сочленения не 3 сразу`);
      const verdict = (await tab.locator(".br-verdict").textContent()) ?? "";
      if (!verdict.includes("мосты")) failures.push(`${page}: итоговый вердикт не перечисляет мосты`);
      const chip = tab.locator(".br-removal-chip").first();
      if ((await chip.count()) === 0) {
        failures.push(`${page}: нет кандидатов на выемку`);
      } else {
        await chip.click();
        await tab.waitForTimeout(60);
        const impact = (await tab.locator(".br-impact").textContent()) ?? "";
        if (!impact.includes("компонент стало 2")) failures.push(`${page}: выемка моста не дала 2 компоненты`);
        if ((await tab.locator(".br-edge.is-removed").count()) !== 1)
          failures.push(`${page}: выемка моста не подсвечена на графе`);
        await tab.getByRole("button", { name: "Снять выемку", exact: true }).click();
      }
      await tab.locator(".br-preset-control .preset-picker-button").click();
      await tab.locator('[data-preset-id="wheel"]').click();
      await tab.waitForTimeout(80);
      const wheelBridges = (await tab.locator(".br-count-card.is-bridge b").textContent()) ?? "";
      const wheelVerdict = (await tab.locator(".br-verdict").textContent()) ?? "";
      if (!wheelBridges.includes("0")) failures.push(`${page}: у колеса нашёлся мост`);
      if (!wheelVerdict.includes("Мостов и точек сочленения нет"))
        failures.push(`${page}: вердикт колеса не сообщает об отсутствии разрезов`);
      const brBeforeDelete = await tab.locator(".graph-node").count();
      const brEdgesBeforeDelete = await tab.locator(".br-edge").count();
      await tab.locator(".graph-node").last().focus();
      await tab.keyboard.press("Delete");
      await tab.waitForTimeout(120);
      if ((await tab.locator(".graph-node").count()) !== brBeforeDelete - 1)
        failures.push(`${page}: Delete не удалил вершину графа мостов`);
      if ((await tab.locator(".br-edge").count()) >= brEdgesBeforeDelete)
        failures.push(`${page}: удаление вершины не убрало её рёбра в мостах`);
    }

    if (page === "latches.html") {
      const qValue = async () => (await tab.locator(".seq-q-value").textContent())?.trim();
      if ((await tab.locator(".timing-canvas").count()) !== 1)
        failures.push(`${page}: временная диаграмма не показана сразу`);
      const transientButton = tab.getByRole("button", { name: "Переходный процесс", exact: true });
      if ((await transientButton.count()) !== 1) failures.push(`${page}: нет переключателя переходного процесса`);
      const waveLabelIdeal = await tab.locator(".timing-canvas").getAttribute("aria-label");
      await transientButton.click();
      await tab.waitForTimeout(60);
      if ((await transientButton.getAttribute("aria-pressed")) !== "true")
        failures.push(`${page}: переключатель переходного процесса не включился`);
      const waveLabelTransient = await tab.locator(".timing-canvas").getAttribute("aria-label");
      if (!waveLabelTransient?.includes("Переходный процесс") || waveLabelTransient === waveLabelIdeal)
        failures.push(`${page}: переходный процесс не отразился на диаграмме`);
      await transientButton.click();
      await tab.waitForTimeout(40);
      if ((await transientButton.getAttribute("aria-pressed")) !== "false")
        failures.push(`${page}: переключатель переходного процесса не выключился`);
      if ((await tab.locator(".seq-step-btn").count()) !== 8)
        failures.push(`${page}: стартовый пример SR не из 8 шагов`);
      if ((await tab.locator(".seq-bit").count()) !== 16) failures.push(`${page}: таблица входов SR не из 2×8 клеток`);
      if ((await tab.locator(".seq-add-col").count()) !== 1)
        failures.push(`${page}: в таблице последовательностей нет плюса добавления шага`);
      const helpTrigger = tab.locator(".seq-sequence-panel .help-trigger");
      await helpTrigger.hover();
      await tab.waitForTimeout(60);
      if ((await tab.locator(".help-tip").count()) !== 1)
        failures.push(`${page}: при наведении на знак вопроса не появилась подсказка`);
      await helpTrigger.click();
      await tab.waitForSelector(".modal-panel");
      const helpTitle = (await tab.locator(".modal-panel h2").textContent()) ?? "";
      if (!helpTitle.includes("Последовательность входов"))
        failures.push(`${page}: модалка справки открылась не для того блока`);
      await tab.keyboard.press("Escape");
      await tab.waitForTimeout(60);
      if ((await tab.locator(".modal-panel").count()) !== 0)
        failures.push(`${page}: модалка справки не закрывается по Escape`);
      await tab.getByRole("button", { name: "Показать состояние на шаге 2" }).click();
      await tab.waitForTimeout(60);
      if ((await qValue()) !== "1") failures.push(`${page}: на шаге 2 SR не установил Q=1`);
      await tab.locator('.seq-bit[aria-label^="Шаг 1, S: 0"]').click();
      await tab.waitForTimeout(80);
      if ((await tab.locator('.seq-bit[aria-label^="Шаг 1, S: 1"]').count()) !== 1)
        failures.push(`${page}: клик по клетке последовательности не изменил вход`);
      if ((await qValue()) !== "1") failures.push(`${page}: выбранный шаг 1 не показал Q=1 после правки S`);
      const stepsBefore = await tab.locator(".seq-step-btn").count();
      await tab.locator(".seq-add-col").click();
      await tab.waitForTimeout(60);
      if ((await tab.locator(".seq-step-btn").count()) !== stepsBefore + 1)
        failures.push(`${page}: не добавился шаг последовательности`);
      await tab.locator(".seq-del-btn").first().click();
      await tab.waitForTimeout(60);
      if ((await tab.locator(".seq-step-btn").count()) !== stepsBefore)
        failures.push(`${page}: удаление шага не сработало`);
      await tab.getByRole("button", { name: "D-защёлка", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".seq-step-btn").count()) !== 8) failures.push(`${page}: пример D-защёлки не из 8 шагов`);
      await tab.getByRole("button", { name: "D-триггер", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".seq-step-btn").count()) !== 10)
        failures.push(`${page}: пример D-триггера не из 10 шагов`);
      await tab.getByRole("button", { name: "Показать состояние на шаге 6" }).click();
      await tab.waitForTimeout(60);
      if ((await qValue()) !== "0") failures.push(`${page}: D-триггер на шаге 6 не захватил 0`);
      await tab.locator("#motion").click();
      await tab.waitForTimeout(40);
      if ((await tab.locator("html").getAttribute("data-motion")) !== "off")
        failures.push(`${page}: переключатель анимации не выключил переходы`);
      await tab.locator("#motion").click();
      await tab.waitForTimeout(40);
    }

    if (page === "circuit.html") {
      if ((await tab.locator(".circ-truth-table tbody tr").count()) !== 4)
        failures.push(`${page}: таблица истинности полусумматора не из 4 строк`);
      if ((await tab.locator(".circ-junction").count()) === 0)
        failures.push(`${page}: разветвления не отмечены точками`);
      if ((await tab.locator(".circ-editor-grid-minor").count()) !== 1)
        failures.push(`${page}: нет микро-сетки редактора`);
      const circuitNode = tab.locator(".circ-node").first();
      await circuitNode.scrollIntoViewIfNeeded();
      const circuitNodeBefore = await circuitNode.boundingBox();
      const circuitTextBox = await circuitNode.locator("text").first().boundingBox();
      const circuitWireBefore = await tab
        .locator(".circ-wire-hit")
        .evaluateAll((paths) => paths.map((path) => path.getAttribute("d")).join("|"));
      if (circuitNodeBefore && circuitTextBox) {
        const sx = circuitTextBox.x + circuitTextBox.width / 2;
        const sy = circuitTextBox.y + circuitTextBox.height / 2;
        await tab.mouse.move(sx, sy);
        await tab.mouse.down();
        await tab.mouse.move(sx + 40, sy + 24, { steps: 5 });
        await tab.waitForTimeout(60);
        const circuitWireLive = await tab
          .locator(".circ-wire-hit")
          .evaluateAll((paths) => paths.map((path) => path.getAttribute("d")).join("|"));
        if (circuitWireBefore === circuitWireLive)
          failures.push(`${page}: провод не перестраивается во время перетаскивания узла`);
        await tab.mouse.up();
        await tab.waitForTimeout(100);
        const circuitSelection = await tab.evaluate(() => window.getSelection()?.toString() ?? "");
        if (circuitSelection) failures.push(`${page}: при перетаскивании узла выделился текст «${circuitSelection}»`);
        const circuitNodeAfter = await circuitNode.boundingBox();
        if (
          !circuitNodeAfter ||
          circuitNodeAfter.x - circuitNodeBefore.x < 10 ||
          circuitNodeAfter.y - circuitNodeBefore.y < 5
        )
          failures.push(`${page}: перетаскивание узла схемы не сработало`);
        const circuitWireAfter = await tab
          .locator(".circ-wire-hit")
          .evaluateAll((paths) => paths.map((path) => path.getAttribute("d")).join("|"));
        if (circuitWireBefore === circuitWireAfter)
          failures.push(`${page}: провод не перетрассировался после перемещения узла`);
        await tab.mouse.move(sx + 120, sy + 80, { steps: 3 });
        await tab.waitForTimeout(40);
        const circuitNodeSettled = await circuitNode.boundingBox();
        if (
          circuitNodeAfter &&
          circuitNodeSettled &&
          (Math.abs(circuitNodeSettled.x - circuitNodeAfter.x) > 1 ||
            Math.abs(circuitNodeSettled.y - circuitNodeAfter.y) > 1)
        )
          failures.push(`${page}: узел продолжил двигаться после отпускания кнопки`);
      }
      if ((await tab.locator(".timing-canvas").count()) !== 1)
        failures.push(`${page}: временная диаграмма схемы не показана сразу`);
      const circuitTransient = tab.getByRole("button", { name: "Переходный процесс", exact: true });
      if ((await circuitTransient.count()) !== 1) failures.push(`${page}: нет переключателя переходного процесса`);
      await circuitTransient.click();
      await tab.waitForTimeout(60);
      if ((await circuitTransient.getAttribute("aria-pressed")) !== "true")
        failures.push(`${page}: переключатель переходного процесса не включился`);
      const circuitWaveLabel = await tab.locator(".timing-canvas").getAttribute("aria-label");
      if (!circuitWaveLabel?.includes("Переходный процесс"))
        failures.push(`${page}: переходный процесс не отразился на диаграмме схемы`);
      await circuitTransient.click();
      await tab.waitForTimeout(40);
      if ((await tab.locator(".seq-step-btn").count()) !== 4)
        failures.push(`${page}: стартовая последовательность полусумматора не из 4 шагов`);
      if ((await tab.locator(".seq-bit").count()) !== 8)
        failures.push(`${page}: таблица входов полусумматора не из 2×4 клеток`);
      const waveBefore = await tab.locator(".timing-canvas").getAttribute("aria-label");
      await tab.locator('.seq-bit[aria-label^="Шаг 1, A: 0"]').click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".circ-truth-table tbody tr.is-active").count()) !== 1)
        failures.push(`${page}: правка входа не подсветила строку таблицы`);
      const waveAfter = await tab.locator(".timing-canvas").getAttribute("aria-label");
      if (waveBefore === waveAfter) failures.push(`${page}: правка последовательности не изменила временную диаграмму`);
      await tab.locator(".circ-preset-control .preset-picker-button").click();
      await tab.locator('[data-preset-id="dff"]').click();
      await tab.waitForTimeout(120);
      if ((await tab.locator(".circ-blocked-note").count()) !== 1)
        failures.push(`${page}: для DFF не скрыта таблица истинности`);
      if ((await tab.locator(".seq-step-btn").count()) !== 10) failures.push(`${page}: пример DFF не из 10 шагов`);
      if ((await tab.locator(".seq-bit").count()) !== 20)
        failures.push(`${page}: таблица входов DFF не из 2×10 клеток`);
      const dffWaveBefore = await tab.locator(".timing-canvas").getAttribute("aria-label");
      await tab.locator('.seq-bit[aria-label^="Шаг 5, CLK: 0"]').click();
      await tab.waitForTimeout(120);
      if ((await tab.locator(".timing-canvas").getAttribute("aria-label")) === dffWaveBefore)
        failures.push(`${page}: правка CLK в DFF не изменила диаграмму`);
      const nodesBefore = await tab.locator(".circ-node").count();
      await tab.getByRole("button", { name: "AND", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".circ-node").count()) !== nodesBefore + 1)
        failures.push(`${page}: палитра не добавила вентиль`);
      if ((await tab.locator(".seq-step-btn").count()) !== 10)
        failures.push(`${page}: добавление вентиля сбросило последовательность входов`);
      const wiresBefore = await tab.locator(".circ-wire-hit").count();
      await tab.locator(".circ-port-hit.circ-port-out").first().click();
      await tab.locator(".circ-port-hit.circ-port-in").last().click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".circ-wire-hit").count()) !== wiresBefore + 1)
        failures.push(`${page}: соединение портов не создало провод`);
      if ((await tab.locator(".circ-wire.is-selected").count()) !== 1)
        failures.push(`${page}: новый провод не выделился`);
      await tab.locator(".circ-editor-actions button").last().click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".circ-wire-hit").count()) !== wiresBefore)
        failures.push(`${page}: удаление выбранного провода не сработало`);
      const layoutButton = tab.getByRole("button", { name: "Уложить", exact: true });
      if ((await layoutButton.count()) !== 1) failures.push(`${page}: нет кнопки укладки схемы`);
      const layoutBefore = await tab.locator(".circ-node").evaluateAll((nodes) =>
        nodes.map((node) => {
          const rect = node.getBoundingClientRect();
          return `${Math.round(rect.x)},${Math.round(rect.y)}`;
        }),
      );
      await layoutButton.click();
      await tab.waitForTimeout(100);
      const layoutAfter = await tab.locator(".circ-node").evaluateAll((nodes) =>
        nodes.map((node) => {
          const rect = node.getBoundingClientRect();
          return `${Math.round(rect.x)},${Math.round(rect.y)}`;
        }),
      );
      if (layoutBefore.join("|") === layoutAfter.join("|"))
        failures.push(`${page}: кнопка «Уложить» не переставила узлы`);
      if ((await tab.locator(".circ-node").count()) !== nodesBefore + 1)
        failures.push(`${page}: укладка изменила число узлов`);
      if ((await tab.locator(".circ-wire-hit").count()) !== wiresBefore)
        failures.push(`${page}: укладка изменила число проводов`);
    }

    if (page === "computation.html") {
      if ((await tab.locator(".dfa-node").count()) !== 3) failures.push(`${page}: автомат не из 3 состояний`);
      const edgeGap = await tab.evaluate(() => {
        const points = [...document.querySelectorAll(".dfa-graph-panel .graph-edge")].map((node) => {
          const path = node as SVGPathElement;
          const point = path.getPointAtLength(path.getTotalLength() / 2);
          const matrix = path.getScreenCTM();
          if (!matrix) return null;
          return {
            x: point.x * matrix.a + point.y * matrix.c + matrix.e,
            y: point.x * matrix.b + point.y * matrix.d + matrix.f,
          };
        });
        const valid = points.filter((point): point is { x: number; y: number } => point !== null);
        if (valid.length !== points.length || valid.length < 2) return null;
        let smallest = Number.POSITIVE_INFINITY;
        for (let i = 0; i < valid.length; i++) {
          for (let j = i + 1; j < valid.length; j++) {
            smallest = Math.min(smallest, Math.hypot(valid[i].x - valid[j].x, valid[i].y - valid[j].y));
          }
        }
        return smallest;
      });
      if (edgeGap === null || edgeGap < 4) failures.push(`${page}: рёбра ДКА накладываются друг на друга (${edgeGap})`);
      const dfaResult = (await tab.locator(".dfa-result").textContent()) ?? "";
      if (!dfaResult.includes("принято")) failures.push(`${page}: DFA не показал результат 101 сразу`);
      if ((await tab.locator(".theory-step-buttons").count()) !== 0)
        failures.push(`${page}: пошаговые кнопки видны в режиме результата DFA`);
      await tab.getByRole("button", { name: "По шагам", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".theory-step-buttons").count()) !== 1)
        failures.push(`${page}: в режиме «По шагам» нет кнопок шага DFA`);
      await tab.getByRole("button", { name: "Шаг", exact: true }).click();
      await tab.waitForTimeout(60);
      if (!((await tab.locator(".dfa-result").textContent()) ?? "").includes("шаг 1"))
        failures.push(`${page}: шаг DFA не продвинулся`);
      await tab.getByRole("button", { name: "В конец" }).click();
      await tab.waitForTimeout(60);
      await tab.getByRole("button", { name: "Результат", exact: true }).click();
      await tab.getByRole("button", { name: "Машина Тьюринга" }).click();
      await tab.waitForSelector(".tm-tape");
      const tmStatus = (await tab.locator(".tm-status").textContent()) ?? "";
      if (!tmStatus.includes("принято")) failures.push(`${page}: TM не показала результат 101 сразу`);
      const tape = (await tab.locator(".tm-tape").textContent()) ?? "";
      if (!tape.includes("110")) failures.push(`${page}: TM не выдала 110`);
      await tab.getByRole("button", { name: "По шагам", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".theory-step-buttons").count()) !== 1)
        failures.push(`${page}: в режиме «По шагам» нет кнопок TM`);
      if (!((await tab.locator(".tm-status").textContent()) ?? "").includes("шаг 0"))
        failures.push(`${page}: TM в режиме шагов не начала с шага 0`);
      await tab.getByRole("button", { name: "Результат", exact: true }).click();
      await tab.waitForTimeout(60);
      if (!((await tab.locator(".tm-status").textContent()) ?? "").includes("принято"))
        failures.push(`${page}: возврат в результат TM не показал итог`);
      await tab.locator(".tm-preset-control select").selectOption("custom");
      await tab.waitForTimeout(120);
      if ((await tab.locator(".tm-transition-input").count()) < 1)
        failures.push(`${page}: редактор своей машины Тьюринга не показан`);
      if ((await tab.locator(".tm-edit-badge").count()) !== 1) failures.push(`${page}: бейдж своей машины не показан`);
      await tab.locator(".tm-limit").fill("9999");
      await tab.locator(".tm-limit").blur();
      await tab.waitForTimeout(60);
      if ((await tab.locator(".tm-limit").inputValue()) !== "5000")
        failures.push(`${page}: лимит шагов не ограничен 5000`);
      await tab.getByRole("button", { name: "Автоматы", exact: true }).click();
      await tab.waitForSelector(".graph-editor-svg");
      await tab.locator(".dfa-graph-panel").scrollIntoViewIfNeeded();
      const dfaBefore = await tab.locator(".dfa-node").count();
      const nodeBeforeDrag = await tab.locator(".dfa-node").first().boundingBox();
      if (nodeBeforeDrag) {
        const sx = nodeBeforeDrag.x + nodeBeforeDrag.width / 2;
        const sy = nodeBeforeDrag.y + nodeBeforeDrag.height / 2;
        await tab.mouse.move(sx, sy);
        await tab.mouse.down();
        await tab.mouse.move(sx + 24, sy + 18, { steps: 5 });
        await tab.mouse.up();
        await tab.waitForTimeout(80);
        const nodeAfterDrag = await tab.locator(".dfa-node").first().boundingBox();
        if (!nodeAfterDrag || Math.hypot(nodeAfterDrag.x - nodeBeforeDrag.x, nodeAfterDrag.y - nodeBeforeDrag.y) < 8)
          failures.push(`${page}: перетаскивание вершины не сработало`);
      }
      await tab.locator(".graph-editor-svg").dblclick({ position: { x: 540, y: 250 } });
      await tab.waitForTimeout(120);
      if ((await tab.locator(".dfa-node").count()) !== dfaBefore + 1)
        failures.push(`${page}: двойной клик не добавил состояние`);
      if ((await tab.locator(".dfa-table tbody tr").count()) !== dfaBefore + 1)
        failures.push(`${page}: новая вершина не попала в таблицу`);
      const centers = await tab.locator(".dfa-node").evaluateAll((nodes) =>
        nodes.map((node) => {
          const rect = node.getBoundingClientRect();
          return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
        }),
      );
      await tab.keyboard.down("Control");
      await tab.mouse.move(centers[0].x, centers[0].y);
      await tab.mouse.down();
      await tab.mouse.move(centers[2].x, centers[2].y, { steps: 6 });
      await tab.mouse.up();
      await tab.keyboard.up("Control");
      await tab.waitForSelector(".modal-panel");
      await tab.locator(".graph-edge-option").filter({ hasText: "0" }).click();
      await tab.waitForTimeout(100);
      const firstTransition = await tab.locator('.dfa-transition[aria-label="q0 по 0"]').inputValue();
      if (firstTransition !== "2") failures.push(`${page}: Ctrl-протяжка не обновила переход q0 по 0`);
      if ((await tab.locator(".modal-panel").count()) !== 0) failures.push(`${page}: модалка ребра не закрылась`);
      await tab.getByRole("button", { name: "пружины", exact: true }).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".graph-relayout").count()) !== 1)
        failures.push(`${page}: режим пружин не показал кнопку пересчёта`);
      const dfaBeforeDelete = await tab.locator(".dfa-node").count();
      await tab.locator(".dfa-node").last().focus();
      await tab.keyboard.press("Delete");
      await tab.waitForTimeout(120);
      if ((await tab.locator(".dfa-node").count()) !== dfaBeforeDelete - 1)
        failures.push(`${page}: Delete не удалил состояние ДКА`);
      if ((await tab.locator(".dfa-table tbody tr").count()) !== dfaBeforeDelete - 1)
        failures.push(`${page}: удалённое состояние ДКА осталось в таблице`);
      await tab.getByRole("button", { name: "НКА и ε", exact: true }).click();
      await tab.waitForSelector(".theory-nfa .graph-editor-svg");
      if ((await tab.locator(".lab-challenge").count()) !== 0)
        failures.push(`${page}: мини-задача ДКА показана вне вкладки «Автоматы»`);
      if ((await tab.locator(".theory-nfa .nfa-node").count()) !== 3) failures.push(`${page}: НКА не из 3 состояний`);
      if ((await tab.locator(".theory-nfa .nfa-edge").count()) !== 3) failures.push(`${page}: НКА не из 3 рёбер`);
      const nfaBefore = await tab.locator(".theory-nfa .nfa-node").count();
      await tab.locator(".theory-nfa .graph-editor-svg").dblclick({ position: { x: 500, y: 260 } });
      await tab.waitForTimeout(120);
      if ((await tab.locator(".theory-nfa .nfa-node").count()) !== nfaBefore + 1)
        failures.push(`${page}: двойной клик не добавил состояние НКА`);
      if ((await tab.locator(".theory-nfa .nfa-edit-table tbody tr").count()) !== nfaBefore + 1)
        failures.push(`${page}: новое состояние НКА не попало в таблицу`);
      await tab.locator(".theory-nfa .nfa-node").last().focus();
      await tab.keyboard.press("Delete");
      await tab.waitForTimeout(120);
      if ((await tab.locator(".theory-nfa .nfa-node").count()) !== nfaBefore)
        failures.push(`${page}: Delete не удалил состояние НКА`);
      if ((await tab.locator(".theory-nfa .nfa-edit-table tbody tr").count()) !== nfaBefore)
        failures.push(`${page}: удалённое состояние НКА осталось в таблице`);
      const nfaEdgesBefore = await tab.locator(".theory-nfa .nfa-edge").count();
      const nfaEdgeHit = tab.locator(".theory-nfa .graph-edge-hit").first();
      if ((await nfaEdgeHit.count()) !== 1) {
        failures.push(`${page}: у рёбер НКА нет клавиатурной хит-области`);
      } else {
        await nfaEdgeHit.focus();
        await tab.keyboard.press("Delete");
        await tab.waitForTimeout(120);
        if ((await tab.locator(".theory-nfa .nfa-edge").count()) !== nfaEdgesBefore - 1)
          failures.push(`${page}: Delete не удалил ребро НКА`);
      }
    }

    if (page === "flow.html") {
      if ((await tab.locator(".flow-edge").count()) !== 5) failures.push(`${page}: стартовая сеть не из 5 рёбер`);
      const stepText = (await tab.locator(".flow-step-indicator").textContent()) ?? "";
      if (!stepText.includes("итог")) failures.push(`${page}: стартовый поток не показан итогом`);
      if ((await tab.locator(".flow-step-buttons").count()) !== 0)
        failures.push(`${page}: шаговые кнопки видны в режиме результата потока`);
      const maxFlow = (await tab.locator(".flow-max-value").textContent()) ?? "";
      if (!maxFlow.includes("7")) failures.push(`${page}: max-flow не 7 сразу`);
      const cutValue = (await tab.locator(".flow-cut-value").textContent()) ?? "";
      if (!cutValue.includes("7")) failures.push(`${page}: min-cut не 7`);
      if ((await tab.locator(".flow-node.is-cut-left").count()) !== 3)
        failures.push(`${page}: разрез A не подсвечен на графе`);
      if ((await tab.locator(".flow-node.is-cut-right").count()) !== 1)
        failures.push(`${page}: разрез B не подсвечен на графе`);
      if ((await tab.locator(".flow-edge.is-cut").count()) !== 2)
        failures.push(`${page}: рёбра разреза A → B не подсвечены`);
      await tab.getByRole("button", { name: "Остаточная сеть", exact: true }).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".flow-edge.is-residual").count()) < 1)
        failures.push(`${page}: остаточная сеть не показана на графе`);
      if ((await tab.locator(".flow-node.is-reachable").count()) !== 3)
        failures.push(`${page}: достижимые из s вершины не обведены`);
      await tab.getByRole("button", { name: "Показать поток f/c" }).click();
      await tab.waitForTimeout(100);
      await tab.locator(".flow-edge-row .flow-arrow-symbol").first().click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".flow-edge.is-selected").count()) !== 1)
        failures.push(`${page}: выбранное ребро не подсветилось на графе`);
      if ((await tab.locator(".flow-edge-row.is-selected").count()) !== 1)
        failures.push(`${page}: выбранная строка ребра не подсветилась`);
      const flowHitPoint = await tab
        .locator(".flow-svg .graph-edge-hit")
        .first()
        .evaluate((el) => {
          const path = el as SVGPathElement;
          const point = path.getPointAtLength(path.getTotalLength() / 2);
          const matrix = path.getScreenCTM();
          return matrix
            ? {
                x: point.x * matrix.a + point.y * matrix.c + matrix.e,
                y: point.x * matrix.b + point.y * matrix.d + matrix.f,
              }
            : null;
        });
      if (flowHitPoint) await tab.mouse.dblclick(flowHitPoint.x, flowHitPoint.y);
      await tab.waitForTimeout(120);
      if ((await tab.locator(".modal-panel .graph-edit-field input").count()) !== 1)
        failures.push(`${page}: двойной клик по ребру не открыл редактор`);
      if ((await tab.locator(".modal-panel").count()) === 1) {
        await tab.getByRole("button", { name: "Отмена" }).click();
        await tab.waitForTimeout(80);
      }
      await tab.locator(".flow-preset-control .preset-picker-button").click();
      await tab.waitForSelector(".modal-panel");
      if ((await tab.locator(".preset-picker-card").count()) !== 5)
        failures.push(`${page}: в окне выбора пресетов не 5 карточек`);
      if ((await tab.locator(".preset-picker-preview svg").count()) !== 5)
        failures.push(`${page}: у пресетов нет превью`);
      if ((await tab.locator(".preset-picker-meta").count()) !== 5)
        failures.push(`${page}: у пресетов нет характеристик`);
      await tab.locator('.preset-picker-card[data-preset-id="trace"]').click();
      await tab.waitForTimeout(100);
      const tracePresetLabel = (await tab.locator(".flow-preset-control .preset-picker-button").textContent()) ?? "";
      if (!tracePresetLabel.includes("Три пути")) failures.push(`${page}: кнопка пресета не обновилась после выбора`);
      if ((await tab.locator(".flow-preset-control .preset-picker-reset").count()) !== 1)
        failures.push(`${page}: рядом с пресетом нет кнопки сброса`);
      const traceFlow = (await tab.locator(".flow-max-value").textContent()) ?? "";
      if (!traceFlow.includes("5")) failures.push(`${page}: trace max-flow не 5 сразу`);
      if ((await tab.locator(".flow-decomp-panel").count()) !== 1)
        failures.push(`${page}: панель разложения потока не показана`);
      if ((await tab.locator(".flow-residual-panel").count()) !== 1)
        failures.push(`${page}: панель остаточной сети не показана`);
      if ((await tab.locator(".flow-cut-panel").count()) !== 1)
        failures.push(`${page}: панель сертификата разреза не показана`);
      const decompRows = tab.locator(".flow-decomp-row");
      if ((await decompRows.count()) < 1) failures.push(`${page}: разложение потока пусто`);
      if ((await decompRows.count()) > 0) {
        await decompRows.first().click();
        await tab.waitForTimeout(80);
        if ((await tab.locator(".flow-decomp-row.is-active").count()) !== 1)
          failures.push(`${page}: путь разложения не выделился`);
      }
      await tab.locator(".flow-preset-control .preset-picker-reset").click();
      await tab.waitForTimeout(80);
      const resetStepText = (await tab.locator(".flow-step-indicator").textContent()) ?? "";
      if (!resetStepText.includes("итог")) failures.push(`${page}: сброс пресета не вернул режим результата`);
      const flowChallenge = tab.locator(".lab-challenge");
      if ((await flowChallenge.count()) !== 1) failures.push(`${page}: мини-вызов потока не показан`);
      await flowChallenge.locator("input").fill("4");
      await flowChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await flowChallenge.locator(".lab-challenge-feedback.is-bad").count()) !== 1)
        failures.push(`${page}: неверный ответ flow-вызова не отмечен`);
      if ((await flowChallenge.locator(".lab-challenge-feedback mathwright-formula").count()) < 1)
        failures.push(`${page}: подсказка flow-вызова не отрендерила математику`);
      await flowChallenge.locator("input").fill("5");
      await flowChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await flowChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1)
        failures.push(`${page}: верный ответ flow-вызова не принят`);
      await flowChallenge.getByRole("button", { name: "Показать сеть на стенде", exact: true }).click();
      await tab.waitForTimeout(100);
      const flowChallengeValue = (await tab.locator(".flow-max-value").textContent()) ?? "";
      if (!flowChallengeValue.includes("5"))
        failures.push(`${page}: мини-вызов потока не выставил max flow 5 на стенде`);
    }

    if (page === "rsa.html") {
      const keyN = (await tab.locator(".rsa-key-n").textContent()) ?? "";
      if (!keyN.includes("3233")) failures.push(`${page}: стартовый n не 3233`);
      const cipher = (await tab.locator(".rsa-cipher-value").textContent()) ?? "";
      if (!cipher.includes("2790")) failures.push(`${page}: стартовый шифротекст не 2790`);
      const decrypted = (await tab.locator(".rsa-decrypt-value").textContent()) ?? "";
      if (!decrypted.includes("65")) failures.push(`${page}: расшифровка не вернула 65`);
      if ((await tab.locator(".rsa-pow-step").count()) !== 1)
        failures.push(`${page}: пошаговое возведение в степень не показано`);
      await tab.locator(".rsa-pow-controls button").last().click();
      await tab.waitForTimeout(60);
      const powCount = (await tab.locator(".rsa-pow-count").textContent()) ?? "";
      if (!powCount.includes("шаг 2 /")) failures.push(`${page}: шаг возведения в степень не переключился`);
      await tab.getByRole("tab", { name: "Атаки" }).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".rsa-attack-card").count()) !== 4)
        failures.push(`${page}: в лаборатории не четыре сценария атак`);
      if ((await tab.locator(".rsa-attack-flow").count()) !== 1)
        failures.push(`${page}: схема выбранной атаки не показана`);
      await tab.getByRole("button", { name: /Общий модуль/ }).click();
      await tab.waitForTimeout(80);
      const common = (await tab.locator(".rsa-common-recovered").textContent()) ?? "";
      if (!common.includes("42")) failures.push(`${page}: общий модуль не восстановил 42`);
      await tab.getByRole("button", { name: /Малая экспонента/ }).click();
      await tab.waitForTimeout(80);
      const broadcast = (await tab.locator(".rsa-broadcast-recovered").textContent()) ?? "";
      if (!broadcast.includes("42")) failures.push(`${page}: малая экспонента не восстановила 42`);
      await tab.getByRole("tab", { name: "Ключи и шифр" }).click();
      await tab.waitForTimeout(80);
      await tab.locator(".rsa-preset-control select").selectOption("toy");
      await tab.waitForTimeout(100);
      const toyN = (await tab.locator(".rsa-key-n").textContent()) ?? "";
      if (!toyN.includes("55")) failures.push(`${page}: пресет toy не дал n = 55`);
      const toyCipher = (await tab.locator(".rsa-cipher-value").textContent()) ?? "";
      if (!toyCipher.includes("13")) failures.push(`${page}: пресет toy не дал c = 13`);
      await tab.getByRole("button", { name: "Подпись", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".rsa-channel-panel h2").textContent()) !== "Подпись и проверка")
        failures.push(`${page}: режим подписи не переключился`);
      await tab.getByRole("button", { name: "Шифрование", exact: true }).click();
      await tab.waitForTimeout(80);
      await tab.locator(".rsa-generate-button").click();
      try {
        await tab.waitForFunction(
          () => (document.querySelector(".rsa-gen-status")?.textContent ?? "").includes("p, q"),
          null,
          { timeout: 8000 },
        );
      } catch {
        failures.push(`${page}: генератор простых не завершился`);
      }
      const primeStatus = await tab.locator(".rsa-p-status").textContent();
      if (!primeStatus?.includes("простое")) failures.push(`${page}: статус простого p не показан`);
      await tab.getByRole("tab", { name: "Атаки" }).click();
      await tab.waitForTimeout(80);
      await tab.getByRole("button", { name: /Факторизация/ }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".rsa-factor-skipped").count()) !== 1)
        failures.push(`${page}: факторизация большого n не ограничена`);
      await tab.getByRole("tab", { name: "Диффи — Хеллман" }).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".rsa-dh-panel").count()) !== 1)
        failures.push(`${page}: вкладка Диффи — Хеллман не открылась`);
      if ((await tab.evaluate(() => location.hash)) !== "#dh")
        failures.push(`${page}: вкладка Диффи — Хеллман не записалась в hash`);
      const dhA = (await tab.locator(".rsa-dh-a-value").textContent()) ?? "";
      if (!dhA.trim()) failures.push(`${page}: DH не посчитал открытый ключ A`);
      const rsaChallenge = tab.locator(".lab-challenge");
      if ((await rsaChallenge.count()) !== 1) failures.push(`${page}: мини-вызов RSA не показан`);
      await rsaChallenge.locator("input").fill("2752");
      await rsaChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await rsaChallenge.locator(".lab-challenge-feedback.is-bad").count()) !== 1)
        failures.push(`${page}: неверный ответ RSA-вызова не отмечен`);
      if ((await rsaChallenge.locator(".lab-challenge-feedback mathwright-formula").count()) < 1)
        failures.push(`${page}: подсказка RSA-вызова не отрендерила математику`);
      await rsaChallenge.locator("input").fill("2753");
      await rsaChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await rsaChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1)
        failures.push(`${page}: верный ответ RSA-вызова не принят`);
      await rsaChallenge.getByRole("button", { name: "Показать ключ на стенде", exact: true }).click();
      await tab.waitForTimeout(80);
      const rsaD = (await tab.locator(".rsa-key-d").first().textContent()) ?? "";
      if (!rsaD.includes("2753")) failures.push(`${page}: мини-вызов не выставил d=2753`);
      if (!(await tab.locator("#panel-rsa-rsa").isVisible()))
        failures.push(`${page}: мини-вызов не открыл вкладку ключей RSA`);
    }

    if (page === "statements.html") {
      const formula = tab.locator(".formula-input").first();
      await formula.fill("A ∨ B ∧ C");
      await tab.waitForTimeout(120);
      const precedence = (await tab.locator("#precedence-status").textContent()) ?? "";
      if (!precedence.includes("Приоритет")) failures.push(`${page}: приоритет связок не объяснён`);
      if ((await tab.locator("#parse-trail tr").count()) < 4) failures.push(`${page}: трасса разбора не построена`);
    }

    if (page === "fol.html") {
      const quantifier = tab.locator(".fol-q-token").first();
      if ((await quantifier.count()) < 1) failures.push(`${page}: кванторы не выделены в формуле`);
      else {
        await quantifier.click();
        await tab.waitForTimeout(80);
        const summary = (await tab.locator("#scope-summary").textContent()) ?? "";
        if (!summary.includes("Область действия")) failures.push(`${page}: область действия квантора не показана`);
        if ((await tab.locator(".fol-f-body.is-active").count()) < 1)
          failures.push(`${page}: тело квантора не подсвечено`);
        await tab.locator(".fol-scope-all").click();
        await tab.waitForTimeout(50);
        const whole = (await tab.locator("#scope-summary").textContent()) ?? "";
        if (!whole.includes("вся формула")) failures.push(`${page}: возврат ко всей формуле не работает`);
      }
    }

    if (page === "huffman.html") {
      await tab.locator("#preset").selectOption("equal");
      await tab.waitForTimeout(100);
      await tab.locator("#merge-next").click();
      await tab.waitForTimeout(80);
      const step = (await tab.locator("#huffman-step").textContent()) ?? "";
      if (!step.includes("шаг 1")) failures.push(`${page}: шаг слияния не показан`);
      if (!step.includes("Слияние 1")) failures.push(`${page}: первое слияние не описано`);
      if ((await tab.locator("#huffman-tie").count()) !== 1) failures.push(`${page}: ничья не объяснена на шаге 1`);
      if ((await tab.locator("#merges table tbody tr").count()) < 3)
        failures.push(`${page}: таблица слияний не построена`);
      await tab.locator("#merge-end").click();
      await tab.waitForTimeout(60);
      if (!(await tab.locator("#merge-end").isDisabled()))
        failures.push(`${page}: кнопка «В конец» не завершила слияния`);
      if ((await tab.locator(".huf-app .tabs-nav [role='tab']").count()) !== 4)
        failures.push(`${page}: не четыре раздела лаборатории Хаффмана`);
      if ((await tab.locator(".huf-app .help-trigger").count()) < 2)
        failures.push(`${page}: нет справки у разделов Хаффмана`);
      await tab.getByRole("tab", { name: "Коды и длина", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator("#codes tbody tr").count()) !== 4)
        failures.push(`${page}: таблица кодов Хаффмана не построена`);
      if ((await tab.locator("#shannon-fano-verdict").count()) !== 1)
        failures.push(`${page}: сравнение с Шенноном — Фано не показано`);
      await tab.getByRole("tab", { name: "Крафт", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator("#kraft-bound").count()) !== 1) failures.push(`${page}: граница Крафта не показана`);
      await tab.getByRole("tab", { name: "Поток", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator("#stream-bits").count()) !== 1) failures.push(`${page}: поле потока битов не показано`);
      await tab.getByRole("tab", { name: "Дерево", exact: true }).click();
      await tab.waitForTimeout(80);
      const hufChallenge = tab.locator(".lab-challenge");
      if ((await hufChallenge.count()) !== 1) failures.push(`${page}: мини-вызов Хаффмана не показан`);
      await hufChallenge.locator("input").fill("1/2");
      await hufChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await hufChallenge.locator(".lab-challenge-feedback.is-bad").count()) !== 1)
        failures.push(`${page}: неверная сумма Крафта не отмечена`);
      if ((await hufChallenge.locator(".lab-challenge-feedback mathwright-formula").count()) < 1)
        failures.push(`${page}: подсказка Хаффмана не отрендерила математику`);
      await hufChallenge.locator("input").fill("3/4");
      await hufChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await hufChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1)
        failures.push(`${page}: верная сумма Крафта не принята`);
      await hufChallenge.getByRole("button", { name: "Открыть набор в Крафте", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator("#kraft-lengths").inputValue()) !== "1, 3, 4, 4")
        failures.push(`${page}: мини-вызов не подставил длины 1, 3, 4, 4`);
      if ((await tab.getByRole("tab", { name: "Крафт", exact: true }).getAttribute("aria-selected")) !== "true")
        failures.push(`${page}: мини-вызов не открыл вкладку Крафта`);
      await tab.evaluate(() => window.scrollTo(0, 700));
      await tab.waitForFunction(() => document.querySelector(".huf-app .tabs-nav")?.classList.contains("is-stuck"));
      const stickyPosition = await tab
        .locator(".huf-app .tabs-nav")
        .evaluate((node) => getComputedStyle(node).position);
      if (stickyPosition !== "sticky") failures.push(`${page}: вкладки не липнут при прокрутке`);
      const panelAnimation = await tab
        .locator(".huf-app [role='tabpanel']")
        .evaluate((node) => getComputedStyle(node).animationName);
      if (!panelAnimation.includes("lab-panel-in")) failures.push(`${page}: панель вкладки не появляется с анимацией`);
      await tab.evaluate(() => window.scrollTo(0, 0));
      await tab.waitForFunction(() => !document.querySelector(".huf-app .tabs-nav")?.classList.contains("is-stuck"));
    }

    if (page === "hamming.html") {
      if ((await tab.locator(".lab-header mathwright-formula, .card mathwright-formula").count()) < 10)
        failures.push(`${page}: статическая математика не отрендерена Mathwright`);
      const badBit = await tab
        .locator(".bit-row button.bit")
        .first()
        .evaluate((node) => {
          const style = getComputedStyle(node);
          const box = node.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(node);
          const text = range.getBoundingClientRect();
          const boxCenter = box.top + box.height / 2;
          const textCenter = text.top + text.height / 2;
          return style.paddingTop !== "0px" || style.alignItems !== "center" || Math.abs(boxCenter - textCenter) > 1;
        });
      if (badBit) failures.push(`${page}: 0/1 в кнопке данных выровнены не по центру`);
      await tab.locator(".hamming-preset-control .preset-picker-button").click();
      await tab.waitForSelector(".preset-picker-card");
      const hammingPresets = await tab.locator(".preset-picker-card").count();
      if (hammingPresets < 5) failures.push(`${page}: пресетов слишком мало (${hammingPresets})`);
      await tab.locator('.preset-picker-card[data-preset-id="0000"]').click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".bit.on").count()) !== 0) failures.push(`${page}: пресет 0000 не обнулил данные`);
      await tab.locator(".hamming-preset-control .preset-picker-button").click();
      await tab.waitForSelector(".preset-picker-card");
      await tab.locator('.preset-picker-card[data-preset-id="1011"]').click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".bit.on").count()) !== 3) failures.push(`${page}: пресет 1011 не вернул три единицы`);
      await tab.getByRole("button", { name: "(8,4,4)", exact: true }).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".pos").count()) !== 32) failures.push(`${page}: расширенный код не дал 8 позиций`);
      await tab.getByRole("button", { name: "Две ошибки", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".pos.error").count()) !== 2) failures.push(`${page}: две ошибки не отмечены`);
      const status = (await tab.locator(".status").textContent()) ?? "";
      if (!status.includes("двойную")) failures.push(`${page}: двойная ошибка не обнаружена`);
      if ((await tab.locator(".hamming-app .tabs-nav [role='tab']").count()) !== 4)
        failures.push(`${page}: не четыре раздела лаборатории`);
      if ((await tab.locator(".hamming-app .help-trigger").count()) < 2)
        failures.push(`${page}: нет справки у разделов`);
      await tab.getByRole("tab", { name: "Матрицы H и G", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".hm-matrix").count()) !== 2) failures.push(`${page}: матрицы H и G не показаны`);
      if ((await tab.locator(".hm-vector-row").count()) !== 5)
        failures.push(`${page}: векторная диаграмма не построена`);
      if ((await tab.locator(".hm-vector-row.message .hm-vec-bit").count()) !== 4)
        failures.push(`${page}: сообщение m не выровнено по позициям`);
      await tab.getByRole("button", { name: "Данные сначала", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".hm-systematic-box").count()) !== 1)
        failures.push(`${page}: систематическая форма не показана`);
      await tab.getByRole("tab", { name: "Кодовые слова", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".hm-codebook tbody tr").count()) !== 16)
        failures.push(`${page}: таблица кодовых слов не на 16 строк`);
      await tab.getByRole("tab", { name: "Стандартное расположение", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".hm-array-table tbody tr").count()) !== 16)
        failures.push(`${page}: стандартное расположение (8,4,4) не на 16 строк`);
      if ((await tab.locator(".hm-array-table .hm-array-cell").count()) !== 256)
        failures.push(`${page}: стандартное расположение (8,4,4) не на 256 ячеек`);
      if ((await tab.locator(".hm-array-table td.current-cell").count()) !== 1)
        failures.push(`${page}: текущее слово не подсвечено в стандартном расположении`);
      if ((await tab.locator(".hm-array-ties").count()) !== 7)
        failures.push(`${page}: не отмечены семь строк с равными лидерами`);
      await tab.locator(".hm-array-table .hm-array-cell").first().click();
      await tab.waitForTimeout(60);
      const pickedWord = (await tab.locator(".hm-array-summary .hm-nearest-word b").first().textContent()) ?? "";
      if (pickedWord.trim() !== "00000000") failures.push(`${page}: клик по ячейке не подставил принятое слово`);
      await tab.getByRole("button", { name: "Сбросить ошибки", exact: true }).click();
      await tab.waitForTimeout(60);
      await tab.getByRole("tab", { name: "Код и синдром", exact: true }).click();
      await tab.waitForTimeout(80);
    }

    if (page === "regular-expressions.html") {
      const summary = (await tab.locator("#regex-status").textContent()) ?? "";
      if (!summary.includes("Автомат построен") || !summary.includes("14"))
        failures.push(`${page}: стартовый автомат для (a|b)*abb не построен`);
      if ((await tab.locator(".graph-node").count()) !== 4)
        failures.push(`${page}: минимальный ДКА (a|b)*abb не из 4 состояний`);
      const wordStatus = (await tab.locator("#regex-word-status").textContent()) ?? "";
      if (!wordStatus.includes("принято")) failures.push(`${page}: слово abb не принято`);
      if (!((await tab.locator(".regex-trace").textContent()) ?? "").includes("q0"))
        failures.push(`${page}: трасса слова не показана`);
      const regexNode = tab.locator(".regex-graph-svg .graph-node").first();
      await regexNode.scrollIntoViewIfNeeded();
      const regexNodeBefore = await regexNode.boundingBox();
      const regexEdge = tab.locator(".regex-graph-svg .graph-edge-hit").first();
      const regexEdgeInitial = await regexEdge.getAttribute("d");
      if (regexNodeBefore) {
        const sx = regexNodeBefore.x + regexNodeBefore.width / 2;
        const sy = regexNodeBefore.y + regexNodeBefore.height / 2;
        await tab.mouse.move(sx, sy);
        await tab.mouse.down();
        await tab.mouse.move(sx + 26, sy + 16, { steps: 5 });
        await tab.mouse.up();
        await tab.waitForTimeout(80);
        const regexNodeAfter = await regexNode.boundingBox();
        if (
          !regexNodeAfter ||
          Math.hypot(regexNodeAfter.x - regexNodeBefore.x, regexNodeAfter.y - regexNodeBefore.y) < 8
        )
          failures.push(`${page}: перетаскивание вершины ДКА не сработало`);
        if ((await tab.locator(".regex-layout-reset").count()) !== 1)
          failures.push(`${page}: после перетаскивания нет сброса раскладки`);
      }
      const regexEdgeBefore = await regexEdge.getAttribute("d");
      const regexEdgePoint = await regexEdge.evaluate((el) => {
        const path = el as SVGPathElement;
        const point = path.getPointAtLength(path.getTotalLength() / 2);
        const matrix = path.getScreenCTM();
        return matrix
          ? {
              x: point.x * matrix.a + point.y * matrix.c + matrix.e,
              y: point.x * matrix.b + point.y * matrix.d + matrix.f,
            }
          : null;
      });
      if (regexEdgePoint && regexEdgeBefore) {
        await tab.mouse.move(regexEdgePoint.x, regexEdgePoint.y);
        await tab.mouse.down();
        await tab.mouse.move(regexEdgePoint.x + 22, regexEdgePoint.y + 16, { steps: 5 });
        await tab.mouse.up();
        await tab.waitForTimeout(120);
        const regexEdgeAfter = await regexEdge.getAttribute("d");
        if (regexEdgeAfter === regexEdgeBefore) failures.push(`${page}: перетаскивание ребра ДКА не изменило изгиб`);
      }
      if ((await tab.locator(".regex-layout-reset").count()) === 1) {
        await tab.getByRole("button", { name: "Сбросить раскладку", exact: true }).click();
        await tab.waitForTimeout(80);
        if (regexNodeBefore) {
          const regexNodeReset = await regexNode.boundingBox();
          if (
            !regexNodeReset ||
            Math.hypot(regexNodeReset.x - regexNodeBefore.x, regexNodeReset.y - regexNodeBefore.y) > 2
          )
            failures.push(`${page}: сброс раскладки не вернул вершину ДКА`);
        }
        const regexEdgeReset = await regexEdge.getAttribute("d");
        if (regexEdgeInitial && regexEdgeReset !== regexEdgeInitial)
          failures.push(`${page}: сброс раскладки не убрал изгиб ребра ДКА`);
      }
      await tab.locator("#regex-preset").selectOption("all-words");
      await tab.waitForTimeout(100);
      if ((await tab.locator(".graph-node").count()) !== 1)
        failures.push(`${page}: (a|b)* не свернулся в один минимальный ДКА`);
      await tab.getByRole("button", { name: "ДКА до минимизации", exact: true }).click();
      await tab.waitForTimeout(80);
      if ((await tab.locator(".graph-node").count()) !== 3)
        failures.push(`${page}: ДКА до минимизации для (a|b)* не из 3 состояний`);
      await tab.fill("#regex-source", "(a|b");
      await tab.waitForTimeout(80);
      if (!((await tab.locator("#regex-status").textContent()) ?? "").includes("Ошибка"))
        failures.push(`${page}: синтаксическая ошибка regex не показана`);
      await tab.fill("#regex-source", "(a|b)*abb");
      await tab.waitForTimeout(80);
      await tab.fill("#regex-word", "abc");
      await tab.waitForTimeout(80);
      if (!((await tab.locator("#regex-word-status").textContent()) ?? "").includes("вне алфавита"))
        failures.push(`${page}: недопустимый символ слова не объяснён`);
      await tab.fill("#regex-word", "aabb");
      await tab.waitForTimeout(80);
      if (!((await tab.locator("#regex-word-status").textContent()) ?? "").includes("принято"))
        failures.push(`${page}: слово aabb не принято после исправления regex`);
      const traceFull = (await tab.locator("#regex-trace-position").textContent()) ?? "";
      if (!traceFull.includes("прочитано 4 из 4"))
        failures.push(`${page}: полная трасса слова не показана (${traceFull})`);
      if ((await tab.locator(".regex-trace-chip.is-current").count()) !== 1)
        failures.push(`${page}: в трассе не подсвечена текущая вершина`);
      await tab.click("#regex-trace-prev");
      await tab.waitForTimeout(60);
      const traceBack = (await tab.locator("#regex-trace-position").textContent()) ?? "";
      if (!traceBack.includes("прочитано 3 из 4"))
        failures.push(`${page}: шаг назад не перевёл трассу на 3 из 4 (${traceBack})`);
      if ((await tab.locator(".regex-graph-svg .graph-node.is-current").count()) !== 1)
        failures.push(`${page}: диаграмма не подсветила вершину выбранного шага`);
      await tab.locator(".regex-trace-chip").first().click();
      await tab.waitForTimeout(60);
      const traceStart = (await tab.locator("#regex-trace-position").textContent()) ?? "";
      if (!traceStart.includes("прочитано 0 из 4"))
        failures.push(`${page}: клик по начальному состоянию трассы не сработал`);
      await tab.click("#regex-trace-next");
      await tab.waitForTimeout(60);
      const traceForward = (await tab.locator("#regex-trace-position").textContent()) ?? "";
      if (!traceForward.includes("прочитано 1 из 4")) failures.push(`${page}: шаг вперёд не перевёл трассу на 1 из 4`);
      await tab.fill("#regex-word", "ab");
      await tab.getByRole("button", { name: "Минимальный ДКА", exact: true }).click();
      await tab.waitForTimeout(80);
      await tab.getByRole("button", { name: "ab", exact: true }).click();
      await tab.waitForTimeout(80);
      if (!((await tab.locator("#regex-word-status").textContent()) ?? "").includes("отвергнуто"))
        failures.push(`${page}: слово ab не отвергнуто`);
      const regexChallenge = tab.locator(".lab-challenge");
      if ((await regexChallenge.count()) !== 1) failures.push(`${page}: мини-вызов regex не показан`);
      await regexChallenge.locator("input").fill("4");
      await regexChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await regexChallenge.locator(".lab-challenge-feedback.is-bad").count()) !== 1)
        failures.push(`${page}: неверный ответ regex-вызова не отмечен`);
      if ((await regexChallenge.locator(".lab-challenge-feedback mathwright-formula").count()) < 1)
        failures.push(`${page}: подсказка regex-вызова не отрендерила математику`);
      await regexChallenge.locator("input").fill("8");
      await regexChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
      if ((await regexChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1)
        failures.push(`${page}: верный ответ regex-вызова не принят`);
      await regexChallenge.getByRole("button", { name: "Показать автомат на стенде", exact: true }).click();
      await tab.waitForTimeout(100);
      if ((await tab.locator(".graph-node").count()) !== 8)
        failures.push(`${page}: мини-вызов regex не выставил минимальный ДКА из 8 состояний`);
      if (!((await tab.locator("#regex-source").inputValue()) ?? "").includes("(a|b)*a(a|b)(a|b)"))
        failures.push(`${page}: мини-вызов regex не выставил нужное выражение`);
    }

    if (page === "deduction.html") {
      const options = await tab.locator("#exercise option").allTextContents();
      if (options.length < 11) failures.push(`${page}: новых упражнений не 4`);
      if (!options.some((text) => text.includes("эквивалентность")))
        failures.push(`${page}: нет упражнения эквивалентности`);
      if (!options.some((text) => text.includes("контрапозиция")))
        failures.push(`${page}: нет упражнения контрапозиции`);
      await tab.locator(".fitch-row").first().click();
      await tab.waitForTimeout(100);
      if ((await tab.locator("#semantic-panel").count()) !== 1)
        failures.push(`${page}: семантическая панель строки не показана`);
      const semanticText = await tab.locator("#semantic-panel").textContent();
      if (!semanticText?.includes("Семантическая проверка")) failures.push(`${page}: семантическая панель пуста`);
    }

    if (page === "minimization.html") {
      if ((await tab.locator(".kmap-cell").count()) !== 8) failures.push(`${page}: стартовая карта maj3 не построена`);
      await tab.getByRole("button", { name: "Квайн — МакКласки", exact: true }).click();
      await tab.waitForSelector(".qm-view");
      if ((await tab.locator(".qm-round").count()) < 1) failures.push(`${page}: в QM нет раундов склейки`);
      if ((await tab.locator(".qm-coverage tbody tr").count()) < 1) failures.push(`${page}: в QM нет таблицы покрытия`);
      if ((await tab.locator(".workbench-side").count()) !== 0)
        failures.push(`${page}: боковая панель дублируется на вкладке QM`);
      await tab.locator(".qm-survivor").first().click();
      if ((await tab.locator(".qm-coverage tbody tr.is-active").count()) !== 1)
        failures.push(`${page}: выбор простой импликанты не подсвечивает строку таблицы`);
      await tab.locator(".qm-logic summary").click();
      if ((await tab.locator(".qm-logic[open] .qm-expression").count()) !== 1)
        failures.push(`${page}: детали Петрика не раскрываются`);
      await tab.getByRole("button", { name: "Карта", exact: true }).click();
      if ((await tab.locator(".workbench-side").count()) !== 1)
        failures.push(`${page}: боковая панель не вернулась на вкладке карты`);
      await tab.locator(".sample-picker-control .preset-picker-button").click();
      await tab.waitForSelector(".preset-picker-card");
      await tab.locator(".preset-picker-card").filter({ hasText: "сегмент A" }).first().click();
      await tab.waitForTimeout(160);
      if ((await tab.locator(".kmap-cell").count()) !== 16)
        failures.push(`${page}: карта segA на 4 переменные не построена`);
      await tab.getByRole("button", { name: "Куб", exact: true }).click();
      await tab.waitForSelector(".cube-canvas");
      await tab.getByRole("button", { name: "Карта", exact: true }).click();
      await tab.getByRole("button", { name: "КНФ", exact: true }).click();
      await tab.waitForTimeout(100);
      if (!(await tab.locator(".formula-panel").textContent())?.includes("Минимум КНФ"))
        failures.push(`${page}: переключение на КНФ не сработало`);
      await tab.getByRole("button", { name: "ДНФ", exact: true }).click();
      await tab.locator(".sample-picker-control .preset-picker-button").click();
      await tab.waitForSelector(".preset-picker-card");
      await tab.locator(".preset-picker-card").filter({ hasText: "Σm(0,1,2,5,6,7)" }).first().click();
      await tab.waitForTimeout(130);
      if ((await tab.locator(".solution-tab").count()) !== 2) failures.push(`${page}: у sum3 не два варианта минимума`);
      await tab.locator(".solution-tab").nth(1).click();
      await tab.waitForTimeout(80);
      if (!(await tab.locator(".solution-tab.active").textContent())?.includes("Вариант 2"))
        failures.push(`${page}: второй вариант не активен`);
      if ((await tab.locator(".prime-status").filter({ hasText: "в другом варианте" }).count()) < 1)
        failures.push(`${page}: альтернативные импликанты не отмечены`);
      const longCell = tab.locator(".kmap-cell").nth(1);
      await longCell.dispatchEvent("pointerdown", {
        pointerId: 7,
        pointerType: "touch",
        button: 0,
        clientX: 40,
        clientY: 40,
      });
      await tab.waitForTimeout(520);
      await longCell.dispatchEvent("pointerup", {
        pointerId: 7,
        pointerType: "touch",
        button: 0,
        clientX: 40,
        clientY: 40,
      });
      await longCell.dispatchEvent("click", { shiftKey: false });
      await tab.waitForTimeout(60);
      if (!((await longCell.getAttribute("class")) ?? "").includes("v-x"))
        failures.push(`${page}: долгое нажатие не поставило X на клетку`);
      await longCell.click({ button: "right" });
      await tab.waitForTimeout(60);
      if (((await longCell.getAttribute("class")) ?? "").includes("v-x"))
        failures.push(`${page}: правый клик не снял X с клетки`);
      const firstCell = tab.locator(".kmap-cell").first();
      const firstBefore = (await firstCell.locator(".cell-value").textContent()) ?? "";
      await firstCell.click();
      await tab.waitForTimeout(80);
      const firstAfter = (await firstCell.locator(".cell-value").textContent()) ?? "";
      if (firstAfter === firstBefore || firstAfter === "X")
        failures.push(`${page}: обычный клик после долгого нажатия не переключил 0/1`);
      const customSampleText = (await tab.locator(".sample-picker-control .preset-picker-button").textContent()) ?? "";
      if (
        !customSampleText.includes("Выбрать готовую") ||
        (await tab.locator(".sample-picker-control .preset-picker-button.is-custom").count()) !== 1
      ) {
        failures.push(`${page}: изменение карты не перевело образец в состояние «своя»`);
      }
      await tab.locator(".sample-picker-control .preset-picker-reset").click();
      await tab.waitForTimeout(100);
      const restoredSampleText =
        (await tab.locator(".sample-picker-control .preset-picker-button").textContent()) ?? "";
      if (
        !restoredSampleText.includes("Σm(0,1,2,5,6,7)") ||
        (await tab.locator(".sample-picker-control .preset-picker-button.is-custom").count()) !== 0
      ) {
        failures.push(`${page}: сброс образца не вернул выбранный пресет`);
      }
    }

    if (page === "fol.html") {
      await tab.click('button[data-scenario="witness"]');
      const witnessVerdict = await tab.locator("#verdict").textContent();
      const witnessWhy = await tab.locator(".fol-why").last().textContent();
      if (!witnessVerdict?.includes("Истина")) failures.push(`${page}: сценарий свидетеля не дал истину`);
      if (!witnessWhy?.includes("Свидетель: x = 2")) failures.push(`${page}: свидетель не показан`);
      await tab.click('button[data-scenario="counter"]');
      const counterVerdict = await tab.locator("#verdict").textContent();
      const counterWhy = await tab.locator(".fol-why").last().textContent();
      if (!counterVerdict?.includes("Ложь")) failures.push(`${page}: сценарий контрпримера не дал ложь`);
      if (!counterWhy?.includes("Контрпример: x = 3")) failures.push(`${page}: контрпример не показан`);
      await tab.click('button[data-scenario="order"]');
      const left = await tab.locator("#order-left-status").textContent();
      const right = await tab.locator("#order-right-status").textContent();
      if (!left?.includes("Истина") || !right?.includes("Ложь"))
        failures.push(`${page}: сценарий порядка не развёл кванторы`);
      if ((await tab.locator("#r-graph svg").count()) !== 1) failures.push(`${page}: граф R не построен`);
      const folGaps = await arrowGaps(tab, "#r-graph", ".fol-gnode", ".fol-edge");
      if (!folGaps.length || folGaps.some((gap) => !(gap >= 25)))
        failures.push(`${page}: наконечники рёбер спрятаны под узлами`);
      await tab.fill("#formula-input", "P(y)");
      await tab.press("#formula-input", "Enter");
      const errorKind = await tab.locator("#formula-kind").textContent();
      if (!errorKind?.includes("ошибка")) failures.push(`${page}: свободная переменная не отмечена ошибкой`);
      await tab.fill("#formula-input", "forall x P(x)");
      await tab.press("#formula-input", "Enter");
      const customKind = await tab.locator("#formula-kind").textContent();
      if (!customKind?.includes("замкнутая")) failures.push(`${page}: формула из поля не принята`);
    }

    if (page === "bdd.html") {
      if ((await tab.locator("#scan").count()) !== 1) failures.push(`${page}: перебор порядков не показан`);
      const scanText = await tab.locator("#scan").textContent();
      if (!scanText?.includes("Перебор всех перестановок")) failures.push(`${page}: текст перебора порядков не найден`);
      const metricsText = await tab.locator("#metrics").textContent();
      if (!metricsText?.includes("моделей")) failures.push(`${page}: метрика числа моделей не показана`);
      const compareText = await tab.locator("#compare").textContent();
      if (!compareText?.includes("ширина") || !compareText.includes("моделей"))
        failures.push(`${page}: сравнение порядков не содержит ширину и модели`);
      if ((await tab.locator("#diagram .bdd-node").count()) < 1) failures.push(`${page}: диаграмма BDD пуста`);
    }

    if (page === "semantics.html") {
      if ((await tab.locator("#minimality-panel").count()) !== 1)
        failures.push(`${page}: панель минимальности не показана`);
      if ((await tab.locator("#minimality-certificate").count()) !== 1)
        failures.push(`${page}: сертификат минимальности не показан`);
      const certText = await tab.locator("#minimality-certificate").textContent();
      if (!certText || certText.trim().length < 12) failures.push(`${page}: сертификат минимальности пуст`);
      if ((await tab.locator("#comparator").count()) !== 1) failures.push(`${page}: компаратор наборов не показан`);
      if ((await tab.locator("#comparator .sem-toggle").count()) < 1)
        failures.push(`${page}: в компараторе нет переключателей переменных`);
      if ((await tab.locator(".sem-map button").count()) < 2) failures.push(`${page}: карта наборов не построена`);
      await tab.locator(".sem-map button").last().click();
      await tab.waitForTimeout(50);
      if ((await tab.locator(".sem-map button.is-probe").count()) !== 1)
        failures.push(`${page}: клик по клетке карты не выбрал набор`);
    }

    if (page === "cardinality.html") {
      const steps = await tab.locator("#hotel-steps .hotel-step").count();
      const active = await tab.locator("#hotel-steps .hotel-step.active").count();
      if (steps < 2) failures.push(`${page}: шагов ${steps}, ожидалось не меньше двух`);
      if (active !== 1) failures.push(`${page}: активных шагов ${active}`);
      const tabStyle = await tab.evaluate(() => {
        const node = document.querySelector<HTMLElement>("#tabs button.active");
        if (!node) return null;
        const style = getComputedStyle(node);
        return { color: style.color, background: style.backgroundColor };
      });
      if (!tabStyle || tabStyle.color === tabStyle.background)
        failures.push(`${page}: активная вкладка сливается с фоном`);
      await tab.click('#tabs button[data-tab="pairs"]');
      await tab.waitForTimeout(120);
      if (!(await tab.locator("#tab-pairs").isVisible())) failures.push(`${page}: вкладка пар не открылась`);
      if ((await tab.locator("#pair-grid .pair-cell").count()) !== 10)
        failures.push(`${page}: окно пар должно содержать 10 клеток`);
      if ((await tab.locator("#pair-ribbon .pair-ribbon-item").count()) !== 10)
        failures.push(`${page}: лента комнат пар неполна`);
      await tab.fill("#pair-room-input", "11");
      await tab.click("#pair-room-check");
      await tab.waitForTimeout(100);
      const pairProbe = await tab.locator("#pair-probe").textContent();
      if (!pairProbe?.includes("B0") || !pairProbe.includes("5"))
        failures.push(`${page}: разбор комнаты 11 не сошёлся к B0·5`);
    }

    if (page === "encodings.html") {
      const initialVerdict = await tab.locator("#verdict").textContent();
      if (!initialVerdict?.includes("SAT")) failures.push("encodings: стартовая раскраска не решена");
      if ((await tab.locator("#solution svg").count()) !== 1) failures.push("encodings: нет рисунка раскраски");
      const encClause = tab.locator(".enc-clause-btn").first();
      await encClause.click();
      await tab.waitForTimeout(100);
      if ((await tab.locator("#inspector").count()) !== 1) failures.push("encodings: инспектор клаузы не открылся");
      if ((await tab.locator(".is-inspected").count()) < 1) failures.push("encodings: клауза не подсветила объект");
      await encClause.click();
      await tab.waitForTimeout(60);
      const encMore = tab.locator(".enc-more").first();
      if ((await encMore.count()) > 0) {
        await encMore.click();
        await tab.waitForSelector(".modal-panel");
        const encModal = await tab.locator(".modal-body").textContent();
        if (!encModal?.includes("Принцип ограничения")) failures.push("encodings: в модалке нет принципа ограничения");
        if ((await tab.locator(".modal-body .enc-clause").count()) <= 6)
          failures.push("encodings: модалка не показала все клаузы");
        await tab.getByRole("button", { name: "Закрыть" }).click();
        await tab.waitForTimeout(80);
        if (await tab.locator(".modal-panel").count()) failures.push("encodings: модалка не закрылась");
      }
      await tab.selectOption("#preset", "c5");
      await tab.click('#editor button[data-param="color-k"][data-value="2"]');
      await tab.waitForTimeout(150);
      await tab.click("#solve");
      await tab.waitForTimeout(300);
      const odd = await tab.locator("#solution .callout").textContent();
      if (!odd?.includes("Нечётный цикл")) failures.push("encodings: нет сертификата нечётного цикла");
      for (const mode of ["color", "hamilton", "automaton", "tree", "formula", "circuit", "graph", "miter"]) {
        await tab.click(`#modes button[data-mode="${mode}"]`);
        await tab.waitForTimeout(150);
        const bad = await tab.locator("mathwright-formula[data-error]").count();
        if (bad) failures.push(`encodings: ${mode}: Mathwright errors ${bad}`);
      }
      await tab.click('#modes button[data-mode="automaton"]');
      await tab.waitForTimeout(250);
      const dfaTransitionCells = await tab
        .locator(".enc-table")
        .first()
        .locator("tbody tr")
        .first()
        .locator("td")
        .allTextContents();
      if (
        dfaTransitionCells.length < 3 ||
        !dfaTransitionCells[1]?.trim().startsWith("q") ||
        !dfaTransitionCells[2]?.trim().startsWith("q")
      )
        failures.push("encodings: таблица переходов ДКА без q-префиксов");
      await tab.click('#modes button[data-mode="formula"]');
      await tab.waitForTimeout(300);
      const encReference = await tab.locator(".enc-reference").first().textContent();
      if (!encReference?.includes("Эталон")) failures.push("encodings: эталон пресета не показан");
      if (!encReference?.includes("эталонных вариантов"))
        failures.push("encodings: эталон не поясняет возможное отличие от модели");
      const encFormulaVerdict = await tab.locator("#verdict").textContent();
      if (!encFormulaVerdict?.includes("SAT")) failures.push("encodings: формула-дерево не решена");
      const truthCell = tab.locator('#editor button[data-action="truth"][data-row="0"]');
      if ((await truthCell.count()) !== 1) {
        failures.push("encodings: нет клетки таблицы истинности");
      } else {
        const truthBefore = (await truthCell.textContent())?.trim();
        await truthCell.click();
        const truthAfterClick = (await truthCell.textContent())?.trim();
        if (truthBefore === "1" ? truthAfterClick !== "0" : truthAfterClick !== "1")
          failures.push("encodings: обычный клик по f не переключает 0/1");
        await tab.keyboard.down("Shift");
        await truthCell.click();
        await tab.keyboard.up("Shift");
        if ((await truthCell.textContent())?.trim() !== "?") failures.push("encodings: Shift+клик по f не ставит ?");
        await truthCell.click();
        if ((await truthCell.textContent())?.trim() !== "0") failures.push("encodings: обычный клик не снимает ?");
        await truthCell.hover();
        await tab.mouse.down();
        await tab.waitForTimeout(600);
        await tab.mouse.up();
        if ((await truthCell.textContent())?.trim() !== "?")
          failures.push("encodings: долгое нажатие по f не ставит ?");
        await truthCell.click();
      }
      await tab.selectOption("#preset", "parity-tight");
      await tab.waitForTimeout(350);
      const tightVerdict = await tab.locator("#verdict").textContent();
      if (!tightVerdict?.includes("UNSAT")) failures.push("encodings: UNSAT-пресет формулы не невыполним");
      if ((await tab.locator(".enc-reference").getAttribute("data-reference")) !== "unsat")
        failures.push("encodings: панель эталона не отметила UNSAT-пресет");
      const tightReason = (await tab.locator("#solution .callout").textContent()) ?? "";
      if (!tightReason.includes("существенно зависит")) failures.push("encodings: UNSAT формулы без внятной причины");
      await tab.click('#modes button[data-mode="graph"]');
      await tab.waitForTimeout(100);
      await tab.click("#solve");
      await tab.waitForTimeout(300);
      const graphVerdict = await tab.locator("#verdict").textContent();
      if (!graphVerdict?.includes("SAT")) failures.push("encodings: граф по степеням не построен");
      if ((await tab.locator(".enc-edge-list .enc-degree-chip").count()) < 1)
        failures.push("encodings: в графе не показаны рёбра");
      const graphEdgesText = (await tab.locator(".enc-edge-list").textContent()) ?? "";
      if (!graphEdgesText.includes("v1")) failures.push("encodings: рёбра графа не подписаны вершинами");
      await tab.selectOption("#preset", "k4");
      await tab.waitForTimeout(300);
      const mantel = await tab.locator("#solution .callout").textContent();
      if (!mantel?.includes("Мантель")) failures.push("encodings: нет границы Мантеля");
      await tab.click('#modes button[data-mode="miter"]');
      await tab.waitForTimeout(300);
      if ((await tab.locator(".enc-miter-diagram-svg").count()) !== 1) failures.push("encodings: нет схемы митера");
      if ((await tab.locator(".enc-ms-gate-box").count()) < 2) failures.push("encodings: нет вентильных схем A и B");
      if ((await tab.locator(".enc-ms-lut-chip").count()) !== 0)
        failures.push("encodings: у пресета неожиданно показан LUT");
      await tab.selectOption('select[data-action="miter-gate-type"][data-side="left"][data-gate="0"]', "AND");
      await tab.waitForTimeout(120);
      await tab.click("#solve");
      await tab.waitForTimeout(350);
      if ((await tab.locator(".enc-ms-lut-chip").count()) !== 2)
        failures.push("encodings: у своей схемы не показан LUT");
      await tab.selectOption("#preset", "half-adder");
      await tab.waitForTimeout(350);
      const halfAdderOption = (await tab.locator('#preset option[value="half-adder"]').textContent()) ?? "";
      if (!halfAdderOption.includes("2 вых.") || !halfAdderOption.includes("7 вент."))
        failures.push("encodings: подпись пресета полусумматора не показывает выходы и вентили");
      const multiVerdict = await tab.locator("#verdict").textContent();
      if (!multiVerdict?.includes("UNSAT")) failures.push("encodings: двухвыходной митер полусумматора не невыполним");
      const multiDiagram = (await tab.locator(".enc-miter-diagram-svg").textContent()) ?? "";
      if (!multiDiagram.includes("OR-дерево")) failures.push("encodings: в двухвыходном митере нет OR-дерева");
      const multiTable = (await tab.locator(".enc-miter-table thead").textContent()) ?? "";
      if (!multiTable.includes("m")) failures.push("encodings: в таблице митера нет выхода m");
      await tab.selectOption("#preset", "half-adder-carry");
      await tab.waitForTimeout(350);
      const carryVerdict = await tab.locator("#verdict").textContent();
      if (!carryVerdict?.includes("SAT"))
        failures.push("encodings: митер с ошибкой в переносе не нашёл различающий вход");
      const carryWitness = (await tab.locator(".enc-miter-witness-out").textContent()) ?? "";
      if (!carryWitness.includes("A = 10") || !carryWitness.includes("B = 11"))
        failures.push("encodings: свидетель переноса не показал расхождение только в одном выходе");
    }

    if (page === "sat.html") {
      await tab.waitForTimeout(500);
      const initialDpll = await tab.locator(".sat-solver.dpll .sat-pill").textContent();
      if (!initialDpll?.includes("SAT")) failures.push("sat: стартовое ограничение не решено");
      if ((await tab.locator(".sat-bit").count()) !== 5) failures.push("sat: нет пяти входных битов");
      if ((await tab.locator("#encodings button.sat-enc-card").count()) !== 4)
        failures.push("sat: нет четырёх кодировок");
      if ((await tab.locator(".sat-pipe-stage").count()) !== 5) failures.push("sat: конвейер не из пяти шагов");
      if ((await tab.locator("#cost-ledger .sat-cost-row").count()) < 1)
        failures.push("sat: смета стоимости кодировок не показана");
      const strategies = tab.locator("#strategy-list .sat-strategy");
      if ((await strategies.count()) !== 3) failures.push("sat: нет трёх стратегий DPLL");
      const indexStrategy = tab.locator('#strategy-list .sat-strategy[data-strategy="index"]');
      await indexStrategy.click();
      await tab.waitForTimeout(120);
      if ((await indexStrategy.getAttribute("aria-pressed")) !== "true")
        failures.push("sat: выбор стратегии не переключил DPLL");
      await tab.locator('#strategy-list .sat-strategy[data-strategy="jeroslow"]').click();
      await tab.waitForTimeout(80);
      const satMore = tab.locator(".sat-more").first();
      if ((await satMore.count()) > 0) {
        await satMore.click();
        await tab.waitForSelector(".modal-panel");
        const satModal = await tab.locator(".modal-body").textContent();
        if (!satModal?.includes("Принцип ограничения")) failures.push("sat: в модалке нет принципа ограничения");
        if ((await tab.locator(".modal-body .sat-clause").count()) <= 8)
          failures.push("sat: модалка не показала все клаузы");
        await tab.getByRole("button", { name: "Закрыть" }).click();
        await tab.waitForTimeout(80);
        if (await tab.locator(".modal-panel").count()) failures.push("sat: модалка не закрылась");
      }

      await tab.click('#scenarios button[data-scenario="pigeon"]');
      await tab.waitForTimeout(700);
      const pigeonDpll = await tab.locator(".sat-solver.dpll .sat-pill").textContent();
      const pigeonWalk = await tab.locator(".sat-solver.walksat .sat-pill").textContent();
      if (!pigeonDpll?.includes("UNSAT")) failures.push("sat: голубятни не UNSAT");
      if (!pigeonWalk?.includes("не нашёл")) failures.push("sat: WalkSAT не отличается от полного солвера");
      if ((await tab.locator(".sat-pigeon-cell").count()) !== 6) failures.push("sat: голубятни не нарисованы");
      const pigeonVerdict = await tab.locator(".sat-verdict .callout").last().textContent();
      if (!pigeonVerdict?.includes("Дирихле")) failures.push("sat: нет причины UNSAT по Дирихле");

      await tab.click('#scenarios button[data-scenario="color"]');
      await tab.waitForTimeout(700);
      if ((await tab.locator(".sat-graph-node").count()) !== 5) failures.push("sat: граф C5 не нарисован");
      const colorDpll = await tab.locator(".sat-solver.dpll .sat-pill").textContent();
      if (!colorDpll?.includes("SAT")) failures.push("sat: C5 × 3 не решён");

      await tab.click('#scenarios button[data-scenario="queens"]');
      await tab.waitForTimeout(900);
      if ((await tab.locator(".sat-board-cell").count()) !== 16) failures.push("sat: доска 4 × 4 не нарисована");
      if ((await tab.locator(".sat-board-cell.is-queen").count()) !== 4) failures.push("sat: не четыре ферзя");

      await tab.click('#scenarios button[data-scenario="random"]');
      await tab.waitForTimeout(900);
      if ((await tab.locator("#encodings button.sat-enc-card").count()) !== 0)
        failures.push("sat: у 3-SAT остались карточки кодировок");
      const randomDpll = await tab.locator(".sat-solver.dpll .sat-pill").textContent();
      if (!randomDpll?.includes("SAT")) failures.push("sat: случайная 3-SAT не решена");

      await tab.click('#scenarios button[data-scenario="constraint"]');
      await tab.waitForTimeout(700);
      await tab.locator("#encodings button.sat-enc-card").filter({ hasText: "BDD" }).click();
      await tab.waitForTimeout(500);
      const bddRule = await tab.locator(".sat-group-rule").filter({ hasText: "BDD" }).count();
      if (bddRule < 1) failures.push("sat: выбор BDD не отразился в правиле");
      for (let index = 0; index < 5; index++) {
        await tab.locator(".sat-bit").nth(index).click();
      }
      const manual = await tab.locator(".sat-instance-panel .callout").last().textContent();
      if (!manual?.includes("нарушает")) failures.push("sat: нарушение at-most-k не показано");
    }

    if (page === "relations.html") {
      if ((await tab.locator("#witnesses .rel-witness").count()) < 1)
        failures.push(`${page}: нет свидетелей нарушенных свойств`);
      await tab.locator(".rel-witness").first().click();
      await tab.waitForTimeout(60);
      if ((await tab.locator(".rel-witness.is-active, .rel-witness.active").count()) < 1)
        failures.push(`${page}: свидетель не подсвечен`);
      await tab.click("#clear");
      await tab.click("[data-closure=reflexive]");
      const delta = await tab.locator("#closure-delta").textContent();
      if (!delta?.includes("добавлено")) failures.push(`${page}: замыкание не показало добавку`);

      await tab.click("#clear");
      for (const pair of ["1,2", "2,3", "3,4"]) {
        const [a, b] = pair.split(",");
        await tab.click(`#matrix button[aria-label="пара (${a},${b})"]`);
      }
      await tab.click("#transitive-steps");
      if (await tab.locator("#closure-stepper").isHidden()) failures.push(`${page}: шаги замыкания не открылись`);
      await tab.click("#step-next");
      const added = await tab.locator("#matrix button.added").count();
      if (added < 1) failures.push(`${page}: шаг замыкания не подсветил пары`);
      await tab.click("#step-end");
      if (!(await tab.locator("#step-next").isDisabled())) failures.push(`${page}: шаги не дошли до конца`);
      await tab.click("#step-exit");

      const relationGaps = await arrowGaps(tab, "#graph", ".graph-node", ".rel-edge");
      if (!relationGaps.length || relationGaps.some((gap) => !(gap >= 25)))
        failures.push(`${page}: наконечники рёбер графа спрятаны под узлами`);
    }

    if (page === "order.html") {
      const cert = await tab.locator("#dilworth-certificate").textContent();
      if (!cert?.includes("оптимум") || !cert?.includes("|M|"))
        failures.push(`${page}: сертификат Дилуорса не показан`);
      await tab.click("#identity");
      for (const pair of ["1,4", "2,3"]) {
        const [a, b] = pair.split(",");
        await tab.click(`#matrix button[aria-label="(${a},${b})"]`);
      }
      const crossed = await tab.evaluate(() => {
        const paths = Array.from(document.querySelectorAll<SVGPathElement>(".ord-edge"));
        const point = (path: SVGPathElement, end: boolean) => {
          const length = path.getTotalLength();
          const at = path.getPointAtLength(end ? length : 0);
          return { x: at.x, y: at.y };
        };
        const a = paths.find((path) => path.dataset.from === "1");
        const b = paths.find((path) => path.dataset.from === "2");
        if (!a || !b) return true;
        const a1 = point(a, false);
        const a2 = point(a, true);
        const b1 = point(b, false);
        const b2 = point(b, true);
        return (a1.x - b1.x) * (a2.x - b2.x) < 0;
      });
      if (crossed) failures.push(`${page}: рёбра Хассе пересеклись`);
      await tab.click("#subset button");
      const selected = await tab.locator("#hasse .selected").count();
      if (selected < 1) failures.push(`${page}: подмножество не подсветилось на диаграмме`);
      await tab.click("#divisors");
      await tab.waitForTimeout(60);
      await tab.locator("#duality-grid thead th").nth(1).hover();
      await tab.waitForTimeout(80);
      const dimmedByLevel = await tab
        .locator("#hasse .graph-node-circle")
        .evaluateAll((nodes) => nodes.filter((node) => Number(node.style.opacity || "1") < 0.5).length);
      if (dimmedByLevel === 0) failures.push(`${page}: наведение на заголовок уровня не подсветило Хассе`);
      await tab.mouse.move(0, 0);
      await tab.locator("#duality-grid tbody th").first().focus();
      await tab.waitForTimeout(80);
      const dimmedByChain = await tab
        .locator("#hasse .graph-node-circle")
        .evaluateAll((nodes) => nodes.filter((node) => Number(node.style.opacity || "1") < 0.5).length);
      if (dimmedByChain === 0) failures.push(`${page}: фокус на строке цепи не подсветил Хассе`);
      await tab
        .locator("#duality-grid tbody th")
        .first()
        .evaluate((element) => element.blur());
      const setSubset = async (wanted: number[]) => {
        for (const value of [1, 2, 3, 4]) {
          const button = tab.locator(`#subset button[data-focus-key="ord-sub-${value}"]`);
          const pressed = (await button.getAttribute("aria-pressed")) === "true";
          if (pressed !== wanted.includes(value)) await button.click();
        }
      };
      await setSubset([4]);
      await tab.waitForTimeout(80);
      const boundsFour = (await tab.locator("#bounds").textContent()) ?? "";
      if (!boundsFour.includes("Наибольшая нижняя граница: 4.")) failures.push(`${page}: для S={4} в D4 неверна НКГ`);
      await setSubset([1, 2]);
      await tab.waitForTimeout(80);
      const boundsTwo = (await tab.locator("#bounds").textContent()) ?? "";
      if (!boundsTwo.includes("Наименьшая верхняя граница: 2.")) failures.push(`${page}: для S={1,2} в D4 неверна НВГ`);
    }

    const solvedChallenge = tab.locator(".lab-challenge");
    if (page !== "hamming.html" && (await solvedChallenge.count()) === 1) {
      if ((await solvedChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1) {
        const answer = challengeAnswers[page];
        if (answer) {
          const input = solvedChallenge.locator("input");
          await input.fill("неверный ответ");
          await solvedChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
          await waitForFormulas(tab);
          if ((await solvedChallenge.locator(".lab-challenge-feedback.is-bad").count()) !== 1)
            failures.push(`${page}: неверный ответ мини-вызова не отмечен`);
          if ((await solvedChallenge.locator(".lab-challenge-feedback mathwright-formula").count()) < 1)
            failures.push(`${page}: подсказка мини-вызова не отрендерила математику`);
          await input.fill(answer);
          await solvedChallenge.getByRole("button", { name: "Проверить", exact: true }).click();
          await waitForFormulas(tab);
        }
      }
      if ((await solvedChallenge.locator(".lab-challenge-feedback.is-ok").count()) !== 1)
        failures.push(`${page}: мини-вызов не решён к концу прохода`);
      if ((await solvedChallenge.locator(".lab-challenge-solution mathwright-formula").count()) < 1)
        failures.push(`${page}: математика решения мини-вызова не отрендерена`);
      if (
        page === "computation.html" &&
        (await solvedChallenge.locator(".lab-challenge-solution .graph-node").count()) !== 3
      )
        failures.push(`${page}: в решении мини-вызова нет диаграммы минимального ДКА`);
      if ((await solvedChallenge.locator("mathwright-formula[data-error]").count()) > 0)
        failures.push(`${page}: в мини-вызове есть ошибка Mathwright`);
    }

    await waitForFormulas(tab);
    const lateFormulaErrors = await tab.locator("mathwright-formula[data-error]").count();
    if (lateFormulaErrors > 0) failures.push(`${page}: ошибки Mathwright после сценария: ${lateFormulaErrors}`);
    const lateDisplayErrors = await tab.evaluate(
      () =>
        Array.from(document.querySelectorAll<HTMLElement>("mathwright-formula")).filter((node) => {
          const value = node.getAttribute("display");
          return value !== null && value !== "";
        }).length,
    );
    if (lateDisplayErrors > 0) failures.push(`${page}: некорректный display после сценария: ${lateDisplayErrors}`);

    const beforeTheme = await tab.evaluate(() => document.documentElement.dataset.theme);
    await tab.click("#theme");
    const afterTheme = await tab.evaluate(() => document.documentElement.dataset.theme);
    if (beforeTheme === afterTheme) failures.push(`${page}: переключатель темы не сработал`);

    if (errors.length) failures.push(`${page}: ошибки консоли: ${errors.slice(0, 3).join(" | ")}`);
    rows.push(
      `${page.padEnd(22)} ${state.buttons.toString().padStart(3)} кнопок  ${state.main.toString().padStart(5)} символов`,
    );
  } catch (error) {
    failures.push(`${page}: ${String(error)}`);
  } finally {
    await tab.close();
  }
}

for (const page of pages) {
  const tab = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await tab.goto(`${baseUrl}/${page}`);
    await tab.waitForTimeout(150);
    await waitForFormulas(tab);
    const overflow = await tab.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth - root.clientWidth;
    });
    if (overflow > 1) failures.push(`${page}: горизонтальное переполнение на 390px (${overflow}px)`);
    const glyphDisplay = await tab
      .locator(".facet-glyph")
      .first()
      .evaluate((node) => getComputedStyle(node).display)
      .catch(() => "none");
    if (glyphDisplay !== "none") failures.push(`${page}: символ бейджа виден на 390px`);
    const tinyTargets = await tab.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("button, a, select, input, [role='button']"))
        .filter((node) => {
          const style = getComputedStyle(node);
          const rect = node.getBoundingClientRect();
          return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
        })
        .filter((node) => {
          const style = getComputedStyle(node);
          if (
            (node instanceof SVGPathElement || node instanceof SVGLineElement) &&
            style.pointerEvents.includes("stroke") &&
            (Number.parseFloat(style.strokeWidth) || 0) >= 12
          ) {
            return false;
          }
          const rect = node.getBoundingClientRect();
          return rect.width < 24 || rect.height < 24;
        })
        .map(
          (node) =>
            `${node.tagName}:${(node.getAttribute("aria-label") || node.textContent || "").trim().slice(0, 20)}`,
        ),
    );
    if (tinyTargets.length) failures.push(`${page}: цели меньше 24px: ${tinyTargets.slice(0, 5).join(", ")}`);
    const checkStateOverflow = async (label: string): Promise<void> => {
      await waitForFormulas(tab);
      const extra = await tab.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (extra > 1) failures.push(`${page}: переполнение на 390px в состоянии «${label}» (${extra}px)`);
    };
    const activateState = async (target: Locator, label: string, wait = 60): Promise<void> => {
      const count = await target.count();
      if (count === 0) {
        failures.push(`${page}: не найден переключатель состояния «${label}»`);
        return;
      }
      await target
        .first()
        .click({ timeout: 1500 })
        .catch(() => {});
      await tab.waitForTimeout(wait);
      await checkStateOverflow(label);
    };
    if (page === "rsa.html") {
      await activateState(tab.locator("[role='tab']").filter({ hasText: "Диффи" }), "Диффи — Хеллман");
    }
    if (page === "computation.html") {
      await activateState(tab.getByRole("button", { name: "НКА и ε", exact: true }), "НКА и ε");
      await activateState(tab.getByRole("button", { name: "Неразрешимость", exact: true }), "Неразрешимость");
    }
    if (page === "hamming.html") {
      await activateState(tab.getByRole("button", { name: "(8,4,4)", exact: true }), "расширенный код");
      await activateState(tab.getByRole("tab", { name: "Матрицы H и G", exact: true }), "матрицы");
      await activateState(tab.getByRole("button", { name: "Данные сначала", exact: true }), "систематический порядок");
      await activateState(tab.getByRole("tab", { name: "Кодовые слова", exact: true }), "кодовые слова");
      await activateState(
        tab.getByRole("tab", { name: "Стандартное расположение", exact: true }),
        "стандартное расположение",
      );
    }
    if (page === "reed-muller.html") {
      await activateState(tab.getByRole("tab", { name: "Семейство RM(r,m)", exact: true }), "семейство RM(r,m)");
    }
    if (page === "encodings.html") {
      for (const name of ["Цикл", "Автомат", "Дерево решений", "Формула", "Схема", "Граф", "Митер"]) {
        await activateState(tab.getByRole("button", { name, exact: true }), name, 40);
      }
    }
    if (page === "combinatorics.html") {
      await activateState(tab.locator(".tw-cell").nth(3), "орбиты неразличимых шаров");
    }
    if (page === "inclusion-exclusion.html") {
      await tab.locator(".ie-preset-control select").selectOption("surjections");
      await tab.waitForTimeout(80);
      await checkStateOverflow("сюръекции");
    }
    if (page === "generating-functions.html") {
      await tab.locator("#gf-preset").selectOption("binomial");
      await tab.waitForTimeout(80);
      await checkStateOverflow("биномиальные");
      await activateState(tab.getByRole("tab", { name: "Комбинаторные семейства", exact: true }), "семейства");
      await activateState(tab.getByRole("button", { name: "Монета 6", exact: true }), "монета 6");
    }
    if (page === "graph-traversal.html") {
      await activateState(tab.getByRole("button", { name: "DFS · рекурсия", exact: true }), "DFS");
      await activateState(tab.getByRole("button", { name: "По шагам", exact: true }), "обход по шагам");
    }
    if (page === "bridges.html") {
      await activateState(tab.getByRole("button", { name: "По шагам", exact: true }), "мосты по шагам");
      await activateState(tab.locator(".br-removal-chip").first(), "выемка");
    }
    if (page === "latches.html") {
      await activateState(tab.getByRole("button", { name: "D-триггер", exact: true }), "D-триггер");
      await activateState(tab.locator(".seq-bit").first(), "правка входа");
    }
    if (page === "circuit.html") {
      await activateState(tab.getByRole("button", { name: "AND", exact: true }), "добавление AND");
      await activateState(tab.locator(".seq-bit").first(), "правка входа");
    }
    if (page === "functions.html") {
      await activateState(tab.getByRole("tab", { name: "Ядро", exact: true }), "ядро функции");
      await activateState(tab.getByRole("tab", { name: "Образ и прообраз", exact: true }), "образ и прообраз");
      await activateState(tab.getByRole("button", { name: "Сузить кодомен до образа", exact: true }), "кодомен сужен");
    }
    if (page === "boolean-functions.html") {
      await activateState(tab.locator('#arity button[data-value="4"]'), "4 переменные");
      await activateState(tab.getByRole("tab", { name: "Куб и карта", exact: true }), "куб 4 переменных");
      const cubeFit = await tab.evaluate(() => {
        const svg = document.querySelector(".hc4-svg");
        const wrap = document.querySelector("#cube");
        const nodes = [...document.querySelectorAll(".hc4-node")];
        if (!svg || !wrap || nodes.length !== 16) return { ok: false, reason: "нет гиперкуба" };
        const sr = svg.getBoundingClientRect();
        const wr = wrap.getBoundingClientRect();
        if (sr.width > wr.width + 1)
          return { ok: false, reason: `SVG шире панели (${Math.round(sr.width)} > ${Math.round(wr.width)})` };
        for (const node of nodes) {
          const r = node.getBoundingClientRect();
          if (r.left < sr.left - 0.5 || r.right > sr.right + 0.5) {
            return { ok: false, reason: `вершина ${node.getAttribute("data-m")} обрезана` };
          }
        }
        return { ok: true, reason: "" };
      });
      if (!cubeFit.ok) failures.push(`${page} (390px): гиперкуб не помещается — ${cubeFit.reason}`);
    }
    if (page === "minimization.html") {
      for (const name of ["Таблица", "Куб"]) {
        await activateState(tab.getByRole("button", { name, exact: true }), name, 50);
      }
      await activateState(tab.getByRole("button", { name: "Квайн — МакКласки", exact: true }), "Квайн — МакКласки", 50);
      if ((await tab.locator(".qm-view").count()) !== 1) failures.push(`${page} (390px): вкладка QM не открылась`);
      await checkStateOverflow("Квайн — МакКласки");
    }
    if (page === "sat.html") {
      await activateState(tab.getByText("2-SAT: граф импликаций", { exact: true }), "2-SAT");
    }
    if (page === "regular-expressions.html") {
      await tab.locator("#regex-preset").selectOption("all-words");
      await tab.waitForTimeout(80);
      await checkStateOverflow("все слова");
      await activateState(tab.getByRole("button", { name: "ДКА до минимизации", exact: true }), "ДКА до минимизации");
    }
  } catch (error) {
    failures.push(`${page} (390px): ${String(error)}`);
  } finally {
    await tab.close();
  }
}

const wide = await browser.newPage({ viewport: { width: 1440, height: 900 } });
try {
  await wide.goto(`${baseUrl}/index.html`);
  await wide.waitForTimeout(150);
  const collision = await wide.evaluate(() => {
    const heading = document.querySelector("h1");
    const poster = document.querySelector(".hero-poster");
    if (!heading || !poster) return true;
    const range = document.createRange();
    range.selectNodeContents(heading);
    return range.getBoundingClientRect().right > poster.getBoundingClientRect().left;
  });
  if (collision) failures.push("index.html: заголовок заходит на постер на 1440px");
} finally {
  await wide.close();
}

const progressTab = await browser.newPage({ viewport: { width: 1280, height: 900 } });
try {
  await progressTab.goto(`${baseUrl}/order.html`);
  await progressTab.waitForSelector(".lab-challenge");
  await progressTab.locator(".lab-challenge input").fill("3");
  await progressTab.locator('.lab-challenge button[type="submit"]').click();
  await progressTab.waitForTimeout(150);
  await progressTab.goto(`${baseUrl}/index.html`);
  await progressTab.waitForSelector("#hub-progress");
  const count = (await progressTab.locator("#hub-progress-count").textContent())?.trim();
  if (count !== `1 / ${expectedLabs}`)
    failures.push(`index.html: прогресс мини-задач после решения ${count}, ожидалось 1 / ${expectedLabs}`);
  if ((await progressTab.locator(".lab-card.is-solved").count()) !== 1)
    failures.push(
      `index.html: карточек с решённой мини-задачей ${await progressTab.locator(".lab-card.is-solved").count()}, ожидалась 1`,
    );
  await progressTab.goto(`${baseUrl}/order.html`);
  await progressTab.waitForSelector(".lab-meta .pill.solved");
} catch (error) {
  failures.push(`progress: ${String(error)}`);
} finally {
  await progressTab.close();
}

await browser.close();
await server.stop(true);

console.log(rows.join("\n"));
if (failures.length) {
  console.error("\nПровалы:");
  for (const failure of failures) console.error("  " + failure);
  process.exit(1);
}
console.log(`\nsmoke: ${pages.length} страниц без ошибок`);
