import { describe, expect, test } from "bun:test";
import {
  bipartiteFlowNetwork,
  bipartiteMatching,
  bipartiteNames,
  cutCertificate,
  decomposeFlow,
  FLOW_PRESETS,
  FLOW_VIEWBOX,
  type FlowDecomposition,
  findMissingEdge,
  flowLayout,
  flowOnCut,
  flowValue,
  hallWitnesses,
  MATCHING_PRESETS,
  MAX_FLOW_CAPACITY,
  matchingPresetById,
  maxFlow,
  parseCapacity,
  presetById,
  residualArcs,
  residualReachable,
  validateBipartite,
  validateNetwork,
  vertexNames,
} from "../src/labs/flow/model";

function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("ожидаемое значение отсутствует");
  return value;
}

describe("max-flow / min-cut", () => {
  test("book example has max flow 7 and matching min cut", () => {
    const preset = required(presetById("book"));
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
    const preset = required(presetById("trace"));
    const result = maxFlow(preset.n, preset.edges);
    expect(result.ok).toBe(true);
    expect(result.maxFlow).toBe(5);
    expect(result.cut.capacity).toBe(5);
    expect(result.steps.length).toBe(3);
    expect(result.steps.map((step) => step.bottleneck)).toEqual([2, 2, 1]);
  });

  test("matching reduction reaches two units", () => {
    const preset = required(presetById("matching"));
    const result = maxFlow(preset.n, preset.edges);
    expect(result.ok).toBe(true);
    expect(result.maxFlow).toBe(2);
    expect(result.cut.capacity).toBe(2);
    expect(vertexNames(6)).toEqual(["s", "a", "b", "c", "d", "t"]);
    expect(preset.edges.length).toBe(8);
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

describe("expanded flow networks", () => {
  test("layered eight-vertex preset reaches max flow 9", () => {
    const preset = required(presetById("layered"));
    expect(preset.n).toBe(8);
    expect(vertexNames(8)).toEqual(["s", "a", "b", "c", "d", "e", "f", "t"]);
    const result = maxFlow(preset.n, preset.edges);
    expect(result.ok).toBe(true);
    expect(result.maxFlow).toBe(9);
    expect(result.cut.capacity).toBe(9);
    expect(result.steps.length).toBe(5);
    const decomp = decomposeFlow(preset.n, preset.edges, result.flows);
    expect(decomp.total).toBe(9);
    expect(decomp.cycles).toEqual([]);
    expect(certificateReconstructsFlows(preset.n, preset.edges, result.flows, decomp)).toBe(true);
  });

  test("three-vertex network exposes source, middle vertex and sink", () => {
    const edges = [
      { from: 0, to: 2, cap: 1 },
      { from: 0, to: 1, cap: 2 },
      { from: 1, to: 2, cap: 3 },
    ];
    expect(vertexNames(3)).toEqual(["s", "a", "t"]);
    const result = maxFlow(3, edges);
    expect(result.ok).toBe(true);
    expect(result.maxFlow).toBe(3);
    expect(result.cut.capacity).toBe(3);
    expect(result.steps.length).toBe(2);
  });

  test("parallel edges are separate arcs and sum in the cut", () => {
    const edges = [
      { from: 0, to: 1, cap: 2 },
      { from: 0, to: 1, cap: 3 },
      { from: 1, to: 2, cap: 10 },
    ];
    expect(validateNetwork(3, edges)).toBeNull();
    const result = maxFlow(3, edges);
    expect(result.ok).toBe(true);
    expect(result.maxFlow).toBe(5);
    expect(result.cut.capacity).toBe(5);
    expect(result.cut.edges).toEqual([0, 1]);
    expect(result.steps.map((step) => step.bottleneck)).toEqual([2, 3]);
    expect(residualArcs(3, edges, [2, 3, 5]).filter((arc) => arc.from === 0)).toEqual([]);
    expect(residualArcs(3, edges, [0, 0, 0])).toHaveLength(3);
  });

  test("zero-capacity edges stay inert in residual network but appear saturated in certificate", () => {
    const edges = [
      { from: 0, to: 1, cap: 0 },
      { from: 0, to: 2, cap: 2 },
      { from: 1, to: 3, cap: 5 },
      { from: 2, to: 3, cap: 2 },
    ];
    const result = maxFlow(4, edges);
    expect(result.ok).toBe(true);
    expect(result.maxFlow).toBe(2);
    expect(result.steps.length).toBe(1);
    expect(result.flows[0]).toBe(0);
    expect(residualArcs(4, edges, result.flows).some((arc) => arc.edge === 0)).toBe(false);
    const certificate = cutCertificate(4, edges, result.flows);
    expect(certificate.tight).toBe(true);
    expect(certificate.capacity).toBe(2);
    expect(certificate.forward.find((witness) => witness.edge === 0)).toMatchObject({
      cap: 0,
      flow: 0,
      saturated: true,
    });
  });

  test("source=sink and out-of-range guards reject invalid networks", () => {
    expect(validateNetwork(1, [])).not.toBeNull();
    expect(validateNetwork(0, [])).not.toBeNull();
    expect(validateNetwork(9, [])).not.toBeNull();
    expect(maxFlow(1, []).ok).toBe(false);
    expect(maxFlow(1, []).steps).toEqual([]);
    expect(validateNetwork(2, [{ from: 0, to: 1, cap: 1 }])).toBeNull();
    expect(validateNetwork(3, [{ from: 0, to: 1, cap: 1.5 }])).not.toBeNull();
    expect(validateNetwork(3, [{ from: 0, to: 1, cap: Number.NaN }])).not.toBeNull();
    expect(validateNetwork(3, [{ from: 0, to: 1, cap: Number.POSITIVE_INFINITY }])).not.toBeNull();
    expect(validateNetwork(3, [{ from: 0, to: 1, cap: MAX_FLOW_CAPACITY + 1 }])).not.toBeNull();
    expect(validateNetwork(3, [{ from: 0, to: 3, cap: 1 }])).not.toBeNull();
  });

  test("capacity input accepts only integers 0..999 and explains invalid text", () => {
    expect(MAX_FLOW_CAPACITY).toBe(999);
    expect(parseCapacity("0")).toEqual({ ok: true, cap: 0 });
    expect(parseCapacity("7")).toEqual({ ok: true, cap: 7 });
    expect(parseCapacity(" 42 ")).toEqual({ ok: true, cap: 42 });
    expect(parseCapacity("999")).toEqual({ ok: true, cap: 999 });
    for (const raw of ["", "   ", "1.5", "1e3", "-1", "1000", "abc", "+5"]) {
      const parsed = parseCapacity(raw);
      expect(parsed.ok).toBe(false);
      if (!parsed.ok) expect(parsed.error).toContain("целым числом от 0 до 999");
    }
  });

  test("missing-edge finder skips occupied pairs and reports when complete", () => {
    const partial = [
      { from: 0, to: 1, cap: 1 },
      { from: 0, to: 1, cap: 4 },
      { from: 0, to: 2, cap: 1 },
      { from: 1, to: 0, cap: 1 },
      { from: 1, to: 2, cap: 1 },
      { from: 2, to: 0, cap: 1 },
    ];
    expect(findMissingEdge(3, partial)).toEqual({ from: 2, to: 1, cap: 1 });
    expect(findMissingEdge(3, [...partial, { from: 2, to: 1, cap: 1 }])).toBeNull();
    expect(findMissingEdge(2, [])).toEqual({ from: 0, to: 1, cap: 1 });
  });

  test("layout places every supported network inside the viewBox without overlaps", () => {
    expect(flowLayout(4)).toEqual([
      [70, 160],
      [260, 70],
      [260, 250],
      [500, 160],
    ]);
    for (let n = 3; n <= 8; n++) {
      const points = flowLayout(n);
      expect(points).toHaveLength(n);
      expect(new Set(points.map(([x, y]) => `${x},${y}`)).size).toBe(n);
      for (const [x, y] of points) {
        expect(x).toBeGreaterThanOrEqual(24);
        expect(x).toBeLessThanOrEqual(FLOW_VIEWBOX.width - 24);
        expect(y).toBeGreaterThanOrEqual(24);
        expect(y).toBeLessThanOrEqual(FLOW_VIEWBOX.height - 24);
      }
    }
  });
});

describe("residual reachability, decomposition and cut certificate", () => {
  test("reachability tracks multiple augmentation phases until t becomes unreachable", () => {
    const preset = required(presetById("book"));
    const result = maxFlow(preset.n, preset.edges);
    expect(result.ok).toBe(true);
    expect(residualReachable(preset.n, preset.edges, [0, 0, 0, 0, 0])).toEqual([0, 1, 2, 3]);
    expect(residualReachable(preset.n, preset.edges, result.steps[0].flows)).toContain(3);
    expect(residualReachable(preset.n, preset.edges, result.steps[1].flows)).toContain(3);
    expect(residualReachable(preset.n, preset.edges, result.flows)).toEqual([0, 1, 2]);
    expect(residualReachable(preset.n, preset.edges, result.flows)).toEqual(result.cut.left);
  });

  test("flow decomposition reconstructs every preset's final flows", () => {
    for (const preset of FLOW_PRESETS) {
      const result = maxFlow(preset.n, preset.edges);
      const decomp = decomposeFlow(preset.n, preset.edges, result.flows);
      expect(decomp.total).toBe(result.maxFlow);
      expect(decomp.cycles).toEqual([]);
      expect(certificateReconstructsFlows(preset.n, preset.edges, result.flows, decomp)).toBe(true);
    }
  });

  test("flow decomposition separates a residual circulation from s-t paths", () => {
    const edges = [
      { from: 0, to: 1, cap: 2 },
      { from: 1, to: 3, cap: 2 },
      { from: 1, to: 2, cap: 1 },
      { from: 2, to: 1, cap: 1 },
    ];
    const flows = [2, 2, 1, 1];
    const decomp = decomposeFlow(4, edges, flows);
    expect(decomp.paths).toEqual([{ path: [0, 1, 3], edges: [0, 1], amount: 2 }]);
    expect(decomp.cycles).toEqual([{ path: [1, 2, 1], edges: [2, 3], amount: 1 }]);
    expect(decomp.total).toBe(2);
    expect(certificateReconstructsFlows(4, edges, flows, decomp)).toBe(true);
    expect(decomposeFlow(4, edges, [0, 0, 0, 0])).toEqual({ paths: [], cycles: [], total: 0 });
  });

  test("cut certificate lists forward saturated and backward empty edges", () => {
    const preset = required(presetById("book"));
    const result = maxFlow(preset.n, preset.edges);
    const certificate = cutCertificate(preset.n, preset.edges, result.flows);
    expect(certificate.left).toEqual([0, 1, 2]);
    expect(certificate.right).toEqual([3]);
    expect(certificate.capacity).toBe(7);
    expect(certificate.flowOnCut).toBe(7);
    expect(certificate.forward.map((witness) => [witness.from, witness.to])).toEqual([
      [1, 3],
      [2, 3],
    ]);
    expect(certificate.forward.every((witness) => witness.saturated)).toBe(true);
    expect(certificate.backward).toEqual([]);
    expect(certificate.tight).toBe(true);

    const backwardEdges = [
      { from: 0, to: 3, cap: 1 },
      { from: 0, to: 1, cap: 2 },
      { from: 1, to: 3, cap: 2 },
      { from: 1, to: 0, cap: 5 },
    ];
    const backwardResult = maxFlow(4, backwardEdges);
    expect(backwardResult.maxFlow).toBe(3);
    const backwardCertificate = cutCertificate(4, backwardEdges, backwardResult.flows);
    expect(backwardCertificate.left).toEqual([0]);
    expect(backwardCertificate.tight).toBe(true);
    expect(backwardCertificate.backward).toEqual([{ edge: 3, from: 1, to: 0, cap: 5, flow: 0, saturated: false }]);
    expect(backwardCertificate.forward.every((witness) => witness.saturated)).toBe(true);
    expect(backwardCertificate.capacity).toBe(backwardCertificate.flowOnCut);
  });

  test("every preset yields a tight certificate matching its max flow", () => {
    for (const preset of FLOW_PRESETS) {
      const result = maxFlow(preset.n, preset.edges);
      const certificate = cutCertificate(preset.n, preset.edges, result.flows);
      expect(certificate.tight).toBe(true);
      expect(certificate.capacity).toBe(result.maxFlow);
      expect(certificate.flowOnCut).toBe(result.maxFlow);
      expect(certificate.left).toEqual(result.cut.left);
      expect(certificate.forward.map((witness) => witness.edge)).toEqual(result.cut.edges);
    }
  });
});

describe("bipartite matching, König cover and Hall witness", () => {
  test("matching preset is the K2,2 flow reduction", () => {
    const bipartite = required(matchingPresetById("matching"));
    const flowPreset = required(presetById("matching"));
    expect(bipartite.left).toBe(2);
    expect(bipartite.right).toBe(2);
    expect(bipartite.edges).toHaveLength(4);
    const reduction = bipartiteFlowNetwork(bipartite.left, bipartite.right, bipartite.edges);
    expect(reduction.n).toBe(6);
    expect(reduction.edges).toEqual(flowPreset.edges);
    expect(flowPreset.n).toBe(reduction.n);
    expect(flowPreset.description).toContain("b→d");
    expect(bipartiteNames(2, 2)).toEqual({ left: ["a", "b"], right: ["c", "d"] });

    const result = bipartiteMatching(bipartite.left, bipartite.right, bipartite.edges);
    expect(result.ok).toBe(true);
    expect(result.size).toBe(2);
    expect(result.perfect).toBe(true);
    expect(result.saturatesLeft).toBe(true);
    expect(result.saturatesRight).toBe(true);
    expect(result.hallHolds).toBe(true);
    expect(result.hallWitness).toBeNull();
    expect(hallWitnesses(bipartite.left, bipartite.right, bipartite.edges)).toEqual([]);
    expect(result.flow.ok).toBe(true);
    expect(result.flow.maxFlow).toBe(2);
    expect(result.flow.cut.capacity).toBe(2);
    expect(result.cover).toEqual({ left: [0, 1], right: [], size: 2, coversAllEdges: true });
    expect(result.matching).toHaveLength(2);
    expect(new Set(result.matching.map((item) => item.left)).size).toBe(2);
    expect(new Set(result.matching.map((item) => item.right)).size).toBe(2);
    for (const item of result.matching) {
      expect(bipartite.edges[item.edge]).toEqual({ left: item.left, right: item.right });
    }
  });

  test("Hall-deficient preset yields König cover and alternating witness", () => {
    const bipartite = required(matchingPresetById("hall"));
    const result = bipartiteMatching(bipartite.left, bipartite.right, bipartite.edges);
    expect(result.ok).toBe(true);
    expect(result.size).toBe(2);
    expect(result.flow.maxFlow).toBe(2);
    expect(result.saturatesLeft).toBe(false);
    expect(result.saturatesRight).toBe(true);
    expect(result.perfect).toBe(false);
    expect(result.hallHolds).toBe(false);
    expect(result.unmatchedLeft).toEqual([2]);
    expect(result.reachableLeft).toEqual([1, 2]);
    expect(result.reachableRight).toEqual([0]);
    expect(result.hallWitness).toEqual({ left: [1, 2], neighbors: [0], deficiency: 1 });
    expect(result.cover).toEqual({ left: [0], right: [0], size: 2, coversAllEdges: true });
    expect(result.cover.size).toBe(result.size);
    expect(hallWitnesses(bipartite.left, bipartite.right, bipartite.edges)).toEqual([
      { left: [1, 2], neighbors: [0], deficiency: 1 },
      { left: [0, 1, 2], neighbors: [0, 1], deficiency: 1 },
    ]);

    const { reduction } = result;
    const reachable = [
      0,
      ...result.reachableLeft.map((index) => 1 + index),
      ...result.reachableRight.map((index) => 1 + bipartite.left + index),
    ];
    expect(result.flow.reachable).toEqual([...reachable].sort((a, b) => a - b));
    expect(result.flow.cut.capacity).toBe(result.size);
    expect(result.flow.cut.edges).toEqual([
      ...result.cover.left.map((index) => reduction.sourceEdges[index]),
      ...result.cover.right.map((index) => reduction.sinkEdges[index]),
    ]);
  });

  test("cycle preset has a perfect matching and König cover equal to X", () => {
    const bipartite = required(matchingPresetById("cycle"));
    const result = bipartiteMatching(bipartite.left, bipartite.right, bipartite.edges);
    expect(result.ok).toBe(true);
    expect(result.size).toBe(3);
    expect(result.perfect).toBe(true);
    expect(result.saturatesLeft).toBe(true);
    expect(result.saturatesRight).toBe(true);
    expect(result.hallHolds).toBe(true);
    expect(result.hallWitness).toBeNull();
    expect(result.cover).toEqual({ left: [0, 1, 2], right: [], size: 3, coversAllEdges: true });
    expect(hallWitnesses(bipartite.left, bipartite.right, bipartite.edges)).toEqual([]);
    expect(result.flow.cut.capacity).toBe(3);
    expect(result.flow.steps).toHaveLength(3);
  });

  test("Hall holds when only the smaller side can be saturated", () => {
    const edges = [
      { left: 0, right: 0 },
      { left: 0, right: 1 },
      { left: 0, right: 2 },
      { left: 1, right: 0 },
      { left: 1, right: 1 },
      { left: 1, right: 2 },
    ];
    const result = bipartiteMatching(2, 3, edges);
    expect(result.ok).toBe(true);
    expect(result.size).toBe(2);
    expect(result.saturatesLeft).toBe(true);
    expect(result.saturatesRight).toBe(false);
    expect(result.perfect).toBe(false);
    expect(result.hallHolds).toBe(true);
    expect(result.hallWitness).toBeNull();
    expect(result.cover).toEqual({ left: [0, 1], right: [], size: 2, coversAllEdges: true });
    expect(hallWitnesses(2, 3, edges)).toEqual([]);
  });

  test("empty graph exposes the full left side as a Hall witness", () => {
    const result = bipartiteMatching(2, 2, []);
    expect(result.ok).toBe(true);
    expect(result.size).toBe(0);
    expect(result.saturatesLeft).toBe(false);
    expect(result.reachableLeft).toEqual([0, 1]);
    expect(result.reachableRight).toEqual([]);
    expect(result.cover).toEqual({ left: [], right: [], size: 0, coversAllEdges: true });
    expect(result.hallWitness).toEqual({ left: [0, 1], neighbors: [], deficiency: 2 });
    expect(hallWitnesses(2, 2, [])).toEqual([
      { left: [0], neighbors: [], deficiency: 1 },
      { left: [1], neighbors: [], deficiency: 1 },
      { left: [0, 1], neighbors: [], deficiency: 2 },
    ]);
    expect(result.flow.maxFlow).toBe(0);
  });

  test("every matching preset has a tight flow reduction and valid König cover", () => {
    for (const preset of MATCHING_PRESETS) {
      const result = bipartiteMatching(preset.left, preset.right, preset.edges);
      expect(result.ok).toBe(true);
      expect(result.flow.ok).toBe(true);
      expect(result.flow.maxFlow).toBe(result.size);
      expect(result.flow.cut.capacity).toBe(result.size);
      expect(result.cover.size).toBe(result.size);
      expect(result.cover.coversAllEdges).toBe(true);
      expect(result.size).toBe(bruteForceMatchingSize(preset.left, preset.edges));
      const usedLeft = new Set<number>();
      const usedRight = new Set<number>();
      for (const item of result.matching) {
        expect(usedLeft.has(item.left)).toBe(false);
        expect(usedRight.has(item.right)).toBe(false);
        expect(preset.edges[item.edge]).toEqual({ left: item.left, right: item.right });
        usedLeft.add(item.left);
        usedRight.add(item.right);
      }
      for (const edge of preset.edges) {
        expect(result.cover.left.includes(edge.left) || result.cover.right.includes(edge.right)).toBe(true);
      }
      if (result.hallHolds) {
        expect(result.hallWitness).toBeNull();
      } else {
        const witness = required(result.hallWitness);
        expect(witness.deficiency).toBe(witness.left.length - witness.neighbors.length);
        expect(witness.deficiency).toBeGreaterThan(0);
        const actualNeighbors = [
          ...new Set(preset.edges.filter((edge) => witness.left.includes(edge.left)).map((edge) => edge.right)),
        ].sort((a, b) => a - b);
        expect(witness.neighbors).toEqual(actualNeighbors);
        expect(witness.deficiency).toBe(preset.left - result.size);
      }
    }
  });

  test("invalid bipartite inputs are rejected", () => {
    expect(validateBipartite(3, 3, [])).toBeNull();
    expect(validateBipartite(-1, 2, [])).not.toBeNull();
    expect(validateBipartite(1.5, 2, [])).not.toBeNull();
    expect(validateBipartite(4, 3, [])).not.toBeNull();
    expect(validateBipartite(2, 2, [{ left: 2, right: 0 }])).not.toBeNull();
    expect(validateBipartite(2, 2, [{ left: 0, right: 2 }])).not.toBeNull();
    expect(
      validateBipartite(2, 2, [
        { left: 0, right: 0 },
        { left: 0, right: 0 },
      ]),
    ).not.toBeNull();
    expect(validateBipartite(2, 2, [{ left: 0.5, right: 0 }])).not.toBeNull();
    expect(bipartiteMatching(4, 3, []).ok).toBe(false);
    expect(
      bipartiteMatching(2, 2, [
        { left: 0, right: 0 },
        { left: 0, right: 0 },
      ]).ok,
    ).toBe(false);
    expect(
      hallWitnesses(2, 2, [
        { left: 0, right: 0 },
        { left: 0, right: 0 },
      ]),
    ).toEqual([]);
  });

  test("all 3x2 bipartite graphs satisfy König, Hall and reduction invariants", () => {
    for (let mask = 0; mask < 64; mask++) {
      const edges: { left: number; right: number }[] = [];
      for (let left = 0; left < 3; left++) {
        for (let right = 0; right < 2; right++) {
          if ((mask & (1 << (left * 2 + right))) !== 0) edges.push({ left, right });
        }
      }
      const result = bipartiteMatching(3, 2, edges);
      expect(result.ok).toBe(true);
      const expectedSize = bruteForceMatchingSize(3, edges);
      expect(result.size).toBe(expectedSize);
      expect(result.flow.maxFlow).toBe(expectedSize);
      expect(result.flow.cut.capacity).toBe(expectedSize);
      expect(result.cover.size).toBe(expectedSize);
      expect(result.cover.coversAllEdges).toBe(true);
      const allWitnesses = hallWitnesses(3, 2, edges);
      expect(allWitnesses.length > 0).toBe(expectedSize < 3);
      if (expectedSize < 3) {
        const witness = required(result.hallWitness);
        expect(witness.left.length - witness.neighbors.length).toBe(3 - expectedSize);
        expect(allWitnesses.some((item) => item.left.join(",") === witness.left.join(","))).toBe(true);
        expect(result.hallHolds).toBe(false);
      } else {
        expect(result.hallWitness).toBeNull();
        expect(result.hallHolds).toBe(true);
      }
    }
  });
});

function bruteForceMatchingSize(left: number, edges: { left: number; right: number }[]): number {
  const search = (leftIndex: number, usedRight: Set<number>): number => {
    if (leftIndex === left) return 0;
    let best = search(leftIndex + 1, usedRight);
    for (const edge of edges) {
      if (edge.left !== leftIndex || usedRight.has(edge.right)) continue;
      const next = new Set(usedRight);
      next.add(edge.right);
      best = Math.max(best, 1 + search(leftIndex + 1, next));
    }
    return best;
  };
  return search(0, new Set<number>());
}

function certificateReconstructsFlows(
  n: number,
  edges: { from: number; to: number; cap: number }[],
  flows: number[],
  decomp: FlowDecomposition,
): boolean {
  const reconstructed = edges.map(() => 0);
  const checkChain = (path: number[], edgeIndexes: number[], amount: number) => {
    if (!(amount > 0) || path.length !== edgeIndexes.length + 1) return false;
    for (let index = 0; index < edgeIndexes.length; index++) {
      const edge = edges[edgeIndexes[index]];
      if (edge.from !== path[index] || edge.to !== path[index + 1]) return false;
      reconstructed[edgeIndexes[index]] += amount;
    }
    return true;
  };
  for (const item of [...decomp.paths, ...decomp.cycles]) {
    if (!checkChain(item.path, item.edges, item.amount)) return false;
  }
  for (const item of decomp.paths) {
    if (item.path[0] !== 0 || item.path[item.path.length - 1] !== n - 1) return false;
  }
  return reconstructed.every((value, index) => value === flows[index]);
}
