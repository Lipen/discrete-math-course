/* Exact clause and auxiliary-variable cost models for cardinality encodings. */

import { type CardinalityEncoding, type CardinalityInput, constraintsForKind, normalizeInput } from "./cardinality";

export interface CostEstimate {
  clauses: number;
  aux: number;
  clauseExpr: string;
  auxExpr: string;
  clauseFormula: string;
  auxFormula: string;
}

interface AtMostDetail {
  clauses: number;
  aux: number;
  clauseExpr: string;
  auxExpr: string;
}

function binomial(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  const k = Math.min(r, n - r);
  let value = 1;
  for (let i = 1; i <= k; i++) value = (value * (n - k + i)) / i;
  return Math.round(value);
}

interface TotalizerShape {
  clauses: number;
  aux: number;
  clauseExpr: string;
  auxExpr: string;
}

function mergeCost(left: number, right: number, limit: number): { out: number; clauses: number } {
  const out = Math.min(left + right, limit);
  let pairs = 0;
  for (let i = 0; i < left; i++) {
    for (let j = 0; j < right; j++) {
      if (i + j + 2 <= out) pairs++;
    }
  }
  return { out, clauses: left + right + pairs };
}

function mergeWord(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 14) return "слияний";
  if (mod10 === 1) return "слияние";
  if (mod10 >= 2 && mod10 <= 4) return "слияния";
  return "слияний";
}

function totalizerShape(n: number, bound: number): TotalizerShape {
  const limit = bound + 1;
  let nodes: number[] = new Array<number>(n).fill(1);
  let aux = 0;
  let clauses = 0;
  let merges = 0;
  const clauseTerms: number[] = [];
  const auxTerms: number[] = [];

  while (nodes.length > 1) {
    const next: number[] = [];
    for (let i = 0; i < nodes.length; i += 2) {
      if (i + 1 === nodes.length) {
        next.push(nodes[i]);
        continue;
      }
      const merge = mergeCost(nodes[i], nodes[i + 1], limit);
      next.push(merge.out);
      clauses += merge.clauses;
      aux += merge.out;
      merges += 1;
      clauseTerms.push(merge.clauses);
      auxTerms.push(merge.out);
    }
    nodes = next;
  }

  let root = false;
  if (nodes[0] > bound) {
    clauses += 1;
    clauseTerms.push(1);
    root = true;
  }

  return {
    clauses,
    aux,
    clauseExpr: `${merges} ${mergeWord(merges)}${root ? " + корень" : ""}: ${clauseTerms.join("+")}`,
    auxExpr: `${merges} ${mergeWord(merges)}: ${auxTerms.join("+")}`,
  };
}

function atMostDetail(n: number, bound: number, encoding: CardinalityEncoding): AtMostDetail {
  if (bound < 0) return { clauses: 1, aux: 0, clauseExpr: "1", auxExpr: "0" };
  if (bound >= n) return { clauses: 0, aux: 0, clauseExpr: "0", auxExpr: "0" };
  if (bound === 0) return { clauses: n, aux: 0, clauseExpr: String(n), auxExpr: "0" };

  if (encoding === "pairwise") {
    return {
      clauses: binomial(n, bound + 1),
      aux: 0,
      clauseExpr: `C(${n}, ${bound + 1})`,
      auxExpr: "0",
    };
  }

  if (encoding === "sequential") {
    const aux = bound * n - (bound * (bound - 1)) / 2;
    const clauses = bound * bound + (n - bound) * (2 * bound + 1);
    return {
      clauses,
      aux,
      clauseExpr: `k² + (n−k)(2k+1) = ${bound}² + ${n - bound}·${2 * bound + 1}`,
      auxExpr: `kn − k(k−1)/2 = ${bound}·${n} − ${(bound * (bound - 1)) / 2}`,
    };
  }

  if (encoding === "bdd") {
    const aux = (bound * (bound + 1)) / 2 + (n - bound + 1) * (bound + 1);
    const clauses = 2 * aux - 2 * bound - 1;
    return {
      clauses,
      aux,
      clauseExpr: `2·вспом. − 2k − 1 = 2·${aux} − ${2 * bound} − 1`,
      auxExpr: `k(k+1)/2 + (n−k+1)(k+1) = ${(bound * (bound + 1)) / 2} + ${n - bound + 1}·${bound + 1}`,
    };
  }

  const shape = totalizerShape(n, bound);
  return {
    clauses: shape.clauses,
    aux: shape.aux,
    clauseExpr: shape.clauseExpr,
    auxExpr: shape.auxExpr,
  };
}

export function atMostCost(n: number, bound: number, encoding: CardinalityEncoding): CostEstimate {
  const detail = atMostDetail(n, bound, encoding);
  return {
    clauses: detail.clauses,
    aux: detail.aux,
    clauseExpr: detail.clauseExpr,
    auxExpr: detail.auxExpr,
    clauseFormula: `${detail.clauseExpr} = ${detail.clauses}`,
    auxFormula: `${detail.auxExpr} = ${detail.aux}`,
  };
}

export function cardinalityCost(input: CardinalityInput): CostEstimate {
  const { n, kind, k, encoding } = normalizeInput(input);
  const limits = constraintsForKind(kind, k, n);
  const usesAlo = kind === "at-least-1" || kind === "exactly-1";
  const usesAtMost = limits.atMost !== null;
  const usesAtLeast = limits.atLeast !== null && kind !== "at-least-1" && kind !== "exactly-1";

  const clauseParts: string[] = [];
  const auxParts: string[] = [];
  let clauses = 0;
  let aux = 0;

  if (usesAlo) {
    clauses += 1;
    clauseParts.push("1 ALO");
  }
  if (usesAtMost) {
    const upperBound = limits.atMost ?? 0;
    const detail = atMostDetail(n, upperBound, encoding);
    clauses += detail.clauses;
    aux += detail.aux;
    clauseParts.push(`(не больше ${upperBound}: ${detail.clauseExpr})`);
    auxParts.push(`(не больше ${upperBound}: ${detail.auxExpr})`);
  }
  if (usesAtLeast) {
    const lowerBound = limits.atLeast ?? 0;
    const effective = n - lowerBound;
    const detail = atMostDetail(n, effective, encoding);
    clauses += detail.clauses;
    aux += detail.aux;
    clauseParts.push(`(не меньше ${lowerBound} через ¬x, не больше ${effective}: ${detail.clauseExpr})`);
    auxParts.push(`(не меньше ${lowerBound} через ¬x, не больше ${effective}: ${detail.auxExpr})`);
  }

  const clauseExpr = clauseParts.length ? clauseParts.join(" + ") : "0";
  const auxExpr = auxParts.length ? auxParts.join(" + ") : "0";
  return {
    clauses,
    aux,
    clauseExpr,
    auxExpr,
    clauseFormula: `${clauseExpr} = ${clauses}`,
    auxFormula: `${auxExpr} = ${aux}`,
  };
}

function combine(clauses: number, aux: number, clauseExpr: string, auxExpr: string): CostEstimate {
  return {
    clauses,
    aux,
    clauseExpr,
    auxExpr,
    clauseFormula: `${clauseExpr} = ${clauses}`,
    auxFormula: `${auxExpr} = ${aux}`,
  };
}

export function pigeonholeCost(pigeons: number, holes: number, encoding: CardinalityEncoding): CostEstimate {
  const amo = atMostCost(pigeons, 1, encoding);
  const clauses = pigeons + holes * amo.clauses;
  const aux = holes * amo.aux;
  return combine(
    clauses,
    aux,
    `${pigeons} ALO + ${holes}·AMO(${pigeons},≤1)[${amo.clauseExpr}]`,
    `${holes}·AMO_aux(${pigeons},1)[${amo.auxExpr}]`,
  );
}

export function coloringCost(
  n: number,
  colors: number,
  edges: Array<[number, number]>,
  encoding: CardinalityEncoding,
): CostEstimate {
  const amo = atMostCost(colors, 1, encoding);
  const clauses = n + n * amo.clauses + edges.length * colors;
  const aux = n * amo.aux;
  return combine(
    clauses,
    aux,
    `${n} ALO + ${n}·AMO(${colors},≤1)[${amo.clauseExpr}] + ${edges.length}·${colors} рёбер`,
    `${n}·AMO_aux(${colors},1)[${amo.auxExpr}]`,
  );
}

export function queensCost(n: number, encoding: CardinalityEncoding): CostEstimate {
  const rowAmo = atMostCost(n, 1, encoding);
  let diagonals = 0;
  let diagClauses = 0;
  let diagAux = 0;

  for (const primary of [true, false]) {
    const length = 2 * (n - 1) + 1;
    for (let d = 0; d < length; d++) {
      let count = 0;
      for (let r = 0; r < n; r++) {
        const c = primary ? d - r : r - (d - (n - 1));
        if (c >= 0 && c < n) count++;
      }
      if (count > 1) {
        const cost = atMostCost(count, 1, encoding);
        diagonals += 1;
        diagClauses += cost.clauses;
        diagAux += cost.aux;
      }
    }
  }

  const clauses = 2 * n + 2 * n * rowAmo.clauses + diagClauses;
  const aux = 2 * n * rowAmo.aux + diagAux;
  return combine(
    clauses,
    aux,
    `${2 * n} ALO + ${2 * n}·AMO(${n},≤1)[${rowAmo.clauseExpr}] + ${diagonals} диаг.[${diagClauses}]`,
    `${2 * n}·AMO_aux(${n},1)[${rowAmo.auxExpr}] + ${diagonals} диаг.[${diagAux}]`,
  );
}

export function random3SatCost(m: number): CostEstimate {
  return combine(m, 0, `${m} случайных 3-дизъюнктов`, "0");
}
