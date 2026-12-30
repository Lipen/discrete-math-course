/* Mathwright bridge: render formulas and upgrade [data-tex] nodes. */

import type { MathwrightEngine } from "@mathwright/wasm";
import type { MathwrightFormulaElement } from "@mathwright/wasm/element";
import { el } from "./dom";
import { TEXT_FONT_URL } from "./text-font";

export type FormulaCopyMode = "tex" | "unicodemath" | "mathml";

let exportEngine: Promise<MathwrightEngine> | null = null;

function unicodemathEngine(): Promise<MathwrightEngine> {
  exportEngine ??= (async () => {
    // Static import would load the WASM engine on every page; the UnicodeMath action is its only consumer.
    const module = await import("@mathwright/wasm");
    await module.default();
    return new module.MathwrightEngine({ cacheEntries: 4 });
  })().catch((error) => {
    exportEngine = null;
    throw error;
  });
  return exportEngine;
}

async function unicodemathFor(source: string): Promise<string | null> {
  if (!source) return null;
  try {
    const engine = await unicodemathEngine();
    return engine.exportText(source, "unicodemath", { format: "tex" }).text;
  } catch {
    return null;
  }
}

export async function formulaCopyText(
  element: MathwrightFormulaElement | null,
  source: string,
  mode: FormulaCopyMode,
): Promise<string | null> {
  if (!element) return null;
  if (mode === "tex") return element.getTeX();
  if (mode === "mathml") return element.getMathML();
  return unicodemathFor(source);
}

function formula(tex: string, display: boolean): HTMLElement {
  return el("mathwright-formula", {
    source: tex,
    "text-font-url": TEXT_FONT_URL,
    selectable: "",
    "aria-label": tex,
    display: display ? "" : undefined,
  });
}

export function renderMath(node: HTMLElement, tex: string, display = false): HTMLElement {
  node.replaceChildren(formula(tex, display));
  return node;
}

export function math(tex: string, display = false): HTMLElement {
  const node = el(display ? "div" : "span", { class: display ? "math-display" : "math-inline" });
  return renderMath(node, tex, display);
}

export function scanMath(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-tex]").forEach((node) => {
    renderMath(node, node.getAttribute("data-tex") || "", node.getAttribute("data-display") === "1");
  });
}

function wrapSelectableCopy(event: Event): void {
  const target = event.target;
  if (!(target instanceof HTMLElement) || target.tagName !== "MATHWRIGHT-FORMULA") return;
  if (!target.hasAttribute("selectable") || target.getAttribute("copy") === "unicodemath") return;
  const layer = target.shadowRoot?.querySelector<HTMLElement>(".mw-text-layer");
  const raw = layer?.textContent ?? "";
  if (!layer || !raw || raw.startsWith("$")) return;
  const delimiter = target.hasAttribute("display") ? "$$" : "$";
  layer.textContent = `${delimiter}${raw}${delimiter}`;
}

function scanWhenReady(): void {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => scanMath(document));
  } else {
    scanMath(document);
  }
}

document.addEventListener("mathwright-render", wrapSelectableCopy);
scanWhenReady();
