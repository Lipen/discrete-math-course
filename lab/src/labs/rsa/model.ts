/* RSA over BigInt: key generation, square-and-multiply, signatures, CRT and textbook attacks. */

export interface ExtendedStep {
  a: bigint;
  b: bigint;
  quotient: bigint;
  remainder: bigint;
}

export interface RsaKey {
  ok: boolean;
  error?: string;
  n: bigint;
  phi: bigint;
  e: bigint;
  d: bigint | null;
  bezoutX: bigint | null;
  bezoutY: bigint | null;
  k: bigint | null;
}

export interface PowStep {
  bit: string;
  square: bigint;
  multiply: bigint | null;
  value: bigint;
}

export interface PowTrace {
  bits: string;
  result: bigint;
  steps: PowStep[];
}

export interface Factorization {
  factors: bigint[];
  trialDivisions: number;
}

export interface MalleabilityResult {
  ok: boolean;
  error?: string;
  c: bigint;
  rEncrypted: bigint;
  tamperedCipher: bigint;
  decrypted: bigint;
  expected: bigint;
}

export interface CommonModulusResult {
  ok: boolean;
  error?: string;
  c1: bigint;
  c2: bigint;
  u: bigint;
  v: bigint;
  recovered: bigint;
}

export interface SignatureResult {
  signature: bigint;
  verified: bigint;
  ok: boolean;
}

export interface RsaPreset {
  id: string;
  label: string;
  description: string;
  p: bigint;
  q: bigint;
  e: bigint;
  message: bigint;
}

export const PRIMES: bigint[] = [
  5n,
  7n,
  11n,
  13n,
  17n,
  19n,
  23n,
  29n,
  31n,
  37n,
  41n,
  43n,
  47n,
  53n,
  59n,
  61n,
  67n,
  71n,
  73n,
  79n,
  83n,
  89n,
  97n,
  101n,
  103n,
  107n,
  109n,
  113n,
  127n,
  131n,
  137n,
  139n,
  149n,
  151n,
  157n,
  163n,
  167n,
  173n,
  179n,
  181n,
  191n,
  193n,
  197n,
  199n,
];
export const EXPONENTS: bigint[] = [3n, 5n, 7n, 11n, 13n, 17n, 19n, 257n, 65537n];

export const PRESETS: RsaPreset[] = [
  {
    id: "book",
    label: "Книжный пример (3233, 17)",
    description: "p = 61, q = 53, e = 17; сообщение 65 шифруется в 2790.",
    p: 61n,
    q: 53n,
    e: 17n,
    message: 65n,
  },
  {
    id: "toy",
    label: "Малые числа (55, 3)",
    description: "p = 5, q = 11, e = 3; d = 27, сообщение 7 → 13.",
    p: 5n,
    q: 11n,
    e: 3n,
    message: 7n,
  },
  {
    id: "hero",
    label: "Герой (91, 5)",
    description: "p = 7, q = 13, e = 5; d = 29.",
    p: 7n,
    q: 13n,
    e: 5n,
    message: 10n,
  },
  {
    id: "common",
    label: "Общий модуль (3233)",
    description: "n = 3233, m = 42; два пользователя с e1 = 17 и e2 = 7.",
    p: 61n,
    q: 53n,
    e: 17n,
    message: 42n,
  },
];

export function presetById(id: string): RsaPreset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

export function normalize(value: bigint, modulus: bigint): bigint {
  const rest = value % modulus;
  return rest < 0n ? rest + modulus : rest;
}

export function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const rest = x % y;
    x = y;
    y = rest;
  }
  return x;
}

export function extendedGcd(a: bigint, b: bigint): { g: bigint; x: bigint; y: bigint; steps: ExtendedStep[] } {
  const steps: ExtendedStep[] = [];
  let oldR = a < 0n ? -a : a;
  let r = b < 0n ? -b : b;
  let oldS = 1n;
  let s = 0n;
  let oldT = 0n;
  let t = 1n;

  while (r !== 0n) {
    const quotient = oldR / r;
    const remainder = oldR % r;
    steps.push({ a: oldR, b: r, quotient, remainder });
    [oldR, r] = [r, remainder];
    [oldS, s] = [s, oldS - quotient * s];
    [oldT, t] = [t, oldT - quotient * t];
  }

  return { g: oldR, x: a < 0n ? -oldS : oldS, y: b < 0n ? -oldT : oldT, steps };
}

export function modInverse(value: bigint, modulus: bigint): bigint | null {
  const result = extendedGcd(value, modulus);
  if (result.g !== 1n) return null;
  return normalize(result.x, modulus);
}

export function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
  if (modulus <= 1n || exponent < 0n) return 0n;
  let result = 1n % modulus;
  let factor = normalize(base, modulus);
  let power = exponent;
  while (power > 0n) {
    if (power & 1n) result = (result * factor) % modulus;
    factor = (factor * factor) % modulus;
    power >>= 1n;
  }
  return result;
}

export function modPowTrace(base: bigint, exponent: bigint, modulus: bigint): PowTrace {
  const bits = exponent.toString(2);
  const steps: PowStep[] = [];
  const b = normalize(base, modulus);
  let result = 1n % modulus;
  for (const bit of bits) {
    const square = (result * result) % modulus;
    let value = square;
    let multiply: bigint | null = null;
    if (bit === "1") {
      value = (square * b) % modulus;
      multiply = value;
    }
    steps.push({ bit, square, multiply, value });
    result = value;
  }
  return { bits, result, steps };
}

export function factorize(value: bigint): Factorization {
  let rest = value;
  let trialDivisions = 0;
  const factors: bigint[] = [];
  for (let divisor = 2n; divisor * divisor <= rest; divisor++) {
    trialDivisions++;
    while (rest % divisor === 0n) {
      factors.push(divisor);
      rest /= divisor;
    }
  }
  if (rest > 1n) factors.push(rest);
  return { factors, trialDivisions };
}

export function rsaKeys(p: bigint, q: bigint, e: bigint): RsaKey {
  const n = p * q;
  const phi = (p - 1n) * (q - 1n);
  if (p === q) {
    return {
      ok: false,
      error: "p и q должны быть различны.",
      n,
      phi,
      e,
      d: null,
      bezoutX: null,
      bezoutY: null,
      k: null,
    };
  }
  if (p < 2n || q < 2n) {
    return {
      ok: false,
      error: "p и q должны быть простыми больше 1.",
      n,
      phi,
      e,
      d: null,
      bezoutX: null,
      bezoutY: null,
      k: null,
    };
  }
  if (e < 2n || gcd(e, phi) !== 1n) {
    return {
      ok: false,
      error: "e должен быть взаимно прост с φ(n).",
      n,
      phi,
      e,
      d: null,
      bezoutX: null,
      bezoutY: null,
      k: null,
    };
  }
  const bezout = extendedGcd(e, phi);
  const d = normalize(bezout.x, phi);
  const k = (e * d - 1n) / phi;
  return { ok: true, n, phi, e, d, bezoutX: bezout.x, bezoutY: bezout.y, k };
}

export function encrypt(message: bigint, e: bigint, n: bigint): bigint {
  return modPow(message, e, n);
}

export function decrypt(cipher: bigint, d: bigint, n: bigint): bigint {
  return modPow(cipher, d, n);
}

export function sign(message: bigint, d: bigint, n: bigint): bigint {
  return modPow(message, d, n);
}

export function verify(signature: bigint, e: bigint, n: bigint): bigint {
  return modPow(signature, e, n);
}

export function signatureOf(message: bigint, e: bigint, d: bigint, n: bigint): SignatureResult {
  const signature = sign(message, d, n);
  const verified = verify(signature, e, n);
  return { signature, verified, ok: verified === normalize(message, n) };
}

export function crtDecrypt(cipher: bigint, d: bigint, p: bigint, q: bigint): bigint {
  const n = p * q;
  const mp = modPow(cipher, d % (p - 1n), p);
  const mq = modPow(cipher, d % (q - 1n), q);
  const invP = modInverse(p % q, q);
  if (invP === null) return 0n;
  const t = normalize((mq - mp) * invP, q);
  return normalize(mp + p * t, n);
}

export function malleability(n: bigint, e: bigint, d: bigint, message: bigint, factor: bigint): MalleabilityResult {
  const r = normalize(factor, n);
  if (r === 0n || gcd(r, n) !== 1n) {
    return {
      ok: false,
      error: "r должен быть обратим по модулю n.",
      c: 0n,
      rEncrypted: 0n,
      tamperedCipher: 0n,
      decrypted: 0n,
      expected: 0n,
    };
  }
  const cipher = encrypt(message, e, n);
  const rEncrypted = encrypt(r, e, n);
  const tamperedCipher = (cipher * rEncrypted) % n;
  const decrypted = decrypt(tamperedCipher, d, n);
  const expected = normalize(message * r, n);
  return { ok: true, c: cipher, rEncrypted, tamperedCipher, decrypted, expected };
}

export function signedPow(base: bigint, exponent: bigint, modulus: bigint): bigint | null {
  if (exponent >= 0n) return modPow(base, exponent, modulus);
  const inverse = modInverse(base, modulus);
  if (inverse === null) return null;
  return modPow(inverse, -exponent, modulus);
}

export function commonModulus(n: bigint, e1: bigint, e2: bigint, message: bigint): CommonModulusResult {
  const m = normalize(message, n);
  const c1 = modPow(m, e1, n);
  const c2 = modPow(m, e2, n);
  const bezout = extendedGcd(e1, e2);
  if (bezout.g !== 1n) {
    return {
      ok: false,
      error: "gcd(e1, e2) ≠ 1: общий модуль так не вскрывается.",
      c1,
      c2,
      u: bezout.x,
      v: bezout.y,
      recovered: -1n,
    };
  }
  const left = signedPow(c1, bezout.x, n);
  const right = signedPow(c2, bezout.y, n);
  if (left === null || right === null) {
    return {
      ok: false,
      error: "Один из шифротекстов не обратим по модулю n.",
      c1,
      c2,
      u: bezout.x,
      v: bezout.y,
      recovered: -1n,
    };
  }
  return { ok: true, c1, c2, u: bezout.x, v: bezout.y, recovered: (left * right) % n };
}

export function clampBig(value: bigint, n: bigint): bigint {
  if (n <= 1n) return 0n;
  if (value < 0n) return 0n;
  if (value >= n) return n - 1n;
  return value;
}

export function parseInput(value: string): bigint | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  try {
    return BigInt(trimmed);
  } catch {
    return null;
  }
}
