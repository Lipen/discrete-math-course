import { describe, expect, test } from "bun:test";
import { isChallengeAnswer, normalizeChallengeAnswer } from "../src/labs/shared/challenge";

describe("challenge card validator", () => {
  test("normalizes case, spaces, and trailing punctuation", () => {
    expect(normalizeChallengeAnswer("  Позиция   6. ")).toBe("позиция 6");
    expect(normalizeChallengeAnswer("6?")).toBe("6");
    expect(normalizeChallengeAnswer("")).toBe("");
  });

  test("accepts listed answer variants and rejects empty or wrong answers", () => {
    const accepted = ["6", "позиция 6", "поз. 6"];
    expect(isChallengeAnswer("6", accepted)).toBe(true);
    expect(isChallengeAnswer("ПОЗИЦИЯ  6", accepted)).toBe(true);
    expect(isChallengeAnswer("5", accepted)).toBe(false);
    expect(isChallengeAnswer("   ", accepted)).toBe(false);
  });
});
