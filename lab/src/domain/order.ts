/* Linear extensions of a finite partial order. */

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

/** True when `sequence` is a permutation that respects every strict pair. */
export function isLinearExtension(matrix: Matrix, sequence: number[]): boolean {
  const n = matrix.length;
  if (sequence.length !== n) return false;
  const position = new Map<number, number>();
  for (let index = 0; index < sequence.length; index++) position.set(sequence[index], index);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j || !matrix[i][j]) continue;
      const before = position.get(i + 1);
      const after = position.get(j + 1);
      if (before === undefined || after === undefined || before >= after) return false;
    }
  }
  return true;
}

/** Number of linear extensions, by dynamic programming over subsets. */
export function countExtensions(matrix: Matrix): number {
  const n = matrix.length;
  const full = (1 << n) - 1;
  const memo = new Map<number, number>();
  const ways = (mask: number): number => {
    if (mask === full) return 1;
    const cached = memo.get(mask);
    if (cached !== undefined) return cached;
    let total = 0;
    for (let x = 0; x < n; x++) {
      if (mask & (1 << x)) continue;
      let blocked = false;
      for (let y = 0; y < n; y++) {
        if (y !== x && !(mask & (1 << y)) && matrix[y][x]) {
          blocked = true;
          break;
        }
      }
      if (!blocked) total += ways(mask | (1 << x));
    }
    memo.set(mask, total);
    return total;
  };
  return ways(0);
}
