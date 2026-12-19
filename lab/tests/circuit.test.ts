import { describe, expect, test } from "bun:test";
import { initialState, type Mode } from "../src/labs/latches/model";
import { buildSchematic } from "../src/labs/latches/schematics";
import { gateGeometry } from "../src/labs/shared/circuit/geometry";

describe("circuit gate primitives", () => {
  test("binary gates have two left inputs and a right output", () => {
    for (const kind of ["and", "or", "nor", "nand", "xor"] as const) {
      const geometry = gateGeometry(kind, 100, 50, 66, 44);
      expect(geometry.inputs.length).toBe(2);
      for (const port of geometry.inputs) {
        expect(port.x).toBeLessThan(100 + 66 / 2);
        expect(port.y).toBeGreaterThan(50);
        expect(port.y).toBeLessThan(94);
      }
      expect(geometry.output.x).toBeGreaterThanOrEqual(100 + 66);
      expect(geometry.output.y).toBe(72);
    }
  });

  test("only inverting gates carry a bubble on the output", () => {
    expect(gateGeometry("not", 0, 0, 44, 36).bubble).toBeDefined();
    expect(gateGeometry("nor", 0, 0, 66, 44).bubble).toBeDefined();
    expect(gateGeometry("nand", 0, 0, 66, 44).bubble).toBeDefined();
    expect(gateGeometry("and", 0, 0, 66, 44).bubble).toBeUndefined();
    expect(gateGeometry("or", 0, 0, 66, 44).bubble).toBeUndefined();
    expect(gateGeometry("xor", 0, 0, 66, 44).bubble).toBeUndefined();
  });
});

describe("latch schematic scenes", () => {
  for (const mode of ["sr", "dlatch", "dff"] as Mode[]) {
    test(`${mode}: every input wire approaches a port from the left`, () => {
      const scene = buildSchematic(mode, initialState(mode).history[0]);
      const gates = scene.gates.map((gate) => ({
        gate,
        geometry: gateGeometry(gate.kind, gate.x, gate.y, gate.w, gate.h),
      }));
      const inputPorts = [
        ...gates.flatMap(({ geometry }) => geometry.inputs),
        ...scene.blocks.flatMap((block) => block.inputs),
      ];
      const outputPorts = [
        ...gates.map(({ geometry }) => geometry.output),
        ...scene.blocks.flatMap((block) => block.outputs),
      ];
      const close = (a: number, b: number) => Math.abs(a - b) < 0.02;

      for (const wire of scene.wires) {
        const first = wire.points[0];
        const last = wire.points[wire.points.length - 1];
        const afterFirst = wire.points[1];
        const beforeLast = wire.points[wire.points.length - 2];
        const input = inputPorts.find((port) => close(port.x, last.x) && close(port.y, last.y));
        if (input) {
          expect(close(beforeLast.y, input.y)).toBe(true);
          expect(beforeLast.x).toBeLessThanOrEqual(input.x);
        }
        const output = outputPorts.find((port) => close(port.x, first.x) && close(port.y, first.y));
        if (output) {
          expect(close(afterFirst.y, output.y)).toBe(true);
          expect(afterFirst.x).toBeGreaterThanOrEqual(output.x);
        }
      }
    });
  }
});
