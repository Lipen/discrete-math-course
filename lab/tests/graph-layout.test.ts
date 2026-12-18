import { describe, expect, test } from "bun:test";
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
