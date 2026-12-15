import { describe, expect, test } from "bun:test";
import {
  commonModulus,
  crtDecrypt,
  decrypt,
  encrypt,
  extendedGcd,
  factorize,
  gcd,
  malleability,
  modInverse,
  modPow,
  modPowTrace,
  PRESETS,
  presetById,
  rsaKeys,
  signatureOf,
} from "../src/labs/rsa/model";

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
  });

  test("signature and malleability", () => {
    const keys = rsaKeys(61n, 53n, 17n)!;
    const sig = signatureOf(65n, keys.e, keys.d!, keys.n);
    expect(sig.ok).toBe(true);
    expect(sig.signature).toBe(decrypt(65n, keys.d!, keys.n));
    const attack = malleability(keys.n, keys.e, keys.d!, 65n, 7n);
    expect(attack.ok).toBe(true);
    expect(attack.decrypted).toBe(attack.expected);
    expect(attack.decrypted).toBe((65n * 7n) % 3233n);
  });

  test("common modulus attack with 17 and 7 recovers message 42", () => {
    const result = commonModulus(3233n, 17n, 7n, 42n);
    expect(result.ok).toBe(true);
    expect(result.recovered).toBe(42n);
    expect(result.u * 17n + result.v * 7n).toBe(1n);
  });

  test("factorization and presets", () => {
    expect(factorize(3233n).factors).toEqual([53n, 61n]);
    for (const preset of PRESETS) {
      const keys = rsaKeys(preset.p, preset.q, preset.e);
      expect(keys.ok).toBe(true);
      const cipher = encrypt(preset.message, preset.e, keys.n);
      expect(decrypt(cipher, keys.d!, keys.n)).toBe(preset.message);
    }
    expect(presetById("book")?.message).toBe(65n);
  });
});
