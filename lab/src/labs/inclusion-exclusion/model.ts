/* Inclusion-exclusion: bad events, derangements, surjections, witnesses and comparison. */

import { binomialBig, factorialBig, safeNumber } from "../../domain/counting";

export type IePresetId = "derangements" | "surjections";

export interface IePreset {
  id: IePresetId;
  label: string;
  short: string;
  title: string;
  property: string;
  event: string;
  goodForms: [string, string, string];
  witnessTitle: string;
  why: string;
}

export const IE_PRESETS: IePreset[] = [
  {
    id: "derangements",
    label: "Беспорядки",
    short: "!n",
    title: "Беспорядки: ни одного элемента на своём месте",
    property: "элемент $i$ стоит на своём месте",
    event: "A_i = \\{\\, \\pi : \\pi(i) = i \\,\\}",
    goodForms: ["беспорядок", "беспорядка", "беспорядков"],
    witnessTitle: "Перестановки без неподвижных точек",
    why: "Все $n!$ перестановок образуют $\\Omega$, а событие $A_i$ выделяет перестановки с $\\pi(i)=i$. Если зафиксировать $k$ элементов из $S$, остальные переставляются $(n-k)!$ способами, поэтому $\\left|\\bigcap_{i\\in S} A_i\\right| = (n-k)!$. Формула включений-исключений вычитает перестановки хотя бы с одной неподвижной точкой, и в дополнении остаётся $!n$.",
  },
  {
    id: "surjections",
    label: "Сюръекции",
    short: "k!\\,S(n,k)",
    title: "Сюръекции: каждый ящик занят",
    property: "ящик $j$ пуст",
    event: "A_j = \\{\\, f : j \\notin \\operatorname{im} f \\,\\}",
    goodForms: ["сюръекция", "сюръекции", "сюръекций"],
    witnessTitle: "Функции, попадающие во все ящики",
    why: "Все $k^n$ функций из $n$ различимых шаров в $k$ различимых ящиков образуют $\\Omega$, а событие $A_j$ выделяет функции, не попавшие в ящик $j$. Если запретить $i$ ящиков из $S$, каждая функция выбирает один из оставшихся $k-i$ ящиков, поэтому $\\left|\\bigcap_{j\\in S} A_j\\right| = (k-i)^n$. Формула включений-исключений оставляет ровно сюръекции $k!\\,S(n,k)$.",
  },
];

export const IE_LIMITS = {
  minN: 1,
  maxN: 8,
  minK: 1,
  maxK: 6,
  witnessCap: 12,
  compareMaxN: 6,
  directMaxObjects: 50000,
} as const;

export const IE_WITNESS_CAP = IE_LIMITS.witnessCap;

export function ieGeneralFormula(eventSymbol: string, subsetSymbol: string = "r"): string {
  return (
    `|A_1 \\cup \\dots \\cup A_${eventSymbol}| = ` +
    `\\sum_{${subsetSymbol}=1}^{${eventSymbol}} (-1)^{${subsetSymbol}+1} ` +
    `\\sum_{1 \\le i_1 < \\dots < i_${subsetSymbol} \\le ${eventSymbol}} ` +
    `\\left|A_{i_1} \\cap \\dots \\cap A_{i_${subsetSymbol}}\\right|`
  );
}

export const IE_GENERAL_FORMULA = ieGeneralFormula("n");

export interface IeTerm {
  k: number;
  subsets: bigint;
  intersection: bigint;
  exampleSubset: number[];
  sign: 1 | -1;
  contribution: bigint;
  cumulative: bigint;
}

export interface IeResult {
  preset: IePresetId;
  n: number;
  k: number | null;
  eventCount: number;
  eventLabel: string;
  universe: bigint;
  naiveSum: bigint;
  union: bigint;
  good: bigint;
  direct: bigint | null;
  terms: IeTerm[];
  generalFormula: string;
  unionFormula: string;
  goodFormula: string;
  why: string;
}

export interface IeCompareRow {
  n: number;
  universe: bigint;
  naiveSum: bigint;
  union: bigint;
  good: bigint;
  direct: bigint | null;
}

export function iePresetById(id: string): IePreset {
  return IE_PRESETS.find((item) => item.id === id) ?? IE_PRESETS[0];
}

function iePowBig(base: number, exponent: number): bigint {
  if (!Number.isInteger(base) || !Number.isInteger(exponent) || base < 0 || exponent < 0) return 0n;
  let result = 1n;
  let factor = BigInt(base);
  let power = exponent;
  while (power > 0) {
    if (power % 2 === 1) result *= factor;
    factor *= factor;
    power = Math.floor(power / 2);
  }
  return result;
}

export function derangementsBig(n: number): bigint {
  if (!Number.isInteger(n) || n < 0) return 0n;
  let total = 0n;
  for (let k = 0; k <= n; k++) {
    const term = binomialBig(n, k) * factorialBig(n - k);
    total += k % 2 === 0 ? term : -term;
  }
  return total;
}

export function derangements(n: number): number {
  return safeNumber(derangementsBig(n));
}

export function ontoBig(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0) return 0n;
  if (k === 0) return n === 0 ? 1n : 0n;
  if (n === 0) return 0n;
  let total = 0n;
  for (let i = 0; i <= k; i++) {
    const term = binomialBig(k, i) * iePowBig(k - i, n);
    total += i % 2 === 0 ? term : -term;
  }
  return total;
}

export function onto(n: number, k: number): number {
  return safeNumber(ontoBig(n, k));
}

export function directDerangementCount(n: number): bigint | null {
  if (!Number.isInteger(n) || n < 0 || n > 20) return null;
  let space = 1n;
  const limit = BigInt(IE_LIMITS.directMaxObjects);
  for (let i = 2; i <= n; i++) {
    space *= BigInt(i);
    if (space > limit) return null;
  }
  let count = 0n;
  const used = new Array<boolean>(n).fill(false);
  const visit = (position: number) => {
    if (position === n) {
      count += 1n;
      return;
    }
    for (let value = 1; value <= n; value++) {
      if (used[value - 1] || value === position + 1) continue;
      used[value - 1] = true;
      visit(position + 1);
      used[value - 1] = false;
    }
  };
  visit(0);
  return count;
}

export function directOntoCount(n: number, k: number): bigint | null {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || n > 20 || k > 20) return null;
  if (k === 0) return n === 0 ? 1n : 0n;
  if (n === 0 || n < k) return 0n;
  let space = 1n;
  const limit = BigInt(IE_LIMITS.directMaxObjects);
  for (let i = 0; i < n; i++) {
    space *= BigInt(k);
    if (space > limit) return null;
  }
  let count = 0n;
  const counts = new Array<number>(k).fill(0);
  const visit = (ball: number, usedBoxes: number) => {
    const remaining = n - ball;
    const missing = k - usedBoxes;
    if (remaining < missing) return;
    if (ball === n) {
      if (usedBoxes === k) count += 1n;
      return;
    }
    for (let box = 0; box < k; box++) {
      const isNew = counts[box] === 0;
      counts[box]++;
      visit(ball + 1, usedBoxes + (isNew ? 1 : 0));
      counts[box]--;
    }
  };
  visit(0, 0);
  return count;
}

export function derangementWitnesses(n: number, limit: number = IE_WITNESS_CAP): number[][] {
  if (!Number.isInteger(n) || n < 0 || !Number.isFinite(limit)) return [];
  const cap = Math.max(0, Math.floor(limit));
  if (cap === 0) return [];
  if (n === 0) return [[]];
  const out: number[][] = [];
  const permutation = new Array<number>(n).fill(0);
  const used = new Array<boolean>(n).fill(false);
  const visit = (position: number) => {
    if (out.length >= cap) return;
    if (position === n) {
      out.push(permutation.slice());
      return;
    }
    for (let value = 1; value <= n; value++) {
      if (used[value - 1] || value === position + 1) continue;
      used[value - 1] = true;
      permutation[position] = value;
      visit(position + 1);
      used[value - 1] = false;
      if (out.length >= cap) return;
    }
  };
  visit(0);
  return out;
}

export function ontoWitnesses(n: number, k: number, limit: number = IE_WITNESS_CAP): number[][] {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || !Number.isFinite(limit)) return [];
  const cap = Math.max(0, Math.floor(limit));
  if (cap === 0) return [];
  if (k === 0) return n === 0 ? [[]] : [];
  if (n < k) return [];
  const out: number[][] = [];
  const mapping = new Array<number>(n).fill(0);
  const counts = new Array<number>(k).fill(0);
  const visit = (ball: number, usedBoxes: number) => {
    if (out.length >= cap) return;
    if (ball === n) {
      if (usedBoxes === k) out.push(mapping.slice());
      return;
    }
    const remaining = n - ball;
    const missing = k - usedBoxes;
    if (remaining < missing) return;
    for (let box = 0; box < k; box++) {
      const isNew = counts[box] === 0;
      counts[box]++;
      mapping[ball] = box;
      visit(ball + 1, usedBoxes + (isNew ? 1 : 0));
      counts[box]--;
      if (out.length >= cap) return;
    }
  };
  visit(0, 0);
  return out;
}

function emptyIeResult(preset: IePresetId, n: number, k: number | null): IeResult {
  return {
    preset,
    n,
    k,
    eventCount: 0,
    eventLabel: preset === "derangements" ? "неподвижная точка" : "пустой ящик",
    universe: 0n,
    naiveSum: 0n,
    union: 0n,
    good: 0n,
    direct: null,
    terms: [],
    generalFormula: ieGeneralFormula(preset === "derangements" ? "n" : "k"),
    unionFormula: "",
    goodFormula: "",
    why: iePresetById(preset).why,
  };
}

export function inclusionExclusion(preset: IePresetId, n: number, k: number = n): IeResult {
  if (!Number.isInteger(n) || n < 0) return emptyIeResult(preset, n, preset === "derangements" ? null : k);
  if (preset === "surjections" && (!Number.isInteger(k) || k < 0)) return emptyIeResult(preset, n, k);
  const isDerangements = preset === "derangements";
  const resultK = isDerangements ? null : k;
  const eventCount = isDerangements ? n : k;
  const universe = isDerangements ? factorialBig(n) : iePowBig(k, n);
  const terms: IeTerm[] = [];
  let naiveSum = 0n;
  let cumulative = 0n;
  for (let index = 1; index <= eventCount; index++) {
    const subsets = binomialBig(eventCount, index);
    const intersection = isDerangements ? factorialBig(n - index) : iePowBig(k - index, n);
    const sign: 1 | -1 = index % 2 === 1 ? 1 : -1;
    const contribution = (sign === 1 ? 1n : -1n) * subsets * intersection;
    cumulative += contribution;
    if (index === 1) naiveSum = contribution;
    terms.push({
      k: index,
      subsets,
      intersection,
      exampleSubset: Array.from({ length: index }, (_, offset) => offset + 1),
      sign,
      contribution,
      cumulative,
    });
  }
  const union = cumulative;
  const good = universe - union;
  const direct = isDerangements ? directDerangementCount(n) : directOntoCount(n, k);
  const unionFormula = isDerangements
    ? `\\left|\\bigcup_{i=1}^{${n}} A_i\\right| = \\sum_{k=1}^{${n}} (-1)^{k+1} \\binom{${n}}{k} (${n}-k)!`
    : `\\left|\\bigcup_{j=1}^{${k}} A_j\\right| = \\sum_{i=1}^{${k}} (-1)^{i+1} \\binom{${k}}{i} (${k}-i)^{${n}}`;
  const goodFormula = isDerangements
    ? `!${n} = ${n}! - \\left|\\bigcup_{i=1}^{${n}} A_i\\right| = \\sum_{k=0}^{${n}} (-1)^k \\binom{${n}}{k} (${n}-k)!`
    : `${k}!\\,S(${n},${k}) = ${k}^{${n}} - \\left|\\bigcup_{j=1}^{${k}} A_j\\right| = \\sum_{i=0}^{${k}} (-1)^i \\binom{${k}}{i} (${k}-i)^{${n}}`;
  return {
    preset,
    n,
    k: resultK,
    eventCount,
    eventLabel: isDerangements ? "неподвижная точка" : "пустой ящик",
    universe,
    naiveSum,
    union,
    good,
    direct,
    terms,
    generalFormula: ieGeneralFormula(isDerangements ? "n" : "k"),
    unionFormula,
    goodFormula,
    why: iePresetById(preset).why,
  };
}

export function ieComparison(preset: IePresetId, k: number = 3, maxN: number = IE_LIMITS.compareMaxN): IeCompareRow[] {
  const safeMax = Number.isFinite(maxN)
    ? Math.max(0, Math.min(Math.floor(maxN), IE_LIMITS.maxN))
    : IE_LIMITS.compareMaxN;
  const rows: IeCompareRow[] = [];
  for (let n = 1; n <= safeMax; n++) {
    const result = inclusionExclusion(preset, n, k);
    rows.push({
      n,
      universe: result.universe,
      naiveSum: result.naiveSum,
      union: result.union,
      good: result.good,
      direct: result.direct,
    });
  }
  return rows;
}
