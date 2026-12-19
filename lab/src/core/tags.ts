/* Facet metadata for the three-badge lab passport: object, lever, check. */

export const FACETS = [
  { key: "object", label: "Объект", glyph: "◆", hint: "Что находится на столе" },
  { key: "lever", label: "Рычаг", glyph: "↻", hint: "Что меняет пользователь" },
  { key: "check", label: "Проверка", glyph: "✓", hint: "Что вычисляется и проверяется" },
] as const;

export type FacetKey = (typeof FACETS)[number]["key"];

export interface LabTags {
  object: string;
  lever: string;
  check: string;
}
