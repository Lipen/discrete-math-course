import { describe, expect, test } from "bun:test";
import {
  BROADCAST_MODULI,
  bitLength,
  broadcastAttack,
  commonModulus,
  crtDecrypt,
  DH_PRESETS,
  decrypt,
  dhExchange,
  dhMitm,
  dhNaiveLog,
  dhPohligHellman,
  dhPresetById,
  encrypt,
  extendedGcd,
  FACTOR_TRIAL_LIMIT,
  factorize,
  gcd,
  generateKeyPair,
  generatePrime,
  integerCubeRoot,
  isPrime,
  malleability,
  modInverse,
  modPow,
  modPowTrace,
  PRESETS,
  parseInput,
  presetById,
  primalityTest,
  randomBelow,
  rsaKeys,
  signatureOf,
  validateDhParams,
} from "../src/labs/rsa/model";

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("ожидаемое значение отсутствует");
  return value;
}

describe("RSA", () => {
  test("toy example 55, 3, 27 and message 7", () => {
    const keys = rsaKeys(5n, 11n, 3n);
    expect(keys.ok).toBe(true);
    expect(keys.n).toBe(55n);
    expect(keys.phi).toBe(40n);
    expect(keys.d).toBe(27n);
    expect(encrypt(7n, 3n, 55n)).toBe(13n);
    expect(decrypt(13n, 27n, 55n)).toBe(7n);
  });

  test("book example 3233, 17 encrypts 65 to 2790 and decrypts back", () => {
    const keys = rsaKeys(61n, 53n, 17n);
    expect(keys.ok).toBe(true);
    expect(keys.n).toBe(3233n);
    expect(keys.phi).toBe(3120n);
    expect(keys.d).toBe(2753n);
    expect(keys.k).toBe(15n);
    expect(encrypt(65n, 17n, 3233n)).toBe(2790n);
    expect(decrypt(2790n, 2753n, 3233n)).toBe(65n);
  });

  test("extended Euclid, inverses, trace and CRT", () => {
    const bezout = extendedGcd(17n, 3120n);
    expect(bezout.g).toBe(1n);
    expect(17n * bezout.x + 3120n * bezout.y).toBe(1n);
    expect(modInverse(17n, 3120n)).toBe(2753n);
    expect(modInverse(6n, 9n)).toBeNull();
    expect(gcd(17n, 3120n)).toBe(1n);
    const trace = modPowTrace(2790n, 2753n, 3233n);
    expect(trace.bits).toBe("101011000001");
    expect(trace.result).toBe(65n);
    expect(modPow(2790n, 2753n, 3233n)).toBe(65n);
    expect(crtDecrypt(2790n, 2753n, 61n, 53n)).toBe(65n);
    expect(crtDecrypt(8n, 3n, 2n, 5n)).toBe(2n);
  });

  test("signature and malleability", () => {
    const keys = required(rsaKeys(61n, 53n, 17n));
    const sig = signatureOf(65n, keys.e, required(keys.d), keys.n);
    expect(sig.ok).toBe(true);
    expect(sig.signature).toBe(decrypt(65n, required(keys.d), keys.n));
    const attack = malleability(keys.n, keys.e, required(keys.d), 65n, 7n);
    expect(attack.ok).toBe(true);
    expect(attack.decrypted).toBe(attack.expected);
    expect(attack.decrypted).toBe((65n * 7n) % 3233n);
  });

  test("common modulus attack with 17 and 7 recovers message 42", () => {
    const result = commonModulus(3233n, 17n, 7n, 42n);
    expect(result.ok).toBe(true);
    expect(result.recovered).toBe(42n);
    expect(result.u * 17n + result.v * 7n).toBe(1n);

    const zeroModulus = commonModulus(0n, 17n, 7n, 42n);
    expect(zeroModulus.ok).toBe(false);
    expect(zeroModulus.recovered).toBe(-1n);
    expect(zeroModulus.error).toContain("больше 1");
    expect(commonModulus(1n, 17n, 7n, 42n).ok).toBe(false);
    expect(rsaKeys(0n, 53n, 17n).ok).toBe(false);
    expect(rsaKeys(1n, 53n, 17n).ok).toBe(false);
  });

  test("factorization and presets", () => {
    const factored = factorize(3233n);
    expect(factored.factors).toEqual([53n, 61n]);
    expect(factored.complete).toBe(true);
    expect(factored.skipped).toBe(false);
    for (const preset of PRESETS) {
      const keys = rsaKeys(preset.p, preset.q, preset.e);
      expect(keys.ok).toBe(true);
      const cipher = encrypt(preset.message, preset.e, keys.n);
      expect(decrypt(cipher, required(keys.d), keys.n)).toBe(preset.message);
    }
    expect(presetById("book")?.message).toBe(65n);
  });

  test("primality: trial witnesses, deterministic Miller-Rabin and 64-bit range", () => {
    expect(isPrime(2n)).toBe(true);
    expect(isPrime(97n)).toBe(true);
    expect(isPrime(1009n)).toBe(true);
    expect(isPrime(1n)).toBe(false);
    expect(isPrime(-7n)).toBe(false);

    const divided = primalityTest(561n);
    expect(divided.prime).toBe(false);
    expect(divided.witnessKind).toBe("divisor");
    expect(divided.witness).toBe(3n);

    const even = primalityTest(1_000_000_000_000_000_000_000n);
    expect(even.prime).toBe(false);
    expect(even.witness).toBe(2n);

    const mrComposite = primalityTest(1000003n * 1000033n);
    expect(mrComposite.prime).toBe(false);
    expect(mrComposite.deterministic).toBe(true);
    expect(mrComposite.witnessKind).toBe("miller-rabin");
    expect(mrComposite.witness).not.toBeNull();
    expect(isPrime(1000003n * 1000033n)).toBe(false);

    const pseudoprime = primalityTest(341550071728321n);
    expect(pseudoprime.prime).toBe(false);
    expect(pseudoprime.deterministic).toBe(true);
    expect(pseudoprime.witnessKind).toBe("miller-rabin");

    const prime64 = primalityTest(18446744073709551557n);
    expect(prime64.prime).toBe(true);
    expect(prime64.deterministic).toBe(true);
    expect(prime64.bits).toBe(64);
    expect(prime64.rounds).toBe(7);

    const prime89 = primalityTest((1n << 89n) - 1n);
    expect(prime89.bits).toBe(89);
    expect(prime89.prime).toBe(true);
    expect(prime89.deterministic).toBe(false);
    expect(prime89.rounds).toBe(16);
  });

  test("key validation rejects composite p and q with witnesses", () => {
    const badP = rsaKeys(15n, 7n, 5n);
    expect(badP.ok).toBe(false);
    expect(badP.d).toBeNull();
    expect(badP.pPrime.prime).toBe(false);
    expect(badP.pPrime.witness).toBe(3n);
    expect(badP.error).toBe("p = 15 не простое: делится на 3.");

    const badQ = rsaKeys(7n, 25n, 5n);
    expect(badQ.ok).toBe(false);
    expect(badQ.qPrime.prime).toBe(false);
    expect(badQ.qPrime.witness).toBe(5n);
    expect(badQ.error).toBe("q = 25 не простое: делится на 5.");

    const bigComposite = rsaKeys(1000003n * 1000033n, 61n, 17n);
    expect(bigComposite.ok).toBe(false);
    expect(bigComposite.pPrime.witnessKind).toBe("miller-rabin");
    expect(bigComposite.error).toContain("свидетель Миллера — Рабина");

    expect(rsaKeys(7n, 7n, 5n).error).toBe("p и q должны быть различны.");
    expect(rsaKeys(7n, 13n, 8n).error).toBe("e должен быть взаимно прост с φ(n).");
  });

  test("generated larger primes give valid distinct keys and BigInt roundtrips", () => {
    const rng = seededRandom(0xc0ffee);
    const prime = generatePrime(24, rng);
    expect(bitLength(prime)).toBe(24);
    expect(isPrime(prime)).toBe(true);

    const generated = generateKeyPair(32, 65537n, seededRandom(0x51a7e5));
    expect(generated.ok).toBe(true);
    expect(generated.p).not.toBe(generated.q);
    expect(bitLength(generated.p)).toBe(32);
    expect(bitLength(generated.q)).toBe(32);
    expect(isPrime(generated.p)).toBe(true);
    expect(isPrime(generated.q)).toBe(true);
    expect(generated.attempts).toBeGreaterThanOrEqual(2);
    expect(generated.d).not.toBeNull();

    const keys = rsaKeys(generated.p, generated.q, generated.e);
    expect(keys.ok).toBe(true);
    expect(keys.n).toBe(generated.n);
    expect(keys.phi).toBe(generated.phi);
    expect(keys.d).toBe(required(generated.d));

    const bigMessage = generated.n - 123456789n;
    const cipher = encrypt(bigMessage, generated.e, generated.n);
    expect(decrypt(cipher, required(generated.d), generated.n)).toBe(bigMessage);
    expect(crtDecrypt(cipher, required(generated.d), generated.p, generated.q)).toBe(bigMessage);
    expect(signatureOf(bigMessage, generated.e, required(generated.d), generated.n).ok).toBe(true);

    const mal = malleability(generated.n, generated.e, required(generated.d), bigMessage, 7n);
    expect(mal.ok).toBe(true);
    expect(mal.decrypted).toBe(mal.expected);

    const common = commonModulus(generated.n, 17n, 7n, 42n);
    expect(common.ok).toBe(true);
    expect(common.recovered).toBe(42n);

    const big = generateKeyPair(40, 65537n, seededRandom(42));
    expect(big.ok).toBe(true);
    expect(bitLength(big.p)).toBe(40);
    expect(bitLength(big.q)).toBe(40);
    expect(bitLength(big.n)).toBeGreaterThanOrEqual(79);
    expect(bitLength(big.n)).toBeLessThanOrEqual(80);
    expect(primalityTest(big.p).deterministic).toBe(true);
    const hugeMessage = big.n / 3n;
    expect(decrypt(encrypt(hugeMessage, big.e, big.n), required(big.d), big.n)).toBe(hugeMessage);

    expect(generateKeyPair(24, 8n, seededRandom(1)).ok).toBe(false);
    expect(generateKeyPair(7, 65537n, seededRandom(1)).ok).toBe(false);
  });

  test("factorization guard reports skipped large n instead of hanging", () => {
    const limited = factorize(3233n, 5);
    expect(limited.complete).toBe(false);
    expect(limited.skipped).toBe(true);
    expect(limited.trialDivisions).toBe(5);
    expect(limited.remaining).toBe(3233n);
    expect(limited.reason).toContain("5");

    const rng = seededRandom(0x1234);
    const generated = generateKeyPair(32, 65537n, rng);
    expect(generated.ok).toBe(true);
    const guarded = factorize(generated.n);
    expect(guarded.complete).toBe(false);
    expect(guarded.skipped).toBe(true);
    expect(guarded.trialDivisions).toBe(FACTOR_TRIAL_LIMIT);
    expect(guarded.remaining).toBe(generated.n);
    expect(guarded.reason).toContain(String(FACTOR_TRIAL_LIMIT));
    expect(guarded.reason).toContain("остаток");

    const leftoverPrime = generatePrime(24, seededRandom(99));
    const smallFactor = factorize(2n * leftoverPrime, 100);
    expect(smallFactor.complete).toBe(true);
    expect(smallFactor.skipped).toBe(false);
    expect(smallFactor.factors).toEqual([2n, leftoverPrime]);
  });

  test("BigInt text parsing and random bounds work beyond Number.MAX_SAFE_INTEGER", () => {
    expect(parseInput("18446744073709551557")).toBe(18446744073709551557n);
    expect(parseInput(" 42 ")).toBe(42n);
    expect(parseInput("12.5")).toBeNull();
    expect(parseInput("-3")).toBeNull();
    expect(parseInput("")).toBeNull();

    const bound = (1n << 90n) + 12345n;
    const rng = seededRandom(777);
    for (let index = 0; index < 8; index++) {
      const value = randomBelow(bound, rng);
      expect(value).toBeGreaterThanOrEqual(0n);
      expect(value).toBeLessThan(bound);
    }
    expect(bitLength(0n)).toBe(0);
    expect(bitLength(1n)).toBe(1);
    expect(bitLength(1n << 90n)).toBe(91);
  });
});

describe("Diffie–Hellman", () => {
  test("book example computes public values and matched shared secrets", () => {
    const validation = validateDhParams(23n, 5n);
    expect(validation.ok).toBe(true);
    expect(validation.factors.map((factor) => [factor.prime, factor.exponent, factor.power])).toEqual([
      [2n, 1, 2n],
      [11n, 1, 11n],
    ]);
    const exchange = dhExchange(23n, 5n, 6n, 15n);
    expect(exchange.ok).toBe(true);
    expect(exchange.publicA).toBe(8n);
    expect(exchange.publicB).toBe(19n);
    expect(exchange.aliceSecret).toBe(2n);
    expect(exchange.bobSecret).toBe(2n);
    expect(exchange.combinedSecret).toBe(2n);
    expect(exchange.match).toBe(true);
  });

  test("presets validate, agree, and MITM splits the secrets", () => {
    expect(DH_PRESETS.length).toBeGreaterThanOrEqual(3);
    for (const preset of DH_PRESETS) {
      const validation = validateDhParams(preset.p, preset.g);
      expect(validation.ok).toBe(true);
      const exchange = dhExchange(preset.p, preset.g, preset.a, preset.b);
      expect(exchange.ok).toBe(true);
      expect(exchange.match).toBe(true);
      const mitm = dhMitm(preset.p, preset.g, preset.a, preset.b, preset.x, preset.y);
      expect(mitm.ok).toBe(true);
      expect(mitm.aliceChecked).toBe(true);
      expect(mitm.bobChecked).toBe(true);
      expect(mitm.separated).toBe(true);
    }
    expect(dhPresetById("smooth")?.p).toBe(29n);
    expect(dhPresetById("book")?.g).toBe(5n);
  });

  test("validation names composite p and non-generator g witnesses", () => {
    const composite = validateDhParams(15n, 2n);
    expect(composite.ok).toBe(false);
    expect(composite.pPrime.witness).toBe(3n);
    expect(composite.witness).toEqual({ kind: "prime", value: 3n, witnessKind: "divisor" });
    expect(composite.error).toBe("p = 15 не простое: делится на 3.");

    const nonRoot = validateDhParams(23n, 4n);
    expect(nonRoot.ok).toBe(false);
    expect(nonRoot.error).toContain("не образующий");
    expect(nonRoot.witness).toEqual({ kind: "root", prime: 2n, exponent: 11n, value: 1n });
    expect(modPow(4n, 11n, 23n)).toBe(1n);

    const bigComposite = validateDhParams(1000003n * 1000033n, 2n);
    expect(bigComposite.ok).toBe(false);
    expect(bigComposite.pPrime.witnessKind).toBe("miller-rabin");
    expect(bigComposite.witness?.kind).toBe("prime");

    expect(validateDhParams(2n, 1n).ok).toBe(false);
    expect(validateDhParams(23n, 0n).ok).toBe(false);
    expect(validateDhParams(23n, 23n).ok).toBe(false);
  });

  test("private exponents are checked and MITM keeps two shared secrets", () => {
    expect(dhExchange(23n, 5n, 0n, 15n).ok).toBe(false);
    const tooBig = dhExchange(23n, 5n, 6n, 22n);
    expect(tooBig.ok).toBe(false);
    expect(tooBig.error).toContain("b = 22");

    const mitm = dhMitm(23n, 5n, 6n, 15n, 3n, 4n);
    expect(mitm.ok).toBe(true);
    expect(mitm.alicePublic).toBe(8n);
    expect(mitm.bobPublic).toBe(19n);
    expect(mitm.eveToBob).toBe(10n);
    expect(mitm.eveToAlice).toBe(4n);
    expect(mitm.aliceSecret).toBe(2n);
    expect(mitm.bobSecret).toBe(5n);
    expect(mitm.eveWithAlice).toBe(2n);
    expect(mitm.eveWithBob).toBe(5n);
    expect(mitm.aliceChecked).toBe(true);
    expect(mitm.bobChecked).toBe(true);
    expect(mitm.separated).toBe(true);

    expect(dhMitm(23n, 5n, 6n, 15n, 0n, 4n).ok).toBe(false);
    const badY = dhMitm(23n, 5n, 6n, 15n, 3n, 22n);
    expect(badY.ok).toBe(false);
    expect(badY.error).toContain("y = 22");
  });

  test("naive and Pohlig–Hellman discrete logs agree on smooth primes", () => {
    const naive = dhNaiveLog(29n, 2n, 14n);
    expect(naive.ok).toBe(true);
    expect(naive.x).toBe(13n);
    expect(naive.steps).toBe(14);
    expect(naive.checked).toBe(true);

    const pohlig = dhPohligHellman(29n, 2n, 14n);
    expect(pohlig.ok).toBe(true);
    expect(pohlig.x).toBe(13n);
    expect(pohlig.checked).toBe(true);
    expect(pohlig.steps).toBe(9);
    expect(pohlig.parts.map((part) => [part.power, part.residue, part.steps])).toEqual([
      [4n, 1n, 2],
      [7n, 6n, 7],
    ]);
    expect(modPow(2n, 13n, 29n)).toBe(14n);

    for (const preset of DH_PRESETS) {
      const exchange = dhExchange(preset.p, preset.g, preset.a, preset.b);
      const foundA = dhPohligHellman(preset.p, preset.g, exchange.publicA);
      expect(foundA.ok).toBe(true);
      expect(foundA.x).toBe(preset.a);
      const foundB = dhNaiveLog(preset.p, preset.g, exchange.publicB);
      expect(foundB.ok).toBe(true);
      expect(foundB.x).toBe(preset.b);
    }

    expect(dhNaiveLog(23n, 5n, 1n).x).toBe(0n);
    expect(dhPohligHellman(23n, 5n, 1n).x).toBe(0n);
    expect(dhNaiveLog(23n, 5n, 23n).ok).toBe(false);
    expect(dhPohligHellman(23n, 5n, 0n).ok).toBe(false);
  });

  test("discrete log guards large groups instead of hanging", () => {
    const prime = 1000003n;
    expect(isPrime(prime)).toBe(true);
    const naive = dhNaiveLog(prime, 2n, 2n);
    expect(naive.ok).toBe(false);
    expect(naive.error).toContain("100000");
    const pohlig = dhPohligHellman(prime, 2n, 2n);
    expect(pohlig.ok).toBe(false);
    expect(pohlig.error).toContain("166667");
  });

  test("broadcast attack recovers a small message from three e = 3 ciphertexts", () => {
    const attack = broadcastAttack(42n);
    expect(attack.ok).toBe(true);
    expect(attack.moduli).toEqual(BROADCAST_MODULI);
    expect(attack.ciphers).toEqual([42n ** 3n % 55n, 42n ** 3n % 391n, 42n ** 3n % 1189n]);
    expect(attack.root).toBe(42n);
    expect(attack.combined).toBe(42n ** 3n);
    expect(integerCubeRoot(27n)).toBe(3n);
    expect(integerCubeRoot(26n)).toBe(2n);
    expect(broadcastAttack(1000n).ok).toBe(false);
    expect(broadcastAttack(42n, [55n, 55n, 1189n]).ok).toBe(false);
  });
});
