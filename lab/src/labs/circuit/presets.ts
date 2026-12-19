/* Preset circuits for the schematic editor and simulator lab. */

import type { Circuit, CircuitNode, NodeKind, Wire } from "../../domain/circuit/netlist";
import { snapToGrid } from "../shared/circuit/wire-router";

export interface CircuitPreset {
  id: string;
  label: string;
  description: string;
  meta: string[];
  clockNode?: string;
  sequence?: Array<Record<string, 0 | 1>>;
  circuit: Circuit;
}

function node(id: string, kind: NodeKind, x: number, y: number, label: string, clock = false): CircuitNode {
  return {
    id,
    kind,
    x: snapToGrid(x),
    y: snapToGrid(y),
    label,
    ...(clock ? { clock: true } : {}),
  };
}

function wire(id: string, fromNode: string, fromPort: string, toNode: string, toPort: string): Wire {
  return { id, from: { node: fromNode, port: fromPort }, to: { node: toNode, port: toPort } };
}

function halfAdder(): Circuit {
  return {
    nodes: [
      node("a", "input", 32, 112, "A"),
      node("b", "input", 32, 216, "B"),
      node("x1", "xor", 256, 120, ""),
      node("a1", "and", 256, 208, ""),
      node("s", "output", 584, 120, "S"),
      node("c", "output", 584, 208, "C"),
    ],
    wires: [
      wire("w1", "a", "y", "x1", "a"),
      wire("w2", "b", "y", "x1", "b"),
      wire("w3", "a", "y", "a1", "a"),
      wire("w4", "b", "y", "a1", "b"),
      wire("w5", "x1", "y", "s", "a"),
      wire("w6", "a1", "y", "c", "a"),
    ],
  };
}

function mux(): Circuit {
  return {
    nodes: [
      node("a", "input", 30, 72, "A"),
      node("b", "input", 30, 142, "B"),
      node("s", "input", 30, 212, "S"),
      node("m1", "mux2", 310, 112, "MUX"),
      node("y", "output", 610, 130, "Y"),
    ],
    wires: [
      wire("w1", "a", "y", "m1", "a"),
      wire("w2", "b", "y", "m1", "b"),
      wire("w3", "s", "y", "m1", "s"),
      wire("w4", "m1", "y", "y", "a"),
    ],
  };
}

function fullAdder(): Circuit {
  return {
    nodes: [
      node("a", "input", 30, 72, "A"),
      node("b", "input", 30, 142, "B"),
      node("cin", "input", 30, 212, "Cin"),
      node("f1", "fa", 310, 110, "FA"),
      node("s", "output", 620, 112, "S"),
      node("cout", "output", 620, 194, "Cout"),
    ],
    wires: [
      wire("w1", "a", "y", "f1", "a"),
      wire("w2", "b", "y", "f1", "b"),
      wire("w3", "cin", "y", "f1", "cin"),
      wire("w4", "f1", "s", "s", "a"),
      wire("w5", "f1", "cout", "cout", "a"),
    ],
  };
}

function parity(): Circuit {
  return {
    nodes: [
      node("a", "input", 30, 86, "A"),
      node("b", "input", 30, 160, "B"),
      node("c", "input", 30, 234, "C"),
      node("x1", "xor", 232, 102, ""),
      node("x2", "xor", 436, 158, ""),
      node("s", "output", 650, 166, "S"),
    ],
    wires: [
      wire("w1", "a", "y", "x1", "a"),
      wire("w2", "b", "y", "x1", "b"),
      wire("w3", "c", "y", "x2", "b"),
      wire("w4", "x1", "y", "x2", "a"),
      wire("w5", "x2", "y", "s", "a"),
    ],
  };
}

function dlatch(): Circuit {
  return {
    nodes: [
      node("d", "input", 30, 118, "D"),
      node("c", "input", 30, 214, "C", true),
      node("l1", "dlatch", 310, 120, "D-LATCH"),
      node("q", "output", 618, 130, "Q"),
      node("qb", "output", 618, 208, "Q̄"),
    ],
    wires: [
      wire("w1", "d", "y", "l1", "d"),
      wire("w2", "c", "y", "l1", "c"),
      wire("w3", "l1", "q", "q", "a"),
      wire("w4", "l1", "qbar", "qb", "a"),
    ],
  };
}

function dff(): Circuit {
  return {
    nodes: [
      node("d", "input", 30, 106, "D"),
      node("c", "input", 30, 222, "CLK", true),
      node("ff", "dff", 310, 120, "DFF"),
      node("q", "output", 618, 130, "Q"),
      node("qb", "output", 618, 208, "Q̄"),
    ],
    wires: [
      wire("w1", "d", "y", "ff", "d"),
      wire("w2", "c", "y", "ff", "clk"),
      wire("w3", "ff", "q", "q", "a"),
      wire("w4", "ff", "qbar", "qb", "a"),
    ],
  };
}

function shift(): Circuit {
  return {
    nodes: [
      node("d", "input", 30, 82, "D"),
      node("c", "input", 30, 320, "CLK", true),
      node("ff1", "dff", 218, 80, "DFF1"),
      node("ff2", "dff", 480, 196, "DFF2"),
      node("q0", "output", 406, 40, "Q₀"),
      node("q1", "output", 710, 204, "Q₁"),
    ],
    wires: [
      wire("w1", "d", "y", "ff1", "d"),
      wire("w2", "c", "y", "ff1", "clk"),
      wire("w3", "c", "y", "ff2", "clk"),
      wire("w4", "ff1", "q", "q0", "a"),
      wire("w5", "ff1", "q", "ff2", "d"),
      wire("w6", "ff2", "q", "q1", "a"),
    ],
  };
}

export const CIRCUIT_PRESETS: CircuitPreset[] = [
  {
    id: "half-adder",
    label: "Полусумматор",
    description: "XOR и AND считают бит суммы и перенос по двум входам.",
    meta: ["комбинационная", "2 входа", "2 выхода"],
    sequence: [
      { a: 0, b: 0 },
      { a: 1, b: 0 },
      { a: 0, b: 1 },
      { a: 1, b: 1 },
    ],
    circuit: halfAdder(),
  },
  {
    id: "mux",
    label: "Мультиплексор 2→1",
    description: "Высокоуровневый блок MUX выбирает A или B по сигналу S.",
    meta: ["комбинированная", "блок MUX", "8 строк"],
    sequence: [
      { a: 0, b: 0, s: 0 },
      { a: 1, b: 0, s: 0 },
      { a: 0, b: 1, s: 0 },
      { a: 1, b: 1, s: 0 },
      { a: 0, b: 0, s: 1 },
      { a: 1, b: 0, s: 1 },
      { a: 0, b: 1, s: 1 },
      { a: 1, b: 1, s: 1 },
    ],
    circuit: mux(),
  },
  {
    id: "fa",
    label: "Полный сумматор",
    description: "Блок FA складывает три бита и выдаёт сумму и перенос.",
    meta: ["комбинационная", "блок FA", "8 строк"],
    sequence: [
      { a: 0, b: 0, cin: 0 },
      { a: 1, b: 0, cin: 0 },
      { a: 0, b: 1, cin: 0 },
      { a: 1, b: 1, cin: 0 },
      { a: 0, b: 0, cin: 1 },
      { a: 1, b: 0, cin: 1 },
      { a: 0, b: 1, cin: 1 },
      { a: 1, b: 1, cin: 1 },
    ],
    circuit: fullAdder(),
  },
  {
    id: "parity",
    label: "Чётность трёх бит",
    description: "Два XOR-вентиля подряд считают A ⊕ B ⊕ C.",
    meta: ["комбинационная", "вентили", "8 строк"],
    sequence: [
      { a: 0, b: 0, c: 0 },
      { a: 1, b: 0, c: 0 },
      { a: 0, b: 1, c: 0 },
      { a: 1, b: 1, c: 0 },
      { a: 0, b: 0, c: 1 },
      { a: 1, b: 0, c: 1 },
      { a: 0, b: 1, c: 1 },
      { a: 1, b: 1, c: 1 },
    ],
    circuit: parity(),
  },
  {
    id: "dlatch",
    label: "D-защёлка",
    description: "При C=1 выход Q повторяет D, при C=0 запоминается последний бит.",
    meta: ["последовательная", "уровень", "волновая"],
    clockNode: "c",
    sequence: [{}, { d: 1 }, { d: 1, c: 1 }, { c: 1 }, { d: 1, c: 1 }, {}, { d: 1 }, { c: 1 }],
    circuit: dlatch(),
  },
  {
    id: "dff",
    label: "D-триггер",
    description: "Q захватывает D только на фронте CLK 0→1 и держит значение между фронтами.",
    meta: ["последовательная", "фронт", "волновая"],
    clockNode: "c",
    sequence: [{}, { d: 1 }, { d: 1, c: 1 }, { d: 1 }, {}, { c: 1 }, {}, { d: 1 }, { d: 1, c: 1 }, { d: 1 }],
    circuit: dff(),
  },
  {
    id: "shift",
    label: "Сдвиговый регистр",
    description: "Два D-триггера передают бит от Q₀ к Q₁ на каждом фронте CLK.",
    meta: ["последовательная", "2 DFF", "волновая"],
    clockNode: "c",
    sequence: [{}, { d: 1 }, { d: 1, c: 1 }, { d: 1 }, {}, { c: 1 }, {}, { d: 1 }, { d: 1, c: 1 }],
    circuit: shift(),
  },
];

export function presetById(id: string): CircuitPreset {
  return CIRCUIT_PRESETS.find((preset) => preset.id === id) ?? CIRCUIT_PRESETS[0];
}

export function defaultCircuitSequence(preset: CircuitPreset): Array<Record<string, 0 | 1>> {
  if (preset.sequence?.length) return preset.sequence.map((step) => ({ ...step }));
  const inputs = preset.circuit.nodes.filter((node) => node.kind === "input");
  if (inputs.length === 0) return [{}];
  const count = Math.min(inputs.length, 3);
  const steps: Array<Record<string, 0 | 1>> = [];
  for (let mask = 0; mask < 1 << count; mask++) {
    const step: Record<string, 0 | 1> = {};
    inputs.slice(0, count).forEach((node, index) => {
      step[node.id] = ((mask >> (count - 1 - index)) & 1) as 0 | 1;
    });
    steps.push(step);
  }
  return steps;
}
