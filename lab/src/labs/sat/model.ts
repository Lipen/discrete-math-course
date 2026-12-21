/* SAT playground model: scenarios, instances, formatting and pipeline stages. */

import { pluralRu } from "../../domain/counting";
import type { Clause, Formula } from "../../domain/encoding/cnf";
import { petersenEdges } from "../../domain/encoding/petersen";
import {
  buildCardinality,
  CARDINALITY_ENCODINGS,
  type CardinalityBuilt,
  type CardinalityEncoding,
  type ConstraintKind,
} from "../../domain/sat/cardinality";
import {
  type CostEstimate,
  cardinalityCost,
  coloringCost,
  pigeonholeCost,
  queensCost,
  random3SatCost,
} from "../../domain/sat/cost";
import {
  buildColoring,
  buildPigeonhole,
  buildQueens,
  buildRandom3Sat,
  type ColoringBuilt,
  type PigeonholeBuilt,
  type QueensBuilt,
  type RandomBuilt,
  type Scenario,
} from "../../domain/sat/problems";
import type { DpllResult, DpllStrategy, WalkSatResult } from "../../domain/sat/solvers";

export type Edge = [number, number];

export interface ColorPreset {
  id: string;
  label: string;
  n: number;
  edges: Edge[];
}

export interface ComparisonEntry {
  encoding: CardinalityEncoding;
  vars: number;
  clauses: number;
  aux: number;
}

export interface CostLedgerRow {
  encoding: CardinalityEncoding | null;
  label: string;
  predictedClauses: number;
  predictedAux: number;
  measuredClauses: number;
  measuredAux: number;
  clauseFormula: string;
  auxFormula: string;
  match: boolean;
}

export interface BuiltView {
  scenario: Scenario;
  formula: Formula;
  inputs: number[];
  inputCount: number;
  label: string;
  encoding: CardinalityEncoding | null;
  cardinality?: CardinalityBuilt;
  pigeon?: PigeonholeBuilt;
  coloring?: ColoringBuilt;
  queens?: QueensBuilt;
  random?: RandomBuilt;
  comparison: ComparisonEntry[];
  costRows: CostLedgerRow[];
  decode(model: number[]): unknown;
  unsatReason(): string | null;
}

export interface SatState {
  scenario: Scenario;
  constraint: { n: number; kind: ConstraintKind; k: number };
  pigeon: { pigeons: number; holes: number };
  color: { preset: string; colors: number };
  queens: { n: number };
  random: { n: number; m: number; seed: number };
  encoding: CardinalityEncoding;
  strategy: DpllStrategy;
  walkSeed: number;
}

function costRow(
  encoding: CardinalityEncoding | null,
  label: string,
  estimate: CostEstimate,
  measuredClauses: number,
  measuredAux: number,
): CostLedgerRow {
  return {
    encoding,
    label,
    predictedClauses: estimate.clauses,
    predictedAux: estimate.aux,
    measuredClauses,
    measuredAux,
    clauseFormula: estimate.clauseFormula,
    auxFormula: estimate.auxFormula,
    match: estimate.clauses === measuredClauses && estimate.aux === measuredAux,
  };
}

export const SCENARIO_LIST: Array<{ id: Scenario; label: string }> = [
  { id: "constraint", label: "Ограничение мощности" },
  { id: "pigeon", label: "Голуби и норы" },
  { id: "color", label: "Раскраска" },
  { id: "queens", label: "Ферзи" },
  { id: "random", label: "3-SAT" },
];

export const KINDS: Array<[ConstraintKind, string]> = [
  ["at-least-1", "ALO — хотя бы один"],
  ["at-most-1", "AMO — не больше одного"],
  ["exactly-1", "Ровно один"],
  ["at-most-k", "Не больше k"],
  ["at-least-k", "Не меньше k"],
  ["exactly-k", "Ровно k"],
];

export const HINTS: Record<Scenario, string> = {
  constraint:
    "Кодировку выбирают карточками в панели «Кодировка ограничения»; входной набор и решатели при этом не меняются.",
  pigeon: "Голубей больше, чем нор, — UNSAT по принципу Дирихле. DPLL это докажет, WalkSAT — нет.",
  color: "C5 не 2-раскрашивается; K4 требует четырёх цветов; Петерсен 3-раскрашиваем.",
  queens:
    "В каждой строке и столбце ровно один ферзь, на каждой диагонали — не больше одного. Для n = 2, 3 решения нет.",
  random: "m / n задаёт плотность 3-SAT. WalkSAT ищет модель локально и не доказывает UNSAT.",
};

const C5: Edge[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 0],
];
const K4: Edge[] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
];
const K33: Edge[] = [
  [0, 3],
  [0, 4],
  [0, 5],
  [1, 3],
  [1, 4],
  [1, 5],
  [2, 3],
  [2, 4],
  [2, 5],
];

export const COLOR_PRESETS: ColorPreset[] = [
  { id: "c5", label: "C5", n: 5, edges: C5 },
  { id: "k4", label: "K4", n: 4, edges: K4 },
  { id: "k33", label: "K3,3", n: 6, edges: K33 },
  { id: "petersen", label: "Петерсен", n: 10, edges: petersenEdges },
];

const SUBSCRIPT = "₀₁₂₃₄₅₆₇₈₉";

export function subscript(value: number): string {
  return String(value)
    .split("")
    .map((digit) => SUBSCRIPT[Number(digit)])
    .join("");
}

export function clauseTex(formula: Formula, clause: Clause): string {
  return clause.lits
    .map((lit) => {
      const variable = formula.vars[Math.abs(lit) - 1];
      const label = variable?.tex ?? variable?.name ?? `x${Math.abs(lit)}`;
      return `${lit < 0 ? "\\neg " : ""}${label}`;
    })
    .join(" \\lor ");
}

export function formatMs(ms: number): string {
  if (ms < 1) return "<1 мс";
  if (ms < 10) return `${ms.toFixed(1)} мс`;
  return `${Math.round(ms)} мс`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function colorPreset(presetId: string): ColorPreset {
  return COLOR_PRESETS.find((item) => item.id === presetId) ?? COLOR_PRESETS[0];
}

export function scenarioLabel(scenario: Scenario): string {
  return SCENARIO_LIST.find((item) => item.id === scenario)?.label ?? scenario;
}

export function constraintHeadline(kind: ConstraintKind, k: number, n: number): string {
  if (kind === "at-least-1") return `Хотя бы один из ${n}`;
  if (kind === "at-most-1") return `Не больше одного из ${n}`;
  if (kind === "exactly-1") return `Ровно один из ${n}`;
  if (kind === "at-most-k") return `Не больше ${k} из ${n}`;
  if (kind === "at-least-k") return `Не меньше ${k} из ${n}`;
  return `Ровно ${k} из ${n}`;
}

export function range(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index);
}

export function buildCurrent(state: SatState): BuiltView {
  const encoding = state.encoding;
  if (state.scenario === "constraint") {
    const built = buildCardinality({ ...state.constraint, encoding });
    const comparison: ComparisonEntry[] = [];
    const costRows: CostLedgerRow[] = [];
    if (state.constraint.kind === "at-least-1") {
      const estimate = cardinalityCost({ ...state.constraint, encoding });
      costRows.push(costRow(null, "ALO", estimate, built.formula.clauses.length, built.auxCount));
    } else {
      for (const info of CARDINALITY_ENCODINGS) {
        const variant = buildCardinality({ ...state.constraint, encoding: info.id });
        comparison.push({
          encoding: info.id,
          vars: variant.formula.vars.length,
          clauses: variant.formula.clauses.length,
          aux: variant.auxCount,
        });
        const estimate = cardinalityCost({ ...state.constraint, encoding: info.id });
        costRows.push(costRow(info.id, info.label, estimate, variant.formula.clauses.length, variant.auxCount));
      }
    }
    return {
      scenario: "constraint",
      formula: built.formula,
      inputs: built.inputs,
      inputCount: built.inputs.length,
      label: constraintHeadline(built.kind, built.k, built.inputs.length),
      encoding,
      cardinality: built,
      comparison,
      costRows,
      decode: (model) => built.decode(model),
      unsatReason: () => null,
    };
  }

  if (state.scenario === "pigeon") {
    const built = buildPigeonhole(state.pigeon.pigeons, state.pigeon.holes, encoding);
    const inputs = built.cells.flat();
    const costRows: CostLedgerRow[] = [];
    const comparison = CARDINALITY_ENCODINGS.map((info) => {
      const variant = buildPigeonhole(state.pigeon.pigeons, state.pigeon.holes, info.id);
      const aux = variant.formula.vars.length - inputs.length;
      const estimate = pigeonholeCost(state.pigeon.pigeons, state.pigeon.holes, info.id);
      costRows.push(costRow(info.id, info.label, estimate, variant.formula.clauses.length, aux));
      return {
        encoding: info.id,
        vars: variant.formula.vars.length,
        clauses: variant.formula.clauses.length,
        aux,
      };
    });
    return {
      scenario: "pigeon",
      formula: built.formula,
      inputs,
      inputCount: inputs.length,
      label: `${state.pigeon.pigeons} ${pluralRu(state.pigeon.pigeons, "голубь", "голубя", "голубей")} · ${state.pigeon.holes} ${pluralRu(state.pigeon.holes, "нора", "норы", "нор")}`,
      encoding,
      pigeon: built,
      comparison,
      costRows,
      decode: (model) => built.decode(model),
      unsatReason: () => built.unsatReason(),
    };
  }

  if (state.scenario === "color") {
    const preset = colorPreset(state.color.preset);
    const built = buildColoring(preset.n, state.color.colors, preset.edges, encoding);
    const inputs = built.formula.vars.filter((variable) => variable.group === "vertex").map((variable) => variable.id);
    const costRows: CostLedgerRow[] = [];
    const comparison = CARDINALITY_ENCODINGS.map((info) => {
      const variant = buildColoring(preset.n, state.color.colors, preset.edges, info.id);
      const aux = variant.formula.vars.length - inputs.length;
      const estimate = coloringCost(preset.n, state.color.colors, preset.edges, info.id);
      costRows.push(costRow(info.id, info.label, estimate, variant.formula.clauses.length, aux));
      return {
        encoding: info.id,
        vars: variant.formula.vars.length,
        clauses: variant.formula.clauses.length,
        aux,
      };
    });
    return {
      scenario: "color",
      formula: built.formula,
      inputs,
      inputCount: inputs.length,
      label: `${preset.label} · ${state.color.colors} ${pluralRu(state.color.colors, "цвет", "цвета", "цветов")}`,
      encoding,
      coloring: built,
      comparison,
      costRows,
      decode: (model) => built.decode(model),
      unsatReason: () => built.unsatReason(),
    };
  }

  if (state.scenario === "queens") {
    const built = buildQueens(state.queens.n, encoding);
    const inputs = built.formula.vars.filter((variable) => variable.group === "row").map((variable) => variable.id);
    const costRows: CostLedgerRow[] = [];
    const comparison = CARDINALITY_ENCODINGS.map((info) => {
      const variant = buildQueens(state.queens.n, info.id);
      const aux = variant.formula.vars.length - inputs.length;
      const estimate = queensCost(state.queens.n, info.id);
      costRows.push(costRow(info.id, info.label, estimate, variant.formula.clauses.length, aux));
      return {
        encoding: info.id,
        vars: variant.formula.vars.length,
        clauses: variant.formula.clauses.length,
        aux,
      };
    });
    return {
      scenario: "queens",
      formula: built.formula,
      inputs,
      inputCount: inputs.length,
      label: `${state.queens.n} ${pluralRu(state.queens.n, "ферзь", "ферзя", "ферзей")}`,
      encoding,
      queens: built,
      comparison,
      costRows,
      decode: (model) => built.decode(model),
      unsatReason: () => built.unsatReason(),
    };
  }

  const built = buildRandom3Sat(state.random.n, state.random.m, state.random.seed);
  const inputs = built.formula.vars.map((variable) => variable.id);
  return {
    scenario: "random",
    formula: built.formula,
    inputs,
    inputCount: inputs.length,
    label: `${built.n} ${pluralRu(built.n, "переменная", "переменные", "переменных")} · ${built.m} ${pluralRu(built.m, "дизъюнкт", "дизъюнкта", "дизъюнктов")}`,
    encoding: null,
    random: built,
    comparison: [],
    costRows: [
      costRow(
        null,
        "3-SAT",
        random3SatCost(built.m),
        built.formula.clauses.length,
        built.formula.vars.length - inputs.length,
      ),
    ],
    decode: (model) => built.decode(model),
    unsatReason: () => null,
  };
}

export function exampleCandidate(built: CardinalityBuilt): boolean[] {
  const count = built.inputs.length;
  const bits = new Array<boolean>(count).fill(false);
  let selected = 1;
  if (built.kind === "at-most-k") selected = Math.min(built.k, count);
  else if (built.kind === "at-least-k" || built.kind === "exactly-k") selected = Math.min(built.k, count);
  else if (built.kind === "at-most-1" || built.kind === "exactly-1" || built.kind === "at-least-1")
    selected = Math.min(1, count);
  for (let i = 0; i < selected; i++) bits[i] = true;
  return bits;
}

export function traceType(type: string): string {
  if (type === "decision") return "ветвление";
  if (type === "prop") return "распространение";
  if (type === "conflict") return "конфликт";
  if (type === "backtrack") return "откат";
  return "SAT";
}

export interface PipelineStage {
  label: string;
  value: string;
  state: string;
}

export function pipelineStages(
  current: BuiltView | null,
  dpll: DpllResult | null,
  walksat: WalkSatResult | null,
  solving: boolean,
): PipelineStage[] {
  if (!current) return [];
  const d = dpll;
  const w = walksat;
  const dpllValue = solving
    ? "поиск..."
    : !d
      ? "ждёт"
      : d.model
        ? `SAT · ${d.stats.nodes} уз. · ${formatMs(d.elapsed)}`
        : d.stats.limitHit
          ? `лимит · ${d.stats.nodes} уз.`
          : `UNSAT · ${d.stats.conflicts} конфл. · ${formatMs(d.elapsed)}`;
  const walkValue = solving
    ? "поиск..."
    : !w
      ? "ждёт"
      : w.model
        ? `SAT · ${w.stats.flips} ${pluralRu(w.stats.flips, "флип", "флипа", "флипов")} · ${formatMs(w.elapsed)}`
        : `не нашёл · ${w.stats.flips} ${pluralRu(w.stats.flips, "флип", "флипа", "флипов")}`;
  const dpllState = solving ? "idle" : !d ? "idle" : d.model ? "done" : d.stats.limitHit ? "warn" : "fail";
  const walkState = solving ? "idle" : !w ? "idle" : w.model ? "done" : "warn";
  const modelValue = solving
    ? "—"
    : d?.model
      ? "проверена"
      : d && !d.stats.limitHit
        ? "нет (UNSAT)"
        : w?.model
          ? "модель WalkSAT"
          : "—";
  const modelState = solving
    ? "idle"
    : d?.model
      ? "done"
      : d && !d.stats.limitHit
        ? "fail"
        : w?.model
          ? "done"
          : "idle";

  return [
    { label: "Задача", value: current.label, state: "done" },
    {
      label: "КНФ",
      value: `${current.formula.vars.length} пер. · ${current.formula.clauses.length} ${pluralRu(
        current.formula.clauses.length,
        "дизъюнкт",
        "дизъюнкта",
        "дизъюнктов",
      )}`,
      state: "done",
    },
    { label: "DPLL", value: dpllValue, state: dpllState },
    { label: "WalkSAT", value: walkValue, state: walkState },
    { label: "Модель", value: modelValue, state: modelState },
  ];
}
