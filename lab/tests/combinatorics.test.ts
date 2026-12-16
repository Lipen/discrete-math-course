import { describe, expect, test } from "bun:test";
import {
  type BallKind,
  type BoxKind,
  binomial,
  binomialBig,
  CASE_ROWS,
  CONFIG_CAP,
  countCase,
  countCaseBig,
  derangements,
  derangementsBig,
  derangementWitnesses,
  directDerangementCount,
  directOntoCount,
  factorial,
  factorialBig,
  falling,
  formatCount,
  generateConfigs,
  IE_GENERAL_FORMULA,
  IE_LIMITS,
  IE_PRESETS,
  IE_WITNESS_CAP,
  ieComparison,
  iePresetById,
  impossibleReason,
  inclusionExclusion,
  LIMITS,
  onto,
  ontoBig,
  ontoWitnesses,
  partitionsAtMost,
  partitionsAtMostBig,
  partitionsExactly,
  partitionsExactlyBig,
  pluralRu,
  RESTRICTIONS,
  type Restriction,
  stirling,
  stirlingBig,
  TWELVE_CASES,
  validateSize,
  WITNESS_SIZES,
  witnessFor,
} from "../src/labs/combinatorics/model";

describe("twelvefold way", () => {
  test("twelve distinct cases and four rows", () => {
    expect(CASE_ROWS.length).toBe(4);
    expect(RESTRICTIONS.length).toBe(3);
    expect(TWELVE_CASES.length).toBe(12);
    expect(new Set(TWELVE_CASES.map((item) => item.id)).size).toBe(12);
  });

  test("n = 3, k = 2 table", () => {
    const table: Array<[BallKind, BoxKind, Restriction, number]> = [
      ["labeled", "labeled", "any", 8],
      ["labeled", "labeled", "surjective", 6],
      ["labeled", "labeled", "injective", 0],
      ["unlabeled", "labeled", "any", 4],
      ["unlabeled", "labeled", "surjective", 2],
      ["unlabeled", "labeled", "injective", 0],
      ["labeled", "unlabeled", "any", 4],
      ["labeled", "unlabeled", "surjective", 3],
      ["labeled", "unlabeled", "injective", 0],
      ["unlabeled", "unlabeled", "any", 2],
      ["unlabeled", "unlabeled", "surjective", 1],
      ["unlabeled", "unlabeled", "injective", 0],
    ];
    for (const [balls, boxes, restriction, expected] of table) {
      expect(countCase(balls, boxes, restriction, 3, 2)).toBe(expected);
    }
  });

  test("Stirling and partition helpers", () => {
    expect(stirling(4, 2)).toBe(7);
    expect(stirling(4, 3)).toBe(6);
    expect(partitionsAtMost(4, 3)).toBe(4);
    expect(partitionsExactly(4, 2)).toBe(2);
    expect(partitionsExactly(4, 3)).toBe(1);
  });

  test("enumeration matches counts on a small grid", () => {
    for (const row of CASE_ROWS) {
      for (const restriction of RESTRICTIONS) {
        const total = countCase(row.balls, row.boxes, restriction.id, 4, 3);
        const page = generateConfigs(row.balls, row.boxes, restriction.id, 4, 3, 1000);
        expect(page.configs.length).toBe(total);
        expect(page.total).toBe(total);
        expect(page.truncated).toBe(false);
      }
    }
  });

  test("zero cases and witnesses for nontrivial cases", () => {
    expect(countCase("labeled", "labeled", "surjective", 2, 3)).toBe(0);
    expect(countCase("labeled", "labeled", "injective", 4, 2)).toBe(0);
    const onto = generateConfigs("labeled", "labeled", "surjective", 4, 3, 5);
    expect(onto.configs.length).toBe(5);
    expect(onto.truncated).toBe(true);
    const partitions = generateConfigs("unlabeled", "unlabeled", "any", 4, 2, 10);
    expect(partitions.configs).toEqual([
      { boxes: [], counts: [4] },
      { boxes: [], counts: [3, 1] },
      { boxes: [], counts: [2, 2] },
    ]);
  });

  test("enlarged bounds and formulas at n = 9, k = 7", () => {
    expect(validateSize(1, 1).ok).toBe(true);
    expect(validateSize(9, 7)).toEqual({ ok: true, errors: [] });
    expect(validateSize(10, 7).ok).toBe(false);
    expect(validateSize(9, 8).ok).toBe(false);
    expect(validateSize(0, 7).ok).toBe(false);
    expect(validateSize(4.5, 3).ok).toBe(false);
    expect(LIMITS).toEqual({ minN: 1, maxN: 9, minK: 1, maxK: 7, configCap: 120 });

    expect(factorial(9)).toBe(362880);
    expect(binomial(15, 9)).toBe(5005);
    expect(stirling(9, 7)).toBe(462);
    expect(falling(7, 7)).toBe(5040);
    expect(partitionsAtMost(9, 7)).toBe(28);
    expect(partitionsExactly(9, 7)).toBe(2);
    expect(stirling(10, 4)).toBe(34105);
    expect(stirlingBig(10, 4)).toBe(34105n);

    const n = 9;
    const k = 7;
    const table: Array<[BallKind, BoxKind, Restriction, number]> = [
      ["labeled", "labeled", "any", 40353607],
      ["labeled", "labeled", "surjective", 2328480],
      ["labeled", "labeled", "injective", 0],
      ["unlabeled", "labeled", "any", 5005],
      ["unlabeled", "labeled", "surjective", 28],
      ["unlabeled", "labeled", "injective", 0],
      ["labeled", "unlabeled", "any", 21110],
      ["labeled", "unlabeled", "surjective", 462],
      ["labeled", "unlabeled", "injective", 0],
      ["unlabeled", "unlabeled", "any", 28],
      ["unlabeled", "unlabeled", "surjective", 2],
      ["unlabeled", "unlabeled", "injective", 0],
    ];
    for (const [balls, boxes, restriction, expected] of table) {
      expect(countCase(balls, boxes, restriction, n, k)).toBe(expected);
      expect(countCaseBig(balls, boxes, restriction, n, k)).toBe(BigInt(expected));
    }
    expect(countCase("labeled", "labeled", "any", 9, 1)).toBe(1);
    expect(countCase("labeled", "labeled", "surjective", 9, 1)).toBe(1);
    expect(countCase("unlabeled", "unlabeled", "surjective", 9, 1)).toBe(1);
    expect(countCase("labeled", "labeled", "injective", 9, 1)).toBe(0);
  });

  test("impossible cases have explicit reasons and empty pages", () => {
    expect(impossibleReason("surjective", 2, 3)).toContain("n = 2 < k = 3");
    expect(impossibleReason("injective", 9, 7)).toContain("n = 9 > k = 7");
    expect(impossibleReason("surjective", 3, 3)).toBeNull();
    expect(impossibleReason("injective", 3, 3)).toBeNull();
    expect(impossibleReason("any", 9, 7)).toBeNull();
    expect(impossibleReason("any", -1, 2)).toContain("отрицательным");

    const onto = generateConfigs("labeled", "unlabeled", "surjective", 2, 3, 120);
    expect(onto).toEqual({ configs: [], total: 0, truncated: false });
    const injective = generateConfigs("labeled", "unlabeled", "injective", 9, 7, 120);
    expect(injective).toEqual({ configs: [], total: 0, truncated: false });
  });

  test("enumeration and witnesses agree across the enlarged grid", () => {
    for (const row of CASE_ROWS) {
      for (const restriction of RESTRICTIONS) {
        const total = countCase(row.balls, row.boxes, restriction.id, 9, 7);
        const page = generateConfigs(row.balls, row.boxes, restriction.id, 9, 7, CONFIG_CAP);
        expect(page.total).toBe(total);
        expect(page.configs.length).toBe(Math.min(total, CONFIG_CAP));
        expect(page.truncated).toBe(total > CONFIG_CAP);
        for (const config of page.configs) {
          expect(config.counts.reduce((sum, value) => sum + value, 0)).toBe(9);
          if (restriction.id === "surjective") {
            expect(config.counts.every((value) => value > 0)).toBe(true);
          }
          if (restriction.id === "injective") {
            expect(config.counts.every((value) => value <= 1)).toBe(true);
          }
          if (row.boxes === "labeled") {
            expect(config.counts.length).toBe(7);
          }
          if (row.balls === "labeled") {
            expect(config.boxes.length).toBe(config.counts.length);
            expect(config.boxes.every((box, index) => box.length === config.counts[index])).toBe(true);
            const balls = config.boxes.flat().sort((a, b) => a - b);
            expect(balls).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
          }
        }
      }
    }
    const allPartitions = generateConfigs("unlabeled", "unlabeled", "surjective", 8, 4, 1000);
    expect(allPartitions.configs.length).toBe(5);
    expect(allPartitions.truncated).toBe(false);
    const many = generateConfigs("labeled", "labeled", "surjective", 9, 7, 5);
    expect(many.configs.length).toBe(5);
    expect(many.total).toBe(2328480);
    expect(many.truncated).toBe(true);
  });

  test("exact BigInt arithmetic beyond the Number safe range", () => {
    expect(factorial(18)).toBe(6402373705728000);
    expect(factorial(19)).toBe(Number.POSITIVE_INFINITY);
    expect(factorialBig(25)).toBe(15511210043330985984000000n);
    expect(binomial(64, 32)).toBe(Number.POSITIVE_INFINITY);
    expect(binomialBig(64, 32)).toBe(1832624140942590534n);
    expect(binomialBig(100, 50)).toBe(100891344545564193334812497256n);
    expect(partitionsAtMost(50, 50)).toBe(204226);
    expect(partitionsAtMostBig(50, 50)).toBe(204226n);
    expect(partitionsExactlyBig(50, 10)).toBe(16928n);
    expect(partitionsExactly(9, 10)).toBe(0);

    expect(countCaseBig("labeled", "labeled", "any", 18, 8)).toBe(18014398509481984n);
    expect(countCase("labeled", "labeled", "any", 18, 8)).toBe(Number.POSITIVE_INFINITY);
    expect(Number.isSafeInteger(countCase("labeled", "labeled", "any", 18, 8))).toBe(false);
    expect(countCaseBig("labeled", "labeled", "surjective", 20, 7)).toBe(56163512390086080n);
    expect(countCase("labeled", "labeled", "surjective", 20, 7)).toBe(Number.POSITIVE_INFINITY);
    expect(countCase("labeled", "labeled", "any", 9, 7)).toBeLessThan(Number.MAX_SAFE_INTEGER);
  });

  test("large-size witness panel data respects the cap and selected case", () => {
    expect(WITNESS_SIZES.length).toBeGreaterThan(0);
    for (const size of WITNESS_SIZES) {
      expect(validateSize(size.n, size.k).ok).toBe(true);
    }
    const capped = witnessFor("labeled", "labeled", "any", 9, 7, CONFIG_CAP);
    expect(capped).toEqual({
      n: 9,
      k: 7,
      total: 40353607n,
      shown: 120,
      capped: true,
      impossible: null,
    });
    const complete = witnessFor("unlabeled", "unlabeled", "any", 9, 7, CONFIG_CAP);
    expect(complete.total).toBe(28n);
    expect(complete.shown).toBe(28);
    expect(complete.capped).toBe(false);
    const zero = witnessFor("labeled", "labeled", "injective", 9, 7, CONFIG_CAP);
    expect(zero.total).toBe(0n);
    expect(zero.shown).toBe(0);
    expect(zero.capped).toBe(false);
    expect(zero.impossible).toContain("n = 9 > k = 7");

    for (const size of WITNESS_SIZES) {
      for (const row of CASE_ROWS) {
        for (const restriction of RESTRICTIONS) {
          const page = generateConfigs(row.balls, row.boxes, restriction.id, size.n, size.k, 8);
          const witness = witnessFor(row.balls, row.boxes, restriction.id, size.n, size.k, 8);
          expect(witness.total).toBe(countCaseBig(row.balls, row.boxes, restriction.id, size.n, size.k));
          expect(witness.shown).toBe(page.configs.length);
          expect(witness.capped).toBe(witness.total > 8n);
          expect(witness.impossible).toBe(page.total === 0 ? impossibleReason(restriction.id, size.n, size.k) : null);
        }
      }
    }
  });

  test("Russian pluralization and count formatting", () => {
    const forms: [string, string, string] = ["конфигурация", "конфигурации", "конфигураций"];
    expect(pluralRu(0, ...forms)).toBe("конфигураций");
    expect(pluralRu(1, ...forms)).toBe("конфигурация");
    expect(pluralRu(2, ...forms)).toBe("конфигурации");
    expect(pluralRu(4, ...forms)).toBe("конфигурации");
    expect(pluralRu(5, ...forms)).toBe("конфигураций");
    expect(pluralRu(11, ...forms)).toBe("конфигураций");
    expect(pluralRu(12, ...forms)).toBe("конфигураций");
    expect(pluralRu(21, ...forms)).toBe("конфигурация");
    expect(pluralRu(22, ...forms)).toBe("конфигурации");
    expect(pluralRu(102, ...forms)).toBe("конфигурации");
    expect(pluralRu(111, ...forms)).toBe("конфигураций");
    expect(pluralRu(1000000000000000000001n, ...forms)).toBe("конфигурация");
    expect(pluralRu(1000000000000000000012n, ...forms)).toBe("конфигураций");

    expect(formatCount(36)).toBe("36");
    expect(formatCount(40353607)).toBe("40\u00a0353\u00a0607");
    expect(formatCount(40353607n)).toBe("40\u00a0353\u00a0607");
    expect(formatCount(0n)).toBe("0");
  });
});

describe("inclusion-exclusion and derangements", () => {
  test("presets, limits and general formula", () => {
    expect(IE_PRESETS.map((preset) => preset.id)).toEqual(["derangements", "surjections"]);
    expect(iePresetById("derangements").property).toContain("своём месте");
    expect(iePresetById("surjections").property).toContain("ящик");
    expect(iePresetById("unknown").id).toBe("derangements");
    expect(IE_LIMITS).toEqual({
      minN: 1,
      maxN: 8,
      minK: 1,
      maxK: 6,
      witnessCap: 12,
      compareMaxN: 6,
      directMaxObjects: 50000,
    });
    expect(IE_WITNESS_CAP).toBe(12);
    expect(IE_GENERAL_FORMULA).toContain("(-1)^{k+1}");
    expect(IE_GENERAL_FORMULA).toContain("\\cap");
    expect(IE_GENERAL_FORMULA).toContain("\\cup");
  });

  test("derangement numbers are exact in BigInt", () => {
    const expected = [1n, 0n, 1n, 2n, 9n, 44n, 265n, 1854n, 14833n, 133496n, 1334961n];
    for (let n = 0; n < expected.length; n++) {
      expect(derangementsBig(n)).toBe(expected[n]);
    }
    expect(derangements(4)).toBe(9);
    expect(derangements(19)).toBe(Number.POSITIVE_INFINITY);
    expect(Number.isSafeInteger(derangements(19))).toBe(false);
    expect(derangementsBig(19)).toBe(44750731559645106n);
    expect(derangementsBig(20)).toBe(895014631192902121n);
    expect(derangementsBig(-1)).toBe(0n);
    expect(derangementsBig(2.5)).toBe(0n);
  });

  test("surjection numbers match Stirling counts exactly", () => {
    expect(ontoBig(3, 2)).toBe(6n);
    expect(ontoBig(4, 3)).toBe(36n);
    expect(ontoBig(5, 3)).toBe(150n);
    expect(ontoBig(8, 6)).toBe(191520n);
    expect(ontoBig(9, 9)).toBe(factorialBig(9));
    for (let n = 0; n <= 8; n++) {
      for (let k = 0; k <= 6; k++) {
        expect(ontoBig(n, k)).toBe(factorialBig(k) * stirlingBig(n, k));
        expect(ontoBig(n, k)).toBe(countCaseBig("labeled", "labeled", "surjective", n, k));
      }
    }
    expect(ontoBig(0, 0)).toBe(1n);
    expect(ontoBig(0, 2)).toBe(0n);
    expect(ontoBig(3, 0)).toBe(0n);
    expect(ontoBig(2, 3)).toBe(0n);
    expect(ontoBig(5, 1)).toBe(1n);
    expect(ontoBig(20, 7)).toBe(56163512390086080n);
    expect(ontoBig(25, 5)).toBe(292402196893290120n);
    expect(onto(20, 7)).toBe(Number.POSITIVE_INFINITY);
    expect(Number.isSafeInteger(onto(20, 7))).toBe(false);
    expect(ontoBig(-1, 2)).toBe(0n);
    expect(ontoBig(2, -1)).toBe(0n);
  });

  test("inclusion-exclusion builds derangement terms and complement", () => {
    for (let n = 0; n <= 9; n++) {
      const result = inclusionExclusion("derangements", n);
      expect(result.preset).toBe("derangements");
      expect(result.n).toBe(n);
      expect(result.k).toBeNull();
      expect(result.eventCount).toBe(n);
      expect(result.universe).toBe(factorialBig(n));
      expect(result.union).toBe(result.universe - result.good);
      expect(result.good).toBe(derangementsBig(n));
      expect(result.terms.length).toBe(n);
      if (n > 0) {
        expect(result.terms[result.terms.length - 1].cumulative).toBe(result.union);
        expect(result.terms[0].contribution).toBe(result.naiveSum);
      } else {
        expect(result.naiveSum).toBe(0n);
      }
      if (n <= 8) {
        expect(result.direct).toBe(result.good);
      } else {
        expect(result.direct).toBeNull();
      }
      let running = 0n;
      for (const term of result.terms) {
        running += term.contribution;
        expect(term.cumulative).toBe(running);
        expect(term.subsets).toBe(binomialBig(n, term.k));
        expect(term.intersection).toBe(factorialBig(n - term.k));
        expect(term.sign).toBe(term.k % 2 === 1 ? 1 : -1);
        expect(term.exampleSubset).toEqual(Array.from({ length: term.k }, (_, index) => index + 1));
      }
    }

    const four = inclusionExclusion("derangements", 4);
    expect(four.eventLabel).toBe("неподвижная точка");
    expect(four.universe).toBe(24n);
    expect(four.naiveSum).toBe(24n);
    expect(four.union).toBe(15n);
    expect(four.good).toBe(9n);
    expect(four.direct).toBe(9n);
    expect(four.terms).toEqual([
      {
        k: 1,
        subsets: 4n,
        intersection: 6n,
        exampleSubset: [1],
        sign: 1,
        contribution: 24n,
        cumulative: 24n,
      },
      {
        k: 2,
        subsets: 6n,
        intersection: 2n,
        exampleSubset: [1, 2],
        sign: -1,
        contribution: -12n,
        cumulative: 12n,
      },
      {
        k: 3,
        subsets: 4n,
        intersection: 1n,
        exampleSubset: [1, 2, 3],
        sign: 1,
        contribution: 4n,
        cumulative: 16n,
      },
      {
        k: 4,
        subsets: 1n,
        intersection: 1n,
        exampleSubset: [1, 2, 3, 4],
        sign: -1,
        contribution: -1n,
        cumulative: 15n,
      },
    ]);
    expect(four.generalFormula).toBe(IE_GENERAL_FORMULA);
    expect(four.unionFormula).toContain("\\binom{4}{k}");
    expect(four.goodFormula).toContain("!4");
    expect(four.goodFormula).toContain("\\binom{4}{k}");

    const one = inclusionExclusion("derangements", 1);
    expect(one.universe).toBe(1n);
    expect(one.union).toBe(1n);
    expect(one.good).toBe(0n);
    expect(one.direct).toBe(0n);
    expect(one.terms.length).toBe(1);

    const zero = inclusionExclusion("derangements", 0);
    expect(zero.universe).toBe(1n);
    expect(zero.union).toBe(0n);
    expect(zero.good).toBe(1n);
    expect(zero.naiveSum).toBe(0n);
    expect(zero.terms).toEqual([]);

    const big = inclusionExclusion("derangements", 19);
    expect(big.good).toBe(44750731559645106n);
    expect(big.good).toBe(derangementsBig(19));
    expect(big.union).toBe(factorialBig(19) - big.good);
    expect(big.terms[big.terms.length - 1].cumulative).toBe(big.union);
    expect(big.direct).toBeNull();
  });

  test("inclusion-exclusion builds surjection terms and complement", () => {
    const fourThree = inclusionExclusion("surjections", 4, 3);
    expect(fourThree.preset).toBe("surjections");
    expect(fourThree.n).toBe(4);
    expect(fourThree.k).toBe(3);
    expect(fourThree.eventCount).toBe(3);
    expect(fourThree.eventLabel).toBe("пустой ящик");
    expect(fourThree.universe).toBe(81n);
    expect(fourThree.naiveSum).toBe(48n);
    expect(fourThree.union).toBe(45n);
    expect(fourThree.good).toBe(36n);
    expect(fourThree.direct).toBe(36n);
    expect(fourThree.terms).toEqual([
      {
        k: 1,
        subsets: 3n,
        intersection: 16n,
        exampleSubset: [1],
        sign: 1,
        contribution: 48n,
        cumulative: 48n,
      },
      {
        k: 2,
        subsets: 3n,
        intersection: 1n,
        exampleSubset: [1, 2],
        sign: -1,
        contribution: -3n,
        cumulative: 45n,
      },
      {
        k: 3,
        subsets: 1n,
        intersection: 0n,
        exampleSubset: [1, 2, 3],
        sign: 1,
        contribution: 0n,
        cumulative: 45n,
      },
    ]);
    expect(fourThree.unionFormula).toContain("\\binom{3}{i}");
    expect(fourThree.goodFormula).toContain("S(4,3)");
    expect(fourThree.goodFormula).toContain("3^{4}");

    for (let n = 0; n <= 8; n++) {
      for (let k = 0; k <= 6; k++) {
        const result = inclusionExclusion("surjections", n, k);
        expect(result.k).toBe(k);
        expect(result.eventCount).toBe(k);
        expect(result.universe).toBe(BigInt(k) ** BigInt(n));
        expect(result.union).toBe(result.universe - result.good);
        expect(result.good).toBe(ontoBig(n, k));
        expect(result.terms.length).toBe(k);
        if (k > 0) {
          expect(result.naiveSum).toBe(BigInt(k) * BigInt(k - 1) ** BigInt(n));
          expect(result.terms[result.terms.length - 1].cumulative).toBe(result.union);
        } else {
          expect(result.naiveSum).toBe(0n);
          expect(result.terms).toEqual([]);
        }
        if (result.direct !== null) expect(result.direct).toBe(result.good);
      }
    }

    const impossible = inclusionExclusion("surjections", 2, 3);
    expect(impossible.universe).toBe(9n);
    expect(impossible.naiveSum).toBe(12n);
    expect(impossible.union).toBe(9n);
    expect(impossible.good).toBe(0n);
    expect(impossible.direct).toBe(0n);

    const emptyDomain = inclusionExclusion("surjections", 0, 2);
    expect(emptyDomain.universe).toBe(1n);
    expect(emptyDomain.naiveSum).toBe(2n);
    expect(emptyDomain.union).toBe(1n);
    expect(emptyDomain.good).toBe(0n);
    expect(emptyDomain.terms[1].intersection).toBe(1n);

    const zeroBoxes = inclusionExclusion("surjections", 3, 0);
    expect(zeroBoxes.universe).toBe(0n);
    expect(zeroBoxes.union).toBe(0n);
    expect(zeroBoxes.good).toBe(0n);
    expect(zeroBoxes.terms).toEqual([]);

    const emptyBoth = inclusionExclusion("surjections", 0, 0);
    expect(emptyBoth.universe).toBe(1n);
    expect(emptyBoth.good).toBe(1n);
    expect(emptyBoth.direct).toBe(1n);

    const big = inclusionExclusion("surjections", 20, 7);
    expect(big.good).toBe(56163512390086080n);
    expect(big.good).toBe(ontoBig(20, 7));
    expect(big.universe).toBe(7n ** 20n);
    expect(big.union).toBe(big.universe - big.good);
    expect(big.terms[big.terms.length - 1].cumulative).toBe(big.union);
    expect(big.direct).toBeNull();
  });

  test("direct enumeration agrees with formulas and caps large spaces", () => {
    for (let n = 0; n <= 8; n++) {
      expect(directDerangementCount(n)).toBe(derangementsBig(n));
    }
    expect(directDerangementCount(8)).toBe(14833n);
    expect(directDerangementCount(9)).toBeNull();
    expect(directDerangementCount(-1)).toBeNull();
    expect(directDerangementCount(2.5)).toBeNull();

    expect(directOntoCount(3, 2)).toBe(6n);
    expect(directOntoCount(4, 3)).toBe(36n);
    expect(directOntoCount(5, 3)).toBe(150n);
    expect(directOntoCount(7, 4)).toBe(ontoBig(7, 4));
    expect(directOntoCount(6, 6)).toBe(720n);
    expect(directOntoCount(2, 3)).toBe(0n);
    expect(directOntoCount(0, 2)).toBe(0n);
    expect(directOntoCount(0, 0)).toBe(1n);
    expect(directOntoCount(8, 4)).toBeNull();
    expect(directOntoCount(8, 6)).toBeNull();
    expect(directOntoCount(-1, 2)).toBeNull();
    expect(directOntoCount(2, 2.5)).toBeNull();
    expect(directOntoCount(21, 1)).toBeNull();
  });

  test("concrete witnesses are valid, lexicographic and capped", () => {
    const derangementsOfFour = derangementWitnesses(4, IE_WITNESS_CAP);
    expect(derangementsOfFour.length).toBe(9);
    expect(derangementsOfFour[0]).toEqual([2, 1, 4, 3]);
    expect(new Set(derangementsOfFour.map((item) => item.join(","))).size).toBe(9);
    for (const permutation of derangementsOfFour) {
      expect(permutation.slice().sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
      expect(permutation.every((value, index) => value !== index + 1)).toBe(true);
    }
    expect(derangementWitnesses(4, 5).length).toBe(5);
    expect(derangementWitnesses(8, 12).length).toBe(12);
    for (const permutation of derangementWitnesses(8, 12)) {
      expect(permutation.every((value, index) => value !== index + 1)).toBe(true);
      expect(permutation.slice().sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    }
    expect(derangementWitnesses(1)).toEqual([]);
    expect(derangementWitnesses(0)).toEqual([[]]);
    expect(derangementWitnesses(4, 0)).toEqual([]);

    const ontoFourThree = ontoWitnesses(4, 3, IE_WITNESS_CAP);
    expect(ontoFourThree.length).toBe(12);
    expect(ontoFourThree[0]).toEqual([0, 0, 1, 2]);
    const allOnto = ontoWitnesses(4, 3, 1000);
    expect(allOnto.length).toBe(36);
    expect(new Set(allOnto.map((item) => item.join(","))).size).toBe(36);
    for (const mapping of allOnto) {
      expect(mapping.length).toBe(4);
      expect(new Set(mapping).size).toBe(3);
      expect(mapping.every((box) => Number.isInteger(box) && box >= 0 && box < 3)).toBe(true);
    }
    expect(ontoWitnesses(2, 2)).toEqual([
      [0, 1],
      [1, 0],
    ]);
    expect(ontoWitnesses(2, 3)).toEqual([]);
    expect(ontoWitnesses(0, 0)).toEqual([[]]);
    expect(ontoWitnesses(1, 1)).toEqual([[0]]);
    expect(ontoWitnesses(0, 2)).toEqual([]);
    expect(ontoWitnesses(3, -1)).toEqual([]);
    expect(derangementWitnesses(-1)).toEqual([]);
  });

  test("naive vs IE comparison rows for small n", () => {
    const ders = ieComparison("derangements", 3, IE_LIMITS.compareMaxN);
    expect(ders.length).toBe(6);
    expect(ders[3]).toEqual({
      n: 4,
      universe: 24n,
      naiveSum: 24n,
      union: 15n,
      good: 9n,
      direct: 9n,
    });
    expect(ders[0]).toEqual({
      n: 1,
      universe: 1n,
      naiveSum: 1n,
      union: 1n,
      good: 0n,
      direct: 0n,
    });
    for (const row of ders) {
      expect(row.universe - row.union).toBe(row.good);
      expect(row.direct).toBe(row.good);
      expect(row.naiveSum).toBeGreaterThanOrEqual(row.union);
    }

    const ontos = ieComparison("surjections", 3, 6);
    expect(ontos.length).toBe(6);
    expect(ontos[0]).toEqual({
      n: 1,
      universe: 3n,
      naiveSum: 6n,
      union: 3n,
      good: 0n,
      direct: 0n,
    });
    expect(ontos[2]).toEqual({
      n: 3,
      universe: 27n,
      naiveSum: 24n,
      union: 21n,
      good: 6n,
      direct: 6n,
    });
    expect(ontos[3]).toEqual({
      n: 4,
      universe: 81n,
      naiveSum: 48n,
      union: 45n,
      good: 36n,
      direct: 36n,
    });
    for (const row of ontos) {
      expect(row.universe - row.union).toBe(row.good);
      expect(row.direct).toBe(row.good);
    }

    expect(ieComparison("derangements", 3, 100).length).toBe(IE_LIMITS.maxN);
    expect(ieComparison("derangements", 3, -4)).toEqual([]);
  });

  test("invalid inclusion-exclusion inputs stay safe", () => {
    const badDerangements = inclusionExclusion("derangements", -1);
    expect(badDerangements.universe).toBe(0n);
    expect(badDerangements.good).toBe(0n);
    expect(badDerangements.terms).toEqual([]);
    expect(badDerangements.direct).toBeNull();

    const badSurjections = inclusionExclusion("surjections", 3, -2);
    expect(badSurjections.union).toBe(0n);
    expect(badSurjections.good).toBe(0n);
    expect(badSurjections.terms).toEqual([]);

    const fractional = inclusionExclusion("surjections", 2.5, 2);
    expect(fractional.good).toBe(0n);
    expect(fractional.terms).toEqual([]);
  });
});
