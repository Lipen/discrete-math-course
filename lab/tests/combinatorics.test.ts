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
  factorial,
  factorialBig,
  falling,
  formatCount,
  generateConfigs,
  impossibleReason,
  LIMITS,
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
