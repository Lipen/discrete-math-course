import { describe, expect, test } from "bun:test";
import {
  affineCoeffsFromRm,
  basisRows,
  codeword,
  correctable,
  decode,
  distance,
  monomials,
  PRESETS,
  rmCodeword,
  rmExpressionTex,
  rmParameters,
  wordWeight,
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
    expect(rows.map((row) => row.weight)).toEqual([8, 4, 4, 4]);
  });

  test("RM(1,6) decodes 64-bit words up to 15 errors", () => {
    expect(distance(6)).toBe(32);
    expect(correctable(6)).toBe(15);
    expect(rmParameters(6, 1)).toEqual({ n: 64, k: 7, d: 32, t: 15, rate: 7 / 64 });
    const coeffs = [1, 0, 1, 1, 0, 1, 0];
    const sent = codeword(6, coeffs);
    expect(sent).toHaveLength(64);
    const received = sent.slice();
    for (let position = 0; position < 15; position++) received[position] ^= 1;
    const result = decode(6, received, sent);
    expect(result.coeffs).toEqual(coeffs);
    expect(result.codeword).toEqual(sent);
    expect(result.errorCount).toBe(15);
    expect(result.correct).toBe(true);
    expect(result.guaranteed).toBe(true);
  });

  test("general RM(r,m) encoder matches the affine encoder at r=1", () => {
    const cases: Array<{ m: number; coeffs: number[] }> = [
      { m: 2, coeffs: [1, 1, 0] },
      { m: 3, coeffs: [1, 1, 0, 0] },
      { m: 5, coeffs: [0, 1, 0, 1, 0, 1] },
      { m: 6, coeffs: [1, 0, 1, 1, 0, 1, 0] },
    ];
    for (const item of cases) {
      expect(rmCodeword(item.m, 1, item.coeffs)).toEqual(codeword(item.m, item.coeffs));
    }
  });

  test("RM(r,m) encoder xor-sums selected basis rows and respects minimum weight", () => {
    const single = rmCodeword(3, 2, [0, 0, 0, 0, 1, 0, 0]);
    expect(single.join("")).toBe("00000011");
    expect(wordWeight(single)).toBe(2);
    expect(wordWeight(single)).toBe(rmParameters(3, 2).d);

    const left = [1, 0, 1, 0, 1, 0, 0];
    const right = [0, 1, 1, 0, 0, 1, 0];
    const sum = left.map((bit, index) => bit ^ right[index]);
    const leftWord = rmCodeword(3, 2, left);
    const rightWord = rmCodeword(3, 2, right);
    expect(leftWord.map((bit, index) => bit ^ rightWord[index])).toEqual(rmCodeword(3, 2, sum));
    expect(rmCodeword(3, 2, sum)).toEqual(
      basisRows(3, 2).reduce(
        (word, row, index) => (sum[index] ? word.map((bit, position) => bit ^ row.bits[position]) : word),
        new Array(8).fill(0) as number[],
      ),
    );

    const rows = basisRows(5, 2);
    expect(rows).toHaveLength(16);
    expect(rows.map((row) => row.tex).slice(0, 2)).toEqual(["1", "x_1"]);
    expect(rows.every((row) => row.weight >= 8)).toBe(true);
    expect(rows.filter((row) => row.weight === 8)).toHaveLength(10);
    expect(rows.filter((row) => row.degree === 2).every((row) => row.weight === 8)).toBe(true);
    expect(rmParameters(5, 2)).toEqual({ n: 32, k: 16, d: 8, t: 3, rate: 0.5 });
    expect(rmParameters(5, 5)).toEqual({ n: 32, k: 32, d: 1, t: 0, rate: 1 });
    expect(rmParameters(2, 0)).toEqual({ n: 4, k: 1, d: 4, t: 1, rate: 0.25 });
  });

  test("RM(r,m) expressions and weights match the constructed codeword", () => {
    expect(rmExpressionTex(3, 2, [1, 0, 0, 0, 1, 0, 0])).toBe("1 \\oplus x_1 x_2");
    expect(rmExpressionTex(3, 2, [0, 0, 0, 0, 0, 0, 0])).toBe("0");
    const coeffs = [0, 1, 0, 1, 1, 0, 0];
    const word = rmCodeword(3, 2, coeffs);
    expect(rmExpressionTex(3, 2, coeffs)).toBe("x_1 \\oplus x_3 \\oplus x_1 x_2");
    expect(wordWeight(word)).toBeGreaterThanOrEqual(rmParameters(3, 2).d);
  });

  test("loading RM(0,m) or RM(1,m) coefficients into the decoder keeps the word", () => {
    const affineCoeffs = [1, 1, 0, 1];
    expect(affineCoeffsFromRm(3, 1, affineCoeffs)).toEqual(affineCoeffs);
    expect(codeword(3, affineCoeffsFromRm(3, 1, affineCoeffs) ?? [])).toEqual(rmCodeword(3, 1, affineCoeffs));

    const repeated = affineCoeffsFromRm(3, 0, [1]);
    expect(repeated).toEqual([1, 0, 0, 0]);
    expect(codeword(3, repeated ?? [])).toEqual(rmCodeword(3, 0, [1]));
    expect(affineCoeffsFromRm(3, 2, [1, 0, 0, 0, 0, 0, 0])).toBeNull();
  });
});
