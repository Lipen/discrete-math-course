/* Reed-Solomon RS(7,k) over GF(8), with Berlekamp-Welch and k-point interpolation decoders. */

export type DecoderMethod = "bw" | "brute";

export interface ErrorEntry {
  position: number;
  value: number;
}

export interface RsPreset {
  id: string;
  label: string;
  description: string;
  k: number;
  message: number[];
  errors: ErrorEntry[];
}

export interface DecodeResult {
  ok: boolean;
  method: DecoderMethod;
  message: number[] | null;
  codeword: number[] | null;
  errorPositions: number[];
  t: number;
  distance: number;
  rate: number;
  locator: number[] | null;
  Q: number[] | null;
  roots: number[];
  combinations: number | null;
  matches: number | null;
  reason: string;
  ambiguous: boolean;
}

export const N = 7;
export const EXP = [1, 2, 4, 3, 6, 7, 5];
export const LOG = (() => {
  const out = new Array<number>(8).fill(-1);
  EXP.forEach((value, exponent) => {
    out[value] = exponent;
  });
  return out;
})();
export const ELEMENTS = [0, 1, 2, 4, 3, 6, 7, 5];
const SUPERSCRIPT = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷"];

export function gfAdd(a: number, b: number): number {
  return a ^ b;
}

export function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP[(LOG[a] + LOG[b]) % 7];
}

export function gfInv(a: number): number {
  if (a === 0) throw new Error("division by zero in GF(8)");
  return EXP[(7 - LOG[a]) % 7];
}

export function gfDiv(a: number, b: number): number {
  return gfMul(a, gfInv(b));
}

export function gfPow(a: number, exponent: number): number {
  if (exponent === 0) return 1;
  if (a === 0) return 0;
  const power = (((LOG[a] * exponent) % 7) + 7) % 7;
  return EXP[power];
}

export function fieldText(value: number): string {
  if (value === 0) return "0";
  if (value === 1) return "1";
  const exponent = LOG[value];
  if (exponent === 1) return "α";
  return `α${SUPERSCRIPT[exponent] ?? "^" + exponent}`;
}

export function fieldTex(value: number): string {
  if (value === 0) return "0";
  if (value === 1) return "1";
  const exponent = LOG[value];
  return exponent === 1 ? "\\alpha" : `\\alpha^{${exponent}}`;
}

export function fieldBits(value: number): string {
  return value.toString(2).padStart(3, "0");
}

export function points(): number[] {
  return EXP.slice();
}

export function polynomialEval(coeffs: number[], x: number): number {
  let value = 0;
  for (let index = coeffs.length - 1; index >= 0; index--) {
    value = gfAdd(gfMul(value, x), coeffs[index]);
  }
  return value;
}

export function encode(message: number[]): number[] {
  return points().map((x) => polynomialEval(message, x));
}

export function polynomialTex(coeffs: number[], name: string, variable = "x"): string {
  const terms: string[] = [];
  coeffs.forEach((coefficient, degree) => {
    if (coefficient === 0) return;
    const power = degree === 0 ? "" : degree === 1 ? variable : `${variable}^${degree}`;
    if (coefficient === 1) {
      terms.push(power || "1");
    } else {
      terms.push(power ? `${fieldTex(coefficient)} ${power}` : fieldTex(coefficient));
    }
  });
  return `${name}(${variable}) = ${terms.length ? terms.join(" + ") : "0"}`;
}

export const PRESETS: RsPreset[] = [
  {
    id: "book",
    label: "RS(7,3,5): пример из книги",
    description: "m = (1, α, α²), ошибки в позициях 1 и 5: α³ → 0 и α³ → 1.",
    k: 3,
    message: [1, 2, 4],
    errors: [
      { position: 1, value: 0 },
      { position: 5, value: 1 },
    ],
  },
  {
    id: "clean",
    label: "RS(7,3,5): чистое слово",
    description: "То же сообщение без ошибок канала.",
    k: 3,
    message: [1, 2, 4],
    errors: [],
  },
  {
    id: "one-error",
    label: "RS(7,3,5): одна ошибка",
    description: "Ошибка в позиции 2: α⁵ → 0.",
    k: 3,
    message: [1, 2, 4],
    errors: [{ position: 2, value: 0 }],
  },
  {
    id: "zero",
    label: "Нулевое сообщение",
    description: "m = (0, 0, 0).",
    k: 3,
    message: [0, 0, 0],
    errors: [],
  },
  {
    id: "rs4",
    label: "RS(7,4,4)",
    description: "k = 4, расстояние 4, одна исправляемая ошибка.",
    k: 4,
    message: [1, 2, 4, 3],
    errors: [{ position: 4, value: 0 }],
  },
];

export function presetById(id: string): RsPreset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

export function receivedFor(message: number[], errors: ErrorEntry[]): number[] {
  const out = encode(message);
  for (const error of errors) {
    if (error.position >= 0 && error.position < out.length) out[error.position] = error.value;
  }
  return out;
}

export function parameters(k: number): { n: number; k: number; d: number; t: number; rate: number } {
  return { n: N, k, d: N - k + 1, t: Math.floor((N - k) / 2), rate: k / N };
}

function solveLinear(matrix: number[][], vars: number): number[] | null {
  const rows = matrix.length;
  const mat = matrix.map((row) => row.slice());
  let rank = 0;
  const pivots: number[] = [];

  for (let col = 0; col < vars && rank < rows; col++) {
    let pivot = -1;
    for (let row = rank; row < rows; row++) {
      if (mat[row][col] !== 0) {
        pivot = row;
        break;
      }
    }
    if (pivot < 0) continue;
    [mat[rank], mat[pivot]] = [mat[pivot], mat[rank]];
    const inverse = gfInv(mat[rank][col]);
    for (let c = col; c <= vars; c++) mat[rank][c] = gfMul(mat[rank][c], inverse);

    for (let row = 0; row < rows; row++) {
      if (row === rank || mat[row][col] === 0) continue;
      const factor = mat[row][col];
      for (let c = col; c <= vars; c++) {
        mat[row][c] = gfAdd(mat[row][c], gfMul(factor, mat[rank][c]));
      }
    }
    pivots.push(col);
    rank++;
  }

  for (let row = rank; row < rows; row++) {
    let allZero = true;
    for (let col = 0; col < vars; col++) if (mat[row][col] !== 0) allZero = false;
    if (allZero && mat[row][vars] !== 0) return null;
  }

  const solution = new Array<number>(vars).fill(0);
  for (let row = 0; row < pivots.length; row++) {
    solution[pivots[row]] = mat[row][vars];
  }
  return solution;
}

function trimPolynomial(poly: number[]): number[] {
  const out = poly.slice();
  while (out.length > 1 && out[out.length - 1] === 0) out.pop();
  return out;
}

function dividePolynomials(numerator: number[], denominator: number[]): { quotient: number[]; remainder: number[] } {
  const num = trimPolynomial(numerator);
  const den = trimPolynomial(denominator);
  if (den.length === 1 && den[0] === 0) throw new Error("division by zero polynomial");
  const degreeNum = num.length - 1;
  const degreeDen = den.length - 1;
  if (degreeNum < degreeDen) return { quotient: [0], remainder: num };
  const quotient = new Array<number>(degreeNum - degreeDen + 1).fill(0);
  const remainder = num.slice();
  const leadInverse = gfInv(den[degreeDen]);

  for (let i = degreeNum; i >= degreeDen; i--) {
    if (remainder[i] === 0) continue;
    const factor = gfMul(remainder[i], leadInverse);
    quotient[i - degreeDen] = factor;
    for (let j = 0; j <= degreeDen; j++) {
      remainder[i - degreeDen + j] = gfAdd(remainder[i - degreeDen + j], gfMul(factor, den[j]));
    }
  }
  return { quotient: trimPolynomial(quotient), remainder: trimPolynomial(remainder) };
}

function resultBase(method: DecoderMethod, k: number): DecodeResult {
  const params = parameters(k);
  return {
    ok: false,
    method,
    message: null,
    codeword: null,
    errorPositions: [],
    t: params.t,
    distance: params.d,
    rate: params.rate,
    locator: null,
    Q: null,
    roots: [],
    combinations: null,
    matches: null,
    reason: "",
    ambiguous: false,
  };
}

export function berlekampWelch(received: number[], k: number): DecodeResult {
  const out = resultBase("bw", k);
  const t = Math.floor((N - k) / 2);
  const qLen = k + t;
  const eLen = t;
  const vars = qLen + eLen;
  const xs = points();
  const matrix: number[][] = [];

  for (let i = 0; i < N; i++) {
    const x = xs[i];
    const row = new Array<number>(vars + 1).fill(0);
    for (let j = 0; j < qLen; j++) row[j] = gfPow(x, j);
    for (let j = 0; j < eLen; j++) row[qLen + j] = gfMul(received[i], gfPow(x, j));
    row[vars] = gfMul(received[i], gfPow(x, t));
    matrix.push(row);
  }

  const solution = solveLinear(matrix, vars);
  if (!solution) {
    out.reason = "Система Берлекампа — Уэлча несовместна: ошибок больше, чем исправляет код.";
    return out;
  }

  const Q = solution.slice(0, qLen);
  const E = [...solution.slice(qLen), 1];
  const roots = xs.map((x, index) => (polynomialEval(E, x) === 0 ? index : -1)).filter((index) => index >= 0);
  const division = dividePolynomials(Q, E);
  if (!division.remainder.every((value) => value === 0)) {
    out.reason = "Q не делится на E: ошибок больше t.";
    out.locator = E;
    out.Q = Q;
    out.roots = roots;
    return out;
  }

  const message = division.quotient.slice();
  if (message.length > k) {
    out.reason = "Частное Q / E имеет степень не меньше k.";
    return out;
  }
  while (message.length < k) message.push(0);
  const codeword = encode(message);
  out.ok = true;
  out.message = message;
  out.codeword = codeword;
  out.errorPositions = received
    .map((value, index) => (value !== codeword[index] ? index : -1))
    .filter((index) => index >= 0);
  out.locator = E;
  out.Q = Q;
  out.roots = roots;
  out.matches = N - out.errorPositions.length;
  out.reason = "Решение системы Берлекампа — Уэлча найдено.";
  return out;
}

function interpolate(xs: number[], ys: number[]): number[] {
  const k = xs.length;
  const result = new Array<number>(k).fill(0);
  for (let j = 0; j < k; j++) {
    let basis = [1];
    let denominator = 1;
    for (let m = 0; m < k; m++) {
      if (m === j) continue;
      const next = new Array<number>(basis.length + 1).fill(0);
      for (let degree = 0; degree < basis.length; degree++) {
        next[degree] = gfAdd(next[degree], gfMul(basis[degree], xs[m]));
        next[degree + 1] = gfAdd(next[degree + 1], basis[degree]);
      }
      basis = next;
      denominator = gfMul(denominator, gfAdd(xs[j], xs[m]));
    }
    const scale = gfMul(ys[j], gfInv(denominator));
    for (let degree = 0; degree < k; degree++) result[degree] = gfAdd(result[degree], gfMul(scale, basis[degree]));
  }
  return result;
}

function combinations(n: number, k: number, visit: (indices: number[]) => void): number {
  let count = 0;
  const current: number[] = [];
  const walk = (start: number, depth: number) => {
    if (depth === k) {
      count++;
      visit(current.slice());
      return;
    }
    for (let i = start; i <= n - (k - depth); i++) {
      current.push(i);
      walk(i + 1, depth + 1);
      current.pop();
    }
  };
  walk(0, 0);
  return count;
}

export function bruteDecode(received: number[], k: number): DecodeResult {
  const out = resultBase("brute", k);
  const t = Math.floor((N - k) / 2);
  const threshold = N - t;
  const xs = points();
  const candidates = new Map<string, { message: number[]; matches: number }>();
  let total = 0;

  total = combinations(N, k, (indices) => {
    const sampleX = indices.map((index) => xs[index]);
    const sampleY = indices.map((index) => received[index]);
    const message = interpolate(sampleX, sampleY);
    let matches = 0;
    for (let i = 0; i < N; i++) {
      if (polynomialEval(message, xs[i]) === received[i]) matches++;
    }
    if (matches >= threshold) {
      const key = message.join(",");
      const existing = candidates.get(key);
      if (!existing || matches > existing.matches) candidates.set(key, { message, matches });
    }
  });

  out.combinations = total;
  if (candidates.size === 0) {
    out.reason = "Ни один набор из k позиций не дал многочлен, согласующийся с достаточным числом символов.";
    return out;
  }
  if (candidates.size > 1) {
    out.ambiguous = true;
    out.reason = "Найдено несколько многочленов, согласующихся с принятым словом.";
    return out;
  }
  const candidate = [...candidates.values()][0];
  const message = candidate.message.slice(0, k);
  while (message.length < k) message.push(0);
  const codeword = encode(message);
  out.ok = true;
  out.message = message;
  out.codeword = codeword;
  out.errorPositions = received
    .map((value, index) => (value !== codeword[index] ? index : -1))
    .filter((index) => index >= 0);
  out.matches = candidate.matches;
  out.reason = "Найден единственный многочлен степени меньше k.";
  return out;
}

export function decode(method: DecoderMethod, received: number[], k: number): DecodeResult {
  return method === "bw" ? berlekampWelch(received, k) : bruteDecode(received, k);
}

export function sameMessage(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}
