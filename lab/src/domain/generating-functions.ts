/* Generating functions: linear recurrences, rational series and combinatorial families. */

const MAX_COEFF = 9n;
const MAX_INITIAL = 99n;
export const GF_MAX_ORDER = 4;
export const GF_TERM_COUNT = 16;
export const COIN_WEIGHT_OPTIONS = [1, 2, 3, 4, 5, 6] as const;
export const COIN_TERM_COUNT = 14;

export interface RationalPreset {
  id: string;
  label: string;
  description: string;
  coeffs: readonly bigint[];
  initial: readonly bigint[];
}

export const RATIONAL_PRESETS: RationalPreset[] = [
  {
    id: "geometric",
    label: "Геометрическая прогрессия",
    description: "a_n = 2a_{n-1}, a_0 = 1. Производящая функция 1/(1 - 2x): коэффициент a_n равен 2^n.",
    coeffs: [2n],
    initial: [1n],
  },
  {
    id: "fibonacci",
    label: "Числа Фибоначчи",
    description: "F_0 = 0, F_1 = 1, F_n = F_{n-1} + F_{n-2}. Производящая функция x/(1 - x - x^2).",
    coeffs: [1n, 1n],
    initial: [0n, 1n],
  },
  {
    id: "binomial",
    label: "Биномиальные C(n + 2, 2)",
    description:
      "Последовательность 1, 3, 6, 10, 15, ... имеет производящую функцию 1/(1 - x)^3 и рекуррентность a_n = 3a_{n-1} - 3a_{n-2} + a_{n-3}.",
    coeffs: [3n, -3n, 1n],
    initial: [1n, 3n, 6n],
  },
];

export function rationalPresetById(id: string): RationalPreset | undefined {
  return RATIONAL_PRESETS.find((preset) => preset.id === id);
}

export interface RecurrenceAnalysis {
  coeffs: bigint[];
  initial: bigint[];
  terms: bigint[];
  partialSums: bigint[];
  numerator: bigint[];
  denominator: bigint[];
  series: bigint[];
  consistent: boolean;
  firstMismatch: number | null;
  order: number;
  denominatorDegree: number;
}

export type RationalTextResult = { ok: true; analysis: RecurrenceAnalysis } | { ok: false; error: string };

export function parseBoundedInt(text: string, label: string, limit: bigint): bigint {
  const trimmed = text.trim().replace(/\u00a0/g, "");
  if (!/^-?\d+$/.test(trimmed)) {
    throw new Error(`${label}: нужно целое число.`);
  }
  const value = BigInt(trimmed);
  if (value < -limit || value > limit) {
    throw new Error(`${label}: допустимо от -${limit} до ${limit}.`);
  }
  return value;
}

export function parseRationalInputs(
  coefficientTexts: readonly string[],
  initialTexts: readonly string[],
): { coeffs: bigint[]; initial: bigint[] } {
  if (coefficientTexts.length !== initialTexts.length) {
    throw new Error("Число коэффициентов и начальных значений должно совпадать.");
  }
  if (coefficientTexts.length < 1 || coefficientTexts.length > GF_MAX_ORDER) {
    throw new Error(`Порядок рекуррентности: от 1 до ${GF_MAX_ORDER}.`);
  }
  const coeffs = coefficientTexts.map((text, index) => parseBoundedInt(text, `Коэффициент c_${index + 1}`, MAX_COEFF));
  const initial = initialTexts.map((text, index) =>
    parseBoundedInt(text, `Начальное значение a_${index}`, MAX_INITIAL),
  );
  return { coeffs, initial };
}

function trimPolynomial(coefficients: readonly bigint[]): bigint[] {
  let end = coefficients.length;
  while (end > 1 && coefficients[end - 1] === 0n) end -= 1;
  return coefficients.slice(0, end);
}

export function evaluateTerms(coeffs: readonly bigint[], initial: readonly bigint[], count: number): bigint[] {
  if (coeffs.length === 0) throw new Error("Нужен хотя бы один коэффициент рекуррентности.");
  if (initial.length !== coeffs.length) {
    throw new Error("Число начальных значений должно совпадать с порядком рекуррентности.");
  }
  if (!Number.isInteger(count) || count < 0) throw new Error("Число членов должно быть неотрицательным целым.");
  const values = new Array<bigint>(count);
  const order = coeffs.length;
  for (let n = 0; n < Math.min(count, order); n += 1) values[n] = initial[n] as bigint;
  for (let n = order; n < count; n += 1) {
    let sum = 0n;
    for (let j = 0; j < order; j += 1) {
      sum += (coeffs[j] as bigint) * (values[n - 1 - j] as bigint);
    }
    values[n] = sum;
  }
  return values;
}

export function recurrenceDenominator(coeffs: readonly bigint[]): bigint[] {
  return trimPolynomial([1n, ...coeffs.map((coefficient) => -coefficient)]);
}

export function recurrenceNumerator(coeffs: readonly bigint[], initial: readonly bigint[]): bigint[] {
  const order = coeffs.length;
  if (initial.length !== order) throw new Error("Число начальных значений должно совпадать с порядком рекуррентности.");
  const prefix = evaluateTerms(coeffs, initial, order);
  const numerator = new Array<bigint>(order).fill(0n);
  for (let n = 0; n < order; n += 1) {
    let value = prefix[n] as bigint;
    for (let j = 1; j <= n; j += 1) {
      value -= (coeffs[j - 1] as bigint) * (prefix[n - j] as bigint);
    }
    numerator[n] = value;
  }
  return trimPolynomial(numerator);
}

export function seriesFromRational(
  numerator: readonly bigint[],
  denominator: readonly bigint[],
  count: number,
): bigint[] {
  if (denominator[0] !== 1n) {
    throw new Error("Свободный член знаменателя должен быть равен 1.");
  }
  const series = new Array<bigint>(count).fill(0n);
  for (let n = 0; n < count; n += 1) {
    let value = numerator[n] ?? 0n;
    const last = Math.min(n, denominator.length - 1);
    for (let j = 1; j <= last; j += 1) {
      value -= (denominator[j] as bigint) * (series[n - j] as bigint);
    }
    series[n] = value;
  }
  return series;
}

export function analyzeRecurrence(
  coeffs: readonly bigint[],
  initial: readonly bigint[],
  count = GF_TERM_COUNT,
): RecurrenceAnalysis {
  const order = coeffs.length;
  if (order < 1 || order > GF_MAX_ORDER) {
    throw new Error(`Порядок рекуррентности: от 1 до ${GF_MAX_ORDER}.`);
  }
  const terms = evaluateTerms(coeffs, initial, count);
  const partialSums: bigint[] = [];
  let sum = 0n;
  for (const term of terms) {
    sum += term;
    partialSums.push(sum);
  }
  const denominator = recurrenceDenominator(coeffs);
  const numerator = recurrenceNumerator(coeffs, initial);
  const series = seriesFromRational(numerator, denominator, count);
  let firstMismatch: number | null = null;
  for (let index = 0; index < count; index += 1) {
    if (terms[index] !== series[index]) {
      firstMismatch = index;
      break;
    }
  }
  const denominatorDegree = Math.max(0, denominator.length - 1);
  return {
    coeffs: coeffs.slice(),
    initial: initial.slice(),
    terms,
    partialSums,
    numerator,
    denominator,
    series,
    consistent: firstMismatch === null,
    firstMismatch,
    order,
    denominatorDegree,
  };
}

export function analyzeRecurrenceText(
  coefficientTexts: readonly string[],
  initialTexts: readonly string[],
  count = GF_TERM_COUNT,
): RationalTextResult {
  try {
    const { coeffs, initial } = parseRationalInputs(coefficientTexts, initialTexts);
    return { ok: true, analysis: analyzeRecurrence(coeffs, initial, count) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export function polynomialTex(coefficients: readonly bigint[], variable = "x", ascending = false): string {
  const parts: string[] = [];
  const powers = Array.from({ length: coefficients.length }, (_, index) =>
    ascending ? index : coefficients.length - 1 - index,
  );
  for (const power of powers) {
    const coefficient = coefficients[power] as bigint;
    if (coefficient === 0n) continue;
    const abs = coefficient < 0n ? -coefficient : coefficient;
    const variablePart = power === 0 ? "" : power === 1 ? variable : `${variable}^{${power}}`;
    const coefficientPart = variablePart && abs === 1n ? "" : abs.toString();
    const body = `${coefficientPart}${variablePart}`;
    if (parts.length === 0) {
      parts.push(coefficient < 0n ? `-${body}` : body);
    } else {
      parts.push(coefficient < 0n ? ` - ${body}` : ` + ${body}`);
    }
  }
  return parts.length ? parts.join("") : "0";
}

export function recurrenceTex(coeffs: readonly bigint[]): string {
  const terms: string[] = [];
  for (let index = 0; index < coeffs.length; index += 1) {
    const coefficient = coeffs[index] as bigint;
    if (coefficient === 0n) continue;
    const abs = coefficient < 0n ? -coefficient : coefficient;
    const factor = abs === 1n ? "" : abs.toString();
    const term = `${factor}a_{n-${index + 1}}`;
    if (terms.length === 0) terms.push(coefficient < 0n ? `-${term}` : term);
    else terms.push(coefficient < 0n ? ` - ${term}` : ` + ${term}`);
  }
  return `a_n = ${terms.length ? terms.join("") : "0"}`;
}

export function initialTex(initial: readonly bigint[]): string {
  return initial.map((value, index) => `a_{${index}} = ${value.toString()}`).join(",\\quad ");
}

export interface RationalPresetState {
  coeffTexts: string[];
  initialTexts: string[];
}

export function presetState(preset: RationalPreset): RationalPresetState {
  return {
    coeffTexts: preset.coeffs.map((value) => value.toString()),
    initialTexts: preset.initial.map((value) => value.toString()),
  };
}

export interface CoinAnalysis {
  weights: number[];
  denominator: bigint[];
  series: bigint[];
  ways: bigint[];
  partialSums: bigint[];
  consistent: boolean;
  firstMismatch: number | null;
  denominatorDegree: number;
}

export function coinDenominator(weights: readonly number[]): bigint[] {
  let result: bigint[] = [1n];
  for (const weight of [...new Set(weights)].sort((a, b) => a - b)) {
    if (!Number.isInteger(weight) || weight < 1) throw new Error("Номинал монеты должен быть положительным целым.");
    const next = new Array<bigint>(result.length + weight).fill(0n);
    for (let index = 0; index < result.length; index += 1) {
      const coefficient = result[index] as bigint;
      next[index] = (next[index] as bigint) + coefficient;
      next[index + weight] = (next[index + weight] as bigint) - coefficient;
    }
    result = next;
  }
  return result;
}

export function coinWays(weights: readonly number[], count: number): bigint[] {
  const ways = new Array<bigint>(count).fill(0n);
  ways[0] = 1n;
  for (const weight of [...new Set(weights)].sort((a, b) => a - b)) {
    if (!Number.isInteger(weight) || weight < 1) throw new Error("Номинал монеты должен быть положительным целым.");
    for (let sum = weight; sum < count; sum += 1) {
      ways[sum] = (ways[sum] as bigint) + (ways[sum - weight] as bigint);
    }
  }
  return ways;
}

export function analyzeCoins(weights: readonly number[], count = COIN_TERM_COUNT): CoinAnalysis {
  const sorted = [...new Set(weights)].sort((a, b) => a - b);
  const denominator = coinDenominator(sorted);
  const series = seriesFromRational([1n], denominator, count);
  const ways = coinWays(sorted, count);
  let firstMismatch: number | null = null;
  for (let index = 0; index < count; index += 1) {
    if (series[index] !== ways[index]) {
      firstMismatch = index;
      break;
    }
  }
  const partialSums: bigint[] = [];
  let sum = 0n;
  for (const way of ways) {
    sum += way;
    partialSums.push(sum);
  }
  return {
    weights: sorted,
    denominator,
    series,
    ways,
    partialSums,
    consistent: firstMismatch === null,
    firstMismatch,
    denominatorDegree: Math.max(0, denominator.length - 1),
  };
}

export function coinsFactoredTex(weights: readonly number[]): string {
  if (weights.length === 0) return "1";
  return weights.map((weight) => (weight === 1 ? "(1 - x)" : `(1 - x^{${weight}})`)).join("");
}

export interface CentralBinomialAnalysis {
  terms: bigint[];
  partialSums: bigint[];
  formulaTerms: bigint[];
  consistent: boolean;
  firstMismatch: number | null;
}

export function centralBinomialTerms(count: number): bigint[] {
  if (!Number.isInteger(count) || count < 0) throw new Error("Число членов должно быть неотрицательным целым.");
  const terms = new Array<bigint>(count);
  let current = 1n;
  for (let n = 0; n < count; n += 1) {
    if (n > 0) current = (current * BigInt(4 * n - 2)) / BigInt(n);
    terms[n] = current;
  }
  return terms;
}

function binomialBig(n: number, k: number): bigint {
  let result = 1n;
  for (let index = 1; index <= Math.min(k, n - k); index += 1) {
    result = (result * BigInt(n - Math.min(k, n - k) + index)) / BigInt(index);
  }
  return result;
}

export function analyzeCentralBinomial(count = 12): CentralBinomialAnalysis {
  const terms = centralBinomialTerms(count);
  const formulaTerms = Array.from({ length: count }, (_, n) => binomialBig(2 * n, n));
  let firstMismatch: number | null = null;
  for (let index = 0; index < count; index += 1) {
    if (terms[index] !== formulaTerms[index]) {
      firstMismatch = index;
      break;
    }
  }
  const partialSums: bigint[] = [];
  let sum = 0n;
  for (const term of terms) {
    sum += term;
    partialSums.push(sum);
  }
  return {
    terms,
    partialSums,
    formulaTerms,
    consistent: firstMismatch === null,
    firstMismatch,
  };
}
