/* Formula tree synthesis: parse tree over AND/OR/XOR/NOT with variables at leaves. */

import { applyGate, type CircuitGate, type CircuitWitness, GATE_TYPES, type GateType } from "./circuit";
import { CnfBuilder } from "./cnf";
import { essentialVariableCount } from "./function-utils";
import type { Built, EncodingPreset } from "./types";

const N = 3;

export interface FormulaInput {
  /** Значения функции на восьми наборах: 0, 1 или -1 («не важно»). */
  f: number[];
  gates: number;
}

/** Та же структура, что и у схемы: провода x1..x3 и результаты операций g1..gN. */
export type FormulaWitness = CircuitWitness;

export interface FormulaReference {
  gates: CircuitGate[];
}

function inputBit(row: number, wire: number): number {
  return (row >> (2 - wire)) & 1;
}

function symbolOf(type: GateType): string {
  if (type === "AND") return "∧";
  if (type === "OR") return "∨";
  if (type === "XOR") return "⊕";
  return "¬";
}

/** Формула по дереву разбора: выражение со скобками, переменные x1..x3. */
export function formulaText(gates: CircuitGate[]): string {
  const expression = (wire: number): string => {
    if (wire < N) return `x${wire + 1}`;
    const gate = gates[wire - N];
    if (gate.type === "NOT") {
      const child = expression(gate.a);
      return gate.a < N ? `¬${child}` : `¬(${child})`;
    }
    return `(${expression(gate.a)} ${symbolOf(gate.type)} ${expression(gate.b)})`;
  };
  const text = expression(N + gates.length - 1);
  return text.startsWith("(") && text.endsWith(")") ? text.slice(1, -1) : text;
}

export function encodeFormula(input: FormulaInput): Built<FormulaWitness> {
  const f = input.f;
  const g = input.gates;
  const builder = new CnfBuilder();
  builder.group(
    "type",
    "У операции ровно один тип",
    "для каждой операции: ровно один из $\\mathrm{AND}, \\mathrm{OR}, \\mathrm{XOR}, \\mathrm{NOT}$",
  );
  builder.group(
    "inputs",
    "Аргументы — переменные или более ранние операции",
    "слоты a и b указывают на переменные x1..x3 или на более раннюю операцию",
  );
  builder.group("unary", "У NOT один аргумент", "если операция NOT, слоты a и b указывают на один и тот же аргумент");
  builder.group("eval", "Значение операции однозначно", "тип и значения аргументов задают результат на каждом наборе");
  builder.group(
    "tree",
    "Каждая операция используется ровно один раз",
    "дерево разбора без общих результатов: каждый результат входит ровно в одну более позднюю операцию",
  );
  builder.group("output", "Корень совпадает с таблицей", "последняя операция равна f на каждом заданном наборе");

  const ty: number[][] = [];
  const selA: number[][] = [];
  const selB: number[][] = [];
  const av: number[][] = [];
  const bv: number[][] = [];
  const val: number[][] = [];

  for (let gate = 0; gate < g; gate++) {
    const wires = N + gate;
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

    for (let wire = 0; wire < wires; wire++) {
      builder.add([-types[3], -aRow[wire], bRow[wire]], "unary");
      builder.add([-types[3], -bRow[wire], aRow[wire]], "unary");
    }

    const avRow = new Array<number>(1 << N);
    const bvRow = new Array<number>(1 << N);
    const valRow = new Array<number>(1 << N);
    for (let row = 0; row < 1 << N; row++) {
      avRow[row] = builder.var(`av${gate + 1}r${row}`, "eval", `av_{${gate + 1},${row}}`);
      bvRow[row] = builder.var(`bv${gate + 1}r${row}`, "eval", `bv_{${gate + 1},${row}}`);
      valRow[row] = builder.var(`v${gate + 1}r${row}`, "eval", `v_{${gate + 1},${row}}`);
    }
    av.push(avRow);
    bv.push(bvRow);
    val.push(valRow);
  }

  function valueLiteral(wire: number, row: number): number | boolean {
    if (wire < N) return inputBit(row, wire) === 1;
    return val[wire - N][row];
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
    const wires = N + gate;
    for (let row = 0; row < 1 << N; row++) {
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
      uses.push(selA[later][N + gate]);
      const useB = builder.var(`u${later + 1}g${gate + 1}`, "tree", `u_{${later + 1},${gate + 1}}`);
      builder.add([-useB, selB[later][N + gate]], "tree");
      builder.add([-useB, -ty[later][3]], "tree");
      builder.add([useB, -selB[later][N + gate], ty[later][3]], "tree");
      uses.push(useB);
    }
    builder.exactlyOne(uses, "tree");
  }

  for (let row = 0; row < 1 << N; row++) {
    if (f[row] === -1) continue;
    builder.add([f[row] === 1 ? val[g - 1][row] : -val[g - 1][row]], "output");
  }

  return {
    formula: builder.finish(),
    decode(model) {
      const gates: CircuitGate[] = [];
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
        for (let wire = 0; wire < N + gate; wire++) {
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
        if (type === "NOT" && a !== b) return null;
        gates.push({ type, a, b });
      }

      const usesCount = new Array<number>(g).fill(0);
      for (let later = 0; later < g; later++) {
        const gate = gates[later];
        if (gate.a >= N) usesCount[gate.a - N]++;
        if (gate.type !== "NOT" && gate.b >= N) usesCount[gate.b - N]++;
      }
      for (let index = 0; index < g; index++) {
        if (usesCount[index] !== (index === g - 1 ? 0 : 1)) return null;
      }

      const values = Array.from({ length: N + g }, () => new Array<boolean>(1 << N).fill(false));
      for (let row = 0; row < 1 << N; row++) {
        for (let wire = 0; wire < N; wire++) values[wire][row] = inputBit(row, wire) === 1;
        for (let gate = 0; gate < g; gate++) {
          values[N + gate][row] = applyGate(gates[gate].type, values[gates[gate].a][row], values[gates[gate].b][row]);
        }
        if (f[row] !== -1 && values[N + g - 1][row] !== (f[row] === 1)) return null;
      }

      return { gates, output: N + g - 1, values };
    },
    unsatReason() {
      const essential = essentialVariableCount(input.f);
      if (essential !== null && essential > g + 1) {
        return `При g = ${g} дерево разбора может зависеть не более чем от ${g + 1} переменных, а f существенно зависит от ${essential}.`;
      }
      return `При g = ${g} ни одно дерево разбора не вычисляет f на всех заданных наборах.`;
    },
  };
}

export const formulaPresets: Array<EncodingPreset<FormulaInput> & { reference?: FormulaReference }> = [
  {
    id: "parity",
    label: "Чётность трёх",
    input: { f: [0, 1, 1, 0, 1, 0, 0, 1], gates: 2 },
    expect: "sat",
    reference: {
      gates: [
        { type: "XOR", a: 0, b: 1 },
        { type: "XOR", a: 3, b: 2 },
      ],
    },
  },
  {
    id: "parity-tight",
    label: "Чётность трёх: не хватает операций",
    input: { f: [0, 1, 1, 0, 1, 0, 0, 1], gates: 1 },
    expect: "unsat",
  },
  {
    id: "and3",
    label: "Конъюнкция трёх",
    input: { f: [0, 0, 0, 0, 0, 0, 0, 1], gates: 2 },
    expect: "sat",
    reference: {
      gates: [
        { type: "AND", a: 0, b: 1 },
        { type: "AND", a: 3, b: 2 },
      ],
    },
  },
  {
    id: "majority",
    label: "Медиана трёх",
    input: { f: [0, 0, 0, 1, 0, 1, 1, 1], gates: 4 },
    expect: "sat",
    reference: {
      gates: [
        { type: "AND", a: 0, b: 1 },
        { type: "OR", a: 0, b: 1 },
        { type: "AND", a: 4, b: 2 },
        { type: "OR", a: 3, b: 5 },
      ],
    },
  },
  {
    id: "mux",
    label: "Мультиплексор",
    input: { f: [0, 1, 0, 1, 0, 0, 1, 1], gates: 4 },
    expect: "sat",
    reference: {
      gates: [
        { type: "NOT", a: 0, b: 0 },
        { type: "AND", a: 3, b: 2 },
        { type: "AND", a: 0, b: 1 },
        { type: "OR", a: 4, b: 5 },
      ],
    },
  },
];
