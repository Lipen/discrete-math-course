import { describe, expect, test } from "bun:test";
import { FLOW_PRESETS, flowLayout } from "../src/labs/flow/model";
import { circularLayout, forceLayout, type GraphEdge, type GraphNode } from "../src/labs/shared/graph-layout";

const nodes: GraphNode[] = [
  { id: "a", x: 20, y: 20, label: "A" },
  { id: "b", x: 20, y: 20, label: "B" },
  { id: "c", x: 100, y: 100, label: "C" },
];
const edges: GraphEdge[] = [
  { id: "ab", from: "a", to: "b", label: "0" },
  { id: "bc", from: "b", to: "c", label: "1" },
];

describe("force layout", () => {
  test("preserves node ids, labels and bounds", () => {
    const laid = forceLayout(nodes, edges, { width: 600, height: 300 });
    expect(laid.map((node) => node.id)).toEqual(["a", "b", "c"]);
    expect(laid.map((node) => node.label)).toEqual(["A", "B", "C"]);
    for (const node of laid) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
      expect(node.x).toBeGreaterThanOrEqual(8);
      expect(node.y).toBeGreaterThanOrEqual(8);
      expect(node.x).toBeLessThanOrEqual(592);
      expect(node.y).toBeLessThanOrEqual(292);
    }
  });

  test("places nodes evenly on a deterministic circle", () => {
    const laid = circularLayout(nodes, { width: 600, height: 300, padding: 30 });
    expect(laid.map((node) => node.id)).toEqual(["a", "b", "c"]);
    expect(laid).toEqual(circularLayout(nodes, { width: 600, height: 300, padding: 30 }));
    const radius = Math.min(600, 300) / 2 - 30;
    for (const node of laid) {
      expect(Math.hypot(node.x - 300, node.y - 150)).toBeCloseTo(radius, 5);
      expect(node.x).toBeGreaterThanOrEqual(30);
      expect(node.x).toBeLessThanOrEqual(570);
      expect(node.y).toBeGreaterThanOrEqual(30);
      expect(node.y).toBeLessThanOrEqual(270);
    }
    const one = circularLayout([{ id: "solo", x: 10, y: 10 }], { width: 600, height: 300 });
    expect(one[0].x).toBe(300);
    expect(one[0].y).toBe(150);
    expect(circularLayout([], { width: 600, height: 300 })).toEqual([]);
  });

  test("separates overlapping nodes and is deterministic", () => {
    const first = forceLayout(nodes, edges, { width: 600, height: 300 });
    const second = forceLayout(nodes, edges, { width: 600, height: 300 });
    expect(first).toEqual(second);
    const a = first[0];
    const b = first[1];
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(25);
  });

  test("spreads a flow network across the canvas with label clearance", () => {
    const flowNodes: GraphNode[] = [
      { id: "s", x: 70, y: 160, label: "s" },
      { id: "a", x: 260, y: 70, label: "a" },
      { id: "b", x: 260, y: 250, label: "b" },
      { id: "t", x: 500, y: 160, label: "t" },
    ];
    const flowEdges: GraphEdge[] = [
      { id: "sa", from: "s", to: "a", label: "0/5" },
      { id: "sb", from: "s", to: "b", label: "0/3" },
      { id: "at", from: "a", to: "t", label: "0/3" },
      { id: "bt", from: "b", to: "t", label: "0/4" },
      { id: "ab", from: "a", to: "b", label: "0/2" },
    ];
    const laid = forceLayout(flowNodes, flowEdges, {
      width: 590,
      height: 320,
      padding: 38,
      iterations: 140,
      minDistance: 78,
    });
    for (let i = 0; i < laid.length; i++) {
      for (let j = i + 1; j < laid.length; j++) {
        expect(Math.hypot(laid[i].x - laid[j].x, laid[i].y - laid[j].y)).toBeGreaterThanOrEqual(77);
      }
      expect(laid[i].x).toBeGreaterThanOrEqual(38);
      expect(laid[i].x).toBeLessThanOrEqual(552);
      expect(laid[i].y).toBeGreaterThanOrEqual(38);
      expect(laid[i].y).toBeLessThanOrEqual(282);
    }
    const xs = laid.map((node) => node.x);
    const ys = laid.map((node) => node.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(250);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(140);
  });

  test("spreads the dense layered flow network without collapsing", () => {
    const preset = FLOW_PRESETS.find((item) => item.id === "layered");
    expect(preset).toBeDefined();
    if (!preset) return;
    const width = 590;
    const height = 320;
    const padding = 38;
    const minDistance = 78;
    const flowNodes: GraphNode[] = flowLayout(preset.n).map(([x, y], index) => ({
      id: String(index),
      x,
      y,
      label: index === 0 ? "s" : index === preset.n - 1 ? "t" : String(index),
    }));
    const flowEdges: GraphEdge[] = preset.edges.map((edge, index) => ({
      id: `e${index}`,
      from: String(edge.from),
      to: String(edge.to),
      label: "0/1",
    }));
    const laid = forceLayout(flowNodes, flowEdges, {
      width,
      height,
      padding,
      iterations: 140,
      minDistance,
    });
    for (let i = 0; i < laid.length; i++) {
      for (let j = i + 1; j < laid.length; j++) {
        expect(Math.hypot(laid[i].x - laid[j].x, laid[i].y - laid[j].y)).toBeGreaterThanOrEqual(minDistance - 1);
      }
    }
    const xs = laid.map((node) => node.x);
    const ys = laid.map((node) => node.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan((width - 2 * padding) * 0.7);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan((height - 2 * padding) * 0.7);
    expect(
      forceLayout(flowNodes, flowEdges, {
        width,
        height,
        padding,
        iterations: 140,
        minDistance,
      }),
    ).toEqual(laid);
  });

  test("handles empty, single and disconnected graphs", () => {
    expect(forceLayout([], [], { width: 600, height: 300 })).toEqual([]);
    const one = forceLayout([{ id: "solo", x: 10, y: 10 }], [], { width: 600, height: 300 });
    expect(one[0].x).toBe(300);
    expect(one[0].y).toBe(150);
    const spaced = forceLayout(nodes, edges, { width: 600, height: 300, minDistance: 70 });
    for (let i = 0; i < spaced.length; i++) {
      for (let j = i + 1; j < spaced.length; j++) {
        expect(Math.hypot(spaced[i].x - spaced[j].x, spaced[i].y - spaced[j].y)).toBeGreaterThanOrEqual(69);
      }
    }
    const disconnected = forceLayout(
      [
        { id: "p", x: 20, y: 20 },
        { id: "q", x: 20, y: 20 },
      ],
      [],
      { width: 600, height: 300 },
    );
    expect(disconnected.every((node) => Number.isFinite(node.x) && Number.isFinite(node.y))).toBe(true);
    const meanCenter =
      Math.hypot(disconnected[0].x - 300, disconnected[0].y - 150) +
      Math.hypot(disconnected[1].x - 300, disconnected[1].y - 150);
    expect(meanCenter).toBeLessThan(500);
  });
});
