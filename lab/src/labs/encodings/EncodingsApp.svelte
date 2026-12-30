<script>
  import { tick } from "svelte";
  import { dfaPresets, encodeDfa, normalizeWord } from "../../domain/encoding/automaton";
  import { circuitPresets, circuitProgram, encodeCircuit, GATE_TYPES } from "../../domain/encoding/circuit";
  import { solve } from "../../domain/encoding/cnf";
  import { colorPresets, encodeColoring } from "../../domain/encoding/color";
  import { encodeFormula, formulaPresets, formulaText } from "../../domain/encoding/formula";
  import { encodeGraph, graphPresets } from "../../domain/encoding/graph";
  import { edgeKey, graphical, mantelBound } from "../../domain/encoding/graph-utils";
  import { encodeHamilton, hamiltonPresets } from "../../domain/encoding/hamilton";
  import { describeClause, describeVariable } from "../../domain/encoding/inspect";
  import { encodeMiter, miterCost, miterPresets } from "../../domain/encoding/miter";
  import { decisionTreeText, encodeTree, treePresets } from "../../domain/encoding/tree";
  import CircuitWitness from "./CircuitWitness.svelte";
  import ColorWitness from "./ColorWitness.svelte";
  import DfaWitness from "./DfaWitness.svelte";
  import EdgeList from "./EdgeList.svelte";
  import FormulaSection from "./FormulaSection.svelte";
  import FormulaWitness from "./FormulaWitness.svelte";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import GraphPreview from "./GraphPreview.svelte";
  import GraphWitness from "./GraphWitness.svelte";
  import { pluralRu } from "../../domain/counting";
  import { bitAt, clone, gateValue, randomEdges, timeLabel, toggleEdge, trimEdges } from "./geometry";
  import HamiltonWitness from "./HamiltonWitness.svelte";
  import { probeMinimum } from "./probe";
  import RichText from "./RichText.svelte";
  import MiterWitness from "./MiterWitness.svelte";
  import { metaOf, presetOptionLabel, presetsFor, SCENARIOS } from "./scenarios";
  import TheorySection from "./TheorySection.svelte";
  import TreeWitness from "./TreeWitness.svelte";
  import TruthTable from "./TruthTable.svelte";
  import WitnessInspector from "./WitnessInspector.svelte";

  let mode = $state("color");
  let colorState = $state(clone(colorPresets[0].input));
  let hamiltonState = $state(clone(hamiltonPresets[0].input));
  let dfaState = $state(clone(dfaPresets[0].input));
  let treeState = $state(clone(treePresets[0].input));
  let formulaState = $state(clone(formulaPresets[0].input));
  let circuitState = $state(clone(circuitPresets[0].input));
  let graphState = $state(clone(graphPresets[0].input));
  let miterState = $state(clone(miterPresets[0].input));
  let colorView = $state("circle");
  let hamiltonView = $state("circle");
  let treeRow = $state(0);
  let dfaFilter = $state("all");
  let dfaSort = $state("insert");
  let inspected = $state(null);
  let lastWitness = $state.raw(null);
  let lastResult = $state.raw(null);
  let lastElapsed = $state(0);
  let lastAddedWord = $state(null);
  let lastMin = $state(null);
  let lastReason = $state(null);
  let stale = $state(false);
  let pillText = $state("не решено");
  let pillKind = $state("");
  let verdictText = $state("Формула пересобрана. Нажмите «Решить».");
  let verdictKind = $state("");
  let wordInput = $state("");
  let wordStatusText = $state("");
  let wordStatusKind = $state("");
  let wordInputEl = $state(null);
  let wordListEl = $state(null);
  let chosen = $state({
    color: colorPresets[0].id,
    hamilton: hamiltonPresets[0].id,
    automaton: dfaPresets[0].id,
    tree: treePresets[0].id,
    formula: formulaPresets[0].id,
    circuit: circuitPresets[0].id,
    graph: graphPresets[0].id,
    miter: miterPresets[0].id,
  });

  function currentFormula() {
    if (mode === "color") return encodeColoring(colorState).formula;
    if (mode === "hamilton") return encodeHamilton(hamiltonState).formula;
    if (mode === "automaton") return encodeDfa(dfaState).formula;
    if (mode === "tree") return encodeTree(treeState).formula;
    if (mode === "formula") return encodeFormula(formulaState).formula;
    if (mode === "circuit") return encodeCircuit(circuitState).formula;
    if (mode === "miter") return encodeMiter(miterState).formula;
    return encodeGraph(graphState).formula;
  }

  function clauseTex(formula, clause) {
    return clause.lits
      .map((lit) => {
        const variable = formula.vars[Math.abs(lit) - 1];
        const label = variable?.tex ?? variable?.name ?? `x${Math.abs(lit)}`;
        return `${lit < 0 ? "\\neg " : ""}${label}`;
      })
      .join(" \\lor ");
  }

  function scenarioLabel() {
    if (mode === "color")
      return `${colorState.n} ${pluralRu(colorState.n, "вершина", "вершины", "вершин")} · ${colorState.k} ${pluralRu(colorState.k, "цвет", "цвета", "цветов")}`;
    if (mode === "hamilton")
      return `${hamiltonState.n} ${pluralRu(hamiltonState.n, "вершина", "вершины", "вершин")} · ${hamiltonState.edges.length} ${pluralRu(hamiltonState.edges.length, "ребро", "ребра", "рёбер")}`;
    if (mode === "automaton")
      return `${dfaState.words.length} ${pluralRu(dfaState.words.length, "слово", "слова", "слов")} · ${dfaState.k} сост.`;
    if (mode === "tree") return `3 переменные · глубина ${treeState.depth}`;
    if (mode === "formula") return `3 переменные · ${formulaState.gates} оп.`;
    if (mode === "circuit") return `3 переменные · ${circuitState.gates} вент.`;
    if (mode === "miter")
      return `${miterState.n} ${pluralRu(miterState.n, "вход", "входа", "входов")} · ${miterState.left.length + miterState.right.length} вент.`;
    return `${graphState.n} ${pluralRu(graphState.n, "вершина", "вершины", "вершин")} · ${graphState.triangleFree ? "без треугольников" : "степени"}`;
  }

  function witnessLabel() {
    if (!lastWitness) return "—";
    const witness = lastWitness.data;
    if (mode === "color") {
      const colors = new Set(witness.colors).size;
      return `${colors} ${pluralRu(colors, "цвет", "цвета", "цветов")}`;
    }
    if (mode === "hamilton") return `порядок из ${witness.order.length}`;
    if (mode === "automaton") {
      const states = witness.reachable.filter(Boolean).length;
      return `ДКА на ${states} ${pluralRu(states, "состояние", "состояния", "состояний")}`;
    }
    if (mode === "tree") return `дерево глубины ${witness.depth}`;
    if (mode === "formula") return `дерево разбора · ${witness.gates.length} оп.`;
    if (mode === "circuit") {
      const gates = witness.gates.length;
      return `${gates} ${pluralRu(gates, "вентиль", "вентиля", "вентилей")}`;
    }
    if (mode === "miter") return `вход ${witness.inputs.join("")}`;
    const edges = witness.edges.length;
    return `${edges} ${pluralRu(edges, "ребро", "ребра", "рёбер")}`;
  }

  const formulaInfo = $derived.by(() => {
    try {
      return { ok: true, formula: currentFormula(), message: "" };
    } catch (error) {
      return {
        ok: false,
        formula: null,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  });

  const formulaView = $derived.by(() => {
    if (!formulaInfo.ok) return null;
    const formula = formulaInfo.formula;
    const counts = new Map();
    for (const clause of formula.clauses) counts.set(clause.group, (counts.get(clause.group) ?? 0) + 1);
    const groups = [];
    let index = 0;
    for (const group of formula.groups) {
      const amount = counts.get(group.key) ?? 0;
      if (amount === 0) continue;
      index++;
      const clauses = formula.clauses
        .map((clause, clauseIndex) => ({ clause, clauseIndex }))
        .filter((item) => item.clause.group === group.key);
      groups.push({
        index,
        term: (index - 1) % 12,
        title: group.title,
        rule: group.rule,
        amount,
        amountLabel: pluralRu(amount, "дизъюнкт", "дизъюнкта", "дизъюнктов"),
        clauses: clauses
          .slice(0, 6)
          .map(({ clause, clauseIndex }) => ({ index: clauseIndex, tex: clauseTex(formula, clause) })),
        allClauses: clauses.map(({ clause, clauseIndex }) => ({
          index: clauseIndex,
          tex: clauseTex(formula, clause),
        })),
        more: Math.max(0, clauses.length - 6),
      });
    }
    const variableCount = formula.vars.length;
    const clauseCount = formula.clauses.length;
    const headText =
      `${variableCount} ${pluralRu(variableCount, "переменная", "переменные", "переменных")} · ` +
      `${clauseCount} ${pluralRu(clauseCount, "дизъюнкт", "дизъюнкта", "дизъюнктов")} · ` +
      `${index} ${pluralRu(index, "группа", "группы", "групп")}`;
    const lines = [`p cnf ${variableCount} ${clauseCount}`];
    for (const clause of formula.clauses) lines.push(clause.lits.join(" ") + " 0");
    const rawText = lines.slice(0, 302).join("\n") + (lines.length > 302 ? "\n…" : "");
    return { groups, headText, rawText };
  });

  const inspectionContext = $derived.by(() => {
    if (!formulaInfo.ok) return null;
    const formula = formulaInfo.formula;
    const model = lastResult?.model ?? null;
    if (mode === "color")
      return {
        kind: "color",
        formula,
        model,
        input: colorState,
        witness: lastWitness?.mode === "color" ? lastWitness.data : null,
      };
    if (mode === "hamilton")
      return {
        kind: "hamilton",
        formula,
        model,
        input: hamiltonState,
        witness: lastWitness?.mode === "hamilton" ? lastWitness.data : null,
      };
    if (mode === "automaton")
      return {
        kind: "automaton",
        formula,
        model,
        input: dfaState,
        witness: lastWitness?.mode === "automaton" ? lastWitness.data : null,
      };
    if (mode === "tree")
      return {
        kind: "tree",
        formula,
        model,
        input: treeState,
        witness: lastWitness?.mode === "tree" ? lastWitness.data : null,
      };
    if (mode === "formula")
      return {
        kind: "formula",
        formula,
        model,
        input: formulaState,
        witness: lastWitness?.mode === "formula" ? lastWitness.data : null,
      };
    if (mode === "circuit")
      return {
        kind: "circuit",
        formula,
        model,
        input: circuitState,
        witness: lastWitness?.mode === "circuit" ? lastWitness.data : null,
      };
    if (mode === "miter")
      return {
        kind: "miter",
        formula,
        model,
        input: miterState,
        witness: lastWitness?.mode === "miter" ? lastWitness.data : null,
      };
    return {
      kind: "graph",
      formula,
      model,
      input: graphState,
      witness: lastWitness?.mode === "graph" ? lastWitness.data : null,
    };
  });

  const inspection = $derived.by(() => {
    const context = inspectionContext;
    if (!context || !inspected) return null;
    if (inspected.kind === "clause") return describeClause(context, inspected.index);
    return describeVariable(context, inspected.id);
  });

  const theoryCells = $derived.by(() => {
    const spec = metaOf(mode);
    const formula = formulaInfo.ok ? formulaInfo.formula : null;
    const vars = formula ? formula.vars.length : 0;
    const clauses = formula ? formula.clauses.length : 0;
    const nonEmpty = formula ? new Set(formula.clauses.map((clause) => clause.group)).size : 0;
    return [
      { title: "Почему КНФ точна", text: spec.correctness },
      {
        title: "Размер формулы",
        text: `${spec.complexity} Сейчас: ${vars} ${pluralRu(vars, "переменная", "переменные", "переменных")}, ${clauses} ${pluralRu(clauses, "дизъюнкт", "дизъюнкта", "дизъюнктов")}, ${nonEmpty} ${pluralRu(nonEmpty, "группа", "группы", "групп")}.`,
      },
      {
        title: "Проверка свидетеля",
        text:
          mode === "miter"
            ? "Декодер проектирует модель на общие входы и проверяет, что выходы схем расходятся. SAT даёт различающий вход; UNSAT означает эквивалентность на всех входах."
            : "Декодер читает модель, строит объект и проверяет все ограничения. SAT означает, что свидетель прошёл проверку; UNSAT — что модели нет.",
      },
      { title: "Где это встречается", text: spec.context },
    ];
  });

  const pipelineStages = $derived.by(() => {
    const result = lastResult;
    const elapsed = result ? ` · ${timeLabel(lastElapsed)}` : "";
    const miterEquivalent = mode === "miter" && result && !result.model && !result.stats.limitHit;
    const stage3 = !result
      ? { value: "ждёт решения", state: "idle" }
      : result.stats.limitHit
        ? { value: `лимит · ${result.stats.nodes} уз.${elapsed}`, state: "warn" }
        : result.model
          ? { value: `SAT · ${result.stats.nodes} уз.${elapsed}`, state: "done" }
          : miterEquivalent
            ? { value: `UNSAT · ${result.stats.conflicts} конфл.${elapsed}`, state: "done" }
            : { value: `UNSAT · ${result.stats.conflicts} конфл.${elapsed}`, state: "fail" };
    const stage4 = !result
      ? { value: "—", state: "idle" }
      : result.model && lastWitness
        ? { value: witnessLabel(), state: "done" }
        : result.stats.limitHit
          ? { value: "—", state: "idle" }
          : miterEquivalent
            ? { value: "эквивалентны", state: "done" }
            : { value: "нет", state: "fail" };
    const formula = formulaInfo.ok ? formulaInfo.formula : null;
    return [
      { label: "Задача", value: scenarioLabel(), state: "done" },
      {
        label: "КНФ",
        value: formula
          ? `${formula.vars.length} перем. · ${formula.clauses.length} ${pluralRu(formula.clauses.length, "дизъюнкт", "дизъюнкта", "дизъюнктов")}`
          : "—",
        state: "done",
      },
      { label: "DPLL", ...stage3 },
      { label: "Свидетель", ...stage4 },
    ];
  });

  const metrics = $derived.by(() => {
    if (!lastResult || !formulaInfo.ok) return [];
    const result = lastResult;
    const formula = formulaInfo.formula;
    return [
      { label: "переменных", value: String(formula.vars.length) },
      { label: "дизъюнктов", value: String(formula.clauses.length) },
      { label: "ветвлений", value: String(result.stats.decisions) },
      { label: "распространений", value: String(result.stats.propagations) },
      { label: "конфликтов", value: String(result.stats.conflicts) },
      { label: "узлов", value: String(result.stats.nodes) },
      { label: "время", value: timeLabel(lastElapsed) },
    ];
  });

  const reference = $derived.by(() => {
    if (mode === "tree") {
      const preset = treePresets.find((item) => item.id === chosen.tree);
      if (!preset?.reference) return null;
      return { label: preset.label, text: decisionTreeText(preset.reference.tests, preset.reference.labels, preset.input.depth) };
    }
    if (mode === "formula") {
      const preset = formulaPresets.find((item) => item.id === chosen.formula);
      if (!preset?.reference) return null;
      return { label: preset.label, text: formulaText(preset.reference.gates) };
    }
    if (mode === "circuit") {
      const preset = circuitPresets.find((item) => item.id === chosen.circuit);
      if (!preset?.reference) return null;
      return { label: preset.label, text: circuitProgram(preset.reference.gates) };
    }
    return null;
  });

  const referencePreset = $derived.by(() => {
    if (mode === "tree") return treePresets.find((item) => item.id === chosen.tree) ?? null;
    if (mode === "formula") return formulaPresets.find((item) => item.id === chosen.formula) ?? null;
    if (mode === "circuit") return circuitPresets.find((item) => item.id === chosen.circuit) ?? null;
    return null;
  });

  const quest = $derived(metaOf(mode));
  const presets = $derived(
    presetsFor(mode).map((item) => ({ id: item.id, text: presetOptionLabel(mode, item) })),
  );

  const dfaEditor = $derived.by(() => {
    const accepted = dfaState.words.filter((word) => word.accept).length;
    const rejected = dfaState.words.length - accepted;
    const longest = dfaState.words.reduce((value, word) => Math.max(value, word.text.length), 0);
    const visible = dfaState.words
      .map((word, index) => ({ word, index }))
      .filter(({ word }) =>
        dfaFilter === "all" ? true : dfaFilter === "accept" ? word.accept : !word.accept,
      );
    if (dfaSort === "alpha") visible.sort((a, b) => a.word.text.localeCompare(b.word.text));
    else if (dfaSort === "length")
      visible.sort(
        (a, b) => a.word.text.length - b.word.text.length || a.word.text.localeCompare(b.word.text),
      );
    const filters = [
      { value: "all", label: "Все", count: accepted + rejected },
      { value: "accept", label: "Принятые", count: accepted },
      { value: "reject", label: "Отвергнутые", count: rejected },
    ];
    return { accepted, rejected, longest, visible, filters };
  });

  const graphStats = $derived.by(() => {
    const total = graphState.degrees.reduce((sum, degree) => sum + degree, 0);
    const even = total % 2 === 0;
    const edges = total / 2;
    const bound = mantelBound(graphState.n);
    const order = graphState.degrees.every((degree) => degree >= 0 && degree <= graphState.n - 1);
    const graphic = even && graphical(graphState.degrees);
    return { total, even, edges, bound, order, graphic };
  });

  const miterStats = $derived.by(() => {
    try {
      return miterCost(miterState);
    } catch {
      return null;
    }
  });
  const miterOutputCaption = $derived(
    (miterState.outputCount ?? 1) > 1
      ? `выходы — последние ${miterState.outputCount}`
      : "выход — последний",
  );

  function miterWireName(side, wire) {
    if (wire < miterState.n) return `x${wire + 1}`;
    return `${side === "left" ? "a" : "b"}${wire - miterState.n + 1}`;
  }

  function miterWireOptions(gateIndex) {
    return Array.from({ length: miterState.n + gateIndex }, (_, wire) => wire);
  }

  function setMiterGate(side, index, slot, rawValue) {
    const gate = miterState[side][index];
    if (!gate) return;
    if (slot === "type") {
      const next = GATE_TYPES.find((type) => type === rawValue);
      if (!next) return;
      gate.type = next;
      if (next === "NOT") gate.b = gate.a;
    } else {
      const value = Number(rawValue);
      const available = miterState.n + index;
      if (!Number.isInteger(value) || value < 0 || value >= available) return;
      if (slot === "a") gate.a = value;
      else if (slot === "b" && gate.type !== "NOT") gate.b = value;
    }
    markEdited();
    clearWordUi();
  }

  function addMiterGate(side) {
    const gates = miterState[side];
    if (gates.length >= 6) return;
    const wires = miterState.n + gates.length;
    gates.push({ type: "AND", a: wires - 1, b: 0 });
    markEdited();
    clearWordUi();
  }

  function removeMiterGate(side) {
    const gates = miterState[side];
    const minGates = Math.max(1, miterState.outputCount ?? 1);
    if (gates.length <= minGates) return;
    gates.pop();
    markEdited();
    clearWordUi();
  }

  function setMiterOutputCount(value) {
    const max = Math.min(3, miterState.left.length, miterState.right.length);
    if (!Number.isInteger(value) || value < 1 || value > max) return;
    if ((miterState.outputCount ?? 1) === value) return;
    miterState = { ...miterState, outputCount: value };
    markEdited();
    clearWordUi();
  }

  function clearWordUi() {
    wordInput = "";
    wordStatusText = "";
    wordStatusKind = "";
  }

  function setWordStatus(text, kind = "") {
    wordStatusText = text;
    wordStatusKind = kind;
  }

  function focusWordInput() {
    wordInputEl?.focus();
  }

  function reasonHeadline(reason) {
    if (!reason || reason.length <= 300) return reason;
    const branch = reason.indexOf(" (");
    const rawHead = branch > 0 ? reason.slice(0, branch) : `${reason.slice(0, 260).trimEnd()}…`;
    const head = /[.!?…]$/.test(rawHead) ? rawHead : `${rawHead}.`;
    const tail =
      reason.includes("Постоянных подкубов нет.") && !head.includes("Постоянных подкубов нет.")
        ? " Постоянных подкубов нет."
        : "";
    return `${head}${tail}`;
  }

  function resetSolution(message = "Формула пересобрана. Нажмите «Решить».") {
    inspected = null;
    lastWitness = null;
    lastResult = null;
    lastElapsed = 0;
    lastMin = null;
    lastReason = null;
    pillText = "не решено";
    pillKind = "";
    verdictText = message;
    verdictKind = "";
    stale = true;
  }

  function refreshFormula() {
    if (!formulaInfo.ok) {
      verdictText = `Формула не собрана: ${formulaInfo.message}`;
      verdictKind = "bad";
    }
  }

  function markEdited() {
    chosen[mode] = "custom";
    resetSolution();
    refreshFormula();
  }

  function applyParam(param, value) {
    if (param === "color-n") {
      colorState.n = value;
      colorState.edges = trimEdges(colorState.edges, value);
    } else if (param === "color-k") colorState.k = value;
    else if (param === "hamilton-n") {
      hamiltonState.n = value;
      hamiltonState.edges = trimEdges(hamiltonState.edges, value);
    } else if (param === "dfa-k") dfaState.k = value;
    else if (param === "tree-depth") treeState.depth = value;
    else if (param === "formula-gates") formulaState.gates = value;
    else if (param === "circuit-gates") circuitState.gates = value;
    else if (param === "graph-n") {
      const previous = graphState.degrees;
      graphState.n = value;
      graphState.degrees = Array.from({ length: value }, (_, index) =>
        Math.min(previous[index] ?? 2, value - 1),
      );
      if (graphState.degrees.reduce((sum, degree) => sum + degree, 0) % 2 !== 0) {
        const room = graphState.degrees.findIndex((degree) => degree < value - 1);
        if (room >= 0) graphState.degrees[room] += 1;
        else {
          const positive = graphState.degrees.findIndex((degree) => degree > 0);
          if (positive >= 0) graphState.degrees[positive] -= 1;
        }
      }
    }
    markEdited();
    clearWordUi();
  }

  function applyPreset(id) {
    if (id === "custom") return;
    if (mode === "color") {
      const preset = colorPresets.find((item) => item.id === id);
      if (!preset) return;
      colorState = clone(preset.input);
      colorView = id.startsWith("petersen") ? "canon" : "circle";
    } else if (mode === "hamilton") {
      const preset = hamiltonPresets.find((item) => item.id === id);
      if (!preset) return;
      hamiltonState = clone(preset.input);
      hamiltonView = id.startsWith("petersen") ? "canon" : "circle";
    } else if (mode === "automaton") {
      const preset = dfaPresets.find((item) => item.id === id);
      if (!preset) return;
      dfaState = clone(preset.input);
      dfaFilter = "all";
      lastAddedWord = null;
    } else if (mode === "tree") {
      const preset = treePresets.find((item) => item.id === id);
      if (!preset) return;
      treeState = clone(preset.input);
    } else if (mode === "formula") {
      const preset = formulaPresets.find((item) => item.id === id);
      if (!preset) return;
      formulaState = clone(preset.input);
    } else if (mode === "circuit") {
      const preset = circuitPresets.find((item) => item.id === id);
      if (!preset) return;
      circuitState = clone(preset.input);
    } else if (mode === "miter") {
      const preset = miterPresets.find((item) => item.id === id);
      if (!preset) return;
      miterState = clone(preset.input);
    } else {
      const preset = graphPresets.find((item) => item.id === id);
      if (!preset) return;
      graphState = clone(preset.input);
    }
    chosen[mode] = id;
    resetSolution("Пример загружен вместе с его ориентировочным бюджетом.");
    clearWordUi();
    solveCurrent();
  }

  function applyChallengeScenario() {
    selectMode("color");
    applyPreset("c5");
  }

  function randomize() {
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
      const next = Array.from({ length: k }, () =>
        Array.from({ length: 2 }, () => Math.floor(Math.random() * k)),
      );
      const accepting = Array.from({ length: k }, () => Math.random() < 0.5);
      const words = [];
      const seen = new Set();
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
    } else if (mode === "formula") {
      formulaState.gates = 2 + Math.floor(Math.random() * 2);
      const gates = Array.from({ length: formulaState.gates }, (_, index) => {
        const type = GATE_TYPES[Math.floor(Math.random() * GATE_TYPES.length)];
        const a = index === 0 ? Math.floor(Math.random() * 3) : 3 + index - 1;
        const b = type === "NOT" ? a : Math.floor(Math.random() * 3);
        return { type, a, b };
      });
      formulaState.f = Array.from({ length: 8 }, (_, row) => {
        const values = new Array(3 + gates.length).fill(false);
        for (let wire = 0; wire < 3; wire++) values[wire] = bitAt(row, wire) === 1;
        gates.forEach((gate, index) => {
          values[3 + index] = gateValue(gate.type, values[gate.a], values[gate.b]);
        });
        return values[3 + gates.length - 1] ? 1 : 0;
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
        const values = new Array(3 + gates.length).fill(false);
        for (let wire = 0; wire < 3; wire++) values[wire] = bitAt(row, wire) === 1;
        gates.forEach((gate, index) => {
          values[3 + index] = gateValue(gate.type, values[gate.a], values[gate.b]);
        });
        return values[3 + gates.length - 1] ? 1 : 0;
      });
    } else if (mode === "miter") {
      const randomSide = (count) =>
        Array.from({ length: count }, (_, gate) => {
          const wires = miterState.n + gate;
          const type = GATE_TYPES[Math.floor(Math.random() * GATE_TYPES.length)];
          const a = Math.floor(Math.random() * wires);
          const b = type === "NOT" ? a : Math.floor(Math.random() * wires);
          return { type, a, b };
        });
      const left = randomSide(1 + Math.floor(Math.random() * 3));
      const right = Math.random() < 0.4 ? clone(left) : randomSide(1 + Math.floor(Math.random() * 3));
      miterState = {
        n: miterState.n,
        left,
        right,
        outputCount: Math.min(miterState.outputCount ?? 1, left.length, right.length),
      };
    } else {
      const n = graphState.n;
      const edges = [];
      if (graphState.triangleFree) {
        const side = Array.from({ length: n }, () => Math.random() < 0.5);
        for (let u = 0; u < n; u++) {
          for (let v = u + 1; v < n; v++) {
            if (side[u] !== side[v] && Math.random() < 0.65) edges.push([u, v]);
          }
        }
      } else {
        edges.push(...randomEdges(n, 0.5));
      }
      const degrees = Array.from(
        { length: n },
        (_, vertex) => edges.filter(([u, v]) => u === vertex || v === vertex).length,
      );
      graphState.degrees = degrees;
      if (degrees.reduce((sum, degree) => sum + degree, 0) % 2 !== 0) {
        graphState.degrees[n - 1] = Math.min(n - 1, degrees[n - 1] + 1);
      }
    }
    markEdited();
    clearWordUi();
    solveCurrent();
  }

  function toggleGraphEdge(u, v) {
    if (mode === "color") colorState.edges = toggleEdge(colorState.edges, u, v);
    else if (mode === "hamilton") hamiltonState.edges = toggleEdge(hamiltonState.edges, u, v);
    markEdited();
    clearWordUi();
  }

  function setView(target, view) {
    if (target === "color") colorView = view;
    else if (target === "hamilton") hamiltonView = view;
    clearWordUi();
  }

  function selectRowFromInfo(info) {
    if (mode !== "tree" || !info) return;
    const row = info.highlights?.rows?.[0];
    if (row !== undefined) treeRow = row;
  }

  function selectClause(index) {
    if (inspected?.kind === "clause" && inspected.index === index) {
      inspected = null;
      return;
    }
    inspected = { kind: "clause", index };
    if (mode === "tree" && inspectionContext) {
      const info = inspectionContext.kind === "tree" ? describeClause(inspectionContext, index) : null;
      selectRowFromInfo(info);
    }
  }

  function selectVariable(id) {
    if (inspected?.kind === "variable" && inspected.id === id) {
      inspected = null;
      return;
    }
    inspected = { kind: "variable", id };
    if (mode === "tree" && inspectionContext) {
      const info = inspectionContext.kind === "tree" ? describeVariable(inspectionContext, id) : null;
      selectRowFromInfo(info);
    }
  }

  function clearInspection() {
    inspected = null;
  }

  function toggleTruth(row, action = "toggle") {
    const values = mode === "tree" ? treeState.f : mode === "formula" ? formulaState.f : circuitState.f;
    if (action === "unknown") {
      values[row] = values[row] === -1 ? 0 : -1;
    } else {
      values[row] = values[row] === 0 ? 1 : 0;
    }
    markEdited();
  }

  function fillTruth(value) {
    if (mode === "tree") treeState.f = new Array(8).fill(value);
    else if (mode === "formula") formulaState.f = new Array(8).fill(value);
    else if (mode === "circuit") circuitState.f = new Array(8).fill(value);
    markEdited();
    clearWordUi();
  }

  function fillDegrees(value) {
    const clamped = Math.max(0, Math.min(graphState.n - 1, value));
    graphState.degrees = Array.from({ length: graphState.n }, () => clamped);
    markEdited();
    clearWordUi();
  }

  function handleDegreeChange(index, target) {
    const value = Math.max(
      0,
      Math.min(graphState.n - 1, Math.round(Number(target.value))),
    );
    graphState.degrees[index] = value;
    target.value = String(value);
    markEdited();
    clearWordUi();
  }

  function setTriangleFree(checked) {
    graphState.triangleFree = checked;
    markEdited();
    clearWordUi();
  }

  function addWord(accept) {
    const text = normalizeWord(wordInput);
    if (text === null) {
      setWordStatus("Слово состоит из a и b, длина не больше 5.", "bad");
      focusWordInput();
      return;
    }
    const shown = text === "" ? "ε" : text;
    const existing = dfaState.words.find((word) => word.text === text);
    if (existing) {
      setWordStatus(
        `Слово ${shown} уже ${existing.accept ? "принято" : "отвергнуто"}. Перенесите его знаком.`,
        "warn",
      );
      focusWordInput();
      return;
    }
    if (dfaState.words.length >= 24) {
      setWordStatus("В словаре уже 24 слова: больше не поместится.", "warn");
      focusWordInput();
      return;
    }
    dfaState.words.push({ text, accept });
    lastAddedWord = dfaState.words.length - 1;
    window.setTimeout(() => {
      lastAddedWord = null;
    }, 1600);
    dfaFilter = "all";
    markEdited();
    clearWordUi();
    tick().then(() => {
      if (wordListEl) wordListEl.scrollTop = wordListEl.scrollHeight;
      focusWordInput();
    });
  }

  function handleWordKey(event) {
    if (event.key !== "Enter") return;
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    addWord(true);
  }

  function bulkWords(accept) {
    dfaState.words.forEach((word) => {
      word.accept = accept;
    });
    lastAddedWord = null;
    markEdited();
    clearWordUi();
  }

  function toggleWord(index) {
    const word = dfaState.words[index];
    if (word) word.accept = !word.accept;
    lastAddedWord = null;
    markEdited();
    clearWordUi();
  }

  function removeWord(index) {
    dfaState.words.splice(index, 1);
    lastAddedWord = null;
    markEdited();
    clearWordUi();
  }

  function solveScenario(built, witnessMode) {
    const started = performance.now();
    const result = solve(built.formula, 60000);
    const elapsed = performance.now() - started;
    stale = false;
    lastResult = result;
    lastElapsed = elapsed;
    lastWitness = null;
    lastMin = null;
    lastReason = null;

    if (result.model) {
      const witness = built.decode(result.model);
      if (!witness) {
        pillText = "ошибка";
        pillKind = "warn";
        verdictText = "Модель найдена, но не декодируется в объект. Это дефект кодировки.";
        verdictKind = "bad";
        return;
      }
      lastWitness = { mode: witnessMode, data: witness };
      pillText = "SAT";
      pillKind = "ok";
      verdictText =
        witnessMode === "miter"
          ? `SAT. Найден различающий вход ${witness.inputs.join("")}: схемы не эквивалентны.`
          : "SAT. Модель декодирована, объект проверен по исходным ограничениям.";
      verdictKind = "ok";
      const minimum = probeMinimum(witnessMode, {
        color: colorState,
        automaton: dfaState,
        tree: treeState,
        formula: formulaState,
        circuit: circuitState,
      });
      if (minimum) lastMin = minimum;
      return;
    }

    if (result.stats.limitHit) {
      pillText = "лимит";
      pillKind = "warn";
      verdictText = "Поиск остановлен по лимиту узлов. Формула не решена.";
      verdictKind = "warn";
      return;
    }

    const reason = built.unsatReason();
    lastReason = reason;
    pillText = "UNSAT";
    if (witnessMode === "miter") {
      pillKind = "ok";
      verdictText = `UNSAT. Митер невыполним: схемы эквивалентны на всех ${1 << miterState.n} входах.`;
      verdictKind = "ok";
    } else {
      pillKind = "no";
      verdictText = "UNSAT. Модели нет.";
      verdictKind = "bad";
    }
  }

  function solveCurrent() {
    if (mode === "color") solveScenario(encodeColoring(colorState), "color");
    else if (mode === "hamilton") solveScenario(encodeHamilton(hamiltonState), "hamilton");
    else if (mode === "automaton") solveScenario(encodeDfa(dfaState), "automaton");
    else if (mode === "tree") solveScenario(encodeTree(treeState), "tree");
    else if (mode === "formula") solveScenario(encodeFormula(formulaState), "formula");
    else if (mode === "circuit") solveScenario(encodeCircuit(circuitState), "circuit");
    else if (mode === "miter") solveScenario(encodeMiter(miterState), "miter");
    else solveScenario(encodeGraph(graphState), "graph");
  }

  function selectMode(next) {
    if (!next || next === mode) return;
    mode = next;
    dfaFilter = "all";
    lastAddedWord = null;
    clearWordUi();
    resetSolution();
    refreshFormula();
    solveCurrent();
  }

  function handleGlobalKey(event) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      solveCurrent();
    }
  }

  solveCurrent();
</script>

<svelte:window onkeydown={handleGlobalKey} />

<section class="card" style="border-top: 3px solid var(--accent)">
  <div class="segmented enc-modes" id="modes" role="group" aria-label="Задача кодирования">
    {#each SCENARIOS as item (item.id)}
      <button
        type="button"
        class={item.id === mode ? "active" : ""}
        data-mode={item.id}
        aria-pressed={item.id === mode ? "true" : "false"}
        onclick={() => selectMode(item.id)}
      >{item.label}</button>
    {/each}
  </div>

  <div class="enc-quest" id="quest">
    <span class="enc-kicker">Постановка</span>
    <h3>{quest.title}</h3>
    <RichText text={quest.problem} class="enc-problem" />
    <RichText text={quest.witness} class="enc-witness-def" />
  </div>

  <div class="enc-pipeline" id="pipeline" role="list" aria-label="Конвейер кодирования">
    {#each pipelineStages as stage, index (stage.label)}
      {#if index}
        <span class="enc-pipe-arrow" aria-hidden="true">→</span>
      {/if}
      <div class={`enc-pipe-stage ${stage.state}`} role="listitem">
        <span class="enc-pipe-kicker">{stage.label}</span>
        <b class="enc-pipe-value">{stage.value}</b>
      </div>
    {/each}
  </div>

  <p class="hint enc-quest-hint">Что попробовать: {quest.hint}</p>

  <div class="split enc-work">
    <div>
      <div class="enc-panel-head">
        <h3>Данные</h3>
        <div class="enc-panel-tools">
          <PresetPicker
            mode="select"
            label="Экземпляр"
            className="enc-preset"
            selectId="preset"
            value={chosen[mode]}
            groups={[{
              items: [
                { id: "custom", label: "своя" },
                ...presets.map((item) => ({ id: item.id, label: item.text })),
              ],
            }]}
            onChoose={applyPreset}
          />
          <button
            id="random"
            type="button"
            title="Сгенерировать случайные данные для текущего режима"
            onclick={randomize}
          >Случайно</button>
        </div>
      </div>

      <div id="editor">
        {#if mode === "color"}
          <div class="enc-row">
            <div class="field">
              <span class="field-label">Вершин</span>
              <select
                data-action="param"
                data-param="color-n"
                data-focus-key="param-color-n"
                aria-label="Число вершин"
                value={String(colorState.n)}
                onchange={(event) => applyParam("color-n", Number(event.currentTarget.value))}
              >
                {#each [3, 4, 5, 6, 7, 8, 9, 10] as value (value)}
                  <option value={String(value)}>{value}</option>
                {/each}
              </select>
            </div>
            <div class="field">
              <span class="field-label">Цветов</span>
              <div class="segmented" role="group" aria-label="Цветов">
                {#each [2, 3, 4, 5] as value (value)}
                  <button
                    type="button"
                    class={value === colorState.k ? "active" : ""}
                    data-action="param"
                    data-param="color-k"
                    data-value={String(value)}
                    data-focus-key={`param-color-k-${value}`}
                    aria-pressed={value === colorState.k ? "true" : "false"}
                    onclick={() => applyParam("color-k", value)}
                  >{value}</button>
                {/each}
              </div>
            </div>
            {#if colorState.n === 10}
              <div class="field">
                <span class="field-label">Вид</span>
                <div class="segmented" role="group" aria-label="Вид графа">
                  <button
                    type="button"
                    class={colorView === "circle" ? "active" : ""}
                    data-action="view"
                    data-view="circle"
                    data-target="color"
                    data-focus-key="view-color-circle"
                    aria-pressed={colorView === "circle" ? "true" : "false"}
                    onclick={() => setView("color", "circle")}
                  >круг</button>
                  <button
                    type="button"
                    class={colorView === "canon" ? "active" : ""}
                    data-action="view"
                    data-view="canon"
                    data-target="color"
                    data-focus-key="view-color-canon"
                    aria-pressed={colorView === "canon" ? "true" : "false"}
                    onclick={() => setView("color", "canon")}
                  >канон</button>
                </div>
              </div>
            {/if}
          </div>
          <EdgeList n={colorState.n} edges={colorState.edges} onToggle={toggleGraphEdge} />
          <GraphPreview n={colorState.n} edges={colorState.edges} view={colorView} />
          <p class="hint">Строка — первая вершина, число — вторая. Показаны только пары i &lt; j; клик по числу включает ребро.</p>
          <div class="enc-statline">
            <span class="enc-stat">вершин: {colorState.n}</span>
            <span class="enc-stat">рёбер: {colorState.edges.length}</span>
            <span class="enc-stat">цветов: {colorState.k}</span>
          </div>
        {:else if mode === "hamilton"}
          <div class="enc-row">
            <div class="field">
              <span class="field-label">Вершин</span>
              <select
                data-action="param"
                data-param="hamilton-n"
                data-focus-key="param-hamilton-n"
                aria-label="Число вершин"
                value={String(hamiltonState.n)}
                onchange={(event) => applyParam("hamilton-n", Number(event.currentTarget.value))}
              >
                {#each [4, 5, 6, 7, 8, 9, 10] as value (value)}
                  <option value={String(value)}>{value}</option>
                {/each}
              </select>
            </div>
            {#if hamiltonState.n === 10}
              <div class="field">
                <span class="field-label">Вид</span>
                <div class="segmented" role="group" aria-label="Вид графа">
                  <button
                    type="button"
                    class={hamiltonView === "circle" ? "active" : ""}
                    data-action="view"
                    data-view="circle"
                    data-target="hamilton"
                    data-focus-key="view-hamilton-circle"
                    aria-pressed={hamiltonView === "circle" ? "true" : "false"}
                    onclick={() => setView("hamilton", "circle")}
                  >круг</button>
                  <button
                    type="button"
                    class={hamiltonView === "canon" ? "active" : ""}
                    data-action="view"
                    data-view="canon"
                    data-target="hamilton"
                    data-focus-key="view-hamilton-canon"
                    aria-pressed={hamiltonView === "canon" ? "true" : "false"}
                    onclick={() => setView("hamilton", "canon")}
                  >канон</button>
                </div>
              </div>
            {/if}
          </div>
          <EdgeList n={hamiltonState.n} edges={hamiltonState.edges} onToggle={toggleGraphEdge} />
          <GraphPreview n={hamiltonState.n} edges={hamiltonState.edges} view={hamiltonView} />
          <p class="hint">Цикл ищется по рёбрам списка. Вершина 1 закреплена на первом месте, это поворот цикла.</p>
          <div class="enc-statline">
            <span class="enc-stat">вершин: {hamiltonState.n}</span>
            <span class="enc-stat">рёбер: {hamiltonState.edges.length}</span>
          </div>
        {:else if mode === "automaton"}
          <div class="enc-row">
            <div class="field">
              <span class="field-label">Состояний</span>
              <div class="segmented" role="group" aria-label="dfa-k">
                {#each [2, 3, 4] as value (value)}
                  <button
                    type="button"
                    class={value === dfaState.k ? "active" : ""}
                    data-action="param"
                    data-param="dfa-k"
                    data-value={String(value)}
                    data-focus-key={`param-dfa-k-${value}`}
                    aria-pressed={value === dfaState.k ? "true" : "false"}
                    onclick={() => applyParam("dfa-k", value)}
                  >{value}</button>
                {/each}
              </div>
            </div>
          </div>
          <div class="enc-word-add">
            <input
              type="text"
              data-field="word-input"
              data-focus-key="word-input"
              placeholder="слово из a и b или ε"
              aria-label="Новое слово"
              spellcheck="false"
              bind:this={wordInputEl}
              bind:value={wordInput}
              onkeydown={handleWordKey}
            />
            <div class="enc-word-actions">
              <button
                type="button"
                class="enc-add-accept"
                data-action="add-word"
                data-accept="1"
                data-focus-key="word-add-accept"
                onclick={() => addWord(true)}
              >Принять</button>
              <button
                type="button"
                class="enc-add-reject"
                data-action="add-word"
                data-accept="0"
                data-focus-key="word-add-reject"
                onclick={() => addWord(false)}
              >Отвергнуть</button>
            </div>
          </div>
          <div
            class={"enc-word-status" + (wordStatusKind ? " " + wordStatusKind : "")}
            data-field="word-status"
            role="status"
            aria-live="polite"
          >{wordStatusText}</div>
          <div class="enc-word-filter">
            <span class="field-label">Показать</span>
            <div class="segmented" role="group" aria-label="Фильтр словаря">
              {#each dfaEditor.filters as filter (filter.value)}
                <button
                  type="button"
                  class={filter.value === dfaFilter ? "active" : ""}
                  data-action="word-filter"
                  data-filter={filter.value}
                  data-focus-key={`word-filter-${filter.value}`}
                  aria-pressed={filter.value === dfaFilter ? "true" : "false"}
                  onclick={() => {
                    dfaFilter = filter.value;
                    clearWordUi();
                  }}
                >{filter.label} {filter.count}</button>
              {/each}
            </div>
          </div>
          <div class="enc-word-tools">
            <label class="enc-word-sort"><span>Порядок</span>
              <select
                data-action="word-sort"
                data-focus-key="word-sort"
                aria-label="Порядок слов"
                value={dfaSort}
                onchange={(event) => {
                  const value = event.currentTarget.value;
                  dfaSort = value === "alpha" || value === "length" ? value : "insert";
                  clearWordUi();
                }}
              >
                <option value="insert">добавление</option>
                <option value="alpha">A → Z</option>
                <option value="length">по длине</option>
              </select>
            </label>
            <div class="btn-row enc-word-bulk">
              <button
                type="button"
                class="ghost"
                data-action="word-bulk"
                data-accept="1"
                data-focus-key="word-bulk-accept"
                onclick={() => bulkWords(true)}
              >Все в принятые</button>
              <button
                type="button"
                class="ghost"
                data-action="word-bulk"
                data-accept="0"
                data-focus-key="word-bulk-reject"
                onclick={() => bulkWords(false)}
              >Все в отвергнутые</button>
            </div>
          </div>
          <div
            class="enc-word-bar"
            role="img"
            aria-label={`Принято ${dfaEditor.accepted}, отвергнуто ${dfaEditor.rejected}`}
          >
            {#if dfaEditor.accepted}
              <i class="accept" style={`flex: ${dfaEditor.accepted}`}></i>
            {/if}
            {#if dfaEditor.rejected}
              <i class="reject" style={`flex: ${dfaEditor.rejected}`}></i>
            {/if}
          </div>
          {#if dfaEditor.visible.length === 0}
            <p class="enc-empty">Список пуст.</p>
          {:else}
            <div class="enc-word-list" bind:this={wordListEl}>
              <table class="data enc-word-table">
                <thead>
                  <tr><th class="left">слово</th><th>статус</th><th></th></tr>
                </thead>
                <tbody>
                  {#each dfaEditor.visible as entry (entry.index)}
                    <tr class={`${entry.word.accept ? "accept" : "reject"}${entry.index === lastAddedWord ? " is-new" : ""}`}>
                      <td class="left mono">{entry.word.text === "" ? "ε" : entry.word.text}</td>
                      <td>
                        <button
                          type="button"
                          class={"enc-word-state " + (entry.word.accept ? "accept" : "reject")}
                          data-action="toggle-word"
                          data-index={String(entry.index)}
                          data-focus-key={`word-${entry.index}-state`}
                          aria-pressed={entry.word.accept ? "true" : "false"}
                          aria-label={`Слово ${entry.word.text === "" ? "ε" : entry.word.text}: ${entry.word.accept ? "принято" : "отвергнуто"}. Переключить`}
                          onclick={() => toggleWord(entry.index)}
                        >{entry.word.accept ? "принято" : "отвергнуто"}</button>
                      </td>
                      <td>
                        <button
                          type="button"
                          class="enc-word-remove"
                          data-action="remove-word"
                          data-index={String(entry.index)}
                          data-focus-key={`word-${entry.index}-remove`}
                          aria-label="Удалить слово"
                          onclick={() => removeWord(entry.index)}
                        >×</button>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
          <p class="hint">ε — пустое слово. Общий список сохраняет порядок; фильтр отделяет принятые слова от отвергнутых. Enter добавляет слово в принятые.</p>
          <div class="enc-statline">
            <span class="enc-stat">слов: {dfaState.words.length}</span>
            <span class="enc-stat ok">принято: {dfaEditor.accepted}</span>
            <span class="enc-stat bad">отвергнуто: {dfaEditor.rejected}</span>
            <span class="enc-stat">макс. длина: {dfaEditor.longest}</span>
          </div>
        {:else if mode === "tree"}
          <div class="enc-row">
            <div class="field">
              <span class="field-label">Глубина</span>
              <div class="segmented" role="group" aria-label="Глубина">
                {#each [1, 2, 3] as value (value)}
                  <button
                    type="button"
                    class={value === treeState.depth ? "active" : ""}
                    data-action="param"
                    data-param="tree-depth"
                    data-value={String(value)}
                    data-focus-key={`param-tree-depth-${value}`}
                    aria-pressed={value === treeState.depth ? "true" : "false"}
                    onclick={() => applyParam("tree-depth", value)}
                  >{value}</button>
                {/each}
              </div>
            </div>
          </div>
          <TruthTable values={treeState.f} onToggle={toggleTruth} />
          <div class="btn-row enc-quick">
            <button type="button" data-action="fill-truth" data-value="0" data-focus-key="truth-0" onclick={() => fillTruth(0)}>Все 0</button>
            <button type="button" data-action="fill-truth" data-value="1" data-focus-key="truth-1" onclick={() => fillTruth(1)}>Все 1</button>
          </div>
          <p class="hint">Клик по f переключает 0/1; Shift+клик или долгое нажатие — «?» (не важно). Глубина — максимальное число тестов на пути.</p>
        {:else if mode === "formula"}
          <div class="enc-row">
            <div class="field">
              <span class="field-label">Операций</span>
              <div class="segmented" role="group" aria-label="Операций">
                {#each [1, 2, 3, 4, 5] as value (value)}
                  <button
                    type="button"
                    class={value === formulaState.gates ? "active" : ""}
                    data-action="param"
                    data-param="formula-gates"
                    data-value={String(value)}
                    data-focus-key={`param-formula-gates-${value}`}
                    aria-pressed={value === formulaState.gates ? "true" : "false"}
                    onclick={() => applyParam("formula-gates", value)}
                  >{value}</button>
                {/each}
              </div>
            </div>
          </div>
          <TruthTable values={formulaState.f} onToggle={toggleTruth} />
          <div class="btn-row enc-quick">
            <button type="button" data-action="fill-truth" data-value="0" data-focus-key="truth-0" onclick={() => fillTruth(0)}>Все 0</button>
            <button type="button" data-action="fill-truth" data-value="1" data-focus-key="truth-1" onclick={() => fillTruth(1)}>Все 1</button>
          </div>
          <p class="hint">Базис — AND, OR, XOR и одноместный NOT; дерево разбора не переиспользует результаты. Клик по f — 0/1, Shift+клик или долгое нажатие — «?» (безразличный набор).</p>
        {:else if mode === "circuit"}
          <div class="enc-row">
            <div class="field">
              <span class="field-label">Вентилей</span>
              <div class="segmented" role="group" aria-label="Вентилей">
                {#each [1, 2, 3, 4, 5] as value (value)}
                  <button
                    type="button"
                    class={value === circuitState.gates ? "active" : ""}
                    data-action="param"
                    data-param="circuit-gates"
                    data-value={String(value)}
                    data-focus-key={`param-circuit-gates-${value}`}
                    aria-pressed={value === circuitState.gates ? "true" : "false"}
                    onclick={() => applyParam("circuit-gates", value)}
                  >{value}</button>
                {/each}
              </div>
            </div>
          </div>
          <TruthTable values={circuitState.f} onToggle={toggleTruth} />
          <div class="btn-row enc-quick">
            <button type="button" data-action="fill-truth" data-value="0" data-focus-key="truth-0" onclick={() => fillTruth(0)}>Все 0</button>
            <button type="button" data-action="fill-truth" data-value="1" data-focus-key="truth-1" onclick={() => fillTruth(1)}>Все 1</button>
          </div>
          <p class="hint">Базис: AND, OR, XOR, одноместный NOT. Схема читает только более ранние провода. Клик по f — 0/1, Shift+клик или долгое нажатие — «?» (безразличный набор).</p>
        {:else if mode === "miter"}
          <div class="enc-miter-cost">
            {#if miterStats}
              <span class="enc-stat">входов: {miterStats.inputs}</span>
              <span class="enc-stat">выходов: {miterStats.outputs}</span>
              <span class="enc-stat">вентилей: {miterStats.gates}</span>
              <span class="enc-stat">дизъюнктов: {miterStats.totalClauses} (вентили {miterStats.gateClauses} + митер {miterStats.miterClauses})</span>
              <span class="enc-stat">таблица: <Formula tex={`2^{${miterStats.inputs}} = ${miterStats.truthTableRows}`} /> строк / ≤ {miterStats.truthTableClauses} дизъюнктов</span>
            {/if}
          </div>
          <div class="enc-row">
            <div class="field">
              <span class="field-label">Выходов</span>
              <div class="segmented" role="group" aria-label="Число выходов митера">
                {#each [1, 2, 3] as value (value)}
                  {@const active = (miterState.outputCount ?? 1) === value}
                  <button
                    type="button"
                    class={active ? "active" : ""}
                    disabled={value > Math.min(miterState.left.length, miterState.right.length)}
                    aria-pressed={active}
                    onclick={() => setMiterOutputCount(value)}
                  >{value}</button>
                {/each}
              </div>
            </div>
          </div>
          <div class="enc-miter-editor">
            {#each ["left", "right"] as side (side)}
              <div class="enc-miter-side">
                <div class="enc-miter-side-head">
                  <b>Схема {side === "left" ? "A" : "B"}</b>
                  <span class="enc-count">{miterState[side].length} вент. · {miterOutputCaption}</span>
                </div>
                {#each miterState[side] as gate, index (index)}
                  <div class="enc-miter-gate">
                    <span class="enc-miter-gate-name">{side === "left" ? "a" : "b"}{index + 1}</span>
                    <select
                      data-action="miter-gate-type"
                      data-side={side}
                      data-gate={String(index)}
                      data-focus-key={`miter-${side}-${index}-type`}
                      aria-label={`Тип вентиля ${index + 1} схемы ${side === "left" ? "A" : "B"}`}
                      value={gate.type}
                      onchange={(event) => setMiterGate(side, index, "type", event.currentTarget.value)}
                    >
                      {#each GATE_TYPES as type (type)}
                        <option value={type}>{type}</option>
                      {/each}
                    </select>
                    <label>
                      <span>a</span>
                      <select
                        data-action="miter-gate-input"
                        data-side={side}
                        data-gate={String(index)}
                        data-slot="a"
                        data-focus-key={`miter-${side}-${index}-a`}
                        aria-label={`Вход a вентиля ${index + 1} схемы ${side === "left" ? "A" : "B"}`}
                        value={String(gate.a)}
                        onchange={(event) => setMiterGate(side, index, "a", event.currentTarget.value)}
                      >
                        {#each miterWireOptions(index) as wire (wire)}
                          <option value={String(wire)}>{miterWireName(side, wire)}</option>
                        {/each}
                      </select>
                    </label>
                    {#if gate.type !== "NOT"}
                      <label>
                        <span>b</span>
                        <select
                          data-action="miter-gate-input"
                          data-side={side}
                          data-gate={String(index)}
                          data-slot="b"
                          data-focus-key={`miter-${side}-${index}-b`}
                          aria-label={`Вход b вентиля ${index + 1} схемы ${side === "left" ? "A" : "B"}`}
                          value={String(gate.b)}
                          onchange={(event) => setMiterGate(side, index, "b", event.currentTarget.value)}
                        >
                          {#each miterWireOptions(index) as wire (wire)}
                            <option value={String(wire)}>{miterWireName(side, wire)}</option>
                          {/each}
                        </select>
                      </label>
                    {/if}
                  </div>
                {/each}
                <div class="enc-miter-actions">
                  <button
                    type="button"
                    data-action="miter-add-gate"
                    data-side={side}
                    data-focus-key={`miter-${side}-add`}
                    disabled={miterState[side].length >= 6}
                    onclick={() => addMiterGate(side)}
                  >Добавить вентиль</button>
                  <button
                    type="button"
                    data-action="miter-remove-gate"
                    data-side={side}
                    data-focus-key={`miter-${side}-remove`}
                    disabled={miterState[side].length <= Math.max(1, miterState.outputCount ?? 1)}
                    onclick={() => removeMiterGate(side)}
                  >Убрать последний</button>
                </div>
              </div>
            {/each}
          </div>
          <p class="hint">
            Вентиль читает только более ранние провода; при <Formula tex="k" /> выходах выходами считаются последние <Formula tex="k" /> вентилей каждой схемы.
            Цейтин кодирует вентиль 2–4 дизъюнктами: рост линеен по числу вентилей, тогда как таблица истинности перебирает <Formula tex="2^n" /> наборов и в худшем случае даёт <Formula tex="2^n" /> дизъюнктов. На малых <Formula tex="n" /> Цейтин может быть длиннее.
            У пресетов в решении рисуется вентильная схема, у своей схемы — LUT по таблице истинности.
          </p>
        {:else}
          <div class="enc-row">
            <div class="field">
              <span class="field-label">Вершин</span>
              <div class="segmented" role="group" aria-label="graph-n">
                {#each [4, 5, 6] as value (value)}
                  <button
                    type="button"
                    class={value === graphState.n ? "active" : ""}
                    data-action="param"
                    data-param="graph-n"
                    data-value={String(value)}
                    data-focus-key={`param-graph-n-${value}`}
                    aria-pressed={value === graphState.n ? "true" : "false"}
                    onclick={() => applyParam("graph-n", value)}
                  >{value}</button>
                {/each}
              </div>
            </div>
          </div>
          <div class="enc-degrees">
            {#each Array.from({ length: graphState.n }, (_, vertex) => vertex) as vertex (vertex)}
              <label class="enc-degree">
                <span>v{vertex + 1}</span>
                <input
                  type="number"
                  min="0"
                  max={String(graphState.n - 1)}
                  value={String(graphState.degrees[vertex] ?? 0)}
                  data-action="degree"
                  data-index={String(vertex)}
                  data-focus-key={`degree-${vertex}`}
                  aria-label={`Степень вершины ${vertex + 1}`}
                  onchange={(event) => handleDegreeChange(vertex, event.currentTarget)}
                />
              </label>
            {/each}
          </div>
          <div class="btn-row enc-quick">
            <button type="button" data-action="fill-degrees" data-value="2" data-focus-key="degrees-2" onclick={() => fillDegrees(2)}>Все 2</button>
            <button type="button" data-action="fill-degrees" data-value="3" data-focus-key="degrees-3" onclick={() => fillDegrees(3)}>Все 3</button>
            <button type="button" data-action="fill-degrees" data-value="0" data-focus-key="degrees-0" onclick={() => fillDegrees(0)}>Все 0</button>
          </div>
          <label class="enc-check">
            <input
              type="checkbox"
              data-field="triangle-free"
              data-focus-key="triangle-free"
              checked={graphState.triangleFree}
              onchange={(event) => setTriangleFree(event.currentTarget.checked)}
            />
            <span>без треугольников</span>
          </label>
          <p class="hint">Степень — число инцидентных рёбер. Сумма степеней обязана быть чётной.</p>
          <div class="enc-statline">
            <span class={"enc-stat" + (graphStats.even && graphStats.order ? " ok" : " bad")}>сумма: {graphStats.total}</span>
            <span class={"enc-stat" + (graphStats.even && graphStats.order ? " ok" : " bad")}>рукопожатие: {graphStats.even && graphStats.order ? "да" : "нет"}</span>
            <span class="enc-stat">рёбер: {Number.isInteger(graphStats.edges) ? graphStats.edges : "—"}</span>
            <span class={"enc-stat" + (graphStats.graphic ? " ok" : " bad")}>{graphStats.graphic ? "Эрдёш–Галлай: да" : "Эрдёш–Галлай: нет"}</span>
            {#if graphState.triangleFree && graphStats.even}
              <span class={"enc-stat" + (graphStats.edges > graphStats.bound ? " bad" : " ok")}>
                {graphStats.edges > graphStats.bound
                  ? `Мантель: нужно ${graphStats.edges} > ${graphStats.bound}`
                  : `Мантель: ${graphStats.edges} ≤ ${graphStats.bound}`}
              </span>
            {/if}
          </div>
        {/if}
        {#if mode === "tree" || mode === "formula" || mode === "circuit"}
          <div class="enc-reference" data-reference={reference ? "preset" : referencePreset ? "unsat" : "custom"}>
            <span class="enc-reference-title">
              {reference
                ? `Эталон · ${reference.label}`
                : referencePreset
                  ? `Пресет · ${referencePreset.label}`
                  : "Эталон"}
            </span>
            {#if reference}
              <pre class="enc-program">{reference.text}</pre>
              <p class="hint">Один из возможных эталонных вариантов; решатель может найти другую эквивалентную форму.</p>
            {:else if referencePreset}
              <p class="hint">У этого пресета при заданных параметрах решения нет: формула невыполнима (UNSAT).</p>
            {:else}
              <p class="hint">Функция своя — эталона нет: решение подбирает решатель.</p>
            {/if}
          </div>
        {/if}
      </div>
    </div>

    <div>
      <div class="enc-panel-head">
        <h3>Решатель</h3>
        <span id="verdict-pill" class={"pill" + (pillKind ? " " + pillKind : "")}>{pillText}</span>
      </div>
      <div class="btn-row">
        <button
          id="solve"
          class={"active" + (stale ? " is-stale" : "")}
          type="button"
          title="Решить (Ctrl+Enter)"
          onclick={solveCurrent}
        >Решить</button>
        <span class="enc-hotkey" aria-hidden="true">Ctrl ↵</span>
      </div>
      <div
        id="verdict"
        class={"status" + (verdictKind ? " " + verdictKind : "")}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >{verdictText}</div>
      <div class="metric-row" id="metrics">
        {#each metrics as item (item.label)}
          <div class="metric">
            <span class="k">{item.label}</span>
            <span class="v">{item.value}</span>
          </div>
        {/each}
      </div>
      <div class="enc-solution" id="solution">
        {#if lastResult}
          {#if lastResult.model}
            {#if lastWitness}
              {#if lastWitness.mode === "color"}
                <ColorWitness
                  witness={lastWitness.data}
                  n={colorState.n}
                  k={colorState.k}
                  view={colorView}
                  highlight={inspection?.highlights ?? null}
                />
              {:else if lastWitness.mode === "hamilton"}
                <HamiltonWitness
                  witness={lastWitness.data}
                  n={hamiltonState.n}
                  view={hamiltonView}
                  highlight={inspection?.highlights ?? null}
                />
              {:else if lastWitness.mode === "automaton"}
                <DfaWitness
                  witness={lastWitness.data}
                  k={dfaState.k}
                  highlight={inspection?.highlights ?? null}
                />
              {:else if lastWitness.mode === "tree"}
                <TreeWitness
                  witness={lastWitness.data}
                  treeRow={treeRow}
                  f={treeState.f}
                  highlight={inspection?.highlights ?? null}
                  onRow={(row) => {
                    treeRow = row;
                  }}
                />
              {:else if lastWitness.mode === "formula"}
                <FormulaWitness witness={lastWitness.data} highlight={inspection?.highlights ?? null} />
              {:else if lastWitness.mode === "circuit"}
                <CircuitWitness witness={lastWitness.data} highlight={inspection?.highlights ?? null} />
              {:else if lastWitness.mode === "miter"}
                <MiterWitness
                  input={miterState}
                  witness={lastWitness.data}
                  highlight={inspection?.highlights ?? null}
                  custom={chosen.miter === "custom"}
                />
              {:else}
                <GraphWitness
                  witness={lastWitness.data}
                  n={graphState.n}
                  triangleFree={graphState.triangleFree}
                  highlight={inspection?.highlights ?? null}
                />
              {/if}
              {#if lastMin}
                <div class="callout enc-min">{lastMin}</div>
              {/if}
            {:else}
              <div class="callout bad">
                <b>Модель найдена, но не декодируется в объект.</b>
                <span>Проверьте исходные ограничения: это дефект кодировки.</span>
              </div>
            {/if}
          {:else if lastResult.stats.limitHit}
            <div class="callout warn">Упростите задачу: DPLL не успел закрыть все ветки, а лимит узлов здесь фиксирован.</div>
          {:else if mode === "miter"}
            <div class="callout ok">
              <b>Эквивалентны</b>
              <span>{lastReason ?? `Митер невыполним: схемы совпадают на всех ${1 << miterState.n} входах.`}</span>
            </div>
            <MiterWitness
              input={miterState}
              witness={null}
              highlight={inspection?.highlights ?? null}
              custom={chosen.miter === "custom"}
            />
          {:else}
            <div class="callout bad">
              <b>{lastReason ? "Сертификат" : "Причина"}</b>
              <span>{lastReason ? reasonHeadline(lastReason) : "DPLL закрыл все ветки: каждая ветка поиска упирается в конфликт."}</span>
              {#if lastReason && lastReason.length > 300}
                <details class="enc-reason-details">
                  <summary>Подробный разбор ветвей</summary>
                  <span>{lastReason}</span>
                </details>
              {/if}
            </div>
          {/if}
        {:else}
          <div class="enc-placeholder">
            <b>Модель не построена</b>
            <span>
              {mode === "miter"
                ? "Запустите DPLL: он найдёт различающий вход или докажет эквивалентность схем."
                : "Запустите DPLL: декодер восстановит объект и проверит исходные ограничения."}
            </span>
          </div>
        {/if}
      </div>
    </div>
  </div>
</section>

<FormulaSection
  view={formulaView}
  selectedClause={inspected?.kind === "clause" ? inspected.index : null}
  onSelectClause={selectClause}
/>
{#if inspection}
  <WitnessInspector
    {inspection}
    onClause={selectClause}
    onVariable={selectVariable}
    onClose={clearInspection}
  />
{/if}
<TheorySection cells={theoryCells} />

<ChallengeCard
  title="Переменные кодировки раскраски"
  prompt={String.raw`Сколько булевых переменных используется в CNF-кодировке задачи 3-раскраски графа $C_5$ из пяти вершин?`}
  formulas={[String.raw`x_{v,c} \iff \text{вершина } v \text{ имеет цвет } c`, String.raw`5 \cdot 3 = ?`]}
  inputLabel="Число переменных"
  placeholder="число"
  accepted={["15", "пятнадцать"]}
  hint={String.raw`Для каждой пары «вершина-цвет» вводится своя переменная $x_{v,c}$.`}
  explanation={String.raw`Кодировка вводит по переменной $x_{v,c}$ на каждую пару из вершины и цвета: $5 \cdot 3 = 15$ переменных. Дизъюнкты затем запрещают пустую вершину, два цвета у вершины и одинаковые цвета на концах ребра.`}
  applyLabel="Открыть раскраску C5 на стенде"
  onApply={applyChallengeScenario}
/>
