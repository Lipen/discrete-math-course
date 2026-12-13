/* Hamiltonian cycle as CNF: a permutation of vertices with adjacent neighbours. */

import { CnfBuilder } from "./cnf";
import { componentCount, degree, type Edge, findBridge, normalizeEdges } from "./graph-utils";
import { petersenEdges } from "./petersen";
import type { Built, EncodingPreset } from "./types";

export interface HamiltonInput {
  n: number;
  edges: Edge[];
}

export interface HamiltonWitness {
  order: number[];
  edges: Edge[];
}

export function encodeHamilton(input: HamiltonInput): Built<HamiltonWitness> {
  const n = input.n;
  const edges = normalizeEdges(n, input.edges);
  const present = new Set(edges.map(([u, v]) => `${u},${v}`));
  const has = (u: number, v: number): boolean => present.has(u < v ? `${u},${v}` : `${v},${u}`);
  const builder = new CnfBuilder();
  builder.group(
    "place",
    "У каждой вершины ровно одно место",
    "для каждой вершины $v$: $p(v,1) \\lor \\dots \\lor p(v,n)$ и попарно $\\neg p(v,i) \\lor \\neg p(v,i')$",
  );
  builder.group(
    "position",
    "На каждом месте ровно одна вершина",
    "для каждой позиции $i$: $p(1,i) \\lor \\dots \\lor p(n,i)$ и попарно $\\neg p(u,i) \\lor \\neg p(v,i)$",
  );
  builder.group(
    "adjacent",
    "Соседние позиции соединены ребром",
    "для каждой пары несмежных вершин $u, v$ и позиции $i$: $\\neg p(u,i) \\lor \\neg p(v,i+1)$",
  );
  builder.group(
    "anchor",
    "Начало цикла закреплено",
    "вершина 1 стоит на позиции 0: это поворот цикла, а не потеря общности",
  );

  const p: number[][] = Array.from({ length: n }, () => []);
  for (let v = 0; v < n; v++) {
    for (let i = 0; i < n; i++) p[v].push(builder.var(`v${v + 1}p${i}`, "place", `p_{${v + 1},${i}}`));
    builder.exactlyOne(p[v], "place");
  }
  for (let i = 0; i < n; i++) {
    builder.exactlyOne(
      Array.from({ length: n }, (_, v) => p[v][i]),
      "position",
    );
  }
  builder.add([p[0][0]], "anchor");
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    for (let u = 0; u < n; u++) {
      for (let v = 0; v < n; v++) {
        if (u === v || has(u, v)) continue;
        builder.add([-p[u][i], -p[v][next]], "adjacent");
      }
    }
  }

  return {
    formula: builder.finish(),
    decode(model) {
      const order = new Array<number>(n).fill(-1);
      const used = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        for (let v = 0; v < n; v++) {
          if (model[p[v][i]] !== 1) continue;
          if (order[i] !== -1 || used[v]) return null;
          order[i] = v;
          used[v] = 1;
        }
        if (order[i] === -1) return null;
      }
      for (let i = 0; i < n; i++) {
        const u = order[i];
        const v = order[(i + 1) % n];
        if (!has(u, v)) return null;
      }
      return { order, edges };
    },
    unsatReason() {
      for (let v = 0; v < n; v++) {
        const d = degree(edges, v);
        if (d < 2) return `У вершины ${v + 1} степень ${d}: в цикле у неё должно быть два соседа.`;
      }
      if (componentCount(n, edges) > 1) return "Граф несвязен: цикл не может перейти из одной компоненты в другую.";
      const bridge = findBridge(n, edges);
      if (bridge) {
        return `Мост ${bridge[0] + 1}–${bridge[1] + 1}: цикл не может пройти по нему дважды, а другой дороги между частями нет.`;
      }
      return null;
    },
  };
}

const c6: Edge[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 0],
];

const twoTriangles: Edge[] = [
  [0, 1],
  [1, 2],
  [2, 0],
  [3, 4],
  [4, 5],
  [5, 3],
  [2, 3],
];

const star: Edge[] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [0, 5],
];

const k33: Edge[] = [
  [0, 3],
  [0, 4],
  [0, 5],
  [1, 3],
  [1, 4],
  [1, 5],
  [2, 3],
  [2, 4],
  [2, 5],
];

export const hamiltonPresets: EncodingPreset<HamiltonInput>[] = [
  { id: "c6", label: "Цикл C6", input: { n: 6, edges: c6 }, expect: "sat" },
  {
    id: "k4",
    label: "Полный K4",
    input: {
      n: 4,
      edges: [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 2],
        [1, 3],
        [2, 3],
      ],
    },
    expect: "sat",
  },
  {
    id: "bridge",
    label: "Два треугольника с мостом",
    input: { n: 6, edges: twoTriangles },
    expect: "unsat",
  },
  { id: "star", label: "Звезда K1,5", input: { n: 6, edges: star }, expect: "unsat" },
  { id: "k33", label: "Полный двудольный K3,3", input: { n: 6, edges: k33 }, expect: "sat" },
  { id: "petersen", label: "Петерсен", input: { n: 10, edges: petersenEdges }, expect: "unsat" },
];
