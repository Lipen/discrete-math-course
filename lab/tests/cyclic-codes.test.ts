import { describe, expect, test } from "bun:test";
import {
  buildCode,
  CYCLIC_PRESETS,
  decodedMessage,
  decodeSyndrome,
  defaultMessage,
  encode,
  factorizationTex,
  factorProduct,
  matchPreset,
  polyBits,
  polyDegree,
  polyDivMod,
  polyGcd,
  polyMul,
  polyTex,
  polyWeight,
  RINGS,
  shiftXMod,
  singleErrorSyndromes,
  spectralFormula,
  syndromeOf,
} from "../src/labs/cyclic-codes/model";

describe("GF(2) polynomial arithmetic", () => {
  test("multiplication and division match the lecture example", () => {
    const dividend = 0b101001;
    const divisor = 0b1011;
    expect(polyTex(dividend)).toBe("x^5 + x^3 + 1");
    expect(polyTex(divisor)).toBe("x^3 + x + 1");
    const division = polyDivMod(dividend, divisor);
    expect(division).not.toBeNull();
    expect(division?.quotient).toBe(0b100);
    expect(division?.remainder).toBe(0b101);
    expect(division?.steps.length).toBe(1);
    expect(polyMul(0b100, divisor) ^ dividend).toBe(0b101);
    expect(polyWeight(0b1101001)).toBe(4);
  });

  test("zero divisor and simple identities", () => {
    expect(polyDivMod(0b1011, 0)).toBeNull();
    expect(polyDivMod(0, 0b1011)).toEqual({ quotient: 0, remainder: 0, steps: [] });
    expect(polyDegree(0)).toBe(-1);
    expect(polyDegree(1)).toBe(0);
    expect(polyGcd(0b101001, 0b1011)).toBe(1);
    expect(polyGcd(0b1001, 0b111)).toBe(0b111);
    expect(polyGcd(0, 0b1011)).toBe(0b1011);
  });

  test("bytes of a polynomial are read from the highest power", () => {
    expect(polyBits(0b1101001, 7)).toEqual([1, 1, 0, 1, 0, 0, 1]);
    const code = buildCode(7, [1]);
    expect(polyDivMod(0b1111111, code.g)?.remainder).toBe(0);
  });
});

describe("factorisation of x^n + 1", () => {
  test("all factors multiply to x^n + 1", () => {
    for (const n of [7, 15] as const) {
      const ring = RINGS[n];
      const all = ring.factors.map((_, index) => index);
      expect(factorProduct(n, all)).toBe(ring.modulus);
      expect(factorizationTex(n)).toContain(ring.modulusTex);
      expect(ring.factors.reduce((sum, factor) => sum + factor.degree, 0)).toBe(n);
    }
  });

  test("preset labels resolve by factors", () => {
    for (const preset of CYCLIC_PRESETS) {
      expect(matchPreset(preset.n, preset.factors)?.id).toBe(preset.id);
    }
    expect(matchPreset(7, [0, 1, 2])).toBeNull();
  });
});

describe("cyclic code parameters", () => {
  const expected: Array<[string, 7 | 15, number, number, number[]]> = [
    ["hamming7", 7, 4, 3, [1, 0, 0, 7, 7, 0, 0, 1]],
    ["simplex7", 7, 3, 4, [1, 0, 0, 0, 7, 0, 0, 0]],
    ["parity7", 7, 6, 2, [1, 0, 21, 0, 35, 0, 7, 0]],
    ["repetition7", 7, 1, 7, [1, 0, 0, 0, 0, 0, 0, 1]],
  ];

  for (const [id, n, k, d, spectrum] of expected) {
    test(`preset ${id}`, () => {
      const preset = CYCLIC_PRESETS.find((item) => item.id === id);
      expect(preset).toBeDefined();
      const code = buildCode(preset?.n ?? 7, preset?.factors ?? []);
      expect(code.n).toBe(n);
      expect(code.k).toBe(k);
      expect(code.d).toBe(d);
      expect(code.wordCount).toBe(1 << k);
      expect(code.spectrum).toEqual(spectrum);
      expect(polyMul(code.g, code.h)).toBe(RINGS[code.n].modulus);
      expect(spectralFormula(code.spectrum)).toContain(`z^${d}`);
    });
  }

  test("length 15 Hamming and BCH presets", () => {
    const hamming = CYCLIC_PRESETS.find((preset) => preset.id === "hamming15");
    const bch = CYCLIC_PRESETS.find((preset) => preset.id === "bch15");
    const bch2 = CYCLIC_PRESETS.find((preset) => preset.id === "bch15b");
    const hammingCode = buildCode(15, hamming?.factors ?? []);
    const bchCode = buildCode(15, bch?.factors ?? []);
    const bch2Code = buildCode(15, bch2?.factors ?? []);
    expect([hammingCode.k, hammingCode.d, hammingCode.wordCount]).toEqual([11, 3, 2048]);
    expect([bchCode.k, bchCode.d, bchCode.wordCount]).toEqual([7, 5, 128]);
    expect([bch2Code.k, bch2Code.d, bch2Code.wordCount]).toEqual([7, 5, 128]);
    expect(bchCode.h).toBe(0b11010001);
    expect(polyMul(bchCode.g, bchCode.h)).toBe(RINGS[15].modulus);
  });

  test("boundary divisors give the whole space and the zero code", () => {
    const full = buildCode(7, []);
    expect(full.g).toBe(1);
    expect([full.k, full.d, full.wordCount]).toEqual([7, 1, 128]);
    const zero = buildCode(7, [0, 1, 2]);
    expect(zero.g).toBe(RINGS[7].modulus);
    expect([zero.k, zero.d, zero.wordCount]).toEqual([0, null, 1]);
    expect(zero.words).toEqual([0]);
  });
});

describe("cyclic shift, systematic encoding and syndrome", () => {
  test("shifts preserve membership in the cyclic code", () => {
    const code = buildCode(7, [1]);
    for (let exponent = 0; exponent < 7; exponent++) {
      const word = 1 << exponent;
      const shifted = shiftXMod(word, 7);
      expect(shifted).toBe(1 << ((exponent + 1) % 7));
    }
    const sample = polyMul(0b1011, code.g);
    let current = sample;
    for (let step = 0; step < 7; step++) {
      expect(syndromeOf(current, code.g)).toBe(0);
      current = shiftXMod(current, 7);
    }
  });

  test("systematic encoding matches the lecture Hamming word", () => {
    const code = buildCode(7, [1]);
    const message = defaultMessage(code.k);
    expect(message).toBe(0b1101);
    const encoded = encode(message, code.k, code.g, code.n, "systematic");
    expect(encoded.remainder).toBe(0b1);
    expect(encoded.codeword).toBe(0b1101001);
    expect(polyBits(encoded.codeword, 7)).toEqual([1, 1, 0, 1, 0, 0, 1]);
    expect(syndromeOf(encoded.codeword, code.g)).toBe(0);
    expect(decodedMessage(encoded.codeword, code.k, code.g, code.n, "systematic")).toBe(message);

    const direct = encode(message, code.k, code.g, code.n, "direct");
    expect(direct.codeword).toBe(polyMul(message, code.g));
    expect(syndromeOf(direct.codeword, code.g)).toBe(0);
    expect(decodedMessage(direct.codeword, code.k, code.g, code.n, "direct")).toBe(message);
  });

  test("single-error syndromes identify Hamming positions and detect ambiguity", () => {
    const code = buildCode(7, [1]);
    const syndromes = singleErrorSyndromes(code.g, 7);
    expect(new Set(syndromes).size).toBe(7);
    const transmitted = 0b1101001;
    for (let exponent = 0; exponent < 7; exponent++) {
      const received = transmitted ^ (1 << exponent);
      const decoded = decodeSyndrome(received, code.g, 7);
      expect(decoded.status).toBe("single");
      expect(decoded.positions).toEqual([exponent]);
      expect(decoded.syndrome).toBe(syndromes[exponent]);
      expect(decoded.corrected).toBe(transmitted);
    }
    expect(decodeSyndrome(transmitted, code.g, 7).status).toBe("ok");

    const parity = buildCode(7, [0]);
    const parityError = 0b1010101 ^ 0b100;
    expect(decodeSyndrome(parityError, parity.g, 7).status).toBe("ambiguous");
  });

  test("a single error in BCH(15,7,5) is uniquely located", () => {
    const code = buildCode(15, [2, 4]);
    const syndromes = singleErrorSyndromes(code.g, 15);
    expect(new Set(syndromes).size).toBe(15);
    const transmitted = polyMul(defaultMessage(code.k), code.g);
    const received = transmitted ^ (1 << 9);
    const decoded = decodeSyndrome(received, code.g, 15);
    expect(decoded.status).toBe("single");
    expect(decoded.positions).toEqual([9]);
    expect(decoded.corrected).toBe(transmitted);
  });
});
