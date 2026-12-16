/* ROBDD lab: exact model counts on the diagram and exhaustive order scan. */

import { describe, expect, test } from "bun:test";
import {
  APPLY_FUNCTIONS,
  APPLY_N,
  APPLY_NAMES,
  analyzeBdd,
  applyBdd,
  applyIte,
  assignmentBits,
  BASE_IDENTITIES,
  type BddModel,
  buildBdd,
  checkEquivalence,
  computeApply,
  evalBdd,
  findWitness,
  modelCount,
  naturalOrder,
  operationValues,
  orderCandidates,
  PRESETS,
  permutations,
  scanOrders,
  truthValues,
} from "../src/labs/bdd/model";

describe("model counts on the ROBDD", () => {
  test("every preset keeps its exact model count under every order", () => {
    for (const preset of Object.values(PRESETS)) {
      const values = truthValues(preset);
      const expected = values.reduce((sum, value) => sum + value, 0);
      const natural = naturalOrder(preset.n);
      const orders = [
        natural,
        natural.slice().reverse(),
        ...orderCandidates(preset.n).map((candidate) => candidate.arr),
      ];
      for (const ordering of orders) {
        const model = buildBdd(preset.n, values, ordering);
        expect(modelCount(model, preset.n)).toBe(expected);
        const stats = analyzeBdd(model, preset.n);
        expect(stats.totalModels).toBe(expected);
      }
    }
  });

  test("node counts split into branches and sum to the root", () => {
    const preset = PRESETS.pairs3;
    const values = truthValues(preset);
    const model = buildBdd(preset.n, values, naturalOrder(preset.n));
    const stats = analyzeBdd(model, preset.n);

    expect(stats.totalModels).toBe(37);
    expect(stats.branches.get(model.root)).toEqual({ lo: 14, hi: 23 });
    for (const node of model.nodes) {
      const branch = stats.branches.get(node.id);
      expect(branch).toBeDefined();
      expect(stats.nodeModels.get(node.id)).toBe((branch?.lo ?? 0) + (branch?.hi ?? 0));
    }
  });

  test("skipped levels are counted as free variables", () => {
    const values = [0, 0, 0, 1, 0, 0, 0, 1]; // x1 and x2, independent of x3
    const trailingModel = buildBdd(3, values, [0, 1, 2]);
    const trailing = analyzeBdd(trailingModel, 3);
    expect(trailing.totalModels).toBe(2);
    expect(trailing.nodeModels.get(trailingModel.root)).toBe(2);

    const leadingModel = buildBdd(3, values, [2, 0, 1]);
    const leading = analyzeBdd(leadingModel, 3);
    expect(leading.totalModels).toBe(2);
    expect(leading.nodeModels.get(leadingModel.root)).toBe(1);
    expect(leading.widths).toEqual([0, 1, 1]);
  });

  test("constant functions are terminals with all or no assignments as models", () => {
    const zeros = Array.from({ length: 8 }, () => 0);
    const ones = Array.from({ length: 8 }, () => 1);
    const zero = analyzeBdd(buildBdd(3, zeros, naturalOrder(3)), 3);
    expect(zero.totalModels).toBe(0);
    expect(zero.peakWidth).toBe(0);
    const one = analyzeBdd(buildBdd(3, ones, naturalOrder(3)), 3);
    expect(one.totalModels).toBe(8);
    expect(one.peakWidth).toBe(0);
  });

  test("width profile shows where a bad order piles up nodes", () => {
    const values = truthValues(PRESETS.pairs3);
    const natural = analyzeBdd(buildBdd(6, values, naturalOrder(6)), 6);
    const interleaved = analyzeBdd(buildBdd(6, values, [0, 2, 4, 1, 3, 5]), 6);

    expect(natural.widths).toEqual([1, 1, 1, 1, 1, 1]);
    expect(natural.peakWidth).toBe(1);
    expect(interleaved.widths).toEqual([1, 2, 4, 4, 2, 1]);
    expect(interleaved.peakWidth).toBe(4);
  });
});

describe("exhaustive variable-order scan", () => {
  test("three pairs: 720 orders range from 6 to 14 nodes", () => {
    const preset = PRESETS.pairs3;
    const values = truthValues(preset);
    const scan = scanOrders(6, values);

    expect(scan.total).toBe(720);
    expect(scan.min).toBe(6);
    expect(scan.max).toBe(14);
    expect(scan.best).toEqual([0, 1, 2, 3, 4, 5]);
    expect(scan.worst).toEqual([0, 2, 4, 1, 3, 5]);
    expect(buildBdd(6, values, scan.best).nodes.length).toBe(6);
    expect(buildBdd(6, values, scan.worst).nodes.length).toBe(14);
  });

  test("equality pairs and mux have different optimal orderings", () => {
    const eqScan = scanOrders(4, truthValues(PRESETS.eq4));
    expect(eqScan.total).toBe(24);
    expect(eqScan.min).toBe(6);
    expect(eqScan.max).toBe(9);
    expect(eqScan.best).toEqual([0, 2, 1, 3]);
    expect(eqScan.worst).toEqual([0, 1, 2, 3]);

    const muxScan = scanOrders(3, truthValues(PRESETS.mux));
    expect(muxScan.total).toBe(6);
    expect(muxScan.min).toBe(3);
    expect(muxScan.max).toBe(5);
    expect(muxScan.best).toEqual([2, 0, 1]);
    expect(muxScan.worst).toEqual([0, 1, 2]);
  });

  test("symmetric and parity functions keep the same size for every order", () => {
    for (const key of ["maj3", "xor4"] as const) {
      const preset = PRESETS[key];
      const values = truthValues(preset);
      const scan = scanOrders(preset.n, values);
      expect(scan.min).toBe(scan.max);
      expect(scan.min).toBe(buildBdd(preset.n, values, naturalOrder(preset.n)).nodes.length);
      expect(scan.total).toBe(preset.n === 4 ? 24 : 6);
    }
  });
});

function expectRobdd(model: BddModel, ordering: number[], n: number): void {
  const byId = new Map(model.nodes.map((node) => [node.id, node]));
  const reachable = new Set<number>();
  const stack = [model.root];
  while (stack.length > 0) {
    const id = stack.pop();
    if (id === undefined || id <= 1 || reachable.has(id)) continue;
    reachable.add(id);
    const node = byId.get(id);
    if (!node) throw new Error(`Узел ${id} не найден`);
    stack.push(node.lo, node.hi);
  }
  expect(reachable.size).toBe(model.nodes.length);
  for (const node of model.nodes) {
    expect(node.lo).not.toBe(node.hi);
    expect(node.level).toBe(ordering.indexOf(node.v));
    expect(node.level).toBeGreaterThanOrEqual(0);
    expect(node.level).toBeLessThan(n);
    for (const child of [node.lo, node.hi]) {
      if (child <= 1) continue;
      const childNode = byId.get(child);
      expect(childNode).toBeDefined();
      if (!childNode) continue;
      expect(childNode.level).toBeGreaterThan(node.level);
    }
  }
}

describe("apply and ITE panel model", () => {
  test("small functions use the x1, x2, x3 bit order", () => {
    expect(APPLY_NAMES).toEqual(["x1", "x2", "x3"]);
    expect(APPLY_FUNCTIONS.x1.values).toEqual([0, 1, 0, 1, 0, 1, 0, 1]);
    expect(APPLY_FUNCTIONS.x2.values).toEqual([0, 0, 1, 1, 0, 0, 1, 1]);
    expect(APPLY_FUNCTIONS.x3.values).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
    for (const fn of Object.values(APPLY_FUNCTIONS)) {
      expect(fn.values.length).toBe(1 << APPLY_N);
      expect(fn.values.every((value) => value === 0 || value === 1)).toBe(true);
    }
  });

  test("base identities are present for every operation", () => {
    for (const op of ["and", "or", "xor", "ite"] as const) {
      expect(BASE_IDENTITIES[op].length).toBeGreaterThan(0);
      expect(BASE_IDENTITIES[op].every((item) => item.tex.length > 0 && item.note.length > 0)).toBe(true);
    }
  });

  test("binary apply matches the truth table for every operation", () => {
    const ids = ["zero", "one", "x1", "and12", "maj3", "mux"];
    const ordering = naturalOrder(APPLY_N);
    for (const op of ["and", "or", "xor"] as const) {
      for (const leftId of ids) {
        for (const rightId of ids) {
          const left = APPLY_FUNCTIONS[leftId].values;
          const right = APPLY_FUNCTIONS[rightId].values;
          const expected = operationValues(op, left, right);
          const result = applyBdd(op, buildBdd(APPLY_N, left, ordering), buildBdd(APPLY_N, right, ordering), ordering);
          for (let m = 0; m < 1 << APPLY_N; m++) {
            expect(evalBdd(result.model, m)).toBe(expected[m]);
          }
          expect(analyzeBdd(result.model, APPLY_N).totalModels).toBe(expected.reduce((sum, value) => sum + value, 0));
          expectRobdd(result.model, ordering, APPLY_N);
        }
      }
    }
  });

  test("binary apply stays ordered and equivalent under every variable order", () => {
    const left = APPLY_FUNCTIONS.maj3.values;
    const right = APPLY_FUNCTIONS.mux.values;
    for (const ordering of permutations(APPLY_N)) {
      for (const op of ["and", "or", "xor"] as const) {
        const result = applyBdd(op, buildBdd(APPLY_N, left, ordering), buildBdd(APPLY_N, right, ordering), ordering);
        const expected = operationValues(op, left, right);
        for (let m = 0; m < 1 << APPLY_N; m++) {
          expect(evalBdd(result.model, m)).toBe(expected[m]);
        }
        expectRobdd(result.model, ordering, APPLY_N);
      }
    }
  });

  test("ite matches the truth table and the three binary reductions", () => {
    const ordering = naturalOrder(APPLY_N);
    const f = APPLY_FUNCTIONS.maj3.values;
    const g = APPLY_FUNCTIONS.mux.values;
    const h = APPLY_FUNCTIONS.x3.values;
    const fModel = buildBdd(APPLY_N, f, ordering);
    const gModel = buildBdd(APPLY_N, g, ordering);
    const hModel = buildBdd(APPLY_N, h, ordering);
    const expected = operationValues("ite", f, g, h);
    const ite = applyIte(fModel, gModel, hModel, ordering);
    for (let m = 0; m < 1 << APPLY_N; m++) {
      expect(evalBdd(ite.model, m)).toBe(expected[m]);
    }
    expectRobdd(ite.model, ordering, APPLY_N);

    const notG = buildBdd(
      APPLY_N,
      g.map((value) => 1 - value),
      ordering,
    );
    const zero = buildBdd(APPLY_N, APPLY_FUNCTIONS.zero.values, ordering);
    const one = buildBdd(APPLY_N, APPLY_FUNCTIONS.one.values, ordering);
    const reductions: Array<[BddModel, BddModel]> = [
      [applyIte(fModel, gModel, zero, ordering).model, applyBdd("and", fModel, gModel, ordering).model],
      [applyIte(fModel, one, gModel, ordering).model, applyBdd("or", fModel, gModel, ordering).model],
      [applyIte(fModel, notG, gModel, ordering).model, applyBdd("xor", fModel, gModel, ordering).model],
    ];
    for (const [left, right] of reductions) {
      expect(checkEquivalence(left, right, APPLY_N).equal).toBe(true);
    }
  });

  test("base cases reduce to leaves or operands", () => {
    const ordering = naturalOrder(APPLY_N);
    const zeroValues = APPLY_FUNCTIONS.zero.values;
    const oneValues = APPLY_FUNCTIONS.one.values;
    const majValues = APPLY_FUNCTIONS.maj3.values;
    const muxValues = APPLY_FUNCTIONS.mux.values;
    const x3Values = APPLY_FUNCTIONS.x3.values;

    expect(computeApply("and", zeroValues, majValues, null, ordering).model.root).toBe(0);
    expect(computeApply("or", oneValues, majValues, null, ordering).model.root).toBe(1);
    expect(computeApply("xor", majValues, majValues, null, ordering).model.root).toBe(0);
    expect(computeApply("or", zeroValues, majValues, null, ordering).model).toEqual(
      buildBdd(APPLY_N, majValues, ordering),
    );

    const zero = buildBdd(APPLY_N, zeroValues, ordering);
    const one = buildBdd(APPLY_N, oneValues, ordering);
    const maj = buildBdd(APPLY_N, majValues, ordering);
    const mux = buildBdd(APPLY_N, muxValues, ordering);
    const x3 = buildBdd(APPLY_N, x3Values, ordering);
    expect(applyIte(one, mux, x3, ordering).model).toEqual(mux);
    expect(applyIte(zero, mux, x3, ordering).model).toEqual(x3);
    expect(applyIte(maj, x3, x3, ordering).model).toEqual(x3);
    expect(applyIte(maj, one, zero, ordering).model).toEqual(maj);
  });

  test("memoization reuses repeated subproblems", () => {
    const ordering = naturalOrder(APPLY_N);
    const binary = computeApply("xor", APPLY_FUNCTIONS.one.values, APPLY_FUNCTIONS.mux.values, null, ordering);
    expect(binary.equivalence.equal).toBe(true);
    expect(binary.hits).toBeGreaterThan(0);
    expect(binary.calls).toBeGreaterThan(binary.hits);

    const ternary = computeApply(
      "ite",
      APPLY_FUNCTIONS.mux.values,
      APPLY_FUNCTIONS.zero.values,
      APPLY_FUNCTIONS.one.values,
      ordering,
    );
    expect(ternary.equivalence.equal).toBe(true);
    expect(ternary.hits).toBeGreaterThan(0);
    expect(ternary.calls).toBeGreaterThan(ternary.hits);
  });
});

describe("root comparison and differing-assignment witness", () => {
  test("computeApply root matches the direct truth-table ROBDD in every order", () => {
    const maj = APPLY_FUNCTIONS.maj3.values;
    const mux = APPLY_FUNCTIONS.mux.values;
    const x3 = APPLY_FUNCTIONS.x3.values;
    for (const ordering of permutations(APPLY_N)) {
      for (const op of ["and", "or", "xor", "ite"] as const) {
        const h = op === "ite" ? x3 : null;
        const run = computeApply(op, maj, mux, h, ordering);
        expect(run.equivalence).toEqual({
          equal: true,
          rootsEqual: true,
          witness: null,
          witnessBits: [],
        });
        expect(run.resultRoot).toBe(run.referenceRoot);
        expect(run.model.root).toBe(run.resultRoot);
        expect(run.reference.root).toBe(run.referenceRoot);
        expect(run.values).toEqual(operationValues(op, maj, mux, h));
        expectRobdd(run.model, ordering, APPLY_N);
        expectRobdd(run.reference, ordering, APPLY_N);
        expect(analyzeBdd(run.model, APPLY_N).totalModels).toBe(run.values.reduce((sum, value) => sum + value, 0));
      }
    }
  });

  test("differing functions have different roots and a differing assignment", () => {
    const ordering = naturalOrder(APPLY_N);
    const x1 = buildBdd(APPLY_N, APPLY_FUNCTIONS.x1.values, ordering);
    const x2 = buildBdd(APPLY_N, APPLY_FUNCTIONS.x2.values, ordering);
    const different = checkEquivalence(x1, x2, APPLY_N);
    expect(different.equal).toBe(false);
    expect(different.rootsEqual).toBe(false);
    expect(different.witness).toBe(1);
    expect(different.witnessBits).toEqual([1, 0, 0]);
    expect(assignmentBits(1, APPLY_N)).toEqual([1, 0, 0]);
    expect(findWitness(x1, x2, APPLY_N)).toBe(1);
    expect(evalBdd(x1, 1)).not.toBe(evalBdd(x2, 1));

    const same = buildBdd(APPLY_N, APPLY_FUNCTIONS.x1.values, ordering);
    expect(checkEquivalence(x1, same, APPLY_N)).toEqual({
      equal: true,
      rootsEqual: true,
      witness: null,
      witnessBits: [],
    });
    expect(findWitness(x1, same, APPLY_N)).toBeNull();

    const x3 = buildBdd(APPLY_N, APPLY_FUNCTIONS.x3.values, ordering);
    const zero = buildBdd(APPLY_N, APPLY_FUNCTIONS.zero.values, ordering);
    const late = checkEquivalence(x3, zero, APPLY_N);
    expect(late.witness).toBe(4);
    expect(late.witnessBits).toEqual([0, 0, 1]);
  });
});
