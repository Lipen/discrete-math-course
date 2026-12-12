/* SAT playground: cardinality encodings, typical instances and two solvers. */

import { clear, el, keepFocus, must, svg } from "../core/dom";
import { math } from "../core/math";
import { type Clause, type Formula, literalText } from "../domain/encoding/cnf";
import { petersenEdges } from "../domain/encoding/petersen";
import {
  buildCardinality,
  CARDINALITY_ENCODINGS,
  type CardinalityBuilt,
  type CardinalityEncoding,
  type ConstraintKind,
  constraintLabel,
  encodingLabel,
} from "../domain/sat/cardinality";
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
} from "../domain/sat/problems";
import { type DpllResult, modelSatisfies, solveDpll, solveWalkSat, type WalkSatResult } from "../domain/sat/solvers";

type Edge = [number, number];

interface ColorPreset {
  id: string;
  label: string;
  n: number;
  edges: Edge[];
}

interface ComparisonEntry {
  encoding: CardinalityEncoding;
  vars: number;
  clauses: number;
  aux: number;
}

interface BuiltView {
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
  decode(model: number[]): unknown;
  unsatReason(): string | null;
}

const SCENARIO_LIST: Array<{ id: Scenario; label: string }> = [
  { id: "constraint", label: "Ограничение" },
  { id: "pigeon", label: "Голубятни" },
  { id: "color", label: "Раскраска" },
  { id: "queens", label: "Ферзи" },
  { id: "random", label: "3-SAT" },
];

const KINDS: Array<[ConstraintKind, string]> = [
  ["at-least-1", "ALO — хотя бы один"],
  ["at-most-1", "AMO — не больше одного"],
  ["exactly-1", "Ровно один"],
  ["at-most-k", "Не больше k"],
  ["at-least-k", "Не меньше k"],
  ["exactly-k", "Ровно k"],
];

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

const COLOR_PRESETS: ColorPreset[] = [
  { id: "c5", label: "C5", n: 5, edges: C5 },
  { id: "k4", label: "K4", n: 4, edges: K4 },
  { id: "k33", label: "K3,3", n: 6, edges: K33 },
  { id: "petersen", label: "Петерсен", n: 10, edges: petersenEdges },
];

const state = {
  scenario: "constraint" as Scenario,
  constraint: { n: 5, kind: "at-most-k" as ConstraintKind, k: 2 },
  pigeon: { pigeons: 3, holes: 2 },
  color: { preset: "c5", colors: 3 },
  queens: { n: 4 },
  random: { n: 8, m: 20, seed: 20261212 },
  encoding: "sequential" as CardinalityEncoding,
  walkSeed: 20261212,
};

let current: BuiltView | null = null;
let dpll: DpllResult | null = null;
let walksat: WalkSatResult | null = null;
let candidate: boolean[] | null = null;
let solving = false;
let runToken = 0;

const scenariosNode = must<HTMLElement>("#scenarios");
const pipelineNode = must<HTMLElement>("#pipeline");
const controlsNode = must<HTMLElement>("#controls");
const instanceNode = must<HTMLElement>("#instance");
const encodingsNode = must<HTMLElement>("#encodings");
const formulaNode = must<HTMLElement>("#formula");
const solversNode = must<HTMLElement>("#solvers");
const traceNode = must<HTMLElement>("#trace");
const walkTraceNode = must<HTMLElement>("#walk-trace");
const mainNode = must<HTMLElement>(".lab-main");

const SUBSCRIPT = "₀₁₂₃₄₅₆₇₈₉";

function subscript(value: number): string {
  return String(value)
    .split("")
    .map((digit) => SUBSCRIPT[Number(digit)])
    .join("");
}

function clauseTex(formula: Formula, clause: Clause): string {
  return clause.lits
    .map((lit) => {
      const variable = formula.vars[Math.abs(lit) - 1];
      const label = variable?.tex ?? variable?.name ?? `x${Math.abs(lit)}`;
      return `${lit < 0 ? "\\neg " : ""}${label}`;
    })
    .join(" \\lor ");
}

function plural(count: number, one: string, few: string, many: string): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

function formatMs(ms: number): string {
  if (ms < 1) return "<1 мс";
  if (ms < 10) return `${ms.toFixed(1)} мс`;
  return `${Math.round(ms)} мс`;
}

function field(label: string, body: HTMLElement): HTMLElement {
  return el("div", { class: "field" }, [el("span", { class: "field-label", text: label }), body]);
}

function numberSelect(values: number[], value: number, fieldName: string, label: string): HTMLSelectElement {
  const select = el("select", {
    "data-field": fieldName,
    "data-focus-key": `control-${fieldName}`,
    "aria-label": label,
  });
  for (const item of values) select.appendChild(new Option(String(item), String(item)));
  select.value = String(value);
  return select;
}

function choiceSelect<T extends string>(
  values: Array<[T, string]>,
  value: T,
  fieldName: string,
  label: string,
): HTMLSelectElement {
  const select = el("select", {
    "data-field": fieldName,
    "data-focus-key": `control-${fieldName}`,
    "aria-label": label,
  });
  for (const [id, text] of values) select.appendChild(new Option(text, id));
  select.value = value;
  return select;
}

function colorPreset(): ColorPreset {
  return COLOR_PRESETS.find((item) => item.id === state.color.preset) ?? COLOR_PRESETS[0];
}

function scenarioLabel(scenario: Scenario): string {
  return SCENARIO_LIST.find((item) => item.id === scenario)?.label ?? scenario;
}

function buildCurrent(): BuiltView {
  const encoding = state.encoding;
  if (state.scenario === "constraint") {
    const built = buildCardinality({ ...state.constraint, encoding });
    const comparison =
      state.constraint.kind === "at-least-1"
        ? []
        : CARDINALITY_ENCODINGS.map((info) => {
            const variant = buildCardinality({ ...state.constraint, encoding: info.id });
            return {
              encoding: info.id,
              vars: variant.formula.vars.length,
              clauses: variant.formula.clauses.length,
              aux: variant.auxCount,
            };
          });
    const suffix = ["at-most-k", "at-least-k", "exactly-k"].includes(state.constraint.kind)
      ? ` · k = ${state.constraint.k}`
      : "";
    return {
      scenario: "constraint",
      formula: built.formula,
      inputs: built.inputs,
      inputCount: built.inputs.length,
      label: `${constraintLabel(built.kind)}${suffix} · n = ${built.inputs.length}`,
      encoding,
      cardinality: built,
      comparison,
      decode: (model) => built.decode(model),
      unsatReason: () => null,
    };
  }

  if (state.scenario === "pigeon") {
    const built = buildPigeonhole(state.pigeon.pigeons, state.pigeon.holes, encoding);
    const inputs = built.cells.flat();
    const comparison = CARDINALITY_ENCODINGS.map((info) => {
      const variant = buildPigeonhole(state.pigeon.pigeons, state.pigeon.holes, info.id);
      return {
        encoding: info.id,
        vars: variant.formula.vars.length,
        clauses: variant.formula.clauses.length,
        aux: variant.formula.vars.length - inputs.length,
      };
    });
    return {
      scenario: "pigeon",
      formula: built.formula,
      inputs,
      inputCount: inputs.length,
      label: `${state.pigeon.pigeons} ${plural(state.pigeon.pigeons, "голубь", "голубя", "голубей")} · ${state.pigeon.holes} ${plural(state.pigeon.holes, "нора", "норы", "нор")}`,
      encoding,
      pigeon: built,
      comparison,
      decode: (model) => built.decode(model),
      unsatReason: () => built.unsatReason(),
    };
  }

  if (state.scenario === "color") {
    const preset = colorPreset();
    const built = buildColoring(preset.n, state.color.colors, preset.edges, encoding);
    const inputs = built.formula.vars.filter((variable) => variable.group === "vertex").map((variable) => variable.id);
    const comparison = CARDINALITY_ENCODINGS.map((info) => {
      const variant = buildColoring(preset.n, state.color.colors, preset.edges, info.id);
      return {
        encoding: info.id,
        vars: variant.formula.vars.length,
        clauses: variant.formula.clauses.length,
        aux: variant.formula.vars.length - inputs.length,
      };
    });
    return {
      scenario: "color",
      formula: built.formula,
      inputs,
      inputCount: inputs.length,
      label: `${preset.label} · ${state.color.colors} ${plural(state.color.colors, "цвет", "цвета", "цветов")}`,
      encoding,
      coloring: built,
      comparison,
      decode: (model) => built.decode(model),
      unsatReason: () => built.unsatReason(),
    };
  }

  if (state.scenario === "queens") {
    const built = buildQueens(state.queens.n, encoding);
    const inputs = built.formula.vars.filter((variable) => variable.group === "row").map((variable) => variable.id);
    const comparison = CARDINALITY_ENCODINGS.map((info) => {
      const variant = buildQueens(state.queens.n, info.id);
      return {
        encoding: info.id,
        vars: variant.formula.vars.length,
        clauses: variant.formula.clauses.length,
        aux: variant.formula.vars.length - inputs.length,
      };
    });
    return {
      scenario: "queens",
      formula: built.formula,
      inputs,
      inputCount: inputs.length,
      label: `${state.queens.n} ${plural(state.queens.n, "ферзь", "ферзя", "ферзей")}`,
      encoding,
      queens: built,
      comparison,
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
    label: `${built.n} ${plural(built.n, "переменная", "переменные", "переменных")} · ${built.m} клауз`,
    encoding: null,
    random: built,
    comparison: [],
    decode: (model) => built.decode(model),
    unsatReason: () => built.unsatReason(),
  };
}

function exampleCandidate(built: CardinalityBuilt): boolean[] {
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

function rebuild(preserveCandidate = false): void {
  current = buildCurrent();
  dpll = null;
  walksat = null;
  if (!preserveCandidate) candidate = null;
  solving = true;
  const token = ++runToken;
  keepFocus(() => {
    renderScenarios();
    renderControls();
    renderAll();
  });
  window.setTimeout(() => runSolvers(token), 16);
}

function rerun(): void {
  if (!current) {
    rebuild();
    return;
  }
  dpll = null;
  walksat = null;
  solving = true;
  const token = ++runToken;
  keepFocus(() => {
    renderPipeline();
    renderInstance();
    renderSolvers();
    renderTrace();
  });
  window.setTimeout(() => runSolvers(token), 16);
}

function runSolvers(token: number): void {
  if (!current || token !== runToken) return;
  const built = current;
  const dpllResult = solveDpll(built.formula, { nodeLimit: 120000, traceLimit: 360 });
  const walkResult = solveWalkSat(built.formula, {
    maxFlips: 12000,
    seed: state.walkSeed,
    restartEvery: 800,
  });
  if (token !== runToken) return;
  dpll = dpllResult;
  walksat = walkResult;
  solving = false;
  if (built.scenario === "constraint" && built.cardinality) {
    if (candidate === null || candidate.length !== built.cardinality.inputs.length) {
      candidate = exampleCandidate(built.cardinality);
    }
  } else {
    candidate = null;
  }
  keepFocus(() => {
    renderPipeline();
    renderInstance();
    renderSolvers();
    renderTrace();
  });
}

function renderAll(): void {
  renderPipeline();
  renderInstance();
  renderEncodings();
  renderFormula();
  renderSolvers();
  renderTrace();
}

function renderScenarios(): void {
  clear(scenariosNode);
  for (const item of SCENARIO_LIST) {
    scenariosNode.appendChild(
      el("button", {
        type: "button",
        class: item.id === state.scenario ? "active" : "",
        "data-action": "scenario",
        "data-scenario": item.id,
        "data-focus-key": `scenario-${item.id}`,
        "aria-pressed": item.id === state.scenario ? "true" : "false",
        text: item.label,
      }),
    );
  }
}

function renderControls(): void {
  clear(controlsNode);
  const row = el("div", { class: "sat-control-row" });
  const add = (label: string, body: HTMLElement): void => {
    row.appendChild(field(label, body));
  };

  if (state.scenario === "constraint") {
    add(
      "Переменных",
      numberSelect([2, 3, 4, 5, 6, 7, 8, 9, 10], state.constraint.n, "constraint-n", "Число переменных"),
    );
    add("Ограничение", choiceSelect(KINDS, state.constraint.kind, "constraint-kind", "Тип ограничения"));
    if (["at-most-k", "at-least-k", "exactly-k"].includes(state.constraint.kind)) {
      add(
        "k",
        numberSelect(
          Array.from({ length: state.constraint.n + 1 }, (_, index) => index),
          state.constraint.k,
          "constraint-k",
          "Граница k",
        ),
      );
    } else {
      add("k", el("span", { class: "sat-static", text: "1" }));
    }
  } else if (state.scenario === "pigeon") {
    add("Голубей", numberSelect([2, 3, 4], state.pigeon.pigeons, "pigeon-p", "Число голубей"));
    add("Нор", numberSelect([2, 3], state.pigeon.holes, "pigeon-h", "Число нор"));
  } else if (state.scenario === "color") {
    add(
      "Граф",
      choiceSelect(
        COLOR_PRESETS.map((preset) => [preset.id, preset.label]),
        state.color.preset,
        "color-preset",
        "Граф",
      ),
    );
    add("Цветов", numberSelect([2, 3, 4, 5], state.color.colors, "color-colors", "Число цветов"));
  } else if (state.scenario === "queens") {
    add("Ферзей", numberSelect([2, 3, 4, 5, 6], state.queens.n, "queen-n", "Число ферзей"));
  } else {
    add("Переменных", numberSelect([5, 6, 7, 8, 9, 10, 11, 12], state.random.n, "random-n", "Число переменных"));
    add("Клауз", numberSelect([6, 8, 10, 12, 16, 20, 24, 30, 40], state.random.m, "random-m", "Число клауз"));
    row.appendChild(
      el("div", { class: "field" }, [
        el("span", { class: "field-label", text: "Seed" }),
        el("button", {
          type: "button",
          class: "ghost",
          "data-action": "random-seed",
          "data-focus-key": "random-seed",
          text: "Новый экземпляр",
        }),
      ]),
    );
  }

  controlsNode.appendChild(row);
  const hints: Record<Scenario, string> = {
    constraint: "Кодировка выбирается карточками в панели «Кодировка»; входной набор при этом не меняется.",
    pigeon: "Голубей больше, чем нор, — UNSAT по принципу Дирихле. DPLL это докажет, WalkSAT — нет.",
    color: "C5 не 2-раскрашивается; K4 требует четырёх цветов; Петерсен 3-раскрашиваем.",
    queens: "Строки и столбцы — exactly-one, диагонали — at-most-one. Для n = 2, 3 решения нет.",
    random: "m / n задаёт плотность 3-SAT. WalkSAT ищет модель локально и не доказывает UNSAT.",
  };
  controlsNode.appendChild(el("p", { class: "hint", text: hints[state.scenario] }));
}

function pipeStage(label: string, value: string, stateClass: string): HTMLElement {
  const card = el("div", { class: `sat-pipe-stage ${stateClass}`, role: "listitem" });
  card.appendChild(el("span", { class: "sat-pipe-kicker", text: label }));
  card.appendChild(el("b", { class: "sat-pipe-value", text: value }));
  return card;
}

function renderPipeline(): void {
  clear(pipelineNode);
  if (!current) return;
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
        ? `SAT · ${w.stats.flips} ${plural(w.stats.flips, "флип", "флипа", "флипов")} · ${formatMs(w.elapsed)}`
        : `не нашёл · ${w.stats.flips} ${plural(w.stats.flips, "флип", "флипа", "флипов")}`;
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

  const stages: Array<[string, string, string]> = [
    ["Инстанс", current.label, "done"],
    [
      "CNF",
      `${current.formula.vars.length} пер. · ${current.formula.clauses.length} ${plural(
        current.formula.clauses.length,
        "клауза",
        "клаузы",
        "клауз",
      )}`,
      "done",
    ],
    ["DPLL", dpllValue, dpllState],
    ["WalkSAT", walkValue, walkState],
    ["Модель", modelValue, modelState],
  ];
  stages.forEach(([label, value, stateClass], index) => {
    if (index) pipelineNode.appendChild(el("span", { class: "sat-pipe-arrow", "aria-hidden": "true", text: "→" }));
    pipelineNode.appendChild(pipeStage(label, value, stateClass));
  });
}

function callout(text: string, kind: "ok" | "bad" | "warn" | "" = ""): HTMLElement {
  return el("div", { class: `callout ${kind}`.trim(), text });
}

function renderInstance(): void {
  clear(instanceNode);
  if (!current) return;
  const model = dpll?.model ?? walksat?.model ?? null;
  const head = el("div", { class: "sat-instance-head" }, [
    el("b", { text: current.label }),
    el("span", { class: "sat-pill", text: scenarioLabel(current.scenario) }),
  ]);
  instanceNode.appendChild(head);

  if (current.scenario === "constraint" && current.cardinality) {
    const built = current.cardinality;
    const bits = candidate ?? new Array(built.inputs.length).fill(false);
    const count = bits.filter(Boolean).length;
    const satisfied = built.isSatisfied(bits);
    const bitsRow = el("div", { class: "sat-bits", role: "group", "aria-label": "Входные переменные" });
    bits.forEach((on, index) => {
      const button = el("button", {
        type: "button",
        class: `sat-bit${on ? " is-on" : ""}`,
        "data-action": "bit",
        "data-index": String(index),
        "data-focus-key": `bit-${index}`,
        "aria-pressed": on ? "true" : "false",
        "aria-label": `x${index + 1}: ${on ? "1" : "0"}`,
      });
      button.appendChild(el("span", { class: "sat-bit-name", text: `x${subscript(index + 1)}` }));
      button.appendChild(el("span", { class: "sat-bit-value", text: on ? "1" : "0" }));
      bitsRow.appendChild(button);
    });
    instanceNode.appendChild(bitsRow);
    instanceNode.appendChild(
      el("p", { class: "hint", text: "Клик по биту меняет кандидат; формула и солверы не перезапускаются." }),
    );

    const meter = el("div", { class: "sat-meter", role: "img", "aria-label": `Выбрано ${count} из ${bits.length}` });
    const fill = el("i", { class: "sat-meter-fill" });
    fill.style.width = `${(count / bits.length) * 100}%`;
    meter.appendChild(fill);
    const threshold = built.atMostBound ?? built.atLeastBound;
    if (threshold !== null) {
      const mark = el("span", { class: "sat-meter-threshold" });
      mark.style.left = `${(threshold / bits.length) * 100}%`;
      meter.appendChild(mark);
    }
    instanceNode.appendChild(meter);

    const meta = el("div", { class: "sat-bit-meta" }, [
      el("span", {
        text:
          built.kind === "at-least-1"
            ? constraintLabel(built.kind)
            : `${constraintLabel(built.kind)} · ${encodingLabel(built.encoding)}`,
      }),
      el("span", { class: "sat-bit-count", text: `${count} / ${bits.length}` }),
    ]);
    instanceNode.appendChild(meta);
    instanceNode.appendChild(
      callout(
        satisfied
          ? `Кандидат удовлетворяет ограничению: ${count} ${plural(count, "единица", "единицы", "единиц")}.`
          : `Кандидат нарушает ограничение: ${count} ${plural(count, "единица", "единицы", "единиц")}.`,
        satisfied ? "ok" : "bad",
      ),
    );

    if (dpll?.model) {
      const modelBits = built.decode(dpll.model).bits;
      const manual = candidate !== null && modelBits.some((bit, index) => bit !== candidate?.[index]);
      instanceNode.appendChild(
        el("div", { class: "sat-instance-actions" }, [
          el("span", { class: "sat-muted", text: manual ? "пример кандидата" : "модель DPLL" }),
          el("button", {
            type: "button",
            class: "ghost",
            "data-action": "take-model",
            "data-focus-key": "take-model",
            text: "Взять модель DPLL",
          }),
        ]),
      );
    }
    return;
  }

  if (current.scenario === "pigeon" && current.pigeon) {
    const decoded = model ? current.pigeon.decode(model) : null;
    const grid = el("div", { class: "sat-pigeon" });
    grid.style.gridTemplateColumns = `34px repeat(${current.pigeon.holes}, 1fr)`;
    grid.appendChild(el("span", { class: "sat-pigeon-head", text: "" }));
    for (let h = 0; h < current.pigeon.holes; h++) {
      grid.appendChild(el("span", { class: "sat-pigeon-head", text: `h${h + 1}` }));
    }
    for (let p = 0; p < current.pigeon.pigeons; p++) {
      grid.appendChild(el("span", { class: "sat-pigeon-head", text: `p${p + 1}` }));
      for (let h = 0; h < current.pigeon.holes; h++) {
        const on = decoded?.[p]?.[h] ?? false;
        grid.appendChild(el("span", { class: `sat-pigeon-cell${on ? " is-on" : ""}`, text: on ? "●" : "" }));
      }
    }
    instanceNode.appendChild(grid);
    const reason = current.pigeon.unsatReason();
    if (reason) instanceNode.appendChild(callout(reason, dpll && !dpll.model && !dpll.stats.limitHit ? "bad" : "warn"));
    return;
  }

  if (current.scenario === "color" && current.coloring) {
    const preset = colorPreset();
    const colors = model ? current.coloring.decode(model) : null;
    const visual = renderGraph(preset, colors);
    instanceNode.appendChild(visual);
    if (colors) {
      const legend = el("div", { class: "sat-legend" });
      for (let c = 0; c < state.color.colors; c++) {
        const item = el("span", { class: "sat-legend-item" });
        item.appendChild(el("i", { class: `sat-dot term-${c % 12}` }));
        item.appendChild(el("span", { text: `цвет ${c + 1}` }));
        legend.appendChild(item);
      }
      instanceNode.appendChild(legend);
    }
    const reason = current.coloring.unsatReason();
    if (reason) instanceNode.appendChild(callout(reason, dpll && !dpll.model && !dpll.stats.limitHit ? "bad" : "warn"));
    return;
  }

  if (current.scenario === "queens" && current.queens) {
    const board = model ? current.queens.decode(model) : null;
    const grid = el("div", { class: "sat-board" });
    grid.style.gridTemplateColumns = `repeat(${current.queens.n}, 1fr)`;
    for (let r = 0; r < current.queens.n; r++) {
      for (let c = 0; c < current.queens.n; c++) {
        const on = board?.[r]?.[c] ?? false;
        const cell = el("span", {
          class: `sat-board-cell${(r + c) % 2 ? " is-dark" : ""}${on ? " is-queen" : ""}`,
          text: on ? "♛" : "",
        });
        grid.appendChild(cell);
      }
    }
    instanceNode.appendChild(grid);
    const reason = current.queens.unsatReason();
    if (reason) instanceNode.appendChild(callout(reason, dpll && !dpll.model && !dpll.stats.limitHit ? "bad" : "warn"));
    return;
  }

  if (current.scenario === "random" && current.random) {
    const bits = model ? current.random.decode(model) : null;
    const density = current.random.m / current.random.n;
    const bar = el("div", { class: "sat-density" });
    const fill = el("i", { class: "sat-density-fill" });
    fill.style.width = `${Math.min(100, (density / 8) * 100)}%`;
    bar.appendChild(fill);
    instanceNode.appendChild(bar);
    instanceNode.appendChild(
      el("div", { class: "sat-bit-meta" }, [
        el("span", { text: "плотность m / n" }),
        el("span", { class: "sat-bit-count", text: density.toFixed(2) }),
      ]),
    );
    if (bits) {
      const row = el("div", { class: "sat-bits sat-bits-static" });
      bits.forEach((on, index) => {
        row.appendChild(
          el(
            "span",
            {
              class: `sat-bit${on ? " is-on" : ""}`,
              "aria-label": `x${index + 1}: ${on ? "1" : "0"}`,
            },
            [
              el("span", { class: "sat-bit-name", text: `x${subscript(index + 1)}` }),
              el("span", { class: "sat-bit-value", text: on ? "1" : "0" }),
            ],
          ),
        );
      });
      instanceNode.appendChild(row);
    }
    return;
  }
}

function renderGraph(preset: ColorPreset, colors: number[] | null): HTMLElement {
  const width = 320;
  const height = 250;
  const root = svg("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "sat-graph",
    role: "img",
    "aria-label": `Граф ${preset.label}`,
  });
  const points = Array.from({ length: preset.n }, (_, index) => {
    const angle = -Math.PI / 2 + (index / preset.n) * Math.PI * 2;
    return { x: 160 + Math.cos(angle) * 94, y: 120 + Math.sin(angle) * 86 };
  });
  for (const [u, v] of preset.edges) {
    root.appendChild(
      svg("line", { x1: points[u].x, y1: points[u].y, x2: points[v].x, y2: points[v].y, class: "sat-graph-edge" }),
    );
  }
  points.forEach((point, vertex) => {
    root.appendChild(
      svg("circle", {
        cx: point.x,
        cy: point.y,
        r: preset.n > 8 ? 12 : 16,
        class: `sat-graph-node${colors ? ` term-${colors[vertex] % 12} is-colored` : ""}`,
      }),
    );
    root.appendChild(
      svg(
        "text",
        {
          x: point.x,
          y: point.y + 4,
          class: `sat-graph-label${colors ? " is-colored" : ""}`,
          "text-anchor": "middle",
        },
        String(vertex + 1),
      ),
    );
  });
  return el("div", { class: "sat-graph-wrap" }, root);
}

function renderEncodings(): void {
  clear(encodingsNode);
  if (!current) return;
  if (current.scenario === "random") {
    encodingsNode.appendChild(
      el("p", {
        class: "sat-empty",
        text: "Случайная 3-SAT: кардинальность не используется, CNF состоит только из клауз.",
      }),
    );
    return;
  }

  if (current.scenario === "constraint" && current.cardinality && current.cardinality.kind === "at-least-1") {
    const alo = encodingCard(
      "ALO",
      "один дизъюнкт: хотя бы один входной литерал",
      current.formula.vars.length,
      current.formula.clauses.length,
      0,
      true,
    );
    alo.disabled = true;
    alo.dataset.focusKey = "encoding-alo";
    encodingsNode.appendChild(alo);
    return;
  }

  const max = Math.max(1, ...current.comparison.map((item) => item.clauses));
  const grid = el("div", { class: "sat-encoding-grid" });
  for (const item of current.comparison) {
    const info = CARDINALITY_ENCODINGS.find((entry) => entry.id === item.encoding);
    const active = item.encoding === state.encoding;
    const card = encodingCard(
      info?.label ?? item.encoding,
      info?.short ?? "",
      item.vars,
      item.clauses,
      item.aux,
      active,
      Math.max(5, (item.clauses / max) * 100),
    );
    card.dataset.action = "encoding";
    card.dataset.encoding = item.encoding;
    card.dataset.focusKey = `encoding-${item.encoding}`;
    card.disabled = false;
    grid.appendChild(card);
  }
  encodingsNode.appendChild(grid);
}

function encodingCard(
  label: string,
  short: string,
  vars: number,
  clauses: number,
  aux: number,
  active: boolean,
  bar = 100,
): HTMLButtonElement {
  const button = el("button", {
    type: "button",
    class: `sat-enc-card${active ? " active" : ""}`,
    "aria-pressed": active ? "true" : "false",
  });
  const head = el("span", { class: "sat-enc-head" }, [
    el("b", { text: label }),
    el("span", { class: "sat-enc-aux", text: `${aux} aux` }),
  ]);
  const stats = el("span", { class: "sat-enc-stats" }, [
    el("span", { text: `${vars} пер.` }),
    el("span", { text: `${clauses} ${plural(clauses, "клауза", "клаузы", "клауз")}` }),
  ]);
  const barNode = el("span", { class: "sat-enc-bar" });
  const fill = el("i");
  fill.style.width = `${bar}%`;
  barNode.appendChild(fill);
  button.append(head, el("span", { class: "sat-enc-short", text: short }), stats, barNode);
  return button;
}

function renderFormula(): void {
  clear(formulaNode);
  if (!current) return;
  const formula = current.formula;
  const aux = formula.vars.length - current.inputCount;
  const head = el("div", { class: "sat-formula-head" }, [
    el("b", { text: "CNF" }),
    el("span", {
      text: `${formula.vars.length} ${plural(formula.vars.length, "переменная", "переменные", "переменных")}`,
    }),
    el("span", { text: `${formula.clauses.length} ${plural(formula.clauses.length, "клауза", "клаузы", "клауз")}` }),
    el("span", { class: "sat-muted", text: `${aux} aux` }),
  ]);
  formulaNode.appendChild(head);

  const groups = formula.groups.filter((group) => formula.clauses.some((clause) => clause.group === group.key));
  const list = el("div", { class: "sat-groups" });
  groups.forEach((group, groupIndex) => {
    const clauses = formula.clauses.filter((clause) => clause.group === group.key);
    const card = el("div", { class: `sat-group term-${groupIndex % 12}` });
    const groupHead = el("div", { class: "sat-group-head" }, [
      el("b", { text: group.title }),
      el("span", { class: "sat-count", text: String(clauses.length) }),
    ]);
    card.appendChild(groupHead);
    card.appendChild(el("p", { class: "sat-group-rule", text: group.rule }));
    const chips = el("div", { class: "sat-clauses" });
    clauses.slice(0, 8).forEach((clause) => {
      const chip = el("span", { class: "sat-clause" });
      chip.appendChild(math(clauseTex(formula, clause)));
      chips.appendChild(chip);
    });
    if (clauses.length > 8) chips.appendChild(el("span", { class: "sat-more", text: `+${clauses.length - 8}` }));
    card.appendChild(chips);
    list.appendChild(card);
  });
  formulaNode.appendChild(list);

  const lines = [`p cnf ${formula.vars.length} ${formula.clauses.length}`];
  for (const clause of formula.clauses) lines.push(`${clause.lits.join(" ")} 0`);
  const details = el("details", { class: "sat-raw" });
  details.appendChild(el("summary", { text: "DIMACS" }));
  details.appendChild(el("pre", { text: lines.slice(0, 260).join("\n") + (lines.length > 260 ? "\n..." : "") }));
  formulaNode.appendChild(details);
}

function renderSolvers(): void {
  clear(solversNode);
  if (!current) return;
  const toolbar = el("div", { class: "sat-solver-toolbar" }, [
    el("button", {
      type: "button",
      class: "active",
      "data-action": "run",
      "data-focus-key": "run",
      text: "Решить заново",
    }),
    el("button", {
      type: "button",
      class: "ghost",
      "data-action": "walk-seed",
      "data-focus-key": "walk-seed",
      text: "Новый WalkSAT seed",
    }),
  ]);
  solversNode.appendChild(toolbar);

  const grid = el("div", { class: "sat-solver-grid" });
  grid.appendChild(solverCard("dpll", dpll));
  grid.appendChild(solverCard("walksat", walksat));
  solversNode.appendChild(grid);

  const verdict = el("div", { class: "sat-verdict" });
  if (solving) {
    verdict.appendChild(callout("Идёт поиск: DPLL и WalkSAT запускаются на текущей формуле.", "warn"));
  } else if (!dpll) {
    verdict.appendChild(callout("Результата пока нет.", ""));
  } else if (dpll.model) {
    const verified = modelSatisfies(current.formula, dpll.model);
    verdict.appendChild(
      callout(
        verified
          ? `SAT. Модель DPLL проверена на всех клаузах (${current.formula.clauses.length}).`
          : "SAT, но модель не прошла проверку клауз — это ошибка декодера.",
        verified ? "ok" : "bad",
      ),
    );
    if (walksat?.model) verdict.appendChild(el("p", { class: "hint", text: "WalkSAT тоже нашёл модель." }));
  } else if (dpll.stats.limitHit) {
    verdict.appendChild(
      callout(
        walksat?.model
          ? "DPLL упёрся в лимит, но WalkSAT нашёл модель. Это SAT; DPLL не завершил поиск."
          : "DPLL упёрся в лимит, WalkSAT модель не нашёл. Это не доказательство UNSAT.",
        "warn",
      ),
    );
  } else {
    const reason = current.unsatReason();
    verdict.appendChild(callout(reason ? `UNSAT. ${reason}` : "UNSAT. DPLL закрыл все ветки поиска.", "bad"));
    verdict.appendChild(
      el("p", { class: "hint", text: "WalkSAT неполон: он не нашёл модель, но это не доказательство невыполнимости." }),
    );
  }
  solversNode.appendChild(verdict);
}

function solverCard(kind: "dpll" | "walksat", result: DpllResult | WalkSatResult | null): HTMLElement {
  const isDpll = kind === "dpll";
  const title = isDpll ? "DPLL" : "WalkSAT";
  const status = solving
    ? { text: "поиск...", cls: "warn" }
    : !result
      ? { text: "ждёт", cls: "" }
      : isDpll && "model" in result
        ? result.model
          ? { text: "SAT", cls: "ok" }
          : result.stats.limitHit
            ? { text: "лимит", cls: "warn" }
            : { text: "UNSAT", cls: "bad" }
        : "model" in result && result.model
          ? { text: "SAT", cls: "ok" }
          : { text: "не нашёл", cls: "warn" };

  const card = el("div", { class: `sat-solver ${kind}` });
  const head = el("div", { class: "sat-solver-head" }, [
    el("b", { text: title }),
    el("span", { class: `sat-pill ${status.cls}`, text: status.text }),
  ]);
  card.appendChild(head);
  card.appendChild(
    el("p", {
      class: "sat-solver-note",
      text: isDpll ? "полный поиск · UNSAT — доказательство" : "локальный поиск · не доказывает UNSAT",
    }),
  );

  const metrics = el("div", { class: "sat-solver-metrics" });
  if (isDpll && result) {
    const stats = (result as DpllResult).stats;
    metrics.append(
      metric("узлов", String(stats.nodes)),
      metric("ветвлений", String(stats.decisions)),
      metric("пропагаций", String(stats.propagations)),
      metric("конфликтов", String(stats.conflicts)),
      metric("время", formatMs(result.elapsed)),
    );
  } else if (!isDpll && result) {
    const stats = (result as WalkSatResult).stats;
    metrics.append(
      metric("флипов", String(stats.flips)),
      metric("рестартов", String(stats.restarts)),
      metric("минимум", String(stats.best)),
      metric("время", formatMs(result.elapsed)),
    );
  } else {
    metrics.append(metric("состояние", "—"));
  }
  card.appendChild(metrics);

  if (!isDpll) {
    const spark = sparkline(result && "history" in result ? result.history : []);
    card.appendChild(spark);
  }
  return card;
}

function metric(label: string, value: string): HTMLElement {
  return el("div", { class: "sat-metric" }, [
    el("span", { class: "sat-metric-k", text: label }),
    el("b", { class: "sat-metric-v", text: value }),
  ]);
}

function sparkline(history: number[]): HTMLElement {
  const wrap = el("div", { class: "sat-spark-wrap" });
  const width = 260;
  const height = 60;
  const root = svg("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "sat-spark",
    role: "img",
    "aria-label": "Неудовлетворённые клаузы по флипам",
  });
  wrap.appendChild(root);
  if (!history.length) {
    root.appendChild(
      svg("text", { x: width / 2, y: height / 2 + 4, class: "sat-spark-empty", "text-anchor": "middle" }, "нет данных"),
    );
    return wrap;
  }
  const step = Math.max(1, Math.ceil(history.length / 240));
  const points: string[] = [];
  const max = Math.max(1, ...history);
  for (let i = 0; i < history.length; i += step) {
    const x = (i / Math.max(1, history.length - 1)) * width;
    const y = height - (history[i] / max) * (height - 8) - 4;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  root.appendChild(svg("polyline", { points: points.join(" "), class: "sat-spark-line" }));
  wrap.appendChild(
    el("p", {
      class: "sat-spark-label",
      text: `неудовлетворённых клауз: минимум ${Math.min(...history)} · ${history.length} ${plural(history.length, "шаг", "шага", "шагов")}`,
    }),
  );
  return wrap;
}

function renderTrace(): void {
  clear(traceNode);
  clear(walkTraceNode);
  if (!dpll) {
    traceNode.appendChild(el("p", { class: "hint", text: "Трасса появится после решения." }));
  } else {
    const summary = el("p", { class: "sat-trace-summary" }, [
      el("span", { text: `${dpll.trace.length} ${plural(dpll.trace.length, "шаг", "шага", "шагов")}` }),
      dpll.traceTruncated ? el("span", { text: "показаны первые 360" }) : null,
    ]);
    traceNode.appendChild(summary);
    const list = el("div", { class: "sat-trace-list" });
    for (const step of dpll.trace) {
      const row = el("div", { class: `sat-trace-item ${step.type}` });
      row.appendChild(el("span", { class: "sat-trace-level", text: String(step.level) }));
      row.appendChild(el("span", { class: "sat-trace-type", text: traceType(step.type) }));
      row.appendChild(el("span", { class: "sat-trace-text", text: step.text }));
      list.appendChild(row);
    }
    traceNode.appendChild(list);
  }
  renderWalkTrace();
}

function renderWalkTrace(): void {
  if (!walksat || !current) {
    walkTraceNode.appendChild(el("p", { class: "hint", text: "Трасса WalkSAT появится после решения." }));
    return;
  }
  const formula = current.formula;
  const summary = el("p", { class: "sat-trace-summary" }, [
    el("span", { text: `${walksat.stats.flips} ${plural(walksat.stats.flips, "флип", "флипа", "флипов")}` }),
    el("span", {
      text: `${walksat.stats.restarts} ${plural(walksat.stats.restarts, "рестарт", "рестарта", "рестартов")}`,
    }),
    el("span", { text: `лучшее: ${walksat.stats.best}` }),
  ]);
  walkTraceNode.appendChild(summary);
  if (!walksat.trace.length) {
    walkTraceNode.appendChild(el("p", { class: "hint", text: "Стартовое назначение уже удовлетворяло формуле." }));
    return;
  }
  const list = el("div", { class: "sat-trace-list" });
  for (const step of walksat.trace) {
    const row = el("div", { class: "sat-trace-item walksat-step" });
    row.appendChild(el("span", { class: "sat-trace-level", text: String(step.flip) }));
    row.appendChild(
      el("span", { class: "sat-trace-type", text: step.reason === "random" ? "флип · random" : "флип · break" }),
    );
    const clause = step.clause.map((lit) => literalText(formula, lit)).join(" ∨ ");
    const breakText = step.reason === "break" && step.breakCount !== undefined ? `; break ${step.breakCount}` : "";
    const text = `${clause} → ${literalText(formula, step.literal)}; U ${step.before} → ${step.after}${breakText}`;
    row.appendChild(el("span", { class: "sat-trace-text", text }));
    list.appendChild(row);
  }
  walkTraceNode.appendChild(list);
  if (walksat.trace.length < walksat.stats.flips) {
    walkTraceNode.appendChild(el("p", { class: "hint", text: `показаны первые ${walksat.trace.length} флипов` }));
  }
}

function traceType(type: string): string {
  if (type === "decision") return "ветвление";
  if (type === "prop") return "пропагация";
  if (type === "conflict") return "конфликт";
  if (type === "backtrack") return "откат";
  return "SAT";
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

mainNode.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLElement>("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "scenario") {
    const next = button.dataset.scenario as Scenario | undefined;
    if (!next || next === state.scenario) return;
    state.scenario = next;
    candidate = null;
    rebuild();
  } else if (action === "encoding") {
    const encoding = button.dataset.encoding as CardinalityEncoding | undefined;
    if (!encoding) return;
    state.encoding = encoding;
    rebuild(true);
  } else if (action === "bit") {
    if (state.scenario !== "constraint" || !current?.cardinality) return;
    const index = Number(button.dataset.index);
    const bits = candidate ?? new Array(current.cardinality.inputs.length).fill(false);
    bits[index] = !bits[index];
    candidate = bits.slice();
    keepFocus(renderInstance);
  } else if (action === "run") {
    rerun();
  } else if (action === "walk-seed") {
    state.walkSeed = (state.walkSeed * 1664525 + 1013904223) >>> 0;
    rerun();
  } else if (action === "random-seed") {
    state.random.seed = (state.random.seed * 1664525 + 1013904223) >>> 0;
    rebuild();
  } else if (action === "take-model") {
    if (dpll?.model && current?.cardinality) {
      candidate = current.cardinality.decode(dpll.model).bits;
      keepFocus(renderInstance);
    }
  }
});

controlsNode.addEventListener("change", (event) => {
  if (!(event.target instanceof HTMLSelectElement)) return;
  const fieldName = event.target.dataset.field;
  if (!fieldName) return;
  const value = Number(event.target.value);
  if (fieldName === "constraint-n") {
    state.constraint.n = clamp(value, 2, 10);
    state.constraint.k = clamp(state.constraint.k, 0, state.constraint.n);
  } else if (fieldName === "constraint-kind") {
    state.constraint.kind = event.target.value as ConstraintKind;
    state.constraint.k = state.constraint.kind.endsWith("-1") ? 1 : clamp(state.constraint.k, 0, state.constraint.n);
  } else if (fieldName === "constraint-k") {
    state.constraint.k = clamp(value, 0, state.constraint.n);
  } else if (fieldName === "pigeon-p") {
    state.pigeon.pigeons = value;
  } else if (fieldName === "pigeon-h") {
    state.pigeon.holes = value;
  } else if (fieldName === "color-preset") {
    state.color.preset = event.target.value;
  } else if (fieldName === "color-colors") {
    state.color.colors = value;
  } else if (fieldName === "queen-n") {
    state.queens.n = value;
  } else if (fieldName === "random-n") {
    state.random.n = value;
  } else if (fieldName === "random-m") {
    state.random.m = value;
  }
  rebuild();
});

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    rerun();
  }
});

renderScenarios();
rebuild();
