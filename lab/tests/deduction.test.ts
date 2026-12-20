/* Natural-deduction presets and subproof reference scope. */

import { describe, expect, test } from "bun:test";
import * as Logic from "../src/domain/logic";
import {
  analyzeLines,
  exerciseLines,
  exercises,
  insertLineAt,
  type Line,
  lineRefRanges,
  lineRefsLabel,
  parseRefs,
  ruleById,
  ruleLabel,
  StepError,
  scopeContext,
  semanticCheck,
  subproofEnd,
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

function warningOf(candidate: Parameters<typeof validate>[0], previous: Line[]): string {
  let caught: unknown = null;
  try {
    validate(candidate, previous);
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(StepError);
  return (caught as Error).message;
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
    "разбор случаев": {
      goal: "Q ∨ P",
      lines: [
        premise("P ∨ Q"),
        line("P", "assumption", [], 1),
        line("Q ∨ P", "ori", [2], 1),
        line("Q", "assumption", [], 1),
        line("Q ∨ P", "ori", [4], 1),
        line("Q ∨ P", "orE", [1, 2, 3, 4, 5]),
      ],
    },
    "введение эквивалентности": {
      goal: "A ↔ B",
      lines: [
        premise("A → B"),
        premise("B → A"),
        line("A", "assumption", [], 1),
        line("B", "implE", [1, 3], 1),
        line("B", "assumption", [], 1),
        line("A", "implE", [2, 5], 1),
        line("A ↔ B", "iffI", [3, 4, 5, 6]),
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

function casesSetup(): Line[] {
  return [
    premise("A ∨ B"),
    line("A", "assumption", [], 1),
    line("B ∨ A", "ori", [2], 1),
    line("B", "assumption", [], 1),
    line("B ∨ A", "ori", [4], 1),
  ];
}

function iffSetup(): Line[] {
  return [
    premise("A → B"),
    premise("B → A"),
    line("A", "assumption", [], 1),
    line("B", "implE", [1, 3], 1),
    line("B", "assumption", [], 1),
    line("A", "implE", [2, 5], 1),
  ];
}

describe("rules and naming", () => {
  test("rules include ∨E and ↔I and use the course name IP", () => {
    expect(ruleById.get("orE")?.label).toBe("∨E");
    expect(ruleById.get("iffI")?.label).toBe("↔I");
    expect(ruleById.get("raa")?.label).toBe("IP");
  });

  test("old raa id still validates classical proofs and reports IP", () => {
    const lines = [
      premise("¬¬A"),
      line("¬A", "assumption", [], 1),
      line("⊥", "notE", [1, 2], 1),
      line("A", "raa", [2, 3], 0),
    ];
    expect(analyzeLines(lines).map((item) => item.status)).toEqual(["ok", "ok", "ok", "ok"]);
    expect(ruleLabel(lines[3])).toBe("IP");
    const previous = [line("¬A", "assumption", [], 1), line("⊥", "botE", [1], 1)];
    expect(errorOf({ formula: "B", rule: "raa", refs: [1, 2], depth: 0 }, previous)).toMatch(/^IP:/);
  });
});

describe("disjunction elimination", () => {
  test("accepts a complete proof by cases", () => {
    const lines = [...casesSetup(), line("B ∨ A", "orE", [1, 2, 3, 4, 5])];
    expect(analyzeLines(lines).map((item) => item.status)).toEqual(lines.map(() => "ok"));
  });

  test("accepts branches in the reverse disjunct order", () => {
    const previous = [
      premise("A ∨ B"),
      line("B", "assumption", [], 1),
      line("B ∨ A", "ori", [2], 1),
      line("A", "assumption", [], 1),
      line("B ∨ A", "ori", [4], 1),
    ];
    const lines = [...previous, line("B ∨ A", "orE", [1, 2, 3, 4, 5])];
    expect(analyzeLines(lines).every((item) => item.status === "ok")).toBe(true);
  });

  test("accepts single-line branches", () => {
    const lines = [
      premise("A ∨ A"),
      line("A", "assumption", [], 1),
      line("A", "assumption", [], 1),
      line("A", "orE", [1, 2, 3]),
    ];
    expect(analyzeLines(lines).every((item) => item.status === "ok")).toBe(true);
  });

  test("requires the first reference to be a disjunction", () => {
    const previous = [
      premise("C"),
      premise("A ∨ B"),
      line("A", "assumption", [], 1),
      line("B ∨ A", "ori", [3], 1),
      line("B", "assumption", [], 1),
      line("B ∨ A", "ori", [5], 1),
    ];
    const message = errorOf({ formula: "B ∨ A", rule: "orE", refs: [1, 3, 4, 5, 6], depth: 0 }, previous);
    expect(message).toMatch(/дизъюнкц/i);
  });

  test("requires both branches to start with the disjuncts", () => {
    const previous = [
      premise("A ∨ B"),
      line("A", "assumption", [], 1),
      line("A", "reiterate", [2], 1),
      line("C", "assumption", [], 1),
      line("A", "reiterate", [2], 1),
    ];
    const message = errorOf({ formula: "A", rule: "orE", refs: [1, 2, 3, 4, 5], depth: 0 }, previous);
    expect(message).toMatch(/дизъюнкт/i);
  });

  test("requires both branches to derive the same conclusion", () => {
    const previous = [
      premise("A ∨ B"),
      line("A", "assumption", [], 1),
      line("A", "reiterate", [2], 1),
      line("B", "assumption", [], 1),
      line("B", "reiterate", [4], 1),
    ];
    const message = errorOf({ formula: "A", rule: "orE", refs: [1, 2, 3, 4, 5], depth: 0 }, previous);
    expect(message).toMatch(/обе ветви|заканчиваться/i);
  });

  test("rejects a conclusion that differs from the branches", () => {
    const message = errorOf({ formula: "A", rule: "orE", refs: [1, 2, 3, 4, 5], depth: 0 }, casesSetup());
    expect(message).toMatch(/заключен|обе ветви/i);
  });

  test("warns when references are missing", () => {
    const message = warningOf({ formula: "B ∨ A", rule: "orE", refs: [], depth: 0 }, casesSetup());
    expect(message).toMatch(/∨E.*укажите/i);
  });

  test("rejects the disjunction reference without two branches", () => {
    const message = errorOf({ formula: "B ∨ A", rule: "orE", refs: [1], depth: 0 }, casesSetup());
    expect(message).toMatch(/два подвывода/i);
  });

  test("rejects only one branch range", () => {
    const message = errorOf({ formula: "B ∨ A", rule: "orE", refs: [1, 2, 3], depth: 0 }, casesSetup());
    expect(message).toMatch(/два подвывода/i);
  });

  test("rejects a third sibling segment inside the cited branches", () => {
    const previous = [
      premise("A ∨ B"),
      line("A", "assumption", [], 1),
      line("B ∨ A", "ori", [2], 1),
      line("B", "assumption", [], 1),
      line("B ∨ A", "ori", [4], 1),
      line("A", "assumption", [], 1),
      line("B ∨ A", "ori", [6], 1),
    ];
    const message = errorOf({ formula: "B ∨ A", rule: "orE", refs: [1, 2, 3, 4, 5, 6, 7], depth: 0 }, previous);
    expect(message).toMatch(/второй подвывод/i);
  });

  test("rejects gaps between branch lines", () => {
    const message = errorOf({ formula: "B ∨ A", rule: "orE", refs: [1, 2, 4, 5], depth: 0 }, casesSetup());
    expect(message).toMatch(/подряд/i);
  });

  test("rejects a branch range that does not start with its assumption", () => {
    const message = errorOf({ formula: "B ∨ A", rule: "orE", refs: [1, 3, 4, 5], depth: 0 }, casesSetup());
    expect(message).toMatch(/начинаться с допущения/i);
  });

  test("rejects a branch range that stops before the current line", () => {
    const previous = [...casesSetup(), line("A ∨ B", "assumption", [], 1)];
    const message = errorOf({ formula: "B ∨ A", rule: "orE", refs: [1, 2, 3, 4, 5], depth: 0 }, previous);
    expect(message).toMatch(/заканчиваться прямо перед/i);
  });

  test("rejects branch assumptions at the wrong depth", () => {
    const previous = [
      premise("A ∨ B"),
      line("A", "assumption", [], 2),
      line("B ∨ A", "ori", [2], 2),
      line("B", "assumption", [], 2),
      line("B ∨ A", "ori", [4], 2),
    ];
    const message = errorOf({ formula: "B ∨ A", rule: "orE", refs: [1, 2, 3, 4, 5], depth: 0 }, previous);
    expect(message).toMatch(/глубин/i);
  });

  test("rejects a branch whose last line leaves its depth", () => {
    const previous = [
      premise("A ∨ B"),
      line("A", "assumption", [], 1),
      line("C", "assumption", [], 2),
      line("A", "reiterate", [2], 2),
      line("B", "assumption", [], 1),
      line("B ∨ A", "ori", [5], 1),
    ];
    const message = errorOf({ formula: "B ∨ A", rule: "orE", refs: [1, 2, 3, 4, 5, 6], depth: 0 }, previous);
    expect(message).toMatch(/глубин/i);
  });
});

describe("iff introduction", () => {
  test("derives an equivalence from two reciprocal subproofs", () => {
    const lines = [...iffSetup(), line("A ↔ B", "iffI", [3, 4, 5, 6])];
    expect(analyzeLines(lines).map((item) => item.status)).toEqual(lines.map(() => "ok"));
  });

  test("accepts the symmetric orientation of the conclusion", () => {
    expect(() => validate({ formula: "B ↔ A", rule: "iffI", refs: [3, 4, 5, 6], depth: 0 }, iffSetup())).not.toThrow();
  });

  test("warns when references are missing", () => {
    const message = warningOf({ formula: "A ↔ B", rule: "iffI", refs: [], depth: 0 }, iffSetup());
    expect(message).toMatch(/↔I.*укажите/i);
  });

  test("requires two subproofs", () => {
    const previous = [premise("A → B"), line("A", "assumption", [], 1), line("B", "implE", [1, 2], 1)];
    const message = errorOf({ formula: "A ↔ B", rule: "iffI", refs: [2, 3], depth: 0 }, previous);
    expect(message).toMatch(/два подвывода/i);
  });

  test("requires an iff conclusion", () => {
    const message = errorOf({ formula: "A → B", rule: "iffI", refs: [3, 4, 5, 6], depth: 0 }, iffSetup());
    expect(message).toMatch(/эквивалентностью/i);
  });

  test("requires the two subproofs to be reciprocal", () => {
    const previous = [
      premise("A → B"),
      line("A", "assumption", [], 1),
      line("B", "implE", [1, 2], 1),
      line("C", "assumption", [], 1),
      line("A", "reiterate", [2], 1),
    ];
    const message = errorOf({ formula: "A ↔ B", rule: "iffI", refs: [2, 3, 4, 5], depth: 0 }, previous);
    expect(message).toMatch(/взаимн/i);
  });

  test("requires the conclusion to match the subproof formulas", () => {
    const message = errorOf({ formula: "A ↔ C", rule: "iffI", refs: [3, 4, 5, 6], depth: 0 }, iffSetup());
    expect(message).toMatch(/эквивалентностью формул/i);
  });

  test("rejects gaps between branch lines", () => {
    const message = errorOf({ formula: "A ↔ B", rule: "iffI", refs: [3, 4, 6], depth: 0 }, iffSetup());
    expect(message).toMatch(/подряд/i);
  });

  test("rejects a branch range that does not start with its assumption", () => {
    const message = errorOf({ formula: "A ↔ B", rule: "iffI", refs: [4, 5, 6], depth: 0 }, iffSetup());
    expect(message).toMatch(/начинаться с допущения/i);
  });

  test("rejects a branch range that stops before the current line", () => {
    const previous = [...iffSetup(), line("A", "assumption", [], 1)];
    const message = errorOf({ formula: "A ↔ B", rule: "iffI", refs: [3, 4, 5, 6], depth: 0 }, previous);
    expect(message).toMatch(/заканчиваться прямо перед/i);
  });

  test("rejects the second branch at the wrong depth", () => {
    const previous = [
      premise("A → B"),
      premise("B → A"),
      line("A", "assumption", [], 1),
      line("B", "implE", [1, 3], 1),
      line("B", "assumption", [], 2),
      line("A", "implE", [2, 5], 2),
    ];
    const message = errorOf({ formula: "A ↔ B", rule: "iffI", refs: [3, 4, 5, 6], depth: 0 }, previous);
    expect(message).toMatch(/глубин/i);
  });
});

describe("inserting proof rows", () => {
  test("a top-level row before a closing rule does not extend the subproof range", () => {
    const lines = [
      premise("A → B"),
      line("A", "assumption", [], 1),
      line("B", "implE", [1, 2], 1),
      line("A → B", "implI", [2, 3]),
    ];
    insertLineAt(lines, 3, line("A", "reiterate", [1], 0));
    expect(lines).toHaveLength(5);
    expect(lines[4].rule).toBe("implI");
    expect(lines[4].refs).toEqual([2, 3]);
  });

  test("a row inserted inside the subproof extends the closing range and stays valid", () => {
    const lines = [
      premise("A → B"),
      line("A", "assumption", [], 1),
      line("B", "implE", [1, 2], 1),
      line("A → B", "implI", [2, 3]),
    ];
    insertLineAt(lines, 3, line("B", "reiterate", [3], 1));
    expect(lines.map((item) => item.rule)).toEqual(["premise", "assumption", "implE", "reiterate", "implI"]);
    expect(lines[4].refs).toEqual([2, 3, 4]);
    expect(analyzeLines(lines).map((item) => item.status)).toEqual(lines.map(() => "ok"));
  });
});

describe("sibling subproofs and grouped references", () => {
  test("sibling assumptions share a depth and reset scope", () => {
    const lines = [...casesSetup(), line("B ∨ A", "orE", [1, 2, 3, 4, 5])];
    expect(analyzeLines(lines).map((item) => item.status)).toEqual(lines.map(() => "ok"));
    expect(scopeContext(lines, 3)).toEqual({ premises: [1], assumptions: [4] });
    expect(scopeContext(lines, 5)).toEqual({ premises: [1], assumptions: [] });
  });

  test("subproofEnd stops at the next sibling assumption", () => {
    const lines = casesSetup();
    expect(subproofEnd(lines, 1)).toBe(2);
    expect(subproofEnd(lines, 3)).toBe(4);
  });

  test("multi-range references keep their human-readable grouping", () => {
    const orLines = [...casesSetup(), line("B ∨ A", "orE", [1, 2, 3, 4, 5])];
    expect(lineRefRanges(orLines[5], orLines)).toEqual([
      { start: 2, end: 3 },
      { start: 4, end: 5 },
    ]);
    expect(lineRefsLabel(orLines[5], orLines)).toBe("1, 2-3, 4-5");
    const iffLines = [...iffSetup(), line("A ↔ B", "iffI", [3, 4, 5, 6])];
    expect(lineRefRanges(iffLines[6], iffLines)).toEqual([
      { start: 3, end: 4 },
      { start: 5, end: 6 },
    ]);
    expect(lineRefsLabel(iffLines[6], iffLines)).toBe("3-4, 5-6");
    expect(lineRefsLabel(line("A → A", "implI", [1]), [line("A", "assumption", [], 1)])).toBe("1");
    expect(parseRefs("1, 2-3, 4-5")).toEqual([1, 2, 3, 4, 5]);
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

  test("semantic check works with multi-branch rule references", () => {
    const valid = semanticCheck(line("B ∨ A", "orE", [1, 2, 3, 4, 5]), casesSetup());
    expect(valid.kind).toBe("entails");
    const wrong = semanticCheck(line("C", "orE", [1, 2, 3, 4, 5]), casesSetup());
    expect(wrong.kind).toBe("countermodels");
    expect(wrong.totalCountermodels).toBeGreaterThan(0);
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
