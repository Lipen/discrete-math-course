<script>
  import Formula from "../shared/Formula.svelte";
  import * as Logic from "../../domain/logic";
  import { analyzeFormula } from "./model";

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

  function layoutTree(ast) {
    function placeTree(source, depth) {
      return {
        label: source.label,
        children: source.children.map((child) => placeTree(child, depth + 1)),
        depth,
        x: 0,
        y: 0,
      };
    }
    const root = placeTree(Logic.tree(ast), 0);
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
        node.x = 50 + leafIndex * ((width - 100) / Math.max(1, leaves.length - 1));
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
      nodes.push({ label: node.label, x: node.x, y: node.y, isLeaf });
      for (const child of node.children) {
        edges.push({ x1: node.x, y1: node.y + 18, x2: child.x, y2: child.y - 18 });
        walk(child);
      }
    }
    walk(root);
    return { width, height, edges, nodes };
  }

  function errorView(message) {
    return {
      tex: null,
      parseStatus: { kind: "bad", text: message },
      classification: { kind: "warn", text: "Формула не разобрана." },
      table: null,
      tree: null,
      metrics: null,
      trail: null,
    };
  }

  function buildFormulaView(text) {
    let ast;
    try {
      ast = Logic.parse(text);
    } catch (error) {
      return errorView(messageOf(error));
    }
    try {
      const vars = Logic.allVars(ast);
      if (vars.length > 6) throw new Error("Слишком много переменных для таблицы: " + vars.length + ".");
      const info = Logic.classify(ast, vars);
      const total = info.table.rows.length;
      const summary =
        info.kind === "tautology"
          ? "Тавтология: истинна на всех наборах, всего " + total + "."
          : info.kind === "contradiction"
            ? "Противоречие: ложно на всех наборах, всего " + total + "."
            : "Выполнима, но не тавтология: истинна на " + info.trueCount + " из " + total + " наборов.";
      return {
        tex: Logic.toTex(ast),
        parseStatus: { kind: "ok", text: "Формула разобрана. Переменных: " + vars.length + "." },
        classification: {
          kind: info.kind === "tautology" ? "ok" : info.kind === "contradiction" ? "bad" : "warn",
          text: summary,
        },
        table: info.table,
        tree: layoutTree(ast),
        metrics: { vars: vars.length, rows: total, trueCount: info.trueCount },
        trail: analyzeFormula(text, ast, info.table),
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
            vars.map((name, i) => name + "=" + firstBad.row.bits[i]).join(", ") +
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
  let formulaInputEl = $state(null);
  let lawLeftEl = $state(null);
  let lawRightEl = $state(null);

  const formulaView = $derived(buildFormulaView(formulaText));
  const lawView = $derived(buildLawView(lawLeftText, lawRightText));

  function readFormula() {
    if (formulaInputEl) formulaText = formulaInputEl.value;
  }

  function readLaw() {
    if (lawLeftEl) lawLeftText = lawLeftEl.value;
    if (lawRightEl) lawRightText = lawRightEl.value;
  }

  function applyPreset(formula) {
    formulaText = formula;
    if (formulaInputEl) formulaInputEl.value = formula;
  }

  function applyLawPreset(left, right) {
    lawLeftText = left;
    lawRightText = right;
    if (lawLeftEl) lawLeftEl.value = left;
    if (lawRightEl) lawRightEl.value = right;
  }
</script>

<section class="card">
  <div class="toolbar">
    <label class="field grow">Формула
      <input
        id="formula"
        class="formula-input"
        value={formulaText}
        spellcheck="false"
        autocomplete="off"
        bind:this={formulaInputEl}
        oninput={readFormula}
        onkeydown={(event) => {
          if (event.key === "Enter") readFormula();
        }}
      />
    </label>
    <button id="build" class="active" type="button" onclick={readFormula}>Построить</button>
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
      <div class="tt-wrap" id="truth-table">
        {#if formulaView.table}
          {@const table = formulaView.table}
          <table class="data">
            <thead>
              <tr>
                {#each table.vars as name}
                  <th>{name}</th>
                {/each}
                <th>f</th>
              </tr>
            </thead>
            <tbody>
              {#each table.rows as row}
                <tr class={row.value ? "hl" : ""}>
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
        {#if formulaView.tree}
          {@const layout = formulaView.tree}
          <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label="Дерево разбора">
            {#each layout.edges as edge}
              <line
                x1={edge.x1}
                y1={edge.y1}
                x2={edge.x2}
                y2={edge.y2}
                stroke="#b7ae9e"
                stroke-width="1.5"
              />
            {/each}
            {#each layout.nodes as node}
              <circle
                cx={node.x}
                cy={node.y}
                r="18"
                fill={node.isLeaf ? "#e8f0fb" : "#ffffff"}
                stroke={node.isLeaf ? "#2d5fa8" : "#7b7366"}
                stroke-width="1.5"
              />
              <text
                x={node.x}
                y={node.y + 5}
                text-anchor="middle"
                font-family="var(--mono)"
                font-size={node.isLeaf ? 13 : 16}
                font-weight="650"
                fill="#1d2733">{node.label}</text>
            {/each}
          </svg>
        {/if}
      </div>
      <p class="hint">Листья задают переменные. Внутренняя вершина задаёт связку, её дети задают подформулы.</p>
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
    </div>
  </div>
</section>

<section class="card">
  <h2>Проверить закон</h2>
  <p class="hint">Две формулы эквивалентны, если на каждом наборе переменных их значения совпадают.</p>
  <div class="toolbar">
    <label class="field grow">Левая часть
      <input
        id="law-left"
        class="formula-input"
        value={lawLeftText}
        spellcheck="false"
        autocomplete="off"
        bind:this={lawLeftEl}
        oninput={readLaw}
      />
    </label>
    <label class="field grow">Правая часть
      <input
        id="law-right"
        class="formula-input"
        value={lawRightText}
        spellcheck="false"
        autocomplete="off"
        bind:this={lawRightEl}
        oninput={readLaw}
      />
    </label>
    <button id="law-check" class="active" type="button" onclick={readLaw}>Сравнить</button>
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
            <tr class={row.bad ? "hl" : ""}>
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
