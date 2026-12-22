/* Cardinality constraints and their CNF encodings. */

import { CnfBuilder, type Formula } from "../encoding/cnf";

export type ConstraintKind = "at-least-1" | "at-most-1" | "exactly-1" | "at-most-k" | "at-least-k" | "exactly-k";

export type CardinalityEncoding = "pairwise" | "sequential" | "totalizer" | "bdd";

export interface CardinalityInput {
  n: number;
  kind: ConstraintKind;
  k: number;
  encoding: CardinalityEncoding;
}

export interface CardinalityWitness {
  bits: boolean[];
  count: number;
  satisfied: boolean;
}

export interface CardinalityBuilt {
  formula: Formula;
  inputs: number[];
  inputNames: string[];
  kind: ConstraintKind;
  k: number;
  encoding: CardinalityEncoding;
  atMostBound: number | null;
  atLeastBound: number | null;
  auxCount: number;
  decode(model: number[]): CardinalityWitness;
  isSatisfied(bits: boolean[]): boolean;
}

export interface EncodingInfo {
  id: CardinalityEncoding;
  label: string;
  short: string;
}

export const CARDINALITY_ENCODINGS: EncodingInfo[] = [
  { id: "pairwise", label: "Pairwise", short: "все пары или подмножества k + 1" },
  { id: "sequential", label: "Sequential", short: "префиксный счётчик единиц" },
  { id: "totalizer", label: "Totalizer", short: "усечённая унарная сумма для at-most-k" },
  { id: "bdd", label: "BDD", short: "автомат по числу единиц" },
];

export function constraintsForKind(
  kind: ConstraintKind,
  k: number,
  n: number,
): { atMost: number | null; atLeast: number | null } {
  if (kind === "at-most-1" || kind === "exactly-1") return { atMost: 1, atLeast: kind === "exactly-1" ? 1 : null };
  if (kind === "at-least-1") return { atMost: null, atLeast: 1 };
  if (kind === "at-most-k") return { atMost: clamp(k, 0, n), atLeast: null };
  if (kind === "at-least-k") return { atMost: null, atLeast: clamp(k, 0, n) };
  return { atMost: clamp(k, 0, n), atLeast: clamp(k, 0, n) };
}

export function normalizeInput(input: CardinalityInput): CardinalityInput {
  const n = clamp(Math.round(input.n), 1, 12);
  const k = input.kind.endsWith("-1") ? 1 : clamp(Math.round(input.k), 0, n);
  return { n, kind: input.kind, k, encoding: input.encoding };
}

export function isSatisfied(kind: ConstraintKind, k: number, bits: boolean[]): boolean {
  const count = bits.filter(Boolean).length;
  if (kind === "at-least-1") return count >= 1;
  if (kind === "at-most-1") return count <= 1;
  if (kind === "exactly-1") return count === 1;
  if (kind === "at-most-k") return count <= k;
  if (kind === "at-least-k") return count >= k;
  return count === k;
}

export function constraintLabel(kind: ConstraintKind): string {
  if (kind === "at-least-1") return "Хотя бы один";
  if (kind === "at-most-1") return "Не больше одного";
  if (kind === "exactly-1") return "Ровно один";
  if (kind === "at-most-k") return "Не больше k";
  if (kind === "at-least-k") return "Не меньше k";
  return "Ровно k";
}

function texPrefix(prefix: string): string {
  if (prefix === "≤") return "\\le";
  if (prefix === "≥") return "\\ge";
  const diagonal = prefix.match(/^d([12])_(\d+)$/);
  if (diagonal) return `d${diagonal[1]}_{${diagonal[2]}}`;
  return prefix;
}

export function encodingLabel(encoding: CardinalityEncoding): string {
  return CARDINALITY_ENCODINGS.find((item) => item.id === encoding)?.label ?? encoding;
}

/**
 * Append an at-most-k encoding over the given literals.
 * A literal is true when the corresponding Boolean value is true, so negated
 * literals let the same code encode at-least constraints.
 */
export function addAtMost(
  builder: CnfBuilder,
  lits: number[],
  bound: number,
  encoding: CardinalityEncoding,
  group: string,
  prefix = group,
): void {
  if (bound < 0) {
    builder.add([], group);
    return;
  }
  if (bound >= lits.length) return;
  if (bound === 0) {
    for (const lit of lits) builder.add([-lit], group);
    return;
  }

  if (encoding === "pairwise") {
    for (const subset of combinations(lits, bound + 1)) {
      builder.add(
        subset.map((lit) => -lit),
        group,
      );
    }
    return;
  }

  if (encoding === "sequential") {
    addSequential(builder, lits, bound, group, prefix);
    return;
  }

  if (encoding === "totalizer") {
    addTotalizer(builder, lits, bound, group, prefix);
    return;
  }

  addBdd(builder, lits, bound, group, prefix);
}

function addSequential(builder: CnfBuilder, lits: number[], bound: number, group: string, prefix: string): void {
  const rows: number[][] = [];
  for (let i = 0; i < lits.length; i++) {
    const row = new Array<number>(Math.min(i + 1, bound));
    for (let j = 0; j < row.length; j++) {
      row[j] = builder.var(`s${prefix}:${i + 1},${j + 1}`, "aux", `s^{${texPrefix(prefix)}}_{${i + 1},${j + 1}}`);
    }
    rows.push(row);
  }

  builder.add([-lits[0], rows[0][0]], group);
  for (let i = 1; i < lits.length; i++) {
    builder.add([-lits[i], rows[i][0]], group);
    builder.add([-rows[i - 1][0], rows[i][0]], group);

    for (let j = 1; j < rows[i].length; j++) {
      if (j - 1 < rows[i - 1].length) {
        builder.add([-lits[i], -rows[i - 1][j - 1], rows[i][j]], group);
      }
      if (j < rows[i - 1].length) {
        builder.add([-rows[i - 1][j], rows[i][j]], group);
      }
    }

    if (bound - 1 < rows[i - 1].length) {
      builder.add([-lits[i], -rows[i - 1][bound - 1]], group);
    }
  }
}

function addTotalizer(builder: CnfBuilder, lits: number[], bound: number, group: string, prefix: string): void {
  const limit = bound + 1;
  let serial = 0;
  let nodes: number[][] = lits.map((lit) => [lit]);

  while (nodes.length > 1) {
    const next: number[][] = [];
    for (let i = 0; i < nodes.length; i += 2) {
      if (i + 1 === nodes.length) {
        next.push(nodes[i]);
        continue;
      }
      serial += 1;
      next.push(mergeUnary(builder, nodes[i], nodes[i + 1], limit, group, prefix, serial));
    }
    nodes = next;
  }

  const root = nodes[0];
  if (root.length > bound) builder.add([-root[bound]], group);
}

function mergeUnary(
  builder: CnfBuilder,
  left: number[],
  right: number[],
  limit: number,
  group: string,
  prefix: string,
  serial: number,
): number[] {
  const size = Math.min(left.length + right.length, limit);
  const out = new Array<number>(size);
  for (let i = 0; i < size; i++) {
    out[i] = builder.var(`t${prefix}:${serial},${i + 1}`, "aux", `t^{${texPrefix(prefix)}}_{${serial},${i + 1}}`);
  }

  for (let i = 0; i < left.length; i++) builder.add([-left[i], out[i]], group);
  for (let j = 0; j < right.length; j++) builder.add([-right[j], out[j]], group);
  for (let i = 0; i < left.length; i++) {
    for (let j = 0; j < right.length; j++) {
      if (i + j + 2 <= size) builder.add([-left[i], -right[j], out[i + j + 1]], group);
    }
  }
  return out;
}

function addBdd(builder: CnfBuilder, lits: number[], bound: number, group: string, prefix: string): void {
  const nodes: number[][] = [];
  for (let i = 0; i <= lits.length; i++) {
    const row = new Array<number>(Math.min(i, bound) + 1);
    for (let c = 0; c < row.length; c++) {
      row[c] = builder.var(`b${prefix}:${i},${c}`, "aux", `b^{${texPrefix(prefix)}}_{${i},${c}}`);
    }
    nodes.push(row);
  }

  builder.add([nodes[0][0]], group);
  for (let i = 0; i < lits.length; i++) {
    for (let c = 0; c < nodes[i].length; c++) {
      const current = nodes[i][c];
      builder.add([-current, lits[i], nodes[i + 1][c]], group);
      if (c < bound) builder.add([-current, -lits[i], nodes[i + 1][c + 1]], group);
      else builder.add([-current, -lits[i]], group);
    }
  }
}

function combinations<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  const buffer: T[] = [];
  const visit = (start: number): void => {
    if (buffer.length === size) {
      out.push(buffer.slice());
      return;
    }
    for (let i = start; i < items.length; i++) {
      buffer.push(items[i]);
      visit(i + 1);
      buffer.pop();
    }
  };
  visit(0);
  return out;
}

export function buildCardinality(input: CardinalityInput): CardinalityBuilt {
  const normalized = normalizeInput(input);
  const { n, kind, k, encoding } = normalized;
  const limits = constraintsForKind(kind, k, n);
  const builder = new CnfBuilder();

  const usesAlo = kind === "at-least-1" || kind === "exactly-1";
  const usesAtMost = limits.atMost !== null;
  const usesAtLeast = limits.atLeast !== null && kind !== "at-least-1" && kind !== "exactly-1";

  builder.group("input", "Входные переменные", "x_i = 1 означает, что элемент i выбран");
  if (usesAlo) builder.group("alo", "Хотя бы один", "хотя бы один входной литерал истинен");
  if (usesAtMost) {
    builder.group(
      "atMost",
      "Ограничение сверху",
      `не больше ${limits.atMost} истинных переменных; ${encodingLabel(encoding)}`,
    );
  }
  if (usesAtLeast) {
    builder.group(
      "atLeast",
      "Ограничение снизу",
      `не меньше ${limits.atLeast} истинных переменных; двойственная ${encodingLabel(encoding)} на отрицаниях`,
    );
  }
  builder.group("aux", "Вспомогательные переменные", "счётчики, узлы BDD или суммы");

  const inputs = new Array<number>(n);
  const inputNames = new Array<string>(n);
  for (let i = 0; i < n; i++) {
    inputNames[i] = `x${i + 1}`;
    inputs[i] = builder.var(inputNames[i], "input", `x_{${i + 1}}`);
  }

  if (usesAlo) {
    builder.add(inputs, "alo");
  }
  if (usesAtMost) {
    addAtMost(builder, inputs, limits.atMost ?? 0, encoding, "atMost", "≤");
  }
  if (usesAtLeast) {
    addAtMost(
      builder,
      inputs.map((id) => -id),
      n - (limits.atLeast ?? 0),
      encoding,
      "atLeast",
      "≥",
    );
  }

  const formula = builder.finish();
  const built: CardinalityBuilt = {
    formula,
    inputs,
    inputNames,
    kind,
    k,
    encoding,
    atMostBound: limits.atMost,
    atLeastBound: limits.atLeast,
    auxCount: formula.vars.length - n,
    decode(model) {
      const bits = inputs.map((id) => model[id] === 1);
      return { bits, count: bits.filter(Boolean).length, satisfied: isSatisfied(kind, k, bits) };
    },
    isSatisfied(bits) {
      return isSatisfied(kind, k, bits);
    },
  };
  return built;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
