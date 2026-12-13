/* Graph synthesis from a degree sequence, optionally triangle-free. */

import { CnfBuilder } from "./cnf";
import { combinations, type Edge, graphical, mantelBound, normalizeEdges } from "./graph-utils";
import type { Built, EncodingPreset } from "./types";

export interface GraphInput {
  n: number;
  degrees: number[];
  triangleFree: boolean;
}

export interface GraphWitness {
  edges: Edge[];
  adjacency: boolean[][];
  degrees: number[];
  triangles: number[][];
}

function atLeast(builder: CnfBuilder, ids: number[], amount: number): void {
  if (amount <= 0) return;
  if (amount > ids.length) {
    builder.add([], "degree");
    return;
  }
  for (const subset of combinations(ids, ids.length - amount + 1)) builder.add(subset, "degree");
}

function atMost(builder: CnfBuilder, ids: number[], amount: number): void {
  if (amount >= ids.length) return;
  if (amount < 0) {
    builder.add([], "degree");
    return;
  }
  for (const subset of combinations(ids, amount + 1))
    builder.add(
      subset.map((id) => -id),
      "degree",
    );
}

export function encodeGraph(input: GraphInput): Built<GraphWitness> {
  const n = input.n;
  const degrees = input.degrees;
  const builder = new CnfBuilder();
  builder.group(
    "degree",
    "Степень каждой вершины",
    "для каждой вершины: ровно $d(v)$ инцидентных рёбер; кодируется через «хотя бы» и «не больше»",
  );
  builder.group(
    "triangle",
    "Треугольников нет",
    "для каждой тройки вершин: $\\neg e(i,j) \\lor \\neg e(i,k) \\lor \\neg e(j,k)$",
  );

  const edge: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const incident: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const id = builder.var(`e${i + 1}${j + 1}`, "degree", `e_{${i + 1},${j + 1}}`);
      edge[i][j] = id;
      edge[j][i] = id;
      incident[i].push(id);
      incident[j].push(id);
    }
  }

  for (let v = 0; v < n; v++) {
    const amount = degrees[v] ?? 0;
    atLeast(builder, incident[v], amount);
    atMost(builder, incident[v], amount);
  }

  if (input.triangleFree) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        for (let k = j + 1; k < n; k++) builder.add([-edge[i][j], -edge[i][k], -edge[j][k]], "triangle");
      }
    }
  }

  return {
    formula: builder.finish(),
    decode(model) {
      const edges: Edge[] = [];
      const adjacency = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          if (model[edge[i][j]] !== 1) continue;
          edges.push([i, j]);
          adjacency[i][j] = true;
          adjacency[j][i] = true;
        }
      }
      const actual = Array.from(
        { length: n },
        (_, vertex) => edges.filter(([u, v]) => u === vertex || v === vertex).length,
      );
      for (let v = 0; v < n; v++) if (actual[v] !== (degrees[v] ?? 0)) return null;
      const triangles: number[][] = [];
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          if (!adjacency[i][j]) continue;
          for (let k = j + 1; k < n; k++) {
            if (adjacency[i][k] && adjacency[j][k]) triangles.push([i, j, k]);
          }
        }
      }
      if (input.triangleFree && triangles.length > 0) return null;
      return { edges: normalizeEdges(n, edges), adjacency, degrees: actual, triangles };
    },
    unsatReason() {
      if (degrees.length !== n) return "Число степеней не совпадает с числом вершин.";
      for (let v = 0; v < n; v++) {
        if (!Number.isInteger(degrees[v]) || degrees[v] < 0 || degrees[v] > n - 1) {
          return `Степень вершины ${v + 1} равна ${degrees[v]}: в простом графе на ${n} вершинах степень лежит от 0 до ${n - 1}.`;
        }
      }
      const total = degrees.reduce((sum, value) => sum + value, 0);
      if (total % 2 !== 0)
        return `Сумма степеней ${total} нечётна: по лемме о рукопожатиях она равна удвоенному числу рёбер.`;
      if (!graphical(degrees)) return "Последовательность неграфична: её отсекает критерий Эрдёша–Галлая.";
      if (input.triangleFree) {
        const required = total / 2;
        const bound = mantelBound(n);
        if (required > bound) {
          return `Мантель: без треугольников на ${n} вершинах бывает не больше ${bound} рёбер, а степени требуют ${required}.`;
        }
      }
      return null;
    },
  };
}

export const graphPresets: EncodingPreset<GraphInput>[] = [
  {
    id: "c5",
    label: "C5, все степени 2",
    input: { n: 5, degrees: [2, 2, 2, 2, 2], triangleFree: true },
    expect: "sat",
  },
  {
    id: "c6",
    label: "C6, все степени 2",
    input: { n: 6, degrees: [2, 2, 2, 2, 2, 2], triangleFree: true },
    expect: "sat",
  },
  {
    id: "k33",
    label: "K3,3, все степени 3",
    input: { n: 6, degrees: [3, 3, 3, 3, 3, 3], triangleFree: true },
    expect: "sat",
  },
  {
    id: "k4",
    label: "K4, все степени 3, без треугольников",
    input: { n: 4, degrees: [3, 3, 3, 3], triangleFree: true },
    expect: "unsat",
  },
  {
    id: "non-graphical",
    label: "Неграфичная последовательность",
    input: { n: 4, degrees: [3, 3, 1, 1], triangleFree: false },
    expect: "unsat",
  },
  {
    id: "odd",
    label: "Нечётная сумма степеней",
    input: { n: 4, degrees: [3, 3, 3, 2], triangleFree: false },
    expect: "unsat",
  },
];
