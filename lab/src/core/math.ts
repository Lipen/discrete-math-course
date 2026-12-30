/* Mathwright bridge: render formulas and upgrade [data-tex] nodes. */

import type { MathwrightFormulaElement } from "@mathwright/wasm/element";
import { el } from "./dom";
import { TEXT_FONT_URL } from "./text-font";

export type FormulaCopyMode = "tex" | "unicodemath" | "mathml";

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

async function unicodemathFor(source: string): Promise<string | null> {
  if (typeof document === "undefined" || !source) return null;
  const clone = document.createElement("mathwright-formula") as MathwrightFormulaElement;
  clone.setAttribute("source", source);
  clone.setAttribute("text-font-url", TEXT_FONT_URL);
  clone.setAttribute("selectable", "");
  clone.setAttribute("copy", "unicodemath");
  clone.setAttribute("aria-hidden", "true");
  clone.style.cssText =
    "position:fixed;left:-9999px;top:0;width:0;height:0;overflow:hidden;pointer-events:none;visibility:hidden";
  const { promise, resolve } = Promise.withResolvers<string | null>();
  let settled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const finish = (text: string | null) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    clone.remove();
    resolve(text);
  };
  timer = setTimeout(() => finish(null), 4000);
  clone.addEventListener(
    "mathwright-render",
    () => {
      const layer = clone.shadowRoot?.querySelector(".mw-text-layer")?.textContent ?? null;
      finish(layer);
    },
    { once: true },
  );
  clone.addEventListener("mathwright-error", () => finish(null), { once: true });
  document.body.append(clone);
  return promise;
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

function scanWhenReady(): void {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => scanMath(document));
  } else {
    scanMath(document);
  }
}

scanWhenReady();
