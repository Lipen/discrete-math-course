/* Linear extensions: blockers, minimal choices and exact counts. */

import { describe, expect, test } from "bun:test";
import { blockers, countExtensions, isLinearExtension, minimalRemaining } from "../src/domain/order";
import type { Matrix } from "../src/domain/sets";

function divisibility(n: number): Matrix {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (j + 1) % (i + 1) === 0));
}

function poset(n: number, pairs: Array<[number, number]>): Matrix {
  const matrix = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j));
  for (const [a, b] of pairs) matrix[a - 1][b - 1] = true;
  return matrix;
}

function antichain(n: number): Matrix {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j));
}

function chain(n: number): Matrix {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i <= j));
}

function brute(matrix: Matrix): number {
  const n = matrix.length;
  const used = new Array<boolean>(n).fill(false);
  let total = 0;
  const walk = (sequence: number[]): void => {
    if (sequence.length === n) {
      if (isLinearExtension(matrix, sequence)) total++;
      return;
    }
    for (let x = 1; x <= n; x++) {
      if (used[x - 1]) continue;
      used[x - 1] = true;
      sequence.push(x);
      walk(sequence);
      sequence.pop();
      used[x - 1] = false;
    }
  };
  walk([]);
  return total;
}

describe("blockers and minimal elements", () => {
  test("divisibility: 4 waits for 1 and 2", () => {
    const matrix = divisibility(4);
    expect(blockers(matrix, [], 4)).toEqual([1, 2]);
    expect(blockers(matrix, [], 1)).toEqual([]);
    expect(minimalRemaining(matrix, [])).toEqual([1]);
  });

  test("divisibility: the frontier opens after 1", () => {
    const matrix = divisibility(4);
    expect(minimalRemaining(matrix, [1])).toEqual([2, 3]);
    expect(minimalRemaining(matrix, [1, 2])).toEqual([3, 4]);
    expect(minimalRemaining(matrix, [1, 2, 3])).toEqual([4]);
  });

  test("diamond: middle elements are both available", () => {
    const matrix = poset(4, [
      [1, 2],
      [1, 3],
      [2, 4],
      [3, 4],
    ]);
    expect(minimalRemaining(matrix, [])).toEqual([1]);
    expect(minimalRemaining(matrix, [1])).toEqual([2, 3]);
    expect(blockers(matrix, [1], 4)).toEqual([2, 3]);
  });
});

describe("valid sequences", () => {
  test("divisibility accepts both orders of 3 and 4", () => {
    const matrix = divisibility(4);
    expect(isLinearExtension(matrix, [1, 2, 3, 4])).toBe(true);
    expect(isLinearExtension(matrix, [1, 3, 2, 4])).toBe(true);
    expect(isLinearExtension(matrix, [1, 2, 4, 3])).toBe(true);
    expect(isLinearExtension(matrix, [2, 1, 3, 4])).toBe(false);
    expect(isLinearExtension(matrix, [1, 2, 3])).toBe(false);
  });
});

describe("counting", () => {
  test("known small cases", () => {
    expect(countExtensions(antichain(4))).toBe(24);
    expect(countExtensions(chain(4))).toBe(1);
    expect(
      countExtensions(
        poset(4, [
          [1, 2],
          [1, 3],
          [2, 4],
          [3, 4],
        ]),
      ),
    ).toBe(2);
    expect(countExtensions(divisibility(3))).toBe(2);
    expect(countExtensions(divisibility(4))).toBe(3);
    expect(countExtensions(divisibility(5))).toBe(12);
    expect(countExtensions(divisibility(6))).toBe(25);
  });

  test("the subset recurrence matches permutation enumeration", () => {
    for (let n = 3; n <= 6; n++) {
      expect(countExtensions(divisibility(n))).toBe(brute(divisibility(n)));
      expect(countExtensions(antichain(n))).toBe(brute(antichain(n)));
      expect(countExtensions(chain(n))).toBe(brute(chain(n)));
    }
  });
});
