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
