/* Hamming (7,4) code: parity bits, syndrome and single-error correction. */
import { popcount } from "../../core/bits";

export interface Syndrome {
  s1: number;
  s2: number;
  s4: number;
  value: number;
}

export function codeword(data: number[]): number[] {
  const [d1, d2, d3, d4] = data;
  return [d1 ^ d2 ^ d4, d1 ^ d3 ^ d4, d1, d2 ^ d3 ^ d4, d2, d3, d4];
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

export function errorCount(mask: number): number {
  return popcount(mask);
}
