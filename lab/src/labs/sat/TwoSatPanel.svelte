<script>
  import Formula from "../shared/Formula.svelte";
  import {
    TWO_SAT_PRESETS,
    clauseImplicationsText,
    clauseText,
    formulaText,
    implicationEdgeText,
    nodeLabel,
    parseTwoSat,
    satisfiesTwoSat,
    solveTwoSat,
  } from "../../domain/sat/twosat";
  import { pluralRu } from "../../domain/counting";
  import TwoSatGraph from "./TwoSatGraph.svelte";

  let { input = $bindable(TWO_SAT_PRESETS[0].input) } = $props();
  let selectedClause = $state(null);
  let selectedEdge = $state(null);

  const parsed = $derived(parseTwoSat(input));
  const solution = $derived(parsed.ok ? solveTwoSat(parsed.formula) : null);
  const activePresetId = $derived(
    TWO_SAT_PRESETS.find((preset) => preset.input === input)?.id ?? null,
  );

  const activeClauseIds = $derived.by(() => {
    if (!solution) return new Set();
    if (selectedEdge) {
      const edge = solution.graph.edges.find((item) => item.id === selectedEdge);
      return new Set(edge ? edge.clauses : []);
    }
    if (selectedClause !== null) return new Set([selectedClause]);
    return new Set();
  });

  const activeEdgeIds = $derived.by(() => {
    if (!solution) return [];
    if (selectedEdge) {
      return solution.graph.edges.some((edge) => edge.id === selectedEdge) ? [selectedEdge] : [];
    }
    if (selectedClause !== null) {
      return solution.graph.edges
        .filter((edge) => edge.clauses.includes(selectedClause))
        .map((edge) => edge.id);
    }
    return [];
  });

  const selectionText = $derived.by(() => {
    if (!solution) return null;
    if (selectedEdge) {
      const edge = solution.graph.edges.find((item) => item.id === selectedEdge);
      if (!edge) return null;
      const clauses = edge.clauses
        .map((index) => `C${index + 1} (${clauseText(solution.formula, solution.formula.clauses[index])})`)
        .join(", ");
      return `Ребро ${implicationEdgeText(solution.formula, edge)} порождено: ${clauses}.`;
    }
    if (selectedClause !== null) {
      const clause = solution.formula.clauses[selectedClause];
      if (!clause) return null;
      return `Дизъюнкт C${selectedClause + 1}: (${clauseText(solution.formula, clause)}) даёт ${clauseImplicationsText(
        solution.formula,
        clause,
      )}.`;
    }
    return null;
  });

  const componentRows = $derived.by(() => {
    if (!solution) return [];
    return solution.scc.components.map((nodes, rank) => ({
      rank,
      labels: nodes.map((node) => nodeLabel(solution.formula, node)).join(", "),
      unsafe: nodes.some(
        (node) => solution.scc.componentOf[node] === solution.scc.componentOf[node ^ 1],
      ),
    }));
  });

  const modelVerified = $derived.by(() => {
    if (!solution?.satisfiable || !solution.assignment) return false;
    return satisfiesTwoSat(solution.formula, solution.assignment);
  });

  function applyPreset(preset) {
    input = preset.input;
    selectedClause = null;
    selectedEdge = null;
  }

  function handleInput(value) {
    input = value;
    selectedClause = null;
    selectedEdge = null;
  }

  function toggleClause(index) {
    selectedEdge = null;
    selectedClause = selectedClause === index ? null : index;
  }

  function toggleEdge(id) {
    selectedClause = null;
    selectedEdge = selectedEdge === id ? null : id;
  }

  function pathText(formula, path) {
    return path.nodes.map((node) => nodeLabel(formula, node)).join(" → ");
  }

  function pathClauses(path) {
    if (path.clauses.length === 0) return "—";
    return path.clauses.map((index) => `C${index + 1}`).join(", ");
  }

  function assignmentSummary(formula, assignment) {
    if (!assignment || formula.variables.length === 0) return "пустая модель";
    return formula.variables.map((name, index) => `${name} = ${assignment[index] ? 1 : 0}`).join(", ");
  }
</script>

<section class="card sat-two-intro">
  <div class="twosat-intro-head">
    <div>
      <span class="eyebrow">2-SAT</span>
      <h2>Импликации и компоненты сильной связности</h2>
      <p class="lead twosat-lead">
        Дизъюнкт <code>(l₁ ∨ l₂)</code> — это два ребра <code>¬l₁ → l₂</code> и <code>¬l₂ → l₁</code>.
        Формула невыполнима ровно тогда, когда литерал <code>x</code> и его отрицание <code>¬x</code>
        попадают в одну компоненту сильной связности (КСС).
      </p>
    </div>
    {#if solution}
      <span class={`sat-pill twosat-verdict-pill ${solution.satisfiable ? "ok" : "bad"}`}>
        {solution.satisfiable ? "SAT" : "UNSAT"}
      </span>
    {/if}
  </div>

  <div class="twosat-contrast">
    <div class="twosat-contrast-card is-polynomial">
      <span class="twosat-contrast-kicker">2-SAT · разрешима за O(n + m)</span>
      <h3>Граф и КСС</h3>
      <p>
        2n вершин и не больше 2m рёбер. Косарайю или Тарьян находит компоненты за один линейный проход;
        выполнимость и модель извлекаются из конденсации. Задача лежит в P.
      </p>
    </div>
    <div class="twosat-contrast-card is-np">
      <span class="twosat-contrast-kicker">3-SAT · NP-полна</span>
      <h3>Кук — Левин</h3>
      <p>
        Дизъюнкт <code>(l₁ ∨ l₂ ∨ l₃)</code> не даёт ребра: после отрицания одного литерала справа
        остаётся дизъюнкт из двух, а не один литерал. Полиномиальный алгоритм для 3-SAT означал бы P = NP.
      </p>
    </div>
  </div>
</section>

<section class="card sat-controls-card sat-two-controls">
  <div class="sat-controls-head">
    <h2>Формула 2-КНФ</h2>
    <span class="sat-controls-note">Выберите готовый пример или отредактируйте запись — граф перестроится сразу.</span>
  </div>

  <div id="two-sat-presets" class="twosat-presets" role="group" aria-label="Примеры 2-КНФ">
    {#each TWO_SAT_PRESETS as preset (preset.id)}
      <button
        type="button"
        class={`twosat-preset${activePresetId === preset.id ? " active" : ""}`}
        data-preset={preset.id}
        aria-pressed={activePresetId === preset.id ? "true" : "false"}
        onclick={() => applyPreset(preset)}
      >
        <b>{preset.label}</b>
        <span>{preset.note}</span>
      </button>
    {/each}
  </div>

  <label class="twosat-input-label" for="two-sat-input">
    Запись 2-КНФ: дизъюнкты через ∧, литералы через ∨, отрицание ¬
  </label>
  <textarea
    id="two-sat-input"
    class="twosat-input"
    rows="3"
    spellcheck="false"
    autocomplete="off"
    value={input}
    aria-label="Формула 2-КНФ"
    oninput={(event) => handleInput(event.currentTarget.value)}
  ></textarea>
  <p class="hint twosat-syntax-hint">
    Подходят <code>∨</code> / <code>|</code> / <code>or</code>,
    <code>∧</code> / <code>&amp;</code> / <code>and</code> / перенос строки,
    <code>¬</code> / <code>~</code> / <code>!</code> / <code>not</code>;
    допустимы дизъюнкты длины 1 и 2.
  </p>

  {#if !parsed.ok}
    <div class="callout bad twosat-parse-error" role="alert">
      Ошибка разбора: {parsed.error}{#if parsed.position !== null} · позиция {parsed.position + 1}{/if}
    </div>
  {:else if solution}
    <p class="twosat-parsed">
      <span>
        {solution.formula.variables.length}
        {pluralRu(solution.formula.variables.length, "переменная", "переменные", "переменных")} ·
        {solution.formula.clauses.length}
        {pluralRu(solution.formula.clauses.length, "дизъюнкт", "дизъюнкта", "дизъюнктов")}
      </span>
      <span class="twosat-formula-text">{formulaText(solution.formula)}</span>
    </p>
  {/if}
</section>

{#if solution}
  <div class="twosat-work">
    <section class="card sat-panel twosat-clauses-panel">
      <h2>Дизъюнкты и проверка</h2>
      <div id="two-sat-verdict">
        {#if solution.satisfiable}
          <div class="callout ok">
            <b>SAT.</b> Ни одна переменная не лежит в одной КСС со своим отрицанием.
          </div>
          <div class="twosat-assignment">
            <h3>Модель из конденсации</h3>
            <p class="hint">
              Литерал истинен, если его КСС идёт позже в топологическом порядке, чем КСС отрицания.
              {#if modelVerified}
                Модель проверена на всех дизъюнктах.
              {:else}
                Модель не прошла проверку дизъюнктов.
              {/if}
            </p>
            {#if solution.formula.variables.length > 0}
              <div class="twosat-bits" aria-label="Значения переменных">
                {#each solution.formula.variables as name, index (name)}
                  <span class={`twosat-bit${solution.assignment?.[index] ? " is-on" : ""}`}>
                    <span class="twosat-bit-name">{name}</span>
                    <span class="twosat-bit-value">{solution.assignment?.[index] ? "1" : "0"}</span>
                  </span>
                {/each}
              </div>
            {:else}
              <p class="sat-empty">Переменных нет — формула выполнима пустой моделью.</p>
            {/if}
            <p class="twosat-assignment-line">
              {assignmentSummary(solution.formula, solution.assignment)}
            </p>
          </div>
        {:else}
          <div class="callout bad">
            <b>UNSAT.</b>
            {#if solution.conflict}
              {solution.conflict.variableName} и ¬{solution.conflict.variableName} лежат в одной КСС
              #{solution.conflict.component + 1}.
            {:else}
              Некоторый литерал и его отрицание лежат в одной КСС.
            {/if}
          </div>
          {#if solution.conflict}
            {@const conflict = solution.conflict}
            <div class="twosat-witness">
              <h3>Конкретный конфликт</h3>
              <p>Импликации дают путь в обе стороны, поэтому значение переменной не может быть определено:</p>
              <div class="twosat-witness-path">
                <span class="twosat-witness-tag">туда</span>
                <code>{pathText(solution.formula, conflict.forward)}</code>
                <span class="twosat-witness-clauses">дизъюнкты {pathClauses(conflict.forward)}</span>
              </div>
              <div class="twosat-witness-path">
                <span class="twosat-witness-tag">обратно</span>
                <code>{pathText(solution.formula, conflict.backward)}</code>
                <span class="twosat-witness-clauses">дизъюнкты {pathClauses(conflict.backward)}</span>
              </div>
              <p class="hint">Красные рёбра на графе — это шаги обоих путей.</p>
            </div>
          {/if}
        {/if}
      </div>

      <h3>Дизъюнкты</h3>
      {#if solution.formula.clauses.length === 0}
        <p class="sat-empty">Дизъюнктов нет: формула пуста и выполнима.</p>
      {:else}
        <div id="two-sat-clauses" class="twosat-clause-list" role="group" aria-label="Дизъюнкты формулы">
          {#each solution.formula.clauses as clause (clause.index)}
            <button
              type="button"
              class={`twosat-clause${activeClauseIds.has(clause.index) ? " is-active" : ""}`}
              data-clause={String(clause.index)}
              aria-pressed={activeClauseIds.has(clause.index) ? "true" : "false"}
              onclick={() => toggleClause(clause.index)}
            >
              <span class="twosat-clause-head">
                <span class="twosat-clause-index">C{clause.index + 1}</span>
                <span class="twosat-clause-text">({clauseText(solution.formula, clause)})</span>
              </span>
              <span class="twosat-clause-imps">
                {clauseImplicationsText(solution.formula, clause)}
              </span>
            </button>
          {/each}
        </div>
      {/if}
    </section>

    <section class="card sat-panel twosat-graph-panel">
      <div class="twosat-graph-head">
        <h2>Граф импликаций</h2>
        <span class="sat-pill">
          {solution.graph.nodeCount} верш. · {solution.graph.edges.length} рёбер
        </span>
      </div>

      <TwoSatGraph
        formula={solution.formula}
        graph={solution.graph}
        scc={solution.scc}
        activeEdgeIds={activeEdgeIds}
        conflict={solution.conflict}
        onEdgeSelect={toggleEdge}
      />

      <div class="twosat-legend">
        <span class="twosat-legend-item">
          <i class="twosat-swatch is-safe"></i>
          безопасная вершина
        </span>
        <span class="twosat-legend-item">
          <i class="twosat-swatch is-unsafe"></i>
          x и ¬x в одной КСС
        </span>
        <span class="twosat-legend-item">
          <i class="twosat-swatch is-edge"></i>
          ребро импликации
        </span>
        {#if solution.conflict}
          <span class="twosat-legend-item">
            <i class="twosat-swatch is-conflict"></i>
            путь конфликта
          </span>
        {/if}
      </div>

      {#if selectionText}
        <p id="two-sat-selection" class="twosat-selection">{selectionText}</p>
      {:else}
        <p class="hint">
          Клик по дизъюнкту слева или по ребру графа подсвечивает породившие их импликации.
          Над каждой вершиной подписан номер её КСС.
        </p>
      {/if}
    </section>
  </div>

  <section class="card twosat-components-card">
    <h2>Компоненты и модель</h2>
    <div class="twosat-components-grid">
      <div>
        <h3>Конденсация: КСС в топологическом порядке</h3>
        {#if componentRows.length === 0}
          <p class="sat-empty">Компонент нет: в формуле нет литералов.</p>
        {:else}
          <ol class="twosat-component-list">
            {#each componentRows as row (row.rank)}
              <li class={`twosat-component${row.unsafe ? " is-unsafe" : ""}`}>
                <span class="twosat-component-rank">#{row.rank + 1}</span>
                <span class="twosat-component-lits">{row.labels}</span>
                {#if row.unsafe}
                  <span class="sat-pill bad">x и ¬x</span>
                {/if}
              </li>
            {/each}
          </ol>
        {/if}
        {#if solution.condensation.length > 0}
          <p class="twosat-cond-edges">
            Рёбра конденсации:
            {solution.condensation
              .map((edge) => `#${edge.from + 1}→#${edge.to + 1}`)
              .join(", ")}
          </p>
        {/if}
        <p class="hint">
          Номера идут от истоков к стокам: каждое ребро конденсации ведёт из меньшего номера в больший.
          Поэтому выбор «КСС литерала позже, чем КСС отрицания» выполняет все импликации.
        </p>
      </div>

      <div>
        <h3>Пары литералов <Formula tex="x" /> и <Formula tex="\neg x" /></h3>
        {#if solution.statuses.length === 0}
          <p class="sat-empty">Переменных нет.</p>
        {:else}
          <div class="twosat-table-wrap">
            <table class="twosat-table">
              <thead>
                <tr>
                  <th>Переменная</th>
                  <th>КСС(x)</th>
                  <th>КСС(¬x)</th>
                  <th>Проверка и выбор</th>
                </tr>
              </thead>
              <tbody>
                {#each solution.statuses as status (status.name)}
                  <tr class={status.sameComponent ? "is-unsafe" : ""}>
                    <th scope="row">{status.name}</th>
                    <td>#{status.positiveComponent + 1}</td>
                    <td>#{status.negativeComponent + 1}</td>
                    <td>
                      {#if status.sameComponent}
                        одна КСС — конфликт
                      {:else}
                        #{status.positiveComponent + 1} &gt; #{status.negativeComponent + 1} →
                        {status.value ? "1" : "0"}
                      {/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
        <p class="hint">
          Если КСС совпали, формула невыполнима. Иначе переменная получает 1, когда КСС(x) больше
          КСС(¬x) в топологическом порядке конденсации.
        </p>
      </div>
    </div>
  </section>
{:else if !parsed.ok}
  <section class="card twosat-error-card">
    <h2>Граф не построен</h2>
    <p class="hint">Исправьте запись формулы выше — разбор и граф импликаций обновятся автоматически.</p>
  </section>
{/if}
