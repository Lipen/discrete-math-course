import { describe, expect, test } from "bun:test";
import {
  berlekampWelch,
  binomialCoefficient,
  bruteAvailable,
  bruteDecode,
  decode,
  defaultPresetFor,
  EXP,
  encode,
  erasureDecode,
  FIELDS,
  type FieldId,
  fieldBits,
  fieldTex,
  fieldText,
  getField,
  gfAdd,
  gfDiv,
  gfInv,
  gfMul,
  gfPow,
  kValuesForField,
  PRESETS,
  parameters,
  parityChecks,
  points,
  presetById,
  presetsForField,
  receivedFor,
  syndrome,
} from "../src/labs/reed-solomon/model";

const GF16_EXP = [1, 2, 4, 8, 3, 6, 12, 11, 5, 10, 7, 14, 15, 13, 9];

function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("ожидаемое значение отсутствует");
  return value;
}

describe("GF(8) and RS(7,k)", () => {
  test("GF(8) uses alpha^3 = alpha + 1", () => {
    expect(EXP).toEqual([1, 2, 4, 3, 6, 7, 5]);
    expect(gfAdd(2, 1)).toBe(3);
    expect(gfMul(2, 2)).toBe(4);
    expect(gfMul(4, 2)).toBe(3);
    expect(gfPow(2, 3)).toBe(3);
    expect(gfDiv(3, 2)).toBe(4);
    expect(fieldText(0)).toBe("0");
    expect(fieldText(2)).toBe("α");
    expect(fieldText(7)).toBe("α⁵");
    expect(fieldTex(7)).toBe("\\alpha^{5}");
  });

  test("the book RS(7,3,5) codeword", () => {
    expect(encode([1, 2, 4])).toEqual([7, 3, 7, 5, 5, 3, 1]);
  });

  test("the book two-error received word decodes by both methods", () => {
    const preset = required(presetById("book"));
    const received = receivedFor(preset.message, preset.errors);
    expect(received).toEqual([7, 0, 7, 5, 5, 1, 1]);
    for (const result of [berlekampWelch(received, 3), bruteDecode(received, 3), decode("bw", received, 3)]) {
      expect(result.ok).toBe(true);
      expect(result.message).toEqual([1, 2, 4]);
      expect(result.codeword).toEqual([7, 3, 7, 5, 5, 3, 1]);
      expect(result.errorPositions).toEqual([1, 5]);
    }
    const bw = berlekampWelch(received, 3);
    expect(bw.roots).toEqual([1, 5]);
    expect(bw.locator).toEqual([5, 5, 1]);
    expect(bw.t).toBe(2);
  });

  test("all single-symbol errors for k=4 and k=5 are corrected by both decoders", () => {
    for (const k of [4, 5]) {
      const message = [1, 2, 4, 3, 6, 7].slice(0, k);
      const code = encode(message);
      for (let position = 0; position < 7; position++) {
        const received = code.slice();
        received[position] = gfAdd(code[position], 1);
        for (const result of [berlekampWelch(received, k), bruteDecode(received, k)]) {
          expect(result.ok).toBe(true);
          expect(result.message).toEqual(message);
          expect(result.errorPositions).toEqual([position]);
        }
      }
    }
  });

  test("all two-symbol error patterns for k=2 and k=3 are corrected by both decoders", () => {
    for (const k of [2, 3]) {
      const message = [1, 2, 4].slice(0, k);
      const code = encode(message);
      for (let first = 0; first < 7; first++) {
        for (let second = first + 1; second < 7; second++) {
          const received = code.slice();
          received[first] = gfAdd(code[first], 1);
          received[second] = gfAdd(code[second], 2);
          for (const result of [berlekampWelch(received, k), bruteDecode(received, k)]) {
            expect(result.ok).toBe(true);
            expect(result.message).toEqual(message);
            expect(result.errorPositions).toEqual([first, second]);
          }
        }
      }
    }
  });

  test("every error pattern up to t is corrected", () => {
    for (const preset of PRESETS) {
      const t = parameters(preset.k, preset.field).t;
      const received = receivedFor(preset.message, preset.errors, preset.field);
      if (preset.errors.length <= t) {
        const decoders = [berlekampWelch(received, preset.k, preset.field)];
        if (bruteAvailable(preset.field)) decoders.push(bruteDecode(received, preset.k, preset.field));
        for (const result of decoders) {
          expect(result.ok).toBe(true);
          expect(result.message).toEqual(preset.message);
        }
      }
    }
  });

  test("more than t errors are outside the guarantee", () => {
    const preset = required(presetById("clean"));
    const received = receivedFor(preset.message, [
      { position: 0, value: 0 },
      { position: 1, value: 0 },
      { position: 2, value: 0 },
    ]);
    const result = berlekampWelch(received, 3);
    if (result.ok) expect(result.message).not.toEqual(preset.message);
  });

  test("GF(8) k choices start at 1 and k=1 decodes", () => {
    expect(kValuesForField("gf8")).toEqual([1, 2, 3, 4, 5, 6]);
    expect(kValuesForField("gf16")).toEqual(Array.from({ length: 14 }, (_, index) => index + 1));
    expect(parameters(1)).toEqual({ n: 7, k: 1, d: 7, t: 3, rate: 1 / 7 });
    const message = [5];
    const code = encode(message);
    const noisy = code.slice();
    noisy[0] = gfAdd(noisy[0], 1);
    const result = berlekampWelch(noisy, 1);
    expect(result.ok).toBe(true);
    expect(result.message).toEqual(message);
  });

  test("RS parameters and k=4 preset", () => {
    expect(parameters(3)).toEqual({ n: 7, k: 3, d: 5, t: 2, rate: 3 / 7 });
    const preset = required(presetById("rs4"));
    const received = receivedFor(preset.message, preset.errors);
    const result = bruteDecode(received, 4);
    expect(result.ok).toBe(true);
    expect(result.message).toEqual(preset.message);
    expect(preset.field).toBe("gf8");
  });
});

describe("GF(16) arithmetic in polynomial basis", () => {
  test("GF(16) uses x^4 + x + 1 and the 15-element primitive cycle", () => {
    const field = getField("gf16");
    expect(field.title).toContain("GF(16)");
    expect(field.bits).toBe(4);
    expect(field.elements).toHaveLength(16);
    expect(FIELDS.gf8.elements).toHaveLength(8);
    expect(field.exp).toEqual(GF16_EXP);
    expect(points("gf16")).toEqual(GF16_EXP);
    expect(field.log[3]).toBe(4);
    expect(field.log[15]).toBe(12);
    expect(gfAdd(10, 6, "gf16")).toBe(12);
    expect(gfMul(8, 2, "gf16")).toBe(3);
    expect(gfMul(8, 4, "gf16")).toBe(6);
    expect(gfMul(8, 8, "gf16")).toBe(12);
    expect(gfMul(3, 8, "gf16")).toBe(11);
    expect(gfMul(15, 15, "gf16")).toBe(10);
    expect(gfPow(2, 4, "gf16")).toBe(3);
    expect(gfPow(2, 15, "gf16")).toBe(1);
    expect(gfInv(2, "gf16")).toBe(9);
    expect(gfDiv(1, 2, "gf16")).toBe(9);
    expect(fieldText(0, "gf16")).toBe("0");
    expect(fieldText(2, "gf16")).toBe("α");
    expect(fieldText(3, "gf16")).toBe("α⁴");
    expect(fieldText(15, "gf16")).toBe("α¹²");
    expect(fieldTex(15, "gf16")).toBe("\\alpha^{12}");
    expect(fieldBits(11, "gf16")).toBe("1011");
    expect(fieldBits(0, "gf16")).toBe("0000");
    expect(() => gfInv(0, "gf16")).toThrow(/GF\(16\)/);
    expect(() => gfAdd(16, 1, "gf16")).toThrow(/GF\(16\)/);
  });

  test("nonzero elements are invertible and multiplication distributes over addition", () => {
    for (let a = 1; a < 16; a++) {
      expect(gfMul(a, gfInv(a, "gf16"), "gf16")).toBe(1);
    }
    for (let a = 0; a < 16; a++) {
      for (let b = 0; b < 16; b++) {
        for (let c = 0; c < 16; c++) {
          expect(gfMul(a, gfAdd(b, c, "gf16"), "gf16")).toBe(gfAdd(gfMul(a, b, "gf16"), gfMul(a, c, "gf16"), "gf16"));
        }
      }
    }
  });
});

describe("RS(15,k) over GF(16)", () => {
  const gf16Message = [1, 2, 4, 8, 3, 6, 12, 11, 5, 10, 7];

  test("RS(15,11,5) codeword matches polynomial-basis evaluation", () => {
    const codeword = encode(gf16Message, "gf16");
    expect(codeword).toEqual([5, 2, 1, 4, 7, 1, 9, 3, 1, 6, 11, 1, 14, 13, 1]);
    expect(codeword).toHaveLength(15);
    expect(points("gf16")[4]).toBe(3);
    expect(codeword[4]).toBe(7);
    expect(encode([1, 2, 4])).toEqual([7, 3, 7, 5, 5, 3, 1]);
  });

  test("RS(15,k) parameters, presets and default preset", () => {
    expect(parameters(11, "gf16")).toEqual({ n: 15, k: 11, d: 5, t: 2, rate: 11 / 15 });
    expect(parameters(9, "gf16")).toEqual({ n: 15, k: 9, d: 7, t: 3, rate: 9 / 15 });
    expect(parameters(13, "gf16")).toEqual({ n: 15, k: 13, d: 3, t: 1, rate: 13 / 15 });
    expect(parameters(14, "gf16")).toEqual({ n: 15, k: 14, d: 2, t: 0, rate: 14 / 15 });
    expect(presetsForField("gf16").map((preset) => preset.id)).toEqual(["gf16-rs15-11", "gf16-rs15-9", "gf16-rs15-13"]);
    expect(presetsForField("gf8").map((preset) => preset.id)).toEqual(["book", "clean", "one-error", "zero", "rs4"]);
    expect(defaultPresetFor("gf8").id).toBe("book");
    expect(defaultPresetFor("gf16").field).toBe("gf16");
    expect(defaultPresetFor("gf16").k).toBe(11);

    for (const preset of presetsForField("gf16")) {
      expect(preset.field).toBe("gf16");
      expect(preset.message).toHaveLength(preset.k);
      const params = parameters(preset.k, preset.field);
      expect(params.n).toBe(15);
      expect(preset.errors.length).toBeLessThanOrEqual(params.t);
      const clean = encode(preset.message, preset.field);
      const received = receivedFor(preset.message, preset.errors, preset.field);
      expect(received).toHaveLength(15);
      for (const error of preset.errors) {
        expect(received[error.position]).toBe(error.value);
        expect(received[error.position]).not.toBe(clean[error.position]);
      }
      const result = berlekampWelch(received, preset.k, preset.field);
      expect(result.ok).toBe(true);
      expect(result.message).toEqual(preset.message);
      expect(result.errorPositions).toEqual(preset.errors.map((error) => error.position));
      const brute = bruteDecode(received, preset.k, preset.field);
      expect(brute.ok).toBe(false);
      expect(brute.combinations).toBe(binomialCoefficient(15, preset.k));
      expect(brute.reason).toContain("Перебор");
      expect(brute.reason).toContain("GF(16)");
    }
  });

  test("Berlekamp-Welch corrects all single-symbol errors in RS(15,13,3)", () => {
    const message = GF16_EXP.slice(0, 13);
    const code = encode(message, "gf16");
    for (let position = 0; position < 15; position++) {
      const received = code.slice();
      received[position] = gfAdd(code[position], 1, "gf16");
      const result = berlekampWelch(received, 13, "gf16");
      expect(result.ok).toBe(true);
      expect(result.message).toEqual(message);
      expect(result.errorPositions).toEqual([position]);
    }
  });

  test("Berlekamp-Welch corrects every two-symbol error pattern in RS(15,11,5)", () => {
    const code = encode(gf16Message, "gf16");
    for (let first = 0; first < 15; first++) {
      for (let second = first + 1; second < 15; second++) {
        const received = code.slice();
        received[first] = gfAdd(code[first], 1, "gf16");
        received[second] = gfAdd(code[second], 2, "gf16");
        const result = berlekampWelch(received, 11, "gf16");
        expect(result.ok).toBe(true);
        expect(result.message).toEqual(gf16Message);
        expect(result.errorPositions).toEqual([first, second]);
      }
    }
  });

  test("Berlekamp-Welch corrects three-symbol errors in RS(15,9,7)", () => {
    const message = GF16_EXP.slice(0, 9);
    const code = encode(message, "gf16");
    const patterns = [
      [
        [1, 1],
        [5, 2],
        [10, 4],
      ],
      [
        [0, 3],
        [7, 5],
        [14, 8],
      ],
      [
        [2, 1],
        [3, 2],
        [4, 4],
      ],
      [
        [11, 7],
        [12, 9],
        [13, 11],
      ],
    ];
    for (const pattern of patterns) {
      const received = code.slice();
      for (const [position, delta] of pattern) {
        received[position] = gfAdd(code[position], delta, "gf16");
      }
      const result = berlekampWelch(received, 9, "gf16");
      expect(result.ok).toBe(true);
      expect(result.message).toEqual(message);
      expect(result.errorPositions).toEqual(pattern.map(([position]) => position));
    }
  });

  test("Berlekamp-Welch detects uncorrectable errors outside t", () => {
    const message14 = GF16_EXP.slice(0, 14);
    const clean14 = encode(message14, "gf16");
    const singleBad = clean14.slice();
    singleBad[3] = gfAdd(singleBad[3], 1, "gf16");
    const noCorrection = berlekampWelch(singleBad, 14, "gf16");
    expect(noCorrection.ok).toBe(false);
    expect(noCorrection.message).toBeNull();
    expect(noCorrection.reason).toContain("несовместна");

    const code = encode(gf16Message, "gf16");
    const received = code.slice();
    for (const [position, delta] of [
      [0, 1],
      [4, 2],
      [9, 4],
    ]) {
      received[position] = gfAdd(received[position], delta, "gf16");
    }
    const beyond = berlekampWelch(received, 11, "gf16");
    expect(beyond.ok).toBe(false);
    expect(beyond.message).toBeNull();
    expect(beyond.reason).toContain("не делится");
  });

  test("brute force is explicitly disabled for GF(16) but remains available for GF(8)", () => {
    expect(bruteAvailable("gf8")).toBe(true);
    expect(bruteAvailable("gf16")).toBe(false);
    const message = GF16_EXP.slice(0, 11);
    const received = encode(message, "gf16");
    for (const result of [bruteDecode(received, 11, "gf16"), decode("brute", received, 11, "gf16")]) {
      expect(result.ok).toBe(false);
      expect(result.method).toBe("brute");
      expect(result.field).toBe("gf16");
      expect(result.combinations).toBe(1365);
      expect(result.reason).toContain("C(15, 11) = 1365");
      expect(result.reason).toContain("Берлекампа — Уэлча");
    }
    const gf8 = defaultPresetFor("gf8");
    const decoded = bruteDecode(encode(gf8.message), 3);
    expect(decoded.ok).toBe(true);
    expect(decoded.combinations).toBe(35);
  });
});

describe("Syndromes of the evaluation RS code", () => {
  test("parity checks are H_{j,i} = alpha^{ij} for j = 1..n-k", () => {
    const gf8Points = points("gf8");
    const gf8Checks = parityChecks(3);
    expect(gf8Checks).toHaveLength(4);
    for (let j = 1; j <= 4; j++) {
      expect(gf8Checks[j - 1]).toEqual(gf8Points.map((x) => gfPow(x, j)));
    }
    const gf16Points = points("gf16");
    const gf16Checks = parityChecks(11, "gf16");
    expect(gf16Checks).toHaveLength(4);
    for (let j = 1; j <= 4; j++) {
      expect(gf16Checks[j - 1]).toEqual(gf16Points.map((x) => gfPow(x, j, "gf16")));
    }
  });

  test("syndrome vanishes on every codeword for GF(8) and GF(16)", () => {
    for (let k = 1; k <= 7; k++) {
      const message = [1, 2, 4, 3, 6, 7, 5].slice(0, k);
      expect(syndrome(encode(message), k)).toEqual(new Array(7 - k).fill(0));
    }
    for (const k of [1, 4, 9, 11, 13, 14]) {
      const message = GF16_EXP.slice(0, k);
      expect(syndrome(encode(message, "gf16"), k, "gf16")).toEqual(new Array(15 - k).fill(0));
    }
    for (const preset of PRESETS) {
      const codeword = encode(preset.message, preset.field);
      const capacity = parameters(preset.k, preset.field).n - preset.k;
      expect(syndrome(codeword, preset.k, preset.field)).toEqual(new Array(capacity).fill(0));
    }
  });

  test("a single-symbol error gives the expected nonzero syndrome witness", () => {
    const cases: Array<{ field: FieldId; k: number; message: number[] }> = [
      { field: "gf8", k: 3, message: [1, 2, 4] },
      { field: "gf16", k: 11, message: [1, 2, 4, 8, 3, 6, 12, 11, 5, 10, 7] },
      { field: "gf16", k: 13, message: GF16_EXP.slice(0, 13) },
    ];
    for (const { field, k, message } of cases) {
      const spec = getField(field);
      const xs = points(field);
      const clean = encode(message, field);
      for (let position = 0; position < spec.n; position++) {
        const delta = position + 1;
        const received = clean.slice();
        received[position] = gfAdd(received[position], delta, field);
        const got = syndrome(received, k, field);
        expect(got).toHaveLength(spec.n - k);
        const expected = Array.from({ length: spec.n - k }, (_, j) =>
          gfMul(delta, gfPow(xs[position], j + 1, field), field),
        );
        expect(got).toEqual(expected);
        expect(got.some((value) => value !== 0)).toBe(true);
      }
    }
  });

  test("preset errors give nonzero witnesses equal to H e", () => {
    const preset = required(presetById("book"));
    const received = receivedFor(preset.message, preset.errors);
    expect(syndrome(received, preset.k)).toEqual([3, 1, 1, 0]);

    for (const item of PRESETS.filter((candidate) => candidate.errors.length > 0)) {
      const clean = encode(item.message, item.field);
      const word = receivedFor(item.message, item.errors, item.field);
      const errorVector = word.map((value, index) => gfAdd(value, clean[index], item.field));
      const checks = parityChecks(item.k, item.field);
      const expected = checks.map((row) =>
        row.reduce(
          (sum, coefficient, index) => gfAdd(sum, gfMul(coefficient, errorVector[index], item.field), item.field),
          0,
        ),
      );
      const got = syndrome(word, item.k, item.field);
      expect(got).toEqual(expected);
      expect(got.some((value) => value !== 0)).toBe(true);
    }
  });

  test("syndrome rejects mismatched length and k outside 1..n", () => {
    const codeword = encode([1, 2, 4]);
    expect(() => syndrome(codeword.slice(0, 6), 3)).toThrow(RangeError);
    expect(() => syndrome(codeword, 0)).toThrow(RangeError);
    expect(() => syndrome(codeword, 8)).toThrow(RangeError);
    expect(() => parityChecks(8)).toThrow(RangeError);
  });
});

describe("Erasure decoding of the evaluation RS code", () => {
  test("restores codewords after e = n-k erasures for every GF(8) k", () => {
    for (const k of [2, 3, 4, 5, 6]) {
      const message = [1, 2, 4, 3, 6, 7].slice(0, k);
      const codeword = encode(message);
      const capacity = 7 - k;
      const erased = Array.from({ length: capacity }, (_, index) => index);
      const received = codeword.slice();
      for (const position of erased) received[position] = gfAdd(received[position], 1);
      const result = erasureDecode(received, k, erased);
      expect(result.ok).toBe(true);
      expect(result.e).toBe(capacity);
      expect(result.capacity).toBe(capacity);
      expect(result.remaining).toHaveLength(k);
      expect(result.message).toEqual(message);
      expect(result.codeword).toEqual(codeword);
      expect(result.restored).toEqual(erased.map((position) => ({ position, value: codeword[position] })));
      expect(result.mismatches).toEqual([]);
    }
  });

  test("restores codewords after up to n-k erasures in RS(15,k) over GF(16)", () => {
    for (const k of [9, 11, 13, 14]) {
      const message = GF16_EXP.slice(0, k);
      const codeword = encode(message, "gf16");
      const capacity = 15 - k;
      const erased = Array.from({ length: capacity }, (_, index) => index);
      const received = codeword.slice();
      for (const position of erased) received[position] = gfAdd(received[position], 1, "gf16");
      const result = erasureDecode(received, k, erased, "gf16");
      expect(result.ok).toBe(true);
      expect(result.e).toBe(capacity);
      expect(result.remaining).toHaveLength(k);
      expect(result.message).toEqual(message);
      expect(result.codeword).toEqual(codeword);
      expect(result.restored).toEqual(erased.map((position) => ({ position, value: codeword[position] })));
    }
  });

  test("marking the two book errors as erasures recovers the message", () => {
    const preset = required(presetById("book"));
    const received = receivedFor(preset.message, preset.errors);
    const result = erasureDecode(received, preset.k, [1, 5]);
    expect(result.ok).toBe(true);
    expect(result.message).toEqual(preset.message);
    expect(result.codeword).toEqual(encode(preset.message));
    expect(result.remaining).toEqual([0, 2, 3, 4, 6]);
    expect(result.restored).toEqual([
      { position: 1, value: 3 },
      { position: 5, value: 3 },
    ]);
  });

  test("more than n-k erasures fail with an explanation", () => {
    const codeword = encode([1, 2, 4]);
    const result = erasureDecode(codeword, 3, [0, 1, 2, 3, 4]);
    expect(result.ok).toBe(false);
    expect(result.e).toBe(5);
    expect(result.capacity).toBe(4);
    expect(result.remaining).toEqual([5, 6]);
    expect(result.message).toBeNull();
    expect(result.codeword).toBeNull();
    expect(result.restored).toEqual([]);
    expect(result.reason).toContain("e = 5");
    expect(result.reason).toContain("n - k = 4");
  });

  test("inconsistent unerased positions are reported as failure", () => {
    const received = receivedFor(
      [1, 2, 4],
      [
        { position: 1, value: 0 },
        { position: 5, value: 1 },
      ],
    );
    const withOneErasure = erasureDecode(received, 3, [1]);
    expect(withOneErasure.ok).toBe(false);
    expect(withOneErasure.message).toBeNull();
    expect(withOneErasure.codeword).toBeNull();
    expect(withOneErasure.mismatches).toEqual([5]);
    expect(withOneErasure.reason).toContain("5");

    const noErasure = erasureDecode(received, 3, []);
    expect(noErasure.ok).toBe(false);
    expect(noErasure.message).toBeNull();
    expect(noErasure.mismatches.length).toBeGreaterThan(0);
    expect(noErasure.reason).toContain("Стираний нет");
  });

  test("a clean word succeeds without erasures and duplicate erasures count once", () => {
    const codeword = encode([1, 2, 4]);
    const clean = erasureDecode(codeword, 3, []);
    expect(clean.ok).toBe(true);
    expect(clean.e).toBe(0);
    expect(clean.message).toEqual([1, 2, 4]);
    expect(clean.restored).toEqual([]);
    expect(clean.reason).toContain("уже лежит в коде");

    const duplicated = erasureDecode(codeword, 3, [0, 0, 2, 2]);
    expect(duplicated.ok).toBe(true);
    expect(duplicated.e).toBe(2);
    expect(duplicated.erasures).toEqual([0, 2]);
    expect(duplicated.restored).toEqual([
      { position: 0, value: 7 },
      { position: 2, value: 7 },
    ]);
  });

  test("erasure capacity is n-k and the mixed relation reduces to current t at e=0", () => {
    for (const field of ["gf8", "gf16"] as FieldId[]) {
      const n = getField(field).n;
      for (let k = 1; k < n; k++) {
        const params = parameters(k, field);
        const capacity = n - k;
        expect(params.t).toBe(Math.floor(capacity / 2));
        expect(2 * params.t).toBeLessThanOrEqual(capacity);

        const message = Array.from({ length: k }, (_, index) => (index % (getField(field).size - 1)) + 1);
        const codeword = encode(message, field);
        const erased = Array.from({ length: capacity }, (_, index) => index);
        const recovered = erasureDecode(codeword, k, erased, field);
        expect(recovered.ok).toBe(true);
        expect(recovered.message).toEqual(message);

        const tooMany = Array.from({ length: capacity + 1 }, (_, index) => index);
        const failed = erasureDecode(codeword, k, tooMany, field);
        expect(failed.ok).toBe(false);
        expect(failed.reason).toContain("n - k");
      }
    }
  });

  test("invalid erasure positions and received length are rejected", () => {
    const codeword = encode([1, 2, 4]);
    expect(() => erasureDecode(codeword, 3, [7])).toThrow(RangeError);
    expect(() => erasureDecode(codeword, 3, [-1])).toThrow(RangeError);
    expect(() => erasureDecode(codeword, 3, [1.5])).toThrow(RangeError);
    expect(() => erasureDecode(codeword.slice(0, 6), 3, [])).toThrow(RangeError);
    expect(() => erasureDecode(codeword, 0, [])).toThrow(RangeError);
  });
});
