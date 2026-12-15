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

export function rmCodeword(m: number, r: number, coeffs: number[]): number[] {
  const rows = basisRows(m, r);
  const size = 1 << m;
  const word = new Array<number>(size).fill(0);
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    if (!((coeffs[rowIndex] ?? 0) & 1)) continue;
    const bits = rows[rowIndex].bits;
    for (let index = 0; index < size; index++) word[index] ^= bits[index];
  }
  return word;
}

export function wordWeight(bits: number[]): number {
  return bits.reduce((sum, bit) => sum + (bit ? 1 : 0), 0);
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
