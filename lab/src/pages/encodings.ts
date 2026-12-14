/* Encoding lab: a scenario rail over six NP problems, one CNF pipeline. */

import { clear, el, keepFocus, must, status, svg } from "../core/dom";
import { math } from "../core/math";
import { type DfaInput, type DfaWitness, dfaPresets, encodeDfa, normalizeWord } from "../domain/encoding/automaton";
import {
  type CircuitInput,
  type CircuitWitness,
  circuitPresets,
  encodeCircuit,
  GATE_TYPES,
  type GateType,
} from "../domain/encoding/circuit";
import { type Formula, type SolveResult, solve } from "../domain/encoding/cnf";
import { type ColorInput, type ColorWitness, colorPresets, encodeColoring } from "../domain/encoding/color";
import { encodeGraph, type GraphInput, type GraphWitness, graphPresets } from "../domain/encoding/graph";
import { type Edge, edgeKey, graphical, mantelBound } from "../domain/encoding/graph-utils";
import { encodeHamilton, type HamiltonInput, type HamiltonWitness, hamiltonPresets } from "../domain/encoding/hamilton";
import { encodeTree, type TreeInput, type TreeWitness, treePresets } from "../domain/encoding/tree";
import type { Built } from "../domain/encoding/types";

type Mode = "color" | "hamilton" | "automaton" | "tree" | "circuit" | "graph";
type GraphView = "circle" | "canon";

interface Scenario {
  id: Mode;
  label: string;
  title: string;
  problem: string;
  witness: string;
  correctness: string;
  complexity: string;
  context: string;
}

const SCENARIOS: Scenario[] = [
  {
    id: "color",
    label: "Раскраска",
    title: "Раскраска графа",
    problem:
      "Дано: граф $G = (V, E)$ и число $k$. Требуется: отображение $c: V \\to {1, \\dots, k}$, при котором $c(u) \\ne c(v)$ для каждого ребра $uv \\in E$.",
    witness: "Свидетель — вектор цветов $c(v)$. Переменная $x(v, c)$ означает, что вершина $v$ получает цвет $c$.",
    correctness:
      "Формула $\\varphi(G, k)$ содержит $k$ переменных $x(v, 1), \\dots, x(v, k)$ на каждую вершину, из которых ровно один литерал истинен, и клаузы $\\neg x(u, c) \\lor \\neg x(v, c)$ на каждое ребро. Модель $\\varphi$ — это в точности $k$-раскраска: ограничения «ровно один цвет» и «концы ребра различаются» проверяются локально и независимо.",
    complexity: "Переменных $nk$, клауз $n(1 + C(k, 2)) + mk$. Кодировка полиномиальна по $n$, $m$ и $k$.",
    context:
      "$k$-раскраска — одна из 21 NP-полных задач Карпа (1972). Типичные приложения: распределение регистров, составление расписаний и проверка конфликтов. При $k = 2$ задача совпадает с проверкой двудольности и решается за линейное время.",
  },
  {
    id: "hamilton",
    label: "Цикл",
    title: "Гамильтонов цикл",
    problem:
      "Дано: граф $G = (V, E)$, $|V| = n$. Требуется: циклическая перестановка $v_0, \\dots, v_{n-1}$ всех вершин, в которой $v_i v_{i+1} \\in E$ для всех $i$ (индексы по модулю $n$).",
    witness: "Свидетель — перестановка мест $p(v, i)$: вершина $v$ стоит на позиции $i$.",
    correctness:
      "Ограничения «ровно одно место на вершину» и «ровно одна вершина на место» задают перестановку. Клаузы смежности запрещают несмежные пары на соседних позициях; закрепление $v_0$ на позиции $0$ убирает поворот цикла. Модель — гамильтонов цикл.",
    complexity: "Переменных $n^2$, клауз $O(n^3)$: по одной на каждую несмежную пару и позицию.",
    context:
      "Гамильтонов цикл — классическая NP-полная задача из списка Карпа; она возникает в маршрутизации, сборке генома и планировании обходов. Для графа Петерсена формула невыполнима, хотя необходимые локальные условия (связность, степень не меньше 2, отсутствие мостов) выполнены.",
  },
  {
    id: "automaton",
    label: "Автомат",
    title: "Синтез ДКА по словарю",
    problem:
      "Дано: конечный словарь $D \\subset {a, b}^* \\times {0, 1}$ и число $k$. Требуется: ДКА с не более $k$ состояниями, который на каждом слове $w$ из словаря $D$ даёт ответ, совпадающий с меткой: $w$ принимается тогда и только тогда, когда $(w, 1) \\in D$.",
    witness:
      "Свидетель — таблица переходов $\\delta: Q \\times {a, b} \\to Q$, стартовое состояние $q_0$ и множество принимающих состояний $F \\subseteq Q$.",
    correctness:
      "Переменные $t(q, c, p)$ задают детерминированный переход, трассы $r(w, i, q)$ разворачивают прогон каждого слова по таблице, финальные клаузы связывают последнее состояние с меткой слова. Модель — ДКА, согласованный со словарём; старт закреплён за $q_0$ без потери общности.",
    complexity:
      "Переменных $O(k^2 |\\Sigma| + |D| L k)$, клауз $O(k^3 |\\Sigma| + |D| L k^2)$, где $L$ — максимальная длина слова.",
    context:
      "Синтез автомата по примерам — ядро активного обучения (алгоритм $L^*$), проверки моделей и восстановления регулярных языков. SAT-кодировка ищет автомат при явном ограничении на число состояний; недостижимые состояния в модели допустимы, но уменьшают минимальность.",
  },
  {
    id: "tree",
    label: "Дерево",
    title: "Дерево решений",
    problem:
      "Дано: функция $f: {0, 1}^3 \\to {0, 1}$ и глубина $d$. Требуется: полное бинарное дерево глубины $d$, в каждом внутреннем узле — переменная, в листьях — $0$ или $1$, вычисляющее $f$.",
    witness: "Свидетель — переменная теста в каждом внутреннем узле и метка каждого листа.",
    correctness:
      "Переменные $sel(i, j)$ выбирают тест, $lab(l)$ — метку листа, $reach(r, i)$ отмечает путь набора $r$. Клаузы достижимости задают ровно один путь, листовые клаузы требуют $lab(l) = f(r)$; модель — дерево решений, вычисляющее $f$.",
    complexity: "Переменных $O(2^d)$, клауз $O(8 \\cdot 2^d)$; при $d = 3$ это 149 переменных и 492 клаузы.",
    context:
      "Деревья решений — базовый класс объяснимых моделей и инструмент нижних оценок: глубина задаёт число запросов к функции. Невыполнимость при малой $d$ доказывает, что функция требует большего числа тестов.",
  },
  {
    id: "circuit",
    label: "Схема",
    title: "Синтез схемы",
    problem:
      "Дано: функция $f: {0, 1}^3 \\to {0, 1}$ и бюджет $g$. Требуется: схема из не более $g$ вентилей AND, OR, XOR, NOT, вычисляющая $f$.",
    witness: "Свидетель — тип каждого вентиля и два входных провода; выход — последний вентиль.",
    correctness:
      "Переменные типа, выбора входов и значения провода на каждом наборе задают схему. Клаузы $eval$ вычисляют вентиль по таблице истинности, клаузы $output$ требуют совпадения выхода с $f$ на всех восьми наборах. Модель — корректная схема.",
    complexity:
      "Переменных $O(g(n + g))$, клауз $O(8g(n + g) + 8g)$; кодировка квадратична по $g$ при фиксированном $n$.",
    context:
      "Синтез схем по таблице истинности — обратная задача к анализу логических схем; он лежит в основе логического синтеза и эквивалентностной проверки. Ограничение на число вентилей делает задачу NP-трудной.",
  },
  {
    id: "graph",
    label: "Граф",
    title: "Граф по степеням",
    problem:
      "Дано: $n$, последовательность степеней $d_1, \\dots, d_n$ и признак «без треугольников». Требуется: простой граф на $n$ вершинах с данными степенями, не содержащий треугольников, если признак установлен.",
    witness: "Свидетель — матрица смежности $e(i, j)$ для $i < j$.",
    correctness:
      "Клаузы степени кодируют «хотя бы $d$» и «не больше $d$» через подмножества инцидентных рёбер; клаузы треугольника запрещают три ребра на одной тройке вершин. Модель — граф с заданными степенями; декодер проверяет степени и треугольники.",
    complexity:
      "Переменных $C(n, 2)$; для $n \\le 6$ клауз $O(n^3)$, в общем случае подмножества инцидентных рёбер дают до $O(n \\cdot 2^n)$ клауз.",
    context:
      "Реализация степенной последовательности — классическая задача Эрдёша–Галлая; запрет треугольников связан с теоремой Мантеля. SAT-кодировка позволяет искать граф с дополнительными локальными ограничениями и проверять неграфичность через сертификаты.",
  },
];

const modesNode = must<HTMLElement>("#modes");
const pipelineNode = must<HTMLElement>("#pipeline");
const questNode = must<HTMLElement>("#quest");
const theoryNode = must<HTMLElement>("#theory");
const presetNode = must<HTMLSelectElement>("#preset");
const editorNode = must<HTMLElement>("#editor");
const solveNode = must<HTMLButtonElement>("#solve");
const randomNode = must<HTMLButtonElement>("#random");
const verdictNode = must<HTMLElement>("#verdict");
const verdictPill = must<HTMLElement>("#verdict-pill");
const metricsNode = must<HTMLElement>("#metrics");
const solutionNode = must<HTMLElement>("#solution");
const formulaHead = must<HTMLElement>("#formula-head");
const groupsNode = must<HTMLElement>("#groups");
const rawNode = must<HTMLElement>("#raw");

let mode: Mode = "color";
let colorState: ColorInput = clone(colorPresets[0].input);
let hamiltonState: HamiltonInput = clone(hamiltonPresets[0].input);
let dfaState: DfaInput = clone(dfaPresets[0].input);
let treeState: TreeInput = clone(treePresets[0].input);
let circuitState: CircuitInput = clone(circuitPresets[0].input);
let graphState: GraphInput = clone(graphPresets[0].input);
let colorView: GraphView = "circle";
let hamiltonView: GraphView = "circle";
let treeRow = 0;
let dfaFilter: "all" | "accept" | "reject" = "all";
let dfaSort: "insert" | "alpha" | "length" = "insert";
let lastWitness: unknown = null;
let lastResult: SolveResult | null = null;
let lastElapsed = 0;
let lastAddedWord: number | null = null;
let lastMin: string | null = null;

const chosen: Record<Mode, string> = {
  color: colorPresets[0].id,
  hamilton: hamiltonPresets[0].id,
  automaton: dfaPresets[0].id,
  tree: treePresets[0].id,
  circuit: circuitPresets[0].id,
  graph: graphPresets[0].id,
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

function metaOf(id: Mode): Scenario {
  return SCENARIOS.find((item) => item.id === id) ?? SCENARIOS[0];
}

function option(value: string, label: string): HTMLOptionElement {
  const node = document.createElement("option");
  node.value = value;
  node.textContent = label;
  return node;
}

function setPill(text: string, kind: "ok" | "no" | "warn" | ""): void {
  verdictPill.className = "pill" + (kind ? " " + kind : "");
  verdictPill.textContent = text;
}

function scenarioLabel(): string {
  if (mode === "color")
    return `${colorState.n} ${plural(colorState.n, "вершина", "вершины", "вершин")} · ${colorState.k} ${plural(colorState.k, "цвет", "цвета", "цветов")}`;
  if (mode === "hamilton")
    return `${hamiltonState.n} ${plural(hamiltonState.n, "вершина", "вершины", "вершин")} · ${hamiltonState.edges.length} ${plural(hamiltonState.edges.length, "ребро", "ребра", "рёбер")}`;
  if (mode === "automaton")
    return `${dfaState.words.length} ${plural(dfaState.words.length, "слово", "слова", "слов")} · ${dfaState.k} сост.`;
  if (mode === "tree") return `3 переменные · глубина ${treeState.depth}`;
  if (mode === "circuit") return `3 переменные · ${circuitState.gates} вент.`;
  return `${graphState.n} ${plural(graphState.n, "вершина", "вершины", "вершин")} · ${graphState.triangleFree ? "без треугольников" : "степени"}`;
}

function witnessLabel(): string {
  if (!lastWitness) return "—";
  if (mode === "color") {
    const witness = lastWitness as ColorWitness;
    const colors = new Set(witness.colors).size;
    return `${colors} ${plural(colors, "цвет", "цвета", "цветов")}`;
  }
  if (mode === "hamilton") return `порядок из ${(lastWitness as HamiltonWitness).order.length}`;
  if (mode === "automaton") {
    const states = (lastWitness as DfaWitness).reachable.filter(Boolean).length;
    return `ДКА на ${states} ${plural(states, "состояние", "состояния", "состояний")}`;
  }
  if (mode === "tree") return `дерево глубины ${(lastWitness as TreeWitness).depth}`;
  if (mode === "circuit") {
    const gates = (lastWitness as CircuitWitness).gates.length;
    return `${gates} ${plural(gates, "вентиль", "вентиля", "вентилей")}`;
  }
  const edges = (lastWitness as GraphWitness).edges.length;
  return `${edges} ${plural(edges, "ребро", "ребра", "рёбер")}`;
}

function renderPipeline(formula: Formula | null): void {
  clear(pipelineNode);
  const result = lastResult;
  const elapsed = result ? ` · ${timeLabel(lastElapsed)}` : "";
  const stage3 = !result
    ? { value: "ждёт решения", state: "idle" }
    : result.stats.limitHit
      ? { value: `лимит · ${result.stats.nodes} уз.${elapsed}`, state: "warn" }
      : result.model
        ? { value: `SAT · ${result.stats.nodes} уз.${elapsed}`, state: "done" }
        : { value: `UNSAT · ${result.stats.conflicts} конфл.${elapsed}`, state: "fail" };
  const stage4 = !result
    ? { value: "—", state: "idle" }
    : result.model && lastWitness
      ? { value: witnessLabel(), state: "done" }
      : result.stats.limitHit
        ? { value: "—", state: "idle" }
        : { value: "нет", state: "fail" };
  const stages = [
    { label: "Задача", value: scenarioLabel(), state: "done" },
    {
      label: "CNF",
      value: formula ? `${formula.vars.length} перем. · ${formula.clauses.length} клауз` : "—",
      state: "done",
    },
    { label: "DPLL", ...stage3 },
    { label: "Свидетель", ...stage4 },
  ];
  stages.forEach((stage, index) => {
    if (index) pipelineNode.appendChild(el("span", { class: "enc-pipe-arrow", "aria-hidden": "true", text: "→" }));
    const card = el("div", { class: `enc-pipe-stage ${stage.state}`, role: "listitem" });
    card.appendChild(el("span", { class: "enc-pipe-kicker", text: stage.label }));
    card.appendChild(el("b", { class: "enc-pipe-value", text: stage.value }));
    pipelineNode.appendChild(card);
  });
}

function renderSolutionPlaceholder(): void {
  clear(solutionNode);
  const card = el("div", { class: "enc-placeholder" }, [
    el("b", { text: "Модель не построена" }),
    el("span", { text: "Запустите DPLL: декодер восстановит объект и проверит исходные ограничения." }),
  ]);
  solutionNode.appendChild(card);
}

function resetSolution(message = "Формула пересобрана. Нажмите «Решить»."): void {
  lastWitness = null;
  lastResult = null;
  lastElapsed = 0;
  lastMin = null;
  setPill("не решено", "");
  status(verdictNode, message, "");
  clear(metricsNode);
  renderSolutionPlaceholder();
  solveNode.classList.add("is-stale");
}

function markEdited(): void {
  chosen[mode] = "custom";
  presetNode.value = "custom";
  resetSolution();
  refreshFormula();
}

function timeLabel(elapsed: number): string {
  return elapsed < 1 ? "<1 мс" : elapsed < 10 ? `${elapsed.toFixed(1)} мс` : `${Math.round(elapsed)} мс`;
}

function metric(label: string, value: string): HTMLElement {
  return el("div", { class: "metric" }, [
    el("span", { class: "k", text: label }),
    el("span", { class: "v", text: value }),
  ]);
}

function renderMetrics(result: SolveResult, formula: Formula, elapsed: number): void {
  clear(metricsNode);
  metricsNode.appendChild(metric("переменных", String(formula.vars.length)));
  metricsNode.appendChild(metric("клауз", String(formula.clauses.length)));
  metricsNode.appendChild(metric("ветвлений", String(result.stats.decisions)));
  metricsNode.appendChild(metric("пропагаций", String(result.stats.propagations)));
  metricsNode.appendChild(metric("конфликтов", String(result.stats.conflicts)));
  metricsNode.appendChild(metric("узлов", String(result.stats.nodes)));
  metricsNode.appendChild(metric("время", timeLabel(elapsed)));
}

function renderModes(): void {
  clear(modesNode);
  for (const item of SCENARIOS) {
    const button = el("button", {
      type: "button",
      class: item.id === mode ? "active" : "",
      "data-mode": item.id,
      "aria-pressed": item.id === mode ? "true" : "false",
      text: item.label,
    });
    modesNode.appendChild(button);
  }
}

function renderQuest(): void {
  const info = metaOf(mode);
  clear(questNode);
  questNode.appendChild(el("span", { class: "enc-kicker", text: "Постановка" }));
  questNode.appendChild(el("h3", { text: info.title }));
  questNode.appendChild(richNode(info.problem, "enc-problem"));
  questNode.appendChild(richNode(info.witness, "enc-witness-def"));
}

type PresetOption = {
  id: string;
  label: string;
  input?: unknown;
};

function presetsFor(id: Mode): PresetOption[] {
  if (id === "color") return colorPresets;
  if (id === "hamilton") return hamiltonPresets;
  if (id === "automaton") return dfaPresets;
  if (id === "tree") return treePresets;
  if (id === "circuit") return circuitPresets;
  return graphPresets;
}

function renderPresets(): void {
  clear(presetNode);
  presetNode.appendChild(option("custom", "своя"));
  for (const item of presetsFor(mode)) {
    const input = item.input as { k?: number; depth?: number; gates?: number } | undefined;
    const reference =
      mode === "color" || mode === "automaton"
        ? input?.k
        : mode === "tree"
          ? input?.depth
          : mode === "circuit"
            ? input?.gates
            : undefined;
    const unit = mode === "color" || mode === "automaton" ? "k" : mode === "tree" ? "d" : "g";
    presetNode.appendChild(option(item.id, `${item.label}${reference === undefined ? "" : ` · ${unit}=${reference}`}`));
  }
  presetNode.value = chosen[mode];
}

function segmented(values: number[], active: number, param: string, labels?: string[]): HTMLElement {
  const names: Record<string, string> = {
    "color-k": "Цветов",
    "tree-depth": "Глубина",
    "circuit-gates": "Вентилей",
  };
  const wrap = el("div", { class: "segmented", role: "group", "aria-label": names[param] ?? param });
  values.forEach((value, index) => {
    const button = el("button", {
      type: "button",
      class: value === active ? "active" : "",
      "data-action": "param",
      "data-param": param,
      "data-value": String(value),
      "data-focus-key": `param-${param}-${value}`,
      "aria-pressed": value === active ? "true" : "false",
      text: labels ? labels[index] : String(value),
    });
    wrap.appendChild(button);
  });
  return wrap;
}

function numberSelect(values: number[], active: number, param: string, label: string): HTMLElement {
  const select = el("select", {
    "data-action": "param",
    "data-param": param,
    "data-focus-key": `param-${param}`,
    "aria-label": label,
  });
  for (const value of values) {
    const option = document.createElement("option");
    option.value = String(value);
    option.textContent = String(value);
    option.selected = value === active;
    select.appendChild(option);
  }
  select.value = String(active);
  return select;
}

function viewSegmented(active: GraphView, target: "color" | "hamilton"): HTMLElement {
  const wrap = el("div", { class: "segmented", role: "group", "aria-label": "Вид графа" });
  for (const [value, label] of [
    ["circle", "круг"],
    ["canon", "канон"],
  ] as const) {
    wrap.appendChild(
      el("button", {
        type: "button",
        class: value === active ? "active" : "",
        "data-action": "view",
        "data-view": value,
        "data-target": target,
        "data-focus-key": `view-${target}-${value}`,
        "aria-pressed": value === active ? "true" : "false",
        text: label,
      }),
    );
  }
  return wrap;
}

function field(label: string, body: HTMLElement): HTMLElement {
  return el("div", { class: "field" }, [el("span", { class: "field-label", text: label }), body]);
}

function stat(text: string, kind: "ok" | "warn" | "bad" | "" = ""): HTMLElement {
  return el("span", { class: "enc-stat" + (kind ? " " + kind : ""), text });
}

function statline(items: HTMLElement[]): HTMLElement {
  return el("div", { class: "enc-statline" }, items);
}

function edgeSet(edges: Edge[]): Set<string> {
  return new Set(edges.map(([u, v]) => edgeKey(u, v)));
}

function toggleEdge(edges: Edge[], u: number, v: number): Edge[] {
  const key = edgeKey(u, v);
  const index = edges.findIndex(([a, b]) => edgeKey(a, b) === key);
  if (index === -1) return [...edges, [Math.min(u, v), Math.max(u, v)]];
  return edges.filter((_, position) => position !== index);
}

function trimEdges(edges: Edge[], n: number): Edge[] {
  return edges.filter(([u, v]) => u < n && v < n);
}

function graphPreview(n: number, edges: Edge[], view: GraphView): HTMLElement {
  const root = svg("svg", { viewBox: "0 0 320 240", role: "img", "aria-label": "Граф задачи" });
  const points = graphPoints(n, view);
  for (const [u, v] of edges) drawGraphEdge(root, u, v, points, "enc-edge-line");
  const radius = nodeRadius(n, view, true);
  points.forEach((point, vertex) => {
    root.appendChild(svg("circle", { cx: point.x, cy: point.y, r: radius, class: "enc-node" }));
    const labelClass = "enc-node-label" + (view === "canon" && n === 10 ? " enc-node-label-sm" : "");
    root.appendChild(
      svg("text", { x: point.x, y: point.y + 5, class: labelClass, "text-anchor": "middle" }, String(vertex + 1)),
    );
  });
  return el("div", { class: "enc-draw enc-preview" }, root);
}

function edgeList(n: number, edges: Edge[]): HTMLElement {
  const present = edgeSet(edges);
  const list = el("div", { class: "enc-pairs" });
  for (let u = 0; u < n - 1; u++) {
    const row = el("div", { class: "enc-pair-row" });
    row.appendChild(el("span", { class: "enc-pair-head", text: String(u + 1) }));
    for (let v = u + 1; v < n; v++) {
      const on = present.has(edgeKey(u, v));
      row.appendChild(
        el("button", {
          type: "button",
          class: "enc-edge" + (on ? " on" : ""),
          "data-action": "edge",
          "data-u": String(u),
          "data-v": String(v),
          "data-focus-key": `edge-${u}-${v}`,
          "aria-pressed": on ? "true" : "false",
          "aria-label": `Ребро ${u + 1}–${v + 1}`,
          text: String(v + 1),
        }),
      );
    }
    list.appendChild(row);
  }
  return el("div", { class: "enc-pairs-wrap" }, list);
}

function truthTable(values: number[]): HTMLElement {
  const table = el("table", { class: "data enc-tt" });
  const head = el("tr");
  for (const label of ["x1", "x2", "x3", "f"]) head.appendChild(el("th", { text: label }));
  table.appendChild(head);
  for (let row = 0; row < 8; row++) {
    const line = el("tr");
    for (let bit = 0; bit < 3; bit++) line.appendChild(el("td", { text: String((row >> (2 - bit)) & 1) }));
    const value = values[row] ?? 0;
    const cell = el("td");
    cell.appendChild(
      el("button", {
        type: "button",
        class: "enc-bit" + (value === 1 ? " on" : ""),
        "data-action": "truth",
        "data-row": String(row),
        "aria-pressed": value === 1 ? "true" : "false",
        "aria-label": `Значение на наборе ${row.toString(2).padStart(3, "0")}`,
        text: String(value),
      }),
    );
    line.appendChild(cell);
    table.appendChild(line);
  }
  return el("div", { class: "enc-tt-wrap" }, table);
}

function truthQuick(): HTMLElement {
  return el("div", { class: "btn-row enc-quick" }, [
    el("button", {
      type: "button",
      "data-action": "fill-truth",
      "data-value": "0",
      "data-focus-key": "truth-0",
      text: "Все 0",
    }),
    el("button", {
      type: "button",
      "data-action": "fill-truth",
      "data-value": "1",
      "data-focus-key": "truth-1",
      text: "Все 1",
    }),
  ]);
}

function wordFilterSegmented(accepted: number, rejected: number): HTMLElement {
  const wrap = el("div", { class: "segmented", role: "group", "aria-label": "Фильтр словаря" });
  const items: Array<["all" | "accept" | "reject", string, number]> = [
    ["all", "Все", accepted + rejected],
    ["accept", "Принятые", accepted],
    ["reject", "Отвергнутые", rejected],
  ];
  for (const [value, label, count] of items) {
    wrap.appendChild(
      el("button", {
        type: "button",
        class: value === dfaFilter ? "active" : "",
        "data-action": "word-filter",
        "data-filter": value,
        "data-focus-key": `word-filter-${value}`,
        "aria-pressed": value === dfaFilter ? "true" : "false",
        text: `${label} ${count}`,
      }),
    );
  }
  return wrap;
}

function wordSortSelect(): HTMLElement {
  const select = el("select", {
    "data-action": "word-sort",
    "data-focus-key": "word-sort",
    "aria-label": "Порядок слов",
  });
  const options: Array<["insert" | "alpha" | "length", string]> = [
    ["insert", "добавление"],
    ["alpha", "A → Z"],
    ["length", "по длине"],
  ];
  for (const [value, label] of options) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = value === dfaSort;
    select.appendChild(option);
  }
  select.value = dfaSort;
  return select;
}

function renderEditor(): void {
  clear(editorNode);
  if (mode === "color") {
    editorNode.appendChild(
      el("div", { class: "enc-row" }, [
        field("Вершин", numberSelect([3, 4, 5, 6, 7, 8, 9, 10], colorState.n, "color-n", "Число вершин")),
        field("Цветов", segmented([2, 3, 4, 5], colorState.k, "color-k")),
        ...(colorState.n === 10 ? [field("Вид", viewSegmented(colorView, "color"))] : []),
      ]),
    );
    editorNode.appendChild(edgeList(colorState.n, colorState.edges));
    editorNode.appendChild(graphPreview(colorState.n, colorState.edges, colorView));
    editorNode.appendChild(
      el("p", {
        class: "hint",
        text: "Строка — первая вершина, число — вторая. Показаны только пары i < j; клик по числу включает ребро.",
      }),
    );
    editorNode.appendChild(
      statline([
        stat(`вершин: ${colorState.n}`),
        stat(`рёбер: ${colorState.edges.length}`),
        stat(`цветов: ${colorState.k}`),
      ]),
    );
    return;
  }
  if (mode === "hamilton") {
    editorNode.appendChild(
      el("div", { class: "enc-row" }, [
        field("Вершин", numberSelect([4, 5, 6, 7, 8, 9, 10], hamiltonState.n, "hamilton-n", "Число вершин")),
        ...(hamiltonState.n === 10 ? [field("Вид", viewSegmented(hamiltonView, "hamilton"))] : []),
      ]),
    );
    editorNode.appendChild(edgeList(hamiltonState.n, hamiltonState.edges));
    editorNode.appendChild(graphPreview(hamiltonState.n, hamiltonState.edges, hamiltonView));
    editorNode.appendChild(
      el("p", {
        class: "hint",
        text: "Цикл ищется по рёбрам списка. Вершина 1 закреплена на первом месте, это поворот цикла.",
      }),
    );
    editorNode.appendChild(
      statline([stat(`вершин: ${hamiltonState.n}`), stat(`рёбер: ${hamiltonState.edges.length}`)]),
    );
    return;
  }
  if (mode === "automaton") {
    editorNode.appendChild(
      el("div", { class: "enc-row" }, [field("Состояний", segmented([2, 3, 4], dfaState.k, "dfa-k"))]),
    );
    const addRow = el("div", { class: "enc-word-add" }, [
      el("input", {
        type: "text",
        "data-field": "word-input",
        "data-focus-key": "word-input",
        placeholder: "слово из a и b или ε",
        "aria-label": "Новое слово",
        spellcheck: "false",
      }),
      el("div", { class: "enc-word-actions" }, [
        el("button", {
          type: "button",
          class: "enc-add-accept",
          "data-action": "add-word",
          "data-accept": "1",
          "data-focus-key": "word-add-accept",
          text: "Принять",
        }),
        el("button", {
          type: "button",
          class: "enc-add-reject",
          "data-action": "add-word",
          "data-accept": "0",
          "data-focus-key": "word-add-reject",
          text: "Отвергнуть",
        }),
      ]),
    ]);
    editorNode.appendChild(addRow);
    editorNode.appendChild(
      el("div", { class: "enc-word-status", "data-field": "word-status", role: "status", "aria-live": "polite" }),
    );

    const accepted = dfaState.words.filter((word) => word.accept).length;
    const rejected = dfaState.words.length - accepted;
    editorNode.appendChild(
      el("div", { class: "enc-word-filter" }, [
        el("span", { class: "field-label", text: "Показать" }),
        wordFilterSegmented(accepted, rejected),
      ]),
    );
    editorNode.appendChild(
      el("div", { class: "enc-word-tools" }, [
        el("label", { class: "enc-word-sort" }, [el("span", { text: "Порядок" }), wordSortSelect()]),
        el("div", { class: "btn-row enc-word-bulk" }, [
          el("button", {
            type: "button",
            class: "ghost",
            "data-action": "word-bulk",
            "data-accept": "1",
            "data-focus-key": "word-bulk-accept",
            text: "Все в принятые",
          }),
          el("button", {
            type: "button",
            class: "ghost",
            "data-action": "word-bulk",
            "data-accept": "0",
            "data-focus-key": "word-bulk-reject",
            text: "Все в отвергнутые",
          }),
        ]),
      ]),
    );
    const bar = el("div", {
      class: "enc-word-bar",
      role: "img",
      "aria-label": `Принято ${accepted}, отвергнуто ${rejected}`,
    });
    if (accepted) {
      const segment = el("i", { class: "accept" });
      segment.style.flex = String(accepted);
      bar.appendChild(segment);
    }
    if (rejected) {
      const segment = el("i", { class: "reject" });
      segment.style.flex = String(rejected);
      bar.appendChild(segment);
    }
    editorNode.appendChild(bar);
    const visible = dfaState.words
      .map((word, index) => ({ word, index }))
      .filter(({ word }) => (dfaFilter === "all" ? true : dfaFilter === "accept" ? word.accept : !word.accept));
    if (dfaSort === "alpha") visible.sort((a, b) => a.word.text.localeCompare(b.word.text));
    else if (dfaSort === "length")
      visible.sort((a, b) => a.word.text.length - b.word.text.length || a.word.text.localeCompare(b.word.text));
    if (!visible.length) {
      editorNode.appendChild(el("p", { class: "enc-empty", text: "Список пуст." }));
    } else {
      const table = el("table", { class: "data enc-word-table" });
      const head = el("tr");
      head.appendChild(el("th", { class: "left", text: "слово" }));
      head.appendChild(el("th", { text: "статус" }));
      head.appendChild(el("th", { text: "" }));
      table.appendChild(head);
      for (const { word, index } of visible) {
        const row = el("tr", {
          class: `${word.accept ? "accept" : "reject"}${index === lastAddedWord ? " is-new" : ""}`,
        });
        row.appendChild(el("td", { class: "left mono", text: word.text === "" ? "ε" : word.text }));
        const status = el("td");
        status.appendChild(
          el("button", {
            type: "button",
            class: "enc-word-state " + (word.accept ? "accept" : "reject"),
            "data-action": "toggle-word",
            "data-index": String(index),
            "data-focus-key": `word-${index}-state`,
            "aria-pressed": word.accept ? "true" : "false",
            "aria-label": `Слово ${word.text === "" ? "ε" : word.text}: ${word.accept ? "принято" : "отвергнуто"}. Переключить`,
            text: word.accept ? "принято" : "отвергнуто",
          }),
        );
        row.appendChild(status);
        const remove = el("td");
        remove.appendChild(
          el("button", {
            type: "button",
            class: "enc-word-remove",
            "data-action": "remove-word",
            "data-index": String(index),
            "data-focus-key": `word-${index}-remove`,
            "aria-label": "Удалить слово",
            text: "×",
          }),
        );
        row.appendChild(remove);
        table.appendChild(row);
      }
      editorNode.appendChild(el("div", { class: "enc-word-list" }, table));
    }
    editorNode.appendChild(
      el("p", {
        class: "hint",
        text: "ε — пустое слово. Общий список сохраняет порядок; фильтр отделяет принятые слова от отвергнутых. Enter добавляет слово в принятые.",
      }),
    );
    const longest = dfaState.words.reduce((value, word) => Math.max(value, word.text.length), 0);
    editorNode.appendChild(
      statline([
        stat(`слов: ${dfaState.words.length}`),
        stat(`принято: ${accepted}`, "ok"),
        stat(`отвергнуто: ${rejected}`, "bad"),
        stat(`макс. длина: ${longest}`),
      ]),
    );
    return;
  }
  if (mode === "tree") {
    editorNode.appendChild(
      el("div", { class: "enc-row" }, [field("Глубина", segmented([1, 2, 3], treeState.depth, "tree-depth"))]),
    );
    editorNode.appendChild(truthTable(treeState.f));
    editorNode.appendChild(truthQuick());
    editorNode.appendChild(
      el("p", {
        class: "hint",
        text: "Клик по значению f переключает бит. Глубина — максимальное число тестов на пути.",
      }),
    );
    return;
  }
  if (mode === "circuit") {
    editorNode.appendChild(
      el("div", { class: "enc-row" }, [
        field("Вентилей", segmented([1, 2, 3, 4, 5], circuitState.gates, "circuit-gates")),
      ]),
    );
    editorNode.appendChild(truthTable(circuitState.f));
    editorNode.appendChild(truthQuick());
    editorNode.appendChild(
      el("p", {
        class: "hint",
        text: "Базис: AND, OR, XOR, NOT. Схема линейна: каждый вентиль читает только более ранние провода.",
      }),
    );
    return;
  }
  const graphRow = el("div", { class: "enc-row" }, [field("Вершин", segmented([4, 5, 6], graphState.n, "graph-n"))]);
  editorNode.appendChild(graphRow);
  const degrees = el("div", { class: "enc-degrees" });
  for (let vertex = 0; vertex < graphState.n; vertex++) {
    degrees.appendChild(
      el("label", { class: "enc-degree" }, [
        el("span", { text: `v${vertex + 1}` }),
        el("input", {
          type: "number",
          min: "0",
          max: String(graphState.n - 1),
          value: String(graphState.degrees[vertex] ?? 0),
          "data-action": "degree",
          "data-index": String(vertex),
          "data-focus-key": `degree-${vertex}`,
          "aria-label": `Степень вершины ${vertex + 1}`,
        }),
      ]),
    );
  }
  editorNode.appendChild(degrees);
  editorNode.appendChild(
    el("div", { class: "btn-row enc-quick" }, [
      el("button", {
        type: "button",
        "data-action": "fill-degrees",
        "data-value": "2",
        "data-focus-key": "degrees-2",
        text: "Все 2",
      }),
      el("button", {
        type: "button",
        "data-action": "fill-degrees",
        "data-value": "3",
        "data-focus-key": "degrees-3",
        text: "Все 3",
      }),
      el("button", {
        type: "button",
        "data-action": "fill-degrees",
        "data-value": "0",
        "data-focus-key": "degrees-0",
        text: "Все 0",
      }),
    ]),
  );
  const check = el("label", { class: "enc-check" }, [
    el("input", {
      type: "checkbox",
      "data-field": "triangle-free",
      "data-focus-key": "triangle-free",
      checked: graphState.triangleFree ? "checked" : undefined,
    }),
    el("span", { text: "без треугольников" }),
  ]);
  editorNode.appendChild(check);
  editorNode.appendChild(
    el("p", { class: "hint", text: "Степень — число инцидентных рёбер. Сумма степеней обязана быть чётной." }),
  );
  const total = graphState.degrees.reduce((sum, degree) => sum + degree, 0);
  const even = total % 2 === 0;
  const edges = total / 2;
  const bound = mantelBound(graphState.n);
  const order = graphState.degrees.every((degree) => degree >= 0 && degree <= graphState.n - 1);
  const graphic = even && graphical(graphState.degrees);
  const items = [
    stat(`сумма: ${total}`, even && order ? "ok" : "bad"),
    stat(`рукопожатие: ${even && order ? "да" : "нет"}`, even && order ? "ok" : "bad"),
    stat(`рёбер: ${Number.isInteger(edges) ? edges : "—"}`),
    stat(graphic ? "Эрдёш–Галлай: да" : "Эрдёш–Галлай: нет", graphic ? "ok" : "bad"),
  ];
  if (graphState.triangleFree && even) {
    items.push(
      stat(
        edges > bound ? `Мантель: нужно ${edges} > ${bound}` : `Мантель: ${edges} ≤ ${bound}`,
        edges > bound ? "bad" : "ok",
      ),
    );
  }
  editorNode.appendChild(statline(items));
}

function currentFormula(): Formula {
  if (mode === "color") return encodeColoring(colorState).formula;
  if (mode === "hamilton") return encodeHamilton(hamiltonState).formula;
  if (mode === "automaton") return encodeDfa(dfaState).formula;
  if (mode === "tree") return encodeTree(treeState).formula;
  if (mode === "circuit") return encodeCircuit(circuitState).formula;
  return encodeGraph(graphState).formula;
}

function clauseTex(formula: Formula, clause: { lits: number[] }): string {
  return clause.lits
    .map((lit) => {
      const variable = formula.vars[Math.abs(lit) - 1];
      const label = variable?.tex ?? variable?.name ?? `x${Math.abs(lit)}`;
      return `${lit < 0 ? "\\neg " : ""}${label}`;
    })
    .join(" \\lor ");
}

function richNode(text: string, className = ""): HTMLElement {
  const node = el("p", { class: className || undefined });
  const parts = text.split(/(\$[^$]*\$)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
      node.appendChild(math(part.slice(1, -1)));
    } else {
      node.appendChild(document.createTextNode(part));
    }
  }
  return node;
}

function renderFormula(formula: Formula): void {
  clear(formulaHead);
  const counts = new Map<string, number>();
  for (const clause of formula.clauses) counts.set(clause.group, (counts.get(clause.group) ?? 0) + 1);
  const nonEmpty = formula.groups.filter((group) => (counts.get(group.key) ?? 0) > 0).length;
  formulaHead.appendChild(
    el("span", {
      text:
        `${formula.vars.length} ${plural(formula.vars.length, "переменная", "переменные", "переменных")} · ` +
        `${formula.clauses.length} ${plural(formula.clauses.length, "клауза", "клаузы", "клауз")} · ` +
        `${nonEmpty} ${plural(nonEmpty, "группа", "группы", "групп")}`,
    }),
  );
  clear(groupsNode);
  let index = 0;
  for (const group of formula.groups) {
    const amount = counts.get(group.key) ?? 0;
    if (amount === 0) continue;
    index++;
    const block = el("div", { class: `enc-group term-${(index - 1) % 12}` });
    const head = el("div", { class: "enc-group-head" }, [
      el("span", { class: "enc-group-index", text: String(index) }),
      el("b", { text: group.title }),
      el("span", {
        class: "enc-count",
        text: `${amount} ${plural(amount, "клауза", "клаузы", "клауз")}`,
      }),
    ]);
    block.appendChild(head);
    block.appendChild(richNode(group.rule, "enc-rule"));
    const clauses = formula.clauses.filter((clause) => clause.group === group.key);
    const list = el("div", { class: "enc-clauses" });
    for (const clause of clauses.slice(0, 6)) {
      const item = el("span", { class: "enc-clause" });
      item.appendChild(math(clauseTex(formula, clause)));
      list.appendChild(item);
    }
    if (clauses.length > 6) list.appendChild(el("span", { class: "enc-more", text: `+${clauses.length - 6}` }));
    block.appendChild(list);
    groupsNode.appendChild(block);
  }
  if (index === 0)
    groupsNode.appendChild(el("p", { class: "hint", text: "Клауз нет: формула истинна на любом наборе." }));

  const lines = [`p cnf ${formula.vars.length} ${formula.clauses.length}`];
  for (const clause of formula.clauses) lines.push(clause.lits.join(" ") + " 0");
  rawNode.textContent = lines.slice(0, 302).join("\n") + (lines.length > 302 ? "\n…" : "");
  renderTheory(formula);
}

function renderTheory(formula: Formula): void {
  const spec = metaOf(mode);
  const nonEmpty = new Set(formula.clauses.map((clause) => clause.group)).size;
  clear(theoryNode);
  const cells: Array<[string, string]> = [
    ["Корректность", spec.correctness],
    [
      "Цена",
      `${spec.complexity} Сейчас: ${formula.vars.length} ${plural(formula.vars.length, "переменная", "переменные", "переменных")}, ${formula.clauses.length} ${plural(formula.clauses.length, "клауза", "клаузы", "клауз")}, ${nonEmpty} ${plural(nonEmpty, "группа", "группы", "групп")}.`,
    ],
    [
      "Проверка",
      "Декодер читает модель, строит объект и проверяет все ограничения. SAT означает, что свидетель прошёл проверку; UNSAT — что модели нет.",
    ],
    ["Контекст", spec.context],
  ];
  for (const [title, text] of cells) {
    const cell = el("div");
    cell.appendChild(el("h3", { text: title }));
    cell.appendChild(richNode(text));
    theoryNode.appendChild(cell);
  }
}

function refreshFormula(): void {
  try {
    const formula = currentFormula();
    renderFormula(formula);
    renderPipeline(formula);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    clear(groupsNode);
    formulaHead.textContent = "";
    rawNode.textContent = "";
    status(verdictNode, "Формула не собрана: " + message, "bad");
  }
}

function solveScenario<T>(built: Built<T>, render: (witness: T) => void): void {
  const started = performance.now();
  const result = solve(built.formula, 60000);
  const elapsed = performance.now() - started;
  lastResult = result;
  lastElapsed = elapsed;
  solveNode.classList.remove("is-stale");
  renderFormula(built.formula);
  clear(solutionNode);
  lastWitness = null;
  lastMin = null;
  renderMetrics(result, built.formula, elapsed);

  if (result.model) {
    const witness = built.decode(result.model);
    if (!witness) {
      setPill("ошибка", "warn");
      status(verdictNode, "Модель найдена, но не декодируется в объект. Это дефект кодировки.", "bad");
      return;
    }
    lastWitness = witness;
    setPill("SAT", "ok");
    status(verdictNode, "SAT. Модель декодирована, объект проверен по исходным ограничениям.", "ok");
    renderPipeline(built.formula);
    render(witness);
    const minimum = probeMinimum();
    if (minimum) {
      lastMin = minimum;
      solutionNode.appendChild(el("div", { class: "callout enc-min", text: minimum }));
    }
    return;
  }

  if (result.stats.limitHit) {
    setPill("лимит", "warn");
    status(verdictNode, "Поиск остановлен по лимиту узлов. Формула не решена.", "warn");
    renderPipeline(built.formula);
    solutionNode.appendChild(
      el("div", {
        class: "callout warn",
        text: "Упростите задачу: DPLL не успел закрыть все ветки, а лимит узлов здесь фиксирован.",
      }),
    );
    return;
  }

  const reason = built.unsatReason();
  setPill("UNSAT", "no");
  status(verdictNode, "UNSAT. Модели нет.", "bad");
  renderPipeline(built.formula);
  const callout = el("div", { class: "callout bad" });
  callout.appendChild(el("b", { text: reason ? "Сертификат" : "Причина" }));
  callout.appendChild(
    el("span", {
      text: reason ?? "DPLL закрыл все ветки: каждая ветка поиска упирается в конфликт.",
    }),
  );
  solutionNode.appendChild(callout);
}

function solveCurrent(): void {
  if (mode === "color") solveScenario(encodeColoring(colorState), renderColor);
  else if (mode === "hamilton") solveScenario(encodeHamilton(hamiltonState), renderHamilton);
  else if (mode === "automaton") solveScenario(encodeDfa(dfaState), renderDfa);
  else if (mode === "tree") solveScenario(encodeTree(treeState), renderTree);
  else if (mode === "circuit") solveScenario(encodeCircuit(circuitState), renderCircuit);
  else solveScenario(encodeGraph(graphState), renderGraph);
}

function plural(value: number, one: string, few: string, many: string): string {
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function probeMinimum(): string | null {
  const limit = 30000;
  if (mode === "color") {
    let best = colorState.k;
    for (let k = colorState.k - 1; k >= 1; k--) {
      const result = solve(encodeColoring({ ...colorState, k }).formula, limit);
      if (result.model) best = k;
      else if (result.stats.limitHit) return null;
    }
    return `Минимальное число цветов: χ = ${best}.`;
  }
  if (mode === "automaton") {
    let best = dfaState.k;
    for (let k = dfaState.k - 1; k >= 1; k--) {
      const result = solve(encodeDfa({ k, words: dfaState.words }).formula, limit);
      if (result.model) best = k;
      else if (result.stats.limitHit) return null;
    }
    return `Минимальное число состояний: ${best} ${plural(best, "состояние", "состояния", "состояний")}.`;
  }
  if (mode === "tree") {
    let best = treeState.depth;
    for (let depth = treeState.depth - 1; depth >= 1; depth--) {
      const result = solve(encodeTree({ ...treeState, depth }).formula, limit);
      if (result.model) best = depth;
      else if (result.stats.limitHit) return null;
    }
    return `Минимальная глубина в диапазоне 1–3: ${best}.`;
  }
  if (mode === "circuit") {
    let best = circuitState.gates;
    for (let gates = circuitState.gates - 1; gates >= 1; gates--) {
      const result = solve(encodeCircuit({ ...circuitState, gates }).formula, limit);
      if (result.model) best = gates;
      else if (result.stats.limitHit) return null;
    }
    return `Минимальное число вентилей: ${best} ${plural(best, "вентиль", "вентиля", "вентилей")}.`;
  }
  return null;
}

function petersenPoints(): Array<{ x: number; y: number }> {
  const cx = 160;
  const cy = 120;
  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 10; i++) {
    const outer = i < 5;
    const index = i % 5;
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / 5;
    const radius = outer ? 104 : 72;
    points.push({ x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) });
  }
  return points;
}

function nodeRadius(n: number, view: GraphView, preview = false): number {
  if (view === "canon" && n === 10) return 10;
  if (n >= 10) return 11;
  if (n === 9) return 14;
  return preview ? 18 : 19;
}

function drawGraphEdge(
  root: SVGElement,
  u: number,
  v: number,
  points: Array<{ x: number; y: number }>,
  cls: string,
): void {
  const a = points[u];
  const b = points[v];
  root.appendChild(svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: cls }));
}

function graphPoints(n: number, view: GraphView): Array<{ x: number; y: number }> {
  return view === "canon" && n === 10 ? petersenPoints() : circlePoints(n);
}

function circlePoints(n: number, cx = 160, cy = 118, radius = 82): Array<{ x: number; y: number }> {
  return Array.from({ length: n }, (_, index) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / n;
    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  });
}

function svgText(x: number, y: number, text: string, cls: string, anchor = "middle"): SVGElement {
  return svg("text", { x, y, class: cls, "text-anchor": anchor }, text);
}

function arrowMarker(id: string): SVGElement {
  const defs = svg("defs");
  const marker = svg("marker", {
    id,
    viewBox: "0 0 10 10",
    refX: "9",
    refY: "5",
    markerWidth: "7",
    markerHeight: "7",
    orient: "auto-start-reverse",
  });
  marker.appendChild(svg("path", { d: "M 0 0 L 10 5 L 0 10 z", class: "enc-arrow-head" }));
  defs.appendChild(marker);
  return defs;
}

function renderColor(witness: ColorWitness): void {
  const points = graphPoints(colorState.n, colorView);
  const root = svg("svg", { viewBox: "0 0 320 250", role: "img", "aria-label": "Раскраска графа" });
  for (const [u, v] of witness.edges) {
    root.appendChild(
      svg("line", { x1: points[u].x, y1: points[u].y, x2: points[v].x, y2: points[v].y, class: "enc-edge-line" }),
    );
  }
  const radius = nodeRadius(colorState.n, colorView);
  witness.colors.forEach((color, vertex) => {
    const group = svg("g", { class: `term-${color % 12}` });
    group.appendChild(svg("circle", { cx: points[vertex].x, cy: points[vertex].y, r: radius, class: "enc-node-fill" }));
    group.appendChild(
      svgText(
        points[vertex].x,
        points[vertex].y + 5,
        String(vertex + 1),
        "enc-node-label" + (colorView === "canon" && colorState.n === 10 ? " enc-node-label-sm" : ""),
      ),
    );
    root.appendChild(group);
  });
  solutionNode.appendChild(el("div", { class: "enc-draw" }, root));
  const legend = el("div", { class: "enc-legend" });
  for (let color = 0; color < colorState.k; color++) {
    const vertices = witness.colors
      .map((value, vertex) => (value === color ? vertex + 1 : 0))
      .filter((value) => value > 0);
    if (!vertices.length) continue;
    const item = el("span", { class: `enc-legend-item term-${color % 12}` });
    item.appendChild(el("i", { class: "enc-dot" }));
    item.appendChild(el("span", { text: `цвет ${color + 1}: вершины ${vertices.join(", ")}` }));
    legend.appendChild(item);
  }
  solutionNode.appendChild(legend);
  solutionNode.appendChild(
    el("p", { class: "hint", text: `Все ${witness.edges.length} рёбер соединяют вершины разных цветов.` }),
  );
}

function renderHamilton(witness: HamiltonWitness): void {
  const points = graphPoints(hamiltonState.n, hamiltonView);
  const cycle = new Set<string>();
  for (let index = 0; index < witness.order.length; index++) {
    cycle.add(edgeKey(witness.order[index], witness.order[(index + 1) % witness.order.length]));
  }
  const root = svg("svg", { viewBox: "0 0 320 250", role: "img", "aria-label": "Гамильтонов цикл" });
  for (const [u, v] of witness.edges) {
    drawGraphEdge(root, u, v, points, cycle.has(edgeKey(u, v)) ? "enc-cycle-edge" : "enc-edge-line");
  }
  const radius = nodeRadius(hamiltonState.n, hamiltonView);
  witness.order.forEach((vertex, position) => {
    root.appendChild(svg("circle", { cx: points[vertex].x, cy: points[vertex].y, r: radius, class: "enc-node" }));
    root.appendChild(
      svgText(
        points[vertex].x,
        points[vertex].y + 5,
        String(vertex + 1),
        "enc-node-label" + (hamiltonView === "canon" && hamiltonState.n === 10 ? " enc-node-label-sm" : ""),
      ),
    );
    root.appendChild(svgText(points[vertex].x, points[vertex].y + 34, `#${position + 1}`, "enc-node-sub"));
  });
  solutionNode.appendChild(el("div", { class: "enc-draw" }, root));
  const order = witness.order.map((vertex) => `v${vertex + 1}`).join(" → ");
  solutionNode.appendChild(el("p", { class: "enc-order", text: `${order} → v${witness.order[0] + 1}` }));
  solutionNode.appendChild(
    el("p", {
      class: "hint",
      text: "Толстые рёбра образуют цикл. Каждая вершина встречается ровно один раз, каждое соседство есть в графе.",
    }),
  );
}

function renderDfa(witness: DfaWitness): void {
  const k = dfaState.k;
  const points = circlePoints(k, 160, 140, 72);
  const root = svg("svg", { viewBox: "0 0 340 300", role: "img", "aria-label": "Синтезированный автомат" });
  root.appendChild(arrowMarker("enc-dfa-arrow"));
  const pairs = new Map<string, { from: number; to: number; labels: string[] }>();
  for (let q = 0; q < k; q++) {
    for (let c = 0; c < 2; c++) {
      const p = witness.next[q][c];
      const key = `${q}-${p}`;
      if (!pairs.has(key)) pairs.set(key, { from: q, to: p, labels: [] });
      pairs.get(key)?.labels.push(c === 0 ? "a" : "b");
    }
  }
  for (const { from, to, labels } of pairs.values()) {
    const a = points[from];
    const b = points[to];
    const label = labels.join(",");
    if (from === to) {
      const ux = (a.x - 160) / 72;
      const uy = (a.y - 140) / 72;
      const tx = -uy;
      const ty = ux;
      const start = { x: a.x + tx * 11 + ux * 16, y: a.y + ty * 11 + uy * 16 };
      const end = { x: a.x - tx * 11 + ux * 16, y: a.y - ty * 11 + uy * 16 };
      const control = { x: a.x + ux * 48, y: a.y + uy * 48 };
      const path = `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`;
      root.appendChild(svg("path", { d: path, class: "enc-dfa-edge", "marker-end": "url(#enc-dfa-arrow)" }));
      root.appendChild(svgText(control.x + ux * 8, control.y + uy * 8, label, "enc-dfa-label"));
      continue;
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    const sx = a.x + (dx / length) * 22;
    const sy = a.y + (dy / length) * 22;
    const tx = b.x - (dx / length) * 24;
    const ty = b.y - (dy / length) * 24;
    const cx = (sx + tx) / 2 - (dy / length) * 28;
    const cy = (sy + ty) / 2 + (dx / length) * 28;
    root.appendChild(
      svg("path", {
        d: `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`,
        class: "enc-dfa-edge",
        "marker-end": "url(#enc-dfa-arrow)",
      }),
    );
    const mx = (sx + 2 * cx + tx) / 4;
    const my = (sy + 2 * cy + ty) / 4;
    root.appendChild(svgText(mx, my - 6, label, "enc-dfa-label"));
  }
  const start = points[0];
  root.appendChild(
    svg("path", {
      d: `M ${start.x - 64} ${start.y + 6} Q ${start.x - 46} ${start.y + 6} ${start.x - 21} ${start.y + 3}`,
      class: "enc-dfa-edge",
      "marker-end": "url(#enc-dfa-arrow)",
    }),
  );
  root.appendChild(svgText(start.x - 68, start.y + 10, "старт", "enc-dfa-label", "end"));
  for (let q = 0; q < k; q++) {
    const group = svg("g", { class: witness.reachable[q] ? "" : "is-unreachable" });
    if (witness.accepting[q])
      group.appendChild(svg("circle", { cx: points[q].x, cy: points[q].y, r: 23, class: "enc-dfa-ring" }));
    group.appendChild(svg("circle", { cx: points[q].x, cy: points[q].y, r: 19, class: "enc-dfa-node" }));
    group.appendChild(svgText(points[q].x, points[q].y + 5, `q${q}`, "enc-dfa-node-label"));
    root.appendChild(group);
  }
  solutionNode.appendChild(el("div", { class: "enc-draw" }, root));

  const table = el("table", { class: "data enc-table" });
  const head = el("tr");
  for (const label of ["состояние", "a", "b", "принимает"]) head.appendChild(el("th", { text: label }));
  table.appendChild(head);
  for (let q = 0; q < k; q++) {
    const row = el("tr");
    row.appendChild(el("td", { class: "left", text: `q${q}${witness.reachable[q] ? "" : " · недостижимо"}` }));
    row.appendChild(el("td", { text: `q${witness.next[q][0]}` }));
    row.appendChild(el("td", { text: `q${witness.next[q][1]}` }));
    row.appendChild(el("td", { text: witness.accepting[q] ? "да" : "нет" }));
    table.appendChild(row);
  }
  solutionNode.appendChild(el("div", { class: "enc-table-wrap" }, table));

  const traces = el("table", { class: "data enc-table" });
  const traceHead = el("tr");
  for (const label of ["слово", "путь", "словарь"]) traceHead.appendChild(el("th", { text: label }));
  traces.appendChild(traceHead);
  for (const trace of witness.traces) {
    const row = el("tr");
    row.appendChild(el("td", { class: "left mono", text: trace.word.text === "" ? "ε" : trace.word.text }));
    row.appendChild(el("td", { class: "left mono", text: trace.states.map((q) => `q${q}`).join(" → ") }));
    row.appendChild(el("td", { class: trace.accept ? "ok" : "bad", text: trace.accept ? "принято" : "отвергнуто" }));
    traces.appendChild(row);
  }
  solutionNode.appendChild(el("div", { class: "enc-table-wrap enc-trace-wrap" }, traces));

  const unreachable = witness.reachable.map((value, q) => (value ? 0 : q)).filter((q) => q !== 0);
  if (unreachable.length) {
    solutionNode.appendChild(
      el("div", {
        class: "callout warn",
        text:
          unreachable.length === 1
            ? `Состояние q${unreachable[0]} недостижимо: его можно удалить, словарь не изменится.`
            : `Состояния ${unreachable.map((q) => `q${q}`).join(", ")} недостижимы: их можно удалить, словарь не изменится.`,
      }),
    );
  }
}

function bitAt(row: number, variable: number): number {
  return (row >> (2 - variable)) & 1;
}

function gateValue(type: GateType, a: boolean, b: boolean): boolean {
  if (type === "AND") return a && b;
  if (type === "OR") return a || b;
  if (type === "XOR") return a !== b;
  return !a;
}

function treePositions(depth: number): Array<{ x: number; y: number }> {
  const count = 2 ** (depth + 1) - 1;
  const positions = new Array<{ x: number; y: number }>(count);
  for (let level = 0; level <= depth; level++) {
    const nodes = 2 ** level;
    for (let index = 0; index < nodes; index++) {
      positions[2 ** level - 1 + index] = { x: 40 + ((index + 0.5) * 600) / nodes, y: 34 + level * 76 };
    }
  }
  return positions;
}

function renderTree(witness: TreeWitness): void {
  const positions = treePositions(witness.depth);
  const height = 34 + witness.depth * 76 + 60;
  const root = svg("svg", { viewBox: `0 0 680 ${height}`, role: "img", "aria-label": "Дерево решений" });
  let node = 0;
  const path = new Set<number>([0]);
  while (node < witness.leavesFrom) {
    node = bitAt(treeRow, witness.tests[node]) === 0 ? 2 * node + 1 : 2 * node + 2;
    path.add(node);
  }
  for (let parent = 0; parent < witness.leavesFrom; parent++) {
    for (const child of [2 * parent + 1, 2 * parent + 2]) {
      const a = positions[parent];
      const b = positions[child];
      root.appendChild(
        svg("line", {
          x1: a.x,
          y1: a.y + 17,
          x2: b.x,
          y2: b.y - 17,
          class: "enc-tree-edge" + (path.has(parent) && path.has(child) ? " is-path" : ""),
        }),
      );
    }
  }
  positions.forEach((point, index) => {
    const leaf = index >= witness.leavesFrom;
    const onPath = path.has(index);
    const group = svg("g", { class: onPath ? "enc-tree-node is-path" : "enc-tree-node" });
    if (leaf) {
      group.appendChild(
        svg("rect", { x: point.x - 20, y: point.y - 16, width: 40, height: 32, rx: 7, class: "enc-tree-leaf" }),
      );
      group.appendChild(svgText(point.x, point.y + 6, String(witness.labels[index]), "enc-tree-label"));
    } else {
      group.appendChild(
        svg("rect", { x: point.x - 27, y: point.y - 17, width: 54, height: 34, rx: 7, class: "enc-tree-test" }),
      );
      group.appendChild(svgText(point.x, point.y + 5, `x${witness.tests[index] + 1}`, "enc-tree-label"));
    }
    root.appendChild(group);
  });
  solutionNode.appendChild(el("div", { class: "enc-draw enc-tree" }, root));

  const picker = el("div", { class: "enc-row-picker" });
  for (let row = 0; row < 8; row++) {
    picker.appendChild(
      el("button", {
        type: "button",
        class: "enc-row-btn" + (row === treeRow ? " active" : ""),
        "data-action": "tree-row",
        "data-row": String(row),
        "data-focus-key": `tree-row-${row}`,
        "aria-pressed": row === treeRow ? "true" : "false",
        text: row.toString(2).padStart(3, "0"),
      }),
    );
  }
  solutionNode.appendChild(picker);
  solutionNode.appendChild(
    el("p", {
      class: "hint",
      text: `Подсвечен путь набора ${treeRow.toString(2).padStart(3, "0")}: лист даёт ${treeState.f[treeRow]}.`,
    }),
  );
}

function renderCircuit(witness: CircuitWitness): void {
  const gates = witness.gates.length;
  const gateX = (gate: number): number => 250 + gate * 92;
  const gateY = (gate: number): number => 50 + gate * 52;
  const inputY = (wire: number): number => 50 + wire * 48;
  const width = gateX(gates - 1) + 190;
  const height = Math.max(240, gateY(gates - 1) + 80);
  const root = svg("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": "Синтезированная схема" });
  root.appendChild(arrowMarker("enc-circuit-arrow"));
  const sourcePoint = (wire: number): { x: number; y: number } => {
    if (wire < 3) return { x: 100, y: inputY(wire) };
    return { x: gateX(wire - 3) + 35, y: gateY(wire - 3) };
  };
  const wirePath = (from: { x: number; y: number }, to: { x: number; y: number }): string => {
    const bend = Math.max(10, Math.min(32, (to.x - from.x) / 2));
    return `M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`;
  };
  for (let wire = 0; wire < 3; wire++) {
    root.appendChild(svg("rect", { x: 58, y: inputY(wire) - 14, width: 42, height: 28, rx: 6, class: "enc-input" }));
    root.appendChild(svgText(79, inputY(wire) + 5, `x${wire + 1}`, "enc-input-label"));
  }
  for (let gate = 0; gate < gates; gate++) {
    const x = gateX(gate);
    const y = gateY(gate);
    const slots =
      witness.gates[gate].type === "NOT"
        ? ([[0, witness.gates[gate].a]] as const)
        : ([
            [0, witness.gates[gate].a],
            [1, witness.gates[gate].b],
          ] as const);
    for (const [slot, source] of slots) {
      const from = sourcePoint(source);
      const to = { x: x - 35, y: y - 9 + slot * 18 };
      root.appendChild(svg("path", { d: wirePath(from, to), class: "enc-wire" }));
    }
    root.appendChild(svg("rect", { x: x - 35, y: y - 22, width: 70, height: 44, rx: 8, class: "enc-gate" }));
    const symbol =
      witness.gates[gate].type === "AND"
        ? "∧"
        : witness.gates[gate].type === "OR"
          ? "∨"
          : witness.gates[gate].type === "XOR"
            ? "⊕"
            : "¬";
    root.appendChild(svgText(x, y + 1, symbol, "enc-gate-symbol"));
    root.appendChild(svgText(x, y + 17, `g${gate + 1}`, "enc-gate-label"));
  }
  const outputPoint = sourcePoint(witness.output);
  const outX = gateX(gates - 1) + 120;
  const outY = gateY(gates - 1);
  root.appendChild(
    svg("path", {
      d: wirePath(outputPoint, { x: outX, y: outY }),
      class: "enc-wire is-output",
      "marker-end": "url(#enc-circuit-arrow)",
    }),
  );
  root.appendChild(svgText(outX + 12, outY + 5, "выход", "enc-output-label", "start"));
  solutionNode.appendChild(el("div", { class: "enc-draw enc-circuit" }, root));

  const program = el("pre", { class: "enc-program" });
  const lines = witness.gates.map((gate, index) => {
    const a = gate.a < 3 ? `x${gate.a + 1}` : `g${gate.a - 2}`;
    const b = gate.b < 3 ? `x${gate.b + 1}` : `g${gate.b - 2}`;
    if (gate.type === "NOT") return `g${index + 1} = ¬${a}`;
    const symbol = gate.type === "AND" ? "∧" : gate.type === "OR" ? "∨" : "⊕";
    return `g${index + 1} = ${a} ${symbol} ${b}`;
  });
  const outputName = witness.output < 3 ? `x${witness.output + 1}` : `g${witness.output - 2}`;
  lines.push(`выход = ${outputName}`);
  program.textContent = lines.join("\n");
  solutionNode.appendChild(program);

  const table = el("table", { class: "data enc-table" });
  const head = el("tr");
  for (let wire = 0; wire < 3; wire++) head.appendChild(el("th", { text: `x${wire + 1}` }));
  for (let gate = 0; gate < gates; gate++) head.appendChild(el("th", { text: `g${gate + 1}` }));
  head.appendChild(el("th", { text: "выход" }));
  table.appendChild(head);
  for (let row = 0; row < 8; row++) {
    const line = el("tr");
    for (let wire = 0; wire < witness.values.length; wire++)
      line.appendChild(el("td", { text: witness.values[wire][row] ? "1" : "0" }));
    line.appendChild(el("td", { text: witness.values[witness.output][row] ? "1" : "0" }));
    table.appendChild(line);
  }
  solutionNode.appendChild(el("div", { class: "enc-table-wrap" }, table));
  solutionNode.appendChild(
    el("p", {
      class: "hint",
      text: "Таблица считает все провода на всех восьми наборах: последний столбец совпадает с f.",
    }),
  );
}

function renderGraph(witness: GraphWitness): void {
  const points = circlePoints(graphState.n);
  const root = svg("svg", { viewBox: "0 0 320 250", role: "img", "aria-label": "Синтезированный граф" });
  for (const [u, v] of witness.edges) {
    root.appendChild(
      svg("line", { x1: points[u].x, y1: points[u].y, x2: points[v].x, y2: points[v].y, class: "enc-edge-line" }),
    );
  }
  const radius = nodeRadius(graphState.n, "circle");
  witness.degrees.forEach((_degree, vertex) => {
    root.appendChild(svg("circle", { cx: points[vertex].x, cy: points[vertex].y, r: radius, class: "enc-node" }));
    root.appendChild(
      svgText(
        points[vertex].x,
        points[vertex].y + 5,
        String(vertex + 1),
        "enc-node-label" + (hamiltonView === "canon" && hamiltonState.n === 10 ? " enc-node-label-sm" : ""),
      ),
    );
  });
  solutionNode.appendChild(el("div", { class: "enc-draw" }, root));

  const degrees = el("div", { class: "enc-legend" });
  witness.degrees.forEach((degree, vertex) => {
    degrees.appendChild(el("span", { class: "enc-degree-chip", text: `v${vertex + 1}: ${degree}` }));
  });
  solutionNode.appendChild(degrees);
  solutionNode.appendChild(
    el("p", {
      class: "hint",
      text: `Рёбер ${witness.edges.length}. Степени совпали с заказом. ${graphState.triangleFree ? "Треугольников нет." : `Треугольников: ${witness.triangles.length}.`}`,
    }),
  );
  if (witness.triangles.length) {
    solutionNode.appendChild(
      el("p", {
        class: "hint",
        text: witness.triangles.map((triangle) => `(${triangle.map((v) => v + 1).join(", ")})`).join(" "),
      }),
    );
  }
}

function redrawSolution(): void {
  if (!lastWitness) return;
  clear(solutionNode);
  if (mode === "color") renderColor(lastWitness as ColorWitness);
  else if (mode === "hamilton") renderHamilton(lastWitness as HamiltonWitness);
  if (lastMin) solutionNode.appendChild(el("div", { class: "callout enc-min", text: lastMin }));
}

function applyParam(param: string, value: number): void {
  if (param === "color-n") {
    colorState.n = value;
    colorState.edges = trimEdges(colorState.edges, value);
  } else if (param === "color-k") colorState.k = value;
  else if (param === "hamilton-n") {
    hamiltonState.n = value;
    hamiltonState.edges = trimEdges(hamiltonState.edges, value);
  } else if (param === "dfa-k") dfaState.k = value;
  else if (param === "tree-depth") treeState.depth = value;
  else if (param === "circuit-gates") circuitState.gates = value;
  else if (param === "graph-n") {
    const previous = graphState.degrees;
    graphState.n = value;
    graphState.degrees = Array.from({ length: value }, (_, index) => Math.min(previous[index] ?? 2, value - 1));
    if (graphState.degrees.reduce((sum, degree) => sum + degree, 0) % 2 !== 0) {
      graphState.degrees[0] = Math.min(value - 1, graphState.degrees[0] + 1);
    }
  }
  markEdited();
  keepFocus(renderEditor);
}

function applyPreset(id: string): void {
  if (id === "custom") return;
  if (mode === "color") {
    const preset = colorPresets.find((item) => item.id === id);
    if (!preset) return;
    const k = colorState.k;
    colorState = clone(preset.input);
    colorState.k = k;
    colorView = id.startsWith("petersen") ? "canon" : "circle";
  } else if (mode === "hamilton") {
    const preset = hamiltonPresets.find((item) => item.id === id);
    if (!preset) return;
    hamiltonState = clone(preset.input);
    hamiltonView = id.startsWith("petersen") ? "canon" : "circle";
  } else if (mode === "automaton") {
    const preset = dfaPresets.find((item) => item.id === id);
    if (!preset) return;
    const k = dfaState.k;
    dfaState = clone(preset.input);
    dfaState.k = k;
    dfaFilter = "all";
    lastAddedWord = null;
  } else if (mode === "tree") {
    const preset = treePresets.find((item) => item.id === id);
    if (!preset) return;
    const depth = treeState.depth;
    treeState = clone(preset.input);
    treeState.depth = depth;
  } else if (mode === "circuit") {
    const preset = circuitPresets.find((item) => item.id === id);
    if (!preset) return;
    const gates = circuitState.gates;
    circuitState = clone(preset.input);
    circuitState.gates = gates;
  } else {
    const preset = graphPresets.find((item) => item.id === id);
    if (!preset) return;
    graphState = clone(preset.input);
  }
  chosen[mode] = id;
  resetSolution("Экземпляр загружен, бюджет сохранён. Ориентир примера — в названии. Нажмите «Решить».");
  renderPresets();
  renderEditor();
  solveCurrent();
}

function randomEdges(n: number, probability: number): Edge[] {
  const edges: Edge[] = [];
  for (let u = 0; u < n; u++) {
    for (let v = u + 1; v < n; v++) if (Math.random() < probability) edges.push([u, v]);
  }
  return edges;
}

function randomize(): void {
  if (mode === "color") {
    let edges = randomEdges(colorState.n, 0.45);
    if (!edges.length) edges = [[0, 1]];
    colorState.edges = edges;
  } else if (mode === "hamilton") {
    const edges = randomEdges(hamiltonState.n, 0.3);
    const cycle = new Set(edges.map(([u, v]) => edgeKey(u, v)));
    for (let index = 0; index < hamiltonState.n; index++) {
      const key = edgeKey(index, (index + 1) % hamiltonState.n);
      if (!cycle.has(key)) {
        cycle.add(key);
        edges.push([index, (index + 1) % hamiltonState.n]);
      }
    }
    hamiltonState.edges = edges;
    hamiltonView = "circle";
  } else if (mode === "automaton") {
    const k = dfaState.k;
    const next = Array.from({ length: k }, () => Array.from({ length: 2 }, () => Math.floor(Math.random() * k)));
    const accepting = Array.from({ length: k }, () => Math.random() < 0.5);
    const words: DfaInput["words"] = [];
    const seen = new Set<string>();
    while (words.length < 6) {
      const length = 1 + Math.floor(Math.random() * 4);
      let text = "";
      for (let index = 0; index < length; index++) text += Math.random() < 0.5 ? "a" : "b";
      if (seen.has(text)) continue;
      seen.add(text);
      let state = 0;
      for (const letter of text) state = next[state][letter === "a" ? 0 : 1];
      words.push({ text, accept: accepting[state] });
    }
    dfaState.words = words;
    dfaFilter = "all";
    lastAddedWord = null;
  } else if (mode === "tree") {
    const depth = treeState.depth;
    const leavesFrom = 2 ** depth - 1;
    const nodeCount = 2 ** (depth + 1) - 1;
    const tests = Array.from({ length: leavesFrom }, () => Math.floor(Math.random() * 3));
    const labels = Array.from({ length: nodeCount }, () => (Math.random() < 0.5 ? 1 : 0));
    treeState.f = Array.from({ length: 8 }, (_, row) => {
      let node = 0;
      while (node < leavesFrom) node = bitAt(row, tests[node]) === 0 ? 2 * node + 1 : 2 * node + 2;
      return labels[node];
    });
  } else if (mode === "circuit") {
    circuitState.gates = 2 + Math.floor(Math.random() * 2);
    const gates = Array.from({ length: circuitState.gates }, (_, gate) => {
      const wires = 3 + gate;
      return {
        type: GATE_TYPES[Math.floor(Math.random() * GATE_TYPES.length)],
        a: Math.floor(Math.random() * wires),
        b: Math.floor(Math.random() * wires),
      };
    });
    circuitState.f = Array.from({ length: 8 }, (_, row) => {
      const values = new Array<boolean>(3 + gates.length).fill(false);
      for (let wire = 0; wire < 3; wire++) values[wire] = bitAt(row, wire) === 1;
      gates.forEach((gate, index) => {
        values[3 + index] = gateValue(gate.type, values[gate.a], values[gate.b]);
      });
      return values[3 + gates.length - 1] ? 1 : 0;
    });
  } else {
    const n = graphState.n;
    const edges: Edge[] = [];
    if (graphState.triangleFree) {
      const side = Array.from({ length: n }, () => Math.random() < 0.5);
      for (let u = 0; u < n; u++) {
        for (let v = u + 1; v < n; v++) if (side[u] !== side[v] && Math.random() < 0.65) edges.push([u, v]);
      }
    } else {
      edges.push(...randomEdges(n, 0.5));
    }
    const degrees = Array.from(
      { length: n },
      (_, vertex) => edges.filter(([u, v]) => u === vertex || v === vertex).length,
    );
    graphState.degrees = degrees;
    if (degrees.reduce((sum, degree) => sum + degree, 0) % 2 !== 0)
      graphState.degrees[n - 1] = Math.min(n - 1, degrees[n - 1] + 1);
  }
  markEdited();
  renderEditor();
  solveCurrent();
}

function toggleTruth(row: number): void {
  const values = mode === "tree" ? treeState.f : circuitState.f;
  values[row] = values[row] === 1 ? 0 : 1;
  const button = editorNode.querySelector<HTMLButtonElement>(`button[data-action="truth"][data-row="${row}"]`);
  if (button) {
    button.textContent = String(values[row]);
    button.classList.toggle("on", values[row] === 1);
    button.setAttribute("aria-pressed", values[row] === 1 ? "true" : "false");
  }
  markEdited();
}

function setWordStatus(text: string, kind: "warn" | "bad" | "" = ""): void {
  const node = editorNode.querySelector<HTMLElement>('[data-field="word-status"]');
  if (!node) return;
  node.className = "enc-word-status" + (kind ? " " + kind : "");
  node.textContent = text;
}

function focusWordInput(): void {
  editorNode.querySelector<HTMLInputElement>('[data-field="word-input"]')?.focus();
}

function addWord(accept: boolean): void {
  const input = editorNode.querySelector<HTMLInputElement>('[data-field="word-input"]');
  if (!input) return;
  const text = normalizeWord(input.value);
  if (text === null) {
    setWordStatus("Слово состоит из a и b, длина не больше 5.", "bad");
    input.focus();
    return;
  }
  const shown = text === "" ? "ε" : text;
  const existing = dfaState.words.find((word) => word.text === text);
  if (existing) {
    setWordStatus(`Слово ${shown} уже ${existing.accept ? "принято" : "отвергнуто"}. Перенесите его знаком.`, "warn");
    input.focus();
    return;
  }
  if (dfaState.words.length >= 24) {
    setWordStatus("В словаре уже 24 слова: больше не поместится.", "warn");
    input.focus();
    return;
  }
  dfaState.words.push({ text, accept });
  lastAddedWord = dfaState.words.length - 1;
  window.setTimeout(() => {
    lastAddedWord = null;
  }, 1600);
  dfaFilter = "all";
  markEdited();
  keepFocus(renderEditor);
  const list = editorNode.querySelector<HTMLElement>(".enc-word-list");
  if (list) list.scrollTop = list.scrollHeight;
  focusWordInput();
}

function handleEditorClick(event: Event): void {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLElement>("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "param") {
    applyParam(button.dataset.param ?? "", Number(button.dataset.value));
  } else if (action === "view") {
    const view: GraphView = button.dataset.view === "canon" ? "canon" : "circle";
    if (button.dataset.target === "color") colorView = view;
    else if (button.dataset.target === "hamilton") hamiltonView = view;
    keepFocus(renderEditor);
    redrawSolution();
  } else if (action === "edge") {
    const u = Number(button.dataset.u);
    const v = Number(button.dataset.v);
    if (mode === "color") colorState.edges = toggleEdge(colorState.edges, u, v);
    else if (mode === "hamilton") hamiltonState.edges = toggleEdge(hamiltonState.edges, u, v);
    markEdited();
    keepFocus(renderEditor);
  } else if (action === "truth") {
    toggleTruth(Number(button.dataset.row));
  } else if (action === "word-bulk") {
    const accept = button.dataset.accept !== "0";
    dfaState.words.forEach((word) => {
      word.accept = accept;
    });
    lastAddedWord = null;
    markEdited();
    keepFocus(renderEditor);
  } else if (action === "word-filter") {
    const filter = button.dataset.filter;
    dfaFilter = filter === "accept" || filter === "reject" ? filter : "all";
    keepFocus(renderEditor);
  } else if (action === "toggle-word") {
    const index = Number(button.dataset.index);
    const word = dfaState.words[index];
    if (word) word.accept = !word.accept;
    lastAddedWord = null;
    markEdited();
    keepFocus(renderEditor);
  } else if (action === "remove-word") {
    const index = Number(button.dataset.index);
    dfaState.words.splice(index, 1);
    lastAddedWord = null;
    markEdited();
    keepFocus(renderEditor);
  } else if (action === "add-word") {
    addWord(button.dataset.accept !== "0");
  } else if (action === "fill-truth") {
    const value = button.dataset.value === "1" ? 1 : 0;
    if (mode === "tree") treeState.f = new Array(8).fill(value);
    else if (mode === "circuit") circuitState.f = new Array(8).fill(value);
    markEdited();
    keepFocus(renderEditor);
  } else if (action === "fill-degrees") {
    const value = Math.max(0, Math.min(graphState.n - 1, Number(button.dataset.value)));
    graphState.degrees = Array.from({ length: graphState.n }, () => value);
    markEdited();
    keepFocus(renderEditor);
  }
}

function handleEditorChange(event: Event): void {
  if (!(event.target instanceof HTMLElement)) return;
  const target = event.target;
  if (target.matches('select[data-action="param"]')) {
    applyParam(target.dataset.param ?? "", Number((target as HTMLSelectElement).value));
    return;
  }
  if (target.matches('select[data-action="word-sort"]')) {
    const value = (target as HTMLSelectElement).value;
    dfaSort = value === "alpha" || value === "length" ? value : "insert";
    keepFocus(renderEditor);
    return;
  }
  if (target.matches('input[data-field="triangle-free"]')) {
    graphState.triangleFree = (target as HTMLInputElement).checked;
    markEdited();
    keepFocus(renderEditor);
    return;
  }
  if (target.matches("input[data-action='degree']")) {
    const index = Number(target.dataset.index);
    const value = Math.max(0, Math.min(graphState.n - 1, Math.round(Number((target as HTMLInputElement).value))));
    graphState.degrees[index] = value;
    (target as HTMLInputElement).value = String(value);
    markEdited();
    keepFocus(renderEditor);
  }
}

function handleEditorKey(event: KeyboardEvent): void {
  if (event.key !== "Enter") return;
  if (!(event.target instanceof HTMLElement)) return;
  if (!event.target.matches('[data-field="word-input"]')) return;
  if (event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  addWord(true);
}

modesNode.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLElement>("button[data-mode]");
  if (!button) return;
  const next = button.dataset.mode as Mode | undefined;
  if (!next || next === mode) return;
  mode = next;
  dfaFilter = "all";
  lastAddedWord = null;
  renderModes();
  modesNode.querySelector<HTMLElement>(`button[data-mode="${mode}"]`)?.focus();
  renderQuest();
  renderPresets();
  renderEditor();
  resetSolution();
  refreshFormula();
  solveCurrent();
});

presetNode.addEventListener("change", () => applyPreset(presetNode.value));
solveNode.addEventListener("click", () => solveCurrent());
randomNode.addEventListener("click", () => randomize());
editorNode.addEventListener("click", handleEditorClick);
editorNode.addEventListener("change", handleEditorChange);
editorNode.addEventListener("keydown", (event) => {
  if (event instanceof KeyboardEvent) handleEditorKey(event);
});

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    solveCurrent();
  }
});

solutionNode.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLElement>('button[data-action="tree-row"]');
  if (!button || mode !== "tree" || !lastWitness) return;
  treeRow = Number(button.dataset.row);
  keepFocus(() => {
    clear(solutionNode);
    renderTree(lastWitness as TreeWitness);
    if (lastMin) solutionNode.appendChild(el("div", { class: "callout enc-min", text: lastMin }));
  });
});

renderModes();
renderQuest();
renderPresets();
renderEditor();
refreshFormula();
solveCurrent();
