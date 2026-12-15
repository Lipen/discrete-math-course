/* ROBDD lab: exact model counts on the diagram and exhaustive order scan. */

import { describe, expect, test } from "bun:test";
import {
  analyzeBdd,
  buildBdd,
  modelCount,
  naturalOrder,
  orderCandidates,
  PRESETS,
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
