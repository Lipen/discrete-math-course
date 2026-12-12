/* Typical SAT instances and both solvers. */

import { describe, expect, test } from "bun:test";
import { CnfBuilder } from "../src/domain/encoding/cnf";
import { buildColoring, buildPigeonhole, buildQueens, buildRandom3Sat } from "../src/domain/sat/problems";
import { modelSatisfies, solveDpll, solveWalkSat } from "../src/domain/sat/solvers";

const C5: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 0],
];

const K4: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
];

describe("typical instances", () => {
  test("pigeonhole is UNSAT exactly when there are more pigeons than holes", () => {
    for (const [pigeons, holes, sat] of [
      [2, 2, true],
      [3, 2, false],
      [3, 3, true],
      [4, 3, false],
    ] as const) {
      const built = buildPigeonhole(pigeons, holes, "pairwise");
      const result = solveDpll(built.formula);
      expect(result.model !== null).toBe(sat);
      if (result.model) {
        expect(built.decode(result.model)).not.toBeNull();
      }
    }
  });

  test("coloring distinguishes C5 from K4 with three colors", () => {
    const c5 = buildColoring(5, 3, C5, "sequential");
    const k4 = buildColoring(4, 3, K4, "totalizer");
    const c5Result = solveDpll(c5.formula);
    const k4Result = solveDpll(k4.formula);
    expect(c5Result.model).not.toBeNull();
    expect(k4Result.model).toBeNull();
    if (c5Result.model) {
      const colors = c5.decode(c5Result.model);
      expect(colors).not.toBeNull();
      expect(new Set(colors).size).toBeLessThanOrEqual(3);
    }
  });

  test("four queens are satisfiable and three are not", () => {
    const four = buildQueens(4, "pairwise");
    const three = buildQueens(3, "bdd");
    const fourResult = solveDpll(four.formula);
    const threeResult = solveDpll(three.formula);
    expect(fourResult.model).not.toBeNull();
    expect(threeResult.model).toBeNull();
    if (fourResult.model) expect(four.decode(fourResult.model)).not.toBeNull();
  });

  test("random 3-SAT decodes a model when DPLL finds one", () => {
    const built = buildRandom3Sat(6, 12, 12345);
    const result = solveDpll(built.formula);
    if (result.model) expect(built.decode(result.model)).not.toBeNull();
  });
});

describe("solvers", () => {
  test("DPLL returns a checked model and a trace on a simple SAT formula", () => {
    const builder = new CnfBuilder();
    builder.group("clause", "clauses", "small");
    builder.var("a", "clause");
    builder.var("b", "clause");
    builder.add([1, 2], "clause");
    builder.add([-1, 2], "clause");
    const formula = builder.finish();
    const result = solveDpll(formula);
    expect(result.model).not.toBeNull();
    if (result.model) expect(modelSatisfies(formula, result.model)).toBe(true);
    expect(result.trace.length).toBeGreaterThan(0);
  });

  test("DPLL proves the pigeonhole instance UNSAT", () => {
    const built = buildPigeonhole(3, 2, "pairwise");
    const result = solveDpll(built.formula);
    expect(result.model).toBeNull();
    expect(result.stats.conflicts).toBeGreaterThan(0);
  });

  test("WalkSAT finds a model on a satisfiable formula", () => {
    const builder = new CnfBuilder();
    builder.group("clause", "clauses", "small");
    for (let i = 0; i < 4; i++) builder.var(`x${i + 1}`, "clause");
    builder.add([1, 2, 3], "clause");
    builder.add([-1, -2], "clause");
    builder.add([2, 4], "clause");
    const formula = builder.finish();
    const result = solveWalkSat(formula, { maxFlips: 2000, seed: 7 });
    expect(result.model).not.toBeNull();
    if (result.model) expect(modelSatisfies(formula, result.model)).toBe(true);
  });

  test("WalkSAT does not claim a proof on UNSAT pigeonhole", () => {
    const built = buildPigeonhole(3, 2, "pairwise");
    const result = solveWalkSat(built.formula, { maxFlips: 3000, seed: 7 });
    expect(result.model).toBeNull();
    expect(result.complete).toBe(false);
  });
});
