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
  for (let bit = n - 1; bit >= 0; bit--) {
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

/* Post criterion for systems of functions: palette, collective classes, minimality, construction. */

export interface BooleanFunction {
  id: string;
  label: string;
  texLabel: string;
  plain: string;
  name: string;
  n: number;
  vals: number[];
  vector: string;
}

export const NOT_FUNCTION: BooleanFunction = {
  id: "not",
  label: "NOT",
  texLabel: "\\mathrm{NOT}",
  plain: "¬x",
  name: "Отрицание",
  n: 1,
  vals: [1, 0],
  vector: "10",
};

export const BINARY_FUNCTIONS: BooleanFunction[] = [
  {
    id: "f0",
    label: "f0",
    texLabel: "f_{0}",
    plain: "0",
    name: "Константа 0",
    n: 2,
    vals: [0, 0, 0, 0],
    vector: "0000",
  },
  {
    id: "f1",
    label: "f1",
    texLabel: "f_{1}",
    plain: "x ∧ y",
    name: "Конъюнкция",
    n: 2,
    vals: [0, 0, 0, 1],
    vector: "0001",
  },
  {
    id: "f2",
    label: "f2",
    texLabel: "f_{2}",
    plain: "x ∧ ¬y",
    name: "Запрет y",
    n: 2,
    vals: [0, 0, 1, 0],
    vector: "0010",
  },
  {
    id: "f3",
    label: "f3",
    texLabel: "f_{3}",
    plain: "x",
    name: "Проекция x",
    n: 2,
    vals: [0, 0, 1, 1],
    vector: "0011",
  },
  {
    id: "f4",
    label: "f4",
    texLabel: "f_{4}",
    plain: "¬x ∧ y",
    name: "Запрет x",
    n: 2,
    vals: [0, 1, 0, 0],
    vector: "0100",
  },
  {
    id: "f5",
    label: "f5",
    texLabel: "f_{5}",
    plain: "y",
    name: "Проекция y",
    n: 2,
    vals: [0, 1, 0, 1],
    vector: "0101",
  },
  {
    id: "f6",
    label: "f6",
    texLabel: "f_{6}",
    plain: "x ⊕ y",
    name: "Сложение по модулю 2",
    n: 2,
    vals: [0, 1, 1, 0],
    vector: "0110",
  },
  {
    id: "f7",
    label: "f7",
    texLabel: "f_{7}",
    plain: "x ∨ y",
    name: "Дизъюнкция",
    n: 2,
    vals: [0, 1, 1, 1],
    vector: "0111",
  },
  {
    id: "f8",
    label: "f8",
    texLabel: "f_{8}",
    plain: "x ↓ y",
    name: "Стрелка Пирса",
    n: 2,
    vals: [1, 0, 0, 0],
    vector: "1000",
  },
  {
    id: "f9",
    label: "f9",
    texLabel: "f_{9}",
    plain: "x ↔ y",
    name: "Эквивалентность",
    n: 2,
    vals: [1, 0, 0, 1],
    vector: "1001",
  },
  {
    id: "f10",
    label: "f10",
    texLabel: "f_{10}",
    plain: "¬y",
    name: "Отрицание y",
    n: 2,
    vals: [1, 0, 1, 0],
    vector: "1010",
  },
  {
    id: "f11",
    label: "f11",
    texLabel: "f_{11}",
    plain: "y → x",
    name: "Обратная импликация",
    n: 2,
    vals: [1, 0, 1, 1],
    vector: "1011",
  },
  {
    id: "f12",
    label: "f12",
    texLabel: "f_{12}",
    plain: "¬x",
    name: "Отрицание x",
    n: 2,
    vals: [1, 1, 0, 0],
    vector: "1100",
  },
  {
    id: "f13",
    label: "f13",
    texLabel: "f_{13}",
    plain: "x → y",
    name: "Импликация",
    n: 2,
    vals: [1, 1, 0, 1],
    vector: "1101",
  },
  {
    id: "f14",
    label: "f14",
    texLabel: "f_{14}",
    plain: "x ↑ y",
    name: "Штрих Шеффера",
    n: 2,
    vals: [1, 1, 1, 0],
    vector: "1110",
  },
  {
    id: "f15",
    label: "f15",
    texLabel: "f_{15}",
    plain: "1",
    name: "Константа 1",
    n: 2,
    vals: [1, 1, 1, 1],
    vector: "1111",
  },
];

export const FUNCTION_PALETTE: BooleanFunction[] = [NOT_FUNCTION, ...BINARY_FUNCTIONS];

export interface CommonFunctionPreset {
  label: string;
  functionId: string;
}

export const COMMON_FUNCTION_PRESETS: CommonFunctionPreset[] = [
  { label: "NOT", functionId: "not" },
  { label: "AND", functionId: "f1" },
  { label: "OR", functionId: "f7" },
  { label: "NAND", functionId: "f14" },
  { label: "NOR", functionId: "f8" },
  { label: "XOR", functionId: "f6" },
  { label: "IMP", functionId: "f13" },
];

export interface SystemPreset {
  id: string;
  label: string;
  functionIds: string[];
}

export const SYSTEM_PRESETS: SystemPreset[] = [
  { id: "not-and", label: "{NOT, AND}", functionIds: ["not", "f1"] },
  { id: "not-imp", label: "{NOT, IMP}", functionIds: ["not", "f13"] },
  { id: "not-and-xor", label: "{NOT, AND, XOR}", functionIds: ["not", "f1", "f6"] },
  { id: "nand", label: "{NAND}", functionIds: ["f14"] },
  { id: "nor", label: "{NOR}", functionIds: ["f8"] },
  { id: "and-xor", label: "{AND, XOR}", functionIds: ["f1", "f6"] },
  { id: "and-or", label: "{AND, OR}", functionIds: ["f1", "f7"] },
  { id: "not-xor", label: "{NOT, XOR}", functionIds: ["not", "f6"] },
];

export function functionById(id: string): BooleanFunction | null {
  return FUNCTION_PALETTE.find((fn) => fn.id === id) ?? null;
}

export function resolveFunctions(ids: readonly string[]): BooleanFunction[] {
  const seen = new Set<string>();
  const out: BooleanFunction[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const fn = functionById(id);
    if (!fn) continue;
    seen.add(id);
    out.push(fn);
  }
  return out;
}

export function toggleFunctionSelection(selected: readonly string[], id: string): string[] {
  if (!functionById(id)) return selected.slice();
  if (selected.includes(id)) return selected.filter((item) => item !== id);
  const order = new Map(FUNCTION_PALETTE.map((fn, index) => [fn.id, index]));
  return [...selected, id].sort((a, b) => (order.get(a) ?? 999) - (order.get(b) ?? 999));
}

export type PostClassId = "t0" | "t1" | "selfDual" | "monotone" | "linear";

export interface PostClassInfo {
  id: PostClassId;
  name: string;
  tex: string;
  title: string;
  property: string;
  invariant: string;
}

export const POST_CLASS_IDS: PostClassId[] = ["t0", "t1", "selfDual", "monotone", "linear"];

export const POST_CLASS_INFO: Record<PostClassId, PostClassInfo> = {
  t0: {
    id: "t0",
    name: "T0",
    tex: "T_0",
    title: "сохраняет 0",
    property: "f(0, …, 0) = 0",
    invariant: "Замыкание остаётся в T0: любая суперпозиция сохраняет 0, поэтому константа 1 невыразима.",
  },
  t1: {
    id: "t1",
    name: "T1",
    tex: "T_1",
    title: "сохраняет 1",
    property: "f(1, …, 1) = 1",
    invariant: "Замыкание остаётся в T1: любая суперпозиция сохраняет 1, поэтому константа 0 невыразима.",
  },
  selfDual: {
    id: "selfDual",
    name: "S",
    tex: "S",
    title: "самодвойственна",
    property: "¬f(¬x₁, …, ¬xₙ) = f(x₁, …, xₙ)",
    invariant: "Подстановка самодвойственных функций сохраняет самодвойственность: константы и конъюнкция невыразимы.",
  },
  monotone: {
    id: "monotone",
    name: "M",
    tex: "M",
    title: "монотонна",
    property: "a ≤ b ⇒ f(a) ≤ f(b)",
    invariant: "Композиция монотонных функций монотонна: замыкание остаётся в M, поэтому отрицание невыразимо.",
  },
  linear: {
    id: "linear",
    name: "L",
    tex: "L",
    title: "линейна",
    property: "f = a₀ ⊕ a₁x₁ ⊕ … ⊕ aₙxₙ",
    invariant:
      "Подстановка линейных функций сохраняет линейность: замыкание остаётся в L, поэтому конъюнкция невыразима.",
  },
};

export interface ClassViolation {
  reason: string;
  rows?: number[];
  monomial?: number;
}

export interface FunctionPostProfile {
  spec: BooleanFunction;
  post: PostClasses;
  inside: Record<PostClassId, boolean>;
  violations: Partial<Record<PostClassId, ClassViolation>>;
}

function systemVarNames(n: number): string[] {
  if (n === 1) return ["x"];
  if (n === 2) return ["x", "y"];
  return VARS.slice(0, n);
}

function bitsText(row: number, n: number): string {
  return bitsOf(row, n).join("");
}

function monomialNames(mask: number, n: number): string {
  const names = systemVarNames(n);
  const parts: string[] = [];
  for (let index = 0; index < n; index++) {
    if (mask & (1 << (n - 1 - index))) parts.push(names[index] ?? `x${index + 1}`);
  }
  return parts.join("·") || "1";
}

function selfDualViolation(values: number[]): [number, number] | null {
  const full = values.length - 1;
  if (full === 0) return [0, 0];
  for (let m = 0; m <= full; m++) {
    const other = full ^ m;
    if (m < other && values[m] === values[other]) return [m, other];
  }
  return null;
}

function monotoneViolation(values: number[], n: number): [number, number] | null {
  const full = values.length - 1;
  for (let x = 0; x <= full; x++) {
    if (values[x] !== 1) continue;
    for (let bit = 0; bit < n; bit++) {
      if (x & (1 << bit)) continue;
      const y = x | (1 << bit);
      if (values[y] === 0) return [x, y];
    }
  }
  for (let x = 0; x <= full; x++) {
    if (values[x] !== 1) continue;
    for (let y = 0; y <= full; y++) {
      if ((x & y) === x && values[y] === 0) return [x, y];
    }
  }
  return null;
}

function nonlinearMask(values: number[], n: number): number | null {
  const coeff = anfCoefficients(values, n);
  let best: number | null = null;
  for (let mask = 0; mask < coeff.length; mask++) {
    if (coeff[mask] !== 1 || popcount(mask) <= 1) continue;
    if (best === null || popcount(mask) < popcount(best) || (popcount(mask) === popcount(best) && mask < best)) {
      best = mask;
    }
  }
  return best;
}

export function postProfile(fn: BooleanFunction): FunctionPostProfile {
  const post = checkPost(fn.vals, fn.n);
  const inside: Record<PostClassId, boolean> = {
    t0: post.t0,
    t1: post.t1,
    selfDual: post.selfDual,
    monotone: post.monotone,
    linear: post.linear,
  };
  const violations: Partial<Record<PostClassId, ClassViolation>> = {};
  if (!post.t0) {
    violations.t0 = { reason: `${fn.label}(${"0".repeat(fn.n)}) = 1` };
  }
  if (!post.t1) {
    violations.t1 = { reason: `${fn.label}(${"1".repeat(fn.n)}) = 0` };
  }
  if (!post.selfDual) {
    const pair = selfDualViolation(fn.vals);
    if (pair) {
      const [a, b] = pair;
      violations.selfDual = {
        reason: `${fn.label}(${bitsText(a, fn.n)}) = ${fn.label}(${bitsText(b, fn.n)}) = ${fn.vals[a]}: противоположные наборы дают равные значения`,
        rows: [a, b],
      };
    }
  }
  if (!post.monotone) {
    const pair = monotoneViolation(fn.vals, fn.n);
    if (pair) {
      const [a, b] = pair;
      violations.monotone = {
        reason: `${fn.label}(${bitsText(a, fn.n)}) = 1 > 0 = ${fn.label}(${bitsText(b, fn.n)}) при ${bitsText(a, fn.n)} ≤ ${bitsText(b, fn.n)}`,
        rows: [a, b],
      };
    }
  }
  if (!post.linear) {
    const mask = nonlinearMask(fn.vals, fn.n);
    if (mask !== null) {
      violations.linear = {
        reason: `${fn.label}: в АНФ есть нелинейный моном ${monomialNames(mask, fn.n)}`,
        monomial: mask,
      };
    }
  }
  return { spec: fn, post, inside, violations };
}

export interface ClassWitness {
  classId: PostClassId;
  functionId: string;
  label: string;
  plain: string;
  reason: string;
  rows?: number[];
  monomial?: number;
}

export interface PostClassMembership extends PostClassInfo {
  contained: boolean;
  members: string[];
  outside: string[];
  witnesses: ClassWitness[];
  witness: ClassWitness | null;
}

export interface RemovalAnalysis {
  functionId: string;
  label: string;
  remainsComplete: boolean;
  blockingClasses: PostClassId[];
}

export type ConstructedSymbol = "not" | "const0" | "const1" | "and" | "or";

export interface PostConstructionStep {
  id: string;
  title: string;
  text: string;
  tex: string;
  witnessId?: string;
}

export interface PostConstruction {
  symbols: ConstructedSymbol[];
  steps: PostConstructionStep[];
}

export interface PostSystemAnalysis {
  functions: BooleanFunction[];
  classes: PostClassMembership[];
  blocking: PostClassId[];
  complete: boolean;
  minimal: boolean;
  removals: RemovalAnalysis[];
  redundant: string[];
  construction: PostConstruction | null;
}

function normalizeFunctions(input: ReadonlyArray<BooleanFunction | string>): BooleanFunction[] {
  const seen = new Set<string>();
  const out: BooleanFunction[] = [];
  for (const item of input) {
    const fn = typeof item === "string" ? functionById(item) : item;
    if (!fn || seen.has(fn.id)) continue;
    seen.add(fn.id);
    out.push(fn);
  }
  return out;
}

function buildClassMemberships(
  functions: BooleanFunction[],
  profiles: Map<string, FunctionPostProfile>,
): PostClassMembership[] {
  return POST_CLASS_IDS.map((id) => {
    const info = POST_CLASS_INFO[id];
    const members: string[] = [];
    const outside: string[] = [];
    const witnesses: ClassWitness[] = [];
    for (const fn of functions) {
      const profile = profiles.get(fn.id);
      if (!profile) continue;
      if (profile.inside[id]) {
        members.push(fn.id);
      } else {
        outside.push(fn.id);
        const violation = profile.violations[id];
        witnesses.push({
          classId: id,
          functionId: fn.id,
          label: fn.label,
          plain: fn.plain,
          reason: violation?.reason ?? `${fn.label} не лежит в ${info.name}`,
          ...(violation?.rows ? { rows: violation.rows } : {}),
          ...(violation?.monomial !== undefined ? { monomial: violation.monomial } : {}),
        });
      }
    }
    return {
      ...info,
      contained: outside.length === 0,
      members,
      outside,
      witnesses,
      witness: witnesses[0] ?? null,
    };
  });
}

function blockingIds(functions: BooleanFunction[], profiles: Map<string, FunctionPostProfile>): PostClassId[] {
  return POST_CLASS_IDS.filter((id) => functions.every((fn) => profiles.get(fn.id)?.inside[id] ?? true));
}

function applicationTex(fn: BooleanFunction, args: string[]): string {
  return `${fn.texLabel}(${args.join(", ")})`;
}

function diagonalPlain(fn: BooleanFunction): string {
  return fn.n === 1 ? `${fn.label}(x)` : `${fn.label}(x, …, x)`;
}

function diagonalKind(fn: BooleanFunction): "not" | "const1" | "const0" | "identity" {
  const first = fn.vals[0];
  const last = fn.vals[fn.vals.length - 1];
  if (first === 1 && last === 0) return "not";
  if (first === 1 && last === 1) return "const1";
  if (first === 0 && last === 0) return "const0";
  return "identity";
}

function buildPostConstruction(functions: BooleanFunction[], classes: PostClassMembership[]): PostConstruction | null {
  const witnessFunction = (classId: PostClassId): BooleanFunction | null => {
    const membership = classes.find((item) => item.id === classId);
    const witnessId = membership?.witness?.functionId;
    if (!witnessId) return null;
    return functions.find((fn) => fn.id === witnessId) ?? null;
  };

  const steps: PostConstructionStep[] = [];
  const have = { not: false, const0: false, const1: false };

  const w0 = witnessFunction("t0");
  const w1 = witnessFunction("t1");
  if (!w0 || !w1) return null;
  const k0 = diagonalKind(w0);
  const k1 = diagonalKind(w1);
  if (k0 === "identity" || k0 === "const0" || k1 === "identity" || k1 === "const1") return null;

  const diag0 = [w0.vals[0], w0.vals[w0.vals.length - 1]];
  const diag1 = [w1.vals[0], w1.vals[w1.vals.length - 1]];
  steps.push({
    id: "diagonal-t0",
    witnessId: w0.id,
    title: "Свидетель вне T0 даёт отрицание или константу 1",
    text: `${w0.label} не сохраняет 0: ${w0.label}(${"0".repeat(w0.n)}) = 1. Диагональ ${diagonalPlain(w0)} имеет значения (g₀(0), g₀(1)) = (1, ${diag0[1]}), то есть ${k0 === "not" ? "отрицание" : "константу 1"}.`,
    tex: `g_0(x) = ${applicationTex(
      w0,
      Array.from({ length: w0.n }, () => "x"),
    )} = ${k0 === "not" ? "\\overline{x}" : "1"}`,
  });
  steps.push({
    id: "diagonal-t1",
    witnessId: w1.id,
    title: "Свидетель вне T1 даёт отрицание или константу 0",
    text: `${w1.label} не сохраняет 1: ${w1.label}(${"1".repeat(w1.n)}) = 0. Диагональ ${diagonalPlain(w1)} имеет значения (g₁(0), g₁(1)) = (${diag1[0]}, 0), то есть ${k1 === "not" ? "отрицание" : "константу 0"}.`,
    tex: `g_1(x) = ${applicationTex(
      w1,
      Array.from({ length: w1.n }, () => "x"),
    )} = ${k1 === "not" ? "\\overline{x}" : "0"}`,
  });

  if (k0 === "not" || k1 === "not") {
    have.not = true;
    const hasConst = k0 === "const1" || k1 === "const0";
    if (k0 === "const1") have.const1 = true;
    if (k1 === "const0") have.const0 = true;
    if (hasConst) {
      if (have.const1 && !have.const0) {
        have.const0 = true;
        steps.push({
          id: "negate-const",
          title: "Отрицание даёт вторую константу",
          text: "Отрицание уже получено; из константы 1 отрицанием получаем 0.",
          tex: "\\overline{1} = 0",
        });
      } else if (have.const0 && !have.const1) {
        have.const1 = true;
        steps.push({
          id: "negate-const",
          title: "Отрицание даёт вторую константу",
          text: "Отрицание уже получено; из константы 0 отрицанием получаем 1.",
          tex: "\\overline{0} = 1",
        });
      }
    } else {
      const wS = witnessFunction("selfDual");
      if (!wS) return null;
      const pair = selfDualViolation(wS.vals);
      if (!pair) return null;
      const [a, b] = pair;
      const value = wS.vals[a];
      const args = bitsOf(a, wS.n).map((bit) => (bit === 0 ? "x" : "\\overline{x}"));
      have.const0 = true;
      have.const1 = true;
      steps.push({
        id: "self-dual-const",
        witnessId: wS.id,
        title: "Несамодвойственный свидетель даёт константу",
        text: `${wS.label} вне S: на противоположных наборах ${bitsText(a, wS.n)} и ${bitsText(b, wS.n)} значения равны ${value}. Подстановка x на нулевые позиции и ¬x на единичные даёт константу ${value}; отрицание даёт константу ${1 - value}.`,
        tex: `${applicationTex(wS, args)} = ${value}`,
      });
    }
  } else {
    have.const0 = true;
    have.const1 = true;
    const wM = witnessFunction("monotone");
    if (!wM) return null;
    const pair = monotoneViolation(wM.vals, wM.n);
    if (!pair) return null;
    const [a, b] = pair;
    const diff = a ^ b;
    let bitPosition = 0;
    for (let bit = 0; bit < wM.n; bit++) {
      if (diff & (1 << bit)) {
        bitPosition = bit;
        break;
      }
    }
    const variableIndex = wM.n - 1 - bitPosition;
    const args = bitsOf(a, wM.n).map((bit, index) => (index === variableIndex ? "x" : String(bit)));
    have.not = true;
    steps.push({
      id: "monotone-not",
      witnessId: wM.id,
      title: "Немонотонный свидетель даёт отрицание",
      text: `${wM.label} вне M: ${wM.label}(${bitsText(a, wM.n)}) = 1 и ${wM.label}(${bitsText(b, wM.n)}) = 0 на соседних наборах. Фиксируем общие координаты и подставляем x в различающуюся: h(0) = 1, h(1) = 0, то есть h = ¬x.`,
      tex: `${applicationTex(wM, args)} = \\overline{x}`,
    });
  }

  if (!have.not || !have.const0 || !have.const1) return null;

  const wL = witnessFunction("linear");
  if (!wL) return null;
  const mask = nonlinearMask(wL.vals, wL.n);
  if (mask === null) return null;
  const names = systemVarNames(wL.n);
  const indices: number[] = [];
  for (let index = 0; index < wL.n; index++) {
    if (mask & (1 << (wL.n - 1 - index))) indices.push(index);
  }
  if (indices.length < 2) return null;
  const i = indices[0];
  const j = indices[1];
  const fixedBits = Array.from({ length: wL.n }, () => 0);
  for (const index of indices) {
    if (index !== i && index !== j) fixedBits[index] = 1;
  }
  const evalQ = (vi: number, vj: number): number => {
    const bits = fixedBits.slice();
    bits[i] = vi;
    bits[j] = vj;
    const row = bits.reduce((acc, bit) => (acc << 1) | bit, 0);
    return wL.vals[row];
  };
  const q00 = evalQ(0, 0);
  const q01 = evalQ(0, 1);
  const q10 = evalQ(1, 0);
  const q11 = evalQ(1, 1);
  const coeffI = q10 ^ q00;
  const coeffJ = q01 ^ q00;
  const constant = q00;
  const quadratic = q11 ^ q10 ^ q01 ^ q00;
  if (quadratic !== 1) return null;
  const residual = (coeffI & coeffJ) ^ constant;
  const xVar = names[i] ?? `x${i + 1}`;
  const yVar = names[j] ?? `x${j + 1}`;
  const args = fixedBits.map((bit, index) => {
    if (index === i) return coeffJ ? `\\overline{${xVar}}` : xVar;
    if (index === j) return coeffI ? `\\overline{${yVar}}` : yVar;
    return String(bit);
  });
  const lhs = applicationTex(wL, args);
  const andTex = `${xVar} \\land ${yVar}`;
  const fixedParts: string[] = [];
  for (let index = 0; index < wL.n; index++) {
    if (index === i || index === j) continue;
    fixedParts.push(`${names[index] ?? `x${index + 1}`}=${fixedBits[index]}`);
  }
  const fixing = fixedParts.length ? `Фиксируем ${fixedParts.join(", ")}. ` : "";
  steps.push({
    id: "nonlinear-and",
    witnessId: wL.id,
    title: "Нелинейный свидетель даёт конъюнкцию",
    text: `${wL.label} вне L: в АНФ есть моном ${monomialNames(mask, wL.n)} минимальной нелинейной степени. ${fixing}После подстановки линейных сдвигов в позиции ${xVar} и ${yVar} получается ${xVar} ∧ ${yVar}${residual ? " ⊕ 1; отрицание снимает ⊕ 1" : ""}.`,
    tex: residual === 0 ? `${lhs} = ${andTex}` : `\\overline{${lhs}} = ${andTex}`,
  });
  steps.push({
    id: "basis",
    title: "Отрицание и конъюнкция дают полный базис",
    text: "По закону де Моргана собирается дизъюнкция. Константы, отрицание и конъюнкция записывают любую функцию в СДНФ, значит замыкание системы содержит все булевы функции.",
    tex: "x \\lor y = \\overline{\\overline{x} \\land \\overline{y}}",
  });
  return { symbols: ["not", "const0", "const1", "and", "or"], steps };
}

export function analyzePostSystem(input: ReadonlyArray<BooleanFunction | string>): PostSystemAnalysis {
  const functions = normalizeFunctions(input);
  const profiles = new Map<string, FunctionPostProfile>();
  for (const fn of functions) profiles.set(fn.id, postProfile(fn));
  const classes = buildClassMemberships(functions, profiles);
  const blocking = blockingIds(functions, profiles);
  const complete = blocking.length === 0;
  const removals: RemovalAnalysis[] = functions.map((fn) => {
    const rest = functions.filter((item) => item.id !== fn.id);
    const blockingAfter = blockingIds(rest, profiles);
    return {
      functionId: fn.id,
      label: fn.label,
      remainsComplete: blockingAfter.length === 0,
      blockingClasses: blockingAfter,
    };
  });
  const minimal = complete && removals.every((item) => !item.remainsComplete);
  const redundant = removals.filter((item) => item.remainsComplete).map((item) => item.functionId);
  const construction = complete ? buildPostConstruction(functions, classes) : null;
  return { functions, classes, blocking, complete, minimal, removals, redundant, construction };
}
