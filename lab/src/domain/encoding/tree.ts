/* Decision-tree synthesis: choose a test at every internal node, label the leaves. */

import { CnfBuilder } from "./cnf";
import type { Built, EncodingPreset } from "./types";

export interface TreeInput {
  f: number[];
  depth: number;
}

export interface TreeWitness {
  depth: number;
  tests: number[];
  labels: number[];
  leavesFrom: number;
}

const N = 3;

function bitAt(row: number, variable: number): number {
  return (row >> (N - 1 - variable)) & 1;
}

export function encodeTree(input: TreeInput): Built<TreeWitness> {
  const f = input.f;
  const depth = input.depth;
  const leavesFrom = 2 ** depth - 1;
  const nodeCount = 2 ** (depth + 1) - 1;
  const builder = new CnfBuilder();
  builder.group(
    "test",
    "Внутренний узел выбирает переменную",
    "для каждого узла i: ровно одна переменная x1, x2 или x3",
  );
  builder.group("path", "Набор идёт по одному пути", "достижимость спускается от корня к ровно одному ребёнку");
  builder.group("leaf", "Лист даёт значение функции", "если набор дошёл до листа, его метка равна f(набор)");
  builder.group("root", "Корень достижим", "каждый набор стартует в корне дерева");

  const sel: number[][] = [];
  for (let node = 0; node < leavesFrom; node++) {
    const row = new Array<number>(N);
    for (let variable = 0; variable < N; variable++) row[variable] = builder.var(`d${node}v${variable + 1}`, "test");
    builder.exactlyOne(row, "test");
    sel.push(row);
  }
  const label = new Array<number>(nodeCount).fill(0);
  for (let leaf = leavesFrom; leaf < nodeCount; leaf++) label[leaf] = builder.var(`l${leaf}`, "leaf");
  const reach: number[][] = [];
  for (let row = 0; row < 1 << N; row++) {
    const nodes = new Array<number>(nodeCount);
    for (let node = 0; node < nodeCount; node++) nodes[node] = builder.var(`r${row}_${node}`, "path");
    reach.push(nodes);
    builder.add([nodes[0]], "root");
  }

  for (let node = 0; node < leavesFrom; node++) {
    const left = 2 * node + 1;
    const right = 2 * node + 2;
    for (let row = 0; row < 1 << N; row++) {
      const nodes = reach[row];
      builder.add([-nodes[left], nodes[node]], "path");
      builder.add([-nodes[right], nodes[node]], "path");
      builder.add([-nodes[node], nodes[left], nodes[right]], "path");
      builder.add([-nodes[left], -nodes[right]], "path");
      for (let variable = 0; variable < N; variable++) {
        const child = bitAt(row, variable) === 0 ? left : right;
        builder.add([-nodes[node], -sel[node][variable], nodes[child]], "path");
      }
    }
  }

  for (let row = 0; row < 1 << N; row++) {
    for (let leaf = leavesFrom; leaf < nodeCount; leaf++) {
      builder.add([-reach[row][leaf], f[row] === 1 ? label[leaf] : -label[leaf]], "leaf");
    }
  }

  return {
    formula: builder.finish(),
    decode(model) {
      const tests = new Array<number>(leavesFrom).fill(-1);
      for (let node = 0; node < leavesFrom; node++) {
        for (let variable = 0; variable < N; variable++) {
          if (model[sel[node][variable]] === 1) {
            if (tests[node] !== -1) return null;
            tests[node] = variable;
          }
        }
        if (tests[node] === -1) return null;
      }
      const labels = label.map((id) => (model[id] === 1 ? 1 : 0));
      for (let row = 0; row < 1 << N; row++) {
        let node = 0;
        while (node < leavesFrom) node = bitAt(row, tests[node]) === 0 ? 2 * node + 1 : 2 * node + 2;
        if (labels[node] !== f[row]) return null;
      }
      return { depth, tests, labels, leavesFrom };
    },
    unsatReason() {
      return subcubeWitness(f, depth);
    },
  };
}

interface SubcubeWitness {
  fixed: number[];
  values: number[];
  rowA: number;
  rowB: number;
}

function subcubeWitness(f: number[], depth: number): string | null {
  const targetFixed = Math.min(depth, N);
  let witness: SubcubeWitness | null = null;
  for (let mask = 0; mask < 1 << N; mask++) {
    const fixed: number[] = [];
    for (let variable = 0; variable < N; variable++) if (mask & (1 << variable)) fixed.push(variable);
    if (fixed.length > depth) continue;
    for (let assignment = 0; assignment < 1 << fixed.length; assignment++) {
      let constant = true;
      let firstRow = -1;
      let firstValue = -1;
      let secondRow = -1;
      for (let row = 0; row < 1 << N; row++) {
        let matches = true;
        for (let index = 0; index < fixed.length; index++) {
          const value = (assignment >> (fixed.length - 1 - index)) & 1;
          if (bitAt(row, fixed[index]) !== value) {
            matches = false;
            break;
          }
        }
        if (!matches) continue;
        if (firstRow === -1) {
          firstRow = row;
          firstValue = f[row];
        } else if (f[row] !== firstValue) {
          constant = false;
          secondRow = row;
          break;
        }
      }
      if (constant) return null;
      if (!witness && secondRow !== -1 && fixed.length === targetFixed) {
        witness = { fixed, values: assignmentBits(assignment, fixed.length), rowA: firstRow, rowB: secondRow };
      }
    }
  }
  if (!witness) return null;
  const fixedText =
    witness.fixed.length === 0
      ? "весь куб"
      : witness.fixed.map((variable, index) => `x${variable + 1}=${witness.values[index]}`).join(", ");
  const free = [0, 1, 2].filter((variable) => !witness.fixed.includes(variable));
  const freeText =
    free.length === 0
      ? "свободных переменных нет"
      : `${free.map((variable) => `x${variable + 1}`).join(", ")} ${free.length === 1 ? "свободна" : "свободны"}`;
  return (
    `Лист глубины ${depth} фиксирует не больше ${targetFixed} переменных и содержит подкуб с ${targetFixed} фиксациями. ` +
    `Постоянных подкубов нет: например, ${fixedText} (${freeText}) содержит наборы ` +
    `${binary(witness.rowA)} и ${binary(witness.rowB)} со значениями ${f[witness.rowA]} и ${f[witness.rowB]}.`
  );
}

function assignmentBits(value: number, width: number): number[] {
  const out: number[] = [];
  for (let index = width - 1; index >= 0; index--) out.push((value >> index) & 1);
  return out;
}

function binary(row: number): string {
  return row.toString(2).padStart(N, "0");
}

export const treePresets: EncodingPreset<TreeInput>[] = [
  {
    id: "majority-3",
    label: "Медиана трёх, глубина 3",
    input: { f: [0, 0, 0, 1, 0, 1, 1, 1], depth: 3 },
    expect: "sat",
  },
  {
    id: "majority-2",
    label: "Медиана трёх, глубина 2",
    input: { f: [0, 0, 0, 1, 0, 1, 1, 1], depth: 2 },
    expect: "unsat",
  },
  {
    id: "parity-3",
    label: "Чётность трёх, глубина 3",
    input: { f: [0, 1, 1, 0, 1, 0, 0, 1], depth: 3 },
    expect: "sat",
  },
  {
    id: "parity-2",
    label: "Чётность трёх, глубина 2",
    input: { f: [0, 1, 1, 0, 1, 0, 0, 1], depth: 2 },
    expect: "unsat",
  },
  {
    id: "and3-2",
    label: "Конъюнкция трёх, глубина 2",
    input: { f: [0, 0, 0, 0, 0, 0, 0, 1], depth: 2 },
    expect: "unsat",
  },
  {
    id: "mux-2",
    label: "Мультиплексор, глубина 2",
    input: { f: [0, 1, 0, 1, 0, 0, 1, 1], depth: 2 },
    expect: "sat",
  },
];
