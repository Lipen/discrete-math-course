/* Boolean function representations: presets, Zhegalkin ANF, Post classes, cube geometry. */

import { bitsOf, popcount } from "../../core/bits";

export interface Preset {
  n: number;
  vals: number[];
}

export interface PostClasses {
  t0: boolean;
  t1: boolean;
  selfDual: boolean;
  monotone: boolean;
  linear: boolean;
}

export interface PostRow {
  tex: string;
  name: string;
  ok: boolean;
  title: string;
}

export const VARS = ["A", "B", "C", "D"];

export const PRESETS: Record<string, Preset> = {
  and2: { n: 2, vals: [0, 0, 0, 1] },
  or2: { n: 2, vals: [0, 1, 1, 1] },
  xor2: { n: 2, vals: [0, 1, 1, 0] },
  nand2: { n: 2, vals: [1, 1, 1, 0] },
  nor2: { n: 2, vals: [1, 0, 0, 0] },
  impl2: { n: 2, vals: [1, 1, 0, 1] },
  maj3: { n: 3, vals: [0, 0, 0, 1, 0, 1, 1, 1] },
  parity3: { n: 3, vals: [0, 1, 1, 0, 1, 0, 0, 1] },
};

export function anfCoefficients(values: number[], n: number): number[] {
  const a = values.slice();
  for (let bit = 0; bit < n; bit++) {
    for (let mask = 0; mask < values.length; mask++) {
      if (mask & (1 << bit)) a[mask] ^= a[mask ^ (1 << bit)];
    }
  }
  return a;
}

export function monomialText(mask: number, n: number): string {
  if (mask === 0) return "1";
  const parts: string[] = [];
  for (let bit = 0; bit < n; bit++) {
    if (mask & (1 << bit)) parts.push(VARS[n - 1 - bit]);
  }
  return parts.join(" \\cdot ");
}

export function anfSummary(values: number[], n: number): { terms: number[]; tex: string } {
  const coeff = anfCoefficients(values, n);
  const terms: number[] = [];
  for (let mask = 0; mask < coeff.length; mask++) if (coeff[mask]) terms.push(mask);
  terms.sort((a, b) => popcount(a) - popcount(b) || a - b);
  const tex = terms.length ? terms.map((mask) => monomialText(mask, n)).join(" \\oplus ") : "0";
  return { terms, tex };
}

export function checkPost(values: number[], n: number): PostClasses {
  const full = values.length - 1;
  const t0 = values[0] === 0;
  const t1 = values[full] === 1;
  let selfDual = true;
  for (let m = 0; m <= full; m++) {
    if (values[m] === values[full ^ m]) {
      selfDual = false;
      break;
    }
  }
  let monotone = true;
  for (let x = 0; x <= full && monotone; x++) {
    for (let y = 0; y <= full; y++) {
      if ((x & y) === x && values[x] > values[y]) {
        monotone = false;
        break;
      }
    }
  }
  const coeff = anfCoefficients(values, n);
  let linear = true;
  for (let mask = 0; mask <= full; mask++) {
    if (popcount(mask) > 1 && coeff[mask] === 1) {
      linear = false;
      break;
    }
  }
  return { t0, t1, selfDual, monotone, linear };
}

export function postRows(post: PostClasses): PostRow[] {
  return [
    { tex: "T_0", name: "T0", ok: post.t0, title: "сохраняет 0" },
    { tex: "T_1", name: "T1", ok: post.t1, title: "сохраняет 1" },
    { tex: "S", name: "S", ok: post.selfDual, title: "самодвойственна" },
    { tex: "M", name: "M", ok: post.monotone, title: "монотонна" },
    { tex: "L", name: "L", ok: post.linear, title: "линейна" },
  ];
}

export function vertexCoords(m: number, n: number): { x: number; y: number } {
  if (n === 2) {
    const [a, b] = bitsOf(m, 2);
    return { x: 70 + 170 * b, y: 250 - 170 * a };
  }
  const [a, b, c] = bitsOf(m, 3);
  return { x: 80 + 150 * b + 105 * c, y: 270 - 160 * a - 70 * c };
}

export type CanonicalKind = "minterm" | "maxterm";

export interface CanonicalLiteral {
  variable: string;
  negated: boolean;
  tex: string;
}

export interface CanonicalTerm {
  kind: CanonicalKind;
  row: number;
  bits: number[];
  literals: CanonicalLiteral[];
  tex: string;
  literalCount: number;
}

export interface CanonicalForm {
  kind: "dnf" | "cnf";
  terms: CanonicalTerm[];
  count: number;
  literals: number;
  tex: string;
}

export interface CanonicalSummary {
  dnf: CanonicalForm;
  cnf: CanonicalForm;
  assignments: number;
  totalTerms: number;
  totalLiterals: number;
}

export interface CanonicalSelection {
  kind: CanonicalKind;
  row: number;
}

export function canonicalTerm(kind: CanonicalKind, row: number, n: number): CanonicalTerm {
  const bits = bitsOf(row, n);
  const literals = bits.map((bit, index) => {
    const variable = VARS[index] ?? `x${index + 1}`;
    const negated = kind === "minterm" ? bit === 0 : bit === 1;
    return {
      variable,
      negated,
      tex: negated ? `\\overline{${variable}}` : variable,
    };
  });
  const joiner = kind === "minterm" ? " \\land " : " \\lor ";
  return {
    kind,
    row,
    bits,
    literals,
    tex: literals.map((literal) => literal.tex).join(joiner),
    literalCount: literals.length,
  };
}

function canonicalForm(kind: "dnf" | "cnf", terms: CanonicalTerm[]): CanonicalForm {
  const joiner = kind === "dnf" ? " \\lor " : " \\land ";
  const fallback = kind === "dnf" ? "0" : "1";
  const tex = terms.length ? terms.map((term) => `(${term.tex})`).join(joiner) : fallback;
  return {
    kind,
    terms,
    count: terms.length,
    literals: terms.reduce((sum, term) => sum + term.literalCount, 0),
    tex,
  };
}

export function canonicalForms(values: number[], n: number): CanonicalSummary {
  const minterms: CanonicalTerm[] = [];
  const maxterms: CanonicalTerm[] = [];
  for (let row = 0; row < values.length; row++) {
    if (values[row] === 1) minterms.push(canonicalTerm("minterm", row, n));
    else maxterms.push(canonicalTerm("maxterm", row, n));
  }
  const dnf = canonicalForm("dnf", minterms);
  const cnf = canonicalForm("cnf", maxterms);
  return {
    dnf,
    cnf,
    assignments: values.length,
    totalTerms: dnf.count + cnf.count,
    totalLiterals: dnf.literals + cnf.literals,
  };
}

export function canonicalTermValue(term: CanonicalTerm, row: number): number {
  if (term.kind === "minterm") return row === term.row ? 1 : 0;
  return row === term.row ? 0 : 1;
}

export function mergeableNeighbors(row: number, values: number[], n: number): number[] {
  if (row < 0 || row >= values.length) return [];
  const out: number[] = [];
  for (let bit = 0; bit < n; bit++) {
    const other = row ^ (1 << bit);
    if (other < values.length && values[other] === values[row]) out.push(other);
  }
  return out.sort((a, b) => a - b);
}

export function resolveSelection(selection: CanonicalSelection | null, values: number[]): CanonicalSelection | null {
  if (selection && selection.row >= 0 && selection.row < values.length) {
    const ownsRow = selection.kind === "minterm" ? values[selection.row] === 1 : values[selection.row] === 0;
    if (ownsRow) return selection;
  }
  for (let row = 0; row < values.length; row++) {
    if (values[row] === 1) return { kind: "minterm", row };
  }
  if (values.length) return { kind: "maxterm", row: 0 };
  return null;
}
