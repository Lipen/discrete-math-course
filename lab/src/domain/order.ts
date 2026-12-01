/* Height and width of a finite partial order: Mirsky levels and Dilworth chains. */

import type { Matrix } from "./sets";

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

/** A largest antichain, by enumerating subsets. */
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

/** A chain partition of minimum size (Dilworth), by enumerating set partitions. */
export function minChainPartition(matrix: Matrix): number[][] {
  const total = matrix.length;
  const blocks: number[][] = [];
  let best: number[][] | null = null;
  const walk = (value: number): void => {
    if (value > total) {
      if (!blocks.every((block) => isChain(matrix, block))) return;
      if (best === null || blocks.length < best.length) {
        best = blocks.map((block) => block.slice());
      }
      return;
    }
    for (let index = 0; index < blocks.length; index++) {
      blocks[index].push(value);
      walk(value + 1);
      blocks[index].pop();
    }
    blocks.push([value]);
    walk(value + 1);
    blocks.pop();
  };
  walk(1);
  if (best === null) return [];
  const chains = (best as number[][]).map((block) =>
    block.slice().sort((a, b) => (matrix[a - 1][b - 1] ? -1 : matrix[b - 1][a - 1] ? 1 : a - b)),
  );
  chains.sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));
  return chains;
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
}

/** Both optimal decompositions, their dimensions and their witnesses. */
export function decompose(matrix: Matrix): Decomposition {
  const levels = mirskyLevels(matrix);
  const chains = minChainPartition(matrix);
  const antichain = widestAntichain(matrix);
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
  };
}
