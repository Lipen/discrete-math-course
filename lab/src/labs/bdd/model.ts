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
  const nodes: BddNode[] = [];
  const unique = new Map<string, number>();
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
    if (lo === hi) {
      memo.set(memoKey, lo);
      return lo;
    }
    const nodeKey = v + ":" + lo + ":" + hi;
    const existing = unique.get(nodeKey);
    if (existing !== undefined) {
      memo.set(memoKey, existing);
      return existing;
    }
    const id = nodes.length + 2;
    nodes.push({ id, v, lo, hi, level });
    unique.set(nodeKey, id);
    memo.set(memoKey, id);
    return id;
  }

  const all: number[] = [];
  for (let m = 0; m < 1 << n; m++) all.push(m);
  const root = build(0, all);
  return { nodes, root };
}

export function nodeMap(nodes: BddNode[]): Map<number, BddNode> {
  const map = new Map<number, BddNode>();
  for (const node of nodes) map.set(node.id, node);
  return map;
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
