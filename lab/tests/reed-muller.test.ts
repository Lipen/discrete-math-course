import { describe, expect, test } from "bun:test";
import {
  basisRows,
  codeword,
  correctable,
  decode,
  monomials,
  PRESETS,
  rmParameters,
} from "../src/labs/reed-muller/model";

describe("Reed-Muller RM(1,m)", () => {
  test("book codewords for m=2", () => {
    expect(codeword(2, [0, 1, 0]).join("")).toBe("0011");
    expect(codeword(2, [0, 1, 1]).join("")).toBe("0110");
    expect(codeword(2, [1, 1, 0]).join("")).toBe("1100");
  });

  test("the book example 1 xor x1 with a fifth-bit error", () => {
    expect(codeword(3, [1, 1, 0, 0]).join("")).toBe("11110000");
    const sent = codeword(3, [1, 1, 0, 0]);
    const received = sent.slice();
    received[4] ^= 1;
    const result = decode(3, received, sent);
    expect(result.coeffs).toEqual([1, 1, 0, 0]);
    expect(result.codeword).toEqual(sent);
    expect(result.errorCount).toBe(1);
    expect(result.correct).toBe(true);
    expect(result.guaranteed).toBe(true);
  });

  test("every one-bit error in RM(1,3) is corrected", () => {
    const code = codeword(3, [0, 1, 1, 1]);
    for (let position = 0; position < 8; position++) {
      const received = code.slice();
      received[position] ^= 1;
      const result = decode(3, received, code);
      expect(result.coeffs).toEqual([0, 1, 1, 1]);
      expect(result.correct).toBe(true);
    }
  });

  test("m=2 has zero correction radius and can tie", () => {
    const sent = codeword(2, [0, 1, 0]);
    const received = sent.slice();
    received[0] ^= 1;
    const result = decode(2, received, sent);
    expect(correctable(2)).toBe(0);
    expect(result.tie).toBe(true);
    expect(result.guaranteed).toBe(false);
  });

  test("parameters and presets are coherent", () => {
    expect(rmParameters(3, 1)).toEqual({ n: 8, k: 4, d: 4, t: 1, rate: 0.5 });
    expect(rmParameters(5, 1)).toEqual({ n: 32, k: 6, d: 16, t: 7, rate: 6 / 32 });
    for (const preset of PRESETS) {
      const code = codeword(preset.m, preset.coeffs);
      const received = code.slice();
      for (const position of preset.errors) received[position] ^= 1;
      const result = decode(preset.m, received, code);
      expect(result.errorCount).toBe(preset.errors.length);
      expect(result.coeffs).toEqual(preset.coeffs);
    }
  });

  test("higher-order RM(r,m) dimensions and basis weights", () => {
    expect(monomials(3, 1)).toHaveLength(4);
    expect(monomials(3, 2)).toHaveLength(7);
    expect(rmParameters(3, 2)).toMatchObject({ n: 8, k: 7, d: 2, t: 0 });
    const rows = basisRows(3, 1);
    expect(rows.map((row) => row.bits.join(""))).toEqual(["11111111", "00001111", "00110011", "01010101"]);
  });
});
