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

export function analyzeEntailment(premiseAsts: Logic.PropAst[], conclusionAst: Logic.PropAst): EntailmentAnalysis {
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
