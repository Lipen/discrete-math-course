/* Statements lab: parse/evaluation trail and precedence diagnostics. */

import { describe, expect, test } from "bun:test";
import { parse } from "../src/domain/logic";
import { analyzeFormula, formatGrouped } from "../src/labs/statements/model";

describe("parse/evaluation trail", () => {
  test("builds tokenization, grouping, tree and evaluation stages", () => {
    const trail = analyzeFormula("A ∨ B ∧ C");
    expect(trail.normalized).toBe("A | B & C");
    expect(trail.tokens.map((token) => token.display)).toEqual(["A", "∨", "B", "∧", "C"]);
    expect(trail.tokenList).toBe("A ∨ B ∧ C");
    expect(trail.grouped).toBe("A ∨ (B ∧ C)");
    expect(trail.postfix).toBe("A B C ∧ ∨");
    expect(trail.nodeCount).toBe(5);
    expect(trail.depth).toBe(2);
    expect(trail.steps.map((step) => step.title)).toEqual([
      "Нормализация",
      "Токенизация",
      "Приоритеты",
      "Дерево разбора",
      "Вычисление",
    ]);
    expect(trail.steps[1].detail).toContain("5 токенов");
    expect(trail.evaluation.assignment).toBe("A=0, B=1, C=1");
    expect(trail.evaluation.value).toBe(1);
    expect(trail.evaluation.steps).toEqual([
      { expr: "A", value: 0 },
      { expr: "B", value: 1 },
      { expr: "C", value: 1 },
      { expr: "B ∧ C", value: 1 },
      { expr: "A ∨ (B ∧ C)", value: 1 },
    ]);
  });

  test("trail changes with the formula", () => {
    const first = analyzeFormula("A ∧ B");
    const second = analyzeFormula("A → B");
    expect(first.tokens.map((token) => token.display)).not.toEqual(second.tokens.map((token) => token.display));
    expect(first.grouped).toBe("A ∧ B");
    expect(second.grouped).toBe("A → B");
    expect(second.postfix).toBe("A B →");
    expect(second.evaluation.value).toBe(1);
    expect(second.evaluation.assignment).toBe("A=0, B=0");
  });

  test("handles constants and single variables", () => {
    const constant = analyzeFormula("⊤");
    expect(constant.tokens.map((token) => token.display)).toEqual(["⊤"]);
    expect(constant.evaluation.assignment).toBe("без переменных");
    expect(constant.evaluation.steps).toEqual([{ expr: "⊤", value: 1 }]);
    expect(constant.warnings).toEqual([]);
    expect(analyzeFormula("A").grouped).toBe("A");
  });
});

describe("precedence warnings", () => {
  test("explains A ∨ B ∧ C versus (A ∨ B) ∧ C", () => {
    const trail = analyzeFormula("A ∨ B ∧ C");
    expect(trail.warnings).toHaveLength(1);
    const warning = trail.warnings[0];
    expect(warning.kind).toBe("precedence");
    expect(warning.source).toBe("A ∨ B ∧ C");
    expect(warning.parsed).toBe("A ∨ (B ∧ C)");
    expect(warning.alternative).toBe("(A ∨ B) ∧ C");
    expect(warning.differs).toBe(true);
    expect(warning.witness).toContain("A=1, B=0, C=0");
    expect(warning.text).toContain("∧ > ∨");
    expect(warning.text).toContain("A ∨ (B ∧ C)");
    expect(warning.text).toContain("(A ∨ B) ∧ C");
    expect(warning.text).toContain("не меняется");
  });

  test("explains the reverse precedence mix", () => {
    const trail = analyzeFormula("A ∧ B ∨ C");
    expect(trail.grouped).toBe("(A ∧ B) ∨ C");
    expect(trail.warnings).toHaveLength(1);
    expect(trail.warnings[0].parsed).toBe("(A ∧ B) ∨ C");
    expect(trail.warnings[0].alternative).toBe("A ∧ (B ∨ C)");
  });

  test("explicit parentheses suppress the warning", () => {
    const explicitLeft = analyzeFormula("(A ∨ B) ∧ C");
    const explicitRight = analyzeFormula("A ∨ (B ∧ C)");
    expect(explicitLeft.warnings).toEqual([]);
    expect(explicitRight.warnings).toEqual([]);
    expect(explicitLeft.grouped).toBe("(A ∨ B) ∧ C");
    expect(explicitRight.grouped).toBe("A ∨ (B ∧ C)");
  });

  test("finds precedence mixes inside parentheses", () => {
    const trail = analyzeFormula("A → (B ∨ C ∧ D)");
    expect(trail.warnings).toHaveLength(1);
    expect(trail.warnings[0].source).toBe("B ∨ C ∧ D");
    expect(trail.warnings[0].parsed).toBe("B ∨ (C ∧ D)");
    expect(trail.warnings[0].alternative).toBe("(B ∨ C) ∧ D");
  });

  test("explains right-associative implication", () => {
    const trail = analyzeFormula("A → B → C");
    expect(trail.grouped).toBe("A → (B → C)");
    expect(trail.warnings).toHaveLength(1);
    expect(trail.warnings[0].kind).toBe("associativity");
    expect(trail.warnings[0].parsed).toBe("A → (B → C)");
    expect(trail.warnings[0].alternative).toBe("(A → B) → C");
    expect(analyzeFormula("A → (B → C)").warnings).toEqual([]);
  });

  test("formatGrouped parenthesizes binary children", () => {
    expect(formatGrouped(parse("¬(A ∧ B)"))).toBe("¬(A ∧ B)");
    expect(formatGrouped(parse("A ∨ B ∧ C"))).toBe("A ∨ (B ∧ C)");
    expect(formatGrouped(parse("(A ∨ B) ∧ C"))).toBe("(A ∨ B) ∧ C");
  });
});
