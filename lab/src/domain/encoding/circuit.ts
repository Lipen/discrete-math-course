/* Bounded circuit synthesis: each gate picks a type and two earlier wires. */

import { CnfBuilder } from "./cnf";
import type { Built, EncodingPreset } from "./types";

export type GateType = "AND" | "OR" | "XOR" | "NOT";
export const GATE_TYPES: GateType[] = ["AND", "OR", "XOR", "NOT"];

export interface CircuitInput {
  f: number[];
  gates: number;
}

export interface CircuitWitness {
  gates: Array<{ type: GateType; a: number; b: number }>;
  output: number;
  values: boolean[][];
}

function inputBit(row: number, wire: number): number {
  return (row >> (2 - wire)) & 1;
}

function applyGate(type: GateType, a: boolean, b: boolean): boolean {
  if (type === "AND") return a && b;
  if (type === "OR") return a || b;
  if (type === "XOR") return a !== b;
  return !a;
}

export function encodeCircuit(input: CircuitInput): Built<CircuitWitness> {
  const f = input.f;
  const n = 3;
  const g = input.gates;
  const builder = new CnfBuilder();
  builder.group(
    "type",
    "У вентиля ровно один тип",
    "для каждого вентиля: ровно один из $\\mathrm{AND}, \\mathrm{OR}, \\mathrm{XOR}, \\mathrm{NOT}$",
  );
  builder.group(
    "inputs",
    "Входы выбраны из более ранних проводов",
    "каждый из двух входов — ровно один провод слева от вентиля",
  );
  builder.group("eval", "Значение вентиля однозначно", "тип и значения входов задают значение выхода вентиля");
  builder.group(
    "usage",
    "Каждый вентиль участвует",
    "выход каждого вентиля читает более поздний вентиль как a или как b двоичного вентиля",
  );
  builder.group("output", "Выход совпадает с таблицей", "последний вентиль равен f на каждом из восьми наборов");

  const ty: number[][] = [];
  const selA: number[][] = [];
  const selB: number[][] = [];
  const av: number[][] = [];
  const bv: number[][] = [];
  const val: number[][] = [];

  for (let gate = 0; gate < g; gate++) {
    const wires = n + gate;
    const types = new Array<number>(4);
    for (let type = 0; type < 4; type++)
      types[type] = builder.var(
        `g${gate + 1}${GATE_TYPES[type]}`,
        "type",
        `g_{${gate + 1},\\mathrm{${GATE_TYPES[type]}}}`,
      );
    builder.exactlyOne(types, "type");
    ty.push(types);

    const aRow = new Array<number>(wires);
    const bRow = new Array<number>(wires);
    for (let wire = 0; wire < wires; wire++) {
      aRow[wire] = builder.var(`a${gate + 1}w${wire + 1}`, "inputs", `a_{${gate + 1},${wire + 1}}`);
      bRow[wire] = builder.var(`b${gate + 1}w${wire + 1}`, "inputs", `b_{${gate + 1},${wire + 1}}`);
    }
    builder.exactlyOne(aRow, "inputs");
    builder.exactlyOne(bRow, "inputs");
    selA.push(aRow);
    selB.push(bRow);

    const avRow = new Array<number>(1 << n);
    const bvRow = new Array<number>(1 << n);
    const valRow = new Array<number>(1 << n);
    for (let row = 0; row < 1 << n; row++) {
      avRow[row] = builder.var(`av${gate + 1}r${row}`, "eval", `av_{${gate + 1},${row}}`);
      bvRow[row] = builder.var(`bv${gate + 1}r${row}`, "eval", `bv_{${gate + 1},${row}}`);
      valRow[row] = builder.var(`v${gate + 1}r${row}`, "eval", `v_{${gate + 1},${row}}`);
    }
    av.push(avRow);
    bv.push(bvRow);
    val.push(valRow);
  }

  function valueLiteral(wire: number, row: number): number | boolean {
    if (wire < n) return inputBit(row, wire) === 1;
    return val[wire - n][row];
  }

  function bindSelector(selector: number, wire: number, row: number, target: number): void {
    const source = valueLiteral(wire, row);
    if (typeof source === "boolean") {
      builder.add([-selector, source ? target : -target], "eval");
      return;
    }
    builder.add([-selector, -source, target], "eval");
    builder.add([-selector, source, -target], "eval");
  }

  for (let gate = 0; gate < g; gate++) {
    const wires = n + gate;
    for (let row = 0; row < 1 << n; row++) {
      for (let wire = 0; wire < wires; wire++) {
        bindSelector(selA[gate][wire], wire, row, av[gate][row]);
        bindSelector(selB[gate][wire], wire, row, bv[gate][row]);
      }
      for (let type = 0; type < 4; type++) {
        const binary = type !== 3;
        for (let aBit = 0; aBit < 2; aBit++) {
          for (let bBit = 0; bBit < (binary ? 2 : 1); bBit++) {
            const lits = [-ty[gate][type], aBit === 1 ? -av[gate][row] : av[gate][row]];
            if (binary) lits.push(bBit === 1 ? -bv[gate][row] : bv[gate][row]);
            const result = applyGate(GATE_TYPES[type], aBit === 1, bBit === 1);
            lits.push(result ? val[gate][row] : -val[gate][row]);
            builder.add(lits, "eval");
          }
        }
      }
    }
  }

  for (let gate = 0; gate < g - 1; gate++) {
    const uses: number[] = [];
    for (let later = gate + 1; later < g; later++) {
      uses.push(selA[later][n + gate]);
      const useB = builder.var(`u${later + 1}g${gate + 1}`, "usage", `u_{${later + 1},${gate + 1}}`);
      builder.add([-useB, selB[later][n + gate]], "usage");
      builder.add([-useB, -ty[later][3]], "usage");
      uses.push(useB);
    }
    builder.add(uses, "usage");
  }
  for (let row = 0; row < 1 << n; row++) builder.add([f[row] === 1 ? val[g - 1][row] : -val[g - 1][row]], "output");

  return {
    formula: builder.finish(),
    decode(model) {
      const gates: CircuitWitness["gates"] = [];
      for (let gate = 0; gate < g; gate++) {
        let type: GateType | null = null;
        for (let index = 0; index < 4; index++) {
          if (model[ty[gate][index]] === 1) {
            if (type) return null;
            type = GATE_TYPES[index];
          }
        }
        if (!type) return null;
        let a = -1;
        let b = -1;
        for (let wire = 0; wire < n + gate; wire++) {
          if (model[selA[gate][wire]] === 1) {
            if (a !== -1) return null;
            a = wire;
          }
          if (model[selB[gate][wire]] === 1) {
            if (b !== -1) return null;
            b = wire;
          }
        }
        if (a === -1 || b === -1) return null;
        for (let row = 0; row < 1 << n; row++) {
          const computed = applyGate(type, valuesAt(gate, a, row), valuesAt(gate, b, row));
          if (computed !== (model[val[gate][row]] === 1)) return null;
        }
        gates.push({ type, a, b });
      }
      const output = n + g - 1;

      function valuesAt(gate: number, wire: number, row: number): boolean {
        if (wire < n) return inputBit(row, wire) === 1;
        const index = wire - n;
        if (index >= gate) throw new Error("Вентиль ссылается вперёд");
        const inputA = gates[index].a;
        const inputB = gates[index].b;
        return applyGate(gates[index].type, valuesAt(index, inputA, row), valuesAt(index, inputB, row));
      }

      const values = Array.from({ length: n + g }, () => new Array<boolean>(1 << n).fill(false));
      for (let row = 0; row < 1 << n; row++) {
        for (let wire = 0; wire < n; wire++) values[wire][row] = inputBit(row, wire) === 1;
        for (let gate = 0; gate < g; gate++) {
          values[n + gate][row] = applyGate(gates[gate].type, values[gates[gate].a][row], values[gates[gate].b][row]);
        }
        if (values[output][row] !== (f[row] === 1)) return null;
      }
      return { gates, output, values };
    },
    unsatReason() {
      return null;
    },
  };
}

export const circuitPresets: EncodingPreset<CircuitInput>[] = [
  {
    id: "parity",
    label: "Чётность трёх",
    input: { f: [0, 1, 1, 0, 1, 0, 0, 1], gates: 2 },
    expect: "sat",
  },
  {
    id: "and3",
    label: "Конъюнкция трёх",
    input: { f: [0, 0, 0, 0, 0, 0, 0, 1], gates: 2 },
    expect: "sat",
  },
  {
    id: "majority",
    label: "Медиана трёх",
    input: { f: [0, 0, 0, 1, 0, 1, 1, 1], gates: 4 },
    expect: "sat",
  },
  {
    id: "mux",
    label: "Мультиплексор",
    input: { f: [0, 1, 0, 1, 0, 0, 1, 1], gates: 4 },
    expect: "sat",
  },
];
