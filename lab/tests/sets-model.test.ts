/* Sets lab: concrete finite model, Venn regions and inclusion checks. */

import { describe, expect, test } from "bun:test";
import { parse, patternTex } from "../src/domain/setexpr";
import {
  applyMaskOperation,
  binomial,
  buildModelPreset,
  cartesianProduct,
  cartesianReport,
  checkExpressions,
  comparePairs,
  decodeSetMask,
  encodeMask,
  encodeSetMask,
  explainMembership,
  formatSetTex,
  fullMask,
  INITIAL_LEFT,
  INITIAL_RIGHT,
  inspectModel,
  maskBits,
  modelSet,
  pairEqual,
  partitionModel,
  patternOf,
  powerSetReport,
  toggleModelBit,
} from "../src/labs/sets/model";

describe("sets lab concrete model", () => {
  test("default model represents every membership type once", () => {
    const model = buildModelPreset("all");
    expect(model.map((element) => element.label)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(model.map((element) => patternOf(element.membership).bits)).toEqual([
      "000",
      "001",
      "010",
      "011",
      "100",
      "101",
      "110",
      "111",
    ]);

    const regions = partitionModel(model);
    expect(regions.map((region) => region.elements)).toEqual([[1], [2], [3], [4], [5], [6], [7], [8]]);
    const report = inspectModel(model, parse("A"), parse("A"));
    expect(report.regions).toEqual(regions);
    expect(report.leftSet).toEqual([5, 6, 7, 8]);
    expect(report.equal).toBe(true);
  });

  test("empty preset puts all elements outside A, B and C", () => {
    const model = buildModelPreset("empty");
    expect(model.every((element) => patternOf(element.membership).bits === "000")).toBe(true);

    const report = inspectModel(model, parse("A \\ (B \\ C)"), parse("(A \\ B) ∪ C"));
    expect(report.regions[0].elements).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(report.regions.slice(1).every((region) => region.elements.length === 0)).toBe(true);
    expect(report.leftSet).toEqual([]);
    expect(report.rightSet).toEqual([]);
    expect(report.equal).toBe(true);
    expect(report.leftSubsetRight).toBe(true);
    expect(report.rightSubsetLeft).toBe(true);
  });

  test("toggling a bit is immutable and moves the element to another region", () => {
    const before = buildModelPreset("all");
    const after = toggleModelBit(before, 2, "c");

    expect(patternOf(before[1].membership).bits).toBe("001");
    expect(before.filter((element) => patternOf(element.membership).bits === "000")).toHaveLength(1);

    const moved = after.find((element) => element.label === 2);
    if (!moved) throw new Error("Элемент 2 пропал после переключения бита.");
    expect(patternOf(moved.membership).bits).toBe("000");
    expect(
      after.filter((element) => patternOf(element.membership).bits === "000").map((element) => element.label),
    ).toEqual([1, 2]);
    expect(after.filter((element) => patternOf(element.membership).bits === "001")).toEqual([]);
  });

  test("initial false identity has concrete counterexamples 2 and 4", () => {
    const report = inspectModel(buildModelPreset("all"), parse(INITIAL_LEFT), parse(INITIAL_RIGHT));
    expect(report.leftSet).toEqual([5, 6, 8]);
    expect(report.rightSet).toEqual([2, 4, 5, 6, 8]);
    expect(report.leftOnly).toEqual([]);
    expect(report.rightOnly).toEqual([2, 4]);
    expect(report.mismatch).toEqual([2, 4]);
    expect(report.equal).toBe(false);
    expect(report.leftSubsetRight).toBe(true);
    expect(report.rightSubsetLeft).toBe(false);
  });

  test("distributivity agrees on every concrete element and both inclusions", () => {
    const report = inspectModel(buildModelPreset("all"), parse("A ∩ (B ∪ C)"), parse("(A ∩ B) ∪ (A ∩ C)"));
    expect(report.leftSet).toEqual([6, 7, 8]);
    expect(report.rightSet).toEqual([6, 7, 8]);
    expect(report.mismatch).toEqual([]);
    expect(report.equal).toBe(true);
    expect(report.leftSubsetRight).toBe(true);
    expect(report.rightSubsetLeft).toBe(true);
  });

  test("subset failure keeps the reverse inclusion true", () => {
    const report = inspectModel(buildModelPreset("all"), parse("A"), parse("A ∪ B"));
    expect(report.leftSet).toEqual([5, 6, 7, 8]);
    expect(report.rightSet).toEqual([3, 4, 5, 6, 7, 8]);
    expect(report.leftOnly).toEqual([]);
    expect(report.rightOnly).toEqual([3, 4]);
    expect(report.leftSubsetRight).toBe(true);
    expect(report.rightSubsetLeft).toBe(false);
  });

  test("set formatting, pattern lookup and checked expressions stay wired", () => {
    expect(formatSetTex([])).toBe("\\varnothing");
    expect(formatSetTex([2, 4])).toBe("\\{2, 4\\}");
    expect(patternOf({ a: true, b: false, c: true }).bits).toBe("101");
    expect(patternOf({ a: false, b: false, c: false }).index).toBe(0);

    const checked = checkExpressions(INITIAL_LEFT, INITIAL_RIGHT);
    expect(checked.ok).toBe(true);
    if (checked.ok) {
      expect(checked.selectedPattern).toBe(1);
      expect(checked.leftExpr.type).toBe("diff");
      expect(checked.rightExpr.type).toBe("or");
    }
  });
});

describe("sets lab power set, product and bitmasks", () => {
  test("power set layers carry C(n,k), sorted subsets and the 2^n sum", () => {
    const report = powerSetReport([8, 5, 6, 7, 5]);
    expect(report.base).toEqual([5, 6, 7, 8]);
    expect(report.n).toBe(4);
    expect(report.layers.map((layer) => layer.size)).toEqual([0, 1, 2, 3, 4]);
    expect(report.layers.map((layer) => layer.binomial)).toEqual([1, 4, 6, 4, 1]);
    expect(report.layers.map((layer) => layer.count)).toEqual([1, 4, 6, 4, 1]);
    expect(report.layers[0].subsets).toEqual([[]]);
    expect(report.layers[1].subsets).toEqual([[5], [6], [7], [8]]);
    expect(report.layers[2].subsets).toEqual([
      [5, 6],
      [5, 7],
      [5, 8],
      [6, 7],
      [6, 8],
      [7, 8],
    ]);
    expect(report.layers[4].subsets).toEqual([[5, 6, 7, 8]]);
    expect(report.total).toBe(16);
    expect(report.power).toBe(16);
    expect(report.binomialSum).toBe(16);
    expect(report.consistent).toBe(true);

    const flat = report.layers.flatMap((layer) => layer.subsets);
    expect(new Set(flat.map((subset) => subset.join(","))).size).toBe(16);
    for (const layer of report.layers) {
      for (const subset of layer.subsets) {
        expect(subset).toHaveLength(layer.size);
        expect(subset.every((element) => report.base.includes(element))).toBe(true);
      }
    }
  });

  test("empty power set, edge sizes and binomial bounds", () => {
    const empty = powerSetReport([]);
    expect(empty.n).toBe(0);
    expect(empty.layers).toHaveLength(1);
    expect(empty.layers[0].subsets).toEqual([[]]);
    expect(empty.layers[0].binomial).toBe(1);
    expect(empty.total).toBe(1);
    expect(empty.power).toBe(1);
    expect(empty.binomialSum).toBe(1);
    expect(empty.consistent).toBe(true);

    expect(binomial(0, 0)).toBe(1);
    expect(binomial(8, 4)).toBe(70);
    expect(binomial(4, 5)).toBe(0);
    expect(binomial(-1, 0)).toBe(0);
    expect(binomial(3, 1.5)).toBe(0);
  });

  test("modelSet reads A, B and C and follows toggles", () => {
    const model = buildModelPreset("all");
    expect(modelSet(model, "a")).toEqual([5, 6, 7, 8]);
    expect(modelSet(model, "b")).toEqual([3, 4, 7, 8]);
    expect(modelSet(model, "c")).toEqual([2, 4, 6, 8]);

    const toggled = toggleModelBit(model, 8, "a");
    expect(modelSet(toggled, "a")).toEqual([5, 6, 7]);
    const report = powerSetReport(modelSet(toggled, "a"));
    expect(report.n).toBe(3);
    expect(report.total).toBe(8);
    expect(report.layers.map((layer) => layer.binomial)).toEqual([1, 3, 3, 1]);
  });

  test("cartesian product enumerates ordered pairs and respects pair equality", () => {
    expect(cartesianProduct([2, 1, 1], [7, 8])).toEqual([
      { first: 1, second: 7 },
      { first: 1, second: 8 },
      { first: 2, second: 7 },
      { first: 2, second: 8 },
    ]);

    const report = cartesianReport([5, 6], [7, 8]);
    expect(report.a).toEqual([5, 6]);
    expect(report.b).toEqual([7, 8]);
    expect(report.pairs).toHaveLength(4);
    expect(report.product).toBe(4);
    expect(report.consistent).toBe(true);

    const empty = cartesianReport([], [1, 2]);
    expect(empty.pairs).toEqual([]);
    expect(empty.product).toBe(0);
    expect(empty.consistent).toBe(true);

    expect(pairEqual({ first: 1, second: 2 }, { first: 1, second: 2 })).toBe(true);
    expect(pairEqual({ first: 1, second: 2 }, { first: 2, second: 1 })).toBe(false);
    expect(comparePairs({ first: 1, second: 2 }, { first: 1, second: 3 })).toEqual({
      equal: false,
      firstMatches: true,
      secondMatches: false,
    });
    expect(comparePairs({ first: 1, second: 2 }, { first: 2, second: 1 })).toEqual({
      equal: false,
      firstMatches: false,
      secondMatches: false,
    });
    expect(comparePairs({ first: 3, second: 3 }, { first: 3, second: 3 })).toEqual({
      equal: true,
      firstMatches: true,
      secondMatches: true,
    });

    const preset = buildModelPreset("all");
    const product = cartesianReport(modelSet(preset, "a"), modelSet(preset, "b"));
    expect(product.pairs.some((pair) => pairEqual(pair, { first: 5, second: 7 }))).toBe(true);
    expect(product.product).toBe(16);
    expect(product.consistent).toBe(true);
  });

  test("characteristic masks match membership vectors and set operations", () => {
    const universe = [1, 2, 3];
    expect(encodeMask([1, 3], universe)).toBe(5);
    expect(maskBits(5, universe)).toBe("101");
    expect(fullMask(3)).toBe(7);

    const left = encodeSetMask([1, 2], universe);
    const right = encodeSetMask([2, 3], universe);
    expect(left.vector).toEqual([true, true, false]);
    expect(left.bits).toBe("110");
    expect(left.mask).toBe(6);
    expect(left.elements).toEqual([1, 2]);
    expect(right.bits).toBe("011");
    expect(decodeSetMask(5, universe).elements).toEqual([1, 3]);
    expect(encodeSetMask([1, 9], universe).elements).toEqual([1]);

    expect(applyMaskOperation("union", left, right, universe)).toMatchObject({
      mask: 7,
      bits: "111",
      elements: [1, 2, 3],
    });
    expect(applyMaskOperation("inter", left, right, universe)).toMatchObject({
      mask: 2,
      bits: "010",
      elements: [2],
    });
    expect(applyMaskOperation("symdiff", left, right, universe)).toMatchObject({
      mask: 5,
      bits: "101",
      elements: [1, 3],
    });
    expect(applyMaskOperation("complement", left, right, universe)).toMatchObject({
      mask: 1,
      bits: "001",
      elements: [3],
    });

    const biggerUniverse = [1, 2, 3, 4];
    const complement = applyMaskOperation(
      "complement",
      encodeSetMask([1, 2], biggerUniverse),
      encodeSetMask([2, 3], biggerUniverse),
      biggerUniverse,
    );
    expect(complement.mask).toBe(3);
    expect(complement.bits).toBe("0011");
    expect(complement.elements).toEqual([3, 4]);
  });

  test("model preset masks use the concrete 1..8 universe", () => {
    const model = buildModelPreset("all");
    const universe = model.map((element) => element.label);
    const a = encodeSetMask(modelSet(model, "a"), universe);
    const b = encodeSetMask(modelSet(model, "b"), universe);
    expect(a.mask).toBe(15);
    expect(a.bits).toBe("00001111");
    expect(b.mask).toBe(0b00110011);
    expect(b.bits).toBe("00110011");

    const union = applyMaskOperation("union", a, b, universe);
    expect(union.bits).toBe("00111111");
    expect(union.elements).toEqual([3, 4, 5, 6, 7, 8]);

    const inter = applyMaskOperation("inter", a, b, universe);
    expect(inter.bits).toBe("00000011");
    expect(inter.elements).toEqual([7, 8]);

    const symdiff = applyMaskOperation("symdiff", a, b, universe);
    expect(symdiff.bits).toBe("00111100");
    expect(symdiff.elements).toEqual([3, 4, 5, 6]);

    const complement = applyMaskOperation("complement", a, b, universe);
    expect(complement.bits).toBe("11110000");
    expect(complement.elements).toEqual([1, 2, 3, 4]);
  });
});

describe("sets lab membership inspector", () => {
  const element = buildModelPreset("all")[1];
  const source = patternTex(patternOf(element.membership));
  const spanOf = (fragment: string) => {
    const start = source.indexOf(fragment);
    return { start, end: start + fragment.length };
  };

  test("explains variables, relations and set names for the selected element", () => {
    expect(explainMembership({ span: spanOf("x") }, element)).toContain("элемент 2 типа 001");
    expect(explainMembership({ span: spanOf("\\notin") }, element)).toContain("не входит в множество A");
    expect(explainMembership({ span: spanOf("x \\notin A") }, element)).toContain("x ∉ A");
    expect(explainMembership({ span: spanOf("A") }, element)).toContain("бит a = 0");
    expect(explainMembership({ span: spanOf("C") }, element)).toContain("входит в C");
    expect(explainMembership({ span: spanOf("C") }, element)).toContain("бит c = 1");
  });

  test("returns null without a fragment, element or valid span", () => {
    expect(explainMembership(null, element)).toBeNull();
    expect(explainMembership({ span: spanOf("A") }, null)).toBeNull();
    expect(explainMembership({ span: spanOf(",") }, element)).toBeNull();
    expect(explainMembership({ span: { start: 0, end: source.length + 1 } }, element)).toBeNull();
    expect(explainMembership({ span: { start: 2, end: 2 } }, element)).toBeNull();
  });
});
