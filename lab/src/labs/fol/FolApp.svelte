<script lang="ts">
  import { pointToward } from "../../core/graph";
  import * as FOL from "../../domain/fol";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";

  type ScenarioName = "witness" | "counter" | "order";

  interface Scenario {
    formula: string;
    p: number[];
    q: number[];
    r: Array<[number, number]>;
  }

  interface ParseResult {
    ast: FOL.Formula | null;
    error: string | null;
  }

  type Trace =
    | { kind: "no-quantifier" }
    | {
        kind: "quantifier";
        variable: string;
        rows: FOL.QuantifierRow[];
        picked: number | null;
        why: string;
      }
    | null;

  interface GraphEdge {
    kind: "line" | "path";
    d?: string;
    x1?: number;
    y1?: number;
    x2?: number;
    y2?: number;
    className: string;
  }

  const INITIAL_FORMULA = "∀x ∃y R(x, y)";
  const SCENARIOS: Record<ScenarioName, Scenario> = {
    witness: { formula: "∃x P(x)", p: [2], q: [], r: [] },
    counter: { formula: "∀x P(x)", p: [1, 2], q: [1], r: [] },
    order: {
      formula: "∀x ∃y R(x, y)",
      p: [1],
      q: [1, 2],
      r: [
        [1, 1],
        [2, 2],
        [3, 1],
      ],
    },
  };
  const EXAMPLES: Array<{ name: string; formula: string }> = [
    { name: "импликация", formula: "∀x (P(x) → Q(x))" },
    { name: "контрпример", formula: "∃x (P(x) ∧ ¬Q(x))" },
    { name: "свой y", formula: "∀x ∃y R(x, y)" },
    { name: "общий y", formula: "∃y ∀x R(x, y)" },
    { name: "де Морган", formula: "¬∀x P(x) ↔ ∃x ¬P(x)" },
  ];
  const scenarioTex = (formula: string): string => FOL.toTex(FOL.parse(formula));
  const SCENARIO_TEX: Record<ScenarioName, string> = {
    witness: scenarioTex(SCENARIOS.witness.formula),
    counter: scenarioTex(SCENARIOS.counter.formula),
    order: scenarioTex(SCENARIOS.order.formula),
  };
  const EXAMPLE_TEX: Record<string, string> = Object.fromEntries(
    EXAMPLES.map((example) => [example.formula, scenarioTex(example.formula)]),
  );
  const SIZES = [2, 3, 4, 5];
  const PRED_NAMES: Array<"P" | "Q"> = ["P", "Q"];
  const LEFT_AST = FOL.parse("∀x ∃y R(x, y)");
  const RIGHT_AST = FOL.parse("∃y ∀x R(x, y)");
  const LEFT_TEX = FOL.toTex(LEFT_AST);
  const RIGHT_TEX = FOL.toTex(RIGHT_AST);

  let n = $state(3);
  let pSet = $state<Set<number>>(new Set([1]));
  let qSet = $state<Set<number>>(new Set([1, 2]));
  let rSet = $state<Set<string>>(new Set(["1,1", "2,2", "3,1"]));
  let scenario = $state<ScenarioName | null>(null);
  let inputText = $state(INITIAL_FORMULA);
  let committedText = $state(INITIAL_FORMULA);
  let selectedQuantifier = $state<number | null>(0);
  let selectedPrenexStep = $state<number | null>(null);

  const domain = $derived(Array.from({ length: n }, (_, i) => i + 1));
  const model = $derived({
    domain,
    preds: { P: pSet, Q: qSet, R: rSet },
  });

  const parsed = $derived.by((): ParseResult => {
    try {
      const ast = FOL.parse(committedText);
      const free = FOL.freeVars(ast);
      if (free.size) throw new Error("Свободные переменные: " + Array.from(free).join(", "));
      return { ast, error: null };
    } catch (error) {
      return { ast: null, error: error instanceof Error ? error.message : String(error) };
    }
  });

  const formulaKind = $derived(parsed.error !== null ? "ошибка" : "замкнутая");

  const scopeModel = $derived.by(() => {
    const list: FOL.QuantifierScope[] = parsed.ast ? FOL.quantifierScopes(parsed.ast) : [];
    const byNode = new Map<FOL.Formula, number>();
    for (const scope of list) byNode.set(scope.node, scope.index);
    return { list, byNode };
  });

  const activeQuantifier = $derived(
    parsed.ast && selectedQuantifier !== null && selectedQuantifier >= 0 && selectedQuantifier < scopeModel.list.length
      ? selectedQuantifier
      : null,
  );

  const activeScope = $derived(activeQuantifier === null ? null : (scopeModel.list[activeQuantifier] ?? null));

  const scopeSummary = $derived.by(() => {
    if (!parsed.ast) return "";
    if (!scopeModel.list.length) return "Кванторов нет: показана вся формула.";
    const scope = activeScope;
    if (!scope) return "Показана вся формула целиком.";
    return "Область действия " + quantifierSymbol(scope.type) + scope.variable + ": " + scopeBodyText(scope.body);
  });

  function quantifierSymbol(kind: "forall" | "exists"): string {
    return kind === "forall" ? "∀" : "∃";
  }

  function quantifierWord(kind: "forall" | "exists"): string {
    return kind === "forall" ? "Квантор всеобщности" : "Квантор существования";
  }

  function scopeBodyText(body: FOL.Formula): string {
    const text = FOL.toPlain(body);
    return FOL.quantifierBodyNeedsParens(body) ? "(" + text + ")" : text;
  }

  function quantifierLabel(kind: "forall" | "exists", variable: string, body: FOL.Formula): string {
    return quantifierWord(kind) + " " + variable + ". Область действия: " + scopeBodyText(body);
  }

  function selectQuantifier(index: number | null): void {
    selectedQuantifier = index;
  }

  function prenexStepLabel(kind: "input" | FOL.PrenexStepKind): string {
    switch (kind) {
      case "input":
        return "старт";
      case "eliminate":
        return "связки";
      case "negate":
        return "отрицание";
      case "rename":
        return "имена";
      case "pull":
        return "вынос";
    }
  }

  function skolemSymbolText(symbol: FOL.SkolemSymbol): string {
    return symbol.kind === "const" ? symbol.name : symbol.name + "(" + symbol.args.join(", ") + ")";
  }

  function skolemSymbolNote(symbol: FOL.SkolemSymbol): string {
    if (symbol.kind === "const") return "константа: левее нет ∀";
    return "функция от " + symbol.args.map((variable) => "∀" + variable).join(", ");
  }

  const verdict = $derived.by(() => {
    if (parsed.error !== null) return { text: parsed.error, kind: "bad" };
    const ast = parsed.ast;
    if (!ast) return { text: "", kind: "" };
    const value = FOL.evalFormula(ast, {}, model);
    return {
      text: value ? "Истина в этой модели." : "Ложь в этой модели.",
      kind: value ? "ok" : "bad",
    };
  });

  const trace = $derived.by((): Trace => {
    if (parsed.error !== null) return null;
    const formula = parsed.ast;
    if (!formula) return null;
    if (formula.type !== "forall" && formula.type !== "exists") {
      return { kind: "no-quantifier" };
    }
    const rows = FOL.quantifierRows(formula, model) ?? [];
    let picked: number | null = null;
    if (formula.type === "exists") picked = rows.find((row) => row.truth)?.value ?? null;
    else picked = rows.find((row) => !row.truth)?.value ?? null;

    let why: string;
    if (formula.type === "forall") {
      const bad = rows.find((row) => !row.truth);
      why = bad
        ? "Контрпример: " + formula.variable + " = " + bad.value + "."
        : "Все элементы дают 1.";
    } else {
      const good = rows.find((row) => row.truth);
      why = good
        ? "Свидетель: " + formula.variable + " = " + good.value + "."
        : "Свидетеля нет: все значения 0.";
    }
    return { kind: "quantifier", variable: formula.variable, rows, picked, why };
  });

  const preprocessing = $derived.by(() => {
    const ast = parsed.ast;
    if (!ast) return null;
    const prenex = FOL.prenexNormalForm(ast);
    const skolem = FOL.skolemizePrenex(prenex.formula);
    const states: Array<{
      kind: "input" | FOL.PrenexStepKind;
      title: string;
      detail: string;
      formula: FOL.Formula;
    }> = [
      {
        kind: "input",
        title: "Исходная формула",
        detail: "Текущая формула из поля ввода; следующие шаги равносильны ей.",
        formula: ast,
      },
      ...prenex.steps.map((step) => ({
        kind: step.kind,
        title: step.title,
        detail: step.detail,
        formula: step.formula,
      })),
    ];
    const prefixText = prenex.prefix.length
      ? prenex.prefix.map((item) => quantifierSymbol(item.type) + item.variable).join(" ")
      : "нет кванторов";
    const skolemPrefixText = skolem.prefix.length
      ? skolem.prefix.map((variable) => "∀" + variable).join(" ")
      : "нет ∀-кванторов";
    return { prenex, skolem, states, prefixText, skolemPrefixText };
  });

  const activePreprocessIndex = $derived.by(() => {
    if (!preprocessing) return 0;
    if (selectedPrenexStep === null) return preprocessing.states.length - 1;
    return Math.min(Math.max(selectedPrenexStep, 0), preprocessing.states.length - 1);
  });

  const activePreprocessStep = $derived(
    preprocessing ? (preprocessing.states[activePreprocessIndex] ?? preprocessing.states[0]) : null,
  );

  const rCaption = $derived.by(() => {
    const pairs: string[] = [];
    for (const x of model.domain) {
      for (const y of model.domain) {
        if (model.preds.R.has(x + "," + y)) pairs.push("(" + x + "," + y + ")");
      }
    }
    return pairs.length ? "R = {" + pairs.join(", ") + "}" : "R = ∅";
  });

  const graph = $derived.by(() => {
    const width = 460;
    const height = 320;
    const cx = width / 2;
    const cy = 180;
    const radius = n === 2 ? 95 : 90;
    const coords = model.domain.map((_value, index) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * index) / n;
      return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
    });
    const edgeGap = 30;
    const edges: GraphEdge[] = [];

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (!model.preds.R.has(model.domain[i] + "," + model.domain[j])) continue;
        const a = coords[i];
        const b = coords[j];
        if (i === j) {
          edges.push({
            kind: "path",
            d:
              "M " +
              (a.x - 15) +
              " " +
              (a.y - 26) +
              " C " +
              (a.x - 45) +
              " " +
              (a.y - 70) +
              ", " +
              (a.x + 45) +
              " " +
              (a.y - 70) +
              ", " +
              (a.x + 15) +
              " " +
              (a.y - 26),
            className: "fol-edge fol-loop",
          });
          continue;
        }
        const mutual = i < j && model.preds.R.has(model.domain[j] + "," + model.domain[i]);
        if (mutual) {
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const ox = (-dy / len) * 20;
          const oy = (dx / len) * 20;
          const firstControl = { x: mx + ox, y: my + oy };
          const secondControl = { x: mx - ox, y: my - oy };
          const firstStart = pointToward(a, firstControl, edgeGap);
          const firstEnd = pointToward(b, firstControl, edgeGap);
          const secondStart = pointToward(b, secondControl, edgeGap);
          const secondEnd = pointToward(a, secondControl, edgeGap);
          edges.push({
            kind: "path",
            d:
              "M " +
              firstStart.x +
              " " +
              firstStart.y +
              " Q " +
              firstControl.x +
              " " +
              firstControl.y +
              " " +
              firstEnd.x +
              " " +
              firstEnd.y,
            className: "fol-edge",
          });
          edges.push({
            kind: "path",
            d:
              "M " +
              secondStart.x +
              " " +
              secondStart.y +
              " Q " +
              secondControl.x +
              " " +
              secondControl.y +
              " " +
              secondEnd.x +
              " " +
              secondEnd.y,
            className: "fol-edge",
          });
        } else {
          const start = pointToward(a, b, edgeGap);
          const end = pointToward(b, a, edgeGap);
          edges.push({
            kind: "line",
            x1: start.x,
            y1: start.y,
            x2: end.x,
            y2: end.y,
            className: "fol-edge",
          });
        }
      }
    }

    const nodes = model.domain.map((value, index) => ({ value, ...coords[index] }));
    return { width, height, edges, nodes };
  });

  const order = $derived.by(() => {
    const left = FOL.evalFormula(LEFT_AST, {}, model);
    const right = FOL.evalFormula(RIGHT_AST, {}, model);

    const rows = model.domain.map((x) => ({
      x,
      witness: model.domain.find((y) => model.preds.R.has(x + "," + y)) ?? null,
    }));
    const columns = model.domain.map((y) => ({
      y,
      full: model.domain.every((x) => model.preds.R.has(x + "," + y)),
    }));
    const emptyRows = rows.filter((row) => row.witness === null).map((row) => row.x);
    const fullColumns = columns.filter((column) => column.full).map((column) => column.y);

    const leftWhy = emptyRows.length
      ? "Пустая строка: x = " + emptyRows.join(", ") + "."
      : "В каждой строке есть хотя бы одна 1.";
    const rightWhy = fullColumns.length
      ? "Общий столбец: y = " + fullColumns.join(", ") + "."
      : "Нет столбца, заполненного единицами целиком.";

    let orderVerdict: { text: string; kind: string };
    if (left && right) {
      orderVerdict = {
        text: "Общий y существует, поэтому обе формулы истинны. Порядок не мешает.",
        kind: "ok",
      };
    } else if (left) {
      orderVerdict = {
        text: "Слева у каждого x есть свой y. Справа одного общего y нет, поэтому формулы не равносильны.",
        kind: "warn",
      };
    } else {
      orderVerdict = {
        text: "Слева есть строка без единого y. Общего y тогда быть не может, и обе формулы ложны.",
        kind: "bad",
      };
    }

    return {
      left,
      right,
      rows,
      columns,
      leftWhy,
      rightWhy,
      leftStatus: {
        text: left ? "Истина на этой модели." : "Ложь на этой модели.",
        kind: left ? "ok" : "bad",
      },
      rightStatus: {
        text: right ? "Истина на этой модели." : "Ложь на этой модели.",
        kind: right ? "ok" : "bad",
      },
      verdict: orderVerdict,
    };
  });

  function commitFormula(text: string): void {
    inputText = text;
    committedText = text;
    scenario = null;
    selectedQuantifier = 0;
    selectedPrenexStep = null;
  }

  function applyScenario(name: ScenarioName): void {
    const next = SCENARIOS[name];
    n = 3;
    pSet = new Set(next.p);
    qSet = new Set(next.q);
    rSet = new Set(next.r.map(([x, y]) => x + "," + y));
    commitFormula(next.formula);
    scenario = name;
  }

  function applyChallengeScenario(): void {
    n = 2;
    pSet = new Set();
    qSet = new Set();
    rSet = new Set(["1,2", "2,1"]);
    commitFormula(INITIAL_FORMULA);
  }

  function setSize(size: number): void {
    if (size === n) return;
    const next = FOL.initialModel(size);
    n = size;
    pSet = next.preds.P;
    qSet = next.preds.Q;
    rSet = next.preds.R;
    scenario = null;
  }

  function sizeKeydown(event: KeyboardEvent): void {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const target = event.target instanceof Element ? event.target : null;
    const container = target?.closest<HTMLElement>("#domain-size");
    if (!container) return;
    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>("button[data-value]"));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + step + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[next].focus();
    const value = Number(buttons[next].dataset.value);
    if (!Number.isNaN(value)) setSize(value);
  }

  function togglePredicate(name: "P" | "Q", value: number): void {
    const set = name === "P" ? new Set(pSet) : new Set(qSet);
    if (set.has(value)) set.delete(value);
    else set.add(value);
    if (name === "P") pSet = set;
    else qSet = set;
    scenario = null;
  }

  function toggleR(x: number, y: number): void {
    const key = x + "," + y;
    const next = new Set(rSet);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    rSet = next;
    scenario = null;
  }

  function randomModel(): void {
    pSet = new Set(domain.filter(() => Math.random() < 0.5));
    qSet = new Set(domain.filter(() => Math.random() < 0.5));
    const next = new Set<string>();
    for (const x of domain) {
      for (const y of domain) if (Math.random() < 0.35) next.add(x + "," + y);
    }
    rSet = next;
    scenario = null;
  }

  function reset(): void {
    n = 3;
    pSet = new Set([1]);
    qSet = new Set([1, 2]);
    rSet = new Set(["1,1", "2,2", "3,1"]);
    commitFormula(INITIAL_FORMULA);
  }

  function submitFormula(event: Event): void {
    event.preventDefault();
    commitFormula(inputText);
  }
</script>

{#snippet termNode(term: FOL.Term)}{#if term.type === "const"}<span class="fol-f-num">{term.value}</span>{:else if term.type === "var"}<span class="fol-f-var">{term.name}</span>{:else}<span class="fol-f-fn">{term.name}</span>{#if term.args.length > 0}<span class="fol-f-paren">(</span>{#each term.args as arg, index (index)}{#if index > 0}<span class="fol-f-sep">,</span>{" "}{/if}{@render termNode(arg)}{/each}<span class="fol-f-paren">)</span>{/if}{/if}{/snippet}
{#snippet formulaNode(node: FOL.Formula, parentPrec: number, interactive: boolean)}{@const prec = FOL.formulaPrecedence(node)}{@const wrap = prec < parentPrec}{#if wrap}<span class="fol-f-paren">(</span>{/if}{#if node.type === "const"}<span class="fol-f-const">{node.value ? "⊤" : "⊥"}</span>{:else if node.type === "atom"}<span class="fol-f-atom"><span class="fol-f-pred">{node.pred}</span><span class="fol-f-paren">(</span>{#each node.args as arg, index (index)}{#if index > 0}<span class="fol-f-sep">,</span>{" "}{/if}{@render termNode(arg)}{/each}<span class="fol-f-paren">)</span></span>{:else if node.type === "eq"}<span class="fol-f-atom">{@render termNode(node.a)}{" "}<span class="fol-f-op">=</span>{" "}{@render termNode(node.b)}</span>{:else if node.type === "not"}<span class="fol-f-op">¬</span>{@render formulaNode(node.a, FOL.precedenceOfType("not"), interactive)}{:else if node.type === "and" || node.type === "or" || node.type === "impl" || node.type === "iff"}{@const leftPrec = node.type === "impl" || node.type === "iff" ? prec + 1 : prec}{@render formulaNode(node.a, leftPrec, interactive)}{" "}<span class="fol-f-op">{node.type === "and" ? "∧" : node.type === "or" ? "∨" : node.type === "impl" ? "→" : "↔"}</span>{" "}{@render formulaNode(node.b, prec, interactive)}{:else}{@const qIndex = interactive ? (scopeModel.byNode.get(node) ?? -1) : -1}{@const selected = interactive && qIndex >= 0 && activeQuantifier === qIndex}{#if interactive}<button type="button" class={`fol-q-token${selected ? " is-selected" : ""}`} aria-pressed={selected ? "true" : "false"} aria-label={quantifierLabel(node.type, node.variable, node.body)} onclick={() => selectQuantifier(qIndex >= 0 ? qIndex : null)}>{quantifierSymbol(node.type)}{node.variable}</button>{:else}<span class="fol-f-quant">{quantifierSymbol(node.type)}{node.variable}</span>{/if}<span class={`fol-f-body${selected ? " is-active" : ""}${interactive ? "" : " is-static"}`}>{#if FOL.quantifierBodyNeedsParens(node.body)}<span class="fol-f-paren">(</span>{@render formulaNode(node.body, 0, interactive)}<span class="fol-f-paren">)</span>{:else}{@render formulaNode(node.body, 0, interactive)}{/if}</span>{/if}{#if wrap}<span class="fol-f-paren">)</span>{/if}{/snippet}

<section class="fol-scenarios" id="scenarios" aria-labelledby="scenarios-title">
  <div class="fol-scenarios-head">
    <h2 id="scenarios-title">Сценарии</h2>
    <p>Готовые модели, с которых можно начать. Дальше меняйте всё руками.</p>
  </div>
  <div class="fol-scenario-grid">
    <button
      class={`fol-scenario${scenario === "witness" ? " is-active" : ""}`}
      type="button"
      data-scenario="witness"
      onclick={() => applyScenario("witness")}
    >
      <span class="fol-scenario-name">Свидетель</span>
      <span class="fol-scenario-formula"><Formula tex={SCENARIO_TEX.witness} /></span>
      <span class="fol-scenario-note">{"P = {2}, домен 3"}</span>
    </button>
    <button
      class={`fol-scenario${scenario === "counter" ? " is-active" : ""}`}
      type="button"
      data-scenario="counter"
      onclick={() => applyScenario("counter")}
    >
      <span class="fol-scenario-name">Контрпример</span>
      <span class="fol-scenario-formula"><Formula tex={SCENARIO_TEX.counter} /></span>
      <span class="fol-scenario-note">{"P = {1,2}, домен 3"}</span>
    </button>
    <button
      class={`fol-scenario${scenario === "order" ? " is-active" : ""}`}
      type="button"
      data-scenario="order"
      onclick={() => applyScenario("order")}
    >
      <span class="fol-scenario-name">Порядок</span>
      <span class="fol-scenario-formula"><Formula tex={SCENARIO_TEX.order} /></span>
      <span class="fol-scenario-note">слева истина, справа ложь</span>
    </button>
  </div>
</section>

<section class="card fol-workbench" aria-labelledby="model-title">
  <div class="fol-toolbar">
    <div class="field">
      <span class="field-label">Домен</span>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions (стрелки переключают настоящие кнопки внутри радиогруппы) -->
      <div
        class="segmented"
        id="domain-size"
        role="group"
        aria-label="Размер домена"
        onkeydown={sizeKeydown}
      >
        {#each SIZES as size (size)}
          <button
            type="button"
            data-value={size}
            class:active={n === size}
            aria-pressed={n === size ? "true" : "false"}
            onclick={() => setSize(size)}
          >{size}</button>
        {/each}
      </div>
    </div>
    <div class="fol-toolbar-actions">
      <button id="random" type="button" onclick={randomModel}>Случайная модель</button>
      <button id="reset" type="button" onclick={reset}>Сброс</button>
    </div>
  </div>

  <div class="fol-work-grid">
    <section class="fol-model" aria-labelledby="model-title">
      <div class="fol-panel-head">
        <div>
          <h2 id="model-title">Модель</h2>
          <p class="fol-panel-note">Числа это элементы домена. P и Q включаются на каждом элементе отдельно.</p>
        </div>
        <div class="fol-counts" id="counts" aria-live="polite">
          <span>|P| = {pSet.size}</span>
          <span>|Q| = {qSet.size}</span>
        </div>
      </div>

      <div class="fol-domain" id="domain" aria-label="Элементы домена">
        {#each domain as value (value)}
          <div class="fol-element">
            <span class="fol-element-index">{value}</span>
            <div class="fol-preds">
              {#each PRED_NAMES as name (name)}
                {@const active = name === "P" ? pSet.has(value) : qSet.has(value)}
                <button
                  class={`fol-pred ${name.toLowerCase()}${active ? " on" : ""}`}
                  type="button"
                  aria-pressed={active ? "true" : "false"}
                  aria-label={"Предикат " + name + " на элементе " + value + (active ? ", включён" : ", выключен")}
                  data-focus-key={"fol-" + name + "-" + value}
                  onclick={() => togglePredicate(name, value)}
                >{name}</button>
              {/each}
            </div>
          </div>
        {/each}
      </div>

      <div class="fol-r-head">
        <div>
          <h3>R(x,y)</h3>
          <p class="fol-panel-note">Направленное отношение: строка это x, столбец это y. Граф строится по матрице.</p>
        </div>
      </div>
      <div class="fol-r-body">
        <div class="fol-r-view" id="r-matrix">
          <table class="fol-r-table">
            <caption class="sr-only">Отношение R: строка x, столбец y</caption>
            <thead>
              <tr>
                <th scope="col"></th>
                {#each domain as y (y)}
                  <th scope="col">y={y}</th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each domain as x (x)}
                <tr>
                  <th scope="row">x={x}</th>
                  {#each domain as y (y)}
                    {@const key = x + "," + y}
                    {@const on = rSet.has(key)}
                    <td>
                      <button
                        type="button"
                        class={`fol-r-cell${on ? " on" : ""}${x === y ? " diag" : ""}`}
                        aria-pressed={on ? "true" : "false"}
                        aria-label={"R(" + x + "," + y + ")" + (on ? ", есть" : ", нет")}
                        data-focus-key={"fol-R-" + key}
                        onclick={() => toggleR(x, y)}
                      >{on ? "1" : "0"}</button>
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <div class="fol-r-graph" id="r-graph">
          <svg
            viewBox={`0 0 ${graph.width} ${graph.height}`}
            role="img"
            aria-label="Граф отношения R"
            class="fol-r-graph-svg"
          >
            <defs>
              <marker
                id="fol-arrow"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" class="fol-arrow-head" />
              </marker>
            </defs>
            {#each graph.edges as edge, index (index)}
              {#if edge.kind === "line"}
                <line
                  x1={edge.x1}
                  y1={edge.y1}
                  x2={edge.x2}
                  y2={edge.y2}
                  class={edge.className}
                  marker-end="url(#fol-arrow)"
                />
              {:else}
                <path d={edge.d} class={edge.className} marker-end="url(#fol-arrow)" />
              {/if}
            {/each}
            {#each graph.nodes as node (node.value)}
              <circle cx={node.x} cy={node.y} r="24" class="fol-gnode" />
              <text x={node.x} y={node.y + 5} text-anchor="middle" class="fol-glabel">{node.value}</text>
            {/each}
          </svg>
        </div>
      </div>
      <div class="fol-r-caption" id="r-caption">{rCaption}</div>
    </section>

    <section class="fol-formula" aria-labelledby="formula-title">
      <div class="fol-panel-head">
        <div>
          <h2 id="formula-title">Формула</h2>
          <p class="fol-panel-note">P и Q унарные, R бинарное. Формула должна быть замкнутой.</p>
        </div>
        <span class={parsed.error !== null ? "pill no" : "pill info"} id="formula-kind">{formulaKind}</span>
      </div>

      <form class="fol-formula-form" id="formula-form" onsubmit={submitFormula}>
        <label class="fol-input-label" for="formula-input">Введите формулу</label>
        <div class="fol-input-row">
          <input
            id="formula-input"
            type="text"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            aria-describedby="formula-kind"
            bind:value={inputText}
          />
          <button class="fol-check" id="formula-submit" type="submit">Проверить</button>
        </div>
      </form>

      <div class="fol-presets" id="presets" aria-label="Примеры формул">
        {#each EXAMPLES as example (example.formula)}
          <button
            class="fol-preset"
            type="button"
            title={example.formula}
            onclick={() => commitFormula(example.formula)}
          >
            <span class="fol-preset-name">{example.name}</span>
            <span class="fol-preset-formula"><Formula tex={EXAMPLE_TEX[example.formula] ?? example.formula} /></span>
          </button>
        {/each}
      </div>

      {#if parsed.ast && scopeModel.list.length}
        <div class="fol-scope-bar" id="scope-bar" role="group" aria-labelledby="scope-caption">
          <span class="fol-scope-caption" id="scope-caption">Область действия</span>
          <button
            type="button"
            class="fol-scope-all"
            aria-pressed={activeQuantifier === null ? "true" : "false"}
            aria-label="Показать всю формулу целиком"
            onclick={() => selectQuantifier(null)}
          >вся формула</button>
        </div>
      {/if}
      <div
        class={`formula-box fol-formula-view${parsed.error !== null ? " is-error" : ""}`}
        id="formula-tex"
        aria-live="polite"
      >
        {#if parsed.error !== null}
          {committedText}
        {:else if parsed.ast}
          <div class="fol-scope-canvas">
            <div class={`fol-f-formula${activeQuantifier === null ? " is-whole" : ""}`}>
              {@render formulaNode(parsed.ast, 0, true)}
            </div>
          </div>
        {/if}
      </div>
      {#if parsed.ast}
        <p class="fol-scope-summary" id="scope-summary" aria-live="polite">{scopeSummary}</p>
      {/if}
      <div
        class={`status ${verdict.kind}`}
        id="verdict"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >{verdict.text}</div>
      <div class="fol-trace" id="rows" aria-live="polite">
        {#if trace?.kind === "no-quantifier"}
          <div class="fol-trace-empty">
            <b>Формула не начинается с квантора</b>
            <p class="fol-why">Значение вычислено по всему дереву формулы.</p>
          </div>
        {:else if trace?.kind === "quantifier"}
          <div class="fol-trace-head">
            <span>переменная {trace.variable}</span>
            <span>тело</span>
          </div>
          <div class="fol-witness-row">
            {#each trace.rows as row (row.value)}
              <div
                class={`fol-witness-chip ${row.truth ? "yes" : "no"}${row.value === trace.picked ? " is-picked" : ""}`}
                aria-label={`${trace.variable} = ${row.value}, тело ${row.truth ? "истинно" : "ложно"}`}
              >
                <span class="fol-witness-index">{row.value}</span>
                <span class="fol-witness-truth">{row.truth ? "1" : "0"}</span>
              </div>
            {/each}
          </div>
          <p class="fol-why">{trace.why}</p>
        {/if}
      </div>
    </section>
  </div>
</section>

<section class="card fol-preprocess-card" id="preprocess" aria-labelledby="preprocess-title">
  <div class="fol-preprocess-head">
    <div>
      <h2 id="preprocess-title">Предварённая форма и сколемизация</h2>
      <p class="fol-preprocess-lead">
        Текущая формула из AST приводится к ПНФ равносильными шагами, затем каждый ∃ заменяется сколемовским символом. Модель, граф и проверка выше по-прежнему считаются по исходной формуле.
      </p>
    </div>
    <div class="fol-preprocess-pipeline" aria-hidden="true">
      <span>AST</span><i>→</i><span>ПНФ</span><i>→</i><span>∀-форма</span>
    </div>
  </div>

  {#if parsed.error !== null}
    <div class="status bad fol-preprocess-empty" id="preprocess-status" role="status">
      Сначала исправьте формулу: {parsed.error}
    </div>
  {:else if preprocessing && activePreprocessStep}
    <div class="fol-preprocess-grid">
      <section class="fol-prenex-panel" aria-labelledby="prenex-title">
        <div class="fol-preprocess-block-head">
          <div>
            <h3 id="prenex-title">1. Предварённая нормальная форма</h3>
            <p class="fol-panel-note">Каждый шаг равносилен предыдущему: связки, отрицания, свежие имена, вынос кванторов.</p>
          </div>
          <span class="pill info">
            {preprocessing.prenex.steps.length > 0 ? "Шагов: " + preprocessing.prenex.steps.length : "Уже ПНФ"}
          </span>
        </div>

        {#if preprocessing.prenex.steps.length > 0}
          <div class="fol-prenex-steps" role="group" aria-label="Шаги приведения к ПНФ">
            {#each preprocessing.states as step, index (index)}
              <button
                type="button"
                class={`fol-prenex-step${index === activePreprocessIndex ? " is-active" : ""}`}
                aria-pressed={index === activePreprocessIndex ? "true" : "false"}
                onclick={() => {
                  selectedPrenexStep = index;
                }}
              >
                <span class="fol-step-index">{index}</span>
                <span class="fol-step-body">
                  <span class="fol-step-title">{step.title}</span>
                  <span class="fol-step-detail">{step.detail}</span>
                </span>
                <span class="fol-step-kind">{prenexStepLabel(step.kind)}</span>
              </button>
            {/each}
          </div>
        {:else}
          <p class="fol-preprocess-note">
            Формула уже в ПНФ: все кванторы стоят в начале, у каждого своя переменная, а отрицания — только на атомах.
          </p>
        {/if}

        <div class="formula-box fol-preprocess-view" id="prenex-view" aria-live="polite">
          <div class="fol-f-formula">
            {@render formulaNode(activePreprocessStep.formula, 0, false)}
          </div>
        </div>

        {#if preprocessing.prenex.steps.length > 0}
          <p class="fol-preprocess-active-note">
            <b>{activePreprocessStep.title}.</b> {activePreprocessStep.detail}
          </p>
        {/if}

        <div class="fol-preprocess-summary" id="prenex-summary">
          <div class="fol-summary-row">
            <span class="fol-summary-label">Префикс ПНФ</span>
            <span class="fol-summary-value">{preprocessing.prefixText}</span>
          </div>
          <div class="fol-summary-row">
            <span class="fol-summary-label">Матрица</span>
            <span class="fol-summary-value">{FOL.toPlain(preprocessing.prenex.matrix)}</span>
          </div>
          <div class="fol-summary-row">
            <span class="fol-summary-label">Равносильность</span>
            <span class="fol-summary-value">ПНФ равносильна исходной формуле</span>
          </div>
        </div>
      </section>

      <section class="fol-skolem-panel" aria-labelledby="skolem-title">
        <div class="fol-preprocess-block-head">
          <div>
            <h3 id="skolem-title">2. Сколемизация</h3>
            <p class="fol-panel-note">Каждый ∃ заменяется свежей константой или функцией от всех кванторов ∀ левее него.</p>
          </div>
          <span class={preprocessing.skolem.symbols.length > 0 ? "pill warn" : "pill info"}>
            {preprocessing.skolem.symbols.length > 0
              ? "∃ заменено: " + preprocessing.skolem.symbols.length
              : "∃ нет"}
          </span>
        </div>

        {#if preprocessing.skolem.symbols.length > 0}
          <div class="fol-skolem-symbols" aria-label="Сколемовские символы">
            {#each preprocessing.skolem.symbols as symbol, index (index)}
              <div class="fol-skolem-symbol">
                <span class="fol-skolem-from">∃{symbol.variable}</span>
                <span class="fol-skolem-arrow">→</span>
                <span class="fol-skolem-term">{skolemSymbolText(symbol)}</span>
                <span class="fol-skolem-note">{skolemSymbolNote(symbol)}</span>
              </div>
            {/each}
          </div>
        {:else}
          <p class="fol-preprocess-note">В формуле нет кванторов существования — заменять нечего.</p>
        {/if}

        <div class="formula-box fol-preprocess-view" id="skolem-view" aria-live="polite">
          <div class="fol-f-formula">
            {@render formulaNode(preprocessing.skolem.formula, 0, false)}
          </div>
        </div>

        <div class="fol-preprocess-summary" id="skolem-summary">
          <div class="fol-summary-row">
            <span class="fol-summary-label">Универсальный префикс</span>
            <span class="fol-summary-value">{preprocessing.skolemPrefixText}</span>
          </div>
          <div class="fol-summary-row fol-clause-row">
            <span class="fol-summary-label">Дизъюнкты</span>
            {#if preprocessing.skolem.clauses.length > 0}
              <div class="fol-clause-list" aria-label="Дизъюнкты матрицы">
                {#each preprocessing.skolem.clauses as clause, index (index)}
                  <div class="fol-clause">
                    <span class="fol-clause-index">{index + 1}</span>
                    <span class="fol-clause-formula">{FOL.toPlain(clause)}</span>
                  </div>
                {/each}
              </div>
            {:else}
              <span class="fol-summary-value">нет дизъюнктов (матрица тождественно истинна)</span>
            {/if}
          </div>
        </div>

        <div class="status info fol-caveat" id="skolem-caveat" role="note">
          {#if preprocessing.skolem.symbols.length > 0}
            <b>Оговорка.</b> Сколемизация сохраняет только выполнимость, но не равносильность: формула и её сколемовская форма имеют разные модели. Например, ∃y P(y) и P(c) выполнимы на одних и тех же интерпретациях с точностью до значения c, но не равносильны.
          {:else}
            <b>Оговорка.</b> Кванторов ∃ нет, поэтому сколемизация ничего не меняет и формула остаётся равносильной исходной.
          {/if}
        </div>
      </section>
    </div>
  {/if}
</section>

<section class="card fol-order-card" aria-labelledby="order-title">
  <div class="fol-order-head">
    <div>
      <h2 id="order-title">Порядок кванторов</h2>
      <p>Одна и та же модель R. Слева у каждого x может быть свой y. Справа нужен один y, общий для всех x.</p>
    </div>
    <div class="fol-order-legend">
      <span><i class="fol-key-witness"></i>свидетель строки</span>
      <span><i class="fol-key-universal"></i>общий столбец</span>
    </div>
  </div>

  <div class="fol-order-layout">
    <article class="fol-order-side">
      <div class="formula-box" id="order-left"><Formula tex={LEFT_TEX} /></div>
      <div
        class={`status ${order.leftStatus.kind}`}
        id="order-left-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >{order.leftStatus.text}</div>
      <p class="fol-order-why" id="order-left-why">{order.leftWhy}</p>
    </article>

    <div class="fol-order-map-wrap">
      <div class="fol-order-map" id="order-map">
        <table class="fol-order-table" aria-label="Карта свидетелей для двух формул">
          <thead>
            <tr>
              <th scope="col"></th>
              {#each order.columns as column (column.y)}
                <th scope="col">y={column.y}</th>
              {/each}
              <th scope="col" class="fol-order-badge-head">∃y</th>
            </tr>
          </thead>
          <tbody>
            {#each order.rows as row (row.x)}
              <tr>
                <th scope="row">x={row.x}</th>
                {#each order.columns as column (column.y)}
                  {@const on = rSet.has(row.x + "," + column.y)}
                  <td
                    class={`fol-order-cell${on ? " on" : ""}${row.witness === column.y ? " is-witness" : ""}${column.full ? " is-universal" : ""}`}
                    aria-label={`R(${row.x},${column.y}) = ${on ? 1 : 0}`}
                  ><span>{on ? "1" : "0"}</span></td>
                {/each}
                <td
                  class={`fol-order-badge ${row.witness === null ? "no" : "ok"}`}
                  aria-label={`Строка x = ${row.x}${row.witness === null ? " без свидетеля" : ", свидетель y = " + row.witness}`}
                >{row.witness === null ? "0" : "1"}</td>
              </tr>
            {/each}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">∀x</th>
              {#each order.columns as column (column.y)}
                <td
                  class={`fol-order-badge ${column.full ? "ok" : "no"}`}
                  aria-label={`Столбец y = ${column.y}${column.full ? " общий для всех x" : " не общий"}`}
                >{column.full ? "1" : "0"}</td>
              {/each}
              <td class="fol-order-badge-head"></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="fol-order-map-note" id="order-map-note">
        Строки это x, столбцы это y. Подсвеченная клетка входит в общий столбец, обводка отмечает выбранного свидетеля строки.
      </p>
    </div>

    <article class="fol-order-side">
      <div class="formula-box" id="order-right"><Formula tex={RIGHT_TEX} /></div>
      <div
        class={`status ${order.rightStatus.kind}`}
        id="order-right-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >{order.rightStatus.text}</div>
      <p class="fol-order-why" id="order-right-why">{order.rightWhy}</p>
    </article>
  </div>

  <div
    class={`status ${order.verdict.kind}`}
    id="order-verdict"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >{order.verdict.text}</div>
</section>

<ChallengeCard
  title="Порядок кванторов"
  prompt={String.raw`Каков минимальный размер домена, на котором формула $\forall x\,\exists y\,R(x,y)$ истинна, а $\exists y\,\forall x\,R(x,y)$ ложна?`}
  formulas={[String.raw`\forall x\,\exists y\,R(x,y)`, String.raw`\exists y\,\forall x\,R(x,y)`]}
  inputLabel="Минимальный размер домена"
  placeholder="число"
  accepted={["2", "два"]}
  hint={String.raw`На домене из одного элемента ($|D| = 1$) оба утверждения совпадают. Перейдите к следующему размеру и постройте отношение, где каждому $x$ есть свой $y$, но нет общего $y$.`}
  explanation={String.raw`На $\{1,2\}$ с $R=\{(1,2),(2,1)\}$ для каждого $x$ есть свой $y$, но нет одного $y$, общего для обоих $x$. При $|D|=1$ оба утверждения эквивалентны, поэтому минимальный размер равен 2.`}
  applyLabel="Показать различие на стенде"
  onApply={applyChallengeScenario}
/>
