import { describe, expect, test } from "bun:test";
import { buildHypercube4Scene, project4D } from "../src/labs/boolean-functions/hypercube4";

describe("four-dimensional hypercube", () => {
  test("has sixteen vertices and thirty-two edges of four dimensions", () => {
    const scene = buildHypercube4Scene({
      width: 480,
      height: 380,
      yaw: 0,
      pitch: 0.45,
      twist: 0,
    });
    expect(scene.vertices.length).toBe(16);
    expect(scene.edges.length).toBe(32);
    const seen = new Set(scene.vertices.map((vertex) => vertex.bits));
    expect(seen.size).toBe(16);
    for (const vertex of scene.vertices) {
      expect(vertex.bits).toMatch(/^[01]{4}$/);
      expect(Number.isFinite(vertex.x)).toBe(true);
      expect(Number.isFinite(vertex.y)).toBe(true);
    }
    const degrees = new Map<number, number>();
    for (const edge of scene.edges) {
      expect(edge.a ^ edge.b).toBe(1 << edge.kind);
      expect(edge.key).toBe(`${Math.min(edge.a, edge.b)}-${Math.max(edge.a, edge.b)}`);
      degrees.set(edge.a, (degrees.get(edge.a) ?? 0) + 1);
      degrees.set(edge.b, (degrees.get(edge.b) ?? 0) + 1);
    }
    for (const degree of degrees.values()) expect(degree).toBe(4);
  });

  test("fits all vertices inside the viewport with distinct positions", () => {
    const scene = buildHypercube4Scene({
      width: 480,
      height: 380,
      yaw: 0,
      pitch: 0.45,
      twist: 0,
    });
    for (const vertex of scene.vertices) {
      expect(vertex.x).toBeGreaterThanOrEqual(20);
      expect(vertex.x).toBeLessThanOrEqual(460);
      expect(vertex.y).toBeGreaterThanOrEqual(20);
      expect(vertex.y).toBeLessThanOrEqual(360);
    }
    const keys = new Set(scene.vertices.map((vertex) => `${Math.round(vertex.x)}:${Math.round(vertex.y)}`));
    expect(keys.size).toBe(16);
  });

  test("4D twist moves vertices and keeps finite coordinates", () => {
    const base = project4D(0b0101, 0, 0.45, 0);
    const twisted = project4D(0b0101, 0, 0.45, Math.PI / 3);
    expect(Number.isFinite(twisted.x)).toBe(true);
    expect(Number.isFinite(twisted.y)).toBe(true);
    expect(Math.hypot(twisted.x - base.x, twisted.y - base.y)).toBeGreaterThan(0.01);
  });
});
