/* Polynomials over GF(2), cyclic codes from divisors of x^n + 1, systematic encoding and syndromes. */

export type RingN = 7 | 15;
export type CodeMode = "systematic" | "direct";
export type SyndromeStatus = "ok" | "single" | "ambiguous" | "none";

export interface PolyFactor {
  mask: number;
  tex: string;
  label: string;
  degree: number;
}

export interface RingSpec {
  n: RingN;
  modulus: number;
  modulusTex: string;
  factors: PolyFactor[];
}

export interface DivisionStep {
  term: number;
  shift: number;
  before: number;
  product: number;
  after: number;
}

export interface DivisionResult {
  quotient: number;
  remainder: number;
  steps: DivisionStep[];
}

export interface CodeSpec {
  n: RingN;
  k: number;
  degree: number;
  g: number;
  h: number;
  wordCount: number;
  d: number | null;
  spectrum: number[];
  words: number[] | null;
  presetId: string | null;
  name: string;
}

export interface CyclicPreset {
  id: string;
  label: string;
  n: RingN;
  factors: number[];
  description: string;
}

export interface EncodeResult {
  mode: CodeMode;
  shifted: number;
  quotient: number;
  remainder: number;
  codeword: number;
}

export interface DecodeSyndromeResult {
  syndrome: number;
  positions: number[];
  corrected: number | null;
  status: SyndromeStatus;
}

export function polyDegree(mask: number): number {
  return mask === 0 ? -1 : 31 - Math.clz32(mask);
}

export function polyWeight(mask: number): number {
  let value = mask >>> 0;
  let count = 0;
  while (value !== 0) {
    value &= value - 1;
    count++;
  }
  return count;
}

export function polyTex(mask: number): string {
  if (mask === 0) return "0";
  const terms: string[] = [];
  for (let degree = polyDegree(mask); degree >= 0; degree--) {
    if (((mask >>> degree) & 1) === 0) continue;
    if (degree === 0) terms.push("1");
    else if (degree === 1) terms.push("x");
    else terms.push(`x^${degree}`);
  }
  return terms.join(" + ");
}

export function polyLabel(mask: number): string {
  return polyTex(mask);
}

export function polyBits(mask: number, length: number): number[] {
  return Array.from({ length }, (_, index) => (mask >>> (length - 1 - index)) & 1);
}

export function bitsToMask(bits: number[]): number {
  return bits.reduce((mask, bit) => (mask << 1) | (bit ? 1 : 0), 0);
}

export function togglePolynomialBit(mask: number, degree: number): number {
  return mask ^ (1 << degree);
}

export function polyAdd(left: number, right: number): number {
  return left ^ right;
}

export function polyMul(left: number, right: number): number {
  let a = left >>> 0;
  let b = right >>> 0;
  let result = 0;
  while (b !== 0) {
    if ((b & 1) === 1) result ^= a;
    a <<= 1;
    b >>>= 1;
  }
  return result >>> 0;
}

export function polyDivMod(dividend: number, divisor: number): DivisionResult | null {
  if (divisor === 0) return null;
  let remainder = dividend >>> 0;
  const divisorDegree = polyDegree(divisor);
  let quotient = 0;
  const steps: DivisionStep[] = [];
  while (remainder !== 0 && polyDegree(remainder) >= divisorDegree) {
    const shift = polyDegree(remainder) - divisorDegree;
    const term = 1 << shift;
    const product = polyMul(term, divisor);
    const before = remainder;
    remainder ^= product;
    quotient ^= term;
    steps.push({ term, shift, before, product, after: remainder });
  }
  return { quotient, remainder, steps };
}

export function polyMod(dividend: number, divisor: number): number {
  return polyDivMod(dividend, divisor)?.remainder ?? 0;
}

export function polyGcd(left: number, right: number): number {
  let a = left >>> 0;
  let b = right >>> 0;
  while (b !== 0) {
    const division = polyDivMod(a, b);
    if (!division) return a;
    a = b;
    b = division.remainder;
  }
  return a;
}

export function shiftXMod(word: number, n: RingN): number {
  const limit = (1 << n) - 1;
  return (((word << 1) & limit) | (word >>> (n - 1))) & limit;
}

const RAW_FACTORS: Record<RingN, { mask: number }[]> = {
  7: [{ mask: 0b11 }, { mask: 0b1011 }, { mask: 0b1101 }],
  15: [{ mask: 0b11 }, { mask: 0b111 }, { mask: 0b10011 }, { mask: 0b11001 }, { mask: 0b11111 }],
};

function buildRing(n: RingN): RingSpec {
  const factors = RAW_FACTORS[n].map(({ mask }) => ({
    mask,
    tex: polyTex(mask),
    label: polyLabel(mask),
    degree: polyDegree(mask),
  }));
  return {
    n,
    modulus: (1 << n) | 1,
    modulusTex: `x^{${n}} + 1`,
    factors,
  };
}

export const RINGS: Record<RingN, RingSpec> = {
  7: buildRing(7),
  15: buildRing(15),
};

export function getRing(n: RingN): RingSpec {
  return RINGS[n];
}

export const CYCLIC_PRESETS: CyclicPreset[] = [
  {
    id: "hamming7",
    label: "Хэмминг (7, 4, 3)",
    n: 7,
    factors: [1],
    description: "Классический циклический код Хэмминга: исправляет одну ошибку.",
  },
  {
    id: "simplex7",
    label: "Симплекс (7, 3, 4)",
    n: 7,
    factors: [0, 1],
    description: "Дуальный к Хэммингу: все ненулевые слова имеют вес 4.",
  },
  {
    id: "parity7",
    label: "Чётность (7, 6, 2)",
    n: 7,
    factors: [0],
    description: "Проверка чётности веса слова.",
  },
  {
    id: "repetition7",
    label: "Повторение (7, 1, 7)",
    n: 7,
    factors: [1, 2],
    description: "Два слова: нулевое и слово из одних единиц.",
  },
  {
    id: "hamming15",
    label: "Хэмминг (15, 11, 3)",
    n: 15,
    factors: [2],
    description: "Циклическая форма кода Хэмминга длины 15.",
  },
  {
    id: "bch15",
    label: "БЧХ (15, 7, 5)",
    n: 15,
    factors: [2, 4],
    description: "Исправляет две ошибки; порождающий многочлен степени 8.",
  },
  {
    id: "bch15b",
    label: "Второй БЧХ (15, 7, 5)",
    n: 15,
    factors: [3, 4],
    description: "Симметричный выбор двух множителей степени 4 с тем же расстоянием 5.",
  },
];

export function sortFactors(indices: number[], n: RingN): number[] {
  const bound = RINGS[n].factors.length;
  return [...new Set(indices.filter((index) => Number.isInteger(index) && index >= 0 && index < bound))].sort(
    (left, right) => left - right,
  );
}

export function factorProduct(n: RingN, selectedIndices: number[]): number {
  const factors = RINGS[n].factors;
  let product = 1;
  for (const index of sortFactors(selectedIndices, n)) {
    product = polyMul(product, factors[index].mask);
  }
  return product;
}

export function factorizationTex(n: RingN): string {
  const ring = RINGS[n];
  const right = ring.factors.map((factor) => `(${factor.tex})`).join("");
  return `${ring.modulusTex} = ${right}`;
}

export function matchPreset(n: RingN, selectedIndices: number[]): CyclicPreset | null {
  const normalized = sortFactors(selectedIndices, n).join(",");
  return (
    CYCLIC_PRESETS.find((preset) => preset.n === n && sortFactors(preset.factors, preset.n).join(",") === normalized) ??
    null
  );
}

export function defaultMessage(k: number): number {
  if (k <= 0) return 0;
  if (k <= 4) return 0b1101 & ((1 << k) - 1);
  return ((0b1101 << (k - 4)) | 1) & ((1 << k) - 1);
}

export function buildCode(n: RingN, selectedIndices: number[]): CodeSpec {
  const normalized = sortFactors(selectedIndices, n);
  const ring = RINGS[n];
  const g = factorProduct(n, normalized);
  const degree = polyDegree(g);
  const k = n - degree;
  const wordCount = 1 << k;
  const spectrum = new Array<number>(n + 1).fill(0);
  const words: number[] | null = wordCount <= 32 ? [] : null;
  for (let message = 0; message < wordCount; message++) {
    const codeword = polyMul(message, g);
    spectrum[polyWeight(codeword)]++;
    if (words) words.push(codeword);
  }
  let distance: number | null = null;
  if (k > 0) {
    for (let weight = 1; weight <= n; weight++) {
      if (spectrum[weight] > 0) {
        distance = weight;
        break;
      }
    }
  }
  const division = polyDivMod(ring.modulus, g);
  const h = division?.quotient ?? 1;
  const preset = matchPreset(n, normalized);
  return {
    n,
    k,
    degree,
    g,
    h,
    wordCount,
    d: distance,
    spectrum,
    words,
    presetId: preset?.id ?? null,
    name: preset?.label ?? "Свой циклический код",
  };
}

export function syndromeOf(word: number, g: number): number {
  return polyMod(word, g);
}

export function singleErrorSyndromes(g: number, n: RingN): number[] {
  return Array.from({ length: n }, (_, exponent) => syndromeOf(1 << exponent, g));
}

export function decodeSyndrome(received: number, g: number, n: RingN): DecodeSyndromeResult {
  const syndrome = syndromeOf(received, g);
  if (syndrome === 0) {
    return { syndrome, positions: [], corrected: null, status: "ok" };
  }
  const syndromes = singleErrorSyndromes(g, n);
  const positions = syndromes.flatMap((value, exponent) => (value === syndrome ? [exponent] : []));
  if (positions.length === 1) {
    return {
      syndrome,
      positions,
      corrected: received ^ (1 << positions[0]),
      status: "single",
    };
  }
  return {
    syndrome,
    positions,
    corrected: null,
    status: positions.length > 1 ? "ambiguous" : "none",
  };
}

export function encode(message: number, k: number, g: number, n: RingN, mode: CodeMode): EncodeResult {
  if (mode === "direct") {
    return {
      mode,
      shifted: message,
      quotient: 0,
      remainder: 0,
      codeword: polyMul(message, g),
    };
  }
  const shifted = message << (n - k);
  const division = polyDivMod(shifted, g);
  const quotient = division?.quotient ?? 0;
  const remainder = division?.remainder ?? 0;
  return {
    mode,
    shifted,
    quotient,
    remainder,
    codeword: shifted ^ remainder,
  };
}

export function decodedMessage(codeword: number, k: number, g: number, n: RingN, mode: CodeMode): number {
  if (mode === "systematic") {
    if (k === 0) return 0;
    return (codeword >>> (n - k)) & ((1 << k) - 1);
  }
  const quotient = polyDivMod(codeword, g)?.quotient ?? 0;
  return k === 0 ? 0 : quotient & ((1 << k) - 1);
}

export function spectralFormula(spectrum: number[]): string {
  const terms: string[] = [];
  for (let weight = 0; weight < spectrum.length; weight++) {
    const count = spectrum[weight];
    if (count === 0) continue;
    const monomial = weight === 0 ? "1" : weight === 1 ? "z" : `z^${weight}`;
    const coefficient = count === 1 ? "" : `${count}`;
    terms.push(`${coefficient}${monomial}`);
  }
  return terms.join(" + ");
}
