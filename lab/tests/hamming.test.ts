import { describe, expect, test } from "bun:test";
import { codeword, corrected, received, syndrome } from "../src/labs/hamming/code";

describe("Hamming (7,4)", () => {
  test("codeword for 1011", () => {
    expect(codeword([1, 0, 1, 1])).toEqual([0, 1, 1, 0, 0, 1, 1]);
  });

  test("each single-bit error is located and corrected", () => {
    const code = codeword([1, 0, 1, 1]);
    for (let position = 1; position <= 7; position++) {
      const row = received(code, 1 << (position - 1));
      const check = syndrome(row);
      expect(check.value).toBe(position);
      expect(corrected(row, check.value)).toEqual(code);
    }
  });

  test("two errors are not corrected to the original codeword", () => {
    const code = codeword([1, 0, 1, 1]);
    const row = received(code, 0b11);
    const check = syndrome(row);
    expect(corrected(row, check.value)).not.toEqual(code);
  });
});
