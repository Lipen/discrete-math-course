/* Height and width of a finite partial order: Mirsky levels, Dilworth chains, extrema and lattices. */

import { isPartialOrder, type Matrix } from "./sets";

/** Elements that must precede `x` and have not been placed yet. */
export function blockers(matrix: Matrix, taken: number[], x: number): number[] {
  const placed = new Set(taken);
  const out: number[] = [];
  for (let y = 1; y <= matrix.length; y++) {
    if (y === x || placed.has(y)) continue;
    if (matrix[y - 1][x - 1]) out.push(y);
  }
  return out;
}

/** Elements that can be appended next without breaking the order. */
export function minimalRemaining(matrix: Matrix, taken: number[]): number[] {
  const placed = new Set(taken);
  const out: number[] = [];
  for (let x = 1; x <= matrix.length; x++) {
    if (placed.has(x)) continue;
    if (blockers(matrix, taken, x).length === 0) out.push(x);
  }
  return out;
}

/** Mirsky levels: repeatedly take the minimal elements of what remains. */
export function mirskyLevels(matrix: Matrix): number[][] {
  const total = matrix.length;
  const taken: number[] = [];
  const levels: number[][] = [];
  while (taken.length < total) {
    const level = minimalRemaining(matrix, taken);
    if (!level.length) break;
    levels.push(level);
    taken.push(...level);
  }
  return levels;
}

/** True when every two elements of `subset` are comparable. */
export function isChain(matrix: Matrix, subset: number[]): boolean {
  for (let a = 0; a < subset.length; a++) {
    for (let b = a + 1; b < subset.length; b++) {
      const x = subset[a] - 1;
      const y = subset[b] - 1;
      if (!matrix[x][y] && !matrix[y][x]) return false;
    }
  }
  return true;
}

/** True when no two distinct elements of `subset` are comparable. */
export function isAntichain(matrix: Matrix, subset: number[]): boolean {
  for (let a = 0; a < subset.length; a++) {
    for (let b = a + 1; b < subset.length; b++) {
      const x = subset[a] - 1;
      const y = subset[b] - 1;
      if (matrix[x][y] || matrix[y][x]) return false;
    }
  }
  return true;
}

/** A longest chain, by dynamic programming over the strict relation. */
export function longestChain(matrix: Matrix): number[] {
  const total = matrix.length;
  const memo = new Map<number, number[]>();
  const visiting = new Set<number>();
  const from = (index: number): number[] => {
    const cached = memo.get(index);
    if (cached) return cached;
    if (visiting.has(index)) return [index + 1];
    visiting.add(index);
    let best = [index + 1];
    for (let next = 0; next < total; next++) {
      if (next === index || !matrix[index][next]) continue;
      const candidate = [index + 1, ...from(next)];
      if (candidate.length > best.length) best = candidate;
    }
    visiting.delete(index);
    memo.set(index, best);
    return best;
  };
  let best: number[] = [];
  for (let index = 0; index < total; index++) {
    const candidate = from(index);
    if (candidate.length > best.length) best = candidate;
  }
  return best;
}

/** A largest antichain, by enumerating subsets (sizes in this lab are small). */
export function widestAntichain(matrix: Matrix): number[] {
  const total = matrix.length;
  let best: number[] = [];
  for (let mask = 1; mask < 1 << total; mask++) {
    const subset: number[] = [];
    for (let index = 0; index < total; index++) {
      if (mask & (1 << index)) subset.push(index + 1);
    }
    if (subset.length <= best.length) continue;
    if (isAntichain(matrix, subset)) best = subset;
  }
  return best;
}

/**
 * Maximum matching in the bipartite comparability graph:
 * left copy i_L is adjacent to right copy j_R when i < j.
 *
 * Kuhn's augmenting-path algorithm is exact for unweighted bipartite graphs.
 * In a poset a matching of size m links n - m chains in the transitive DAG.
 */
export function maximumMatching(matrix: Matrix): Array<[number, number]> {
  const total = matrix.length;
  const adjacency: number[][] = Array.from({ length: total }, (_, from) => {
    const next: number[] = [];
    for (let to = 0; to < total; to++) {
      if (from !== to && matrix[from][to]) next.push(to);
    }
    return next;
  });
  const matchRight = new Array<number>(total).fill(-1);
  const matchLeft = new Array<number>(total).fill(-1);
  const seen = new Array<number>(total).fill(0);
  let stamp = 0;

  const augment = (from: number): boolean => {
    for (const to of adjacency[from]) {
      if (seen[to] === stamp) continue;
      seen[to] = stamp;
      const other = matchRight[to];
      if (other === -1 || augment(other)) {
        matchRight[to] = from;
        matchLeft[from] = to;
        return true;
      }
    }
    return false;
  };

  for (let from = 0; from < total; from++) {
    stamp++;
    augment(from);
  }

  const matching: Array<[number, number]> = [];
  for (let from = 0; from < total; from++) {
    if (matchLeft[from] !== -1) matching.push([from + 1, matchLeft[from] + 1]);
  }
  return matching;
}

/** Chain cover induced by a matching: follow matched arcs i_L -> j_R. */
function chainsFromMatching(total: number, matching: Array<[number, number]>): number[][] {
  const next = new Array<number>(total).fill(-1);
  const previous = new Array<number>(total).fill(-1);
  for (const [from, to] of matching) {
    next[from - 1] = to - 1;
    previous[to - 1] = from - 1;
  }
  const chains: number[][] = [];
  const visited = new Set<number>();
  for (let start = 0; start < total; start++) {
    if (previous[start] !== -1) continue;
    const chain: number[] = [];
    let current = start;
    while (current !== -1 && !visited.has(current)) {
      visited.add(current);
      chain.push(current + 1);
      current = next[current];
    }
    if (chain.length) chains.push(chain);
  }
  // A valid poset has no cycles, but keep any unmatched remnant covered.
  for (let index = 0; index < total; index++) {
    if (!visited.has(index)) chains.push([index + 1]);
  }
  chains.sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));
  return chains;
}

/** A chain partition of minimum size (Dilworth), from a maximum matching. */
export function minChainPartition(matrix: Matrix): number[][] {
  return chainsFromMatching(matrix.length, maximumMatching(matrix));
}

export interface DilworthChecks {
  /** Matching pairs are strict comparable pairs with distinct endpoints. */
  matching: boolean;
  /** Chains partition all elements, are ordered, and number n - |M|. */
  chainCover: boolean;
  /** The antichain witness is valid. */
  antichain: boolean;
  /** Every chain meets the antichain in exactly one element. */
  hits: boolean;
  /** Chain cover size equals antichain size. */
  sizes: boolean;
}

export interface DilworthCertificate {
  matching: Array<[number, number]>;
  chains: number[][];
  antichain: number[];
  /** For each chain, the elements of `antichain` that it contains. */
  chainHits: number[][];
  checks: DilworthChecks;
  optimal: boolean;
}

function buildCertificate(
  matrix: Matrix,
  matching: Array<[number, number]>,
  chains: number[][],
  antichain: number[],
): DilworthCertificate {
  const total = matrix.length;

  const leftUsed = new Set<number>();
  const rightUsed = new Set<number>();
  let matchingValid = true;
  for (const [from, to] of matching) {
    const inRange =
      Number.isInteger(from) && Number.isInteger(to) && from >= 1 && from <= total && to >= 1 && to <= total;
    if (!inRange || from === to || leftUsed.has(from) || rightUsed.has(to) || !matrix[from - 1][to - 1]) {
      matchingValid = false;
    }
    leftUsed.add(from);
    rightUsed.add(to);
  }

  const covered = new Set<number>();
  let chainsOrdered = true;
  let chainsComparable = true;
  for (const chain of chains) {
    if (!chain.length || !isChain(matrix, chain)) chainsComparable = false;
    for (let index = 0; index < chain.length; index++) {
      const value = chain[index];
      if (!Number.isInteger(value) || value < 1 || value > total || covered.has(value)) {
        chainsOrdered = false;
      } else {
        covered.add(value);
      }
      if (index > 0) {
        const previous = chain[index - 1];
        if (
          previous === value ||
          previous < 1 ||
          previous > total ||
          value < 1 ||
          value > total ||
          !matrix[previous - 1][value - 1]
        ) {
          chainsOrdered = false;
        }
      }
    }
  }
  const chainCover =
    chainsComparable && chainsOrdered && covered.size === total && chains.length === total - matching.length;

  const antiSet = new Set(antichain);
  const antichainInRange = antichain.every((value) => Number.isInteger(value) && value >= 1 && value <= total);
  const antichainValid = antichainInRange && antiSet.size === antichain.length && isAntichain(matrix, antichain);

  const chainHits = chains.map((chain) => chain.filter((value) => antiSet.has(value)));
  const hits = chainHits.every((hit) => hit.length === 1);
  const sizes = chains.length === antichain.length;

  const checks: DilworthChecks = {
    matching: matchingValid,
    chainCover,
    antichain: antichainValid,
    hits,
    sizes,
  };
  return {
    matching,
    chains,
    antichain,
    chainHits,
    checks,
    optimal: matchingValid && chainCover && antichainValid && hits && sizes,
  };
}

/** Build the full Dilworth certificate for a finite partial order. */
export function dilworthCertificate(matrix: Matrix): DilworthCertificate {
  const matching = maximumMatching(matrix);
  const chains = chainsFromMatching(matrix.length, matching);
  const antichain = widestAntichain(matrix);
  return buildCertificate(matrix, matching, chains, antichain);
}

export interface Decomposition {
  levels: number[][];
  chains: number[][];
  levelOf: number[];
  chainOf: number[];
  height: number;
  width: number;
  longestChain: number[];
  widestAntichain: number[];
  certificate: DilworthCertificate;
}

/** Both optimal decompositions, their dimensions and their witnesses. */
export function decompose(matrix: Matrix): Decomposition {
  const levels = mirskyLevels(matrix);
  const matching = maximumMatching(matrix);
  const chains = chainsFromMatching(matrix.length, matching);
  const antichain = widestAntichain(matrix);
  const certificate = buildCertificate(matrix, matching, chains, antichain);
  const total = matrix.length;
  const levelOf = new Array<number>(total).fill(0);
  const chainOf = new Array<number>(total).fill(0);
  levels.forEach((level, index) => {
    for (const value of level) levelOf[value - 1] = index;
  });
  chains.forEach((chain, index) => {
    for (const value of chain) chainOf[value - 1] = index;
  });
  return {
    levels,
    chains,
    levelOf,
    chainOf,
    height: levels.length,
    width: antichain.length,
    longestChain: longestChain(matrix),
    widestAntichain: antichain,
    certificate,
  };
}

/* ---------- Strict derivative, linearity and extremals ---------- */

/** Strict derivative R_< = R \ id: the same relation with the diagonal removed. */
export function strictDerivative(matrix: Matrix): Matrix {
  return matrix.map((row, i) => row.map((value, j) => i !== j && value));
}

/** Strict pairs (a, b) in row-major order with a R b and a != b. */
export function strictPairs(matrix: Matrix): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < matrix.length; i++) {
    for (let j = 0; j < matrix.length; j++) {
      if (i !== j && matrix[i][j]) out.push([i + 1, j + 1]);
    }
  }
  return out;
}

/** True when every two elements are comparable (a linear/total order). */
export function isLinearOrder(matrix: Matrix): boolean {
  const n = matrix.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!matrix[i][j] && !matrix[j][i]) return false;
    }
  }
  return true;
}

export type OrderKind = "not-order" | "partial" | "linear";

export interface ExtremalRow {
  role: "minimal" | "maximal" | "least" | "greatest";
  elements: number[];
  exists: boolean;
  unique: boolean;
}

export interface ExtremalDiagnostics {
  minimal: number[];
  maximal: number[];
  least: number[];
  greatest: number[];
  rows: ExtremalRow[];
}

/** Four-way extremals: local minimal/maximal and global least/greatest. */
export function extremals(matrix: Matrix): ExtremalDiagnostics {
  const n = matrix.length;
  const elements = Array.from({ length: n }, (_, i) => i + 1);
  const minimal: number[] = [];
  const maximal: number[] = [];
  const least: number[] = [];
  const greatest: number[] = [];
  for (const x of elements) {
    const row = x - 1;
    if (!elements.some((y) => y !== x && matrix[y - 1][row])) minimal.push(x);
    if (!elements.some((y) => y !== x && matrix[row][y - 1])) maximal.push(x);
    if (elements.every((y) => matrix[row][y - 1])) least.push(x);
    if (elements.every((y) => matrix[y - 1][row])) greatest.push(x);
  }
  const rowFor = (role: ExtremalRow["role"], list: number[]): ExtremalRow => ({
    role,
    elements: list,
    exists: list.length > 0,
    unique: list.length === 1,
  });
  return {
    minimal,
    maximal,
    least,
    greatest,
    rows: [
      rowFor("minimal", minimal),
      rowFor("maximal", maximal),
      rowFor("least", least),
      rowFor("greatest", greatest),
    ],
  };
}

export interface OrderDiagnostics {
  kind: OrderKind;
  linear: boolean;
  strict: Matrix;
  strictPairs: Array<[number, number]>;
  extremals: ExtremalDiagnostics;
}

/** Kind of relation, strict derivative and four-way extremals in one bundle. */
export function orderDiagnostics(matrix: Matrix): OrderDiagnostics {
  const isOrder = isPartialOrder(matrix);
  const linear = isOrder && isLinearOrder(matrix);
  const kind: OrderKind = !isOrder ? "not-order" : linear ? "linear" : "partial";
  return {
    kind,
    linear,
    strict: strictDerivative(matrix),
    strictPairs: strictPairs(matrix),
    extremals: extremals(matrix),
  };
}

/* ---------- Lattice inspector ---------- */

export interface PairBounds {
  a: number;
  b: number;
  lower: number[];
  upper: number[];
  meet: number | null;
  join: number | null;
}

/** Lower/upper bounds and meet/join of pair {a, b}. */
export function pairBounds(matrix: Matrix, a: number, b: number): PairBounds {
  const n = matrix.length;
  const lower: number[] = [];
  const upper: number[] = [];
  for (let x = 1; x <= n; x++) {
    const row = x - 1;
    if (matrix[row][a - 1] && matrix[row][b - 1]) lower.push(x);
    if (matrix[a - 1][row] && matrix[b - 1][row]) upper.push(x);
  }
  let meet: number | null = null;
  for (const candidate of lower) {
    if (lower.every((y) => matrix[y - 1][candidate - 1])) {
      meet = candidate;
      break;
    }
  }
  let join: number | null = null;
  for (const candidate of upper) {
    if (upper.every((y) => matrix[candidate - 1][y - 1])) {
      join = candidate;
      break;
    }
  }
  return { a, b, lower, upper, meet, join };
}

export interface SubsetBounds {
  lower: number[];
  upper: number[];
  glb: number | null;
  lub: number | null;
}

/** Lower/upper bounds and GLB/LUB of a subset (1-based elements). */
export function subsetBounds(matrix: Matrix, subset: number[]): SubsetBounds {
  const n = matrix.length;
  const lower: number[] = [];
  const upper: number[] = [];
  for (let x = 1; x <= n; x++) {
    const row = x - 1;
    if (subset.every((s) => matrix[row][s - 1])) lower.push(x);
    if (subset.every((s) => matrix[s - 1][row])) upper.push(x);
  }
  const glb = lower.find((candidate) => lower.every((y) => matrix[y - 1][candidate - 1])) ?? null;
  const lub = upper.find((candidate) => upper.every((y) => matrix[candidate - 1][y - 1])) ?? null;
  return { lower, upper, glb, lub };
}

/** Bounds and meet/join for every unordered pair 1 <= a <= b <= n. */
export function allPairBounds(matrix: Matrix): PairBounds[] {
  const out: PairBounds[] = [];
  const n = matrix.length;
  for (let a = 1; a <= n; a++) {
    for (let b = a; b <= n; b++) out.push(pairBounds(matrix, a, b));
  }
  return out;
}

/** True when every pair has both a meet and a join. */
export function isLattice(matrix: Matrix): boolean {
  return allPairBounds(matrix).every((pair) => pair.meet !== null && pair.join !== null);
}

export type LatticeClassification = "not-lattice" | "non-modular" | "modular-not-distributive" | "distributive";

export interface DistributivityWitness {
  a: number;
  b: number;
  c: number;
  form: "meet-over-join" | "join-over-meet";
  lhs: number;
  rhs: number;
}

export interface ModularityWitness {
  a: number;
  b: number;
  c: number;
  lhs: number;
  rhs: number;
}

export interface LatticeReport {
  pairs: PairBounds[];
  missing: PairBounds[];
  isLattice: boolean;
  classification: LatticeClassification;
  distributive: boolean;
  modular: boolean;
  distributiveWitness: DistributivityWitness | null;
  modularWitness: ModularityWitness | null;
}

function findDistributivityWitness(
  n: number,
  meet: (a: number, b: number) => number,
  join: (a: number, b: number) => number,
): DistributivityWitness | null {
  for (let a = 1; a <= n; a++) {
    for (let b = 1; b <= n; b++) {
      for (let c = 1; c <= n; c++) {
        const meetOverJoinLhs = meet(a, join(b, c));
        const meetOverJoinRhs = join(meet(a, b), meet(a, c));
        if (meetOverJoinLhs !== meetOverJoinRhs) {
          return { a, b, c, form: "meet-over-join", lhs: meetOverJoinLhs, rhs: meetOverJoinRhs };
        }
        const joinOverMeetLhs = join(a, meet(b, c));
        const joinOverMeetRhs = meet(join(a, b), join(a, c));
        if (joinOverMeetLhs !== joinOverMeetRhs) {
          return { a, b, c, form: "join-over-meet", lhs: joinOverMeetLhs, rhs: joinOverMeetRhs };
        }
      }
    }
  }
  return null;
}

function findModularityWitness(
  matrix: Matrix,
  n: number,
  meet: (a: number, b: number) => number,
  join: (a: number, b: number) => number,
): ModularityWitness | null {
  for (let a = 1; a <= n; a++) {
    for (let b = 1; b <= n; b++) {
      for (let c = 1; c <= n; c++) {
        if (!matrix[a - 1][c - 1]) continue;
        const lhs = join(a, meet(b, c));
        const rhs = meet(join(a, b), c);
        if (lhs !== rhs) return { a, b, c, lhs, rhs };
      }
    }
  }
  return null;
}

/** Inspect all pairs, classify the order, and test distributivity and modularity. */
export function inspectLattice(matrix: Matrix): LatticeReport {
  const pairs = allPairBounds(matrix);
  const missing = pairs.filter((pair) => pair.meet === null || pair.join === null);
  if (missing.length) {
    return {
      pairs,
      missing,
      isLattice: false,
      classification: "not-lattice",
      distributive: false,
      modular: false,
      distributiveWitness: null,
      modularWitness: null,
    };
  }
  const n = matrix.length;
  const meetTable = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const joinTable = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (const pair of pairs) {
    if (pair.meet === null || pair.join === null) continue;
    meetTable[pair.a - 1][pair.b - 1] = pair.meet;
    meetTable[pair.b - 1][pair.a - 1] = pair.meet;
    joinTable[pair.a - 1][pair.b - 1] = pair.join;
    joinTable[pair.b - 1][pair.a - 1] = pair.join;
  }
  const meet = (a: number, b: number): number => meetTable[a - 1][b - 1];
  const join = (a: number, b: number): number => joinTable[a - 1][b - 1];
  const distributiveWitness = findDistributivityWitness(n, meet, join);
  const modularWitness = findModularityWitness(matrix, n, meet, join);
  const distributive = distributiveWitness === null;
  const modular = modularWitness === null;
  let classification: LatticeClassification;
  if (distributive) classification = "distributive";
  else if (modular) classification = "modular-not-distributive";
  else classification = "non-modular";
  return {
    pairs,
    missing,
    isLattice: true,
    classification,
    distributive,
    modular,
    distributiveWitness,
    modularWitness,
  };
}

/**
 * M3 (diamond): 1 is bottom, 5 is top, and 2, 3, 4 are pairwise incomparable.
 * It is modular but not distributive.
 */
export function presetM3(): Matrix {
  const matrix = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => i === j));
  const pairs: Array<[number, number]> = [
    [1, 2],
    [1, 3],
    [1, 4],
    [1, 5],
    [2, 5],
    [3, 5],
    [4, 5],
  ];
  for (const [a, b] of pairs) matrix[a - 1][b - 1] = true;
  return matrix;
}

/**
 * N5 (pentagon): 1 < 2 < 3 < 5, 1 < 4 < 5, and 4 is incomparable with 2 and 3.
 * It is a lattice but the modular law fails.
 */
export function presetN5(): Matrix {
  const matrix = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => i === j));
  const pairs: Array<[number, number]> = [
    [1, 2],
    [1, 3],
    [1, 4],
    [1, 5],
    [2, 3],
    [2, 5],
    [3, 5],
    [4, 5],
  ];
  for (const [a, b] of pairs) matrix[a - 1][b - 1] = true;
  return matrix;
}
