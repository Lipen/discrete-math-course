import { describe, expect, test } from "bun:test";
import {
  adjacencyUndirected,
  analyzeCuts,
  BRIDGE_PRESETS,
  connectedComponents,
  edgesFromPairs,
  presetById,
  removalImpact,
  vertexName,
} from "../src/labs/bridges/model";

function graphOf(id: string) {
  const preset = presetById(id);
  if (!preset) throw new Error(`missing preset ${id}`);
  return { preset, n: preset.positions.length, edges: edgesFromPairs(preset.edges) };
}

describe("bridge presets", () => {
  test("all presets are valid simple undirected graphs", () => {
    expect(BRIDGE_PRESETS.length).toBeGreaterThanOrEqual(4);
    for (const preset of BRIDGE_PRESETS) {
      const n = preset.positions.length;
      const seen = new Set<string>();
      for (const [from, to] of preset.edges) {
        expect(from).toBeGreaterThanOrEqual(0);
        expect(to).toBeGreaterThanOrEqual(0);
        expect(from).toBeLessThan(n);
        expect(to).toBeLessThan(n);
        expect(from).not.toBe(to);
        const key = from < to ? `${from}-${to}` : `${to}-${from}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
      }
    }
    expect(vertexName(0)).toBe("A");
    expect(vertexName(25)).toBe("Z");
    expect(vertexName(26)).toBe("v27");
  });

  test("undirected adjacency includes both directions and skips a removed vertex or edge", () => {
    const { n, edges } = graphOf("rings");
    const adj = adjacencyUndirected(n, edges);
    expect(adj[2].map((entry) => entry.to)).toEqual([0, 1, 3]);
    expect(adj[3].map((entry) => entry.to)).toEqual([2, 4, 5]);
    const cut = adjacencyUndirected(n, edges, 2, null);
    expect(cut[3].map((entry) => entry.to)).toEqual([4, 5]);
    const removedEdge = adjacencyUndirected(n, edges, null, "e3");
    expect(removedEdge[2].map((entry) => entry.to)).toEqual([0, 1]);
    expect(removedEdge[3].map((entry) => entry.to)).toEqual([4, 5]);
  });
});

describe("Tarjan bridges and articulation points", () => {
  test("two rings joined by one bridge", () => {
    const { n, edges } = graphOf("rings");
    const result = analyzeCuts(n, edges);
    expect(result.bridgeIds).toEqual(["e3"]);
    expect(result.articulations).toEqual([2, 3]);
    expect(result.components).toEqual([[0, 1, 2, 3, 4, 5]]);
    expect(result.treeEdges.length + result.backEdges.length).toBe(edges.length);
    expect(result.steps[0].phase).toBe("init");
    expect(result.steps.at(-1)?.phase).toBe("done");
    expect(result.steps.at(-1)?.message).toContain("мостов 1");
    expect(result.steps.at(-1)?.message).toContain("точек сочленения 2");
  });

  test("network with two bridges and three articulation points", () => {
    const { n, edges } = graphOf("network");
    const result = analyzeCuts(n, edges);
    expect(result.bridgeIds).toEqual(["e3", "e7"]);
    expect(result.articulations).toEqual([2, 3, 4]);
    expect(result.components.length).toBe(1);
  });

  test("star has all edges as bridges and only the center as articulation", () => {
    const { n, edges } = graphOf("star");
    const result = analyzeCuts(n, edges);
    expect(result.bridgeIds).toEqual(["e0", "e1", "e2", "e3"]);
    expect(result.articulations).toEqual([0]);
  });

  test("wheel has no bridges and no articulation points", () => {
    const { n, edges } = graphOf("wheel");
    const result = analyzeCuts(n, edges);
    expect(result.bridgeIds).toEqual([]);
    expect(result.articulations).toEqual([]);
    expect(result.components.length).toBe(1);
  });

  test("disconnected preset gives a DFS forest and separate component cuts", () => {
    const { n, edges } = graphOf("split");
    const result = analyzeCuts(n, edges);
    expect(result.components).toEqual([
      [0, 1, 2],
      [3, 4, 5],
    ]);
    expect(result.bridgeIds).toEqual(["e3", "e4"]);
    expect(result.articulations).toEqual([4]);
    expect(result.steps.some((step) => step.message.includes("Следующая компонента"))).toBe(true);
  });

  test("steps keep low-link and color invariants", () => {
    const { n, edges } = graphOf("network");
    const result = analyzeCuts(n, edges);
    for (const step of result.steps) {
      for (let v = 0; v < n; v++) {
        if (step.color[v] === "white") {
          expect(step.disc[v]).toBeNull();
          expect(step.low[v]).toBeNull();
          expect(step.stack).not.toContain(v);
        } else {
          expect(step.disc[v]).not.toBeNull();
          expect(step.low[v]).not.toBeNull();
          const d = step.disc[v] as number;
          const l = step.low[v] as number;
          expect(l).toBeLessThanOrEqual(d);
        }
        if (step.color[v] === "gray") expect(step.stack).toContain(v);
        if (step.color[v] === "black") expect(step.stack).not.toContain(v);
      }
    }
  });

  test("parallel edge prevents a bridge", () => {
    const edges = [
      { id: "e0", from: 0, to: 1 },
      { id: "e1", from: 0, to: 1 },
      { id: "e2", from: 1, to: 2 },
    ];
    const result = analyzeCuts(3, edges);
    expect(result.bridgeIds).toEqual(["e2"]);
    expect(result.articulations).toEqual([1]);
  });
});

describe("removal impact", () => {
  test("removing the only bridge breaks the graph", () => {
    const { n, edges } = graphOf("rings");
    const impact = removalImpact(n, edges, { kind: "edge", id: "e3" });
    expect(impact.broken).toBe(true);
    expect(impact.after).toEqual([
      [0, 1, 2],
      [3, 4, 5],
    ]);
    expect(impact.message).toContain("компонент стало 2 вместо 1");
  });

  test("removing an articulation point breaks the graph", () => {
    const { n, edges } = graphOf("network");
    const impact = removalImpact(n, edges, { kind: "vertex", id: "3" });
    expect(impact.broken).toBe(true);
    expect(impact.after).toEqual([
      [0, 1, 2],
      [4, 5, 6],
    ]);
  });

  test("removing a non-cut edge or non-cut vertex leaves connectivity intact", () => {
    const { n, edges } = graphOf("wheel");
    const edgeImpact = removalImpact(n, edges, { kind: "edge", id: "e0" });
    expect(edgeImpact.broken).toBe(false);
    expect(edgeImpact.after.length).toBe(1);
    const vertexImpact = removalImpact(n, edges, { kind: "vertex", id: "0" });
    expect(vertexImpact.broken).toBe(false);
    expect(vertexImpact.after.length).toBe(1);
    const none = removalImpact(n, edges, null);
    expect(none.broken).toBe(false);
    expect(none.after).toEqual(none.before);
  });

  test("connected components respects removed vertex and edge in disconnected graph", () => {
    const { n, edges } = graphOf("split");
    expect(connectedComponents(n, edges, { kind: "edge", id: "e4" })).toEqual([[0, 1, 2], [3, 4], [5]]);
    expect(connectedComponents(n, edges, { kind: "vertex", id: "4" })).toEqual([[0, 1, 2], [3], [5]]);
  });
});
