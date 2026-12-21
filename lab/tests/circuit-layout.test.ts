/* Auto-layout invariants and preset routing quality. */

import { describe, expect, test } from "bun:test";
import type { Circuit } from "../src/domain/circuit/netlist";
import { nodePorts, portKey } from "../src/domain/circuit/netlist";
import { CIRCUIT_PRESETS } from "../src/labs/circuit/presets";
import { layoutCircuit } from "../src/labs/shared/circuit/layout";
import { EDITOR_HEIGHT, EDITOR_WIDTH, nodeGeometry } from "../src/labs/shared/circuit/node-geometry";
import { routeWires, WIRE_GRID } from "../src/labs/shared/circuit/wire-router";

function bendCount(points: Array<{ x: number; y: number }>): number {
  let bends = 0;
  for (let index = 2; index < points.length; index++) {
    const a = points[index - 2];
    const b = points[index - 1];
    const c = points[index];
    const firstHorizontal = Math.abs(a.y - b.y) < 0.01;
    const secondHorizontal = Math.abs(b.y - c.y) < 0.01;
    if (firstHorizontal !== secondHorizontal) bends++;
  }
  return bends;
}

function isGridMultiple(value: number): boolean {
  return Math.abs(value / WIRE_GRID - Math.round(value / WIRE_GRID)) < 0.01;
}

function routeBends(circuit: Circuit): number {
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
  const requestWires = circuit.wires.map((wire) => ({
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
  const routed = routeWires(requestWires, obstacles, { width: EDITOR_WIDTH, height: EDITOR_HEIGHT });
  return requestWires.reduce((sum, wire) => sum + bendCount(routed.wires[wire.id].points), 0);
}

describe("circuit auto-layout", () => {
  test("lays out every preset on the grid inside the canvas without overlaps", () => {
    for (const preset of CIRCUIT_PRESETS) {
      const laidOut = layoutCircuit(preset.circuit);
      expect(laidOut.wires).toEqual(preset.circuit.wires);
      expect(laidOut.nodes.map((node) => node.id)).toEqual(preset.circuit.nodes.map((node) => node.id));
      const margin = WIRE_GRID * 3;
      const rects = laidOut.nodes.map((node) => ({ node, geometry: nodeGeometry(node) }));
      for (const { node, geometry } of rects) {
        expect(isGridMultiple(node.x)).toBe(true);
        expect(isGridMultiple(node.y)).toBe(true);
        expect(node.x).toBeGreaterThanOrEqual(margin - 0.01);
        expect(node.y).toBeGreaterThanOrEqual(margin - 0.01);
        expect(node.x + geometry.w).toBeLessThanOrEqual(EDITOR_WIDTH - margin + 0.01);
        expect(node.y + geometry.h).toBeLessThanOrEqual(EDITOR_HEIGHT - margin + 0.01);
      }
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i].geometry;
          const b = rects[j].geometry;
          const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
          expect(overlap).toBe(false);
        }
      }
      expect(routeBends(laidOut)).toBeLessThanOrEqual(6);
    }
  });

  test("orders a simple chain left to right with straight wires", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "x", kind: "input", x: 0, y: 0, label: "X" },
        { id: "g", kind: "and", x: 0, y: 0, label: "" },
        { id: "y", kind: "output", x: 0, y: 0, label: "Y" },
      ],
      wires: [
        { id: "w1", from: { node: "x", port: "y" }, to: { node: "g", port: "a" } },
        { id: "w2", from: { node: "g", port: "y" }, to: { node: "y", port: "a" } },
      ],
    };
    const laidOut = layoutCircuit(circuit);
    const [input, gate, output] = laidOut.nodes;
    expect(input.x).toBeLessThan(gate.x);
    expect(gate.x).toBeLessThan(output.x);
    expect(routeBends(laidOut)).toBe(0);
  });

  test("keeps deep chains and crowded columns inside the canvas", () => {
    const chainNodes: Circuit["nodes"] = [{ id: "in", kind: "input", x: 0, y: 0, label: "A" }];
    const chainWires: Circuit["wires"] = [];
    let previous = "in";
    let previousPort = "y";
    for (let index = 0; index < 9; index++) {
      const id = `g${index}`;
      chainNodes.push({ id, kind: "and", x: 0, y: 0, label: "" });
      chainWires.push({ id: `w${index}`, from: { node: previous, port: previousPort }, to: { node: id, port: "a" } });
      previous = id;
      previousPort = "y";
    }
    chainNodes.push({ id: "out", kind: "output", x: 0, y: 0, label: "Y" });
    chainWires.push({ id: "wo", from: { node: previous, port: previousPort }, to: { node: "out", port: "a" } });

    const crowdedNodes: Circuit["nodes"] = Array.from({ length: 12 }, (_, index) => ({
      id: `in${index}`,
      kind: "input" as const,
      x: index * 32,
      y: index * 32,
      label: `I${index}`,
    }));

    for (const circuit of [
      { nodes: chainNodes, wires: chainWires },
      { nodes: crowdedNodes, wires: [] },
    ]) {
      const laidOut = layoutCircuit(circuit);
      const margin = WIRE_GRID * 3;
      const rects = laidOut.nodes.map((node) => ({ node, geometry: nodeGeometry(node) }));
      for (const { node, geometry } of rects) {
        expect(isGridMultiple(node.x)).toBe(true);
        expect(isGridMultiple(node.y)).toBe(true);
        expect(node.x).toBeGreaterThanOrEqual(margin - 0.01);
        expect(node.y).toBeGreaterThanOrEqual(margin - 0.01);
        expect(node.x + geometry.w).toBeLessThanOrEqual(EDITOR_WIDTH - margin + 0.01);
        expect(node.y + geometry.h).toBeLessThanOrEqual(EDITOR_HEIGHT - margin + 0.01);
      }
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i].geometry;
          const b = rects[j].geometry;
          const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
          expect(overlap).toBe(false);
        }
      }
    }
  });

  test("leaves an empty circuit unchanged", () => {
    const circuit: Circuit = { nodes: [], wires: [] };
    expect(layoutCircuit(circuit)).toEqual(circuit);
  });
});
