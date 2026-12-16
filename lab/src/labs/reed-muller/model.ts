/* First-order Reed-Muller RM(1,m): affine truth tables, majority decoding and the RM(r,m) family. */

export type Vars = 2 | 3 | 4 | 5 | 6;

export interface Vote {
  vote: number;
  input: number;
  other?: number;
  title: string;
}

export interface CoefficientVotes {
  index: number;
  label: string;
  tex: string;
  votes: Vote[];
  zeros: number;
  ones: number;
  value: number;
  tie: boolean;
}

export interface DecodeResult {
  coeffs: number[];
  votes: CoefficientVotes[];
  codeword: number[];
  tie: boolean;
  errorCount: number | null;
  correct: boolean | null;
  guaranteed: boolean | null;
  t: number;
  distance: number;
}

export interface RmPreset {
  id: string;
  label: string;
  description: string;
  m: Vars;
  coeffs: number[];
  errors: number[];
}

export interface Monomial {
  mask: number;
  degree: number;
  tex: string;
  weight: number;
}

export interface BasisRow {
  mask: number;
  degree: number;
  tex: string;
  bits: number[];
  weight: number;
}

export interface RmParameters {
  n: number;
  k: number;
  d: number;
  t: number;
  rate: number;
}

export interface GeneratorLayer {
  degree: number;
  offset: number;
  count: number;
  rows: BasisRow[];
}

export interface GeneratorMatrix {
  m: number;
  r: number;
  n: number;
  k: number;
  layers: GeneratorLayer[];
  rows: BasisRow[];
}

export interface WeightBucket {
  weight: number;
  count: number;
}

export interface WeightDistribution {
  exact: boolean;
  method: "formula" | "enumerated" | "macwilliams" | "unavailable";
  buckets: WeightBucket[];
  total: number;
  minWeight: number;
  minCount: number;
}

export interface DualityInfo {
  dualOrder: number | null;
  dualK: number;
  selfOrthogonal: boolean;
  selfDual: boolean;
  allEven: boolean;
}

export interface ExtendedHammingLinkRow {
  coeffs: number[];
  tex: string;
  rmWord: number[];
  hammingWord: number[];
  weight: number;
}

function popcount(value: number): number {
  let count = 0;
  let rest = value;
  while (rest > 0) {
    count += rest & 1;
    rest >>>= 1;
  }
  return count;
}

export function inputBits(m: number, index: number): number[] {
  return Array.from({ length: m }, (_, variable) => (index >> (m - 1 - variable)) & 1);
}

export function inputLabel(m: number, index: number): string {
  return inputBits(m, index).join("");
}

export function affineValue(coeffs: number[], bits: number[]): number {
  let value = coeffs[0] & 1;
  for (let i = 0; i < bits.length; i++) value ^= coeffs[i + 1] & 1 & bits[i];
  return value;
}

export function codeword(m: number, coeffs: number[]): number[] {
  const size = 1 << m;
  return Array.from({ length: size }, (_, index) => affineValue(coeffs, inputBits(m, index)));
}

export function distance(m: number): number {
  return 1 << (m - 1);
}

export function correctable(m: number): number {
  return Math.max(0, (1 << (m - 2)) - 1);
}

function pairVotes(m: number, received: number[], position: number): Vote[] {
  const size = 1 << m;
  const bitPosition = m - position;
  const votes: Vote[] = [];
  for (let index = 0; index < size; index++) {
    if ((index >> bitPosition) & 1) continue;
    const other = index | (1 << bitPosition);
    const a = inputLabel(m, index);
    const b = inputLabel(m, other);
    const vote = received[index] ^ received[other];
    votes.push({
      vote,
      input: index,
      other,
      title: `x=${a} и ${b}: ${received[index]} ⊕ ${received[other]} = ${vote}`,
    });
  }
  return votes;
}

export function decode(m: number, received: number[], sent?: number[]): DecodeResult {
  const t = correctable(m);
  const coeffs = new Array<number>(m + 1).fill(0);
  const votes: CoefficientVotes[] = [];

  for (let position = 1; position <= m; position++) {
    const list = pairVotes(m, received, position);
    const ones = list.reduce((sum, item) => sum + item.vote, 0);
    const zeros = list.length - ones;
    const tie = zeros === ones;
    const value = ones > zeros ? 1 : 0;
    coeffs[position] = value;
    votes.push({
      index: position,
      label: `a_${position}`,
      tex: `a_${position}`,
      votes: list,
      zeros,
      ones,
      value,
      tie,
    });
  }

  const a0Votes: Vote[] = [];
  const size = 1 << m;
  for (let index = 0; index < size; index++) {
    const bits = inputBits(m, index);
    let linear = 0;
    for (let i = 1; i <= m; i++) linear ^= coeffs[i] & bits[i - 1];
    const vote = received[index] ^ linear;
    a0Votes.push({
      vote,
      input: index,
      title: `x=${inputLabel(m, index)}: r=${received[index]} ⊕ линейная часть ${linear} = ${vote}`,
    });
  }
  const a0Ones = a0Votes.reduce((sum, item) => sum + item.vote, 0);
  const a0Zeros = a0Votes.length - a0Ones;
  const a0Tie = a0Zeros === a0Ones;
  const a0Value = a0Ones > a0Zeros ? 1 : 0;
  coeffs[0] = a0Value;
  votes.unshift({
    index: 0,
    label: "a_0",
    tex: "a_0",
    votes: a0Votes,
    zeros: a0Zeros,
    ones: a0Ones,
    value: a0Value,
    tie: a0Tie,
  });

  const word = codeword(m, coeffs);
  const errorCount = sent ? received.reduce((sum, bit, index) => sum + (bit !== sent[index] ? 1 : 0), 0) : null;
  const correct = sent ? word.every((bit, index) => bit === sent[index]) : null;
  const tie = votes.some((item) => item.tie);
  return {
    coeffs,
    votes,
    codeword: word,
    tie,
    errorCount,
    correct,
    guaranteed: errorCount === null ? null : errorCount <= t && !tie,
    t,
    distance: distance(m),
  };
}

export function expressionTex(coeffs: number[], m: number): string {
  const terms: string[] = [];
  if (coeffs[0]) terms.push("1");
  for (let i = 1; i <= m; i++) if (coeffs[i]) terms.push(`x_${i}`);
  return terms.length ? terms.join(" \\oplus ") : "0";
}

export function formulaTex(coeffs: number[], m: number): string {
  return `f(x) = ${expressionTex(coeffs, m)}`;
}

export function sameCoefficients(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function monomials(m: number, r: number): Monomial[] {
  if (r < 0) return [];
  const out: Monomial[] = [];
  const limit = Math.min(r, m);
  for (let mask = 0; mask < 1 << m; mask++) {
    const degree = popcount(mask);
    if (degree > limit) continue;
    const factors: string[] = [];
    for (let i = 0; i < m; i++) if ((mask >> i) & 1) factors.push(`x_${i + 1}`);
    out.push({ mask, degree, tex: factors.length ? factors.join(" ") : "1", weight: 1 << (m - degree) });
  }
  return out.sort((a, b) => a.degree - b.degree || a.mask - b.mask);
}

export function rmParameters(m: number, r: number): RmParameters {
  const order = Math.max(0, Math.min(m, r));
  const n = 1 << m;
  const k = monomials(m, order).length;
  const d = 1 << (m - order);
  return { n, k, d, t: Math.max(0, Math.floor((d - 1) / 2)), rate: k / n };
}

export function basisRows(m: number, r: number): BasisRow[] {
  return monomials(m, r).map((monomial) => {
    const bits = Array.from({ length: 1 << m }, (_, index) => {
      if (monomial.mask === 0) return 1;
      const input = inputBits(m, index);
      for (let i = 0; i < m; i++) if ((monomial.mask >> i) & 1 && input[i] === 0) return 0;
      return 1;
    });
    const weight = bits.reduce<number>((sum, bit) => sum + bit, 0);
    return { mask: monomial.mask, degree: monomial.degree, tex: monomial.tex, bits, weight };
  });
}

export function generatorLayers(m: number, r: number): GeneratorLayer[] {
  const order = Math.max(0, Math.min(m, r));
  const rows = basisRows(m, order);
  const layers: GeneratorLayer[] = [];
  let offset = 0;
  for (let degree = 0; degree <= order; degree++) {
    const layerRows = rows.filter((row) => row.degree === degree);
    layers.push({ degree, offset, count: layerRows.length, rows: layerRows });
    offset += layerRows.length;
  }
  return layers;
}

export function rmGenerator(m: number, r: number): GeneratorMatrix {
  const order = Math.max(0, Math.min(m, r));
  const layers = generatorLayers(m, order);
  const rows = layers.flatMap((layer) => layer.rows);
  return { m, r: order, n: 1 << m, k: rows.length, layers, rows };
}

export function generatorMatrix(m: number, r: number): number[][] {
  return rmGenerator(m, r).rows.map((row) => row.bits.slice());
}

export function encodeRmMessage(m: number, r: number, message: number[]): number[] {
  const rows = basisRows(m, r);
  const size = 1 << m;
  const word = new Array<number>(size).fill(0);
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    if (!((message[rowIndex] ?? 0) & 1)) continue;
    const bits = rows[rowIndex].bits;
    for (let index = 0; index < size; index++) word[index] ^= bits[index];
  }
  return word;
}

export function rmCodeword(m: number, r: number, coeffs: number[]): number[] {
  return encodeRmMessage(m, r, coeffs);
}

export function wordWeight(bits: number[]): number {
  return bits.reduce((sum, bit) => sum + (bit ? 1 : 0), 0);
}

export function binaryInnerProduct(a: number[], b: number[]): number {
  let bit = 0;
  const length = Math.min(a.length, b.length);
  for (let index = 0; index < length; index++) bit ^= a[index] & 1 & (b[index] & 1);
  return bit;
}

export function binomialCoefficient(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  const kk = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= kk; i++) result = (result * (n - kk + i)) / i;
  return Math.round(result);
}

function distributionFromBuckets(
  buckets: WeightBucket[],
  total: number,
  method: WeightDistribution["method"],
  exact = true,
): WeightDistribution {
  const nonzero = buckets.filter((bucket) => bucket.weight > 0 && bucket.count > 0);
  const first = nonzero[0];
  return {
    exact,
    method,
    buckets,
    total,
    minWeight: first?.weight ?? 0,
    minCount: first?.count ?? 0,
  };
}

function enumerateWeightDistribution(m: number, order: number): WeightDistribution {
  const rows = basisRows(m, order).map((row) => row.bits);
  const n = 1 << m;
  const k = rows.length;
  const counts = new Array<number>(n + 1).fill(0);
  const word = new Array<number>(n).fill(0);
  let weight = 0;
  counts[0] = 1;
  const total = 2 ** k;
  let previousGray = 0;
  for (let index = 1; index < total; index++) {
    const gray = index ^ (index >> 1);
    const diff = gray ^ previousGray;
    previousGray = gray;
    let rowIndex = 0;
    while (((diff >> rowIndex) & 1) === 0) rowIndex++;
    const row = rows[rowIndex];
    for (let position = 0; position < n; position++) {
      if (!row[position]) continue;
      if (word[position]) {
        word[position] = 0;
        weight--;
      } else {
        word[position] = 1;
        weight++;
      }
    }
    counts[weight]++;
  }
  const buckets = counts
    .map((count, weightValue) => ({ weight: weightValue, count }))
    .filter((bucket) => bucket.count > 0);
  return distributionFromBuckets(buckets, total, "enumerated");
}

function krawtchouk(n: number, w: number, j: number): number {
  let sum = 0;
  for (let s = Math.max(0, w - (n - j)); s <= Math.min(w, j); s++) {
    const sign = s & 1 ? -1 : 1;
    sum += sign * binomialCoefficient(j, s) * binomialCoefficient(n - j, w - s);
  }
  return sum;
}

function macWilliamsWeightDistribution(n: number, dualBuckets: WeightBucket[], dualTotal: number): WeightBucket[] {
  const buckets: WeightBucket[] = [];
  for (let w = 0; w <= n; w++) {
    let sum = 0;
    for (const bucket of dualBuckets) {
      sum += bucket.count * krawtchouk(n, w, bucket.weight);
    }
    const count = Math.round(sum / dualTotal);
    if (count > 0) buckets.push({ weight: w, count });
  }
  return buckets;
}

export function weightDistributionRm(m: number, r: number, maxExactDimension = 16): WeightDistribution {
  const order = Math.max(0, Math.min(m, r));
  const n = 1 << m;
  const k = monomials(m, order).length;
  if (order === 0) {
    const buckets: WeightBucket[] = [
      { weight: 0, count: 1 },
      { weight: n, count: 1 },
    ];
    return distributionFromBuckets(buckets, 2, "formula");
  }
  if (order === 1) {
    const middle = n >> 1;
    const middleCount = 2 ** (m + 1) - 2;
    const buckets: WeightBucket[] = [
      { weight: 0, count: 1 },
      { weight: middle, count: middleCount },
      { weight: n, count: 1 },
    ];
    return distributionFromBuckets(buckets, 2 ** (m + 1), "formula");
  }
  if (n <= 32 && order === m) {
    const buckets: WeightBucket[] = [];
    for (let weight = 0; weight <= n; weight++) {
      const count = binomialCoefficient(n, weight);
      if (count > 0) buckets.push({ weight, count });
    }
    return distributionFromBuckets(buckets, 2 ** n, "formula");
  }
  if (n <= 32 && order === m - 1) {
    const buckets: WeightBucket[] = [];
    for (let weight = 0; weight <= n; weight += 2) {
      const count = binomialCoefficient(n, weight);
      if (count > 0) buckets.push({ weight, count });
    }
    return distributionFromBuckets(buckets, 2 ** (n - 1), "formula");
  }
  if (k <= maxExactDimension) return enumerateWeightDistribution(m, order);
  const dualOrder = m - order - 1;
  const dualK = dualOrder < 0 ? 0 : monomials(m, dualOrder).length;
  if (n <= 32 && dualK <= maxExactDimension) {
    let dualBuckets: WeightBucket[];
    let dualTotal: number;
    if (dualOrder < 0) {
      dualBuckets = [{ weight: 0, count: 1 }];
      dualTotal = 1;
    } else {
      const dual = weightDistributionRm(m, dualOrder, maxExactDimension);
      if (!dual.exact) {
        return {
          exact: false,
          method: "unavailable",
          buckets: [],
          total: 2 ** k,
          minWeight: 1 << (m - order),
          minCount: 0,
        };
      }
      dualBuckets = dual.buckets;
      dualTotal = dual.total;
    }
    const buckets = macWilliamsWeightDistribution(n, dualBuckets, dualTotal);
    return distributionFromBuckets(buckets, 2 ** k, "macwilliams");
  }
  return {
    exact: false,
    method: "unavailable",
    buckets: [],
    total: 2 ** k,
    minWeight: 1 << (m - order),
    minCount: 0,
  };
}

export function rmDuality(m: number, r: number): DualityInfo {
  const order = Math.max(0, Math.min(m, r));
  const rawDual = m - order - 1;
  const dualOrder = rawDual < 0 ? null : rawDual;
  const dualK = dualOrder === null ? 0 : monomials(m, dualOrder).length;
  return {
    dualOrder,
    dualK,
    selfOrthogonal: dualOrder !== null && order <= dualOrder,
    selfDual: dualOrder === order,
    allEven: order < m,
  };
}

export function isSelfOrthogonalRm(m: number, r: number): boolean {
  return rmDuality(m, r).selfOrthogonal;
}

export function isSelfDualRm(m: number, r: number): boolean {
  return rmDuality(m, r).selfDual;
}

/* RM(1,3) in truth-table order maps to the extended Hamming code in the
   natural coordinate order of the Hamming lab: p1,p2,d1,p4,d2,d3,d4,p0. */
export const EXTENDED_HAMMING_POSITION_ORDER = [7, 3, 1, 5, 0, 4, 2, 6] as const;
export const EXTENDED_HAMMING_LABELS = ["p1", "p2", "d1", "p4", "d2", "d3", "d4", "p0"] as const;

const EXTENDED_HAMMING_CHECKS = [
  [1, 0, 1, 0, 1, 0, 1, 0],
  [0, 1, 1, 0, 0, 1, 1, 0],
  [0, 0, 0, 1, 1, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1, 1],
];

export function rm13ToExtendedHamming(word: number[]): number[] {
  const out = new Array<number>(8).fill(0);
  for (let cube = 0; cube < 8; cube++) {
    out[EXTENDED_HAMMING_POSITION_ORDER[cube]] = word[cube] ?? 0;
  }
  return out;
}

export function extendedHammingChecks(word: number[]): number[] {
  const checks = new Array<number>(4).fill(0);
  for (let row = 0; row < EXTENDED_HAMMING_CHECKS.length; row++) {
    let bit = 0;
    for (let column = 0; column < 8; column++) {
      bit ^= EXTENDED_HAMMING_CHECKS[row][column] & (word[column] ?? 0);
    }
    checks[row] = bit;
  }
  return checks;
}

export function extendedHammingLinkTable(): ExtendedHammingLinkRow[] {
  const rows: ExtendedHammingLinkRow[] = [];
  for (let value = 0; value < 16; value++) {
    const coeffs = [(value >> 3) & 1, (value >> 2) & 1, (value >> 1) & 1, value & 1];
    const rmWord = codeword(3, coeffs);
    rows.push({
      coeffs,
      tex: expressionTex(coeffs, 3),
      rmWord,
      hammingWord: rm13ToExtendedHamming(rmWord),
      weight: wordWeight(rmWord),
    });
  }
  return rows;
}

export function rmExpressionTex(m: number, r: number, coeffs: number[]): string {
  const terms = monomials(m, r)
    .filter((_, index) => (coeffs[index] ?? 0) & 1)
    .map((monomial) => monomial.tex);
  return terms.length ? terms.join(" \\oplus ") : "0";
}

export function affineCoeffsFromRm(m: number, r: number, coeffs: number[]): number[] | null {
  if (r > 1) return null;
  const affine = new Array<number>(m + 1).fill(0);
  if (r === 1) {
    for (let index = 0; index <= m; index++) affine[index] = (coeffs[index] ?? 0) & 1;
  } else {
    affine[0] = (coeffs[0] ?? 0) & 1;
  }
  return affine;
}

export const PRESETS: RmPreset[] = [
  {
    id: "book",
    label: "1 ⊕ x1 — пример из книги",
    description: "RM(1,3), перевёрнут пятый бит (вход 100).",
    m: 3,
    coeffs: [1, 1, 0, 0],
    errors: [4],
  },
  {
    id: "x1x2",
    label: "x1 ⊕ x2",
    description: "RM(1,3), чистое слово без ошибок.",
    m: 3,
    coeffs: [0, 1, 1, 0],
    errors: [],
  },
  {
    id: "parity3",
    label: "x1 ⊕ x2 ⊕ x3",
    description: "RM(1,3), три переменные в линейной части.",
    m: 3,
    coeffs: [0, 1, 1, 1],
    errors: [0],
  },
  {
    id: "m2",
    label: "RM(1,2): x1",
    description: "Четыре бита, расстояние 2: исправлять ошибки нельзя, только обнаруживать.",
    m: 2,
    coeffs: [0, 1, 0],
    errors: [],
  },
  {
    id: "mariner",
    label: "Mariner 9: RM(1,5)",
    description: "32 бита, 6 бит данных, три ошибки из семи исправимых.",
    m: 5,
    coeffs: [0, 1, 0, 1, 0, 1],
    errors: [3, 17, 28],
  },
  {
    id: "m6",
    label: "RM(1,6): 64 бита",
    description: "64 бита, 7 бит данных, расстояние 32; три ошибки из пятнадцати исправимых.",
    m: 6,
    coeffs: [1, 0, 1, 1, 0, 1, 0],
    errors: [0, 27, 50],
  },
];

export function presetById(id: string): RmPreset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}
