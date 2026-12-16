/* ROBDD lab: presets, construction and variable-order comparison. */

import { popcount } from "../../core/bits";

export interface Preset {
  n: number;
  names: string[];
  formula: string;
  values: (m: number) => boolean;
}

export interface BddNode {
  id: number;
  v: number;
  lo: number;
  hi: number;
  level: number;
}

export interface BddModel {
  nodes: BddNode[];
  root: number;
}

export interface OrderCandidate {
  name: string;
  arr: number[];
}

export interface BranchCounts {
  lo: number;
  hi: number;
}

export interface BddStats {
  totalModels: number;
  nodeModels: Map<number, number>;
  branches: Map<number, BranchCounts>;
  widths: number[];
  peakWidth: number;
}

export interface OrderScan {
  total: number;
  min: number;
  max: number;
  best: number[];
  worst: number[];
}

export const PRESETS: Record<string, Preset> = {
  pairs3: {
    n: 6,
    names: ["x1", "x2", "x3", "x4", "x5", "x6"],
    formula: "(x_1 \\land x_2) \\lor (x_3 \\land x_4) \\lor (x_5 \\land x_6)",
    values: (m) => Boolean((m & 1 && m & 2) || (m & 4 && m & 8) || (m & 16 && m & 32)),
  },
  maj3: {
    n: 3,
    names: ["x1", "x2", "x3"],
    formula: "\\operatorname{maj}(x_1, x_2, x_3)",
    values: (m) => popcount(m) >= 2,
  },
  xor4: {
    n: 4,
    names: ["x1", "x2", "x3", "x4"],
    formula: "x_1 \\oplus x_2 \\oplus x_3 \\oplus x_4",
    values: (m) => popcount(m) % 2 === 1,
  },
  mux: {
    n: 3,
    names: ["a", "b", "s"],
    formula: "(s \\land b) \\lor (\\neg s \\land a)",
    values: (m) => ((m >> 2) & 1 ? ((m >> 1) & 1 ? 1 : 0) : m & 1 ? 1 : 0) === 1,
  },
  eq4: {
    n: 4,
    names: ["a1", "a2", "b1", "b2"],
    formula: "(a_1 = b_1) \\land (a_2 = b_2)",
    values: (m) => {
      const a1 = m & 1,
        a2 = (m >> 1) & 1,
        b1 = (m >> 2) & 1,
        b2 = (m >> 3) & 1;
      return a1 === b1 && a2 === b2;
    },
  },
};

export function naturalOrder(n: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < n; i++) result.push(i);
  return result;
}

export function truthValues(preset: Preset): number[] {
  const result: number[] = [];
  for (let m = 0; m < 1 << preset.n; m++) result.push(preset.values(m) ? 1 : 0);
  return result;
}

export function buildBdd(n: number, values: number[], ordering: number[]): BddModel {
  const pool = createPool(ordering);
  const root = buildValuesInPool(pool, n, values, ordering);
  return extractModel(pool, root);
}

export function nodeMap(nodes: BddNode[]): Map<number, BddNode> {
  const map = new Map<number, BddNode>();
  for (const node of nodes) map.set(node.id, node);
  return map;
}

export function analyzeBdd(model: BddModel, n: number): BddStats {
  const byId = nodeMap(model.nodes);
  const memo = new Map<string, number>();

  function suffix(id: number, fromLevel: number): number {
    if (id === 0) return 0;
    if (id === 1) return 2 ** (n - fromLevel);
    const node = byId.get(id);
    if (!node) return 0;
    if (fromLevel < node.level) {
      return suffix(id, node.level) * 2 ** (node.level - fromLevel);
    }
    const key = id + ":" + fromLevel;
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    const value = suffix(node.lo, fromLevel + 1) + suffix(node.hi, fromLevel + 1);
    memo.set(key, value);
    return value;
  }

  const nodeModels = new Map<number, number>();
  const branches = new Map<number, BranchCounts>();
  const widths = Array.from({ length: n }, () => 0);
  for (const node of model.nodes) {
    const lo = suffix(node.lo, node.level + 1);
    const hi = suffix(node.hi, node.level + 1);
    branches.set(node.id, { lo, hi });
    nodeModels.set(node.id, lo + hi);
    if (node.level >= 0 && node.level < n) widths[node.level]++;
  }

  return {
    totalModels: suffix(model.root, 0),
    nodeModels,
    branches,
    widths,
    peakWidth: widths.length ? Math.max(...widths) : 0,
  };
}

export function modelCount(model: BddModel, n: number): number {
  return analyzeBdd(model, n).totalModels;
}

export function permutations(n: number): number[][] {
  const result: number[][] = [];
  function pick(prefix: number[], rest: number[]): void {
    if (rest.length === 0) {
      result.push(prefix);
      return;
    }
    for (let i = 0; i < rest.length; i++) {
      pick([...prefix, rest[i]], rest.slice(0, i).concat(rest.slice(i + 1)));
    }
  }
  pick([], naturalOrder(n));
  return result;
}

export function scanOrders(n: number, values: number[]): OrderScan {
  const all = permutations(n);
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let best: number[] = [];
  let worst: number[] = [];
  for (const ordering of all) {
    const size = buildBdd(n, values, ordering).nodes.length;
    if (size < min) {
      min = size;
      best = ordering;
    }
    if (size > max) {
      max = size;
      worst = ordering;
    }
  }
  return { total: all.length, min, max, best, worst };
}

export function orderCandidates(n: number): OrderCandidate[] {
  const natural = naturalOrder(n);
  const reverse = natural.slice().reverse();
  const interleaved: number[] = [];
  for (let i = 0; i < n; i += 2) interleaved.push(i);
  for (let i = 1; i < n; i += 2) interleaved.push(i);
  const grouped: number[] = [];
  for (let i = 0; i < n; i += 4) {
    grouped.push(i);
    if (i + 1 < n) grouped.push(i + 1);
    if (i + 2 < n) grouped.push(i + 2);
    if (i + 3 < n) grouped.push(i + 3);
  }
  const candidates: OrderCandidate[] = [
    { name: "естественный", arr: natural },
    { name: "обратный", arr: reverse },
    { name: "через один", arr: interleaved },
    { name: "блоками", arr: grouped },
  ];
  const seen = new Set<string>();
  const result: OrderCandidate[] = [];
  for (const candidate of candidates) {
    const sig = candidate.arr.join(",");
    if (seen.has(sig)) continue;
    seen.add(sig);
    result.push(candidate);
  }
  return result;
}

export function nameTex(name: string): string {
  const match = name.match(/^([A-Za-z]+)(\d+)$/);
  return match ? match[1] + "_" + match[2] : name;
}

export function orderTitle(names: string[], ordering: number[]): string {
  return ordering.map((v) => nameTex(names[v])).join(" < ");
}

export type BinaryOp = "and" | "or" | "xor";
export type ApplyOp = BinaryOp | "ite";

export interface ApplyIdentity {
  tex: string;
  note: string;
}

export const BASE_IDENTITIES: Record<ApplyOp, ApplyIdentity[]> = {
  and: [
    { tex: "0 \\land p = 0", note: "лист 0 сразу даёт 0" },
    { tex: "1 \\land p = p", note: "лист 1 возвращает второй аргумент" },
    { tex: "p \\land p = p", note: "совпавшие корни" },
    { tex: "f \\land g = \\operatorname{ite}(f, g, 0)", note: "через ITE" },
  ],
  or: [
    { tex: "1 \\lor p = 1", note: "лист 1 сразу даёт 1" },
    { tex: "0 \\lor p = p", note: "лист 0 возвращает второй аргумент" },
    { tex: "p \\lor p = p", note: "совпавшие корни" },
    { tex: "f \\lor g = \\operatorname{ite}(f, 1, g)", note: "через ITE" },
  ],
  xor: [
    { tex: "0 \\oplus p = p", note: "лист 0 возвращает второй аргумент" },
    { tex: "p \\oplus p = 0", note: "совпавшие корни" },
    { tex: "1 \\oplus p = \\neg p", note: "лист 1 дополняет функцию" },
    { tex: "f \\oplus g = \\operatorname{ite}(f, \\neg g, g)", note: "через ITE" },
  ],
  ite: [
    { tex: "\\operatorname{ite}(1, g, h) = g", note: "условие истинно" },
    { tex: "\\operatorname{ite}(0, g, h) = h", note: "условие ложно" },
    { tex: "\\operatorname{ite}(f, g, g) = g", note: "ветви совпали" },
    { tex: "\\operatorname{ite}(f, 1, 0) = f", note: "прямое условие" },
    { tex: "\\operatorname{ite}(f, g, h) = f g \\lor \\overline{f} h", note: "определение" },
  ],
};

export const APPLY_N = 3;
export const APPLY_NAMES = ["x1", "x2", "x3"];

export interface ApplyFunction {
  id: string;
  label: string;
  tex: string;
  values: number[];
}

function truthTableFor(n: number, test: (m: number) => boolean): number[] {
  const values: number[] = [];
  for (let m = 0; m < 1 << n; m++) values.push(test(m) ? 1 : 0);
  return values;
}

const bitAt = (m: number, v: number): number => (m >> v) & 1;

export const APPLY_FUNCTIONS: Record<string, ApplyFunction> = {
  zero: {
    id: "zero",
    label: "0 — константа",
    tex: "0",
    values: truthTableFor(APPLY_N, () => false),
  },
  one: {
    id: "one",
    label: "1 — константа",
    tex: "1",
    values: truthTableFor(APPLY_N, () => true),
  },
  x1: {
    id: "x1",
    label: "x₁",
    tex: "x_1",
    values: truthTableFor(APPLY_N, (m) => bitAt(m, 0) === 1),
  },
  x2: {
    id: "x2",
    label: "x₂",
    tex: "x_2",
    values: truthTableFor(APPLY_N, (m) => bitAt(m, 1) === 1),
  },
  x3: {
    id: "x3",
    label: "x₃",
    tex: "x_3",
    values: truthTableFor(APPLY_N, (m) => bitAt(m, 2) === 1),
  },
  notX1: {
    id: "notX1",
    label: "¬x₁",
    tex: "\\neg x_1",
    values: truthTableFor(APPLY_N, (m) => bitAt(m, 0) === 0),
  },
  and12: {
    id: "and12",
    label: "x₁ ∧ x₂",
    tex: "x_1 \\land x_2",
    values: truthTableFor(APPLY_N, (m) => bitAt(m, 0) === 1 && bitAt(m, 1) === 1),
  },
  or12: {
    id: "or12",
    label: "x₁ ∨ x₂",
    tex: "x_1 \\lor x_2",
    values: truthTableFor(APPLY_N, (m) => bitAt(m, 0) === 1 || bitAt(m, 1) === 1),
  },
  xor12: {
    id: "xor12",
    label: "x₁ ⊕ x₂",
    tex: "x_1 \\oplus x_2",
    values: truthTableFor(APPLY_N, (m) => bitAt(m, 0) !== bitAt(m, 1)),
  },
  maj3: {
    id: "maj3",
    label: "медиана трёх",
    tex: "\\operatorname{maj}(x_1, x_2, x_3)",
    values: truthTableFor(APPLY_N, (m) => popcount(m) >= 2),
  },
  mux: {
    id: "mux",
    label: "мультиплексор 2:1",
    tex: "(x_3 \\land x_2) \\lor (\\neg x_3 \\land x_1)",
    values: truthTableFor(APPLY_N, (m) => (bitAt(m, 2) === 1 ? bitAt(m, 1) === 1 : bitAt(m, 0) === 1)),
  },
};

export function operationValues(op: ApplyOp, f: number[], g: number[], h: number[] | null = null): number[] {
  if (f.length !== g.length) throw new Error("Таблицы истинности разной длины");
  if (op === "ite" && (!h || h.length !== f.length)) {
    throw new Error("Для ITE нужны три таблицы истинности");
  }
  const result: number[] = [];
  for (let m = 0; m < f.length; m++) {
    const a = f[m] ? 1 : 0;
    const b = g[m] ? 1 : 0;
    let value = 0;
    if (op === "and") value = a && b ? 1 : 0;
    else if (op === "or") value = a || b ? 1 : 0;
    else if (op === "xor") value = a !== b ? 1 : 0;
    else {
      const c = h?.[m] ? 1 : 0;
      value = a === 1 ? b : c;
    }
    result.push(value);
  }
  return result;
}

export function assignmentBits(assignment: number, n: number): number[] {
  const bits: number[] = [];
  for (let v = 0; v < n; v++) bits.push((assignment >> v) & 1);
  return bits;
}

export function evalBdd(model: BddModel, assignment: number): number {
  const byId = nodeMap(model.nodes);
  let id = model.root;
  while (id !== 0 && id !== 1) {
    const node = byId.get(id);
    if (!node) throw new Error(`Узел ${id} не найден в диаграмме`);
    id = (assignment >> node.v) & 1 ? node.hi : node.lo;
  }
  return id;
}

export function findWitness(left: BddModel, right: BddModel, n: number): number | null {
  for (let m = 0; m < 1 << n; m++) {
    if (evalBdd(left, m) !== evalBdd(right, m)) return m;
  }
  return null;
}

function rootSignature(model: BddModel): string {
  const byId = nodeMap(model.nodes);
  const memo = new Map<number, string>();

  function signature(id: number): string {
    if (id === 0 || id === 1) return String(id);
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    const node = byId.get(id);
    if (!node) throw new Error(`Узел ${id} не найден в диаграмме`);
    const result = `${node.v}(${signature(node.lo)},${signature(node.hi)})`;
    memo.set(id, result);
    return result;
  }

  return signature(model.root);
}

export interface BddEquivalence {
  equal: boolean;
  rootsEqual: boolean;
  witness: number | null;
  witnessBits: number[];
}

export function checkEquivalence(left: BddModel, right: BddModel, n: number): BddEquivalence {
  const rootsEqual = rootSignature(left) === rootSignature(right);
  if (rootsEqual) {
    return { equal: true, rootsEqual: true, witness: null, witnessBits: [] };
  }
  const witness = findWitness(left, right, n);
  return {
    equal: false,
    rootsEqual: false,
    witness,
    witnessBits: witness === null ? [] : assignmentBits(witness, n),
  };
}

interface BddPool {
  nodes: BddNode[];
  unique: Map<string, number>;
  levelOf: Map<number, number>;
}

function createPool(ordering: number[]): BddPool {
  const levelOf = new Map<number, number>();
  for (let index = 0; index < ordering.length; index++) levelOf.set(ordering[index], index);
  return { nodes: [], unique: new Map(), levelOf };
}

function poolLevel(pool: BddPool, v: number): number {
  const level = pool.levelOf.get(v);
  if (level === undefined) throw new Error(`Переменная ${v} не входит в порядок`);
  return level;
}

function poolNode(pool: BddPool, v: number, lo: number, hi: number): number {
  if (lo === hi) return lo;
  const key = v + ":" + lo + ":" + hi;
  const existing = pool.unique.get(key);
  if (existing !== undefined) return existing;
  const id = pool.nodes.length + 2;
  pool.nodes.push({ id, v, lo, hi, level: poolLevel(pool, v) });
  pool.unique.set(key, id);
  return id;
}

function buildValuesInPool(pool: BddPool, n: number, values: number[], ordering: number[]): number {
  const memo = new Map<string, number>();

  function build(level: number, list: number[]): number {
    let same = true;
    const first = values[list[0]];
    for (const m of list) {
      if (values[m] !== first) {
        same = false;
        break;
      }
    }
    if (same) return first ? 1 : 0;

    const memoKey = level + ":" + list.join(",");
    const cached = memo.get(memoKey);
    if (cached !== undefined) return cached;

    const v = ordering[level];
    const zero: number[] = [];
    const one: number[] = [];
    for (const m of list) {
      if ((m >> v) & 1) one.push(m);
      else zero.push(m);
    }
    const lo = build(level + 1, zero);
    const hi = build(level + 1, one);
    const result = poolNode(pool, v, lo, hi);
    memo.set(memoKey, result);
    return result;
  }

  const all: number[] = [];
  for (let m = 0; m < 1 << n; m++) all.push(m);
  return build(0, all);
}

function extractModel(pool: BddPool, root: number): BddModel {
  const byId = new Map<number, BddNode>();
  for (const node of pool.nodes) byId.set(node.id, node);
  const seen = new Set<number>();
  const stack = [root];
  const reachable: BddNode[] = [];
  while (stack.length > 0) {
    const id = stack.pop();
    if (id === undefined || id <= 1 || seen.has(id)) continue;
    seen.add(id);
    const node = byId.get(id);
    if (!node) throw new Error(`Узел ${id} не найден в пуле`);
    reachable.push(node);
    stack.push(node.lo, node.hi);
  }
  reachable.sort((a, b) => a.id - b.id);
  return { nodes: reachable, root };
}

interface PoolApplyResult {
  root: number;
  calls: number;
  hits: number;
}

function applyBinaryInPool(
  pool: BddPool,
  op: BinaryOp,
  left: BddModel,
  right: BddModel,
  ordering: number[],
): PoolApplyResult {
  const leftBy = nodeMap(left.nodes);
  const rightBy = nodeMap(right.nodes);
  const terminalRank = ordering.length;
  const memo = new Map<string, number>();
  let calls = 0;
  let hits = 0;

  function nodeOf(side: 0 | 1, id: number): BddNode | undefined {
    return side === 0 ? leftBy.get(id) : rightBy.get(id);
  }

  function rankOf(side: 0 | 1, id: number): number {
    if (id <= 1) return terminalRank;
    const node = nodeOf(side, id);
    if (!node) throw new Error(`Узел ${id} не найден в аргументе apply`);
    return poolLevel(pool, node.v);
  }

  function branch(a: number, b: number): number {
    const ra = rankOf(0, a);
    const rb = rankOf(1, b);
    const leftNode = nodeOf(0, a);
    const rightNode = nodeOf(1, b);
    let topVar: number;
    if (ra <= rb) {
      if (!leftNode) throw new Error("Терминал не может быть верхней переменной");
      topVar = leftNode.v;
    } else {
      if (!rightNode) throw new Error("Терминал не может быть верхней переменной");
      topVar = rightNode.v;
    }
    let aLo = a;
    let aHi = a;
    let bLo = b;
    let bHi = b;
    if (leftNode && leftNode.v === topVar) {
      aLo = leftNode.lo;
      aHi = leftNode.hi;
    }
    if (rightNode && rightNode.v === topVar) {
      bLo = rightNode.lo;
      bHi = rightNode.hi;
    }
    const lo = rec(aLo, bLo);
    const hi = rec(aHi, bHi);
    return poolNode(pool, topVar, lo, hi);
  }

  function rec(a: number, b: number): number {
    calls++;
    const key = a + ":" + b;
    const cached = memo.get(key);
    if (cached !== undefined) {
      hits++;
      return cached;
    }
    let result: number;
    if (op === "and") {
      if (a === 0 || b === 0) result = 0;
      else if (a === 1) result = b;
      else if (b === 1) result = a;
      else if (a === b) result = a;
      else result = branch(a, b);
    } else if (op === "or") {
      if (a === 1 || b === 1) result = 1;
      else if (a === 0) result = b;
      else if (b === 0) result = a;
      else if (a === b) result = a;
      else result = branch(a, b);
    } else {
      if (a === 0) result = b;
      else if (b === 0) result = a;
      else if (a === b) result = 0;
      else result = branch(a, b);
    }
    memo.set(key, result);
    return result;
  }

  const root = rec(left.root, right.root);
  return { root, calls, hits };
}

function iteInPool(
  pool: BddPool,
  cond: BddModel,
  whenTrue: BddModel,
  whenFalse: BddModel,
  ordering: number[],
): PoolApplyResult {
  const maps = [nodeMap(cond.nodes), nodeMap(whenTrue.nodes), nodeMap(whenFalse.nodes)] as const;
  const terminalRank = ordering.length;
  const memo = new Map<string, number>();
  let calls = 0;
  let hits = 0;

  function nodeOf(side: 0 | 1 | 2, id: number): BddNode | undefined {
    return maps[side].get(id);
  }

  function rankOf(side: 0 | 1 | 2, id: number): number {
    if (id <= 1) return terminalRank;
    const node = nodeOf(side, id);
    if (!node) throw new Error(`Узел ${id} не найден в аргументе ite`);
    return poolLevel(pool, node.v);
  }

  function branch(f: number, g: number, h: number): number {
    const rf = rankOf(0, f);
    const rg = rankOf(1, g);
    const rh = rankOf(2, h);
    const fNode = nodeOf(0, f);
    const gNode = nodeOf(1, g);
    const hNode = nodeOf(2, h);
    let topVar: number;
    if (rf <= rg && rf <= rh) {
      if (!fNode) throw new Error("Терминал не может быть верхней переменной");
      topVar = fNode.v;
    } else if (rg <= rh) {
      if (!gNode) throw new Error("Терминал не может быть верхней переменной");
      topVar = gNode.v;
    } else {
      if (!hNode) throw new Error("Терминал не может быть верхней переменной");
      topVar = hNode.v;
    }
    let fLo = f;
    let fHi = f;
    let gLo = g;
    let gHi = g;
    let hLo = h;
    let hHi = h;
    if (fNode && fNode.v === topVar) {
      fLo = fNode.lo;
      fHi = fNode.hi;
    }
    if (gNode && gNode.v === topVar) {
      gLo = gNode.lo;
      gHi = gNode.hi;
    }
    if (hNode && hNode.v === topVar) {
      hLo = hNode.lo;
      hHi = hNode.hi;
    }
    const lo = rec(fLo, gLo, hLo);
    const hi = rec(fHi, gHi, hHi);
    return poolNode(pool, topVar, lo, hi);
  }

  function rec(f: number, g: number, h: number): number {
    calls++;
    const key = f + ":" + g + ":" + h;
    const cached = memo.get(key);
    if (cached !== undefined) {
      hits++;
      return cached;
    }
    let result: number;
    if (f === 1) result = g;
    else if (f === 0) result = h;
    else if (g === h) result = g;
    else if (g === 1 && h === 0) result = f;
    else result = branch(f, g, h);
    memo.set(key, result);
    return result;
  }

  const root = rec(cond.root, whenTrue.root, whenFalse.root);
  return { root, calls, hits };
}

export interface ApplyComputation {
  model: BddModel;
  calls: number;
  hits: number;
}

function importModel(pool: BddPool, model: BddModel): BddModel {
  const byId = nodeMap(model.nodes);
  const memo = new Map<number, number>();

  function copy(id: number): number {
    if (id <= 1) return id;
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    const node = byId.get(id);
    if (!node) throw new Error(`Узел ${id} не найден в исходной диаграмме`);
    const result = poolNode(pool, node.v, copy(node.lo), copy(node.hi));
    memo.set(id, result);
    return result;
  }

  return extractModel(pool, copy(model.root));
}

export function applyBdd(op: BinaryOp, left: BddModel, right: BddModel, ordering: number[]): ApplyComputation {
  const pool = createPool(ordering);
  const leftModel = importModel(pool, left);
  const rightModel = importModel(pool, right);
  const applied = applyBinaryInPool(pool, op, leftModel, rightModel, ordering);
  return {
    model: extractModel(pool, applied.root),
    calls: applied.calls,
    hits: applied.hits,
  };
}

export function applyIte(
  cond: BddModel,
  whenTrue: BddModel,
  whenFalse: BddModel,
  ordering: number[],
): ApplyComputation {
  const pool = createPool(ordering);
  const condModel = importModel(pool, cond);
  const trueModel = importModel(pool, whenTrue);
  const falseModel = importModel(pool, whenFalse);
  const applied = iteInPool(pool, condModel, trueModel, falseModel, ordering);
  return {
    model: extractModel(pool, applied.root),
    calls: applied.calls,
    hits: applied.hits,
  };
}

export interface ApplyResult {
  op: ApplyOp;
  n: number;
  ordering: number[];
  model: BddModel;
  reference: BddModel;
  resultRoot: number;
  referenceRoot: number;
  equivalence: BddEquivalence;
  calls: number;
  hits: number;
  values: number[];
}

export function computeApply(
  op: ApplyOp,
  f: number[],
  g: number[],
  h: number[] | null,
  ordering: number[],
): ApplyResult {
  if (op === "ite" && !h) throw new Error("Для ITE нужна третья функция");
  const n = ordering.length;
  const pool = createPool(ordering);
  const fRoot = buildValuesInPool(pool, n, f, ordering);
  const gRoot = buildValuesInPool(pool, n, g, ordering);
  const hRoot = op === "ite" && h ? buildValuesInPool(pool, n, h, ordering) : null;
  const fModel = extractModel(pool, fRoot);
  const gModel = extractModel(pool, gRoot);
  const hModel = hRoot === null ? null : extractModel(pool, hRoot);

  let applied: PoolApplyResult;
  if (op === "ite") {
    if (!hModel) throw new Error("Для ITE нужна третья функция");
    applied = iteInPool(pool, fModel, gModel, hModel, ordering);
  } else {
    applied = applyBinaryInPool(pool, op, fModel, gModel, ordering);
  }

  const values = operationValues(op, f, g, h);
  const referenceRoot = buildValuesInPool(pool, n, values, ordering);
  const model = extractModel(pool, applied.root);
  const reference = extractModel(pool, referenceRoot);
  return {
    op,
    n,
    ordering: ordering.slice(),
    model,
    reference,
    resultRoot: applied.root,
    referenceRoot,
    equivalence: checkEquivalence(model, reference, n),
    calls: applied.calls,
    hits: applied.hits,
    values,
  };
}

export interface BddLayoutEdge {
  from: number;
  to: number;
  which: "lo" | "hi";
  d: string;
  labelX: number;
  labelY: number;
  label: string;
}

export interface BddLayoutNode {
  id: number;
  x: number;
  y: number;
  name: string;
  prefix: string | null;
  suffix: string | null;
  count: number;
  aria: string;
}

export interface BddLayoutTerminal {
  value: string;
  x: number;
  y: number;
  fill: string;
  stroke: string;
  textFill: string;
}

export interface BddLayout {
  width: number;
  height: number;
  edges: BddLayoutEdge[];
  nodes: BddLayoutNode[];
  terminals: BddLayoutTerminal[];
}

export function layoutBdd(model: BddModel, names: string[], stats: BddStats): BddLayout {
  const nodes = model.nodes;
  const byId = nodeMap(nodes);
  const levels = new Map<number, BddNode[]>();
  for (const node of nodes) {
    if (!levels.has(node.level)) levels.set(node.level, []);
    levels.get(node.level)?.push(node);
  }
  const maxLevel = nodes.length ? Math.max(...nodes.map((node) => node.level)) : 0;
  const maxCount = Math.max(1, ...Array.from(levels.values()).map((list) => list.length));
  const width = Math.max(820, maxCount * 86 + 160);
  const height = (maxLevel + 2) * 92 + 70;

  const coords = new Map<number, { x: number; y: number }>();
  for (const [level, list] of levels) {
    list.sort((a, b) => a.id - b.id);
    list.forEach((node, index) => {
      coords.set(node.id, {
        x: (width * (index + 1)) / (list.length + 1),
        y: 54 + level * 92,
      });
    });
  }

  const terminalY = height - 54;
  const terminalCoords: Record<number, { x: number; y: number }> = {
    0: { x: width * 0.28, y: terminalY },
    1: { x: width * 0.72, y: terminalY },
  };

  function targetCoords(id: number): { x: number; y: number } | undefined {
    if (id === 0 || id === 1) return terminalCoords[id];
    return coords.get(id);
  }

  const edges: BddLayoutEdge[] = [];
  for (const node of nodes) {
    const from = coords.get(node.id);
    if (!from) continue;
    const nodeEdges: Array<["lo" | "hi", number]> = [
      ["lo", node.lo],
      ["hi", node.hi],
    ];
    for (const [which, target] of nodeEdges) {
      const to = targetCoords(target);
      if (!to) continue;
      const midY = (from.y + to.y) / 2;
      edges.push({
        from: node.id,
        to: target,
        which,
        d:
          "M " +
          from.x +
          " " +
          from.y +
          " C " +
          from.x +
          " " +
          midY +
          ", " +
          to.x +
          " " +
          midY +
          ", " +
          to.x +
          " " +
          to.y,
        labelX: (from.x + to.x) / 2 + (which === "lo" ? -8 : 8),
        labelY: midY,
        label: which === "lo" ? "0" : "1",
      });
    }
  }

  function targetText(target: number): string {
    if (target === 0 || target === 1) return String(target);
    const targetNode = byId.get(target);
    return targetNode ? names[targetNode.v] : String(target);
  }

  const placedNodes = nodes.flatMap((node) => {
    const p = coords.get(node.id);
    if (!p) return [];
    const name = names[node.v];
    const match = name.match(/^([A-Za-z]+)(\d+)$/);
    const count = stats.nodeModels.get(node.id) ?? 0;
    return [
      {
        id: node.id,
        x: p.x,
        y: p.y,
        name,
        prefix: match ? match[1] : null,
        suffix: match ? match[2] : null,
        count,
        aria:
          "Узел " +
          name +
          ", ноль ведёт к " +
          targetText(node.lo) +
          ", единица ведёт к " +
          targetText(node.hi) +
          ", моделей под узлом " +
          count,
      },
    ];
  });

  const terminals: BddLayoutTerminal[] = [
    {
      value: "0",
      x: terminalCoords[0].x,
      y: terminalCoords[0].y,
      fill: "#f1eee7",
      stroke: "#8c8374",
      textFill: "#5f6d7c",
    },
    {
      value: "1",
      x: terminalCoords[1].x,
      y: terminalCoords[1].y,
      fill: "#e6f2ec",
      stroke: "#2f7d5c",
      textFill: "#2f7d5c",
    },
  ];

  return { width, height, edges, nodes: placedNodes, terminals };
}
