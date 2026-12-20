import { describe, expect, test } from "bun:test";
import {
  buildTruthTable,
  type Circuit,
  defaultInputs,
  nodeDepths,
  nodeValue,
  resetState,
  settle,
  simulateCircuitSequence,
  stepSequential,
  validateWire,
  type Wire,
} from "../src/domain/circuit/netlist";
import { CIRCUIT_PRESETS, defaultCircuitSequence, presetById } from "../src/labs/circuit/presets";

describe("combinational presets", () => {
  test("half-adder truth table computes XOR and AND", () => {
    const circuit = presetById("half-adder").circuit;
    const table = buildTruthTable(circuit);
    expect(table.ok).toBe(true);
    expect(table.rows).toEqual([
      { inputs: [0, 0], outputs: [0, 0] },
      { inputs: [0, 1], outputs: [1, 0] },
      { inputs: [1, 0], outputs: [1, 0] },
      { inputs: [1, 1], outputs: [0, 1] },
    ]);
  });

  test("mux selects B when S=1 and A when S=0", () => {
    const circuit = presetById("mux").circuit;
    const table = buildTruthTable(circuit);
    expect(table.ok).toBe(true);
    expect(table.rows.length).toBe(8);
    for (const row of table.rows) {
      const [a, b, s] = row.inputs;
      expect(row.outputs).toEqual([s === 1 ? b : a]);
    }
  });

  test("full adder computes sum and majority carry", () => {
    const circuit = presetById("fa").circuit;
    const table = buildTruthTable(circuit);
    expect(table.ok).toBe(true);
    for (const row of table.rows) {
      const [a, b, c] = row.inputs;
      const sum = ((a + b + c) & 1) as 0 | 1;
      const carry = (a + b + c >= 2 ? 1 : 0) as 0 | 1;
      expect(row.outputs).toEqual([sum, carry]);
    }
  });

  test("parity is XOR of three inputs", () => {
    const circuit = presetById("parity").circuit;
    const table = buildTruthTable(circuit);
    expect(table.ok).toBe(true);
    for (const row of table.rows) {
      const [a, b, c] = row.inputs;
      expect(row.outputs).toEqual([(a ^ b ^ c) as 0 | 1]);
    }
  });

  test("gates cover NOT, NAND, NOR and OR", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "a", kind: "input", x: 0, y: 0, label: "A" },
        { id: "b", kind: "input", x: 0, y: 60, label: "B" },
        { id: "n1", kind: "not", x: 100, y: 0, label: "" },
        { id: "n2", kind: "nand", x: 100, y: 60, label: "" },
        { id: "n3", kind: "nor", x: 100, y: 120, label: "" },
        { id: "n4", kind: "or", x: 100, y: 180, label: "" },
        { id: "y1", kind: "output", x: 260, y: 0, label: "N" },
        { id: "y2", kind: "output", x: 260, y: 60, label: "NA" },
        { id: "y3", kind: "output", x: 260, y: 120, label: "NO" },
        { id: "y4", kind: "output", x: 260, y: 180, label: "O" },
      ],
      wires: [
        { id: "w1", from: { node: "a", port: "y" }, to: { node: "n1", port: "a" } },
        { id: "w2", from: { node: "a", port: "y" }, to: { node: "n2", port: "a" } },
        { id: "w3", from: { node: "b", port: "y" }, to: { node: "n2", port: "b" } },
        { id: "w4", from: { node: "a", port: "y" }, to: { node: "n3", port: "a" } },
        { id: "w5", from: { node: "b", port: "y" }, to: { node: "n3", port: "b" } },
        { id: "w6", from: { node: "a", port: "y" }, to: { node: "n4", port: "a" } },
        { id: "w7", from: { node: "b", port: "y" }, to: { node: "n4", port: "b" } },
        { id: "w8", from: { node: "n1", port: "y" }, to: { node: "y1", port: "a" } },
        { id: "w9", from: { node: "n2", port: "y" }, to: { node: "y2", port: "a" } },
        { id: "w10", from: { node: "n3", port: "y" }, to: { node: "y3", port: "a" } },
        { id: "w11", from: { node: "n4", port: "y" }, to: { node: "y4", port: "a" } },
      ],
    };
    const values = settle(circuit, { a: 1, b: 0 }, resetState(circuit)).values;
    expect(nodeValue(circuit, values, "y1")).toBe(0);
    expect(nodeValue(circuit, values, "y2")).toBe(1);
    expect(nodeValue(circuit, values, "y3")).toBe(0);
    expect(nodeValue(circuit, values, "y4")).toBe(1);
    expect(validateWire(circuit, circuit.wires[0])).toBe(true);
    const bad: Wire = { id: "bad", from: { node: "a", port: "y" }, to: { node: "y1", port: "missing" } };
    expect(validateWire(circuit, bad)).toBe(false);
  });
});

describe("node depths", () => {
  test("longest path through gates sets depths", () => {
    expect(nodeDepths(presetById("half-adder").circuit)).toMatchObject({ a: 0, b: 0, x1: 1, s: 1, c: 1 });
    expect(nodeDepths(presetById("parity").circuit)).toMatchObject({ x1: 1, x2: 2, s: 2 });
    expect(nodeDepths(presetById("dff").circuit)).toMatchObject({ d: 0, c: 0, ff: 1, q: 1, qb: 1 });
  });

  test("feedback loops and unwired outputs stay bounded", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "a", kind: "input", x: 0, y: 0, label: "A" },
        { id: "n1", kind: "nor", x: 100, y: 0, label: "" },
        { id: "n2", kind: "nor", x: 200, y: 0, label: "" },
        { id: "y", kind: "output", x: 300, y: 0, label: "Y" },
        { id: "z", kind: "output", x: 300, y: 60, label: "Z" },
      ],
      wires: [
        { id: "wa", from: { node: "a", port: "y" }, to: { node: "n1", port: "a" } },
        { id: "w1", from: { node: "n1", port: "y" }, to: { node: "n2", port: "a" } },
        { id: "w2", from: { node: "n2", port: "y" }, to: { node: "n1", port: "b" } },
        { id: "w3", from: { node: "n2", port: "y" }, to: { node: "y", port: "a" } },
      ],
    };
    const depths = nodeDepths(circuit);
    expect(depths.n1).toBeGreaterThanOrEqual(1);
    expect(depths.n2).toBeGreaterThanOrEqual(1);
    expect(depths.y).toBeGreaterThanOrEqual(depths.n2);
    expect(depths.z).toBe(0);
  });
});

describe("transient levels", () => {
  test("half-adder outputs expose level-by-level transients", () => {
    const preset = presetById("half-adder");
    const result = simulateCircuitSequence(preset.circuit, defaultCircuitSequence(preset));
    expect(result.steps[1].outputTransients.s).toEqual([0, 1, 1, 1]);
    expect(result.steps[3].outputTransients.s).toEqual([1, 0, 0, 0]);
    for (const step of result.steps) {
      expect(step.outputTransients.s.at(-1)).toBe(nodeValue(preset.circuit, step.values, "s"));
      expect(step.outputTransients.c.at(-1)).toBe(nodeValue(preset.circuit, step.values, "c"));
    }
  });

  test("sequential outputs switch one level after the clock edge", () => {
    const preset = presetById("dff");
    const result = simulateCircuitSequence(preset.circuit, defaultCircuitSequence(preset));
    expect(result.steps[2].outputTransients.q).toEqual([0, 1, 1, 1]);
  });

  test("unequal path delays produce a glitch between settled values", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "a", kind: "input", x: 0, y: 0, label: "A" },
        { id: "b", kind: "input", x: 0, y: 60, label: "B" },
        { id: "c", kind: "input", x: 0, y: 120, label: "C" },
        { id: "na", kind: "not", x: 100, y: 0, label: "" },
        { id: "ab", kind: "and", x: 200, y: 0, label: "" },
        { id: "nac", kind: "and", x: 200, y: 120, label: "" },
        { id: "o", kind: "or", x: 300, y: 60, label: "" },
        { id: "y", kind: "output", x: 400, y: 60, label: "Y" },
      ],
      wires: [
        { id: "w1", from: { node: "a", port: "y" }, to: { node: "na", port: "a" } },
        { id: "w2", from: { node: "a", port: "y" }, to: { node: "ab", port: "a" } },
        { id: "w3", from: { node: "b", port: "y" }, to: { node: "ab", port: "b" } },
        { id: "w4", from: { node: "na", port: "y" }, to: { node: "nac", port: "a" } },
        { id: "w5", from: { node: "c", port: "y" }, to: { node: "nac", port: "b" } },
        { id: "w6", from: { node: "ab", port: "y" }, to: { node: "o", port: "a" } },
        { id: "w7", from: { node: "nac", port: "y" }, to: { node: "o", port: "b" } },
        { id: "w8", from: { node: "o", port: "y" }, to: { node: "y", port: "a" } },
      ],
    };
    const result = simulateCircuitSequence(circuit, [
      { a: 1, b: 1, c: 1 },
      { a: 0, b: 1, c: 1 },
    ]);
    expect(result.steps[1].outputTransients.y).toEqual([1, 1, 0, 1]);
    expect(nodeValue(circuit, result.steps[1].values, "y")).toBe(1);
  });
});

describe("sequential presets", () => {
  test("D flip-flop captures D only on a rising clock edge", () => {
    const circuit = presetById("dff").circuit;
    let state = resetState(circuit);
    let result = stepSequential(circuit, { d: 1, c: 0 }, state);
    state = result.state;
    expect(nodeValue(circuit, result.values, "q")).toBe(0);

    result = stepSequential(circuit, { d: 1, c: 1 }, state);
    state = result.state;
    expect(nodeValue(circuit, result.values, "q")).toBe(1);
    expect(nodeValue(circuit, result.values, "qb")).toBe(0);

    result = stepSequential(circuit, { d: 0, c: 1 }, state);
    state = result.state;
    expect(nodeValue(circuit, result.values, "q")).toBe(1);

    result = stepSequential(circuit, { d: 0, c: 0 }, state);
    state = result.state;
    expect(nodeValue(circuit, result.values, "q")).toBe(1);

    result = stepSequential(circuit, { d: 0, c: 1 }, state);
    expect(nodeValue(circuit, result.values, "q")).toBe(0);
  });

  test("D latch is transparent while C=1 and holds while C=0", () => {
    const circuit = presetById("dlatch").circuit;
    let state = resetState(circuit);
    let result = stepSequential(circuit, { d: 1, c: 1 }, state);
    state = result.state;
    expect(nodeValue(circuit, result.values, "q")).toBe(1);
    result = stepSequential(circuit, { d: 0, c: 1 }, state);
    state = result.state;
    expect(nodeValue(circuit, result.values, "q")).toBe(0);
    result = stepSequential(circuit, { d: 1, c: 0 }, state);
    state = result.state;
    expect(nodeValue(circuit, result.values, "q")).toBe(0);
    result = stepSequential(circuit, { d: 1, c: 1 }, state);
    expect(nodeValue(circuit, result.values, "q")).toBe(1);
  });

  test("shift register advances both stages on the same edge", () => {
    const circuit = presetById("shift").circuit;
    let state = resetState(circuit);
    let result = stepSequential(circuit, { d: 1, c: 0 }, state);
    state = result.state;
    expect(nodeValue(circuit, result.values, "q0")).toBe(0);
    expect(nodeValue(circuit, result.values, "q1")).toBe(0);

    result = stepSequential(circuit, { d: 1, c: 1 }, state);
    state = result.state;
    expect(nodeValue(circuit, result.values, "q0")).toBe(1);
    expect(nodeValue(circuit, result.values, "q1")).toBe(0);

    result = stepSequential(circuit, { d: 0, c: 0 }, state);
    state = result.state;
    result = stepSequential(circuit, { d: 0, c: 1 }, state);
    expect(nodeValue(circuit, result.values, "q0")).toBe(0);
    expect(nodeValue(circuit, result.values, "q1")).toBe(1);
  });

  test("truth table is blocked for sequential circuits", () => {
    const table = buildTruthTable(presetById("dff").circuit);
    expect(table.ok).toBe(false);
    expect(table.reason).toContain("память");
  });

  test("unconnected inputs and gate inputs read as zero", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "a", kind: "input", x: 0, y: 0, label: "A" },
        { id: "g", kind: "and", x: 100, y: 0, label: "" },
        { id: "y", kind: "output", x: 220, y: 0, label: "Y" },
      ],
      wires: [
        { id: "w1", from: { node: "a", port: "y" }, to: { node: "g", port: "a" } },
        { id: "w2", from: { node: "g", port: "y" }, to: { node: "y", port: "a" } },
      ],
    };
    const values = settlePresetValues(circuit, { a: 1 });
    expect(nodeValue(circuit, values, "y")).toBe(0);
  });
});

describe("default circuit sequences", () => {
  test("every preset simulates its ready stimulus sequence", () => {
    for (const preset of CIRCUIT_PRESETS) {
      const sequence = defaultCircuitSequence(preset);
      expect(sequence.length).toBeGreaterThanOrEqual(4);
      const result = simulateCircuitSequence(preset.circuit, sequence);
      expect(result.steps).toHaveLength(sequence.length);
      expect(result.steps.every((step) => step.converged)).toBe(true);
    }
  });

  test("half-adder sequence covers all input combinations", () => {
    const preset = presetById("half-adder");
    const result = simulateCircuitSequence(preset.circuit, defaultCircuitSequence(preset));
    const outputs = result.steps.map((step) => [
      nodeValue(preset.circuit, step.values, "s"),
      nodeValue(preset.circuit, step.values, "c"),
    ]);
    expect(outputs).toEqual([
      [0, 0],
      [1, 0],
      [1, 0],
      [0, 1],
    ]);
  });

  test("flip-flop sequence produces captured high and low states", () => {
    const preset = presetById("dff");
    const result = simulateCircuitSequence(preset.circuit, defaultCircuitSequence(preset));
    const qValues = result.steps.map((step) => nodeValue(preset.circuit, step.values, "q"));
    expect(qValues).toContain(1);
    expect(qValues).toContain(0);
  });

  test("shift sequence propagates a pulse through both flip-flops", () => {
    const preset = presetById("shift");
    const result = simulateCircuitSequence(preset.circuit, defaultCircuitSequence(preset));
    const q0 = result.steps.map((step) => nodeValue(preset.circuit, step.values, "q0"));
    const q1 = result.steps.map((step) => nodeValue(preset.circuit, step.values, "q1"));
    expect(q0).toContain(1);
    expect(q1).toContain(1);
    const firstQ0 = q0.indexOf(1);
    const firstQ1 = q1.indexOf(1);
    expect(firstQ0).toBeGreaterThanOrEqual(0);
    expect(firstQ1).toBeGreaterThan(firstQ0);
  });
});

function settlePresetValues(circuit: Circuit, inputs: Record<string, 0 | 1>) {
  return settle(circuit, { ...defaultInputs(circuit), ...inputs }, resetState(circuit)).values;
}
