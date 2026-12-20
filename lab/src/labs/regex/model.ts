/* Presets and display helpers for the regular-expressions lab. */

export interface RegexPreset {
  id: string;
  label: string;
  source: string;
  description: string;
  sampleWords: string[];
}

export const DEFAULT_REGEX_PRESET = "ends-abb";

export const REGEX_PRESETS: RegexPreset[] = [
  {
    id: "ends-abb",
    label: "Оканчивается на abb",
    source: "(a|b)*abb",
    description:
      "Слова над {a, b}, последние три буквы которых равны abb. ДКА после подмножеств содержит лишнее состояние, минимизация его убирает.",
    sampleWords: ["abb", "aabb", "babb", "ab"],
  },
  {
    id: "all-words",
    label: "Все слова (a|b)*",
    source: "(a|b)*",
    description:
      "Любое слово над {a, b}, включая пустое. Подмножества дают несколько состояний, а минимальный ДКА состоит из одного принимающего.",
    sampleWords: ["", "a", "abab", "b"],
  },
  {
    id: "a-star-b-star",
    label: "Сначала a, потом b: a*b*",
    source: "a*b*",
    description: "Слова вида a^n b^m: ни одна буква a не стоит после b.",
    sampleWords: ["", "aa", "aabbb", "ba"],
  },
  {
    id: "ab-ba-blocks",
    label: "Блоки ab и ba: (ab|ba)*",
    source: "(ab|ba)*",
    description: "Слово склеено из блоков ab и ba; длина всегда чётна.",
    sampleWords: ["", "ab", "abba", "aba"],
  },
  {
    id: "starts-a-ends-b",
    label: "Начинается с a, кончается на b",
    source: "a(a|b)*b",
    description: "Первая буква a, последняя b; длина слова не меньше двух.",
    sampleWords: ["ab", "aab", "abab", "b"],
  },
  {
    id: "third-from-end",
    label: "Третий с конца — a",
    source: "(a|b)*a(a|b)(a|b)",
    description: "Третья с конца буква обязана быть a; две последние произвольны.",
    sampleWords: ["aaa", "aba", "ab", "baa"],
  },
];

export function presetById(id: string): RegexPreset | undefined {
  return REGEX_PRESETS.find((preset) => preset.id === id);
}
