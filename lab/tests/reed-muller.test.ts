import { describe, expect, test } from "bun:test";
import {
  affineCoeffsFromRm,
  basisRows,
  binaryInnerProduct,
  binomialCoefficient,
  codeword,
  correctable,
  decode,
  distance,
  EXTENDED_HAMMING_LABELS,
  EXTENDED_HAMMING_POSITION_ORDER,
  encodeRmMessage,
  extendedHammingChecks,
  extendedHammingLinkTable,
  generatorLayers,
  generatorMatrix,
  isSelfDualRm,
  isSelfOrthogonalRm,
  monomials,
  PRESETS,
  rm13ToExtendedHamming,
  rmCodeword,
  rmDuality,
  rmExpressionTex,
  rmGenerator,
  rmParameters,
  weightDistributionRm,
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

describe("Reed-Muller generator matrix, spectrum and duality", () => {
  test("layered generator G has monomial rows and binomial layer sizes", () => {
    const generator = rmGenerator(4, 2);
    expect(generator).toMatchObject({ m: 4, r: 2, n: 16, k: 11 });
    expect(generator.layers.map((layer) => layer.degree)).toEqual([0, 1, 2]);
    expect(generator.layers.map((layer) => layer.count)).toEqual([1, 4, 6]);
    expect(generator.layers.map((layer) => layer.offset)).toEqual([0, 1, 5]);
    expect(generator.layers.map((layer) => layer.count)).toEqual([
      binomialCoefficient(4, 0),
      binomialCoefficient(4, 1),
      binomialCoefficient(4, 2),
    ]);
    expect(generator.layers.flatMap((layer) => layer.rows)).toEqual(generator.rows);
    expect(generator.rows).toHaveLength(11);
    expect(generator.rows.every((row) => row.bits.length === 16)).toBe(true);
    expect(generator.layers.map((layer) => layer.rows[0].weight)).toEqual([16, 8, 4]);
    expect(generator.rows.every((row) => row.weight >= 4)).toBe(true);
    expect(generatorMatrix(4, 2)).toEqual(generator.rows.map((row) => row.bits));
    expect(generatorMatrix(4, 2)).toEqual(basisRows(4, 2).map((row) => row.bits));

    for (let m = 2; m <= 5; m++) {
      for (let r = 0; r <= m; r++) {
        const matrix = rmGenerator(m, r);
        const expectedK = Array.from({ length: r + 1 }, (_, i) => binomialCoefficient(m, i)).reduce(
          (sum, value) => sum + value,
          0,
        );
        expect(matrix.k).toBe(expectedK);
        expect(matrix.n).toBe(1 << m);
        expect(matrix.layers).toHaveLength(r + 1);
        expect(matrix.layers.map((layer) => layer.count).reduce((sum, value) => sum + value, 0)).toBe(expectedK);
        expect(rmParameters(m, r)).toMatchObject({
          n: 1 << m,
          k: expectedK,
          d: 1 << (m - r),
        });
        expect(generatorLayers(m, r).every((layer) => layer.rows.every((row) => row.degree === layer.degree))).toBe(
          true,
        );
        expect(matrix.rows.some((row) => row.weight === 1 << (m - r))).toBe(true);
      }
    }
  });

  test("a message is encoded by XORing selected rows of G", () => {
    const message = [1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1];
    const rows = generatorMatrix(4, 2);
    const expected = rows.reduce(
      (word, row, index) => (message[index] ? word.map((bit, position) => bit ^ row[position]) : word),
      new Array(16).fill(0) as number[],
    );
    expect(encodeRmMessage(4, 2, message)).toEqual(expected);
    expect(encodeRmMessage(4, 2, message)).toEqual(rmCodeword(4, 2, message));

    const single = encodeRmMessage(4, 2, [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]);
    expect(single).toEqual(rows[4]);
    const flipped = message.map((bit, index) => (index === 4 ? bit ^ 1 : bit));
    expect(encodeRmMessage(4, 2, flipped)).toEqual(expected.map((bit, position) => bit ^ rows[4][position]));
  });

  test("weight distributions match known RM spectra and MacWilliams for RM(3,5)", () => {
    const rm13 = weightDistributionRm(3, 1);
    expect(rm13).toMatchObject({ exact: true, method: "formula", total: 16, minWeight: 4, minCount: 14 });
    expect(rm13.buckets).toEqual([
      { weight: 0, count: 1 },
      { weight: 4, count: 14 },
      { weight: 8, count: 1 },
    ]);

    const rm24 = weightDistributionRm(4, 2);
    expect(rm24).toMatchObject({ exact: true, method: "enumerated", total: 2048, minWeight: 4, minCount: 140 });
    expect(rm24.buckets).toEqual([
      { weight: 0, count: 1 },
      { weight: 4, count: 140 },
      { weight: 6, count: 448 },
      { weight: 8, count: 870 },
      { weight: 10, count: 448 },
      { weight: 12, count: 140 },
      { weight: 16, count: 1 },
    ]);

    const rm15 = weightDistributionRm(5, 1);
    expect(rm15.buckets).toEqual([
      { weight: 0, count: 1 },
      { weight: 16, count: 62 },
      { weight: 32, count: 1 },
    ]);

    const rm35 = weightDistributionRm(5, 3);
    expect(rm35).toMatchObject({ exact: true, method: "macwilliams", total: 2 ** 26, minWeight: 4, minCount: 1240 });
    expect(rm35.buckets).toEqual([
      { weight: 0, count: 1 },
      { weight: 4, count: 1240 },
      { weight: 6, count: 27776 },
      { weight: 8, count: 330460 },
      { weight: 10, count: 2011776 },
      { weight: 12, count: 7063784 },
      { weight: 14, count: 14721280 },
      { weight: 16, count: 18796230 },
      { weight: 18, count: 14721280 },
      { weight: 20, count: 7063784 },
      { weight: 22, count: 2011776 },
      { weight: 24, count: 330460 },
      { weight: 26, count: 27776 },
      { weight: 28, count: 1240 },
      { weight: 32, count: 1 },
    ]);

    const rm45 = weightDistributionRm(5, 4);
    expect(rm45).toMatchObject({ exact: true, method: "formula", total: 2 ** 31, minWeight: 2, minCount: 496 });
    expect(rm45.buckets.every((bucket) => bucket.weight % 2 === 0)).toBe(true);
    expect(rm45.buckets.find((bucket) => bucket.weight === 30)?.count).toBe(496);
    expect(rm45.buckets.reduce((sum, bucket) => sum + bucket.count, 0)).toBe(2 ** 31);
  });

  test("duality, self-orthogonality and self-duality follow r and m", () => {
    expect(rmDuality(3, 1)).toEqual({
      dualOrder: 1,
      dualK: 4,
      selfOrthogonal: true,
      selfDual: true,
      allEven: true,
    });
    expect(rmDuality(4, 2)).toEqual({
      dualOrder: 1,
      dualK: 5,
      selfOrthogonal: false,
      selfDual: false,
      allEven: true,
    });
    expect(rmDuality(5, 1)).toEqual({
      dualOrder: 3,
      dualK: 26,
      selfOrthogonal: true,
      selfDual: false,
      allEven: true,
    });
    expect(rmDuality(5, 2)).toEqual({
      dualOrder: 2,
      dualK: 16,
      selfOrthogonal: true,
      selfDual: true,
      allEven: true,
    });
    expect(rmDuality(5, 5)).toEqual({
      dualOrder: null,
      dualK: 0,
      selfOrthogonal: false,
      selfDual: false,
      allEven: false,
    });
    expect(isSelfOrthogonalRm(3, 1)).toBe(true);
    expect(isSelfDualRm(3, 1)).toBe(true);
    expect(isSelfOrthogonalRm(5, 1)).toBe(true);
    expect(isSelfDualRm(5, 1)).toBe(false);
    expect(isSelfDualRm(5, 2)).toBe(true);
    expect(isSelfDualRm(4, 2)).toBe(false);

    const rm13Rows = rmGenerator(3, 1).rows;
    for (const row of rm13Rows) {
      expect(row.weight % 2).toBe(0);
      for (const other of rm13Rows) expect(binaryInnerProduct(row.bits, other.bits)).toBe(0);
    }
    const rm25Rows = rmGenerator(5, 2).rows;
    for (let i = 0; i < rm25Rows.length; i++) {
      for (let j = i; j < rm25Rows.length; j++) {
        expect(binaryInnerProduct(rm25Rows[i].bits, rm25Rows[j].bits)).toBe(0);
      }
    }
    const rm24Rows = rmGenerator(4, 2).rows;
    const x1x2 = rm24Rows.find((row) => row.tex === "x_1 x_2");
    const x3x4 = rm24Rows.find((row) => row.tex === "x_3 x_4");
    expect(x1x2 && x3x4).toBeTruthy();
    expect(binaryInnerProduct(x1x2?.bits ?? [], x3x4?.bits ?? [])).toBe(1);
  });

  test("RM(1,3) codewords are the extended Hamming code (8,4,4)", () => {
    expect([...EXTENDED_HAMMING_POSITION_ORDER].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(EXTENDED_HAMMING_LABELS).toHaveLength(8);
    expect(rm13ToExtendedHamming(codeword(3, [0, 1, 0, 0])).join("")).toBe("10101010");

    const rows = extendedHammingLinkTable();
    expect(rows).toHaveLength(16);
    expect(new Set(rows.map((row) => row.hammingWord.join(""))).size).toBe(16);
    const weights = new Map<number, number>();
    for (const row of rows) {
      expect(row.hammingWord).toEqual(rm13ToExtendedHamming(row.rmWord));
      expect(extendedHammingChecks(row.hammingWord)).toEqual([0, 0, 0, 0]);
      expect(wordWeight(row.hammingWord)).toBe(row.weight);
      weights.set(row.weight, (weights.get(row.weight) ?? 0) + 1);
    }
    expect([...weights.entries()].sort((a, b) => a[0] - b[0])).toEqual([
      [0, 1],
      [4, 14],
      [8, 1],
    ]);
  });
});
