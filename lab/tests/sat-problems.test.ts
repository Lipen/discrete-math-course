/* Typical SAT instances and both solvers. */

import { describe, expect, test } from "bun:test";
import { CnfBuilder } from "../src/domain/encoding/cnf";
import {
  buildColoring,
  buildPigeonhole,
  buildQueens,
  buildRandom3Sat,
  type RandomBuilt,
} from "../src/domain/sat/problems";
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

  test("problem auxiliary names are unique", () => {
    for (const built of [
      buildPigeonhole(4, 3, "sequential"),
      buildColoring(5, 3, C5, "bdd"),
      buildQueens(6, "totalizer"),
    ]) {
      const names = built.formula.vars.map((variable) => variable.name);
      expect(new Set(names).size).toBe(names.length);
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

function bruteSat(built: RandomBuilt): boolean {
  for (let mask = 0; mask < 2 ** built.n; mask++) {
    const bits = Array.from({ length: built.n }, (_, index) => ((mask >> index) & 1) === 1);
    if (built.clauses.every((clause) => clause.some((lit) => (lit > 0 ? bits[lit - 1] : !bits[-lit - 1])))) {
      return true;
    }
  }
  return false;
}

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

  test("DPLL proves the pigeonhole instances UNSAT", () => {
    for (const [pigeons, holes] of [
      [3, 2],
      [4, 3],
    ] as const) {
      const built = buildPigeonhole(pigeons, holes, "pairwise");
      const result = solveDpll(built.formula);
      expect(result.model).toBeNull();
      expect(result.stats.conflicts).toBeGreaterThan(0);
    }
  });

  test("DPLL agrees with brute force on random 3-SAT", () => {
    for (let seed = 1; seed <= 24; seed++) {
      const built = buildRandom3Sat(6, 2 + (seed % 12), seed);
      const expected = bruteSat(built);
      const result = solveDpll(built.formula);
      expect(result.stats.limitHit).toBe(false);
      expect(result.model !== null).toBe(expected);
      if (result.model) expect(modelSatisfies(built.formula, result.model)).toBe(true);
    }
  });

  test("WalkSAT trace records both random and break flips", () => {
    const built = buildRandom3Sat(5, 10, 4);
    const result = solveWalkSat(built.formula, { maxFlips: 2000, seed: 4 });
    expect(result.trace.length).toBeGreaterThan(0);
    expect(new Set(result.trace.map((step) => step.reason))).toEqual(new Set(["random", "break"]));
  });

  test("WalkSAT returns a model found on the final allowed flip", () => {
    const built = buildRandom3Sat(3, 1, 1);
    const result = solveWalkSat(built.formula, { maxFlips: 1, seed: 18 });
    expect(result.stats.limitHit).toBe(false);
    expect(result.model).not.toBeNull();
    if (result.model) expect(modelSatisfies(built.formula, result.model)).toBe(true);
  });

  test("WalkSAT greedy flips minimize break count", () => {
    const built = buildRandom3Sat(6, 12, 5);
    const result = solveWalkSat(built.formula, { maxFlips: 2000, seed: 5, probability: 0 });
    const breakSteps = result.trace.filter((step) => step.reason === "break");
    expect(breakSteps.length).toBeGreaterThan(0);
    for (const step of breakSteps) {
      if (!step.candidateBreaks) continue;
      const chosen = step.candidateBreaks.find((item) => item.literal === step.literal);
      expect(chosen?.breaks).toBe(Math.min(...step.candidateBreaks.map((item) => item.breaks)));
      expect(step.breakCount).toBe(chosen?.breaks);
    }
  });

  test("queens BDD TeX labels use d1/d2 subscripts", () => {
    const built = buildQueens(4, "bdd");
    const diagonal = built.formula.vars.map((variable) => variable.tex ?? "").filter((tex) => /d[12]_/.test(tex));
    expect(diagonal.length).toBeGreaterThan(0);
    expect(diagonal.every((tex) => /d[12]_\{-?\d+\}/.test(tex))).toBe(true);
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

  test("WalkSAT does not claim a proof on UNSAT pigeonholes", () => {
    for (const [pigeons, holes] of [
      [3, 2],
      [4, 3],
    ] as const) {
      const built = buildPigeonhole(pigeons, holes, "pairwise");
      const result = solveWalkSat(built.formula, { maxFlips: 4000, seed: 7 });
      expect(result.model).toBeNull();
      expect(result.complete).toBe(false);
    }
  });

  test("WalkSAT returns checked models on satisfiable random 3-SAT", () => {
    let checked = 0;
    for (let seed = 1; seed <= 24 && checked < 4; seed++) {
      const built = buildRandom3Sat(6, 2 + (seed % 12), seed);
      if (!bruteSat(built)) continue;
      const result = solveWalkSat(built.formula, { maxFlips: 12000, seed });
      expect(result.model).not.toBeNull();
      if (result.model) expect(modelSatisfies(built.formula, result.model)).toBe(true);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
