/* Shared exact counting helpers: factorials, binomials, Stirling numbers, partitions and formatting. */

export function pluralRu(value: number | bigint, one: string, few: string, many: string): string {
  let mod10: number;
  let mod100: number;
  if (typeof value === "bigint") {
    const magnitude = value < 0n ? -value : value;
    mod10 = Number(magnitude % 10n);
    mod100 = Number(magnitude % 100n);
  } else {
    const magnitude = Number.isFinite(value) ? Math.abs(Math.trunc(value)) : 0;
    mod10 = magnitude % 10;
    mod100 = magnitude % 100;
  }
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

export function formatCount(value: number | bigint): string {
  const negative = typeof value === "bigint" ? value < 0n : value < 0;
  const magnitude =
    typeof value === "bigint" ? (negative ? -value : value).toString() : String(Math.abs(Math.trunc(value)));
  const grouped = magnitude.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return negative ? `−${grouped}` : grouped;
}

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

export function safeNumber(value: bigint): number {
  if (value > MAX_SAFE_BIGINT || value < -MAX_SAFE_BIGINT) return Number.POSITIVE_INFINITY;
  return Number(value);
}

export function factorialBig(n: number): bigint {
  if (!Number.isInteger(n) || n < 0) return 0n;
  let value = 1n;
  for (let i = 2; i <= n; i++) value *= BigInt(i);
  return value;
}

export function factorial(n: number): number {
  return safeNumber(factorialBig(n));
}

export function binomialBig(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) return 0n;
  const pick = Math.min(k, n - k);
  let value = 1n;
  for (let i = 1; i <= pick; i++) value = (value * BigInt(n - pick + i)) / BigInt(i);
  return value;
}

export function binomial(n: number, k: number): number {
  return safeNumber(binomialBig(n, k));
}

const stirlingRows = new Map<number, bigint[]>();

export function stirlingRow(n: number): bigint[] {
  const cached = stirlingRows.get(n);
  if (cached) return cached;
  let row: bigint[] = n < 0 ? [] : [1n];
  if (n >= 0) {
    for (let i = 1; i <= n; i++) {
      const next = new Array<bigint>(i + 1).fill(0n);
      for (let j = 1; j <= i; j++) {
        next[j] = BigInt(j) * (row[j] ?? 0n) + (row[j - 1] ?? 0n);
      }
      row = next;
    }
  }
  stirlingRows.set(n, row);
  return row;
}

export function stirlingBig(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0) return 0n;
  return stirlingRow(n)[k] ?? 0n;
}

export function stirling(n: number, k: number): number {
  return safeNumber(stirlingBig(n, k));
}

export function fallingBig(k: number, n: number): bigint {
  if (!Number.isInteger(k) || !Number.isInteger(n) || k < 0 || n < 0 || n > k) return 0n;
  let value = 1n;
  for (let i = 0; i < n; i++) value *= BigInt(k - i);
  return value;
}

export function falling(k: number, n: number): number {
  return safeNumber(fallingBig(k, n));
}

function partitionsAtMostBigUnchecked(n: number, k: number): bigint {
  const dp = new Array<bigint>(n + 1).fill(0n);
  dp[0] = 1n;
  const maxPart = Math.min(k, n);
  for (let part = 1; part <= maxPart; part++) {
    for (let sum = part; sum <= n; sum++) dp[sum] += dp[sum - part];
  }
  return dp[n];
}

export function partitionsAtMostBig(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k)) return 0n;
  if (n === 0) return 1n;
  if (n < 0 || k <= 0) return 0n;
  return partitionsAtMostBigUnchecked(n, k);
}

export function partitionsAtMost(n: number, k: number): number {
  return safeNumber(partitionsAtMostBig(n, k));
}

export function partitionsExactlyBig(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k)) return 0n;
  if (n === 0 && k === 0) return 1n;
  if (n <= 0 || k <= 0 || n < k) return 0n;
  return partitionsAtMostBigUnchecked(n - k, k);
}

export function partitionsExactly(n: number, k: number): number {
  return safeNumber(partitionsExactlyBig(n, k));
}
