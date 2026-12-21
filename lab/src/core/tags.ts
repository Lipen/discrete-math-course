/* Facet metadata for lab cards: what is on the table, what you change, what is checked. */

export const FACETS = [
  { key: "object", label: "Экспонат", glyph: "◆", hint: "Что лежит перед вами" },
  { key: "lever", label: "Управление", glyph: "↻", hint: "Что вы меняете под руками" },
  { key: "check", label: "Проверка", glyph: "✓", hint: "Что стенд считает и сверяет" },
] as const;

export type FacetKey = (typeof FACETS)[number]["key"];

export interface LabTags {
  object: string;
  lever: string;
  check: string;
}
