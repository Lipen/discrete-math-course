import { describe, expect, test } from "bun:test";
import {
  codeword,
  codewordDistances,
  codewordTable,
  corrected,
  decodeExtended,
  EXTENDED_GENERATOR_G,
  EXTENDED_PARITY_CHECK_H,
  encodeMessage,
  enumerateCodewords,
  extendedCodeword,
  findColumn,
  GENERATOR_G,
  gf2MatMul,
  gf2MatVec,
  hammingDistance,
  hammingPacking,
  hColumn,
  isCodeword,
  isOrthogonal,
  isZeroMatrix,
  locateInStandardArray,
  messageList,
  minimumDistance,
  minimumNonzeroWeight,
  nearestCodewords,
  overallParity,
  PARITY_CHECK_H,
  permuteColumns,
  permuteVector,
  received,
  SYSTEMATIC_ORDER,
  standardArray,
  syndrome,
  syndromeVector,
  systematicCodeword,
  systematicGenerator,
  systematicOrder,
  systematicP,
  systematicParityCheck,
  transpose,
  weight,
  weightDistribution,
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

describe("matrices and GF(2) linear algebra", () => {
  test("H has binary position columns and G has unit-message rows", () => {
    expect(PARITY_CHECK_H).toEqual([
      [1, 0, 1, 0, 1, 0, 1],
      [0, 1, 1, 0, 0, 1, 1],
      [0, 0, 0, 1, 1, 1, 1],
    ]);
    expect(GENERATOR_G).toEqual([
      [1, 1, 1, 0, 0, 0, 0],
      [1, 0, 0, 1, 1, 0, 0],
      [0, 1, 0, 1, 0, 1, 0],
      [1, 1, 0, 1, 0, 0, 1],
    ]);
    for (let position = 1; position <= 7; position++) {
      expect(hColumn(position)).toEqual([position & 1 ? 1 : 0, position & 2 ? 1 : 0, position & 4 ? 1 : 0]);
    }
    expect(transpose(PARITY_CHECK_H)).toHaveLength(7);
  });

  test("H r^T equals the syndrome and columns locate single errors", () => {
    const row = [0, 1, 1, 0, 0, 1, 0];
    expect(gf2MatVec(PARITY_CHECK_H, row)).toEqual([1, 1, 1]);
    expect(syndromeVector(row)).toEqual([1, 1, 1]);
    expect(syndrome(row)).toEqual({ s1: 1, s2: 1, s4: 1, value: 7 });
    expect(findColumn(PARITY_CHECK_H, [1, 1, 1])).toBe(7);
    for (let position = 1; position <= 7; position++) {
      const code = codeword([1, 0, 1, 1]);
      const single = received(code, 1 << (position - 1));
      expect(syndrome(single).value).toBe(position);
      expect(findColumn(PARITY_CHECK_H, syndromeVector(single))).toBe(position);
    }
    expect(findColumn(PARITY_CHECK_H, [0, 0, 0])).toBeNull();
  });

  test("c = mG for all 16 messages and H c^T = 0, G H^T = 0", () => {
    expect(isOrthogonal(GENERATOR_G, PARITY_CHECK_H)).toBe(true);
    expect(isZeroMatrix(gf2MatMul(GENERATOR_G, transpose(PARITY_CHECK_H)))).toBe(true);
    expect(messageList()).toHaveLength(16);
    expect(new Set(messageList().map((m) => m.join(""))).size).toBe(16);
    for (const message of messageList()) {
      const word = codeword(message);
      expect(word).toEqual(encodeMessage(message));
      // mG = (G^T m^T)^T: summing rows chosen by the message bits.
      const fromRows = Array.from({ length: 7 }, (_, column) =>
        message.reduce((acc, bit, row) => acc ^ (bit & GENERATOR_G[row][column]), 0),
      );
      expect(word).toEqual(fromRows);
      expect(isCodeword(word)).toBe(true);
      expect(syndrome(word)).toEqual({ s1: 0, s2: 0, s4: 0, value: 0 });
      expect(gf2MatVec(transpose(GENERATOR_G), message)).toEqual(word);
    }
    expect(
      gf2MatVec(
        [
          [1, 1, 0],
          [0, 1, 1],
        ],
        [1, 1, 0],
      ),
    ).toEqual([0, 1]);
  });

  test("enumeration, weights, distance and perfect packing", () => {
    const words = enumerateCodewords();
    expect(words).toHaveLength(16);
    expect(new Set(words.map((word) => word.join(""))).size).toBe(16);
    expect(codewordTable().map((entry) => entry.weight)).toEqual(words.map((word) => weight(word)));
    expect(weightDistribution()).toEqual([
      { weight: 0, count: 1 },
      { weight: 3, count: 7 },
      { weight: 4, count: 7 },
      { weight: 7, count: 1 },
    ]);
    expect(minimumDistance()).toBe(3);
    expect(minimumNonzeroWeight()).toBe(3);
    const packing = hammingPacking();
    expect(packing).toEqual({
      n: 7,
      k: 4,
      codewords: 16,
      ballSize: 8,
      covered: 128,
      space: 128,
      perfect: true,
    });
    expect(16 * (1 + 7)).toBe(128);
    expect(128).toBe(2 ** 7);
  });

  test("nearest codeword decoding and distances", () => {
    const code = codeword([1, 0, 1, 1]);
    const oneError = received(code, 1 << 4);
    expect(nearestCodewords(oneError)).toEqual([{ message: [1, 0, 1, 1], word: code, weight: 4, distance: 1 }]);
    const twoErrors = received(code, 0b11);
    const nearest = nearestCodewords(twoErrors);
    expect(nearest).toHaveLength(1);
    expect(nearest[0].word).not.toEqual(code);
    expect(nearest[0].distance).toBe(1);
    expect(codewordDistances(oneError).find((entry) => entry.word.join("") === code.join(""))?.distance).toBe(1);
    expect(hammingDistance([1, 0, 1, 1, 0], [1, 0, 0, 0, 1])).toBe(3);
  });
});

describe("systematic (data-first) form", () => {
  test("permutation and G' = (I_4 | P), H' = (P^T | I_3)", () => {
    expect(SYSTEMATIC_ORDER).toEqual([2, 4, 5, 6, 0, 1, 3]);
    expect(systematicOrder()).toEqual(SYSTEMATIC_ORDER);
    expect(systematicOrder(true)).toEqual([...SYSTEMATIC_ORDER, 7]);
    expect(permuteVector([0, 1, 2, 3, 4, 5, 6], SYSTEMATIC_ORDER)).toEqual([2, 4, 5, 6, 0, 1, 3]);
    expect(permuteColumns(PARITY_CHECK_H, SYSTEMATIC_ORDER)).toEqual(systematicParityCheck());
    expect(systematicGenerator()).toEqual([
      [1, 0, 0, 0, 1, 1, 0],
      [0, 1, 0, 0, 1, 0, 1],
      [0, 0, 1, 0, 0, 1, 1],
      [0, 0, 0, 1, 1, 1, 1],
    ]);
    expect(systematicP()).toEqual([
      [1, 1, 0],
      [1, 0, 1],
      [0, 1, 1],
      [1, 1, 1],
    ]);
    expect(systematicParityCheck()).toEqual([
      [1, 1, 0, 1, 1, 0, 0],
      [1, 0, 1, 1, 0, 1, 0],
      [0, 1, 1, 1, 0, 0, 1],
    ]);
    expect(isOrthogonal(systematicGenerator(), systematicParityCheck())).toBe(true);
    expect(systematicCodeword([1, 0, 1, 1])).toEqual([1, 0, 1, 1, 0, 1, 0]);
    expect(permuteVector(codeword([1, 0, 1, 1]), SYSTEMATIC_ORDER)).toEqual(systematicCodeword([1, 0, 1, 1]));
    for (const entry of codewordTable(false, true)) {
      expect(gf2MatVec(systematicParityCheck(), entry.word)).toEqual([0, 0, 0]);
      expect(entry.word.slice(0, 4)).toEqual(entry.message);
    }
  });
});

describe("extended Hamming (8,4,4)", () => {
  test("adds an overall parity bit and explicit extended matrices", () => {
    expect(extendedCodeword([1, 0, 0, 0])).toEqual([1, 1, 1, 0, 0, 0, 0, 1]);
    expect(extendedCodeword([1, 0, 1, 1])).toEqual([0, 1, 1, 0, 0, 1, 1, 0]);
    expect(EXTENDED_GENERATOR_G).toEqual([
      [1, 1, 1, 0, 0, 0, 0, 1],
      [1, 0, 0, 1, 1, 0, 0, 1],
      [0, 1, 0, 1, 0, 1, 0, 1],
      [1, 1, 0, 1, 0, 0, 1, 0],
    ]);
    expect(EXTENDED_PARITY_CHECK_H).toEqual([
      [1, 0, 1, 0, 1, 0, 1, 0],
      [0, 1, 1, 0, 0, 1, 1, 0],
      [0, 0, 0, 1, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
    ]);
    expect(isOrthogonal(EXTENDED_GENERATOR_G, EXTENDED_PARITY_CHECK_H)).toBe(true);
    for (const data of [
      [0, 0, 0, 0],
      [0, 0, 0, 1],
      [1, 0, 0, 0],
      [1, 0, 1, 1],
      [1, 1, 1, 1],
    ]) {
      const code = extendedCodeword(data);
      expect(code).toEqual(encodeMessage(data, true));
      expect(overallParity(code)).toBe(0);
      expect(isCodeword(code, true)).toBe(true);
      expect(syndromeVector(code, true)).toEqual([0, 0, 0, 0]);
    }
    for (let position = 1; position <= 7; position++) {
      expect(hColumn(position, true)).toEqual([...hColumn(position), 1]);
    }
    expect(hColumn(8, true)).toEqual([0, 0, 0, 1]);
  });

  test("distance 4, weight distribution and non-perfect packing", () => {
    const words = enumerateCodewords(true);
    expect(words).toHaveLength(16);
    expect(new Set(words.map((word) => word.join(""))).size).toBe(16);
    expect(codewordTable(true).every((entry) => entry.word.length === 8 && entry.weight % 2 === 0)).toBe(true);
    expect(weightDistribution(true)).toEqual([
      { weight: 0, count: 1 },
      { weight: 4, count: 14 },
      { weight: 8, count: 1 },
    ]);
    expect(minimumDistance(true)).toBe(4);
    expect(minimumNonzeroWeight(true)).toBe(4);
    const packing = hammingPacking(true);
    expect(packing).toEqual({
      n: 8,
      k: 4,
      codewords: 16,
      ballSize: 9,
      covered: 144,
      space: 256,
      perfect: false,
    });
  });

  test("each single-bit error, including the parity bit, is corrected", () => {
    const code = extendedCodeword([1, 0, 1, 1]);
    for (let position = 1; position <= 8; position++) {
      const row = received(code, 1 << (position - 1));
      const result = decodeExtended(row);
      expect(result.outcome).toBe("single");
      expect(result.position).toBe(position);
      expect(result.word).toEqual(code);
      const full = syndromeVector(row, true);
      expect(full).toEqual(hColumn(position, true));
      expect(findColumn(EXTENDED_PARITY_CHECK_H, full)).toBe(position);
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

  test("double errors tie between nearest codewords", () => {
    const code = extendedCodeword([1, 0, 1, 1]);
    const row = received(code, (1 << 3) | (1 << 5));
    const nearest = nearestCodewords(row, true);
    expect(nearest.length).toBeGreaterThan(1);
    expect(nearest.every((entry) => entry.distance === 2)).toBe(true);
    expect(nearest.some((entry) => entry.word.join("") === code.join(""))).toBe(true);
  });

  test("systematic extended form G' = (I_4 | P_ext), H' = (P_ext^T | I_4)", () => {
    expect(systematicGenerator(true)).toEqual([
      [1, 0, 0, 0, 1, 1, 0, 1],
      [0, 1, 0, 0, 1, 0, 1, 1],
      [0, 0, 1, 0, 0, 1, 1, 1],
      [0, 0, 0, 1, 1, 1, 1, 0],
    ]);
    expect(systematicP(true)).toEqual([
      [1, 1, 0, 1],
      [1, 0, 1, 1],
      [0, 1, 1, 1],
      [1, 1, 1, 0],
    ]);
    expect(systematicParityCheck(true)).toEqual([
      [1, 1, 0, 1, 1, 0, 0, 0],
      [1, 0, 1, 1, 0, 1, 0, 0],
      [0, 1, 1, 1, 0, 0, 1, 0],
      [1, 1, 1, 0, 0, 0, 0, 1],
    ]);
    expect(isOrthogonal(systematicGenerator(true), systematicParityCheck(true))).toBe(true);
    expect(systematicCodeword([1, 0, 1, 1], true)).toEqual([1, 0, 1, 1, 0, 1, 0, 0]);
    expect(permuteVector(extendedCodeword([1, 0, 1, 1]), systematicOrder(true))).toEqual(
      systematicCodeword([1, 0, 1, 1], true),
    );
    for (const entry of codewordTable(true, true)) {
      expect(entry.word.slice(0, 4)).toEqual(entry.message);
      expect(gf2MatVec(systematicParityCheck(true), entry.word)).toEqual([0, 0, 0, 0]);
    }
  });
});

describe("standard array", () => {
  test("(7,4) splits into eight cosets with unique weight-1 leaders", () => {
    const array = standardArray();
    expect(array.n).toBe(7);
    expect(array.columns).toHaveLength(16);
    expect(array.rows).toHaveLength(8);
    expect(array.perfect).toBe(true);
    expect(array.rows.map((row) => row.weight)).toEqual([0, 1, 1, 1, 1, 1, 1, 1]);
    expect(array.rows.map((row) => row.leader.join(""))).toEqual([
      "0000000",
      "1000000",
      "0100000",
      "0010000",
      "0001000",
      "0000100",
      "0000010",
      "0000001",
    ]);
    expect(array.rows.every((row) => row.ties === 1)).toBe(true);
    expect(array.rows[0].words.map((word) => word.join(""))).toEqual(array.columns.map((entry) => entry.word.join("")));

    const seen = new Set<string>();
    for (const row of array.rows) {
      for (const column of array.columns) {
        const word = row.words[array.columns.indexOf(column)];
        expect(syndromeVector(word)).toEqual(row.syndrome);
        const cell = locateInStandardArray(array, word);
        expect(cell).toEqual({
          row: array.rows.indexOf(row),
          column: array.columns.indexOf(column),
          leader: row.leader,
          codeword: column.word,
          message: column.message,
          word,
          ties: row.ties,
        });
        const nearest = nearestCodewords(word);
        expect(row.weight).toBe(nearest[0].distance);
        expect(nearest).toHaveLength(row.ties);
        expect(nearest.some((entry) => entry.word.join("") === column.word.join(""))).toBe(true);
        seen.add(word.join(""));
      }
    }
    expect(seen.size).toBe(128);
    expect(locateInStandardArray(array, [0, 0, 0])).toBeNull();
  });

  test("(8,4,4) has sixteen cosets and weight-2 leader ties", () => {
    const array = standardArray(true);
    expect(array.n).toBe(8);
    expect(array.columns).toHaveLength(16);
    expect(array.rows).toHaveLength(16);
    expect(array.perfect).toBe(false);
    expect(array.rows.filter((row) => row.weight === 0)).toHaveLength(1);
    expect(array.rows.filter((row) => row.weight === 1)).toHaveLength(8);
    expect(array.rows.filter((row) => row.weight === 2)).toHaveLength(7);
    expect(array.rows.filter((row) => row.weight === 2).every((row) => row.ties === 4)).toBe(true);

    const seen = new Set<string>();
    for (const row of array.rows) {
      for (const word of row.words) {
        const cell = locateInStandardArray(array, word);
        expect(cell).not.toBeNull();
        if (!cell) continue;
        const nearest = nearestCodewords(word, true);
        expect(row.weight).toBe(nearest[0].distance);
        expect(nearest).toHaveLength(row.ties);
        expect(nearest.some((entry) => entry.word.join("") === cell.codeword.join(""))).toBe(true);
        seen.add(word.join(""));
      }
    }
    expect(seen.size).toBe(256);
  });
});
