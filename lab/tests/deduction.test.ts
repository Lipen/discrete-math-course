/* Natural-deduction presets and subproof reference scope. */

import { describe, expect, test } from "bun:test";
import * as Logic from "../src/domain/logic";
import {
  analyzeLines,
  exerciseLines,
  exercises,
  type Line,
  scopeContext,
  semanticCheck,
  validate,
} from "../src/labs/deduction/model";

function line(formula: string, rule: string, refs: number[] = [], depth = 0): Line {
  return { ast: Logic.parse(formula), formula, rule, refs, depth };
}

function premise(formula: string): Line {
  return line(formula, "premise");
}

function errorOf(candidate: Parameters<typeof validate>[0], previous: Line[]): string {
  let message: string | null = null;
  try {
    validate(candidate, previous);
  } catch (error) {
    message = error instanceof Error ? error.message : String(error);
  }
  expect(message).not.toBeNull();
  return message as string;
}

describe("deduction presets", () => {
  test("default exercise and existing presets stay unchanged", () => {
    expect(exercises[0]).toEqual({ title: "modus ponens", premises: ["A → B", "A"], goal: "B" });
    expect(exercises.slice(0, 7).map((exercise) => exercise.title)).toEqual([
      "modus ponens",
      "конъюнкция",
      "тождество",
      "modus tollens",
      "дизъюнкция",
      "цепочка",
      "RAA",
    ]);
    expect(new Set(exercises.map((exercise) => exercise.title)).size).toBe(exercises.length);
  });

  test("every preset parses and loads its premises", () => {
    expect(exercises.length).toBeGreaterThanOrEqual(9);
    for (const exercise of exercises) {
      for (const text of exercise.premises) expect(() => Logic.parse(text)).not.toThrow();
      expect(() => Logic.parse(exercise.goal)).not.toThrow();
      const lines = exerciseLines(exercise);
      expect(lines.length).toBe(exercise.premises.length);
      expect(lines.every((item) => item.rule === "premise" && item.depth === 0)).toBe(true);
    }
  });

  const newProofs: Record<string, { goal: string; lines: Line[] }> = {
    эквивалентность: {
      goal: "B",
      lines: [premise("A ↔ B"), premise("A"), line("A → B", "iffE", [1]), line("B", "implE", [3, 2])],
    },
    взрыв: {
      goal: "B",
      lines: [premise("A"), premise("¬A"), line("⊥", "notE", [2, 1]), line("B", "botE", [3])],
    },
    контрапозиция: {
      goal: "¬B → ¬A",
      lines: [
        premise("A → B"),
        line("¬B", "assumption", [], 1),
        line("A", "assumption", [], 2),
        line("B", "implE", [1, 3], 2),
        line("⊥", "notE", [2, 4], 2),
        line("¬A", "notI", [3, 4, 5], 1),
        line("¬B → ¬A", "implI", [2, 3, 4, 5, 6]),
      ],
    },
    "закон непротиворечия": {
      goal: "¬(A ∧ ¬A)",
      lines: [
        line("A ∧ ¬A", "assumption", [], 1),
        line("A", "ande", [1], 1),
        line("¬A", "ande", [1], 1),
        line("⊥", "notE", [3, 2], 1),
        line("¬(A ∧ ¬A)", "notI", [1, 2, 3, 4]),
      ],
    },
  };

  for (const [title, proof] of Object.entries(newProofs)) {
    test(`new preset ${title} has a valid complete proof`, () => {
      const exercise = exercises.find((item) => item.title === title);
      expect(exercise).toBeDefined();
      expect(exercise?.goal).toBe(proof.goal);
      const checked = analyzeLines(proof.lines);
      expect(checked.map((item) => item.status)).toEqual(proof.lines.map(() => "ok"));
      const last = proof.lines[proof.lines.length - 1];
      expect(last.depth).toBe(0);
      expect(last.formula).toBe(proof.goal);
    });
  }
});

describe("subproof reference scope", () => {
  test("inner rows may cite lines from enclosing subproofs", () => {
    const lines = [
      premise("A → B"),
      premise("A"),
      line("A", "assumption", [], 1),
      line("B", "implE", [1, 3], 1),
      line("A → B", "implI", [3, 4]),
    ];
    expect(analyzeLines(lines).every((item) => item.status === "ok")).toBe(true);
  });

  test("a single-line subproof still closes validly", () => {
    const lines = [line("A", "assumption", [], 1), line("A → A", "implI", [1])];
    expect(analyzeLines(lines).every((item) => item.status === "ok")).toBe(true);
  });

  test("rows outside an open subproof cannot cite its lines", () => {
    const previous = [premise("A"), line("B", "assumption", [], 1), line("B", "reiterate", [2], 1)];
    const candidate = { formula: "B", rule: "reiterate", refs: [3], depth: 0 };
    expect(errorOf(candidate, previous)).toMatch(/подвывод.*глубин[ыа] 1/i);
    const checked = analyzeLines([...previous, line("B", "reiterate", [3], 0)]);
    expect(checked[3].status).toBe("error");
    expect(checked[3].error).toMatch(/подвывод/i);
  });

  test("closed subproof lines cannot be cited later", () => {
    const previous = [
      premise("A"),
      line("B", "assumption", [], 1),
      line("B", "reiterate", [2], 1),
      line("B → B", "implI", [2, 3]),
    ];
    const candidate = { formula: "B", rule: "reiterate", refs: [3], depth: 0 };
    expect(errorOf(candidate, previous)).toMatch(/уже закрыт/i);
    const checked = analyzeLines([...previous, line("B", "reiterate", [3], 0)]);
    expect(checked[4].status).toBe("error");
    expect(checked[4].error).toMatch(/уже закрыт/i);
  });

  test("outer rows cannot cite lines from a nested subproof", () => {
    const previous = [
      premise("A"),
      line("B", "assumption", [], 1),
      line("C", "assumption", [], 2),
      line("C", "reiterate", [3], 2),
    ];
    const candidate = { formula: "C", rule: "reiterate", refs: [4], depth: 1 };
    expect(errorOf(candidate, previous)).toMatch(/глубины 2.*глубине 1/i);
  });

  test("a new nested subproof cannot cite a closed sibling subproof", () => {
    const previous = [
      premise("A"),
      line("B", "assumption", [], 1),
      line("C", "assumption", [], 2),
      line("C", "reiterate", [3], 2),
      line("C → C", "implI", [3, 4], 1),
      line("D", "assumption", [], 2),
      line("D", "reiterate", [6], 2),
    ];
    const candidate = { formula: "C", rule: "reiterate", refs: [4], depth: 2 };
    expect(errorOf(candidate, previous)).toMatch(/уже закрыт/i);
  });

  test("a closing rule must use the whole subproof range starting at its assumption", () => {
    const previous = [
      premise("A"),
      line("B", "assumption", [], 1),
      line("B", "reiterate", [2], 1),
      line("B", "reiterate", [2], 1),
    ];
    expect(errorOf({ formula: "B → B", rule: "implI", refs: [3, 4], depth: 0 }, previous)).toMatch(
      /начинаться с допущения/i,
    );
    expect(errorOf({ formula: "B → B", rule: "implI", refs: [2, 3], depth: 0 }, previous)).toMatch(
      /заканчиваться прямо перед/i,
    );
    expect(errorOf({ formula: "B → B", rule: "implI", refs: [2, 4], depth: 0 }, previous)).toMatch(/подряд/i);
  });

  test("a closing rule cannot include lines outside the subproof", () => {
    const previous = [
      premise("A"),
      line("B", "assumption", [], 1),
      line("B", "reiterate", [2], 1),
      line("A", "reiterate", [1], 0),
      line("B", "assumption", [], 1),
      line("B", "reiterate", [5], 1),
    ];
    expect(errorOf({ formula: "B → B", rule: "implI", refs: [2, 3, 4, 5, 6], depth: 0 }, previous)).toMatch(/глубин/i);
  });

  test("a closing rule must match the subproof depth", () => {
    const previous = [
      premise("A"),
      line("B", "assumption", [], 1),
      line("C", "assumption", [], 2),
      line("C", "reiterate", [3], 2),
    ];
    expect(errorOf({ formula: "C → C", rule: "implI", refs: [3, 4], depth: 0 }, previous)).toMatch(/глубин/i);
  });
});

describe("semantic countermodels", () => {
  test("valid implication elimination gives entailment without a countermodel", () => {
    const previous = [premise("A → B"), premise("A")];
    const candidate = line("B", "implE", [1, 2]);
    expect(analyzeLines([...previous, candidate])[2].status).toBe("ok");
    const semantics = semanticCheck(candidate, previous);
    expect(semantics.kind).toBe("entails");
    expect(semantics.checked).toBe(4);
    expect(semantics.totalCountermodels).toBe(0);
    expect(semantics.countermodels).toEqual([]);
  });

  test("broken implication elimination yields a valuation with cited lines true and conclusion false", () => {
    const previous = [premise("A → B"), premise("B")];
    const candidate = line("A", "implE", [1, 2]);
    expect(analyzeLines([...previous, candidate])[2].status).toBe("error");
    const semantics = semanticCheck(candidate, previous);
    expect(semantics.kind).toBe("countermodels");
    expect(semantics.checked).toBe(4);
    expect(semantics.totalCountermodels).toBe(1);
    expect(semantics.countermodels).toHaveLength(1);
    const witness = semantics.countermodels[0];
    expect(witness.env).toEqual({ A: false, B: true });
    expect(witness.citations.map((entry) => [entry.number, entry.formula, entry.value])).toEqual([
      [1, "A → B", true],
      [2, "B", true],
    ]);
    expect(witness.conclusion.formula).toBe("A");
    expect(witness.conclusion.value).toBe(false);
  });

  test("enumerates every failing valuation and keeps distinct witnesses", () => {
    const previous = [premise("A ∨ B")];
    const candidate = line("⊥", "botE", [1]);
    const semantics = semanticCheck(candidate, previous);
    expect(semantics.kind).toBe("countermodels");
    expect(semantics.totalCountermodels).toBe(3);
    expect(semantics.countermodels).toHaveLength(3);
    for (const witness of semantics.countermodels) {
      expect(witness.citations[0].value).toBe(true);
      expect(witness.conclusion.value).toBe(false);
    }
    expect(new Set(semantics.countermodels.map((witness) => `${witness.env.A}|${witness.env.B}`)).size).toBe(3);
  });

  test("caps stored witnesses but still counts all of them", () => {
    const previous = [premise("A ∨ B ∨ C ∨ D")];
    const candidate = line("⊥", "botE", [1]);
    const semantics = semanticCheck(candidate, previous);
    expect(semantics.kind).toBe("countermodels");
    expect(semantics.checked).toBe(16);
    expect(semantics.totalCountermodels).toBe(15);
    expect(semantics.countermodels).toHaveLength(8);
  });

  test("semantic entailment is reported even when the rule schema is wrong", () => {
    const previous = [premise("A → B"), premise("A")];
    const candidate = line("B", "andi", [1, 2]);
    expect(analyzeLines([...previous, candidate])[2].status).toBe("error");
    const semantics = semanticCheck(candidate, previous);
    expect(semantics.kind).toBe("entails");
    expect(semantics.checked).toBe(4);
    expect(semantics.totalCountermodels).toBe(0);
  });

  test("inconsistent citations vacuously entail the conclusion", () => {
    const previous = [premise("A"), premise("¬A")];
    const semantics = semanticCheck(line("C", "botE", [1, 2]), previous);
    expect(semantics.kind).toBe("entails");
    expect(semantics.checked).toBe(4);
    expect(semantics.totalCountermodels).toBe(0);
  });

  test("missing refs, dangling refs and too many variables are unavailable", () => {
    const previous = [premise("A")];
    const noRefs = semanticCheck({ formula: "B", refs: [] }, previous);
    expect(noRefs.kind).toBe("unavailable");
    expect(noRefs.reason).toMatch(/нет ссылок/i);
    const dangling = semanticCheck({ formula: "B", refs: [9] }, previous);
    expect(dangling.kind).toBe("unavailable");
    expect(dangling.reason).toMatch(/несуществующую строку 9/i);
    const unparsed = semanticCheck({ formula: "B", refs: [1] }, [{ ...premise("A"), ast: null }]);
    expect(unparsed.kind).toBe("unavailable");
    expect(unparsed.reason).toMatch(/без разобранной формулы/i);
    const wide = semanticCheck(line("⊥", "botE", [1]), [premise("A ∨ B ∨ C ∨ D ∨ E ∨ F ∨ G ∨ H ∨ I ∨ J ∨ K")]);
    expect(wide.kind).toBe("unavailable");
    expect(wide.reason).toMatch(/10.*11|11.*10/);
  });

  test("scopeContext follows premises and open nested assumptions", () => {
    const lines = [
      premise("A"),
      line("B", "assumption", [], 1),
      line("C", "assumption", [], 2),
      line("C", "reiterate", [3], 2),
      line("C → C", "implI", [3, 4], 1),
      line("B → (C → C)", "implI", [2, 3, 4, 5]),
    ];
    expect(analyzeLines(lines).every((item) => item.status === "ok")).toBe(true);
    expect(scopeContext(lines, 0)).toEqual({ premises: [1], assumptions: [] });
    expect(scopeContext(lines, 1)).toEqual({ premises: [1], assumptions: [2] });
    expect(scopeContext(lines, 3)).toEqual({ premises: [1], assumptions: [2, 3] });
    expect(scopeContext(lines, 4)).toEqual({ premises: [1], assumptions: [2] });
    expect(scopeContext(lines, 5)).toEqual({ premises: [1], assumptions: [] });
  });
});
