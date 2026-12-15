/* Sets lab: expression cases and exhaustive identity check. */

import * as SetExpr from "../../domain/setexpr";

export interface SetCase {
  id: string;
  name: string;
  left: string;
  right: string;
}

export interface Row {
  pattern: SetExpr.Pattern;
  left: boolean;
  right: boolean;
  match: boolean;
}

export type CheckResult =
  | {
      ok: true;
      leftExpr: SetExpr.SetExpression;
      rightExpr: SetExpr.SetExpression;
      leftTex: string;
      rightTex: string;
      rows: Row[];
      selectedPattern: number;
      statusText: string;
      statusKind: "ok" | "bad";
    }
  | {
      ok: false;
      statusText: string;
    };

export const INITIAL_LEFT = "A \\ (B \\ C)";
export const INITIAL_RIGHT = "(A \\ B) ∪ C";

export const CASES: SetCase[] = [
  {
    id: "difference",
    name: "разность скобок",
    left: "A \\ (B \\ C)",
    right: "(A \\ B) ∪ C",
  },
  {
    id: "distributive",
    name: "дистрибутивность",
    left: "A ∩ (B ∪ C)",
    right: "(A ∩ B) ∪ (A ∩ C)",
  },
  {
    id: "symmetric",
    name: "симметрическая разность",
    left: "(A \\ B) ∪ (B \\ A)",
    right: "A △ B",
  },
  {
    id: "absorb",
    name: "поглощение",
    left: "A ∪ (A ∩ B)",
    right: "A",
  },
  {
    id: "de-morgan",
    name: "де Морган",
    left: "(A ∩ B)ᶜ",
    right: "Aᶜ ∪ Bᶜ",
  },
  {
    id: "union-difference",
    name: "объединение и разность",
    left: "(A ∪ B) \\ C",
    right: "(A \\ C) ∪ B",
  },
];

export function checkExpressions(leftInput: string, rightInput: string): CheckResult {
  try {
    const left = SetExpr.parse(leftInput);
    const right = SetExpr.parse(rightInput);
    const rows: Row[] = SetExpr.PATTERNS.map((pattern) => {
      const leftValue = SetExpr.evaluate(left, pattern.value);
      const rightValue = SetExpr.evaluate(right, pattern.value);
      return { pattern, left: leftValue, right: rightValue, match: leftValue === rightValue };
    });
    const mismatch = rows.find((row) => !row.match);
    const bad = rows.filter((row) => !row.match).length;
    return {
      ok: true,
      leftExpr: left,
      rightExpr: right,
      leftTex: SetExpr.toTex(left),
      rightTex: SetExpr.toTex(right),
      rows,
      selectedPattern: mismatch ? mismatch.pattern.index : 0,
      statusText: bad ? `Не тождество: различий ${bad} из 8.` : "Тождество: совпало 8 из 8.",
      statusKind: bad ? "bad" : "ok",
    };
  } catch (error) {
    return {
      ok: false,
      statusText: "Ошибка: " + (error instanceof Error ? error.message : String(error)),
    };
  }
}

export type ModelBit = "a" | "b" | "c";
export type ModelPresetId = "all" | "empty";

export interface ModelElement {
  label: number;
  membership: SetExpr.Membership;
}

export type ConcreteModel = ModelElement[];

export interface ModelPreset {
  id: ModelPresetId;
  name: string;
}

export interface ModelRegion {
  pattern: SetExpr.Pattern;
  elements: number[];
}

export interface ModelReport {
  leftSet: number[];
  rightSet: number[];
  leftOnly: number[];
  rightOnly: number[];
  mismatch: number[];
  equal: boolean;
  leftSubsetRight: boolean;
  rightSubsetLeft: boolean;
  regions: ModelRegion[];
}

export const MODEL_PRESETS: ModelPreset[] = [
  { id: "all", name: "все 8 типов" },
  { id: "empty", name: "пусто" },
];

function emptyMembership(): SetExpr.Membership {
  return { a: false, b: false, c: false };
}

/** Default model: element k (1..8) has the k-th membership type 000..111, one of each. */
export function buildModelPreset(id: ModelPresetId): ConcreteModel {
  return Array.from({ length: 8 }, (_, index) => {
    const membership = emptyMembership();
    if (id === "all") {
      const pattern = SetExpr.PATTERNS[index];
      membership.a = pattern.value.a;
      membership.b = pattern.value.b;
      membership.c = pattern.value.c;
    }
    return { label: index + 1, membership };
  });
}

export function patternOf(membership: SetExpr.Membership): SetExpr.Pattern {
  const index = (membership.a ? 4 : 0) | (membership.b ? 2 : 0) | (membership.c ? 1 : 0);
  return SetExpr.PATTERNS[index];
}

export function toggleModelBit(model: ConcreteModel, label: number, bit: ModelBit): ConcreteModel {
  return model.map((element) => {
    if (element.label !== label) return element;
    return {
      label: element.label,
      membership: {
        ...element.membership,
        [bit]: !element.membership[bit],
      },
    };
  });
}

export function partitionModel(model: ConcreteModel): ModelRegion[] {
  const buckets: number[][] = SetExpr.PATTERNS.map(() => []);
  for (const element of model) {
    buckets[patternOf(element.membership).index].push(element.label);
  }
  return SetExpr.PATTERNS.map((pattern, index) => ({
    pattern,
    elements: buckets[index],
  }));
}

export function inspectModel(
  model: ConcreteModel,
  left: SetExpr.SetExpression,
  right: SetExpr.SetExpression,
): ModelReport {
  const leftSet: number[] = [];
  const rightSet: number[] = [];
  const leftOnly: number[] = [];
  const rightOnly: number[] = [];
  const mismatch: number[] = [];
  const buckets: number[][] = SetExpr.PATTERNS.map(() => []);

  for (const element of model) {
    const pattern = patternOf(element.membership);
    buckets[pattern.index].push(element.label);
    const leftValue = SetExpr.evaluate(left, element.membership);
    const rightValue = SetExpr.evaluate(right, element.membership);
    if (leftValue) leftSet.push(element.label);
    if (rightValue) rightSet.push(element.label);
    if (leftValue && !rightValue) leftOnly.push(element.label);
    if (!leftValue && rightValue) rightOnly.push(element.label);
    if (leftValue !== rightValue) mismatch.push(element.label);
  }

  return {
    leftSet,
    rightSet,
    leftOnly,
    rightOnly,
    mismatch,
    equal: mismatch.length === 0,
    leftSubsetRight: leftOnly.length === 0,
    rightSubsetLeft: rightOnly.length === 0,
    regions: SetExpr.PATTERNS.map((pattern, index) => ({
      pattern,
      elements: buckets[index],
    })),
  };
}

export function formatSetTex(elements: number[]): string {
  return elements.length ? `\\{${elements.join(", ")}\\}` : "\\varnothing";
}
