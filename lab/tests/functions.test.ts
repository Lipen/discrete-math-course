/* Finite functions: fibers, losses and exact counts. */

import { describe, expect, test } from "bun:test";
import {
  constant,
  counts,
  facts,
  initial,
  inversePairs,
  randomMapping,
  range,
  sample,
  surjectionsOnto,
} from "../src/domain/functions";

function brute(m: number, k: number): { injections: number; surjections: number; bijections: number } {
  let injections = 0;
  let surjections = 0;
  let bijections = 0;
  const total = k ** m;
  for (let code = 0; code < total; code++) {
    let rest = code;
    const values: number[] = [];
    for (let x = 0; x < m; x++) {
      values.push((rest % k) + 1);
      rest = Math.floor(rest / k);
    }
    const unique = new Set(values);
    if (unique.size === m) injections++;
    if (unique.size === k) surjections++;
    if (unique.size === m && unique.size === k) bijections++;
  }
  return { injections, surjections, bijections };
}

describe("fibers and losses", () => {
  test("the starting example has one collision and one gap", () => {
    const f = initial();
    const data = facts(f, range(4), range(4));
    expect(data.fibers.map((fiber) => fiber.preimage)).toEqual([[1, 2], [3], [4], []]);
    expect(data.image).toEqual([1, 2, 3]);
    expect(data.collisions).toBe(1);
    expect(data.gaps).toBe(1);
    expect(data.injective).toBe(false);
    expect(data.surjective).toBe(false);
    expect(data.bijective).toBe(false);
  });

  test("the wrap sample loses only what the sizes force", () => {
    const square = facts(sample(4, 4), range(4), range(4));
    expect(square.bijective).toBe(true);
    expect(square.collisions).toBe(0);
    expect(square.gaps).toBe(0);

    const wide = facts(sample(5, 3), range(5), range(3));
    expect(wide.surjective).toBe(true);
    expect(wide.injective).toBe(false);
    expect(wide.collisions).toBe(2);
    expect(wide.gaps).toBe(0);

    const tall = facts(sample(3, 5), range(3), range(5));
    expect(tall.injective).toBe(true);
    expect(tall.surjective).toBe(false);
    expect(tall.gaps).toBe(2);
  });

  test("a squeezed codomain has no gaps", () => {
    const f = initial();
    const narrowed = facts(f, range(4), [1, 2, 3]);
    expect(narrowed.image).toEqual([1, 2, 3]);
    expect(narrowed.gaps).toBe(0);
    expect(narrowed.surjective).toBe(true);
    expect(narrowed.injective).toBe(false);
  });

  test("a constant map collapses the whole domain", () => {
    const data = facts(constant(5), range(5), range(3));
    expect(data.image).toEqual([1]);
    expect(data.collisions).toBe(4);
    expect(data.gaps).toBe(2);
  });
});

describe("counts", () => {
  test("4 to 4 counts the textbook example", () => {
    expect(counts(4, 4)).toEqual({ functions: 256, injections: 24, surjections: 24, bijections: 24 });
  });

  test("5 to 3 has no injections", () => {
    expect(counts(5, 3)).toEqual({ functions: 243, injections: 0, surjections: 150, bijections: 0 });
  });

  test("the closed forms match exhaustive enumeration", () => {
    for (let m = 1; m <= 5; m++) {
      for (let k = 1; k <= 5; k++) {
        const exact = brute(m, k);
        expect(counts(m, k).injections).toBe(exact.injections);
        expect(counts(m, k).surjections).toBe(exact.surjections);
        expect(counts(m, k).bijections).toBe(exact.bijections);
        expect(surjectionsOnto(m, k)).toBe(exact.surjections);
      }
    }
  });

  test("surjections onto two values are all maps except the constants", () => {
    expect(surjectionsOnto(3, 2)).toBe(6);
    expect(surjectionsOnto(3, 2)).toBe(2 ** 3 - 2);
  });
});

describe("inverse and samples", () => {
  test("the inverse lists pairs by value", () => {
    expect(inversePairs({ 1: 3, 2: 1, 3: 2 }, range(3))).toEqual([
      [1, 2],
      [2, 3],
      [3, 1],
    ]);
  });

  test("random values stay inside the codomain", () => {
    const values = [0.99, 0.01, 0.5, 0.75, 0.2];
    let index = 0;
    const f = randomMapping(5, 3, () => values[index++ % values.length]);
    for (const x of range(5)) {
      expect(f[x]).toBeGreaterThanOrEqual(1);
      expect(f[x]).toBeLessThanOrEqual(3);
    }
  });
});
