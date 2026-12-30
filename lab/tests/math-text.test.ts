/* Inline math prose keeps ordinary text intact and yields TeX segments. */

import { describe, expect, test } from "bun:test";
import { splitInlineMath } from "../src/core/math-text";

describe("inline math text", () => {
  test("splits prose and TeX segments in order", () => {
    expect(splitInlineMath("Биекция $A \\to B$: $f$ инъективно.")).toEqual([
      { kind: "text", value: "Биекция " },
      { kind: "math", value: "A \\to B" },
      { kind: "text", value: ": " },
      { kind: "math", value: "f" },
      { kind: "text", value: " инъективно." },
    ]);
  });

  test("leaves plain prose without dollar signs untouched", () => {
    expect(splitInlineMath("Простая строка")).toEqual([{ kind: "text", value: "Простая строка" }]);
  });
});
