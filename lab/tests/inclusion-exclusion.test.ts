import { describe, expect, test } from "bun:test";
import { binomialBig, factorialBig, stirlingBig } from "../src/domain/counting";
import { countCaseBig } from "../src/labs/combinatorics/model";
import {
  derangements,
  derangementsBig,
  derangementWitnesses,
  directDerangementCount,
  directOntoCount,
  IE_GENERAL_FORMULA,
  IE_LIMITS,
  IE_PRESETS,
  IE_WITNESS_CAP,
  ieComparison,
  iePresetById,
  inclusionExclusion,
  onto,
  ontoBig,
  ontoWitnesses,
} from "../src/labs/inclusion-exclusion/model";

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
      compareMaxN: 8,
      directMaxObjects: 50000,
    });
    expect(IE_WITNESS_CAP).toBe(12);
    expect(IE_GENERAL_FORMULA).toContain("(-1)^{r+1}");
    expect(IE_GENERAL_FORMULA).toContain("\\sum_{r=1}^{n}");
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
    expect(fourThree.generalFormula).toContain("A_k");
    expect(fourThree.generalFormula).toContain("\\sum_{r=1}^{k}");
    expect(fourThree.generalFormula).not.toContain("A_n");
    expect(fourThree.generalFormula).not.toBe(IE_GENERAL_FORMULA);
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
    expect(ders.length).toBe(8);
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
