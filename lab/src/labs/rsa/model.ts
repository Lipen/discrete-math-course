/* RSA over BigInt: key generation, square-and-multiply, signatures, CRT and textbook attacks. */

export interface ExtendedStep {
  a: bigint;
  b: bigint;
  quotient: bigint;
  remainder: bigint;
}

export interface PrimalityResult {
  prime: boolean;
  deterministic: boolean;
  bits: number;
  witness: bigint | null;
  witnessKind: "range" | "divisor" | "miller-rabin" | null;
  rounds: number;
}

export interface RsaKey {
  ok: boolean;
  error?: string;
  pPrime: PrimalityResult;
  qPrime: PrimalityResult;
  n: bigint;
  phi: bigint;
  e: bigint;
  d: bigint | null;
  bezoutX: bigint | null;
  bezoutY: bigint | null;
  k: bigint | null;
}

export interface GeneratedKey {
  ok: boolean;
  error?: string;
  p: bigint;
  q: bigint;
  e: bigint;
  n: bigint;
  phi: bigint;
  d: bigint | null;
  attempts: number;
  bits: number;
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
  complete: boolean;
  skipped: boolean;
  remaining: bigint;
  limit: number;
  reason?: string;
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

export const FACTOR_TRIAL_LIMIT = 50_000;
export const GENERATOR_BITS = [24, 32, 40, 48];
export const GENERATOR_MIN_BITS = 8;
export const GENERATOR_MAX_BITS = 64;

const SMALL_PRIME_LIMIT = 1000;
const DETERMINISTIC_LIMIT = 1n << 64n;
const DETERMINISTIC_MR_BASES: bigint[] = [2n, 325n, 9375n, 28178n, 450775n, 9780504n, 1795265022n];
const EXTRA_MR_BASES: bigint[] = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n, 53n];

export type RandomFn = () => number;

function buildSmallPrimes(limit: number): bigint[] {
  const composite = new Uint8Array(limit + 1);
  const primes: bigint[] = [];
  for (let value = 2; value <= limit; value++) {
    if (composite[value]) continue;
    primes.push(BigInt(value));
    if (value * value <= limit) {
      for (let multiple = value * value; multiple <= limit; multiple += value) composite[multiple] = 1;
    }
  }
  return primes;
}

const SMALL_TRIAL_PRIMES = buildSmallPrimes(SMALL_PRIME_LIMIT);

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

export function bitLength(value: bigint): number {
  const magnitude = value < 0n ? -value : value;
  return magnitude === 0n ? 0 : magnitude.toString(2).length;
}

export function primalityTest(value: bigint): PrimalityResult {
  const bits = bitLength(value);
  if (value < 2n) {
    return { prime: false, deterministic: true, bits, witness: null, witnessKind: "range", rounds: 0 };
  }
  for (const divisor of SMALL_TRIAL_PRIMES) {
    if (value === divisor) {
      return { prime: true, deterministic: true, bits, witness: null, witnessKind: null, rounds: 0 };
    }
    if (value % divisor === 0n) {
      return { prime: false, deterministic: true, bits, witness: divisor, witnessKind: "divisor", rounds: 0 };
    }
    if (divisor * divisor > value) {
      return { prime: true, deterministic: true, bits, witness: null, witnessKind: null, rounds: 0 };
    }
  }

  const deterministic = value < DETERMINISTIC_LIMIT;
  const bases = deterministic ? DETERMINISTIC_MR_BASES : EXTRA_MR_BASES;
  let oddPart = value - 1n;
  let exp = 0;
  while ((oddPart & 1n) === 0n) {
    oddPart >>= 1n;
    exp++;
  }

  for (let index = 0; index < bases.length; index++) {
    const base = bases[index];
    const reduced = base % value;
    if (reduced === 0n) continue;
    let x = modPow(reduced, oddPart, value);
    if (x === 1n || x === value - 1n) continue;
    let passed = false;
    for (let round = 1; round < exp; round++) {
      x = (x * x) % value;
      if (x === value - 1n) {
        passed = true;
        break;
      }
      if (x === 1n) break;
    }
    if (!passed) {
      return { prime: false, deterministic, bits, witness: base, witnessKind: "miller-rabin", rounds: index + 1 };
    }
  }

  return { prime: true, deterministic, bits, witness: null, witnessKind: null, rounds: bases.length };
}

export function isPrime(value: bigint): boolean {
  return primalityTest(value).prime;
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

export function factorize(value: bigint, limit: number = FACTOR_TRIAL_LIMIT): Factorization {
  const cap = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : FACTOR_TRIAL_LIMIT;
  if (value < 2n) {
    return {
      factors: [],
      trialDivisions: 0,
      complete: true,
      skipped: false,
      remaining: value > 0n ? value : 1n,
      limit: cap,
    };
  }
  if (primalityTest(value).prime) {
    return { factors: [value], trialDivisions: 0, complete: true, skipped: false, remaining: 1n, limit: cap };
  }

  let rest = value;
  let trialDivisions = 0;
  const factors: bigint[] = [];
  let divisor = 2n;
  let hitLimit = false;
  while (divisor * divisor <= rest) {
    if (trialDivisions >= cap) {
      hitLimit = true;
      break;
    }
    trialDivisions++;
    while (rest % divisor === 0n) {
      factors.push(divisor);
      rest /= divisor;
    }
    divisor += 1n;
  }

  if (!hitLimit) {
    if (rest > 1n) factors.push(rest);
    return { factors, trialDivisions, complete: true, skipped: false, remaining: 1n, limit: cap };
  }

  if (primalityTest(rest).prime) {
    if (rest > 1n) factors.push(rest);
    return { factors, trialDivisions, complete: true, skipped: false, remaining: 1n, limit: cap };
  }

  return {
    factors,
    trialDivisions,
    complete: false,
    skipped: true,
    remaining: rest,
    limit: cap,
    reason: `Перебор делителей остановлен после ${trialDivisions} пробных делений (лимит ${cap}): остаток ${rest} (${bitLength(rest)} бит) не разложен, чтобы интерфейс не зависал.`,
  };
}

function randomChunk(random: RandomFn, bits: number): bigint {
  const span = 2 ** bits;
  const raw = Math.floor(random() * span);
  const clamped = raw < 0 ? 0 : raw >= span ? span - 1 : raw;
  return BigInt(clamped);
}

function randomBitsBig(bits: number, random: RandomFn): bigint {
  let result = 0n;
  let remaining = bits;
  while (remaining > 0) {
    const take = Math.min(32, remaining);
    result = (result << BigInt(take)) | randomChunk(random, take);
    remaining -= take;
  }
  return result;
}

export function randomBelow(bound: bigint, random: RandomFn = Math.random): bigint {
  if (bound <= 1n) return 0n;
  const bits = bitLength(bound - 1n);
  for (let attempt = 0; attempt < 64; attempt++) {
    const candidate = randomBitsBig(bits, random);
    if (candidate < bound) return candidate;
  }
  return randomBitsBig(bits, random) % bound;
}

export function generatePrime(bits: number, random: RandomFn = Math.random): bigint {
  if (!Number.isInteger(bits) || bits < 4 || bits > GENERATOR_MAX_BITS) {
    throw new RangeError(`Размер простого должен быть целым от 4 до ${GENERATOR_MAX_BITS} бит.`);
  }
  const min = 1n << BigInt(bits - 1);
  const max = 1n << BigInt(bits);
  let candidate = min | (randomBitsBig(bits - 1, random) | 1n);
  const maxAttempts = 8192;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (isPrime(candidate)) return candidate;
    candidate += 2n;
    if (candidate >= max) candidate = min | 1n;
  }
  throw new Error(`Не удалось найти простое ${bits} бит.`);
}

export function generateKeyPair(bits: number, e: bigint = 65537n, random: RandomFn = Math.random): GeneratedKey {
  const failure = (error: string, attempts = 0): GeneratedKey => ({
    ok: false,
    error,
    p: 0n,
    q: 0n,
    e,
    n: 0n,
    phi: 0n,
    d: null,
    attempts,
    bits,
  });
  if (!Number.isInteger(bits) || bits < GENERATOR_MIN_BITS || bits > GENERATOR_MAX_BITS) {
    return failure(`Размер простых p и q должен быть целым от ${GENERATOR_MIN_BITS} до ${GENERATOR_MAX_BITS} бит.`);
  }
  if (e < 3n || (e & 1n) === 0n) return failure("Для генерации ключа нужен нечётный e ≥ 3.");

  let attempts = 0;
  for (let pair = 0; pair < 200; pair++) {
    let p: bigint;
    let q: bigint;
    try {
      p = generatePrime(bits, random);
      q = generatePrime(bits, random);
      attempts += 2;
    } catch (error) {
      return failure(error instanceof Error ? error.message : "Не удалось найти простые p и q.", attempts);
    }
    let retries = 0;
    while ((q === p || gcd(e, (p - 1n) * (q - 1n)) !== 1n) && retries < 50) {
      try {
        q = generatePrime(bits, random);
      } catch (error) {
        return failure(error instanceof Error ? error.message : "Не удалось найти простое q.", attempts);
      }
      attempts++;
      retries++;
    }
    if (q === p || gcd(e, (p - 1n) * (q - 1n)) !== 1n) continue;
    const key = rsaKeys(p, q, e);
    if (key.ok && key.d !== null) {
      return { ok: true, p, q, e, n: key.n, phi: key.phi, d: key.d, attempts, bits };
    }
  }
  return failure("Не удалось сгенерировать пару различных простых за отведённое число попыток.", attempts);
}

function primeFailure(symbol: "p" | "q", value: bigint, result: PrimalityResult): string {
  if (result.witnessKind === "divisor" && result.witness !== null) {
    return `${symbol} = ${value} не простое: делится на ${result.witness}.`;
  }
  if (result.witnessKind === "miller-rabin" && result.witness !== null) {
    return `${symbol} = ${value} не простое: свидетель Миллера — Рабина ${result.witness}.`;
  }
  return `${symbol} = ${value} не простое.`;
}

export function rsaKeys(p: bigint, q: bigint, e: bigint): RsaKey {
  const n = p * q;
  const phi = (p - 1n) * (q - 1n);
  const pPrime = primalityTest(p);
  const qPrime = primalityTest(q);
  const failed = (error: string): RsaKey => ({
    ok: false,
    error,
    pPrime,
    qPrime,
    n,
    phi,
    e,
    d: null,
    bezoutX: null,
    bezoutY: null,
    k: null,
  });
  if (p === q) return failed("p и q должны быть различны.");
  if (p < 2n || q < 2n) return failed("p и q должны быть простыми больше 1.");
  if (!pPrime.prime) return failed(primeFailure("p", p, pPrime));
  if (!qPrime.prime) return failed(primeFailure("q", q, qPrime));
  if (e < 2n || gcd(e, phi) !== 1n) {
    return failed("e должен быть взаимно прост с φ(n).");
  }
  const bezout = extendedGcd(e, phi);
  const d = normalize(bezout.x, phi);
  const k = (e * d - 1n) / phi;
  return { ok: true, pPrime, qPrime, n, phi, e, d, bezoutX: bezout.x, bezoutY: bezout.y, k };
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
