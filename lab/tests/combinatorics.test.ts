import { describe, expect, test } from "bun:test";
import {
  type BallKind,
  type BoxKind,
  CASE_ROWS,
  countCase,
  generateConfigs,
  partitionsAtMost,
  partitionsExactly,
  RESTRICTIONS,
  type Restriction,
  stirling,
  TWELVE_CASES,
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
});
