import { describe, expect, test } from "bun:test";
import {
  berlekampWelch,
  bruteDecode,
  decode,
  EXP,
  encode,
  fieldTex,
  fieldText,
  gfAdd,
  gfDiv,
  gfMul,
  gfPow,
  PRESETS,
  parameters,
  presetById,
  receivedFor,
} from "../src/labs/reed-solomon/model";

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
    const preset = presetById("book")!;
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
      const t = parameters(preset.k).t;
      const received = receivedFor(preset.message, preset.errors);
      if (preset.errors.length <= t) {
        for (const result of [berlekampWelch(received, preset.k), bruteDecode(received, preset.k)]) {
          expect(result.ok).toBe(true);
          expect(result.message).toEqual(preset.message);
        }
      }
    }
  });

  test("more than t errors are outside the guarantee", () => {
    const preset = presetById("clean")!;
    const received = receivedFor(preset.message, [
      { position: 0, value: 0 },
      { position: 1, value: 0 },
      { position: 2, value: 0 },
    ]);
    const result = berlekampWelch(received, 3);
    if (result.ok) expect(result.message).not.toEqual(preset.message);
  });

  test("RS parameters and k=4 preset", () => {
    expect(parameters(3)).toEqual({ n: 7, k: 3, d: 5, t: 2, rate: 3 / 7 });
    const preset = presetById("rs4")!;
    const received = receivedFor(preset.message, preset.errors);
    const result = bruteDecode(received, 4);
    expect(result.ok).toBe(true);
    expect(result.message).toEqual(preset.message);
  });
});
