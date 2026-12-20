import { describe, expect, test } from "bun:test";
import {
  adjacencyList,
  bfs,
  dfs,
  edgesFromPairs,
  GRAPH_PRESETS,
  presetById,
  vertexName,
} from "../src/labs/graph-traversal/model";

function graphOf(id: string) {
  const preset = presetById(id);
  if (!preset) throw new Error(`missing preset ${id}`);
  return {
    preset,
    n: preset.positions.length,
    edges: edgesFromPairs(preset.edges),
  };
}

describe("graph traversal presets", () => {
  test("presets are consistent and all directions match", () => {
    expect(GRAPH_PRESETS.length).toBeGreaterThanOrEqual(4);
    for (const preset of GRAPH_PRESETS) {
      expect(preset.source).toBeGreaterThanOrEqual(0);
      expect(preset.source).toBeLessThan(preset.positions.length);
      for (const [from, to] of preset.edges) {
        expect(from).toBeGreaterThanOrEqual(0);
        expect(to).toBeGreaterThanOrEqual(0);
        expect(from).toBeLessThan(preset.positions.length);
        expect(to).toBeLessThan(preset.positions.length);
        expect(from).not.toBe(to);
      }
    }
    expect(vertexName(0)).toBe("A");
    expect(vertexName(25)).toBe("Z");
    expect(vertexName(26)).toBe("v27");
  });

  test("undirected adjacency adds both directions and sorts neighbours", () => {
    const { n, edges } = graphOf("hex");
    const undirected = adjacencyList(n, edges, false);
    expect(undirected[0].map((entry) => entry.to)).toEqual([1, 5]);
    expect(undirected[1].map((entry) => entry.to)).toEqual([0, 2, 4]);
    const directed = adjacencyList(n, edges, true);
    expect(directed[0].map((entry) => entry.to)).toEqual([1]);
    expect(directed[5].map((entry) => entry.to)).toEqual([0]);
  });
});

describe("breadth-first search", () => {
  test("hex graph gives layers, distances and BFS tree", () => {
    const { n, edges } = graphOf("hex");
    const result = bfs(n, edges, false, 0);
    expect(result.dist).toEqual([0, 1, 2, 3, 2, 1]);
    expect(result.parent).toEqual([null, 0, 1, 2, 1, 0]);
    expect(result.levels).toEqual([[0], [1, 5], [2, 4], [3]]);
    expect(result.maxDistance).toBe(3);
    expect(result.unreachable).toEqual([]);
    expect(result.treeEdges).toEqual(["e0", "e5", "e1", "e6", "e2"]);
    expect(result.nonTreeEdges).toEqual(["e4", "e3"]);
    expect(result.steps[0].phase).toBe("init");
    expect(result.steps.at(-1)?.phase).toBe("done");
    expect(result.steps.at(-1)?.message).toContain("достижимы все 6 вершин");
  });

  test("directed DAG follows arrows only", () => {
    const { n, edges } = graphOf("dag");
    const result = bfs(n, edges, true, 0);
    expect(result.dist).toEqual([0, 1, 1, 2, 2, 3]);
    expect(result.unreachable).toEqual([]);
  });

  test("disconnected graph reports unreachable vertices", () => {
    const { n, edges } = graphOf("split");
    const fromA = bfs(n, edges, false, 0);
    expect(fromA.order).toEqual([0, 1, 2]);
    expect(fromA.unreachable).toEqual([3, 4, 5]);
    expect(fromA.steps.at(-1)?.message).toContain("недостижимы: D, E, F");
    const fromD = bfs(n, edges, false, 3);
    expect(fromD.order).toEqual([3, 4, 5]);
    expect(fromD.unreachable).toEqual([0, 1, 2]);
  });

  test("every step keeps queue and parent invariants", () => {
    const { n, edges } = graphOf("hex");
    const result = bfs(n, edges, false, 0);
    for (const step of result.steps) {
      for (const v of step.queue) expect(step.dist[v]).not.toBeNull();
      for (let v = 0; v < n; v++) {
        if (step.parent[v] === null) continue;
        expect(step.dist[step.parent[v] as number]).toBe((step.dist[v] as number) - 1);
      }
    }
  });
});

describe("depth-first search", () => {
  test("hex graph has DFS tree and two back edges", () => {
    const { n, edges } = graphOf("hex");
    const result = dfs(n, edges, false, 0);
    expect(result.treeEdges).toEqual(["e0", "e1", "e2", "e3", "e4"]);
    expect(result.backEdges).toEqual(["e6", "e5"]);
    expect(result.forwardEdges).toEqual([]);
    expect(result.crossEdges).toEqual([]);
    expect(result.cycleWitness).toEqual({ edge: "e6", from: 4, to: 1 });
    expect(result.isDag).toBeNull();
    expect(result.order).toEqual([0, 1, 2, 3, 4, 5]);
    expect(result.discovery.every((value) => value !== null)).toBe(true);
    expect(result.finish.every((value) => value !== null)).toBe(true);
    expect(result.steps.at(-1)?.message).toContain("неориентированный граф содержит цикл");
  });

  test("DAG preset yields tree and cross edges and topological order", () => {
    const { n, edges } = graphOf("dag");
    const result = dfs(n, edges, true, 0);
    expect(result.backEdges).toEqual([]);
    expect(result.treeEdges).toEqual(["e0", "e2", "e6", "e4", "e1"]);
    expect(result.crossEdges).toEqual(["e7", "e3", "e5"]);
    expect(result.forwardEdges).toEqual([]);
    expect(result.isDag).toBe(true);
    expect(result.topologicalOrder).toEqual([0, 2, 1, 4, 3, 5]);
    const topo = result.topologicalOrder as number[];
    const reverseFinishOrder = Array.from({ length: n }, (_, vertex) => vertex).sort(
      (a, b) => (result.finish[b] as number) - (result.finish[a] as number),
    );
    expect(topo).toEqual(reverseFinishOrder);
    for (const edge of edges) {
      expect(topo.indexOf(edge.from)).toBeLessThan(topo.indexOf(edge.to));
    }
  });

  test("DFS forest topological order includes unreachable vertices", () => {
    const edges = edgesFromPairs([
      [0, 1],
      [1, 3],
      [2, 3],
    ]);
    const result = dfs(4, edges, true, 0);
    expect(result.unreachable).toEqual([2]);
    expect(result.isDag).toBe(true);
    expect(result.topologicalOrder).not.toBeNull();
    const topo = result.topologicalOrder as number[];
    expect(topo).toHaveLength(4);
    for (const edge of edges) {
      expect(topo.indexOf(edge.from)).toBeLessThan(topo.indexOf(edge.to));
    }
  });

  test("directed cycle gives back edge, witness and no topological order", () => {
    const { n, edges } = graphOf("cycle");
    const result = dfs(n, edges, true, 0);
    expect(result.backEdges).toEqual(["e4"]);
    expect(result.crossEdges).toEqual(["e6"]);
    expect(result.isDag).toBe(false);
    expect(result.topologicalOrder).toBeNull();
    expect(result.cycleWitness).toEqual({ edge: "e4", from: 4, to: 0 });
    expect(result.steps.at(-1)?.message).toContain("показывает цикл");
  });

  test("DFS timestamps respect parenthesis nesting and black vertices are finished", () => {
    const { n, edges } = graphOf("dag");
    const result = dfs(n, edges, true, 0);
    for (let v = 0; v < n; v++) {
      expect(result.discovery[v]).not.toBeNull();
      expect(result.finish[v]).not.toBeNull();
      expect(result.finish[v] as number).toBeGreaterThan(result.discovery[v] as number);
    }
    for (const step of result.steps) {
      for (let v = 0; v < n; v++) {
        if (step.color[v] === "black") {
          expect(step.finish[v]).not.toBeNull();
          expect(step.stack).not.toContain(v);
        }
        if (step.color[v] === "gray") {
          expect(step.stack).toContain(v);
          expect(step.finish[v]).toBeNull();
        }
      }
    }
  });

  test("disconnected graph leaves unreachable vertices white", () => {
    const { n, edges } = graphOf("split");
    const result = dfs(n, edges, false, 0);
    expect(result.unreachable).toEqual([3, 4, 5]);
    expect(result.discovery.slice(3)).toEqual([null, null, null]);
    expect(result.finish.slice(3)).toEqual([null, null, null]);
  });
});
