/* Typical SAT instances used by the playground. */

import { CnfBuilder, type Formula } from "../encoding/cnf";
import { addAtMost, type CardinalityEncoding } from "./cardinality";

export type Scenario = "constraint" | "pigeon" | "color" | "queens" | "random";

export interface PigeonholeBuilt {
  formula: Formula;
  pigeons: number;
  holes: number;
  encoding: CardinalityEncoding;
  cells: number[][];
  decode(model: number[]): boolean[][] | null;
  unsatReason(): string | null;
}

export interface ColoringBuilt {
  formula: Formula;
  n: number;
  colors: number;
  edges: Array<[number, number]>;
  encoding: CardinalityEncoding;
  decode(model: number[]): number[] | null;
  unsatReason(): string | null;
}

export interface QueensBuilt {
  formula: Formula;
  n: number;
  encoding: CardinalityEncoding;
  decode(model: number[]): boolean[][] | null;
  unsatReason(): string | null;
}

export interface RandomBuilt {
  formula: Formula;
  n: number;
  m: number;
  seed: number;
  clauses: number[][];
  decode(model: number[]): boolean[] | null;
  unsatReason(): string | null;
}

export function buildPigeonhole(pigeons: number, holes: number, encoding: CardinalityEncoding): PigeonholeBuilt {
  const builder = new CnfBuilder();
  builder.group("pigeon", "Голубь занимает нору", "у каждого голубя хотя бы одна нора");
  builder.group("hole", "Нора вмещает одного", "в каждой норе не больше одного голубя");
  builder.group("aux", "Вспомогательные переменные", "счётчики выбранной кодировки AMO");

  const cells: number[][] = [];
  for (let p = 0; p < pigeons; p++) {
    const row: number[] = [];
    for (let h = 0; h < holes; h++) {
      row.push(builder.var(`p${p + 1}h${h + 1}`, "pigeon", `p_{${p + 1},${h + 1}}`));
    }
    cells.push(row);
    builder.add(row, "pigeon");
  }

  for (let h = 0; h < holes; h++) {
    addAtMost(
      builder,
      cells.map((row) => row[h]),
      1,
      encoding,
      "hole",
      `h${h + 1}`,
    );
  }

  const formula = builder.finish();
  return {
    formula,
    pigeons,
    holes,
    encoding,
    cells,
    decode(model) {
      const out = cells.map((row) => row.map((id) => model[id] === 1));
      const badRow = out.some((row) => row.filter(Boolean).length !== 1);
      const badCol = Array.from({ length: holes }, (_, h) => out.filter((row) => row[h]).length > 1).some(Boolean);
      return badRow || badCol ? null : out;
    },
    unsatReason() {
      return pigeons > holes ? "Голубей больше, чем нор: принцип Дирихле." : null;
    },
  };
}

export function buildColoring(
  n: number,
  colors: number,
  edges: Array<[number, number]>,
  encoding: CardinalityEncoding,
): ColoringBuilt {
  const builder = new CnfBuilder();
  builder.group("vertex", "Вершина получает цвет", "у вершины хотя бы один цвет");
  builder.group("color", "Не больше одного цвета", "вершина не может иметь два цвета");
  builder.group("edge", "Концы ребра различаются", "для каждого ребра и цвета запрещена пара");
  builder.group("aux", "Вспомогательные переменные", "счётчики выбранной кодировки AMO");

  const colorOf: number[][] = [];
  for (let v = 0; v < n; v++) {
    const row: number[] = [];
    for (let c = 0; c < colors; c++) {
      row.push(builder.var(`v${v + 1}c${c + 1}`, "vertex", `v_{${v + 1},${c + 1}}`));
    }
    colorOf.push(row);
    builder.add(row, "vertex");
    addAtMost(builder, row, 1, encoding, "color", `vertex${v + 1}`);
  }

  for (const [u, v] of edges) {
    for (let c = 0; c < colors; c++) builder.add([-colorOf[u][c], -colorOf[v][c]], "edge");
  }

  const formula = builder.finish();
  return {
    formula,
    n,
    colors,
    edges,
    encoding,
    decode(model) {
      const out = colorOf.map((row) => {
        const index = row.findIndex((id) => model[id] === 1);
        return index;
      });
      if (out.some((index) => index < 0)) return null;
      for (const [u, v] of edges) if (out[u] === out[v]) return null;
      return out;
    },
    unsatReason() {
      const valid = edges.every(
        ([u, v]) => Number.isInteger(u) && Number.isInteger(v) && u !== v && u >= 0 && v >= 0 && u < n && v < n,
      );
      if (!valid) return null;
      const pairs = new Set(edges.map(([u, v]) => (u < v ? `${u},${v}` : `${v},${u}`)));
      if (n === 4 && colors <= 3 && pairs.size === 6)
        return "K4 требует четырёх цветов: все четыре вершины попарно смежны.";
      if (n === 3 && colors <= 2 && pairs.size === 3) return "K3 содержит нечётный цикл и не 2-раскрашивается.";
      if (colors <= 2 && !isBipartite(n, edges)) return "Граф не двудольный: в нём есть нечётный цикл.";
      return null;
    },
  };
}

export function buildQueens(n: number, encoding: CardinalityEncoding): QueensBuilt {
  const builder = new CnfBuilder();
  builder.group("row", "Ферзь в строке", "в каждой строке ровно один ферзь");
  builder.group("col", "Ферзь в столбце", "в каждом столбце ровно один ферзь");
  builder.group("diag", "Диагонали", "на каждой диагонали не больше одного ферзя");
  builder.group("aux", "Вспомогательные переменные", "счётчики выбранной кодировки AMO");

  const cell: number[][] = [];
  for (let r = 0; r < n; r++) {
    const row: number[] = [];
    for (let c = 0; c < n; c++) {
      row.push(builder.var(`q${r + 1}_${c + 1}`, "row", `q_{${r + 1},${c + 1}}`));
    }
    cell.push(row);
  }

  for (let r = 0; r < n; r++) {
    builder.add(cell[r], "row");
    addAtMost(builder, cell[r], 1, encoding, "row", `row${r + 1}`);
  }
  for (let c = 0; c < n; c++) {
    const column = cell.map((row) => row[c]);
    builder.add(column, "col");
    addAtMost(builder, column, 1, encoding, "col", `col${c + 1}`);
  }

  for (let d = 0; d <= 2 * (n - 1); d++) {
    const diagonal: number[] = [];
    for (let r = 0; r < n; r++) {
      const c = d - r;
      if (c >= 0 && c < n) diagonal.push(cell[r][c]);
    }
    if (diagonal.length > 1) addAtMost(builder, diagonal, 1, encoding, "diag", `d1_${d}`);
  }
  for (let d = -(n - 1); d <= n - 1; d++) {
    const diagonal: number[] = [];
    for (let r = 0; r < n; r++) {
      const c = r - d;
      if (c >= 0 && c < n) diagonal.push(cell[r][c]);
    }
    if (diagonal.length > 1) addAtMost(builder, diagonal, 1, encoding, "diag", `d2_${d + n - 1}`);
  }

  const formula = builder.finish();
  return {
    formula,
    n,
    encoding,
    decode(model) {
      const board = cell.map((row) => row.map((id) => model[id] === 1));
      const queens: Array<[number, number]> = [];
      board.forEach((row, r) => {
        row.forEach((value, c) => {
          if (value) queens.push([r, c]);
        });
      });
      const rowOk = board.every((row) => row.filter(Boolean).length === 1);
      const colOk = Array.from({ length: n }, (_, c) => board.some((row) => row[c])).every(Boolean);
      if (!rowOk || !colOk) return null;
      for (let i = 0; i < queens.length; i++) {
        for (let j = i + 1; j < queens.length; j++) {
          if (Math.abs(queens[i][0] - queens[j][0]) === Math.abs(queens[i][1] - queens[j][1])) return null;
        }
      }
      return board;
    },
    unsatReason() {
      return n === 2 || n === 3 ? "Для n = 2 и n = 3 расстановки не существует." : null;
    },
  };
}

export function buildRandom3Sat(n: number, m: number, seed: number): RandomBuilt {
  if (n < 3) throw new Error("buildRandom3Sat: n must be at least 3");
  const rng = mulberry32(seed);
  const builder = new CnfBuilder();
  builder.group("clause", "Случайные 3-клаузы", "каждая клауза — дизъюнкция трёх литералов");
  for (let i = 0; i < n; i++) builder.var(`x${i + 1}`, "clause", `x_{${i + 1}}`);

  const clauses: number[][] = [];
  let guard = 0;
  while (clauses.length < m && guard++ < m * 50) {
    const chosen: number[] = [];
    while (chosen.length < 3) {
      const v = 1 + Math.floor(rng() * n);
      if (!chosen.includes(v)) chosen.push(v);
    }
    const clause = chosen.map((v) => (rng() < 0.5 ? -v : v));
    clauses.push(clause);
    builder.add(clause, "clause");
  }

  const formula = builder.finish();
  return {
    formula,
    n,
    m: clauses.length,
    seed,
    clauses,
    decode(model) {
      const bits = Array.from({ length: n }, (_, i) => model[i + 1] === 1);
      const ok = clauses.every((clause) => clause.some((lit) => (lit > 0 ? bits[lit - 1] : !bits[-lit - 1])));
      return ok ? bits : null;
    },
    unsatReason() {
      return null;
    },
  };
}

function isBipartite(n: number, edges: Array<[number, number]>): boolean {
  const graph: number[][] = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) {
    graph[u].push(v);
    graph[v].push(u);
  }
  const color = new Array<number>(n).fill(-1);
  for (let start = 0; start < n; start++) {
    if (color[start] !== -1) continue;
    color[start] = 0;
    const queue = [start];
    for (let head = 0; head < queue.length; head++) {
      const u = queue[head];
      for (const v of graph[u]) {
        if (color[v] === -1) {
          color[v] = 1 - color[u];
          queue.push(v);
        } else if (color[v] === color[u]) {
          return false;
        }
      }
    }
  }
  return true;
}

export function mulberry32(seed: number): () => number {
  return () => {
    seed += 0x6d2b79f5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
