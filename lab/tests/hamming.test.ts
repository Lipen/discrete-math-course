import { describe, expect, test } from "bun:test";
import {
  codeword,
  corrected,
  decodeExtended,
  extendedCodeword,
  overallParity,
  received,
  syndrome,
} from "../src/labs/hamming/code";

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

describe("extended Hamming (8,4,4)", () => {
  test("appends an overall parity bit so the extended word has even parity", () => {
    expect(extendedCodeword([1, 0, 0, 0])).toEqual([1, 1, 1, 0, 0, 0, 0, 1]);
    expect(extendedCodeword([1, 0, 1, 1])).toEqual([0, 1, 1, 0, 0, 1, 1, 0]);
    for (const data of [
      [0, 0, 0, 0],
      [0, 0, 0, 1],
      [1, 0, 0, 0],
      [1, 0, 1, 1],
      [1, 1, 1, 1],
    ]) {
      expect(overallParity(extendedCodeword(data))).toBe(0);
    }
  });

  test("each single-bit error, including the parity bit, is corrected", () => {
    const code = extendedCodeword([1, 0, 1, 1]);
    for (let position = 1; position <= 8; position++) {
      const row = received(code, 1 << (position - 1));
      const result = decodeExtended(row);
      expect(result.outcome).toBe("single");
      expect(result.position).toBe(position);
      expect(result.word).toEqual(code);
    }
  });

  test("every pair of errors is detected and left uncorrected", () => {
    const code = extendedCodeword([1, 0, 1, 1]);
    for (let first = 0; first < 8; first++) {
      for (let second = first + 1; second < 8; second++) {
        const mask = (1 << first) | (1 << second);
        const row = received(code, mask);
        const result = decodeExtended(row);
        expect(result.outcome).toBe("double");
        expect(result.position).toBeNull();
        expect(result.word).toEqual(row);
        expect(result.word).not.toEqual(code);
      }
    }
  });
});
