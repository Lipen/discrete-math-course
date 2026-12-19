import { describe, expect, test } from "bun:test";
import { nodePorts, portKey } from "../src/domain/circuit/netlist";
import { CIRCUIT_PRESETS, presetById } from "../src/labs/circuit/presets";
import { nodeGeometry } from "../src/labs/shared/circuit/node-geometry";
import {
  analyzeRoutes,
  type DenseRoute,
  type RouterWire,
  routeWires,
  snapToGrid,
  WIRE_GRID,
  wirePathWithHops,
} from "../src/labs/shared/circuit/wire-router";

function segments(points: Array<{ x: number; y: number }>) {
  const out = [];
  for (let index = 1; index < points.length; index++) {
    out.push({ a: points[index - 1], b: points[index] });
  }
  return out;
}

function hitsInterior(
  a: { x: number; y: number },
  b: { x: number; y: number },
  rect: { x: number; y: number; w: number; h: number },
): boolean {
  const eps = 0.05;
  if (Math.abs(a.y - b.y) < eps) {
    if (a.y <= rect.y + eps || a.y >= rect.y + rect.h - eps) return false;
    return Math.max(a.x, b.x) > rect.x + eps && Math.min(a.x, b.x) < rect.x + rect.w - eps;
  }
  if (Math.abs(a.x - b.x) < eps) {
    if (a.x <= rect.x + eps || a.x >= rect.x + rect.w - eps) return false;
    return Math.max(a.y, b.y) > rect.y + eps && Math.min(a.y, b.y) < rect.y + rect.h - eps;
  }
  return true;
}

function isGridMultiple(value: number): boolean {
  return Math.abs(value / WIRE_GRID - Math.round(value / WIRE_GRID)) < 0.01;
}

describe("grid wire router", () => {
  test("snaps node positions to the eight-pixel grid", () => {
    expect(WIRE_GRID).toBe(8);
    expect(snapToGrid(11)).toBe(8);
    expect(snapToGrid(12)).toBe(16);
    expect(snapToGrid(56)).toBe(56);
  });

  test("half-adder routes on grid, avoids other gates and branches with junctions", () => {
    const circuit = presetById("half-adder").circuit;
    const layout = circuit.nodes.map((node) => {
      const geometry = nodeGeometry(node);
      return { node, geometry };
    });
    const ports: Record<string, { x: number; y: number }> = {};
    for (const { node, geometry } of layout) {
      const spec = nodePorts(node.kind);
      spec.inputs.forEach((port, index) => {
        const point = geometry.inputs[index];
        if (point) ports[portKey(node.id, port.id)] = point;
      });
      spec.outputs.forEach((port, index) => {
        const point = geometry.outputs[index];
        if (point) ports[portKey(node.id, port.id)] = point;
      });
    }
    const requestWires: RouterWire[] = circuit.wires.map((wire) => ({
      id: wire.id,
      from: ports[portKey(wire.from.node, wire.from.port)],
      to: ports[portKey(wire.to.node, wire.to.port)],
      sourceKey: portKey(wire.from.node, wire.from.port),
      fromNode: wire.from.node,
      toNode: wire.to.node,
    }));
    const obstacles = layout.map(({ node, geometry }) => ({
      id: node.id,
      x: geometry.x,
      y: geometry.y,
      w: geometry.w,
      h: geometry.h,
    }));
    const routed = routeWires(requestWires, obstacles, { width: 960, height: 480 });
    expect(Object.keys(routed.wires).length).toBe(circuit.wires.length);
    expect(routed.junctions.length).toBeGreaterThanOrEqual(2);

    for (const wire of requestWires) {
      const result = routed.wires[wire.id];
      expect(result).toBeDefined();
      const points = result.points;
      expect(points[0].x).toBeCloseTo(wire.from.x, 1);
      expect(points[0].y).toBeCloseTo(wire.from.y, 1);
      expect(points[points.length - 1].x).toBeCloseTo(wire.to.x, 1);
      expect(points[points.length - 1].y).toBeCloseTo(wire.to.y, 1);
      expect(points[1].x).toBeGreaterThanOrEqual(wire.from.x);
      expect(points[points.length - 2].x).toBeLessThanOrEqual(wire.to.x);
      for (const point of points.slice(1, -1)) {
        expect(isGridMultiple(point.x)).toBe(true);
        expect(isGridMultiple(point.y)).toBe(true);
      }
      for (const segment of segments(points)) {
        const horizontal = Math.abs(segment.a.y - segment.b.y) < 0.01;
        const vertical = Math.abs(segment.a.x - segment.b.x) < 0.01;
        expect(horizontal || vertical).toBe(true);
        for (const obstacle of obstacles) {
          if (obstacle.id === wire.fromNode || obstacle.id === wire.toNode) continue;
          expect(hitsInterior(segment.a, segment.b, obstacle)).toBe(false);
        }
      }
    }
  });

  test("all presets route around unrelated components and stay on grid", () => {
    for (const preset of CIRCUIT_PRESETS) {
      const circuit = preset.circuit;
      const layout = circuit.nodes.map((node) => ({ node, geometry: nodeGeometry(node) }));
      const ports: Record<string, { x: number; y: number }> = {};
      for (const { node, geometry } of layout) {
        const spec = nodePorts(node.kind);
        spec.inputs.forEach((port, index) => {
          const point = geometry.inputs[index];
          if (point) ports[portKey(node.id, port.id)] = point;
        });
        spec.outputs.forEach((port, index) => {
          const point = geometry.outputs[index];
          if (point) ports[portKey(node.id, port.id)] = point;
        });
      }
      const requestWires: RouterWire[] = circuit.wires.map((wire) => ({
        id: wire.id,
        from: ports[portKey(wire.from.node, wire.from.port)],
        to: ports[portKey(wire.to.node, wire.to.port)],
        sourceKey: portKey(wire.from.node, wire.from.port),
        fromNode: wire.from.node,
        toNode: wire.to.node,
      }));
      const obstacles = layout.map(({ node, geometry }) => ({
        id: node.id,
        x: geometry.x,
        y: geometry.y,
        w: geometry.w,
        h: geometry.h,
      }));
      const routed = routeWires(requestWires, obstacles, { width: 960, height: 480 });
      for (const wire of requestWires) {
        const result = routed.wires[wire.id];
        expect(result).toBeDefined();
        for (const point of result.points.slice(1, -1)) {
          expect(isGridMultiple(point.x)).toBe(true);
          expect(isGridMultiple(point.y)).toBe(true);
        }
        for (const segment of segments(result.points)) {
          for (const obstacle of obstacles) {
            if (obstacle.id === wire.fromNode || obstacle.id === wire.toNode) continue;
            expect(hitsInterior(segment.a, segment.b, obstacle)).toBe(false);
          }
        }
      }
    }
  });

  test("routes around an obstacle between source and target", () => {
    const source = { id: "src", x: 40, y: 80, w: 80, h: 48 };
    const blocker = { id: "block", x: 176, y: 48, w: 96, h: 112 };
    const sink = { id: "dst", x: 360, y: 80, w: 80, h: 48 };
    const result = routeWires(
      [
        {
          id: "w",
          from: { x: 120, y: 104 },
          to: { x: 360, y: 104 },
          sourceKey: "src:y",
          fromNode: "src",
          toNode: "dst",
        },
      ],
      [source, blocker, sink],
      { width: 960, height: 480 },
    );
    const points = result.wires.w.points;
    expect(points[0]).toEqual({ x: 120, y: 104 });
    expect(points[points.length - 1]).toEqual({ x: 360, y: 104 });
    expect(points.length).toBeGreaterThan(2);
    for (const segment of segments(points)) {
      expect(hitsInterior(segment.a, segment.b, blocker)).toBe(false);
    }
  });

  test("marks perpendicular wire crossings with hops", () => {
    const routes: DenseRoute[] = [
      {
        id: "h",
        sourceKey: "a",
        points: [
          { x: 0, y: 40 },
          { x: 120, y: 40 },
        ],
      },
      {
        id: "v",
        sourceKey: "b",
        points: [
          { x: 60, y: 0 },
          { x: 60, y: 80 },
        ],
      },
    ];
    const result = analyzeRoutes(routes);
    expect(result.junctions).toEqual([]);
    expect(result.hops.h).toContainEqual({ x: 60, y: 40, orientation: "h" });
    const path = wirePathWithHops(routes[0].points, result.hops.h);
    expect(path.startsWith("M 0 40")).toBe(true);
    expect(path).toContain("Q");
    expect(path.endsWith("L 120 40")).toBe(true);
  });

  test("adds a junction dot at a shared-source branch point", () => {
    const routes: DenseRoute[] = [
      {
        id: "a",
        sourceKey: "src:y",
        points: [
          { x: 8, y: 8 },
          { x: 56, y: 8 },
          { x: 120, y: 8 },
        ],
      },
      {
        id: "b",
        sourceKey: "src:y",
        points: [
          { x: 8, y: 8 },
          { x: 56, y: 8 },
          { x: 56, y: 88 },
        ],
      },
    ];
    const result = analyzeRoutes(routes);
    expect(result.hops).toEqual({});
    expect(result.junctions.some((junction) => junction.x === 56 && junction.y === 8)).toBe(true);
    expect(result.junctions.some((junction) => junction.x === 8 && junction.y === 8)).toBe(false);
  });

  test("draws a vertical bridge when the vertical wire hops", () => {
    const points = [
      { x: 40, y: 0 },
      { x: 40, y: 100 },
    ];
    const path = wirePathWithHops(points, [{ x: 40, y: 50, orientation: "v" }]);
    expect(path.startsWith("M 40 0")).toBe(true);
    expect(path).toContain("Q");
    expect(path.endsWith("L 40 100")).toBe(true);
  });
});
