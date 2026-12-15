import { describe, expect, test } from "bun:test";
import {
  FLOW_PRESETS,
  flowOnCut,
  flowValue,
  maxFlow,
  presetById,
  residualArcs,
  vertexNames,
} from "../src/labs/flow/model";

describe("max-flow / min-cut", () => {
  test("book example has max flow 7 and matching min cut", () => {
    const preset = presetById("book")!;
    const result = maxFlow(preset.n, preset.edges);
    expect(result.ok).toBe(true);
    expect(result.maxFlow).toBe(7);
    expect(result.cut.capacity).toBe(7);
    expect(result.steps.length).toBe(3);
    expect(result.steps.map((step) => step.path)).toEqual([
      [0, 1, 3],
      [0, 2, 3],
      [0, 1, 2, 3],
    ]);
    expect(result.cut.left).toEqual([0, 1, 2]);
    expect(result.cut.right).toEqual([3]);
  });

  test("book trace example has three augmentations and value 5", () => {
    const preset = presetById("trace")!;
    const result = maxFlow(preset.n, preset.edges);
    expect(result.ok).toBe(true);
    expect(result.maxFlow).toBe(5);
    expect(result.cut.capacity).toBe(5);
    expect(result.steps.length).toBe(3);
    expect(result.steps.map((step) => step.bottleneck)).toEqual([2, 2, 1]);
  });

  test("matching reduction reaches two units", () => {
    const preset = presetById("matching")!;
    const result = maxFlow(preset.n, preset.edges);
    expect(result.ok).toBe(true);
    expect(result.maxFlow).toBe(2);
    expect(result.cut.capacity).toBe(2);
    expect(vertexNames(6)).toEqual(["s", "a", "b", "c", "d", "t"]);
    expect(preset.edges.length).toBe(7);
  });

  test("bottleneck limits every preset", () => {
    for (const preset of FLOW_PRESETS) {
      const result = maxFlow(preset.n, preset.edges);
      expect(result.ok).toBe(true);
      expect(result.cut.capacity).toBe(result.maxFlow);
      expect(flowValue(preset.n, preset.edges, result.flows)).toBe(result.maxFlow);
      expect(flowOnCut(preset.n, preset.edges, result.flows, result.cut.left)).toBe(result.maxFlow);
    }
  });

  test("residual arcs include forward capacity and reverse flow", () => {
    const edges = [
      { from: 0, to: 1, cap: 3 },
      { from: 1, to: 2, cap: 2 },
    ];
    const result = maxFlow(3, edges);
    expect(result.maxFlow).toBe(2);
    const arcs = residualArcs(3, edges, [2, 2]);
    expect(arcs).toContainEqual({ from: 0, to: 1, residual: 1, edge: 0, direction: 1 });
    expect(arcs).toContainEqual({ from: 1, to: 0, residual: 2, edge: 0, direction: -1 });
    expect(arcs.some((arc) => arc.residual === 0)).toBe(false);
  });

  test("invalid edges and zero capacities are handled", () => {
    expect(maxFlow(2, [{ from: 0, to: 0, cap: 1 }]).ok).toBe(false);
    expect(maxFlow(2, [{ from: 0, to: 1, cap: -1 }]).ok).toBe(false);
    expect(maxFlow(2, []).maxFlow).toBe(0);
    expect(maxFlow(2, [{ from: 0, to: 1, cap: 0 }]).maxFlow).toBe(0);
  });
});
