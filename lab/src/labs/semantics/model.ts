/* Semantics lab: minimal counterexample certificate, premise core, and probe comparison. */

import * as Logic from "../../domain/logic";

export interface SemanticsPreset {
  name: string;
  premises: string[];
  conclusion: string;
}

export const PRESETS: SemanticsPreset[] = [
  { name: "modus ponens", premises: ["A → B", "A"], conclusion: "B" },
  { name: "modus tollens", premises: ["A → B", "¬B"], conclusion: "¬A" },
  { name: "гипотетический силлогизм", premises: ["A → B", "B → C"], conclusion: "A → C" },
  { name: "дизъюнктивный силлогизм", premises: ["A ∨ B", "¬A"], conclusion: "B" },
  { name: "обратная импликация", premises: ["A → B", "B"], conclusion: "A" },
  { name: "ошибка дизъюнкции", premises: ["A ∨ B", "A"], conclusion: "¬B" },
  { name: "де Морган", premises: ["¬(A ∧ B)", "A"], conclusion: "¬B" },
];

export type EvidenceKind = "premise-failure" | "conclusion-holds" | "counterexample";

export interface EvidenceRow {
  row: Logic.EntailmentRow;
  bits: number[];
  weight: number;
  failingPremises: number[];
  kind: EvidenceKind;
}

export interface MinimalityLayer {
  weight: number;
  total: number;
  blockedByPremises: number;
  conclusionModels: number;
  counterexamples: number;
  rows: EvidenceRow[];
}

export interface MinimalCounterexample {
  row: Logic.EntailmentRow;
  bits: number[];
  weight: number;
}

export interface PremiseCoreWitness {
  premiseIndex: number;
  row: Logic.EntailmentRow;
  bits: number[];
  weight: number;
  failingPremises: number[];
}

export interface EntailmentAnalysis {
  vars: string[];
  rows: Logic.EntailmentRow[];
  holds: boolean;
  modelCount: number;
  trueModelCount: number;
  counterexampleCount: number;
  minimal: MinimalCounterexample | null;
  minimalGroup: MinimalCounterexample[];
  layers: MinimalityLayer[];
  core: number[] | null;
  coreConsistent: boolean | null;
  coreWitnesses: PremiseCoreWitness[];
  droppedPremises: number[];
  conclusionTautology: boolean;
}

export type RelativeWeight = "lighter" | "equal" | "heavier" | null;

export interface ProbeReport {
  row: Logic.EntailmentRow;
  bits: number[];
  weight: number;
  failingPremises: number[];
  isModel: boolean;
  isCounterexample: boolean;
  isMinimalCounterexample: boolean;
  relativeWeight: RelativeWeight;
}

export interface PremiseCoreResult {
  core: number[];
  consistent: boolean;
  witnesses: PremiseCoreWitness[];
}

export interface CnfLiteral {
  name: string;
  negated: boolean;
}

export type CnfClause = CnfLiteral[];

export type DualRole = "premise" | "negated-conclusion";

export interface DualFormula {
  id: string;
  label: string;
  role: DualRole;
  premiseIndex: number | null;
  ast: Logic.PropAst;
  tex: string;
  clauses: CnfClause[];
  cnfText: string;
  cnfTex: string;
}

export interface DualCnfClause {
  formulaId: string;
  label: string;
  clause: CnfClause;
  text: string;
}

export interface DualWitnessRow {
  row: Logic.EntailmentRow;
  bits: number[];
  weight: number;
  values: boolean[];
}

export interface DualCoreWitness {
  formulaId: string;
  label: string;
  row: Logic.EntailmentRow;
  bits: number[];
  weight: number;
  values: boolean[];
}

export type DualCoreKind = "tautology" | "inconsistent-premises" | "deduction";

export interface DualUnsatCore {
  indices: number[];
  formulaIds: string[];
  labels: string[];
  kind: DualCoreKind;
  witnesses: DualCoreWitness[];
}

export interface DualAnalysis {
  formulas: DualFormula[];
  cnfClauses: DualCnfClause[];
  emptyPremises: boolean;
  satisfiable: boolean;
  valid: boolean;
  tautology: boolean;
  minimalCountermodel: DualWitnessRow | null;
  minimalCountermodelGroup: DualWitnessRow[];
  unsatCore: DualUnsatCore | null;
}

type Nnf =
  | { kind: "const"; value: boolean }
  | { kind: "lit"; name: string; negated: boolean }
  | { kind: "and"; a: Nnf; b: Nnf }
  | { kind: "or"; a: Nnf; b: Nnf };

function toNnf(ast: Logic.PropAst, negated: boolean): Nnf {
  switch (ast.type) {
    case "const":
      return { kind: "const", value: ast.value !== negated };
    case "var":
      return { kind: "lit", name: ast.name, negated };
    case "not":
      return toNnf(ast.a, !negated);
    case "and":
      if (negated) return { kind: "or", a: toNnf(ast.a, true), b: toNnf(ast.b, true) };
      return { kind: "and", a: toNnf(ast.a, false), b: toNnf(ast.b, false) };
    case "or":
      if (negated) return { kind: "and", a: toNnf(ast.a, true), b: toNnf(ast.b, true) };
      return { kind: "or", a: toNnf(ast.a, false), b: toNnf(ast.b, false) };
    case "impl":
      if (negated) return { kind: "and", a: toNnf(ast.a, false), b: toNnf(ast.b, true) };
      return { kind: "or", a: toNnf(ast.a, true), b: toNnf(ast.b, false) };
    case "iff": {
      const left = toNnf(ast.a, false);
      const right = toNnf(ast.b, false);
      const notLeft = toNnf(ast.a, true);
      const notRight = toNnf(ast.b, true);
      if (negated) {
        return {
          kind: "or",
          a: { kind: "and", a: left, b: notRight },
          b: { kind: "and", a: notLeft, b: right },
        };
      }
      return {
        kind: "or",
        a: { kind: "and", a: left, b: right },
        b: { kind: "and", a: notLeft, b: notRight },
      };
    }
  }
}

function compareLiterals(a: CnfLiteral, b: CnfLiteral): number {
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  return Number(a.negated) - Number(b.negated);
}

function normalizeClause(literals: CnfClause): CnfClause | null {
  const seen = new Map<string, boolean>();
  for (const literal of literals) {
    const previous = seen.get(literal.name);
    if (previous !== undefined && previous !== literal.negated) return null;
    seen.set(literal.name, literal.negated);
  }
  return Array.from(seen, ([name, negated]) => ({ name, negated })).sort(compareLiterals);
}

function clauseKey(clause: CnfClause): string {
  return clause.map((literal) => (literal.negated ? "¬" : "") + literal.name).join("\u0000");
}

function normalizeClauses(clauses: CnfClause[]): CnfClause[] {
  const unique = new Map<string, CnfClause>();
  for (const raw of clauses) {
    const clause = normalizeClause(raw);
    if (clause === null) continue;
    if (clause.length === 0) return [[]];
    unique.set(clauseKey(clause), clause);
  }
  return Array.from(unique.values()).sort((a, b) => {
    const shared = Math.min(a.length, b.length);
    for (let index = 0; index < shared; index++) {
      const diff = compareLiterals(a[index], b[index]);
      if (diff !== 0) return diff;
    }
    return a.length - b.length;
  });
}

function cnfOfNnf(nnf: Nnf): CnfClause[] {
  switch (nnf.kind) {
    case "const":
      return nnf.value ? [] : [[]];
    case "lit":
      return [[{ name: nnf.name, negated: nnf.negated }]];
    case "and":
      return normalizeClauses([...cnfOfNnf(nnf.a), ...cnfOfNnf(nnf.b)]);
    case "or": {
      const left = cnfOfNnf(nnf.a);
      const right = cnfOfNnf(nnf.b);
      const out: CnfClause[] = [];
      for (const leftClause of left) {
        for (const rightClause of right) {
          out.push([...leftClause, ...rightClause]);
        }
      }
      return normalizeClauses(out);
    }
  }
}

export function toCnf(ast: Logic.PropAst): CnfClause[] {
  return cnfOfNnf(toNnf(ast, false));
}

export function formatLiteral(literal: CnfLiteral): string {
  return (literal.negated ? "¬" : "") + literal.name;
}

export function formatClause(clause: CnfClause): string {
  if (clause.length === 0) return "⊥";
  return clause.map(formatLiteral).join(" ∨ ");
}

export function formatCnf(clauses: CnfClause[]): string {
  if (clauses.length === 0) return "⊤";
  return clauses
    .map((clause) => {
      if (clause.length === 0) return "⊥";
      const text = formatClause(clause);
      return clause.length === 1 ? text : "(" + text + ")";
    })
    .join(" ∧ ");
}

function literalTex(literal: CnfLiteral): string {
  return (literal.negated ? "\\neg " : "") + Logic.toTex({ type: "var", name: literal.name });
}

export function cnfToTex(clauses: CnfClause[]): string {
  if (clauses.length === 0) return "\\top";
  if (clauses.some((clause) => clause.length === 0)) return "\\bot";
  return clauses
    .map((clause) => {
      const body = clause.map(literalTex).join(" \\lor ");
      return clause.length === 1 ? body : "\\left(" + body + "\\right)";
    })
    .join(" \\land ");
}

export function evaluateCnf(clauses: CnfClause[], env: Logic.PropEnv): boolean {
  return clauses.every((clause) => clause.some((literal) => Boolean(env[literal.name]) !== literal.negated));
}

export function analyzeDual(
  premiseAsts: Logic.PropAst[],
  conclusionAst: Logic.PropAst,
  analysis?: EntailmentAnalysis,
): DualAnalysis {
  const entailment = analysis ?? analyzeEntailment(premiseAsts, conclusionAst);
  const negatedConclusion: Logic.PropAst = { type: "not", a: conclusionAst };
  const formulas: DualFormula[] = premiseAsts.map((ast, index) => {
    const clauses = toCnf(ast);
    return {
      id: "premise-" + index,
      label: "P" + (index + 1),
      role: "premise",
      premiseIndex: index,
      ast,
      tex: Logic.toTex(ast),
      clauses,
      cnfText: formatCnf(clauses),
      cnfTex: cnfToTex(clauses),
    };
  });
  const negatedClauses = toCnf(negatedConclusion);
  formulas.push({
    id: "negated-conclusion",
    label: "¬φ",
    role: "negated-conclusion",
    premiseIndex: null,
    ast: negatedConclusion,
    tex: Logic.toTex(negatedConclusion),
    clauses: negatedClauses,
    cnfText: formatCnf(negatedClauses),
    cnfTex: cnfToTex(negatedClauses),
  });
  const cnfClauses: DualCnfClause[] = formulas.flatMap((formula) =>
    formula.clauses.map((clause) => ({
      formulaId: formula.id,
      label: formula.label,
      clause,
      text: formatClause(clause),
    })),
  );
  const evaluations = entailment.rows.map((row) => {
    const values = [...row.premises, !row.conclusion];
    return { row, bits: row.bits, weight: bitWeight(row.bits), values };
  });
  const satRows = evaluations.filter((item) => item.values.every(Boolean));
  const satisfiable = satRows.length > 0;
  const tautology = entailment.rows.every((row) => row.conclusion);

  let minimalCountermodel: DualWitnessRow | null = null;
  let minimalCountermodelGroup: DualWitnessRow[] = [];
  let unsatCore: DualUnsatCore | null = null;

  if (satisfiable) {
    const bestWeight = Math.min(...satRows.map((item) => item.weight));
    minimalCountermodelGroup = satRows
      .filter((item) => item.weight === bestWeight)
      .map((item) => ({
        row: item.row,
        bits: item.bits,
        weight: item.weight,
        values: item.values,
      }))
      .sort((a, b) => bitsKey(a.bits).localeCompare(bitsKey(b.bits)));
    minimalCountermodel = minimalCountermodelGroup[0];
  } else {
    const isUnsat = (indices: number[]): boolean =>
      !evaluations.some((item) => indices.every((index) => item.values[index]));
    let keep = formulas.map((_, index) => index);
    for (let index = 0; index < formulas.length; index++) {
      if (!keep.includes(index)) continue;
      const next = keep.filter((item) => item !== index);
      if (isUnsat(next)) keep = next;
    }
    const indices = keep.slice();
    const hasNegatedConclusion = indices.some((index) => formulas[index].role === "negated-conclusion");
    const hasPremise = indices.some((index) => formulas[index].role === "premise");
    const kind: DualCoreKind =
      hasNegatedConclusion && !hasPremise ? "tautology" : !hasNegatedConclusion ? "inconsistent-premises" : "deduction";
    const witnesses: DualCoreWitness[] = indices.map((index) => {
      const rest = indices.filter((item) => item !== index);
      const witness = evaluations.find((item) => rest.every((itemIndex) => item.values[itemIndex]));
      if (!witness) throw new Error("Нарушена минимальность невыполнимого ядра.");
      return {
        formulaId: formulas[index].id,
        label: formulas[index].label,
        row: witness.row,
        bits: witness.bits,
        weight: witness.weight,
        values: witness.values,
      };
    });
    unsatCore = {
      indices,
      formulaIds: indices.map((index) => formulas[index].id),
      labels: indices.map((index) => formulas[index].label),
      kind,
      witnesses,
    };
  }

  return {
    formulas,
    cnfClauses,
    emptyPremises: premiseAsts.length === 0,
    satisfiable,
    valid: !satisfiable,
    tautology,
    minimalCountermodel,
    minimalCountermodelGroup,
    unsatCore,
  };
}

export function bitWeight(bits: number[]): number {
  let count = 0;
  for (const bit of bits) {
    if (bit) count++;
  }
  return count;
}

export function bitsEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index++) {
    if (Boolean(a[index]) !== Boolean(b[index])) return false;
  }
  return true;
}

function bitsKey(bits: number[]): string {
  return bits.join("");
}

function evidenceFor(row: Logic.EntailmentRow): EvidenceRow {
  const failingPremises = row.premises.flatMap((value, index) => (value ? [] : [index]));
  const kind: EvidenceKind = failingPremises.length
    ? "premise-failure"
    : row.conclusion
      ? "conclusion-holds"
      : "counterexample";
  return {
    row,
    bits: row.bits,
    weight: bitWeight(row.bits),
    failingPremises,
    kind,
  };
}

export function pickMinimalCounterexample(rows: Logic.EntailmentRow[]): MinimalCounterexample | null {
  let best: MinimalCounterexample | null = null;
  for (const row of rows) {
    if (!row.premises.every(Boolean) || row.conclusion) continue;
    const weight = bitWeight(row.bits);
    if (!best || weight < best.weight || (weight === best.weight && bitsKey(row.bits) < bitsKey(best.bits))) {
      best = { row, bits: row.bits, weight };
    }
  }
  return best;
}

export function buildMinimalityLayers(rows: Logic.EntailmentRow[], minimalWeight: number): MinimalityLayer[] {
  const layers: MinimalityLayer[] = [];
  for (let weight = 0; weight < minimalWeight; weight++) {
    const layerRows = rows.filter((row) => bitWeight(row.bits) === weight).map(evidenceFor);
    layers.push({
      weight,
      total: layerRows.length,
      blockedByPremises: layerRows.filter((item) => item.kind === "premise-failure").length,
      conclusionModels: layerRows.filter((item) => item.kind === "conclusion-holds").length,
      counterexamples: layerRows.filter((item) => item.kind === "counterexample").length,
      rows: layerRows,
    });
  }
  return layers;
}

export function computePremiseCore(
  premiseAsts: Logic.PropAst[],
  conclusionAst: Logic.PropAst,
  vars?: string[],
): PremiseCoreResult {
  const names =
    vars || Array.from(new Set(premiseAsts.concat([conclusionAst]).flatMap((ast) => Logic.allVars(ast)))).sort();
  let keep = premiseAsts.map((_, index) => index);
  const canEntail = (indices: number[]): boolean =>
    Logic.entails(
      indices.map((index) => premiseAsts[index]),
      conclusionAst,
      names,
    ).holds;

  for (let index = 0; index < premiseAsts.length; index++) {
    if (!keep.includes(index)) continue;
    const next = keep.filter((item) => item !== index);
    if (canEntail(next)) keep = next;
  }

  const coreEntailment = Logic.entails(
    keep.map((index) => premiseAsts[index]),
    conclusionAst,
    names,
  );
  const consistent = coreEntailment.rows.some((row) => row.premises.every(Boolean));
  const witnesses: PremiseCoreWitness[] = [];
  for (const premiseIndex of keep) {
    const rest = keep.filter((item) => item !== premiseIndex);
    const restEntailment = Logic.entails(
      rest.map((index) => premiseAsts[index]),
      conclusionAst,
      names,
    );
    const row = restEntailment.counterexample;
    if (!row) throw new Error("Нарушена минимальность ядра посылок.");
    const failingPremises = premiseAsts.flatMap((ast, index) => (Logic.evaluate(ast, row.env) ? [] : [index]));
    witnesses.push({
      premiseIndex,
      row,
      bits: row.bits,
      weight: bitWeight(row.bits),
      failingPremises,
    });
  }
  return { core: keep, consistent, witnesses };
}

export const MAX_ENTAILMENT_VARS = 8;

export function entailmentVarLimitError(premiseAsts: Logic.PropAst[], conclusionAst: Logic.PropAst): string | null {
  const vars = new Set<string>();
  for (const ast of premiseAsts) {
    for (const name of Logic.allVars(ast)) vars.add(name);
  }
  for (const name of Logic.allVars(conclusionAst)) vars.add(name);
  if (vars.size <= MAX_ENTAILMENT_VARS) return null;
  const limit = 1 << MAX_ENTAILMENT_VARS;
  return `Слишком много переменных: ${vars.size}. Полный перебор 2^n ограничен ${MAX_ENTAILMENT_VARS} переменными (до ${limit} наборов), чтобы страница не зависла.`;
}

export function analyzeEntailment(premiseAsts: Logic.PropAst[], conclusionAst: Logic.PropAst): EntailmentAnalysis {
  const limitError = entailmentVarLimitError(premiseAsts, conclusionAst);
  if (limitError) throw new Error(limitError);
  const entailment = Logic.entails(premiseAsts, conclusionAst);
  const { vars, rows, holds } = entailment;
  const models = rows.filter((row) => row.premises.every(Boolean));
  const trueModels = models.filter((row) => row.conclusion);
  const counterexamples = models.filter((row) => !row.conclusion);
  const minimal = pickMinimalCounterexample(rows);
  const minimalGroup = minimal
    ? counterexamples
        .filter((row) => bitWeight(row.bits) === minimal.weight)
        .sort((a, b) => bitsKey(a.bits).localeCompare(bitsKey(b.bits)))
        .map((row) => ({ row, bits: row.bits, weight: minimal.weight }))
    : [];
  const layers = minimal ? buildMinimalityLayers(rows, minimal.weight) : [];

  let core: number[] | null = null;
  let coreConsistent: boolean | null = null;
  let coreWitnesses: PremiseCoreWitness[] = [];
  let droppedPremises: number[] = [];
  if (holds) {
    const coreResult = computePremiseCore(premiseAsts, conclusionAst, vars);
    core = coreResult.core;
    coreConsistent = coreResult.consistent;
    coreWitnesses = coreResult.witnesses;
    const coreSet = new Set(core);
    droppedPremises = premiseAsts.map((_, index) => index).filter((index) => !coreSet.has(index));
  }

  return {
    vars,
    rows,
    holds,
    modelCount: models.length,
    trueModelCount: trueModels.length,
    counterexampleCount: counterexamples.length,
    minimal,
    minimalGroup,
    layers,
    core,
    coreConsistent,
    coreWitnesses,
    droppedPremises,
    conclusionTautology: rows.every((row) => row.conclusion),
  };
}

export function inspectProbe(analysis: EntailmentAnalysis, bits: number[]): ProbeReport {
  const row = analysis.rows.find((item) => bitsEqual(item.bits, bits));
  if (!row) throw new Error("Набор не соответствует переменным следствия.");
  const failingPremises = row.premises.flatMap((value, index) => (value ? [] : [index]));
  const isModel = failingPremises.length === 0;
  const isCounterexample = isModel && !row.conclusion;
  const weight = bitWeight(row.bits);
  const minimal = analysis.minimal;
  const relativeWeight: RelativeWeight = minimal
    ? weight < minimal.weight
      ? "lighter"
      : weight === minimal.weight
        ? "equal"
        : "heavier"
    : null;
  return {
    row,
    bits: row.bits,
    weight,
    failingPremises,
    isModel,
    isCounterexample,
    isMinimalCounterexample: minimal !== null && isCounterexample && bitsEqual(row.bits, minimal.bits),
    relativeWeight,
  };
}

export function defaultProbeBits(analysis: EntailmentAnalysis): number[] {
  if (analysis.minimal) return analysis.minimal.bits.slice();
  const witness = analysis.coreWitnesses[0];
  if (witness) return witness.bits.slice();
  return analysis.vars.map(() => 0);
}
