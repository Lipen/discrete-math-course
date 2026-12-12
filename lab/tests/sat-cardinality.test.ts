/* Cardinality encodings: exhaustive equivalence to the truth-table constraint. */

import { describe, expect, test } from "bun:test";
import {
  buildCardinality,
  CARDINALITY_ENCODINGS,
  type CardinalityBuilt,
  type CardinalityEncoding,
  type ConstraintKind,
  isSatisfied,
} from "../src/domain/sat/cardinality";
import { solveDpll } from "../src/domain/sat/solvers";

const KINDS: ConstraintKind[] = ["at-least-1", "at-most-1", "exactly-1", "at-most-k", "at-least-k", "exactly-k"];

const ENCODINGS: CardinalityEncoding[] = CARDINALITY_ENCODINGS.map((item) => item.id);

function fixedInput(bits: boolean[]) {
  return bits.map((value, index) => (value ? index + 1 : -(index + 1)));
}

function isSatWith(built: CardinalityBuilt, bits: boolean[]): boolean {
  const formula = {
    ...built.formula,
    clauses: [...built.formula.clauses, ...fixedInput(bits).map((lit) => ({ lits: [lit], group: "input" }))],
  };
  return solveDpll(formula, { nodeLimit: 200000, traceLimit: 0 }).model !== null;
}

describe("cardinality encodings", () => {
  for (const kind of KINDS) {
    for (const encoding of ENCODINGS) {
      test(`${kind} / ${encoding} agrees with the truth table`, () => {
        for (let n = 1; n <= 10; n++) {
          for (let k = 0; k <= n; k++) {
            const built = buildCardinality({ n, kind, k, encoding });
            for (let mask = 0; mask < 2 ** n; mask++) {
              const bits = Array.from({ length: n }, (_, index) => ((mask >> index) & 1) === 1);
              const expected = isSatisfied(kind, k, bits);
              expect(isSatWith(built, bits)).toBe(expected);
            }
          }
        }
      });
    }
  }

  test("auxiliary names are unique when two encodings share a formula", () => {
    for (const encoding of ["sequential", "totalizer", "bdd"] as CardinalityEncoding[]) {
      const built = buildCardinality({ n: 7, kind: "exactly-k", k: 3, encoding });
      const names = built.formula.vars.map((variable) => variable.name);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  test("unused groups are not emitted", () => {
    const alo = buildCardinality({ n: 5, kind: "at-least-1", k: 1, encoding: "pairwise" });
    const ex1 = buildCardinality({ n: 5, kind: "exactly-1", k: 1, encoding: "pairwise" });
    expect(alo.formula.groups.some((group) => group.key === "atLeast")).toBe(false);
    expect(ex1.formula.groups.some((group) => group.key === "atLeast")).toBe(false);
  });

  test("ALO/AMO/exactly-one have the expected shape", () => {
    const alo = buildCardinality({ n: 4, kind: "at-least-1", k: 1, encoding: "pairwise" });
    expect(alo.auxCount).toBe(0);
    expect(alo.formula.clauses.filter((clause) => clause.group === "alo")).toHaveLength(1);

    const amo = buildCardinality({ n: 4, kind: "at-most-1", k: 1, encoding: "pairwise" });
    expect(amo.auxCount).toBe(0);
    expect(amo.formula.clauses).toHaveLength(6);

    const ex1 = buildCardinality({ n: 4, kind: "exactly-1", k: 1, encoding: "sequential" });
    expect(ex1.formula.clauses.filter((clause) => clause.group === "alo")).toHaveLength(1);
    expect(ex1.formula.clauses.some((clause) => clause.group === "atLeast")).toBe(false);
    expect(ex1.atMostBound).toBe(1);
  });

  test("totalizer and BDD use auxiliary variables for at-most-k", () => {
    const totalizer = buildCardinality({ n: 6, kind: "at-most-k", k: 3, encoding: "totalizer" });
    const bdd = buildCardinality({ n: 6, kind: "at-most-k", k: 3, encoding: "bdd" });
    expect(totalizer.auxCount).toBeGreaterThan(0);
    expect(bdd.auxCount).toBeGreaterThan(0);
    expect(totalizer.formula.vars.length).toBe(6 + totalizer.auxCount);
    expect(bdd.formula.vars.length).toBe(6 + bdd.auxCount);
  });

  test("decode counts true inputs", () => {
    const built = buildCardinality({ n: 5, kind: "at-most-k", k: 2, encoding: "sequential" });
    const model = new Array<number>(built.formula.vars.length + 1).fill(-1);
    for (const id of built.inputs.slice(0, 2)) model[id] = 1;
    const witness = built.decode(model);
    expect(witness.bits).toEqual([true, true, false, false, false]);
    expect(witness.count).toBe(2);
    expect(witness.satisfied).toBe(true);
  });
});
