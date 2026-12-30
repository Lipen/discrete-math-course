/* Shared types, labels and Svelte action for Mathwright source-sync formulas. */

import type { MathwrightFormulaSpan, MathwrightSourceRegion } from "@mathwright/wasm/element";

export type { MathwrightFormulaSpan, MathwrightSourceRegion };

const ROLE_LABELS: Record<string, string> = {
  row: "строка",
  atom: "атом",
  fraction: "дробь",
  script: "индекс",
  radical: "корень",
  delimiter: "разделитель",
  accent: "акцент",
  grid: "сетка",
  text: "текст",
  space: "пробел",
  container: "группа",
};

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

export function sourceFragment(source: string, span: MathwrightFormulaSpan | null | undefined): string {
  if (!span) return "";
  const start = Math.max(0, Math.min(source.length, span.start));
  const end = Math.max(start, Math.min(source.length, span.end));
  return source.slice(start, end).trim();
}

export function toggleSourceSync(node: Element, value: boolean) {
  node.toggleAttribute("source-sync", value);
  return {
    update(next: boolean) {
      node.toggleAttribute("source-sync", next);
    },
  };
}
