/* Mathwright bridge: render formulas and upgrade [data-tex] nodes. */

import { el } from "./dom";
import { MATH_FONT_URL, TEXT_FONT_URL } from "./math-font";

function formula(tex: string, display: boolean): HTMLElement {
  return el("mathwright-formula", {
    source: tex,
    "font-url": MATH_FONT_URL,
    "text-font-url": TEXT_FONT_URL,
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
