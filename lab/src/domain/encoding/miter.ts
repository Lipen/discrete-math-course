/* Tseitin gate encoding and miter equivalence check for two combinational circuits. */

import type { GateType } from "./circuit";
import { CnfBuilder } from "./cnf";
import type { Built, EncodingPreset } from "./types";

export interface MiterGate {
  type: GateType;
  a: number;
  /** Ignored for NOT gates. */
  b: number;
}

export interface MiterInput {
  /** Shared input wires are indexed 0..n-1; gate outputs follow them. */
  n: number;
  left: MiterGate[];
  right: MiterGate[];
}

export interface MiterWitness {
  inputs: number[];
  row: number;
  leftValues: boolean[];
  rightValues: boolean[];
  leftOutput: boolean;
  rightOutput: boolean;
}

export interface MiterRow extends MiterWitness {
  differs: boolean;
}

export interface MiterCost {
  inputs: number;
  gates: number;
  notGates: number;
  andOrGates: number;
  xorGates: number;
  gateClauses: number;
  miterClauses: number;
  totalClauses: number;
  variables: number;
  truthTableRows: number;
  truthTableClauses: number;
}

const MITER_CLAUSES = 5;

function applyGate(type: GateType, a: boolean, b: boolean): boolean {
  if (type === "AND") return a && b;
  if (type === "OR") return a || b;
  if (type === "XOR") return a !== b;
  return !a;
}

/** Exact Tseitin clauses for z = op(a, b), matching the lecture table. */
function gateClauses(type: GateType, z: number, a: number, b: number): number[][] {
  if (type === "NOT")
    return [
      [z, a],
      [-z, -a],
    ];
  if (type === "AND")
    return [
      [-z, a],
      [-z, b],
      [z, -a, -b],
    ];
  if (type === "OR")
    return [
      [z, -a],
      [z, -b],
      [-z, a, b],
    ];
  return [
    [a, b, -z],
    [a, -b, z],
    [-a, b, z],
    [-a, -b, -z],
  ];
}

function validateCircuit(label: "A" | "B", n: number, gates: MiterGate[]): void {
  if (!gates.length) throw new Error(`В схеме ${label} нужен хотя бы один вентиль`);
  gates.forEach((gate, index) => {
    const available = n + index;
    const name = `${label === "A" ? "a" : "b"}${index + 1}`;
    const check = (wire: number, slot: string) => {
      if (!Number.isInteger(wire) || wire < 0 || wire >= available) {
        throw new Error(`Вентиль ${name} ссылается на недоступный вход ${slot}: провод ${wire}`);
      }
    };
    check(gate.a, "a");
    if (gate.type !== "NOT") check(gate.b, "b");
  });
}

function validateMiter(input: MiterInput): void {
  if (!Number.isInteger(input.n) || input.n < 1) throw new Error("Число входов должно быть не меньше 1");
  validateCircuit("A", input.n, input.left);
  validateCircuit("B", input.n, input.right);
}

function evaluateValues(n: number, gates: MiterGate[], inputs: number[]): boolean[] {
  const values = new Array<boolean>(n + gates.length);
  for (let wire = 0; wire < n; wire++) values[wire] = inputs[wire] === 1;
  for (let gate = 0; gate < gates.length; gate++) {
    const item = gates[gate];
    values[n + gate] = applyGate(item.type, values[item.a], item.type === "NOT" ? false : values[item.b]);
  }
  return values;
}

export function simulateMiter(input: MiterInput): MiterRow[] {
  validateMiter(input);
  const rows: MiterRow[] = [];
  for (let row = 0; row < 1 << input.n; row++) {
    const inputs = Array.from({ length: input.n }, (_, wire) => (row >> (input.n - 1 - wire)) & 1);
    const leftValues = evaluateValues(input.n, input.left, inputs);
    const rightValues = evaluateValues(input.n, input.right, inputs);
    const leftOutput = leftValues[leftValues.length - 1];
    const rightOutput = rightValues[rightValues.length - 1];
    rows.push({
      row,
      inputs,
      leftValues,
      rightValues,
      leftOutput,
      rightOutput,
      differs: leftOutput !== rightOutput,
    });
  }
  return rows;
}

export function miterCost(input: MiterInput): MiterCost {
  validateMiter(input);
  let notGates = 0;
  let andOrGates = 0;
  let xorGates = 0;
  for (const gate of [...input.left, ...input.right]) {
    if (gate.type === "NOT") notGates++;
    else if (gate.type === "XOR") xorGates++;
    else andOrGates++;
  }
  const gates = input.left.length + input.right.length;
  const gateClauses = notGates * 2 + andOrGates * 3 + xorGates * 4;
  const totalClauses = gateClauses + MITER_CLAUSES;
  const truthTableRows = 1 << input.n;
  return {
    inputs: input.n,
    gates,
    notGates,
    andOrGates,
    xorGates,
    gateClauses,
    miterClauses: MITER_CLAUSES,
    totalClauses,
    variables: input.n + gates + 1,
    truthTableRows,
    truthTableClauses: truthTableRows,
  };
}

export function encodeMiter(input: MiterInput): Built<MiterWitness> {
  validateMiter(input);
  const { n, left, right } = input;
  const builder = new CnfBuilder();
  builder.group("inputs", "Общие входы", "один и тот же вход $x_i$ подаётся на обе схемы");
  builder.group(
    "left",
    "Схема A: вентили Цейтина",
    "для каждого вентиля $z = \\varphi(a, b)$ — точные клаузы: NOT — 2, AND/OR — 3, XOR — 4",
  );
  builder.group(
    "right",
    "Схема B: вентили Цейтина",
    "для каждого вентиля $z = \\varphi(a, b)$ — точные клаузы: NOT — 2, AND/OR — 3, XOR — 4",
  );
  builder.group(
    "miter",
    "Митер: $m = A \\oplus B$",
    "выходы схем подаются на XOR: $m$ истинна ровно при их расхождении",
  );
  builder.group(
    "assert",
    "Выход митера равен 1",
    "единичная клауза $(m)$ ищет различающий вход; невыполнимость означает эквивалентность",
  );

  const inputVars = Array.from({ length: n }, (_, wire) => builder.var(`x${wire + 1}`, "inputs", `x_{${wire + 1}}`));

  function emitCircuit(side: "A" | "B", group: "left" | "right", gates: MiterGate[]): number[] {
    const prefix = side === "A" ? "a" : "b";
    const wires = [...inputVars];
    gates.forEach((gate, index) => {
      const z = builder.var(`${prefix}${index + 1}`, group, `${prefix}_{${index + 1}}`);
      const a = wires[gate.a];
      const b = gate.type === "NOT" ? z : wires[gate.b];
      for (const lits of gateClauses(gate.type, z, a, b)) builder.add(lits, group);
      wires.push(z);
    });
    return wires;
  }

  const leftWires = emitCircuit("A", "left", left);
  const rightWires = emitCircuit("B", "right", right);
  const leftOut = leftWires[leftWires.length - 1];
  const rightOut = rightWires[rightWires.length - 1];
  const miter = builder.var("m", "miter", "m");
  for (const lits of gateClauses("XOR", miter, leftOut, rightOut)) builder.add(lits, "miter");
  builder.add([miter], "assert");

  const leftGateVars = leftWires.slice(n);
  const rightGateVars = rightWires.slice(n);

  return {
    formula: builder.finish(),
    decode(model) {
      const inputs = inputVars.map((id) => (model[id] === 1 ? 1 : 0));
      const leftValues = evaluateValues(n, left, inputs);
      const rightValues = evaluateValues(n, right, inputs);
      for (let gate = 0; gate < left.length; gate++) {
        if ((model[leftGateVars[gate]] === 1) !== leftValues[n + gate]) return null;
      }
      for (let gate = 0; gate < right.length; gate++) {
        if ((model[rightGateVars[gate]] === 1) !== rightValues[n + gate]) return null;
      }
      const leftOutput = leftValues[leftValues.length - 1];
      const rightOutput = rightValues[rightValues.length - 1];
      if (leftOutput === rightOutput) return null;
      if ((model[miter] === 1) !== (leftOutput !== rightOutput)) return null;
      let row = 0;
      for (const bit of inputs) row = (row << 1) | bit;
      return { inputs, row, leftValues, rightValues, leftOutput, rightOutput };
    },
    unsatReason() {
      return `Схемы эквивалентны: митер невыполним на всех ${1 << n} входах.`;
    },
  };
}

export const miterPresets: EncodingPreset<MiterInput>[] = [
  {
    id: "or-vs-xor",
    label: "OR ≠ XOR",
    input: {
      n: 2,
      left: [{ type: "OR", a: 0, b: 1 }],
      right: [{ type: "XOR", a: 0, b: 1 }],
    },
    expect: "sat",
  },
  {
    id: "demorgan",
    label: "Законы де Моргана",
    input: {
      n: 2,
      left: [
        { type: "NOT", a: 0, b: 0 },
        { type: "NOT", a: 1, b: 1 },
        { type: "AND", a: 2, b: 3 },
        { type: "NOT", a: 4, b: 4 },
      ],
      right: [{ type: "OR", a: 0, b: 1 }],
    },
    expect: "unsat",
  },
  {
    id: "xor-identity",
    label: "XOR через OR, AND, NOT",
    input: {
      n: 2,
      left: [{ type: "XOR", a: 0, b: 1 }],
      right: [
        { type: "OR", a: 0, b: 1 },
        { type: "AND", a: 0, b: 1 },
        { type: "NOT", a: 3, b: 3 },
        { type: "AND", a: 2, b: 4 },
      ],
    },
    expect: "unsat",
  },
  {
    id: "distributive",
    label: "Дистрибутивность",
    input: {
      n: 3,
      left: [
        { type: "OR", a: 1, b: 2 },
        { type: "AND", a: 0, b: 3 },
      ],
      right: [
        { type: "AND", a: 0, b: 1 },
        { type: "AND", a: 0, b: 2 },
        { type: "OR", a: 3, b: 4 },
      ],
    },
    expect: "unsat",
  },
  {
    id: "majority-missing",
    label: "Медиана без yz",
    input: {
      n: 3,
      left: [
        { type: "AND", a: 0, b: 1 },
        { type: "AND", a: 0, b: 2 },
        { type: "AND", a: 1, b: 2 },
        { type: "OR", a: 3, b: 4 },
        { type: "OR", a: 6, b: 5 },
      ],
      right: [
        { type: "AND", a: 0, b: 1 },
        { type: "AND", a: 0, b: 2 },
        { type: "OR", a: 3, b: 4 },
      ],
    },
    expect: "sat",
  },
];
