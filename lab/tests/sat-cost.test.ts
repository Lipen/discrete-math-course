/* Exact encoding cost models and DPLL strategy comparison. */

import { describe, expect, test } from "bun:test";
import {
  buildCardinality,
  CARDINALITY_ENCODINGS,
  type CardinalityEncoding,
  type ConstraintKind,
} from "../src/domain/sat/cardinality";
import { cardinalityCost, coloringCost, pigeonholeCost, queensCost, random3SatCost } from "../src/domain/sat/cost";
import { buildColoring, buildPigeonhole, buildQueens, buildRandom3Sat } from "../src/domain/sat/problems";
import { compareDpllStrategies, DPLL_STRATEGIES, modelSatisfies, solveDpll } from "../src/domain/sat/solvers";
import { buildCurrent, type SatState } from "../src/labs/sat/model";

const KINDS: ConstraintKind[] = ["at-least-1", "at-most-1", "exactly-1", "at-most-k", "at-least-k", "exactly-k"];
const ENCODINGS: CardinalityEncoding[] = CARDINALITY_ENCODINGS.map((item) => item.id);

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

describe("cardinality cost model", () => {
  for (const kind of KINDS) {
    for (const encoding of ENCODINGS) {
      test(`${kind} / ${encoding} predicts every clause and aux exactly`, () => {
        for (let n = 1; n <= 10; n++) {
          for (let k = 0; k <= n; k++) {
            const built = buildCardinality({ n, kind, k, encoding });
            const predicted = cardinalityCost({ n, kind, k, encoding });
            expect(predicted.clauses).toBe(built.formula.clauses.length);
            expect(predicted.aux).toBe(built.auxCount);
          }
        }
      });
    }
  }

  test("scenario cost models match measured formulas", () => {
    for (const encoding of ENCODINGS) {
      for (const [pigeons, holes] of [
        [2, 2],
        [3, 2],
        [4, 3],
        [4, 2],
      ] as const) {
        const built = buildPigeonhole(pigeons, holes, encoding);
        const predicted = pigeonholeCost(pigeons, holes, encoding);
        expect(predicted.clauses).toBe(built.formula.clauses.length);
        expect(predicted.aux).toBe(built.formula.vars.length - pigeons * holes);
      }

      for (const [n, colors, edges] of [
        [5, 3, C5],
        [4, 3, K4],
        [5, 2, C5],
      ] as Array<[number, number, Array<[number, number]>]>) {
        const built = buildColoring(n, colors, edges, encoding);
        const predicted = coloringCost(n, colors, edges, encoding);
        expect(predicted.clauses).toBe(built.formula.clauses.length);
        expect(predicted.aux).toBe(built.formula.vars.length - n * colors);
      }

      for (let n = 1; n <= 7; n++) {
        const built = buildQueens(n, encoding);
        const predicted = queensCost(n, encoding);
        expect(predicted.clauses).toBe(built.formula.clauses.length);
        expect(predicted.aux).toBe(built.formula.vars.length - n * n);
      }
    }

    for (const [n, m, seed] of [
      [5, 8, 1],
      [8, 20, 20261212],
      [10, 30, 7],
    ] as const) {
      const built = buildRandom3Sat(n, m, seed);
      const predicted = random3SatCost(built.m);
      expect(predicted.clauses).toBe(built.formula.clauses.length);
      expect(predicted.aux).toBe(0);
    }
  });

  test("ledger rows verify estimates against built CNF in every scenario", () => {
    const base: SatState = {
      scenario: "constraint",
      constraint: { n: 5, kind: "at-most-k", k: 2 },
      pigeon: { pigeons: 3, holes: 2 },
      color: { preset: "c5", colors: 3 },
      queens: { n: 4 },
      random: { n: 8, m: 20, seed: 20261212 },
      encoding: "sequential",
      strategy: "jeroslow",
      walkSeed: 20261212,
    };
    for (const scenario of ["constraint", "pigeon", "color", "queens", "random"] as const) {
      const current = buildCurrent({ ...base, scenario });
      expect(current.costRows.length).toBeGreaterThan(0);
      expect(current.costRows.every((row) => row.match)).toBe(true);
      const active = current.costRows.find((row) => row.encoding === current.encoding) ?? current.costRows[0];
      expect(active.measuredClauses).toBe(current.formula.clauses.length);
      expect(active.measuredAux).toBe(current.formula.vars.length - current.inputCount);
    }
  });

  test("at-least-1 ledger shows one ALO row without encoding cards", () => {
    const base: SatState = {
      scenario: "constraint",
      constraint: { n: 5, kind: "at-least-1", k: 1 },
      pigeon: { pigeons: 3, holes: 2 },
      color: { preset: "c5", colors: 3 },
      queens: { n: 4 },
      random: { n: 8, m: 20, seed: 20261212 },
      encoding: "pairwise",
      strategy: "jeroslow",
      walkSeed: 20261212,
    };
    const current = buildCurrent(base);
    expect(current.comparison).toEqual([]);
    expect(current.costRows).toHaveLength(1);
    expect(current.costRows[0].encoding).toBeNull();
    expect(current.costRows[0].label).toBe("ALO");
    expect(current.costRows[0].predictedClauses).toBe(1);
    expect(current.costRows[0].predictedAux).toBe(0);
    expect(current.costRows[0].match).toBe(true);
  });

  test("changing the encoding moves both predicted and measured cost together", () => {
    const base: SatState = {
      scenario: "constraint",
      constraint: { n: 6, kind: "at-most-k", k: 2 },
      pigeon: { pigeons: 3, holes: 2 },
      color: { preset: "c5", colors: 3 },
      queens: { n: 4 },
      random: { n: 8, m: 20, seed: 20261212 },
      encoding: "pairwise",
      strategy: "jeroslow",
      walkSeed: 20261212,
    };
    const pairwise = buildCurrent(base);
    const sequential = buildCurrent({ ...base, encoding: "sequential" });
    const pairRow = pairwise.costRows.find((row) => row.encoding === "pairwise");
    const seqRow = sequential.costRows.find((row) => row.encoding === "sequential");
    expect(pairRow).toBeDefined();
    expect(seqRow).toBeDefined();
    expect(pairRow?.predictedClauses).toBe(pairwise.formula.clauses.length);
    expect(seqRow?.predictedClauses).toBe(sequential.formula.clauses.length);
    expect(pairRow?.predictedClauses).not.toBe(seqRow?.predictedClauses);
    expect(pairRow?.predictedAux).toBe(0);
    expect(seqRow?.predictedAux).toBeGreaterThan(0);
  });
});

describe("DPLL strategy cost comparison", () => {
  test("default solver behavior is the Jeroslow–Wang strategy", () => {
    const formula = buildCardinality({ n: 5, kind: "at-most-k", k: 2, encoding: "sequential" }).formula;
    const implicit = solveDpll(formula, { nodeLimit: 120000, traceLimit: 360 });
    const explicit = solveDpll(formula, { nodeLimit: 120000, traceLimit: 360, strategy: "jeroslow" });
    expect(explicit.model).toEqual(implicit.model);
    expect(explicit.stats).toEqual(implicit.stats);
    expect(explicit.trace).toEqual(implicit.trace);
  });

  test("all strategies agree on verdict and return checked models", () => {
    const sat = buildColoring(5, 3, C5, "sequential").formula;
    const unsat = buildPigeonhole(3, 2, "sequential").formula;
    for (const row of compareDpllStrategies(sat, { nodeLimit: 120000, traceLimit: 360 })) {
      expect(row.model).toBe(true);
      if (row.result.model) expect(modelSatisfies(sat, row.result.model)).toBe(true);
    }
    for (const row of compareDpllStrategies(unsat, { nodeLimit: 120000, traceLimit: 360 })) {
      expect(row.model).toBe(false);
      expect(row.limitHit).toBe(false);
      expect(row.conflicts).toBeGreaterThan(0);
    }
  });

  test("strategy changes both cost metrics and the first trace decision", () => {
    const formula = buildCardinality({ n: 5, kind: "at-most-k", k: 2, encoding: "sequential" }).formula;
    const rows = compareDpllStrategies(formula, { nodeLimit: 120000, traceLimit: 360 });
    expect(rows.map((row) => row.strategy)).toEqual(DPLL_STRATEGIES.map((item) => item.id));
    const jeroslow = rows.find((row) => row.strategy === "jeroslow");
    const index = rows.find((row) => row.strategy === "index");
    expect(jeroslow).toBeDefined();
    expect(index).toBeDefined();
    expect(jeroslow?.firstDecision).toBeTruthy();
    expect(index?.firstDecision).toBeTruthy();
    expect(jeroslow?.firstDecision).not.toBe(index?.firstDecision);
    expect(index?.nodes).toBeGreaterThan(jeroslow?.nodes ?? 0);
    expect(index?.decisions).toBeGreaterThan(jeroslow?.decisions ?? 0);
    expect(index?.result.trace[0]?.text ?? null).toBe(index?.firstDecision ?? null);
    expect(jeroslow?.result.trace[0]?.text ?? null).toBe(jeroslow?.firstDecision ?? null);
  });

  test("comparison exposes the cheapest strategy for an encoding-dependent formula", () => {
    const formula = buildCardinality({ n: 5, kind: "at-most-1", k: 1, encoding: "totalizer" }).formula;
    const rows = compareDpllStrategies(formula, { nodeLimit: 120000, traceLimit: 360 });
    const costs = new Set(rows.map((row) => row.nodes));
    expect(costs.size).toBeGreaterThan(1);
    const cheapest = Math.min(...rows.map((row) => row.nodes));
    expect(rows.some((row) => row.nodes === cheapest)).toBe(true);
    expect(new Set(rows.map((row) => row.firstDecision)).size).toBeGreaterThan(1);
  });
});
