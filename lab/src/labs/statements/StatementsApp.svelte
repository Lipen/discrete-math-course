<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import * as Logic from "../../domain/logic";
  import { analyzeFormula, canonicalTermNote, defaultEvaluationRow, evaluateAnnotatedRow } from "./model";

  const presets = [
    ["A → (B → A)", "тавтология"],
    ["(A ∧ B) → A", "устранение конъюнкции"],
    ["A ∨ ¬A", "исключённое третье"],
    ["A ∧ ¬A", "противоречие"],
    ["A → B", "импликация"],
    ["¬(A ∧ B) ↔ (¬A ∨ ¬B)", "де Морган"],
    ["A ∧ (B ∨ C) ↔ (A ∧ B) ∨ (A ∧ C)", "дистрибутивность"],
  ];

  const lawPresets = [
    ["¬(A ∧ B)", "¬A ∨ ¬B", "де Морган"],
    ["A → B", "¬A ∨ B", "импликация"],
    ["A → B", "¬B → ¬A", "контрапозиция"],
    ["A ∨ (B ∧ C)", "(A ∨ B) ∧ (A ∨ C)", "дистрибутивность"],
  ];

  function messageOf(error) {
    return error instanceof Error ? error.message : String(error);
  }

  function layoutTree(annotated) {
    function placeTree(source, depth) {
      return {
        label: source.label,
        expr: source.expr,
        rule: source.rule,
        value: source.value,
        children: source.children.map((child) => placeTree(child, depth + 1)),
        depth,
        x: 0,
        y: 0,
      };
    }
    const root = placeTree(annotated, 0);
    const leaves = [];
    let maxDepth = 0;
    function collect(node, depth) {
      node.depth = depth;
      maxDepth = Math.max(maxDepth, depth);
      if (!node.children.length) leaves.push(node);
      for (const child of node.children) collect(child, depth + 1);
    }
    collect(root, 0);
    const width = Math.max(420, leaves.length * 84 + 80);
    const height = Math.max(220, (maxDepth + 1) * 82 + 50);
    let leafIndex = 0;
    function place(node) {
      if (!node.children.length) {
        node.x =
          leaves.length === 1 ? width / 2 : 50 + leafIndex * ((width - 100) / Math.max(1, leaves.length - 1));
        leafIndex++;
      } else {
        for (const child of node.children) place(child);
        node.x = node.children.reduce((sum, child) => sum + child.x, 0) / node.children.length;
      }
      node.y = 36 + node.depth * 82;
    }
    place(root);
    const edges = [];
    const nodes = [];
    function walk(node) {
      const isLeaf = !node.children.length;
      nodes.push({
        label: node.label,
        expr: node.expr,
        rule: node.rule,
        value: node.value,
        x: node.x,
        y: node.y,
        isLeaf,
      });
      for (const child of node.children) {
        edges.push({ x1: node.x, y1: node.y + 20, x2: child.x, y2: child.y - 20 });
        walk(child);
      }
    }
    walk(root);
    return { width, height, edges, nodes };
  }

  function errorView(message) {
    return {
      ast: null,
      tex: null,
      parseStatus: { kind: "bad", text: message },
      classification: { kind: "warn", text: "Формула не разобрана." },
      table: null,
      metrics: null,
      trail: null,
      normalForms: null,
    };
  }

  function buildFormulaView(text) {
    let ast;
    try {
      ast = Logic.parse(text);
    } catch (error) {
      return errorView(messageOf(error));
    }
    const vars = Logic.allVars(ast);
    if (vars.length > 6) {
      return {
        ast,
        tex: Logic.toTex(ast),
        parseStatus: { kind: "ok", text: "Формула разобрана. Переменных: " + vars.length + "." },
        classification: {
          kind: "warn",
          text:
            "Таблица истинности не строится: переменных " +
            vars.length +
            ", максимум 6. Формула разобрана, дерево и таблица скрыты.",
        },
        table: null,
        metrics: null,
        trail: null,
        normalForms: null,
      };
    }
    try {
      const info = Logic.classify(ast, vars);
      const total = info.table.rows.length;
      const summary =
        info.kind === "tautology"
          ? "Тавтология: истинна на всех наборах, всего " + total + "."
          : info.kind === "contradiction"
            ? "Противоречие: ложно на всех наборах, всего " + total + "."
            : "Выполнима, но не тавтология: истинна на " + info.trueCount + " из " + total + " наборов.";
      const trail = analyzeFormula(text, ast, info.table);
      return {
        ast,
        tex: Logic.toTex(ast),
        parseStatus: { kind: "ok", text: "Формула разобрана. Переменных: " + vars.length + "." },
        classification: {
          kind: info.kind === "tautology" ? "ok" : info.kind === "contradiction" ? "bad" : "warn",
          text: summary,
        },
        table: info.table,
        metrics: { vars: vars.length, rows: total, trueCount: info.trueCount },
        trail,
        normalForms: trail.normalForms,
      };
    } catch (error) {
      return errorView(messageOf(error));
    }
  }

  function buildLawView(leftText, rightText) {
    let leftAst;
    let rightAst;
    try {
      leftAst = Logic.parse(leftText);
      rightAst = Logic.parse(rightText);
    } catch (error) {
      return { status: { kind: "bad", text: messageOf(error) }, vars: [], rows: [], showTable: false };
    }
    const vars = Array.from(new Set(Logic.allVars(leftAst).concat(Logic.allVars(rightAst)))).sort();
    if (vars.length > 6) {
      return {
        status: { kind: "bad", text: "Слишком много переменных для сравнения." },
        vars: [],
        rows: [],
        showTable: false,
      };
    }
    const table = Logic.truthTable(leftAst, vars);
    const rightTable = Logic.truthTable(rightAst, vars);
    let firstBad = null;
    for (let i = 0; i < table.rows.length; i++) {
      const left = table.rows[i].value;
      const right = rightTable.rows[i].value;
      if (left !== right) {
        firstBad = { row: table.rows[i], left, right };
        break;
      }
    }
    const statusView = firstBad
      ? {
          kind: "bad",
          text:
            "Не эквивалентны. Контрпример: " +
            (vars.length ? vars.map((name, i) => name + "=" + firstBad.row.bits[i]).join(", ") : "без переменных") +
            ". Слева " +
            (firstBad.left ? 1 : 0) +
            ", справа " +
            (firstBad.right ? 1 : 0) +
            ".",
        }
      : { kind: "ok", text: "Эквивалентны на всех " + table.rows.length + " наборах." };
    const rows = table.rows.map((row, i) => {
      const right = rightTable.rows[i];
      return { bits: row.bits, left: row.value, right: right.value, bad: row.value !== right.value };
    });
    return { status: statusView, vars, rows, showTable: true };
  }

  let formulaText = $state("A → (B → A)");
  let lawLeftText = $state("¬(A ∧ B)");
  let lawRightText = $state("¬A ∨ ¬B");
  let selectedRow = $state(null);

  const formulaView = $derived(buildFormulaView(formulaText));
  const lawView = $derived(buildLawView(lawLeftText, lawRightText));
  const activeRow = $derived.by(() => {
    if (!formulaView.table) return 0;
    if (selectedRow !== null && selectedRow >= 0 && selectedRow < formulaView.table.rows.length) {
      return selectedRow;
    }
    return defaultEvaluationRow(formulaView.table);
  });
  const annotated = $derived.by(() => {
    if (!formulaView.ast || !formulaView.table) return null;
    return evaluateAnnotatedRow(formulaView.ast, formulaView.table, activeRow);
  });
  const treeLayout = $derived(annotated ? layoutTree(annotated.tree) : null);
  const normalForms = $derived(formulaView.normalForms);
  const canonical = $derived(normalForms ? normalForms.canonical : null);
  const activeRowInfo = $derived.by(() => {
    if (!formulaView.table) return null;
    return formulaView.table.rows[activeRow] ?? null;
  });
  const activeTerm = $derived.by(() => {
    if (!canonical || !activeRowInfo) return null;
    const form = activeRowInfo.value ? canonical.dnf : canonical.cnf;
    return form.terms.find((term) => term.row === activeRow) ?? null;
  });
  const rowCount = $derived(formulaView.table ? formulaView.table.rows.length : 0);
  const varCount = $derived(formulaView.table ? formulaView.table.vars.length : 0);

  function selectRow(index) {
    selectedRow = index;
  }

  function applyPreset(formula) {
    formulaText = formula;
    selectedRow = null;
  }

  function applyChallengeScenario() {
    applyPreset("(A ∨ B) → (A ∧ B)");
  }

  function applyLawPreset(left, right) {
    lawLeftText = left;
    lawRightText = right;
  }
</script>

<section class="card">
  <div class="toolbar">
    <label class="field grow">Формула
      <input
        id="formula"
        class="formula-input"
        spellcheck="false"
        autocomplete="off"
        bind:value={formulaText}
        oninput={() => {
          selectedRow = null;
        }}
      />
    </label>
  </div>
  <div class="btn-row" id="presets">
    {#each presets as [formula, title]}
      <button type="button" title={formula} onclick={() => applyPreset(formula)}>{title}</button>
    {/each}
  </div>
  <div class="formula-box" id="formula-tex" style="margin-top:12px">
    {#if formulaView.tex === null}...{:else}<Formula tex={formulaView.tex} />{/if}
  </div>
  <div
    class={`status ${formulaView.parseStatus.kind}`}
    id="parse-status"
    style="margin-top:10px"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >
    {formulaView.parseStatus.text}
  </div>
  <div
    class={`status ${formulaView.trail ? (formulaView.trail.warnings.length ? "warn" : "info") : "info"}`}
    id="precedence-status"
    style="margin-top:10px"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >
    {#if formulaView.trail}
      {#if formulaView.trail.warnings.length}
        {#each formulaView.trail.warnings as warning, index}
          <div style={index ? "margin-top:8px" : ""}>
            <strong>{warning.title}.</strong> {warning.text}
          </div>
        {/each}
      {:else}
        {formulaView.trail.precedenceSummary}
      {/if}
    {:else}
      Приоритеты и скобки проверяются после успешного разбора формулы.
    {/if}
  </div>
</section>

<section class="card">
  <h2>Ход разбора и вычисления</h2>
  <p class="hint">
    Трасса строится по текущей формуле: нормализация записи, токенизация, приоритеты связок, дерево разбора и
    вычисление на примере строки таблицы.
  </p>
  <div id="parse-trail" role="region" aria-label="Ход разбора и вычисления">
    {#if formulaView.trail}
      {@const trail = formulaView.trail}
      <div class="tt-wrap">
        <table class="data">
          <thead>
            <tr>
              <th>шаг</th>
              <th class="left">этап</th>
              <th class="left">результат</th>
            </tr>
          </thead>
          <tbody>
            {#each trail.steps as step}
              <tr>
                <td class="mono">{step.number}</td>
                <td class="left">
                  <strong>{step.title}</strong>
                  <div class="hint">{step.detail}</div>
                </td>
                <td class="left mono">{step.result}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p class="hint">Формула не разобрана — трасса появится после исправления ошибки.</p>
    {/if}
  </div>
</section>

<section class="card">
  <div class="split">
    <div>
      <h3>Таблица истинности</h3>
      <p class="hint">
        Нажмите номер строки, чтобы выбрать текущий набор: он подсвечивает терм СДНФ или СКНФ и значения подформул в дереве.
      </p>
      <div class="tt-wrap" id="truth-table">
        {#if formulaView.table}
          {@const table = formulaView.table}
          <table class="data">
            <thead>
              <tr>
                <th>#</th>
                {#each table.vars as name}
                  <th>{name}</th>
                {/each}
                <th>f</th>
              </tr>
            </thead>
            <tbody>
              {#each table.rows as row, index (index)}
                <tr class:hl={row.value} class:selected={activeRow === index}>
                  <td class="mono">
                    <button
                      type="button"
                      class={`stmt-row-pick${activeRow === index ? " active" : ""}`}
                      aria-label={`Строка ${index + 1}, набор ${row.bits.join("") || "без переменных"}, f = ${row.value ? 1 : 0}. Показать вычисление.`}
                      aria-pressed={activeRow === index}
                      onclick={() => selectRow(index)}
                    >{index + 1}</button>
                  </td>
                  {#each row.bits as bit}
                    <td class="mono">{bit}</td>
                  {/each}
                  <td class="mono"><Formula tex={row.value ? "1" : "0"} /></td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}
      </div>
      <div
        class={`status ${formulaView.classification.kind}`}
        id="classification"
        style="margin-top:10px"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {formulaView.classification.text}
      </div>
    </div>
    <div>
      <h3>Дерево разбора</h3>
      <div class="cube-wrap" id="tree">
        {#if treeLayout && annotated}
          {@const layout = treeLayout}
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            role="img"
            aria-label={`Дерево разбора со значениями подформул на наборе ${annotated.assignment}`}
          >
            {#each layout.edges as edge}
              <line class="stmt-tree-edge" x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} />
            {/each}
            {#each layout.nodes as node}
              <g class={`stmt-tree-node${node.isLeaf ? " is-leaf" : ""}${node.value ? " is-true" : " is-false"}`}>
                <title>{node.expr} = {node.value}: {node.rule}</title>
                <circle cx={node.x} cy={node.y} r="20" />
                <text class="stmt-tree-label" x={node.x} y={node.y - 2} text-anchor="middle">{node.label}</text>
                <text class="stmt-tree-value" x={node.x} y={node.y + 13} text-anchor="middle">{node.value}</text>
              </g>
            {/each}
          </svg>
        {/if}
      </div>
      <p class="hint">
        Листья задают переменные. Внутренняя вершина задаёт связку, её дети задают подформулы; нижнее число в кружке — значение на выбранном наборе.
      </p>
      <div class="metric-row" id="metrics">
        {#if formulaView.metrics}
          {@const metrics = formulaView.metrics}
          <div class="metric">
            <span class="k">переменных</span>
            <span class="v">{metrics.vars}</span>
          </div>
          <div class="metric">
            <span class="k">строк</span>
            <span class="v">{metrics.rows}</span>
          </div>
          <div class="metric">
            <span class="k">истин</span>
            <span class="v">{metrics.trueCount}</span>
          </div>
        {/if}
      </div>
      {#if annotated}
        <div class="stmt-annotated" id="annotated-eval" role="region" aria-label="Значения подформул на выбранном наборе">
          <h3>Подформулы на наборе <span class="mono">{annotated.assignment}</span></h3>
          <p class="hint">
            Строка {annotated.rowIndex + 1}: значение {annotated.value}. Список идёт снизу вверх, как в вычислении по определению.
          </p>
          <ol class="stmt-annotated-steps">
            {#each annotated.steps as step}
              <li>
                <span class="stmt-annotated-expr mono">{step.expr}</span>
                <span class="stmt-annotated-rule">{step.rule}</span>
                <span class={`stmt-annotated-val${step.value ? " is-true" : " is-false"}`}>{step.value}</span>
              </li>
            {/each}
          </ol>
        </div>
      {/if}
    </div>
  </div>
</section>

<section class="card" id="normal-forms">
  <h2>Нормальные формы: NNF, СДНФ и СКНФ</h2>
  {#if normalForms && canonical}
    {@const nnf = normalForms.nnf}
    <p class="hint">
      NNF убирает импликации, эквивалентности и отрицания над составными формулами по законам де Моргана и двойного
      отрицания. СДНФ собирается из строк с f = 1, СКНФ — из строк с f = 0.
    </p>
    <div
      class={`status ${normalForms.verified ? "ok" : "bad"}`}
      id="normal-forms-status"
      style="margin-bottom:12px"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {#if normalForms.verified}
        NNF совпадает с формулой на всех {rowCount} строках. СДНФ: {canonical.dnf.count} термов,{" "}
        {canonical.dnf.literalCount} литер; СКНФ: {canonical.cnf.count} термов, {canonical.cnf.literalCount} литер.
      {:else}
        NNF не совпала с таблицей истинности.
      {/if}
    </div>
    <h3>Отрицательная нормальная форма</h3>
    <div class="formula-box stmt-nnf-result" id="nnf-result">
      <Formula tex={nnf.tex} />
    </div>
    {#if nnf.alreadyNnf}
      <p class="hint">Формула уже в NNF: отрицания стоят только перед атомами.</p>
    {:else}
      <div class="stmt-nnf-origin">
        <span class="stmt-tag">исходная</span>
        <span class="mono">{nnf.original}</span>
      </div>
      <ol class="stmt-nnf-steps" id="nnf-steps">
        {#each nnf.steps as step}
          <li class="stmt-nnf-step">
            <div class="stmt-step-head">
              <span class="stmt-step-num mono">{step.number}</span>
              <strong class="stmt-step-law">{step.law}</strong>
              <span class="stmt-step-rule">{step.detail}</span>
            </div>
            <div class="stmt-step-formula"><Formula tex={step.tex} /></div>
          </li>
        {/each}
      </ol>
      {#if nnf.truncated}
        <p class="hint">Показаны первые шаги; остальные подформулы приведены теми же законами.</p>
      {/if}
    {/if}
    <h3>Канонические термы</h3>
    <div class="stmt-nf-grid" id="canonical-forms">
      <div class="stmt-nf-pane">
        <div class="stmt-pane-head">
          <h3>СДНФ</h3>
          <span class="stmt-count">{canonical.dnf.count} терм. · {canonical.dnf.literalCount} литер</span>
        </div>
        <p class="hint">Дизъюнкция минтермов для f = 1; минтерм истинен только на своём наборе.</p>
        {#if canonical.dnf.terms.length}
          <div class="stmt-terms" role="group" aria-label="Минтермы СДНФ">
            {#each canonical.dnf.terms as term, index (term.row)}
              {#if index > 0}<span class="stmt-op" aria-hidden="true">∨</span>{/if}
              <button
                type="button"
                class={`stmt-term${activeRow === term.row ? " active" : ""}`}
                aria-pressed={activeRow === term.row}
                aria-label={`Минтерм ${term.label} для набора ${term.assignment}: ${term.display}. Показать строку таблицы.`}
                data-row={term.row}
                data-kind="minterm"
                onclick={() => selectRow(term.row)}
              >
                <span class="stmt-term-idx">{term.label}</span>
                <span class="stmt-term-code">{term.display}</span>
              </button>
            {/each}
          </div>
        {:else}
          <div class="stmt-empty"><span class="mono">⊥</span><span>истинных строк нет</span></div>
        {/if}
      </div>
      <div class="stmt-nf-pane">
        <div class="stmt-pane-head">
          <h3>СКНФ</h3>
          <span class="stmt-count">{canonical.cnf.count} терм. · {canonical.cnf.literalCount} литер</span>
        </div>
        <p class="hint">Конъюнкция макстермов для f = 0; макстерм ложен только на своём наборе.</p>
        {#if canonical.cnf.terms.length}
          <div class="stmt-terms" role="group" aria-label="Макстермы СКНФ">
            {#each canonical.cnf.terms as term, index (term.row)}
              {#if index > 0}<span class="stmt-op" aria-hidden="true">∧</span>{/if}
              <button
                type="button"
                class={`stmt-term${activeRow === term.row ? " active" : ""}`}
                aria-pressed={activeRow === term.row}
                aria-label={`Макстерм ${term.label} для набора ${term.assignment}: ${term.display}. Показать строку таблицы.`}
                data-row={term.row}
                data-kind="maxterm"
                onclick={() => selectRow(term.row)}
              >
                <span class="stmt-term-idx">{term.label}</span>
                <span class="stmt-term-code">{term.display}</span>
              </button>
            {/each}
          </div>
        {:else}
          <div class="stmt-empty"><span class="mono">⊤</span><span>ложных строк нет</span></div>
        {/if}
      </div>
    </div>
    {#if activeTerm && activeRowInfo}
      <div
        class="stmt-witness"
        id="canonical-witness"
        role="status"
        aria-live="polite"
        data-row={activeRow}
        data-kind={activeTerm.kind}
      >
        <div class="stmt-witness-head">
          <h3>
            {activeTerm.kind === "minterm" ? "Текущий минтерм" : "Текущий макстерм"}
            <span class="mono">{activeTerm.label}</span>
          </h3>
          <span class="stmt-witness-assignment">
            строка {activeRow + 1} · набор {activeTerm.bits.length ? activeTerm.bits.join("") : "∅"} · {activeTerm.assignment}
          </span>
        </div>
        <div class="stmt-witness-term"><Formula tex={activeTerm.tex} /></div>
        <p class="stmt-witness-text">
          {canonicalTermNote(activeTerm.kind)}
          Всего литер в терме: {activeTerm.literals.length}; переменных в формуле: {varCount}.
        </p>
      </div>
    {/if}
  {:else}
    <p class="hint">Нормальные формы появятся после успешного разбора формулы.</p>
  {/if}
</section>

<section class="card">
  <h2>Проверить закон</h2>
  <p class="hint">Две формулы эквивалентны, если на каждом наборе переменных их значения совпадают.</p>
  <div class="toolbar">
    <label class="field grow">Левая часть
      <input
        id="law-left"
        class="formula-input"
        spellcheck="false"
        autocomplete="off"
        bind:value={lawLeftText}
      />
    </label>
    <label class="field grow">Правая часть
      <input
        id="law-right"
        class="formula-input"
        spellcheck="false"
        autocomplete="off"
        bind:value={lawRightText}
      />
    </label>
  </div>
  <div class="btn-row" id="law-presets">
    {#each lawPresets as [left, right, title]}
      <button type="button" onclick={() => applyLawPreset(left, right)}>{title}</button>
    {/each}
  </div>
  <div
    class={`status ${lawView.status.kind}`}
    id="law-status"
    style="margin-top:10px"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >
    {lawView.status.text}
  </div>
  <div class="tt-wrap" id="law-table" style="margin-top:10px">
    {#if lawView.showTable}
      <table class="data">
        <thead>
          <tr>
            {#each lawView.vars as name}
              <th>{name}</th>
            {/each}
            <th>левая</th>
            <th>правая</th>
          </tr>
        </thead>
        <tbody>
          {#each lawView.rows as row}
            <tr class={row.bad ? "bad-row" : ""}>
              {#each row.bits as bit}
                <td class="mono">{bit}</td>
              {/each}
              <td class="mono"><Formula tex={row.left ? "1" : "0"} /></td>
              <td class="mono"><Formula tex={row.right ? "1" : "0"} /></td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>
</section>

<ChallengeCard
  title="Ложные строки импликации"
  prompt={String.raw`Сколько строк таблицы истинности делают формулу $(A \lor B) \to (A \land B)$ ложной?`}
  formulas={[String.raw`(A \lor B) \to (A \land B)`, String.raw`\#\{(A,B) : (A \lor B) \to (A \land B) = 0\}`]}
  inputLabel="Число ложных строк"
  placeholder="число"
  accepted={["2", "две"]}
  hint={String.raw`Импликация ложна, когда левая часть истинна, а правая ложна. Проверьте четыре набора $(A,B)$.`}
  explanation={String.raw`На $(1,0)$ и $(0,1)$ дизъюнкция истинна, а конъюнкция ложна — ровно две ложные строки. На $(0,0)$ левая часть ложна, на $(1,1)$ обе истинны.`}
  applyLabel="Показать таблицу на стенде"
  onApply={applyChallengeScenario}
/>
