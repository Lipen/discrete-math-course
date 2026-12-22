/* Hamming (7,4) code and extended (8,4,4) code over GF(2).
   Matrices H and G, syndrome, decoding, distance and packing bounds. */
import { popcount } from "../../core/bits";

export type Matrix = number[][];

export interface Syndrome {
  s1: number;
  s2: number;
  s4: number;
  value: number;
}

export interface ExtendedDecode {
  syndrome: Syndrome;
  parity: number;
  outcome: "none" | "single" | "double";
  position: number | null;
  word: number[];
}

export interface CodewordEntry {
  message: number[];
  word: number[];
  weight: number;
}

export interface CodewordDistance extends CodewordEntry {
  distance: number;
}

export interface WeightBucket {
  weight: number;
  count: number;
}

export interface PackingInfo {
  n: number;
  k: number;
  codewords: number;
  ballSize: number;
  covered: number;
  space: number;
  perfect: boolean;
}

export const HAMMING_N = 7;
export const HAMMING_K = 4;
export const EXTENDED_N = 8;
export const PARITY_POSITIONS = [1, 2, 4] as const;
export const DATA_POSITIONS = [3, 5, 6, 7] as const;

/* Natural code-position order (p1, p2, d1, p4, d2, d3, d4).
   Rows are checks s1, s2, s4; columns are binary positions 1..7. */
export const PARITY_CHECK_H: Matrix = [
  [1, 0, 1, 0, 1, 0, 1],
  [0, 1, 1, 0, 0, 1, 1],
  [0, 0, 0, 1, 1, 1, 1],
];

/* Rows are the images of unit messages e1, e2, e3, e4; c = (m G^T)^T. */
export const GENERATOR_G: Matrix = [
  [1, 1, 1, 0, 0, 0, 0],
  [1, 0, 0, 1, 1, 0, 0],
  [0, 1, 0, 1, 0, 1, 0],
  [1, 1, 0, 1, 0, 0, 1],
];

/* Extended code adds overall parity p0 in position 8 and its check row. */
export const EXTENDED_PARITY_CHECK_H: Matrix = [
  [1, 0, 1, 0, 1, 0, 1, 0],
  [0, 1, 1, 0, 0, 1, 1, 0],
  [0, 0, 0, 1, 1, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1, 1],
];

export const EXTENDED_GENERATOR_G: Matrix = [
  [1, 1, 1, 0, 0, 0, 0, 1],
  [1, 0, 0, 1, 1, 0, 0, 1],
  [0, 1, 0, 1, 0, 1, 0, 1],
  [1, 1, 0, 1, 0, 0, 1, 0],
];

/* 0-based natural column indices in data-first order:
   (d1, d2, d3, d4, p1, p2, p4), plus p0 for the extended code. */
export const SYSTEMATIC_ORDER = [2, 4, 5, 6, 0, 1, 3];
export const EXTENDED_SYSTEMATIC_ORDER = [...SYSTEMATIC_ORDER, 7];

export function parityCheckFor(extended = false): Matrix {
  return extended ? EXTENDED_PARITY_CHECK_H : PARITY_CHECK_H;
}

export function generatorFor(extended = false): Matrix {
  return extended ? EXTENDED_GENERATOR_G : GENERATOR_G;
}

export function systematicOrder(extended = false): number[] {
  return [...(extended ? EXTENDED_SYSTEMATIC_ORDER : SYSTEMATIC_ORDER)];
}

/* ---------- GF(2) linear algebra ---------- */

export function transpose(matrix: Matrix): Matrix {
  if (matrix.length === 0) return [];
  return matrix[0].map((_, column) => matrix.map((row) => row[column]));
}

export function gf2MatVec(matrix: Matrix, vector: number[]): number[] {
  return matrix.map((row) => {
    let bit = 0;
    for (let column = 0; column < row.length; column++) {
      bit ^= row[column] & 1 & (vector[column] & 1);
    }
    return bit;
  });
}

export function gf2MatMul(a: Matrix, b: Matrix): Matrix {
  const transposed = transpose(b);
  return a.map((row) =>
    transposed.map((column) => {
      let bit = 0;
      for (let index = 0; index < row.length; index++) {
        bit ^= row[index] & 1 & (column[index] & 1);
      }
      return bit;
    }),
  );
}

export function isZeroMatrix(matrix: Matrix): boolean {
  return matrix.every((row) => row.every((value) => (value & 1) === 0));
}

export function isOrthogonal(generator: Matrix, parityCheck: Matrix): boolean {
  return isZeroMatrix(gf2MatMul(generator, transpose(parityCheck)));
}

export function permuteVector(vector: number[], order: number[]): number[] {
  return order.map((index) => vector[index]);
}

export function permuteColumns(matrix: Matrix, order: number[]): Matrix {
  return matrix.map((row) => order.map((index) => row[index]));
}

/* ---------- Matrices and column lookup ---------- */

export function hColumn(position: number, extended = false): number[] {
  const matrix = parityCheckFor(extended);
  return matrix.map((row) => row[position - 1] & 1);
}

export function findColumn(matrix: Matrix, column: number[]): number | null {
  if (matrix.length === 0 || column.length !== matrix.length) return null;
  const width = matrix[0].length;
  for (let candidate = 0; candidate < width; candidate++) {
    let matches = true;
    for (let row = 0; row < matrix.length; row++) {
      if ((matrix[row][candidate] & 1) !== (column[row] & 1)) {
        matches = false;
        break;
      }
    }
    if (matches) return candidate + 1;
  }
  return null;
}

export function systematicGenerator(extended = false): Matrix {
  return permuteColumns(generatorFor(extended), systematicOrder(extended));
}

export function systematicP(extended = false): Matrix {
  return systematicGenerator(extended).map((row) => row.slice(HAMMING_K));
}

/* H = (P^T | I_(n-k)) for G = (I_k | P). */
export function systematicParityCheck(extended = false): Matrix {
  const rows = transpose(systematicP(extended));
  const checks = extended ? EXTENDED_N - HAMMING_K : HAMMING_N - HAMMING_K;
  return rows.map((row, index) => [
    ...row,
    ...Array.from({ length: checks }, (_, column) => (index === column ? 1 : 0)),
  ]);
}

/* ---------- Encoding, decoding and syndromes ---------- */

export function encodeMessage(message: number[], extended = false): number[] {
  const generator = generatorFor(extended);
  return gf2MatVec(transpose(generator), message);
}

export function codeword(data: number[]): number[] {
  return encodeMessage(data, false);
}

export function overallParity(row: number[]): number {
  return row.reduce((acc, bit) => acc ^ (bit & 1), 0);
}

export function extendedCodeword(data: number[]): number[] {
  return encodeMessage(data, true);
}

export function systematicCodeword(data: number[], extended = false): number[] {
  return permuteVector(encodeMessage(data, extended), systematicOrder(extended));
}

export function received(code: number[], mask: number): number[] {
  return code.map((bit, index) => (mask & (1 << index) ? bit ^ 1 : bit));
}

export function syndromeVector(row: number[], extended = false): number[] {
  const matrix = parityCheckFor(extended);
  const width = matrix[0].length;
  const vector =
    row.length >= width ? row.slice(0, width) : [...row, ...Array.from({ length: width - row.length }, () => 0)];
  return gf2MatVec(matrix, vector);
}

export function syndrome(row: number[]): Syndrome {
  const [s1, s2, s4] = gf2MatVec(PARITY_CHECK_H, row.slice(0, HAMMING_N));
  return { s1, s2, s4, value: s1 + 2 * s2 + 4 * s4 };
}

export function corrected(row: number[], value: number): number[] {
  const out = row.slice();
  if (value >= 1 && value <= HAMMING_N) out[value - 1] ^= 1;
  return out;
}

export function decodeExtended(row: number[]): ExtendedDecode {
  const check = syndrome(row);
  const parity = overallParity(row);
  const word = row.slice();
  if (parity === 0) {
    if (check.value === 0) {
      return { syndrome: check, parity, outcome: "none", position: null, word };
    }
    return { syndrome: check, parity, outcome: "double", position: null, word };
  }
  const full = syndromeVector(row, true);
  const resolved = findColumn(EXTENDED_PARITY_CHECK_H, full) ?? (check.value === 0 ? 8 : check.value);
  if (resolved >= 1 && resolved <= word.length) word[resolved - 1] ^= 1;
  return { syndrome: check, parity, outcome: "single", position: resolved, word };
}

export function errorCount(mask: number): number {
  return popcount(mask);
}

export function isCodeword(word: number[], extended = false): boolean {
  return syndromeVector(word, extended).every((bit) => bit === 0);
}

/* ---------- Enumerating the code, weights and distance ---------- */

export function weight(vector: number[]): number {
  let total = 0;
  for (const bit of vector) total += bit & 1;
  return total;
}

export function hammingDistance(a: number[], b: number[]): number {
  let total = 0;
  for (let index = 0; index < a.length; index++) {
    total += (a[index] ^ (b[index] ?? 0)) & 1;
  }
  return total;
}

export function messageList(): number[][] {
  return Array.from({ length: 1 << HAMMING_K }, (_, index) =>
    Array.from({ length: HAMMING_K }, (_, bit) => (index >> (HAMMING_K - 1 - bit)) & 1),
  );
}

export function codewordTable(extended = false, systematic = false): CodewordEntry[] {
  const order = systematic ? systematicOrder(extended) : null;
  return messageList().map((message) => {
    const natural = encodeMessage(message, extended);
    const word = order ? permuteVector(natural, order) : natural;
    return { message, word, weight: weight(word) };
  });
}

export function enumerateCodewords(extended = false, systematic = false): number[][] {
  return codewordTable(extended, systematic).map((entry) => entry.word);
}

export function weightDistribution(extended = false): WeightBucket[] {
  const counts = new Map<number, number>();
  for (const entry of codewordTable(extended)) {
    counts.set(entry.weight, (counts.get(entry.weight) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([bucketWeight, count]) => ({ weight: bucketWeight, count }));
}

export function minimumDistance(extended = false): number {
  const words = enumerateCodewords(extended);
  let minimum = Infinity;
  for (let first = 0; first < words.length; first++) {
    for (let second = first + 1; second < words.length; second++) {
      minimum = Math.min(minimum, hammingDistance(words[first], words[second]));
    }
  }
  return minimum;
}

export function minimumNonzeroWeight(extended = false): number {
  let minimum = Infinity;
  for (const word of enumerateCodewords(extended)) {
    const current = weight(word);
    if (current > 0) minimum = Math.min(minimum, current);
  }
  return minimum;
}

function binomial(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  let result = 1;
  for (let index = 1; index <= r; index++) {
    result = (result * (n - r + index)) / index;
  }
  return Math.round(result);
}

export function hammingPacking(extended = false, radius = 1): PackingInfo {
  const n = extended ? EXTENDED_N : HAMMING_N;
  const k = HAMMING_K;
  let ballSize = 0;
  for (let errors = 0; errors <= radius; errors++) ballSize += binomial(n, errors);
  const codewords = 1 << k;
  const covered = codewords * ballSize;
  const space = 1 << n;
  return { n, k, codewords, ballSize, covered, space, perfect: covered === space };
}

export function codewordDistances(row: number[], extended = false): CodewordDistance[] {
  return codewordTable(extended).map((entry) => ({
    ...entry,
    distance: hammingDistance(entry.word, row),
  }));
}

export function nearestCodewords(row: number[], extended = false): CodewordDistance[] {
  const entries = codewordDistances(row, extended);
  let minimum = Infinity;
  for (const entry of entries) minimum = Math.min(minimum, entry.distance);
  return entries.filter((entry) => entry.distance === minimum);
}

/* ---------- Standard array: cosets, leaders and nearest-codeword lookup ---------- */

export interface StandardArrayRow {
  leader: number[];
  weight: number;
  syndrome: number[];
  ties: number;
  words: number[][];
}

export interface StandardArray {
  n: number;
  k: number;
  extended: boolean;
  columns: CodewordEntry[];
  rows: StandardArrayRow[];
  perfect: boolean;
}

export interface StandardArrayCell {
  row: number;
  column: number;
  leader: number[];
  codeword: number[];
  message: number[];
  word: number[];
  ties: number;
}

function allBinaryVectors(n: number): number[][] {
  return Array.from({ length: 1 << n }, (_, value) =>
    Array.from({ length: n }, (_, bit) => (value >> (n - 1 - bit)) & 1),
  );
}

function xorVectors(a: number[], b: number[]): number[] {
  return a.map((bit, index) => (bit ^ (b[index] ?? 0)) & 1);
}

function compareVectors(a: number[], b: number[]): number {
  for (let index = 0; index < Math.min(a.length, b.length); index++) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return a.length - b.length;
}

function positionValue(bits: number[]): number {
  return bits.reduce((value, bit, index) => value | ((bit & 1) << index), 0);
}

export function standardArray(extended = false): StandardArray {
  const n = extended ? EXTENDED_N : HAMMING_N;
  const columns = codewordTable(extended);
  const groups = new Map<string, number[][]>();

  for (const vector of allBinaryVectors(n)) {
    const key = syndromeVector(vector, extended).join("");
    const group = groups.get(key);
    if (group) group.push(vector);
    else groups.set(key, [vector]);
  }

  const rows: StandardArrayRow[] = [...groups.values()].map((members) => {
    let bestWeight = Infinity;
    let bestLeader: number[] | null = null;
    let ties = 0;

    for (const member of members) {
      const memberWeight = weight(member);
      if (memberWeight < bestWeight) {
        bestWeight = memberWeight;
        bestLeader = member;
        ties = 1;
      } else if (memberWeight === bestWeight) {
        ties += 1;
        if (bestLeader === null || positionValue(member) < positionValue(bestLeader)) {
          bestLeader = member;
        }
      }
    }

    const leader = bestLeader ?? members[0];
    return {
      leader,
      weight: bestWeight,
      syndrome: syndromeVector(leader, extended),
      ties,
      words: columns.map((entry) => xorVectors(leader, entry.word)),
    };
  });

  rows.sort(
    (a, b) =>
      a.weight - b.weight ||
      positionValue(a.leader) - positionValue(b.leader) ||
      positionValue(a.syndrome) - positionValue(b.syndrome),
  );

  return {
    n,
    k: HAMMING_K,
    extended,
    columns,
    rows,
    perfect: hammingPacking(extended).perfect,
  };
}

export function locateInStandardArray(array: StandardArray, word: number[]): StandardArrayCell | null {
  if (word.length !== array.n) return null;
  const key = syndromeVector(word, array.extended).join("");
  const rowIndex = array.rows.findIndex((row) => row.syndrome.join("") === key);
  if (rowIndex < 0) return null;
  const row = array.rows[rowIndex];
  const codeword = xorVectors(row.leader, word);
  const columnIndex = array.columns.findIndex((entry) => compareVectors(entry.word, codeword) === 0);
  if (columnIndex < 0) return null;
  const column = array.columns[columnIndex];
  return {
    row: rowIndex,
    column: columnIndex,
    leader: row.leader,
    codeword: column.word,
    message: column.message,
    word,
    ties: row.ties,
  };
}
