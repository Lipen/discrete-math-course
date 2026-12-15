/* Hamming (7,4) code: parity bits, syndrome and single-error correction.
   Extended Hamming (8,4,4) appends an overall parity bit for SECDED. */
import { popcount } from "../../core/bits";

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

export function codeword(data: number[]): number[] {
  const [d1, d2, d3, d4] = data;
  return [d1 ^ d2 ^ d4, d1 ^ d3 ^ d4, d1, d2 ^ d3 ^ d4, d2, d3, d4];
}

export function overallParity(row: number[]): number {
  return row.reduce((acc, bit) => acc ^ bit, 0);
}

export function extendedCodeword(data: number[]): number[] {
  const code = codeword(data);
  return [...code, overallParity(code)];
}

export function received(code: number[], mask: number): number[] {
  return code.map((bit, index) => (mask & (1 << index) ? bit ^ 1 : bit));
}

export function syndrome(row: number[]): Syndrome {
  const s1 = row[0] ^ row[2] ^ row[4] ^ row[6];
  const s2 = row[1] ^ row[2] ^ row[5] ^ row[6];
  const s4 = row[3] ^ row[4] ^ row[5] ^ row[6];
  return { s1, s2, s4, value: s4 * 4 + s2 * 2 + s1 };
}

export function corrected(row: number[], value: number): number[] {
  const out = row.slice();
  if (value >= 1 && value <= 7) out[value - 1] ^= 1;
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
  const position = check.value === 0 ? 8 : check.value;
  if (position >= 1 && position <= word.length) word[position - 1] ^= 1;
  return { syndrome: check, parity, outcome: "single", position, word };
}

export function errorCount(mask: number): number {
  return popcount(mask);
}
