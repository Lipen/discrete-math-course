import { describe, expect, test } from "bun:test";
import { initialState, type Mode } from "../src/labs/latches/model";
import { buildSchematic } from "../src/labs/latches/schematics";
import { gateGeometry, type Point } from "../src/labs/shared/circuit/geometry";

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

      const rects = [
        ...gates.map(({ gate, geometry }) => {
          const curved = gate.kind === "or" || gate.kind === "nor" || gate.kind === "xor";
          const left = curved ? geometry.inputs[0].x : gate.x;
          return {
            name: `${gate.kind}@${gate.x},${gate.y}`,
            x: left,
            y: gate.y,
            w: geometry.output.x - left,
            h: gate.h,
          };
        }),
        ...scene.blocks.map((block) => ({
          name: block.title,
          x: block.x,
          y: block.y,
          w: block.w,
          h: block.h,
        })),
      ];
      const eps = 0.6;
      const hitsInterior = (a: Point, b: Point, rect: { x: number; y: number; w: number; h: number }) => {
        if (Math.abs(a.y - b.y) < 1e-6) {
          const x1 = Math.min(a.x, b.x);
          const x2 = Math.max(a.x, b.x);
          return a.y > rect.y + eps && a.y < rect.y + rect.h - eps && x1 < rect.x + rect.w - eps && x2 > rect.x + eps;
        }
        if (Math.abs(a.x - b.x) < 1e-6) {
          const y1 = Math.min(a.y, b.y);
          const y2 = Math.max(a.y, b.y);
          return a.x > rect.x + eps && a.x < rect.x + rect.w - eps && y1 < rect.y + rect.h - eps && y2 > rect.y + eps;
        }
        return false;
      };
      for (const wire of scene.wires) {
        for (let index = 1; index < wire.points.length; index++) {
          const a = wire.points[index - 1];
          const b = wire.points[index];
          for (const rect of rects) {
            expect(hitsInterior(a, b, rect)).toBe(false);
          }
        }
      }
      for (const port of inputPorts) {
        expect(
          scene.wires.some((wire) => {
            const last = wire.points[wire.points.length - 1];
            return close(port.x, last.x) && close(port.y, last.y);
          }),
        ).toBe(true);
      }
      for (const port of outputPorts) {
        expect(
          scene.wires.some((wire) => {
            const first = wire.points[0];
            return close(port.x, first.x) && close(port.y, first.y);
          }),
        ).toBe(true);
      }
    });
  }

  test("SR captions follow the selected phase", () => {
    const base = initialState("sr").history[0];
    const captions = (s: boolean, r: boolean, q: 0 | 1 | "X" = 0) => {
      const sample = {
        ...base,
        inputs: { ...base.inputs, s, r },
        q,
        qbar: q === "X" ? ("X" as const) : q === 1 ? (0 as const) : (1 as const),
      };
      return buildSchematic("sr", sample).labels.map((label) => label.text);
    };
    expect(captions(true, false)).toContain("S поднимает Q");
    expect(captions(true, false).some((text) => text.includes("обратная связь"))).toBe(false);
    expect(captions(false, true)).toContain("R опускает Q");
    expect(captions(false, false, 1)).toContain("S=R=0: хранение");
    expect(captions(false, false, 1)).toContain("обратная связь держит Q");
    expect(captions(false, false, "X")).toContain("S=R=0: гонка");
    expect(captions(false, false, "X")).toContain("обратная связь: гонка");
    expect(captions(true, true)).toContain("S=R=1: запрещено");
    expect(captions(true, true).some((text) => text.includes("обратная связь"))).toBe(false);
  });
});
