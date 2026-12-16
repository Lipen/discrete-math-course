/* Finite functions: fibers, losses and exact counts. */

import { describe, expect, test } from "bun:test";
import {
  algebraAnalysis,
  compose,
  constant,
  counts,
  facts,
  imageOf,
  initial,
  inverseAnalysis,
  inversePairs,
  kernelAnalysis,
  kernelClasses,
  kernelPairs,
  mappingPairs,
  preimageOf,
  randomMapping,
  range,
  sample,
  secondMap,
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

  test("a bijection exposes inverse pairs and both checked identities", () => {
    const f = { 1: 3, 2: 1, 3: 2 };
    const report = inverseAnalysis(f, range(3), range(3));
    expect(report.bijective).toBe(true);
    expect(report.pairs).toEqual([
      [1, 2],
      [2, 3],
      [3, 1],
    ]);
    expect(report.collision).toBeNull();
    expect(report.gaps).toEqual([]);
    expect(report.left).toEqual({ holds: true, checked: 3, failures: [] });
    expect(report.right).toEqual({ holds: true, checked: 3, failures: [] });
  });

  test("a squeezed injection is a bijection onto its image", () => {
    const f = { 1: 2, 2: 4 };
    const report = inverseAnalysis(f, range(2), [2, 4]);
    expect(report.bijective).toBe(true);
    expect(report.pairs).toEqual([
      [2, 1],
      [4, 2],
    ]);
    expect(report.left?.holds).toBe(true);
    expect(report.right?.holds).toBe(true);
    expect(report.right?.checked).toBe(2);
  });

  test("a non-bijection names the collision and gap witnesses", () => {
    const report = inverseAnalysis(initial(), range(4), range(4));
    expect(report.bijective).toBe(false);
    expect(report.pairs).toEqual([]);
    expect(report.collision).toEqual({ value: 1, first: 1, second: 2 });
    expect(report.gaps).toEqual([4]);
    expect(report.left).toBeNull();
    expect(report.right).toBeNull();
  });

  test("an injective map has gaps but no collision", () => {
    const report = inverseAnalysis(sample(3, 5), range(3), range(5));
    expect(report.bijective).toBe(false);
    expect(report.collision).toBeNull();
    expect(report.gaps).toEqual([4, 5]);
  });

  test("a surjective map has a collision but no gaps", () => {
    const report = inverseAnalysis(sample(5, 3), range(5), range(3));
    expect(report.bijective).toBe(false);
    expect(report.collision).toEqual({ value: 1, first: 1, second: 4 });
    expect(report.gaps).toEqual([]);
  });

  test("a squeezed codomain removes gaps but keeps the collision obstruction", () => {
    const report = inverseAnalysis(initial(), range(4), [1, 2, 3]);
    expect(report.bijective).toBe(false);
    expect(report.collision).toEqual({ value: 1, first: 1, second: 2 });
    expect(report.gaps).toEqual([]);
  });

  test("inverseAnalysis agrees with exhaustive 3 to 3 enumeration", () => {
    for (let code = 0; code < 3 ** 3; code++) {
      let rest = code;
      const f: Record<number, number> = {};
      for (const x of range(3)) {
        f[x] = (rest % 3) + 1;
        rest = Math.floor(rest / 3);
      }
      const data = facts(f, range(3), range(3));
      const report = inverseAnalysis(f, range(3), range(3));
      expect(report.bijective).toBe(data.bijective);
      if (report.bijective) {
        expect(report.pairs.map(([y, x]) => [x, y] as [number, number]).sort((a, b) => a[0] - b[0])).toEqual(
          mappingPairs(f, range(3)),
        );
        expect(report.left).toEqual({ holds: true, checked: 3, failures: [] });
        expect(report.right).toEqual({ holds: true, checked: 3, failures: [] });
      } else {
        expect(report.pairs).toEqual([]);
        expect(report.left).toBeNull();
        expect(report.right).toBeNull();
        if (!data.injective) {
          expect(report.collision).not.toBeNull();
          if (report.collision) {
            expect(f[report.collision.first]).toBe(report.collision.value);
            expect(f[report.collision.second]).toBe(report.collision.value);
            expect(report.collision.first).not.toBe(report.collision.second);
          }
        }
        if (!data.surjective) expect(report.gaps.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("composition", () => {
  test("mappingPairs lists pairs by argument", () => {
    expect(mappingPairs({ 1: 3, 2: 1, 3: 2 }, range(3))).toEqual([
      [1, 3],
      [2, 1],
      [3, 2],
    ]);
  });

  test("secondMap supports identity, cycle and constant on any codomain", () => {
    expect(secondMap("identity", [1, 2, 3])).toEqual({ 1: 1, 2: 2, 3: 3 });
    expect(secondMap("cycle", [1, 2, 3])).toEqual({ 1: 2, 2: 3, 3: 1 });
    expect(secondMap("cycle", [2, 4])).toEqual({ 2: 4, 4: 2 });
    expect(secondMap("cycle", [5])).toEqual({ 5: 5 });
    expect(secondMap("constant", [2, 4])).toEqual({ 2: 2, 4: 2 });
  });

  test("compose applies the inner map first", () => {
    const f = { 1: 1, 2: 1, 3: 2 };
    const g = { 1: 2, 2: 3, 3: 1 };
    expect(compose(g, f, range(3))).toEqual({ 1: 2, 2: 2, 3: 3 });
    expect(compose(f, g, range(3))).toEqual({ 1: 1, 2: 2, 3: 1 });
  });

  test("composition with a bijection preserves losses", () => {
    const f = initial();
    const g = secondMap("cycle", range(4));
    const before = facts(f, range(4), range(4));
    const after = facts(compose(g, f, range(4)), range(4), range(4));
    expect(after.collisions).toBe(before.collisions);
    expect(after.gaps).toBe(before.gaps);
    expect(after.injective).toBe(before.injective);
    expect(after.surjective).toBe(before.surjective);
  });

  test("composition with a constant can add collisions and gaps", () => {
    const f = { 1: 1, 2: 2, 3: 3, 4: 4 };
    const g = secondMap("constant", range(4));
    const composed = compose(g, f, range(4));
    expect(composed).toEqual({ 1: 1, 2: 1, 3: 1, 4: 1 });
    const data = facts(composed, range(4), range(4));
    expect(data.image).toEqual([1]);
    expect(data.collisions).toBe(3);
    expect(data.gaps).toBe(3);
  });

  test("composition respects a squeezed codomain", () => {
    const f = { 1: 2, 2: 4 };
    const g = secondMap("constant", [2, 4]);
    const composed = compose(g, f, range(2));
    expect(composed).toEqual({ 1: 2, 2: 2 });
    const data = facts(composed, range(2), [2, 4]);
    expect(data.collisions).toBe(1);
    expect(data.gaps).toBe(1);
  });
});

describe("image and preimage of subsets", () => {
  test("lecture example collects values once and preimages in domain order", () => {
    const f = { 1: 1, 2: 2, 3: 1 };
    expect(imageOf(f, [1, 3])).toEqual([1]);
    expect(imageOf(f, [3, 1, 3])).toEqual([1]);
    expect(imageOf(f, [1, 2, 3])).toEqual([1, 2]);
    expect(imageOf(f, [])).toEqual([]);
    expect(preimageOf(f, range(3), [1])).toEqual([1, 3]);
    expect(preimageOf(f, range(3), [2])).toEqual([2]);
    expect(preimageOf(f, range(3), [1, 2])).toEqual([1, 2, 3]);
    expect(preimageOf(f, range(3), [])).toEqual([]);
  });

  test("table example matches its row-by-row counts", () => {
    const f = { 1: 1, 2: 2, 3: 1, 4: 3 };
    expect(imageOf(f, [1, 2, 4])).toEqual([1, 2, 3]);
    expect(preimageOf(f, range(4), [1])).toEqual([1, 3]);
    expect(preimageOf(f, range(4), [1, 3])).toEqual([1, 3, 4]);
    expect(preimageOf(f, range(4), [2, 3])).toEqual([2, 4]);
  });
});

describe("image algebra", () => {
  test("default subsets on the starting example expose strict inclusion and expansion", () => {
    const a = algebraAnalysis(initial(), range(4), range(4), [1, 3], [2, 3], [1, 2], [2, 3]);
    expect(a.X1).toEqual([1, 3]);
    expect(a.X2).toEqual([2, 3]);
    expect(a.image.fX1).toEqual([1, 2]);
    expect(a.image.fX2).toEqual([1, 2]);
    expect(a.image.unionSet).toEqual([1, 2, 3]);
    expect(a.image.union).toEqual({
      holds: true,
      left: [1, 2],
      right: [1, 2],
      onlyLeft: [],
      onlyRight: [],
    });
    expect(a.image.intersectionSet).toEqual([3]);
    expect(a.image.intersection).toEqual({
      holds: true,
      strict: true,
      left: [2],
      right: [1, 2],
      onlyLeft: [],
      onlyRight: [1],
      witness: { value: 1, first: 1, second: 2 },
    });

    expect(a.preimage.preimage1).toEqual([1, 2, 3]);
    expect(a.preimage.preimage2).toEqual([3, 4]);
    expect(a.preimage.union.holds).toBe(true);
    expect(a.preimage.union.left).toEqual([1, 2, 3, 4]);
    expect(a.preimage.union.right).toEqual([1, 2, 3, 4]);
    expect(a.preimage.intersection.holds).toBe(true);
    expect(a.preimage.intersection.left).toEqual([3]);
    expect(a.preimage.intersection.right).toEqual([3]);
    expect(a.preimage.differenceSet).toEqual([1]);
    expect(a.preimage.difference.holds).toBe(true);
    expect(a.preimage.difference.left).toEqual([1, 2]);
    expect(a.preimage.difference.right).toEqual([1, 2]);

    expect(a.expansions[0]).toEqual({
      subset: [1, 3],
      image: [1, 2],
      preimageOfImage: [1, 2, 3],
      holds: true,
      strict: true,
      extra: [2],
      witness: { element: 2, partner: 1, value: 1 },
    });
    expect(a.expansions[1]).toEqual({
      subset: [2, 3],
      image: [1, 2],
      preimageOfImage: [1, 2, 3],
      holds: true,
      strict: true,
      extra: [1],
      witness: { element: 1, partner: 2, value: 1 },
    });
  });

  test("injectivity turns the image intersection inclusion into equality", () => {
    const f = sample(3, 5);
    const a = algebraAnalysis(f, range(3), range(5), [1, 3], [2, 3], [1, 2], [2, 3]);
    expect(a.image.intersection.holds).toBe(true);
    expect(a.image.intersection.strict).toBe(false);
    expect(a.image.intersection.left).toEqual([3]);
    expect(a.image.intersection.right).toEqual([3]);
    expect(a.image.intersection.witness).toBeNull();
    expect(a.image.union.holds).toBe(true);
    expect(a.expansions[0].strict).toBe(false);
    expect(a.expansions[0].preimageOfImage).toEqual([1, 3]);
    expect(a.expansions[0].witness).toBeNull();
    expect(a.expansions[1].strict).toBe(false);
    expect(a.expansions[1].preimageOfImage).toEqual([2, 3]);
    expect(a.expansions[1].witness).toBeNull();
  });

  test("empty subsets keep every identity valid and produce no witnesses", () => {
    const a = algebraAnalysis(initial(), range(4), range(4), [], [], [], []);
    expect(a.image.union.holds).toBe(true);
    expect(a.image.union.left).toEqual([]);
    expect(a.image.intersection.holds).toBe(true);
    expect(a.image.intersection.strict).toBe(false);
    expect(a.image.intersection.witness).toBeNull();
    expect(a.preimage.union.holds).toBe(true);
    expect(a.preimage.intersection.holds).toBe(true);
    expect(a.preimage.difference.holds).toBe(true);
    expect(a.expansions[0].holds).toBe(true);
    expect(a.expansions[0].strict).toBe(false);
    expect(a.expansions[0].witness).toBeNull();
    expect(a.expansions[1].witness).toBeNull();
  });

  test("subsets are clipped to the current domain and codomain", () => {
    const a = algebraAnalysis(initial(), range(4), [1, 2, 3], [1, 5], [2], [1, 4], [2]);
    expect(a.X1).toEqual([1]);
    expect(a.X2).toEqual([2]);
    expect(a.Y1).toEqual([1]);
    expect(a.Y2).toEqual([2]);
  });

  test("identities and witnesses hold for every map 3 to 3", () => {
    const X1 = [1, 2];
    const X2 = [2, 3];
    const Y1 = [1, 2];
    const Y2 = [2, 3];
    for (let code = 0; code < 3 ** 3; code++) {
      let rest = code;
      const f: Record<number, number> = {};
      for (const x of range(3)) {
        f[x] = (rest % 3) + 1;
        rest = Math.floor(rest / 3);
      }
      const a = algebraAnalysis(f, range(3), range(3), X1, X2, Y1, Y2);
      expect(a.image.union.holds).toBe(true);
      expect(a.image.intersection.holds).toBe(true);
      expect(a.image.intersection.onlyLeft).toEqual([]);
      expect(a.preimage.union.holds).toBe(true);
      expect(a.preimage.intersection.holds).toBe(true);
      expect(a.preimage.difference.holds).toBe(true);

      const inter = a.image.intersection;
      if (inter.strict) {
        expect(inter.witness).not.toBeNull();
        if (inter.witness) {
          expect(X1).toContain(inter.witness.first);
          expect(X2).toContain(inter.witness.second);
          expect(f[inter.witness.first]).toBe(inter.witness.value);
          expect(f[inter.witness.second]).toBe(inter.witness.value);
          expect(inter.right).toContain(inter.witness.value);
          expect(inter.left).not.toContain(inter.witness.value);
        }
      } else {
        expect(inter.witness).toBeNull();
      }

      for (const [index, expansion] of a.expansions.entries()) {
        const X = index === 0 ? X1 : X2;
        expect(expansion.holds).toBe(true);
        if (expansion.strict) {
          expect(expansion.witness).not.toBeNull();
          if (expansion.witness) {
            expect(X).not.toContain(expansion.witness.element);
            expect(X).toContain(expansion.witness.partner);
            expect(f[expansion.witness.element]).toBe(expansion.witness.value);
            expect(f[expansion.witness.partner]).toBe(expansion.witness.value);
          }
        } else {
          expect(expansion.witness).toBeNull();
        }
      }
    }
  });
});

describe("kernel of a function", () => {
  test("lecture example has pairs and classes of the fibers", () => {
    const f = { 1: 1, 2: 2, 3: 1 };
    expect(kernelPairs(f, range(3))).toEqual([
      [1, 1],
      [1, 3],
      [2, 2],
      [3, 1],
      [3, 3],
    ]);
    expect(kernelClasses(f, range(3))).toEqual([[1, 3], [2]]);
    const k = kernelAnalysis(f, range(3));
    expect(k.classes).toEqual([
      { value: 1, elements: [1, 3] },
      { value: 2, elements: [2] },
    ]);
    expect(k.pairs).toEqual(kernelPairs(f, range(3)));
    expect(k.isIdentity).toBe(false);
    expect(k.injective).toBe(false);
    expect(k.collision).toEqual({ value: 1, first: 1, second: 3 });
  });

  test("an injective map has only diagonal pairs and singleton classes", () => {
    const f = { 1: 2, 2: 4, 3: 6 };
    expect(kernelPairs(f, range(3))).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
    ]);
    expect(kernelClasses(f, range(3))).toEqual([[1], [2], [3]]);
    const k = kernelAnalysis(f, range(3));
    expect(k.classes).toEqual([
      { value: 2, elements: [1] },
      { value: 4, elements: [2] },
      { value: 6, elements: [3] },
    ]);
    expect(k.isIdentity).toBe(true);
    expect(k.injective).toBe(true);
    expect(k.collision).toBeNull();
  });

  test("a constant map collapses the domain into one class", () => {
    const f = constant(3);
    const k = kernelAnalysis(f, range(3));
    expect(k.classes).toEqual([{ value: 1, elements: [1, 2, 3] }]);
    expect(k.pairs).toHaveLength(9);
    expect(k.isIdentity).toBe(false);
    expect(k.injective).toBe(false);
    expect(k.collision).toEqual({ value: 1, first: 1, second: 2 });
  });

  test("ker f = id_A iff f is injective for every map 3 to 3", () => {
    for (let code = 0; code < 3 ** 3; code++) {
      let rest = code;
      const f: Record<number, number> = {};
      for (const x of range(3)) {
        f[x] = (rest % 3) + 1;
        rest = Math.floor(rest / 3);
      }
      const data = facts(f, range(3), range(3));
      const k = kernelAnalysis(f, range(3));
      expect(k.isIdentity).toBe(k.injective);
      expect(k.isIdentity).toBe(data.injective);
      expect(k.injective).toBe(k.collision === null);
      expect(k.pairs.filter(([a, b]) => a !== b)).toHaveLength(data.injective ? 0 : k.pairs.length - 3);
      for (const [a, b] of k.pairs) expect(f[a]).toBe(f[b]);
      expect(k.classes.flatMap((cls) => cls.elements).sort((a, b) => a - b)).toEqual(range(3));
      for (const cls of k.classes) {
        for (const x of cls.elements) expect(f[x]).toBe(cls.value);
      }
      const values = k.classes.map((cls) => cls.value);
      expect(new Set(values).size).toBe(values.length);
      if (k.collision) {
        const { first, second, value } = k.collision;
        expect(first).not.toBe(second);
        expect(f[first]).toBe(value);
        expect(f[second]).toBe(value);
      }
    }
  });
});
