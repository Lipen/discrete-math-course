/* Sets lab: expression cases and exhaustive identity check. */

import * as SetExpr from "../../domain/setexpr";

export interface SetCase {
  id: string;
  name: string;
  left: string;
  right: string;
}

export interface Row {
  pattern: SetExpr.Pattern;
  left: boolean;
  right: boolean;
  match: boolean;
}

export type CheckResult =
  | {
      ok: true;
      leftExpr: SetExpr.SetExpression;
      rightExpr: SetExpr.SetExpression;
      leftTex: string;
      rightTex: string;
      rows: Row[];
      selectedPattern: number;
      statusText: string;
      statusKind: "ok" | "bad";
    }
  | {
      ok: false;
      statusText: string;
    };

export const INITIAL_LEFT = "A \\ (B \\ C)";
export const INITIAL_RIGHT = "(A \\ B) ∪ C";

export const CASES: SetCase[] = [
  {
    id: "difference",
    name: "разность скобок",
    left: "A \\ (B \\ C)",
    right: "(A \\ B) ∪ C",
  },
  {
    id: "distributive",
    name: "дистрибутивность",
    left: "A ∩ (B ∪ C)",
    right: "(A ∩ B) ∪ (A ∩ C)",
  },
  {
    id: "symmetric",
    name: "симметрическая разность",
    left: "(A \\ B) ∪ (B \\ A)",
    right: "A △ B",
  },
  {
    id: "absorb",
    name: "поглощение",
    left: "A ∪ (A ∩ B)",
    right: "A",
  },
  {
    id: "de-morgan",
    name: "де Морган",
    left: "(A ∩ B)ᶜ",
    right: "Aᶜ ∪ Bᶜ",
  },
  {
    id: "union-difference",
    name: "объединение и разность",
    left: "(A ∪ B) \\ C",
    right: "(A \\ C) ∪ B",
  },
];

export function checkExpressions(leftInput: string, rightInput: string): CheckResult {
  try {
    const left = SetExpr.parse(leftInput);
    const right = SetExpr.parse(rightInput);
    const rows: Row[] = SetExpr.PATTERNS.map((pattern) => {
      const leftValue = SetExpr.evaluate(left, pattern.value);
      const rightValue = SetExpr.evaluate(right, pattern.value);
      return { pattern, left: leftValue, right: rightValue, match: leftValue === rightValue };
    });
    const mismatch = rows.find((row) => !row.match);
    const bad = rows.filter((row) => !row.match).length;
    return {
      ok: true,
      leftExpr: left,
      rightExpr: right,
      leftTex: SetExpr.toTex(left),
      rightTex: SetExpr.toTex(right),
      rows,
      selectedPattern: mismatch ? mismatch.pattern.index : 0,
      statusText: bad ? `Не тождество: различий ${bad} из 8.` : "Тождество: совпало 8 из 8.",
      statusKind: bad ? "bad" : "ok",
    };
  } catch (error) {
    return {
      ok: false,
      statusText: "Ошибка: " + (error instanceof Error ? error.message : String(error)),
    };
  }
}

export type ModelBit = "a" | "b" | "c";
export type ModelPresetId = "all" | "empty";

export interface ModelElement {
  label: number;
  membership: SetExpr.Membership;
}

export type ConcreteModel = ModelElement[];

export interface ModelPreset {
  id: ModelPresetId;
  name: string;
}

export interface ModelRegion {
  pattern: SetExpr.Pattern;
  elements: number[];
}

export interface ModelReport {
  leftSet: number[];
  rightSet: number[];
  leftOnly: number[];
  rightOnly: number[];
  mismatch: number[];
  equal: boolean;
  leftSubsetRight: boolean;
  rightSubsetLeft: boolean;
  regions: ModelRegion[];
}

export const MODEL_PRESETS: ModelPreset[] = [
  { id: "all", name: "все 8 типов" },
  { id: "empty", name: "A=B=C=∅" },
];

function emptyMembership(): SetExpr.Membership {
  return { a: false, b: false, c: false };
}

/** Default model: element k (1..8) has the k-th membership type 000..111, one of each. */
export function buildModelPreset(id: ModelPresetId): ConcreteModel {
  return Array.from({ length: 8 }, (_, index) => {
    const membership = emptyMembership();
    if (id === "all") {
      const pattern = SetExpr.PATTERNS[index];
      membership.a = pattern.value.a;
      membership.b = pattern.value.b;
      membership.c = pattern.value.c;
    }
    return { label: index + 1, membership };
  });
}

export function patternOf(membership: SetExpr.Membership): SetExpr.Pattern {
  const index = (membership.a ? 4 : 0) | (membership.b ? 2 : 0) | (membership.c ? 1 : 0);
  return SetExpr.PATTERNS[index];
}

export interface MembershipRegion {
  span: { start: number; end: number };
}

/** Explain a fragment of the membership formula for one concrete model element. */
export function explainMembership(region: MembershipRegion | null, model: ModelElement | null): string | null {
  if (!region || !model) return null;
  const pattern = patternOf(model.membership);
  const source = SetExpr.patternTex(pattern);
  const { start, end } = region.span;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > source.length) {
    return null;
  }
  const fragment = source.slice(start, end).trim();
  if (!fragment) return null;

  interface Clause {
    set: "A" | "B" | "C";
    bit: ModelBit;
    inSet: boolean;
    start: number;
    end: number;
    tex: string;
  }
  const clauses: Clause[] = [];
  for (const bit of ["a", "b", "c"] as const) {
    const set = bit.toUpperCase() as "A" | "B" | "C";
    const inSet = model.membership[bit];
    const tex = `${inSet ? "x \\in " : "x \\notin "}${set}`;
    const offset = source.indexOf(tex);
    if (offset < 0) return null;
    clauses.push({ set, bit, inSet, start: offset, end: offset + tex.length, tex });
  }
  const clause = clauses.find((item) => start < item.end && end > item.start) ?? null;
  if (!clause) return null;

  const op = clause.inSet ? "∈" : "∉";
  if (fragment === "x") {
    return `Фрагмент x обозначает выбранный элемент ${model.label} типа ${pattern.bits}: ${SetExpr.patternDescription(pattern)}.`;
  }
  if (fragment === "\\in" || fragment === "\\notin" || fragment === clause.tex) {
    return `Фрагмент проверяет принадлежность x множеству ${clause.set}: элемент ${model.label} ${clause.inSet ? "входит" : "не входит"} в множество ${clause.set}; сейчас x ${op} ${clause.set}.`;
  }
  if (fragment === clause.set) {
    return `Фрагмент ${fragment} обозначает множество ${clause.set}: элемент ${model.label} ${clause.inSet ? "входит" : "не входит"} в ${clause.set} (бит ${clause.bit} = ${clause.inSet ? 1 : 0}); сейчас x ${op} ${clause.set}.`;
  }
  return null;
}

export function toggleModelBit(model: ConcreteModel, label: number, bit: ModelBit): ConcreteModel {
  return model.map((element) => {
    if (element.label !== label) return element;
    return {
      label: element.label,
      membership: {
        ...element.membership,
        [bit]: !element.membership[bit],
      },
    };
  });
}

export function partitionModel(model: ConcreteModel): ModelRegion[] {
  const buckets: number[][] = SetExpr.PATTERNS.map(() => []);
  for (const element of model) {
    buckets[patternOf(element.membership).index].push(element.label);
  }
  return SetExpr.PATTERNS.map((pattern, index) => ({
    pattern,
    elements: buckets[index],
  }));
}

export function inspectModel(
  model: ConcreteModel,
  left: SetExpr.SetExpression,
  right: SetExpr.SetExpression,
): ModelReport {
  const leftSet: number[] = [];
  const rightSet: number[] = [];
  const leftOnly: number[] = [];
  const rightOnly: number[] = [];
  const mismatch: number[] = [];
  const buckets: number[][] = SetExpr.PATTERNS.map(() => []);

  for (const element of model) {
    const pattern = patternOf(element.membership);
    buckets[pattern.index].push(element.label);
    const leftValue = SetExpr.evaluate(left, element.membership);
    const rightValue = SetExpr.evaluate(right, element.membership);
    if (leftValue) leftSet.push(element.label);
    if (rightValue) rightSet.push(element.label);
    if (leftValue && !rightValue) leftOnly.push(element.label);
    if (!leftValue && rightValue) rightOnly.push(element.label);
    if (leftValue !== rightValue) mismatch.push(element.label);
  }

  return {
    leftSet,
    rightSet,
    leftOnly,
    rightOnly,
    mismatch,
    equal: mismatch.length === 0,
    leftSubsetRight: leftOnly.length === 0,
    rightSubsetLeft: rightOnly.length === 0,
    regions: SetExpr.PATTERNS.map((pattern, index) => ({
      pattern,
      elements: buckets[index],
    })),
  };
}

export function formatSetTex(elements: number[]): string {
  return elements.length ? `\\{${elements.join(", ")}\\}` : "\\varnothing";
}

/** Elements of A, B or C in the concrete model, sorted by label. */
export function modelSet(model: ConcreteModel, bit: ModelBit): number[] {
  return model
    .filter((element) => element.membership[bit])
    .map((element) => element.label)
    .sort((x, y) => x - y);
}

function uniqueSorted(values: Iterable<number>): number[] {
  return [...new Set(values)].sort((x, y) => x - y);
}

function compareNumberLists(left: number[], right: number[]): number {
  if (left.length !== right.length) return left.length - right.length;
  for (let index = 0; index < left.length; index++) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return 0;
}

export function binomial(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) return 0;
  const width = Math.min(k, n - k);
  let result = 1;
  for (let step = 1; step <= width; step++) {
    result = (result * (n - step + 1)) / step;
  }
  return result;
}

export interface PowerLayer {
  size: number;
  binomial: number;
  count: number;
  subsets: number[][];
}

export interface PowerSetReport {
  base: number[];
  n: number;
  layers: PowerLayer[];
  total: number;
  power: number;
  binomialSum: number;
  consistent: boolean;
}

/** Enumerate P(A) grouped by subset size, with C(n, k) counts and the 2^n sum. */
export function powerSetReport(baseInput: Iterable<number>): PowerSetReport {
  const base = uniqueSorted(baseInput);
  const n = base.length;

  let subsets: number[][] = [[]];
  for (const element of base) {
    const withElement = subsets.map((subset) => [...subset, element]);
    subsets = [...subsets, ...withElement];
  }

  const buckets: number[][][] = Array.from({ length: n + 1 }, () => []);
  for (const subset of subsets) buckets[subset.length].push(subset);

  const layers: PowerLayer[] = buckets.map((items, size) => {
    const sorted = items.slice().sort(compareNumberLists);
    return {
      size,
      binomial: binomial(n, size),
      count: sorted.length,
      subsets: sorted,
    };
  });

  const total = subsets.length;
  const power = 2 ** n;
  const binomialSum = layers.reduce((sum, layer) => sum + layer.binomial, 0);

  return {
    base,
    n,
    layers,
    total,
    power,
    binomialSum,
    consistent: total === power && binomialSum === power && layers.every((layer) => layer.count === layer.binomial),
  };
}

export interface OrderedPair {
  first: number;
  second: number;
}

export interface PairComparison {
  equal: boolean;
  firstMatches: boolean;
  secondMatches: boolean;
}

export function pairEqual(left: OrderedPair, right: OrderedPair): boolean {
  return left.first === right.first && left.second === right.second;
}

export function comparePairs(left: OrderedPair, right: OrderedPair): PairComparison {
  const firstMatches = left.first === right.first;
  const secondMatches = left.second === right.second;
  return {
    equal: firstMatches && secondMatches,
    firstMatches,
    secondMatches,
  };
}

function productOfSorted(a: number[], b: number[]): OrderedPair[] {
  const pairs: OrderedPair[] = [];
  for (const first of a) {
    for (const second of b) pairs.push({ first, second });
  }
  return pairs;
}

export function cartesianProduct(aInput: Iterable<number>, bInput: Iterable<number>): OrderedPair[] {
  return productOfSorted(uniqueSorted(aInput), uniqueSorted(bInput));
}

export interface CartesianReport {
  a: number[];
  b: number[];
  pairs: OrderedPair[];
  product: number;
  consistent: boolean;
}

/** A x B with its pairs and the |A| * |B| count. */
export function cartesianReport(aInput: Iterable<number>, bInput: Iterable<number>): CartesianReport {
  const a = uniqueSorted(aInput);
  const b = uniqueSorted(bInput);
  const pairs = productOfSorted(a, b);
  const product = a.length * b.length;
  return {
    a,
    b,
    pairs,
    product,
    consistent: pairs.length === product,
  };
}

export type MaskOperationId = "union" | "inter" | "symdiff" | "complement";

export interface BitmaskEncoding {
  universe: number[];
  elements: number[];
  vector: boolean[];
  mask: number;
  bits: string;
}

export function fullMask(universeSize: number): number {
  return universeSize <= 0 ? 0 : (1 << universeSize) - 1;
}

/** Encode S subset of U as an n-bit mask; the first element of U is the most significant bit. */
export function encodeMask(elements: Iterable<number>, universe: number[]): number {
  const present = new Set(elements);
  let mask = 0;
  for (const label of universe) {
    mask = (mask << 1) | (present.has(label) ? 1 : 0);
  }
  return mask;
}

export function maskBits(mask: number, universe: number[]): string {
  const size = universe.length;
  if (size === 0) return "";
  return (mask & fullMask(size)).toString(2).padStart(size, "0");
}

export function decodeSetMask(mask: number, universe: number[]): BitmaskEncoding {
  const normalized = mask & fullMask(universe.length);
  const bits = maskBits(normalized, universe);
  const vector = Array.from(bits, (bit) => bit === "1");
  const elements = universe.filter((_, index) => vector[index] ?? false);
  return {
    universe: universe.slice(),
    elements,
    vector,
    mask: normalized,
    bits,
  };
}

export function encodeSetMask(elements: Iterable<number>, universe: number[]): BitmaskEncoding {
  return decodeSetMask(encodeMask(elements, universe), universe);
}

export function applyMaskOperation(
  operation: MaskOperationId,
  left: BitmaskEncoding,
  right: BitmaskEncoding,
  universe: number[],
): BitmaskEncoding {
  let mask: number;
  switch (operation) {
    case "union":
      mask = left.mask | right.mask;
      break;
    case "inter":
      mask = left.mask & right.mask;
      break;
    case "symdiff":
      mask = left.mask ^ right.mask;
      break;
    case "complement":
      mask = ~left.mask & fullMask(universe.length);
      break;
  }
  return decodeSetMask(mask, universe);
}
