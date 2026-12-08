/* Graph k-coloring as CNF: one colour per vertex, endpoints differ. */

import { CnfBuilder } from "./cnf";
import { clique, type Edge, normalizeEdges, oddCycle } from "./graph-utils";
import { petersenEdges } from "./petersen";
import type { Built, EncodingPreset } from "./types";

export interface ColorInput {
  n: number;
  k: number;
  edges: Edge[];
}

export interface ColorWitness {
  colors: number[];
  edges: Edge[];
}

export function encodeColoring(input: ColorInput): Built<ColorWitness> {
  const n = input.n;
  const k = input.k;
  const edges = normalizeEdges(n, input.edges);
  const builder = new CnfBuilder();
  builder.group(
    "vertex",
    "Вершина получает ровно один цвет",
    "для каждой вершины v: x(v,1) ∨ … ∨ x(v,k) и попарно ¬x(v,c) ∨ ¬x(v,c′)",
  );
  builder.group("edge", "Концы ребра различаются", "для каждого ребра (u,v) и каждого цвета c: ¬x(u,c) ∨ ¬x(v,c)");

  const x: number[][] = Array.from({ length: n }, () => []);
  for (let v = 0; v < n; v++) {
    for (let c = 0; c < k; c++) x[v].push(builder.var(`x${v + 1}c${c + 1}`, "vertex"));
    builder.exactlyOne(x[v], "vertex");
  }
  for (const [u, v] of edges) {
    for (let c = 0; c < k; c++) builder.add([-x[u][c], -x[v][c]], "edge");
  }

  return {
    formula: builder.finish(),
    decode(model) {
      const colors = new Array<number>(n).fill(-1);
      for (let v = 0; v < n; v++) {
        for (let c = 0; c < k; c++) {
          if (model[x[v][c]] === 1) {
            if (colors[v] !== -1) return null;
            colors[v] = c;
          }
        }
        if (colors[v] === -1) return null;
      }
      for (const [u, v] of edges) if (colors[u] === colors[v]) return null;
      return { colors, edges };
    },
    unsatReason() {
      if (k === 2) {
        const cycle = oddCycle(n, edges);
        if (cycle) {
          const path = cycle.map((vertex) => vertex + 1).join("–");
          return `Нечётный цикл ${path}: при двух цветах последнее ребро соединяет вершины одного цвета.`;
        }
      }
      const found = clique(n, edges, k + 1);
      if (found) {
        const vertices = found.map((vertex) => vertex + 1).join(", ");
        return `Клика K${k + 1} на вершинах ${vertices}: каждая пара соседняя, поэтому нужно ${k + 1} цветов.`;
      }
      return null;
    },
  };
}

const c5: Edge[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 0],
];

const k4: Edge[] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
];

const wheel: Edge[] = [...c5, [5, 0], [5, 1], [5, 2], [5, 3], [5, 4]];

export const colorPresets: EncodingPreset<ColorInput>[] = [
  {
    id: "c5-3",
    label: "C5, три цвета",
    input: { n: 5, k: 3, edges: c5 },
    expect: "sat",
  },
  {
    id: "c5-2",
    label: "C5, два цвета",
    input: { n: 5, k: 2, edges: c5 },
    expect: "unsat",
  },
  {
    id: "k4-3",
    label: "K4, три цвета",
    input: { n: 4, k: 3, edges: k4 },
    expect: "unsat",
  },
  {
    id: "wheel-3",
    label: "Колесо W6, три цвета",
    input: { n: 6, k: 3, edges: wheel },
    expect: "unsat",
  },
  {
    id: "wheel-4",
    label: "Колесо W6, четыре цвета",
    input: { n: 6, k: 4, edges: wheel },
    expect: "sat",
  },
  {
    id: "petersen-2",
    label: "Петерсен, два цвета",
    input: { n: 10, k: 2, edges: petersenEdges },
    expect: "unsat",
  },
  {
    id: "petersen-3",
    label: "Петерсен, три цвета",
    input: { n: 10, k: 3, edges: petersenEdges },
    expect: "sat",
  },
  {
    id: "k5-4",
    label: "K5, четыре цвета",
    input: {
      n: 5,
      k: 4,
      edges: [
        [0, 1],
        [0, 2],
        [0, 3],
        [0, 4],
        [1, 2],
        [1, 3],
        [1, 4],
        [2, 3],
        [2, 4],
        [3, 4],
      ],
    },
    expect: "unsat",
  },
];
