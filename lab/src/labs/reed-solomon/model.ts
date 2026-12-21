/* Reed-Solomon RS(7,k) over GF(8) and RS(15,k) over GF(16), with syndromes, erasures, Berlekamp-Welch and brute-force decoders. */

export type FieldId = "gf8" | "gf16";

export type DecoderMethod = "bw" | "brute";

export interface ErrorEntry {
  position: number;
  value: number;
}

export interface RsPreset {
  id: string;
  label: string;
  description: string;
  field: FieldId;
  k: number;
  message: number[];
  errors: ErrorEntry[];
}

export interface DecodeResult {
  ok: boolean;
  method: DecoderMethod;
  field: FieldId;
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

export interface RestoredSymbol {
  position: number;
  value: number;
}

export interface ErasureResult {
  ok: boolean;
  field: FieldId;
  k: number;
  n: number;
  d: number;
  t: number;
  capacity: number;
  e: number;
  erasures: number[];
  remaining: number[];
  message: number[] | null;
  codeword: number[] | null;
  restored: RestoredSymbol[];
  mismatches: number[];
  reason: string;
}

export interface FieldSpec {
  id: FieldId;
  label: string;
  bits: number;
  size: number;
  n: number;
  modulus: number;
  title: string;
  titleTex: string;
  note: string;
  exp: number[];
  log: number[];
  elements: number[];
}

const SUPERSCRIPT_DIGITS = "⁰¹²³⁴⁵⁶⁷⁸⁹";

function superscript(value: number): string {
  return Array.from(String(value), (digit) => SUPERSCRIPT_DIGITS[Number(digit)] ?? digit).join("");
}

function polyMulRaw(a: number, b: number, modulus: number, bits: number): number {
  let result = 0;
  let left = a;
  let right = b;
  const top = 1 << bits;
  while (right > 0) {
    if (right & 1) result ^= left;
    right >>= 1;
    left <<= 1;
    if (left & top) left ^= modulus;
  }
  return result;
}

function buildField(config: Omit<FieldSpec, "size" | "exp" | "log" | "elements">): FieldSpec {
  const size = 1 << config.bits;
  const exp: number[] = [];
  let value = 1;
  for (let exponent = 0; exponent < config.n; exponent++) {
    exp.push(value);
    value = polyMulRaw(value, 2, config.modulus, config.bits);
  }
  const log = new Array<number>(size).fill(-1);
  exp.forEach((element, exponent) => {
    log[element] = exponent;
  });
  return { ...config, size, exp, log, elements: [0, ...exp] };
}

const GF8 = buildField({
  id: "gf8",
  label: "GF(8)",
  bits: 3,
  n: 7,
  modulus: 0b1011,
  title: "GF(8) = GF(2)[α] / (α³ + α + 1)",
  titleTex: "\\mathrm{GF}(8) = \\mathrm{GF}(2)[\\alpha] / (\\alpha^3 + \\alpha + 1)",
  note: "α³ = α + 1, α⁷ = 1. Каждый элемент — три бита; сложение — XOR, умножение — сложение показателей α.",
});

const GF16 = buildField({
  id: "gf16",
  label: "GF(16)",
  bits: 4,
  n: 15,
  modulus: 0b10011,
  title: "GF(16) = GF(2)[α] / (α⁴ + α + 1)",
  titleTex: "\\mathrm{GF}(16) = \\mathrm{GF}(2)[\\alpha] / (\\alpha^4 + \\alpha + 1)",
  note: "α⁴ = α + 1, α¹⁵ = 1. Каждый элемент — четыре бита; сложение — XOR, умножение — произведение по основанию α с редукцией по x⁴ + x + 1.",
});

export const FIELDS: Record<FieldId, FieldSpec> = { gf8: GF8, gf16: GF16 };

export function getField(field: FieldId = "gf8"): FieldSpec {
  const spec = FIELDS[field];
  if (!spec) throw new Error(`Неизвестное поле: ${field}`);
  return spec;
}

function ensureElement(value: number, spec: FieldSpec): void {
  if (!Number.isInteger(value) || value < 0 || value >= spec.size) {
    throw new RangeError(`Элемент ${value} вне ${spec.label}`);
  }
}

/* Legacy GF(8) constants stay available for the default RS(7,k) model and its tests. */
export const N = GF8.n;
export const EXP = GF8.exp;
export const LOG = GF8.log;
export const ELEMENTS = GF8.elements;

export function gfAdd(a: number, b: number, field: FieldId = "gf8"): number {
  const spec = getField(field);
  ensureElement(a, spec);
  ensureElement(b, spec);
  return a ^ b;
}

export function gfMul(a: number, b: number, field: FieldId = "gf8"): number {
  const spec = getField(field);
  ensureElement(a, spec);
  ensureElement(b, spec);
  if (a === 0 || b === 0) return 0;
  return spec.exp[(spec.log[a] + spec.log[b]) % spec.n];
}

export function gfInv(a: number, field: FieldId = "gf8"): number {
  const spec = getField(field);
  ensureElement(a, spec);
  if (a === 0) throw new Error(`division by zero in ${spec.label}`);
  return spec.exp[(spec.n - spec.log[a]) % spec.n];
}

export function gfDiv(a: number, b: number, field: FieldId = "gf8"): number {
  return gfMul(a, gfInv(b, field), field);
}

export function gfPow(a: number, exponent: number, field: FieldId = "gf8"): number {
  const spec = getField(field);
  ensureElement(a, spec);
  if (exponent === 0) return 1;
  if (a === 0) return 0;
  const power = (((spec.log[a] * exponent) % spec.n) + spec.n) % spec.n;
  return spec.exp[power];
}

export function fieldText(value: number, field: FieldId = "gf8"): string {
  const spec = getField(field);
  if (value === 0) return "0";
  if (value === 1) return "1";
  const exponent = spec.log[value];
  if (exponent === 1) return "α";
  return `α${superscript(exponent)}`;
}

export function fieldTex(value: number, field: FieldId = "gf8"): string {
  const spec = getField(field);
  if (value === 0) return "0";
  if (value === 1) return "1";
  const exponent = spec.log[value];
  return exponent === 1 ? "\\alpha" : `\\alpha^{${exponent}}`;
}

export function fieldBits(value: number, field: FieldId = "gf8"): string {
  const spec = getField(field);
  return value.toString(2).padStart(spec.bits, "0");
}

export function points(field: FieldId = "gf8"): number[] {
  return getField(field).exp.slice();
}

export function polynomialEval(coeffs: number[], x: number, field: FieldId = "gf8"): number {
  let value = 0;
  for (let index = coeffs.length - 1; index >= 0; index--) {
    value = gfAdd(gfMul(value, x, field), coeffs[index], field);
  }
  return value;
}

export function encode(message: number[], field: FieldId = "gf8"): number[] {
  return points(field).map((x) => polynomialEval(message, x, field));
}

function ensureK(k: number, spec: FieldSpec): void {
  if (!Number.isInteger(k) || k < 1 || k > spec.n) {
    throw new RangeError(`k = ${k} вне 1..${spec.n} для ${spec.label}`);
  }
}

/*
 * Parity checks of the evaluation code: H_{j,i} = (alpha^i)^j for j = 1..n-k.
 * A codeword c_i = m(alpha^i), deg m < k, satisfies
 *   sum_i c_i alpha^{ij} = sum_r m_r sum_i alpha^{i(r+j)} = 0,
 * because 1 <= r + j <= n - 1 and alpha^n = 1; the inner sum vanishes.
 */
export function parityChecks(k: number, field: FieldId = "gf8"): number[][] {
  const spec = getField(field);
  ensureK(k, spec);
  const xs = points(field);
  const rows: number[][] = [];
  for (let j = 1; j <= spec.n - k; j++) {
    rows.push(xs.map((x) => gfPow(x, j, field)));
  }
  return rows;
}

export function syndrome(received: number[], k: number, field: FieldId = "gf8"): number[] {
  const spec = getField(field);
  ensureK(k, spec);
  if (received.length !== spec.n) {
    throw new RangeError(`Принятое слово должно иметь длину ${spec.n} для ${spec.label}`);
  }
  return parityChecks(k, field).map((row) =>
    row.reduce((sum, coefficient, index) => gfAdd(sum, gfMul(coefficient, received[index], field), field), 0),
  );
}

export function polynomialTex(coeffs: number[], name: string, variable = "x", field: FieldId = "gf8"): string {
  const terms: string[] = [];
  coeffs.forEach((coefficient, degree) => {
    if (coefficient === 0) return;
    const power = degree === 0 ? "" : degree === 1 ? variable : `${variable}^${degree}`;
    if (coefficient === 1) {
      terms.push(power || "1");
    } else {
      terms.push(power ? `${fieldTex(coefficient, field)} ${power}` : fieldTex(coefficient, field));
    }
  });
  return `${name}(${variable}) = ${terms.length ? terms.join(" + ") : "0"}`;
}

export const PRESETS: RsPreset[] = [
  {
    id: "book",
    label: "RS(7,3,5): две ошибки",
    description: "m = (1, α, α²), ошибки в позициях 1 и 5: α³ → 0 и α³ → 1.",
    field: "gf8",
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
    field: "gf8",
    k: 3,
    message: [1, 2, 4],
    errors: [],
  },
  {
    id: "one-error",
    label: "RS(7,3,5): одна ошибка",
    description: "Ошибка в позиции 2: α⁵ → 0.",
    field: "gf8",
    k: 3,
    message: [1, 2, 4],
    errors: [{ position: 2, value: 0 }],
  },
  {
    id: "zero",
    label: "Нулевое сообщение",
    description: "m = (0, 0, 0).",
    field: "gf8",
    k: 3,
    message: [0, 0, 0],
    errors: [],
  },
  {
    id: "rs4",
    label: "RS(7,4,4)",
    description: "k = 4, расстояние 4, одна исправляемая ошибка.",
    field: "gf8",
    k: 4,
    message: [1, 2, 4, 3],
    errors: [{ position: 4, value: 0 }],
  },
  {
    id: "gf16-rs15-11",
    label: "RS(15,11,5): две ошибки",
    description: "n = 15, k = 11, d = 5, t = 2. Поле GF(2)[α] / (α⁴ + α + 1); две ошибки в позициях 2 и 12.",
    field: "gf16",
    k: 11,
    message: [1, 2, 4, 8, 3, 6, 12, 11, 5, 10, 7],
    errors: [
      { position: 2, value: 0 },
      { position: 12, value: 1 },
    ],
  },
  {
    id: "gf16-rs15-9",
    label: "RS(15,9,7): GF(16), три ошибки",
    description: "n = 15, k = 9, d = 7, t = 3. Ошибки в позициях 1, 5 и 10.",
    field: "gf16",
    k: 9,
    message: [1, 2, 4, 8, 3, 6, 12, 11, 5],
    errors: [
      { position: 1, value: 0 },
      { position: 5, value: 1 },
      { position: 10, value: 2 },
    ],
  },
  {
    id: "gf16-rs15-13",
    label: "RS(15,13,3): GF(16), одна ошибка",
    description: "n = 15, k = 13, d = 3, t = 1. Ошибка в позиции 7.",
    field: "gf16",
    k: 13,
    message: [1, 2, 4, 8, 3, 6, 12, 11, 5, 10, 7, 14, 15],
    errors: [{ position: 7, value: 0 }],
  },
];

export function presetById(id: string): RsPreset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

export function presetsForField(field: FieldId): RsPreset[] {
  return PRESETS.filter((preset) => preset.field === field);
}

export function defaultPresetFor(field: FieldId): RsPreset {
  return presetsForField(field)[0] ?? PRESETS[0];
}

export function receivedFor(message: number[], errors: ErrorEntry[], field: FieldId = "gf8"): number[] {
  const out = encode(message, field);
  for (const error of errors) {
    if (error.position >= 0 && error.position < out.length) out[error.position] = error.value;
  }
  return out;
}

/** Valid message lengths for the UI: 1 <= k < n (k = n has no redundancy). */
export function kValuesForField(field: FieldId = "gf8"): number[] {
  return Array.from({ length: getField(field).n - 1 }, (_, index) => index + 1);
}

export function parameters(
  k: number,
  field: FieldId = "gf8",
): { n: number; k: number; d: number; t: number; rate: number } {
  const n = getField(field).n;
  return { n, k, d: n - k + 1, t: Math.floor((n - k) / 2), rate: k / n };
}

export function binomialCoefficient(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || k > n) return 0;
  const smaller = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= smaller; i++) result = (result * (n - smaller + i)) / i;
  return Math.round(result);
}

/* Brute force is kept for the short GF(8) code; GF(16) has too many k-subsets for the UI. */
export function bruteAvailable(field: FieldId = "gf8"): boolean {
  return getField(field).n <= 8;
}

function solveLinear(matrix: number[][], vars: number, field: FieldId): number[] | null {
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
    const inverse = gfInv(mat[rank][col], field);
    for (let c = col; c <= vars; c++) mat[rank][c] = gfMul(mat[rank][c], inverse, field);

    for (let row = 0; row < rows; row++) {
      if (row === rank || mat[row][col] === 0) continue;
      const factor = mat[row][col];
      for (let c = col; c <= vars; c++) {
        mat[row][c] = gfAdd(mat[row][c], gfMul(factor, mat[rank][c], field), field);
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

function dividePolynomials(
  numerator: number[],
  denominator: number[],
  field: FieldId,
): { quotient: number[]; remainder: number[] } {
  const num = trimPolynomial(numerator);
  const den = trimPolynomial(denominator);
  if (den.length === 1 && den[0] === 0) throw new Error("division by zero polynomial");
  const degreeNum = num.length - 1;
  const degreeDen = den.length - 1;
  if (degreeNum < degreeDen) return { quotient: [0], remainder: num };
  const quotient = new Array<number>(degreeNum - degreeDen + 1).fill(0);
  const remainder = num.slice();
  const leadInverse = gfInv(den[degreeDen], field);

  for (let i = degreeNum; i >= degreeDen; i--) {
    if (remainder[i] === 0) continue;
    const factor = gfMul(remainder[i], leadInverse, field);
    quotient[i - degreeDen] = factor;
    for (let j = 0; j <= degreeDen; j++) {
      remainder[i - degreeDen + j] = gfAdd(remainder[i - degreeDen + j], gfMul(factor, den[j], field), field);
    }
  }
  return { quotient: trimPolynomial(quotient), remainder: trimPolynomial(remainder) };
}

function resultBase(method: DecoderMethod, k: number, field: FieldId): DecodeResult {
  const params = parameters(k, field);
  return {
    ok: false,
    method,
    field,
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

export function berlekampWelch(received: number[], k: number, field: FieldId = "gf8"): DecodeResult {
  const spec = getField(field);
  const n = spec.n;
  const out = resultBase("bw", k, field);
  const t = Math.floor((n - k) / 2);
  const qLen = k + t;
  const eLen = t;
  const vars = qLen + eLen;
  const xs = points(field);
  const matrix: number[][] = [];

  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const row = new Array<number>(vars + 1).fill(0);
    for (let j = 0; j < qLen; j++) row[j] = gfPow(x, j, field);
    for (let j = 0; j < eLen; j++) row[qLen + j] = gfMul(received[i], gfPow(x, j, field), field);
    row[vars] = gfMul(received[i], gfPow(x, t, field), field);
    matrix.push(row);
  }

  const solution = solveLinear(matrix, vars, field);
  if (!solution) {
    out.reason = "Система Берлекампа — Уэлча несовместна: ошибок больше, чем исправляет код.";
    return out;
  }

  const Q = solution.slice(0, qLen);
  const E = [...solution.slice(qLen), 1];
  const roots = xs.map((x, index) => (polynomialEval(E, x, field) === 0 ? index : -1)).filter((index) => index >= 0);
  const division = dividePolynomials(Q, E, field);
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
  const codeword = encode(message, field);
  out.ok = true;
  out.message = message;
  out.codeword = codeword;
  out.errorPositions = received
    .map((value, index) => (value !== codeword[index] ? index : -1))
    .filter((index) => index >= 0);
  out.locator = E;
  out.Q = Q;
  out.roots = roots;
  out.matches = n - out.errorPositions.length;
  out.reason = "Решение системы Берлекампа — Уэлча найдено.";
  return out;
}

function interpolate(xs: number[], ys: number[], field: FieldId): number[] {
  const k = xs.length;
  const result = new Array<number>(k).fill(0);
  for (let j = 0; j < k; j++) {
    let basis = [1];
    let denominator = 1;
    for (let m = 0; m < k; m++) {
      if (m === j) continue;
      const next = new Array<number>(basis.length + 1).fill(0);
      for (let degree = 0; degree < basis.length; degree++) {
        next[degree] = gfAdd(next[degree], gfMul(basis[degree], xs[m], field), field);
        next[degree + 1] = gfAdd(next[degree + 1], basis[degree], field);
      }
      basis = next;
      denominator = gfMul(denominator, gfAdd(xs[j], xs[m], field), field);
    }
    const scale = gfMul(ys[j], gfInv(denominator, field), field);
    for (let degree = 0; degree < k; degree++) {
      result[degree] = gfAdd(result[degree], gfMul(scale, basis[degree], field), field);
    }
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

export function bruteDecode(received: number[], k: number, field: FieldId = "gf8"): DecodeResult {
  const spec = getField(field);
  const out = resultBase("brute", k, field);
  const totalCombinations = binomialCoefficient(spec.n, k);
  if (!bruteAvailable(field)) {
    out.combinations = totalCombinations;
    out.reason = `Перебор k точек отключён для ${spec.label} (n = ${spec.n}): сочетаний C(${spec.n}, ${k}) = ${totalCombinations}; в интерактивной модели перебор включён только для короткого RS(7,k) над GF(8). Используйте Берлекампа — Уэлча.`;
    return out;
  }

  const n = spec.n;
  const t = Math.floor((n - k) / 2);
  const threshold = n - t;
  const xs = points(field);
  const candidates = new Map<string, { message: number[]; matches: number }>();
  let total = 0;

  total = combinations(n, k, (indices) => {
    const sampleX = indices.map((index) => xs[index]);
    const sampleY = indices.map((index) => received[index]);
    const message = interpolate(sampleX, sampleY, field);
    let matches = 0;
    for (let i = 0; i < n; i++) {
      if (polynomialEval(message, xs[i], field) === received[i]) matches++;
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
  const codeword = encode(message, field);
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

export function erasureDecode(
  received: number[],
  k: number,
  erasures: number[],
  field: FieldId = "gf8",
): ErasureResult {
  const spec = getField(field);
  ensureK(k, spec);
  if (received.length !== spec.n) {
    throw new RangeError(`Принятое слово должно иметь длину ${spec.n} для ${spec.label}`);
  }
  for (const position of erasures) {
    if (!Number.isInteger(position) || position < 0 || position >= spec.n) {
      throw new RangeError(`Позиция стирания ${position} вне 0..${spec.n - 1}`);
    }
  }

  const uniqueErasures = Array.from(new Set(erasures)).sort((a, b) => a - b);
  const erased = new Set(uniqueErasures);
  const remaining = Array.from({ length: spec.n }, (_, index) => index).filter((index) => !erased.has(index));
  const params = parameters(k, field);
  const capacity = spec.n - k;
  const e = uniqueErasures.length;
  const out: ErasureResult = {
    ok: false,
    field,
    k,
    n: spec.n,
    d: params.d,
    t: params.t,
    capacity,
    e,
    erasures: uniqueErasures,
    remaining,
    message: null,
    codeword: null,
    restored: [],
    mismatches: [],
    reason: "",
  };

  if (e > capacity) {
    out.reason = `Стираний e = ${e} больше избыточности n - k = ${capacity}: осталось ${remaining.length} позиций, а для интерполяции нужно k = ${k}.`;
    return out;
  }

  const xs = points(field);
  const sample = remaining.slice(0, k);
  const message = interpolate(
    sample.map((index) => xs[index]),
    sample.map((index) => received[index]),
    field,
  );
  const codeword = encode(message, field);
  const mismatches = remaining.filter((position) => received[position] !== codeword[position]);
  if (mismatches.length > 0) {
    out.mismatches = mismatches;
    out.reason =
      e === 0
        ? `Стираний нет, а принятое слово не является кодовым: расхождения в позициях ${mismatches.join(", ")}.`
        : `Нестёртые позиции не согласуются с одним многочленом степени < ${k}: расхождения в позициях ${mismatches.join(", ")}. Возможно, среди них есть ошибки.`;
    return out;
  }

  out.ok = true;
  out.message = message;
  out.codeword = codeword;
  out.restored = uniqueErasures.map((position) => ({ position, value: codeword[position] }));
  out.reason =
    e === 0
      ? "Стираний нет: принятое слово уже лежит в коде."
      : `Стираний e = ${e} ≤ n - k = ${capacity}: многочлен восстановлен по ${k} нестёртым позициям и проверен на всех ${remaining.length}.`;
  return out;
}

export function decode(method: DecoderMethod, received: number[], k: number, field: FieldId = "gf8"): DecodeResult {
  return method === "bw" ? berlekampWelch(received, k, field) : bruteDecode(received, k, field);
}

export function sameMessage(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}
