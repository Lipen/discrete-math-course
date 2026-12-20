import { describe, expect, test } from "bun:test";
import {
  analyzeCentralBinomial,
  analyzeCoins,
  analyzeRecurrence,
  analyzeRecurrenceText,
  COIN_TERM_COUNT,
  centralBinomialTerms,
  coinDenominator,
  coinsFactoredTex,
  coinWays,
  evaluateTerms,
  GF_TERM_COUNT,
  initialTex,
  parseBoundedInt,
  parseRationalInputs,
  polynomialTex,
  presetState,
  RATIONAL_PRESETS,
  rationalPresetById,
  recurrenceDenominator,
  recurrenceNumerator,
  recurrenceTex,
  seriesFromRational,
} from "../src/domain/generating-functions";

describe("rational recurrence to generating function", () => {
  test("geometric progression yields 1/(1 - 2x)", () => {
    const analysis = analyzeRecurrence([2n], [1n]);
    expect(analysis.numerator).toEqual([1n]);
    expect(analysis.denominator).toEqual([1n, -2n]);
    expect(analysis.terms.slice(0, 8)).toEqual([1n, 2n, 4n, 8n, 16n, 32n, 64n, 128n]);
    expect(analysis.series).toEqual(analysis.terms);
    expect(analysis.consistent).toBe(true);
    expect(analysis.firstMismatch).toBeNull();
    expect(analysis.partialSums.slice(0, 4)).toEqual([1n, 3n, 7n, 15n]);
  });

  test("Fibonacci sequence yields x/(1 - x - x^2)", () => {
    const analysis = analyzeRecurrence([1n, 1n], [0n, 1n]);
    expect(analysis.numerator).toEqual([0n, 1n]);
    expect(analysis.denominator).toEqual([1n, -1n, -1n]);
    expect(analysis.terms.slice(0, 10)).toEqual([0n, 1n, 1n, 2n, 3n, 5n, 8n, 13n, 21n, 34n]);
    expect(analysis.series).toEqual(analysis.terms);
    expect(analysis.consistent).toBe(true);
    expect(analysis.denominatorDegree).toBe(2);
  });

  test("binomial C(n+2, 2) yields 1/(1 - x)^3", () => {
    const preset = rationalPresetById("binomial");
    if (!preset) throw new Error("missing preset");
    const state = presetState(preset);
    const result = analyzeRecurrenceText(state.coeffTexts, state.initialTexts);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.analysis.numerator).toEqual([1n]);
    expect(result.analysis.denominator).toEqual([1n, -3n, 3n, -1n]);
    expect(result.analysis.terms.slice(0, 7)).toEqual([1n, 3n, 6n, 10n, 15n, 21n, 28n]);
    expect(result.analysis.consistent).toBe(true);
  });

  test("coefficients with trailing zeros still preserve the initial prefix", () => {
    const analysis = analyzeRecurrence([1n, 0n], [1n, 2n], 8);
    expect(analysis.terms).toEqual([1n, 2n, 2n, 2n, 2n, 2n, 2n, 2n]);
    expect(analysis.denominator).toEqual([1n, -1n]);
    expect(analysis.numerator).toEqual([1n, 1n]);
    expect(analysis.consistent).toBe(true);
  });

  test("zero recurrence produces a finite sequence and rational function", () => {
    const analysis = analyzeRecurrence([0n], [5n], 6);
    expect(analysis.terms).toEqual([5n, 0n, 0n, 0n, 0n, 0n]);
    expect(analysis.numerator).toEqual([5n]);
    expect(analysis.denominator).toEqual([1n]);
    expect(analysis.series).toEqual(analysis.terms);
    expect(analysis.denominatorDegree).toBe(0);
  });

  test("evaluateTerms and seriesFromRational enforce boundaries", () => {
    expect(evaluateTerms([3n], [2n], 4)).toEqual([2n, 6n, 18n, 54n]);
    expect(evaluateTerms([1n, 1n], [0n, 1n], 2)).toEqual([0n, 1n]);
    expect(seriesFromRational([1n], [1n, -2n], 5)).toEqual([1n, 2n, 4n, 8n, 16n]);
    expect(() => evaluateTerms([], [], 3)).toThrow(/хотя бы один/);
    expect(() => evaluateTerms([1n], [], 3)).toThrow(/совпадать/);
    expect(() => seriesFromRational([1n], [2n, -1n], 3)).toThrow(/Свободный член/);
  });

  test("input parsing validates integer bounds and labels", () => {
    expect(parseBoundedInt("7", "c_1", 9n)).toBe(7n);
    expect(parseBoundedInt("-9", "c_1", 9n)).toBe(-9n);
    expect(() => parseBoundedInt("10", "c_1", 9n)).toThrow(/от -9 до 9/);
    expect(() => parseBoundedInt("1.5", "c_1", 9n)).toThrow(/целое/);
    expect(parseRationalInputs(["2"], ["1"])).toEqual({ coeffs: [2n], initial: [1n] });
    expect(() => parseRationalInputs([], [])).toThrow(/от 1 до 4/);
    expect(() => parseRationalInputs(["1", "2"], ["3"])).toThrow(/совпадать/);
  });

  test("text analysis reports invalid coefficients without throwing", () => {
    const bad = analyzeRecurrenceText(["x"], ["1"]);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toContain("целое");
    const good = analyzeRecurrenceText(["2"], ["1"], 5);
    expect(good.ok).toBe(true);
    if (good.ok) expect(good.analysis.terms).toEqual([1n, 2n, 4n, 8n, 16n]);
  });

  test("all rational presets are self-consistent for the full table", () => {
    for (const preset of RATIONAL_PRESETS) {
      const analysis = analyzeRecurrence(preset.coeffs, preset.initial, GF_TERM_COUNT);
      expect(analysis.consistent).toBe(true);
      expect(analysis.terms).toEqual(analysis.series);
      expect(analysis.terms).toHaveLength(GF_TERM_COUNT);
    }
  });

  test("polynomial, recurrence and initial TeX render signs and omitted ones", () => {
    expect(recurrenceDenominator([1n, 1n])).toEqual([1n, -1n, -1n]);
    expect(recurrenceNumerator([1n, 1n], [0n, 1n])).toEqual([0n, 1n]);
    expect(polynomialTex([0n, 1n])).toBe("x");
    expect(polynomialTex([1n, -3n, 3n, -1n])).toBe("-x^{3} + 3x^{2} - 3x + 1");
    expect(polynomialTex([1n, -3n, 3n, -1n], "x", true)).toBe("1 - 3x + 3x^{2} - x^{3}");
    expect(polynomialTex([0n, 0n])).toBe("0");
    expect(recurrenceTex([1n, -1n])).toBe("a_n = a_{n-1} - a_{n-2}");
    expect(recurrenceTex([0n, 0n])).toBe("a_n = 0");
    expect(initialTex([1n, 3n])).toBe("a_{0} = 1,\\quad a_{1} = 3");
  });
});

describe("coin-change generating functions", () => {
  test("coins 1, 2, 5 count unordered sums correctly", () => {
    const analysis = analyzeCoins([1, 2, 5], 12);
    expect(analysis.ways.slice(0, 11)).toEqual([1n, 1n, 2n, 2n, 3n, 4n, 5n, 6n, 7n, 8n, 10n]);
    expect(analysis.series).toEqual(analysis.ways);
    expect(analysis.consistent).toBe(true);
    expect(analysis.weights).toEqual([1, 2, 5]);
    expect(analysis.denominatorDegree).toBe(8);
    expect(analysis.partialSums[0]).toBe(1n);
  });

  test("denominator equals product (1 - x^w) and empty coin set yields 1, 0, 0, ...", () => {
    expect(coinDenominator([1, 2, 5])).toEqual([1n, -1n, -1n, 1n, 0n, -1n, 1n, 1n, -1n]);
    const empty = analyzeCoins([], 5);
    expect(empty.ways).toEqual([1n, 0n, 0n, 0n, 0n]);
    expect(empty.series).toEqual(empty.ways);
    expect(empty.consistent).toBe(true);
    expect(empty.weights).toEqual([]);
    expect(coinsFactoredTex([1, 2, 5])).toBe("(1 - x)(1 - x^{2})(1 - x^{5})");
  });

  test("coinWays sorts and deduplicates weights", () => {
    expect(coinWays([2, 1, 2], 6)).toEqual([1n, 1n, 2n, 2n, 3n, 3n]);
    expect(analyzeCoins([2, 1, 2], 6).consistent).toBe(true);
    expect(analyzeCoins([1, 2, 3, 4, 5, 6], COIN_TERM_COUNT).consistent).toBe(true);
    expect(() => coinDenominator([0])).toThrow(/положительным/);
  });
});

describe("central binomial coefficients", () => {
  test("generating function 1/sqrt(1 - 4x) matches C(2n, n)", () => {
    const analysis = analyzeCentralBinomial(12);
    expect(analysis.terms).toEqual([1n, 2n, 6n, 20n, 70n, 252n, 924n, 3432n, 12870n, 48620n, 184756n, 705432n]);
    expect(analysis.formulaTerms).toEqual(analysis.terms);
    expect(analysis.consistent).toBe(true);
    expect(analysis.partialSums[0]).toBe(1n);
  });

  test("multiplicative and formula computations agree for a long prefix", () => {
    const terms = centralBinomialTerms(10);
    const analysis = analyzeCentralBinomial(10);
    expect(analysis.terms).toEqual(terms);
    expect(analysis.firstMismatch).toBeNull();
  });
});
