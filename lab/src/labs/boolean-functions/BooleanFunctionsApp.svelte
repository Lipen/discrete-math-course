<script lang="ts">
  import { bitsOf, fmt, mapLayout, mintermOf } from "../../core/bits";
  import {
    BINARY_FUNCTIONS,
    COMMON_FUNCTION_PRESETS,
    PRESETS,
    SYSTEM_PRESETS,
    VARS,
    anfSummary,
    analyzePostSystem,
    canonicalForms,
    checkPost,
    functionById,
    mergeableNeighbors,
    postRows,
    resolveSelection,
    toggleFunctionSelection,
    type CanonicalSelection,
    type ConstructedSymbol,
    type PostClassId,
    vertexCoords,
  } from "./model";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Tabs from "../shared/Tabs.svelte";
  import { initialTab } from "../shared/tabs";
  import Hypercube4 from "./Hypercube4.svelte";

  const SINGLE_VIEWS = [
    { id: "function", label: "Таблица и полином", panelId: "panel-bools-view-function" },
    { id: "cube", label: "Куб и карта", panelId: "panel-bools-view-cube" },
    { id: "canonical", label: "Канонические формы", panelId: "canonical" },
  ];

  let singleView = $state(initialTab(SINGLE_VIEWS.map((view) => view.id), "function"));

  const ARITIES = ["2", "3", "4"];
  const FUNCTION_PICKER_GROUPS = [
    {
      id: "2",
      title: "2 переменные",
      items: [
        { id: "and2", label: "A ∧ B" },
        { id: "or2", label: "A ∨ B" },
        { id: "xor2", label: "A ⊕ B" },
        { id: "nand2", label: "A ↑ B (И-НЕ)" },
        { id: "nor2", label: "A ↓ B (ИЛИ-НЕ)" },
        { id: "impl2", label: "A → B" },
      ],
    },
    {
      id: "3",
      title: "3 переменные",
      items: [
        { id: "maj3", label: "медиана трёх" },
        { id: "parity3", label: "чётность трёх" },
      ],
    },
  ];

  type LabMode = "single" | "system";

  let mode = $state<LabMode>("single");
  let n = $state(3);
  let values = $state<number[]>(PRESETS.maj3.vals.slice());
  let presetId = $state("maj3");
  let selected = $state<CanonicalSelection | null>(null);

  let selectedSystemIds = $state<string[]>(["not", "f1"]);
  let systemPresetId = $state("not-and");
  let activeClassId = $state<PostClassId | null>(null);
  let activeFunctionId = $state<string | null>(null);

  const varNames = $derived(VARS.slice(0, n));
  const minterms = $derived(Array.from({ length: 1 << n }, (_, m) => m));
  const tableRows = $derived(
    minterms.map((m) => ({ m, bits: bitsOf(m, n) })),
  );
  const vectorText = $derived("(" + values.join(", ") + ")");
  const ones = $derived(values.reduce((sum, value) => sum + value, 0));
  const density = $derived(fmt(ones / values.length, 2));
  const anf = $derived(anfSummary(values, n));
  const post = $derived(checkPost(values, n));
  const rows = $derived(postRows(post));
  const postOutside = $derived(rows.filter((row) => !row.ok).map((row) => row.name));
  const canonical = $derived(canonicalForms(values, n));
  const selection = $derived(resolveSelection(selected, values));
  const selectedTerm = $derived.by(() => {
    if (!selection) return null;
    const form = selection.kind === "minterm" ? canonical.dnf : canonical.cnf;
    return form.terms.find((term) => term.row === selection.row) ?? null;
  });
  const neighborSet = $derived(
    new Set(selection ? mergeableNeighbors(selection.row, values, n) : []),
  );
  const verdict = $derived.by(() => {
    if (postOutside.length === 5) {
      return {
        kind: "ok",
        text: "Функция вне всех пяти классов. Одна эта функция образует полный базис.",
      };
    }
    const belongs = 5 - postOutside.length;
    return {
      kind: "warn",
      text:
        "Функция лежит в " +
        belongs +
        " из 5 классов. Вне классов: " +
        (postOutside.join(", ") || "ничего") +
        ". Полного базиса из одной функции нет.",
    };
  });

  const cubeHint = $derived(
    n === 4
      ? "Шестнадцать вершин соединены рёбрами по одному биту. Четвёртая координата показана перспективой: тяните куб мышью, меняйте 4D-поворот, клик по вершине переключает значение."
      : "Вершина задаёт минтерм, нажатие переключает значение. Ребро соединяет наборы, различающиеся одним битом.",
  );
  const cube = $derived.by(() => {
    if (n === 4) return { vertices: [], edges: [] };
    const vertices = Array.from({ length: 1 << n }, (_, m) => {
      const point = vertexCoords(m, n);
      return { m, x: point.x, y: point.y, bits: bitsOf(m, n).join("") };
    });
    const edges: Array<{ key: string; x1: number; y1: number; x2: number; y2: number }> = [];
    for (let m = 0; m < 1 << n; m++) {
      for (let bit = 0; bit < n; bit++) {
        const other = m ^ (1 << bit);
        if (other > m) {
          const from = vertices[m];
          const to = vertices[other];
          edges.push({ key: `${m}-${other}`, x1: from.x, y1: from.y, x2: to.x, y2: to.y });
        }
      }
    }
    return { vertices, edges };
  });

  const map = $derived.by(() => {
    const layout = mapLayout(n);
    const cols = layout.cols.map((c) => ({ c, bits: bitsOf(c, layout.colBits).join("") }));
    const rows = layout.rows.map((r) => ({
      r,
      bits: bitsOf(r, layout.rowBits).join(""),
      cells: layout.cols.map((c) => mintermOf(r, c, layout.colBits)),
    }));
    return { cols, rows };
  });
  const mapNote = $derived(
    n === 4
      ? "Карта замкнута в тор: верхний край соседний с нижним, левый с правым."
      : "Соседние клетки, включая противоположные края, отличаются одной переменной.",
  );

  const SYMBOL_LABELS: Record<ConstructedSymbol, string> = {
    not: "¬",
    const0: "0",
    const1: "1",
    and: "∧",
    or: "∨",
  };

  const systemAnalysis = $derived(analyzePostSystem(selectedSystemIds));
  const systemFunctions = $derived(systemAnalysis.functions);
  const activeClass = $derived(
    activeClassId
      ? (systemAnalysis.classes.find((cls) => cls.id === activeClassId) ?? null)
      : null,
  );
  const activeClassOutside = $derived(new Set(activeClass?.outside ?? []));
  const activeClassMembers = $derived(new Set(activeClass?.members ?? []));
  const redundantLabels = $derived(
    systemFunctions
      .filter((fn) => systemAnalysis.redundant.includes(fn.id))
      .map((fn) => fn.label)
      .join(", "),
  );
  const systemVerdict = $derived.by(() => {
    if (systemFunctions.length === 0) {
      return {
        kind: "warn",
        text: "Пустая система лежит во всех пяти классах Поста и неполна.",
      };
    }
    if (!systemAnalysis.complete) {
      const names = systemAnalysis.classes
        .filter((cls) => systemAnalysis.blocking.includes(cls.id))
        .map((cls) => cls.name)
        .join(", ");
      return {
        kind: "warn",
        text:
          systemAnalysis.blocking.length === 1
            ? `Система неполна: все её функции лежат в классе ${names}. Замыкание остаётся внутри этого класса.`
            : `Система неполна: все её функции лежат одновременно в классах ${names}. Замыкание остаётся внутри каждого из них.`,
      };
    }
    if (systemAnalysis.minimal) {
      return {
        kind: "ok",
        text: "Система функционально полна и минимальна: удаление любой функции ломает полноту.",
      };
    }
    const noun = systemAnalysis.redundant.length > 1 ? "функции" : "функцию";
    return {
      kind: "ok",
      text: `Система функционально полна, но не минимальна: ${noun} ${redundantLabels} можно убрать без потери полноты.`,
    };
  });

  function markCustom(): void {
    presetId = "custom";
  }

  function toggleMinterm(m: number): void {
    const current = selection;
    values = values.map((value, index) => (index === m ? value ^ 1 : value));
    if (current && current.row === m) {
      selected = {
        kind: current.kind === "minterm" ? "maxterm" : "minterm",
        row: m,
      };
    }
    markCustom();
  }

  function selectTerm(kind: "minterm" | "maxterm", row: number): void {
    selected = { kind, row };
  }

  function selectRow(row: number): void {
    selected = { kind: values[row] === 1 ? "minterm" : "maxterm", row };
  }

  function chooseArity(value: string): void {
    const next = Number(value);
    if (next === n) return;
    n = next;
    values = Array.from({ length: 1 << n }, () => 0);
    selected = null;
    markCustom();
  }

  function arityKeydown(event: KeyboardEvent): void {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const container = event.currentTarget as HTMLElement;
    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>("button[data-value]"));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + step + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[next].focus();
    chooseArity(buttons[next].dataset.value ?? "");
  }

  function applyPreset(name: string): void {
    const preset = PRESETS[name];
    if (!preset) return;
    n = preset.n;
    values = preset.vals.slice();
    presetId = name;
    selected = null;
  }

  function applyChallengeScenario(): void {
    mode = "single";
    applyPreset("and2");
  }

  function choosePresetById(id: string): void {
    if (id === "custom") return;
    applyPreset(id);
  }

  function fill(value: 0 | 1): void {
    values = values.map(() => value);
    selected = null;
    markCustom();
  }

  function randomize(): void {
    values = values.map(() => (Math.random() < 0.5 ? 0 : 1));
    selected = null;
    markCustom();
  }

  function activateKey(event: KeyboardEvent, action: () => void): void {
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      action();
    }
  }

  function chooseMode(next: LabMode): void {
    mode = next;
  }

  function matchingSystemPreset(ids: readonly string[]): string {
    const sorted = [...ids].sort();
    const match = SYSTEM_PRESETS.find((preset) => {
      const candidate = [...preset.functionIds].sort();
      return (
        candidate.length === sorted.length &&
        candidate.every((id, index) => id === sorted[index])
      );
    });
    return match?.id ?? "custom";
  }

  function chooseSystemPresetById(id: string): void {
    if (id === "custom") return;
    const preset = SYSTEM_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    selectedSystemIds = preset.functionIds.slice();
    systemPresetId = preset.id;
    activeClassId = null;
    activeFunctionId = null;
  }

  function toggleSystemFunction(id: string): void {
    const wasSelected = selectedSystemIds.includes(id);
    selectedSystemIds = toggleFunctionSelection(selectedSystemIds, id);
    systemPresetId = matchingSystemPreset(selectedSystemIds);
    activeClassId = null;
    if (wasSelected) {
      if (activeFunctionId === id) activeFunctionId = null;
    } else {
      activeFunctionId = id;
    }
  }

  function clearSystem(): void {
    selectedSystemIds = [];
    systemPresetId = "custom";
    activeClassId = null;
    activeFunctionId = null;
  }

  function toggleActiveClass(id: PostClassId): void {
    activeClassId = activeClassId === id ? null : id;
    activeFunctionId = null;
  }

  function toggleActiveFunction(id: string): void {
    activeFunctionId = activeFunctionId === id ? null : id;
    activeClassId = null;
  }

  function clearActiveLink(): void {
    activeClassId = null;
    activeFunctionId = null;
  }

  function classLabel(id: PostClassId): string {
    return systemAnalysis.classes.find((cls) => cls.id === id)?.name ?? id;
  }

  function labelsOf(ids: readonly string[]): string {
    return ids.map((id) => functionById(id)?.label ?? id).join(", ");
  }
</script>

<div class="mode-bar">
  <div class="segmented" id="mode-switch" role="group" aria-label="Режим лаборатории">
    <button
      type="button"
      class:active={mode === "single"}
      aria-pressed={mode === "single"}
      data-mode="single"
      onclick={() => chooseMode("single")}
    >Одна функция</button>
    <button
      type="button"
      class:active={mode === "system"}
      aria-pressed={mode === "system"}
      data-mode="system"
      onclick={() => chooseMode("system")}
    >Система функций</button>
  </div>
</div>

{#if mode === "single"}

<section class="card">
  <div class="controls">
    <div class="field">
      <span class="field-label">Переменных</span>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions (стрелки переключают настоящие кнопки внутри радиогруппы) -->
      <div
        class="segmented"
        id="arity"
        role="group"
        aria-label="Число переменных"
        onkeydown={arityKeydown}
      >
        {#each ARITIES as value (value)}
          <button
            type="button"
            data-value={value}
            class:active={n === Number(value)}
            aria-pressed={n === Number(value)}
            onclick={() => chooseArity(value)}
          >{value}</button>
        {/each}
      </div>
    </div>
    <PresetPicker
      mode="select"
      label="Готовая функция"
      className="bools-preset-control"
      selectId="preset"
      value={presetId}
      groups={FUNCTION_PICKER_GROUPS}
      customLabel="своя"
      onChoose={choosePresetById}
    />
    <div class="btn-row">
      <button id="zero" type="button" onclick={() => fill(0)}>Все нули</button>
      <button id="ones" type="button" onclick={() => fill(1)}>Все единицы</button>
      <button id="random" type="button" onclick={randomize}>Случайно</button>
    </div>
  </div>
</section>

<div class="bools-subtabs">
  <Tabs
    options={SINGLE_VIEWS}
    value={singleView}
    onChange={(id) => (singleView = id)}
    label="Представления функции"
    group="bools-view"
  />
</div>

{#if singleView === "function"}
<div class="card" role="tabpanel" id="panel-bools-view-function" aria-labelledby="tab-bools-view-function">
  <div class="split">
    <div>
      <h3>Таблица истинности</h3>
      <p class="hint">Нажатие на значение в последнем столбце переключает бит.</p>
      <div class="tt-wrap" id="table">
        <table class="data">
          <thead>
            <tr>
              <th>#</th>
              {#each varNames as name (name)}
                <th>{name}</th>
              {/each}
              <th>f</th>
            </tr>
          </thead>
          <tbody>
            {#each tableRows as row (row.m)}
              <tr
                class:is-witness={selection?.row === row.m}
                class:is-neighbor={neighborSet.has(row.m)}
                data-m={row.m}
              >
                <td class="muted small">
                  <button
                    type="button"
                    class={`row-pick${selection?.row === row.m ? " is-witness" : ""}`}
                    aria-label={`Выбрать набор ${row.bits.join("")}`}
                    aria-pressed={selection?.row === row.m}
                    title="Показать канонический терм этой строки"
                    onclick={() => selectRow(row.m)}
                  >{row.m}</button>
                </td>
                {#each row.bits as bit, index (index)}
                  <td class="mono">{bit}</td>
                {/each}
                <td>
                  <button
                    type="button"
                    class={`bit${values[row.m] ? " on" : ""}`}
                    title="Переключить значение"
                    aria-label={`f(${row.bits.join("")}) = ${values[row.m]}, переключить`}
                    aria-pressed={values[row.m] === 1}
                    data-focus-key={`bit-${row.m}`}
                    onclick={() => toggleMinterm(row.m)}
                  >{values[row.m]}</button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>

    <div>
      <h3>Вектор значений</h3>
      <div class="vector" id="vector">{vectorText}</div>
      <div class="metric-row" id="metrics">
        <div class="metric">
          <span class="k">единиц</span>
          <span class="v">{ones}</span>
        </div>
        <div class="metric">
          <span class="k">длина</span>
          <span class="v">{values.length}</span>
        </div>
        <div class="metric">
          <span class="k">плотность</span>
          <span class="v">{density}</span>
        </div>
        <div class="metric">
          <span class="k">термов СДНФ</span>
          <span class="v">{ones}</span>
        </div>
        <div class="metric">
          <span class="k">мономов АНФ</span>
          <span class="v">{anf.terms.length}</span>
        </div>
      </div>

      <h3>Полином Жегалкина</h3>
      <div class="anf" id="anf"><Formula tex={anf.tex} /></div>
      <p class="hint">Мономы складываются по модулю 2. Порядок мономов: степень, затем двоичный код.</p>

      <h3>Классы Поста</h3>
      <div class="post-grid" id="post">
        {#each rows as row (row.name)}
          <span class={`pill ${row.ok ? "ok" : "no"}`} title={row.title}>
            <Formula tex={row.tex} />{row.ok ? " ✓" : " ✗"}
          </span>
        {/each}
      </div>
      <div
        class={`status ${verdict.kind}`}
        id="verdict"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >{verdict.text}</div>
    </div>
  </div>
</div>
{/if}

{#if singleView === "canonical"}
<div class="card" id="canonical" role="tabpanel" aria-labelledby="tab-bools-view-canonical">
  <h2>Канонические формы: по терму на строку</h2>
  <p class="canon-note">
    СДНФ перечисляет единицы, СКНФ — нули. Вместе они дают ровно <Formula tex="2^n" /> термов и <Formula tex={"n \\cdot 2^n"} /> литералов при любом <Formula tex="n" />: каждая строка получает собственный терм, а соседство наборов из куба и карты в формулы не попадает.
  </p>
  <div class="canon-grid">
    <div class="canon-pane">
      <div class="canon-head">
        <h3>СДНФ</h3>
        <span class="canon-count">{canonical.dnf.count} × {n} = {canonical.dnf.literals} литер</span>
      </div>
      <p class="hint">Дизъюнкция минтермов для строк с f = 1; минтерм равен 1 только на своём наборе.</p>
      {#if canonical.dnf.terms.length}
        <div class="canon-terms" role="group" aria-label="Минтермы СДНФ">
          {#each canonical.dnf.terms as term, index (term.row)}
            {#if index > 0}<span class="canon-op" aria-hidden="true">∨</span>{/if}
            <button
              type="button"
              class={`canon-term${selection?.kind === "minterm" && selection.row === term.row ? " is-witness" : ""}`}
              aria-pressed={selection?.kind === "minterm" && selection.row === term.row}
              aria-label={`Выбрать минтерм для набора ${term.bits.join("")}`}
              data-term-row={term.row}
              onclick={() => selectTerm("minterm", term.row)}
            ><Formula tex={term.tex} /></button>
          {/each}
        </div>
      {:else}
        <div class="canon-empty"><Formula tex={canonical.dnf.tex} /><span>единиц нет</span></div>
      {/if}
    </div>
    <div class="canon-pane">
      <div class="canon-head">
        <h3>СКНФ</h3>
        <span class="canon-count">{canonical.cnf.count} × {n} = {canonical.cnf.literals} литер</span>
      </div>
      <p class="hint">Конъюнкция макстермов для строк с f = 0; макстерм равен 0 только на своём наборе.</p>
      {#if canonical.cnf.terms.length}
        <div class="canon-terms" role="group" aria-label="Макстермы СКНФ">
          {#each canonical.cnf.terms as term, index (term.row)}
            {#if index > 0}<span class="canon-op" aria-hidden="true">∧</span>{/if}
            <button
              type="button"
              class={`canon-term${selection?.kind === "maxterm" && selection.row === term.row ? " is-witness" : ""}`}
              aria-pressed={selection?.kind === "maxterm" && selection.row === term.row}
              aria-label={`Выбрать макстерм для набора ${term.bits.join("")}`}
              data-term-row={term.row}
              onclick={() => selectTerm("maxterm", term.row)}
            ><Formula tex={term.tex} /></button>
          {/each}
        </div>
      {:else}
        <div class="canon-empty"><Formula tex={canonical.cnf.tex} /><span>нулей нет</span></div>
      {/if}
    </div>
  </div>

  <div class="metric-row" id="canon-metrics">
    <div class="metric">
      <span class="k">литер СДНФ</span>
      <span class="v">{canonical.dnf.literals}</span>
    </div>
    <div class="metric">
      <span class="k">литер СКНФ</span>
      <span class="v">{canonical.cnf.literals}</span>
    </div>
    <div class="metric">
      <span class="k">литер всего</span>
      <span class="v">{canonical.totalLiterals}</span>
    </div>
    <div class="metric">
      <span class="k">вместе термов</span>
      <span class="v">{canonical.totalTerms}</span>
    </div>
  </div>
  <p class="hint">
    Точный счёт: ({canonical.dnf.count} + {canonical.cnf.count}) × {n} = {canonical.totalLiterals} литер, то есть каждая из {canonical.assignments} строк оплачена ровно один раз.
  </p>

  {#if selectedTerm && selection}
    <div
      class="canon-witness"
      id="canon-witness"
      role="status"
      aria-live="polite"
      data-kind={selection.kind}
      data-row={selection.row}
    >
      <div class="witness-head">
        <h3>{selection.kind === "minterm" ? "Выбранный минтерм" : "Выбранный макстерм"}</h3>
        <span class="witness-assignment">
          набор <b class="mono">{selectedTerm.bits.join("")}</b> · строка {selectedTerm.row}
        </span>
      </div>
      <div class="witness-formula"><Formula tex={selectedTerm.tex} /></div>
      <p class="witness-text">
        {#if selection.kind === "minterm"}
          Конъюнкция равна 1 только на этом наборе: f({selectedTerm.bits.join("")}) = 1.
        {:else}
          Дизъюнкция равна 0 только на этом наборе: f({selectedTerm.bits.join("")}) = 0.
        {/if}
        {#if neighborSet.size}
          Соседей по кубу с тем же значением f: {neighborSet.size} из {n}. Соседние наборы можно склеить, но каноническая форма хранит каждый терм отдельно.
        {:else}
          Соседей по кубу с тем же значением f: 0 из {n}. Терм изолирован, склеивать его не с чем.
        {/if}
      </p>
    </div>
  {/if}
</div>
{/if}

{#if singleView === "cube"}
<div class="card" role="tabpanel" id="panel-bools-view-cube" aria-labelledby="tab-bools-view-cube">
  <h2>Куб и карта</h2>
  <div class="split">
    <div>
      <h3>Гиперкуб</h3>
      <div class="cube-wrap" id="cube">
        {#if n === 4}
          <Hypercube4
            {values}
            witness={selection?.row ?? null}
            {neighborSet}
            onToggle={toggleMinterm}
          />
        {:else}
          <svg viewBox="0 0 520 360" role="group" aria-label="Гиперкуб">
            {#each cube.edges as edge (edge.key)}
              <line
                x1={edge.x1}
                y1={edge.y1}
                x2={edge.x2}
                y2={edge.y2}
                stroke="#c8c0b1"
                stroke-width="1.4"
              />
            {/each}
            {#each cube.vertices as vertex (vertex.m)}
              {@const bit = values[vertex.m]}
              <g
                class={`hc-node${selection?.row === vertex.m ? " is-witness" : ""}${neighborSet.has(vertex.m) ? " is-neighbor" : ""}`}
                role="button"
                tabindex="0"
                style="cursor:pointer"
                data-m={vertex.m}
                data-focus-key={`cube-${vertex.m}`}
                aria-label={`минтерм ${vertex.bits}, значение ${bit}, переключить`}
                aria-pressed={bit === 1}
                onclick={() => toggleMinterm(vertex.m)}
                onkeydown={(event) => activateKey(event, () => toggleMinterm(vertex.m))}
              >
                <circle
                  cx={vertex.x}
                  cy={vertex.y}
                  r="22"
                  fill={bit ? "#dbe8fa" : "#ffffff"}
                  stroke={bit ? "#2d5fa8" : "#8c8374"}
                  stroke-width="1.5"
                />
                <text
                  x={vertex.x}
                  y={vertex.y - 2}
                  text-anchor="middle"
                  font-family="var(--mono)"
                  font-size="12.5"
                  fill="#1d2733"
                >{vertex.bits}</text>
                <text
                  x={vertex.x}
                  y={vertex.y + 13}
                  text-anchor="middle"
                  font-size="12.5"
                  font-weight="700"
                  fill={bit ? "#2d5fa8" : "#8c8374"}
                >{bit}</text>
              </g>
            {/each}
          </svg>
        {/if}
      </div>
      <p class="hint" id="cube-hint">{cubeHint}</p>
    </div>
    <div>
      <h3>Карта Карно</h3>
      <div class="map-wrap">
        <div
          class="map"
          id="map"
          style={`grid-template-columns: var(--map-cell) repeat(${map.cols.length}, var(--map-cell))`}
        >
          <div class="map-corner"></div>
          {#each map.cols as col (col.c)}
            <div class="map-head">{col.bits}</div>
          {/each}
          {#each map.rows as row (row.r)}
            <div class="map-rowhead">{row.bits}</div>
            {#each row.cells as m (m)}
              {@const bit = values[m]}
              <div
                class={`map-cell${bit ? " v1" : ""}${selection?.row === m ? " is-witness" : ""}${neighborSet.has(m) ? " is-neighbor" : ""}`}
                data-m={m}
                data-focus-key={`map-${m}`}
                role="button"
                tabindex="0"
                aria-label={`минтерм ${m}, значение ${bit}, переключить`}
                aria-pressed={bit === 1}
                onclick={() => toggleMinterm(m)}
                onkeydown={(event) => activateKey(event, () => toggleMinterm(m))}
              >
                <span class="idx">{m}</span>
                <span class="val">{bit}</span>
              </div>
            {/each}
          {/each}
        </div>
        <div class="map-note" id="map-note">{mapNote}</div>
      </div>
      <p class="hint">Клетка задаёт минтерм, нажатие переключает значение. Строки и столбцы упорядочены по коду Грея, поэтому соседние клетки отличаются одной переменной.</p>
    </div>
  </div>
</div>
{/if}
{:else}
  <section class="card" id="system">
    <div class="controls">
      <PresetPicker
        mode="select"
        label="Готовая система"
        className="field bools-system-preset-control"
        selectId="system-preset"
        value={systemPresetId}
        groups={[{ items: SYSTEM_PRESETS.map((preset) => ({ id: preset.id, label: preset.label })) }]}
        customLabel="своя"
        onChoose={chooseSystemPresetById}
      />
      <div class="btn-row">
        <button id="system-clear" type="button" onclick={clearSystem}>Очистить</button>
        {#if activeClassId || activeFunctionId}
          <button type="button" onclick={clearActiveLink}>Снять подсветку</button>
        {/if}
      </div>
    </div>

    <div class="sys-palette-grid">
      <div class="sys-palette-col">
        <h3>Общие пресеты</h3>
        <p class="hint">
          NOT — унарное отрицание; AND, OR, NAND, NOR, XOR и IMP — те же функции
          <Formula tex={"f_1, f_7, f_{14}, f_8, f_6"} /> и <Formula tex={"f_{13}"} /> из палитры.
        </p>
        <div class="sys-common" role="group" aria-label="Общие пресеты функций">
          {#each COMMON_FUNCTION_PRESETS as preset (preset.label)}
            {@const fn = functionById(preset.functionId)}
            {#if fn}
              {@const selectedFn = selectedSystemIds.includes(fn.id)}
              <button
                type="button"
                class={`sys-common-btn${selectedFn ? " is-selected" : ""}${selectedFn && activeClassOutside.has(fn.id) ? " is-witness" : ""}`}
                aria-pressed={selectedFn}
                title={`${fn.name}: ${fn.plain}`}
                onclick={() => toggleSystemFunction(fn.id)}
              >
                <span class="sys-common-name">{preset.label}</span>
                <span class="sys-common-plain">{fn.plain}</span>
              </button>
            {/if}
          {/each}
        </div>
      </div>

      <div class="sys-palette-col">
        <h3>Все 16 бинарных функций</h3>
        <p class="hint">
          Вектор значений записан по наборам 00, 01, 10, 11; номер <Formula tex="f_k" /> —
          двоичное число из вектора.
        </p>
        <div
          class="sys-palette"
          id="system-palette"
          role="group"
          aria-label="Палитра бинарных функций f0–f15"
        >
          {#each BINARY_FUNCTIONS as fn (fn.id)}
            {@const selectedFn = selectedSystemIds.includes(fn.id)}
            <button
              type="button"
              class={`sys-fn${selectedFn ? " is-selected" : ""}${selectedFn && activeClassOutside.has(fn.id) ? " is-witness" : ""}`}
              aria-pressed={selectedFn}
              aria-label={`${fn.label}, вектор ${fn.vector}, ${fn.name}, ${fn.plain}`}
              title={`${fn.name}: ${fn.plain}`}
              onclick={() => toggleSystemFunction(fn.id)}
            >
              <span class="sys-fn-id">{fn.label}</span>
              <span class="sys-fn-vec">{fn.vector}</span>
              <span class="sys-fn-plain">{fn.plain}</span>
            </button>
          {/each}
        </div>
      </div>
    </div>

    <div class="sys-selected-head">
      <h3>Выбранная система</h3>
      <span class="sys-count">{systemFunctions.length} из 17 функций</span>
    </div>
    <div class="sys-selected" id="system-selected" role="group" aria-label="Выбранные функции">
      {#if systemFunctions.length}
        {#each systemFunctions as fn (fn.id)}
          <button
            type="button"
            class={`sys-chip${activeFunctionId === fn.id ? " is-active-fn" : ""}${activeClass && activeClassMembers.has(fn.id) ? " is-member" : ""}${activeClass && activeClassOutside.has(fn.id) ? " is-witness" : ""}`}
            aria-pressed={activeFunctionId === fn.id}
            aria-label={`${fn.label}, ${fn.plain}: показать классы Поста`}
            title="Подсветить классы этой функции"
            onclick={() => toggleActiveFunction(fn.id)}
          >
            <span class="sys-chip-id">{fn.label}</span>
            <span class="sys-chip-vec">{fn.vector}</span>
            <span class="sys-chip-plain">{fn.plain}</span>
          </button>
        {/each}
      {:else}
        <span class="muted small">Ни одна функция не выбрана. Нажмите на функцию в палитре выше.</span>
      {/if}
    </div>
    <p class="hint">
      Нажатие на функцию в палитре включает или исключает её. Нажатие на выбранную
      функцию подсвечивает классы, из которых она выходит; нажатие на класс — его
      свидетелей в палитре.
    </p>

    <div class="metric-row" id="system-metrics">
      <div class="metric">
        <span class="k">функций</span>
        <span class="v">{systemFunctions.length}</span>
      </div>
      <div class="metric">
        <span class="k">блокирующих классов</span>
        <span class="v">{systemAnalysis.blocking.length} / 5</span>
      </div>
      <div class="metric">
        <span class="k">полнота</span>
        <span class="v">{systemAnalysis.complete ? "да" : "нет"}</span>
      </div>
      <div class="metric">
        <span class="k">минимальность</span>
        <span class="v">
          {systemAnalysis.complete ? (systemAnalysis.minimal ? "да" : "нет") : "—"}
        </span>
      </div>
    </div>
    <div
      class={`status ${systemVerdict.kind}`}
      id="system-verdict"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >{systemVerdict.text}</div>
  </section>

  <section class="card" id="system-post">
    <h2>Классы Поста для системы</h2>
    <p class="canon-note">
      Система лежит в классе, только если в нём лежат все её функции. Критерий Поста:
      система полна тогда и только тогда, когда вне каждого из пяти классов найдётся
      хотя бы один её свидетель.
    </p>
    <div class="sys-classes" id="system-classes">
      {#each systemAnalysis.classes as cls (cls.id)}
        {@const linkedByFunction = activeFunctionId !== null && cls.outside.includes(activeFunctionId)}
        <div
          class={`sys-class${cls.contained ? " is-blocking" : " has-witness"}${activeClassId === cls.id || linkedByFunction ? " is-linked" : ""}`}
          data-class={cls.id}
        >
          <button
            type="button"
            class="sys-class-head"
            aria-pressed={activeClassId === cls.id}
            title="Подсветить свидетелей класса"
            onclick={() => toggleActiveClass(cls.id)}
          >
            <span class="sys-class-name"><Formula tex={cls.tex} /></span>
            <span class="sys-class-state">
              {cls.contained ? `F ⊆ ${cls.name}` : `F ⊄ ${cls.name}`}
            </span>
          </button>
          <div class="sys-class-title">{cls.title}</div>
          <div class="sys-class-property">{cls.property}</div>
          {#if cls.contained}
            <p class="sys-invariant">{cls.invariant}</p>
            <div class="sys-class-members">
              внутри: {cls.members.length ? labelsOf(cls.members) : "никого"}
            </div>
          {:else if cls.witness}
            {@const witness = cls.witness}
            <p class="sys-witness">
              Свидетель:
              <button
                type="button"
                class="sys-fn-link"
                aria-pressed={activeFunctionId === witness.functionId}
                onclick={() => toggleActiveFunction(witness.functionId)}
              >{witness.label}</button>
              — {witness.reason}
            </p>
            {#if cls.outside.length > 1}
              <div class="sys-class-members">
                вне класса также: {labelsOf(cls.outside.filter((id) => id !== witness.functionId))}
              </div>
            {/if}
          {/if}
        </div>
      {/each}
    </div>
  </section>

  <section class="card" id="system-result">
    <h2>Минимальность и сборка</h2>
    {#if systemAnalysis.complete}
      {#if systemAnalysis.minimal}
        <div class="status ok" id="minimal-verdict" role="status">
          Каждая функция необходима: удаление любой из {systemFunctions.length} функций
          делает систему неполной.
        </div>
      {:else}
        <div class="status warn" id="minimal-verdict" role="status">
          Система полна, но не минимальна: без {redundantLabels} она остаётся полной.
        </div>
      {/if}
      <div
        class="sys-removals"
        id="system-removals"
        role="group"
        aria-label="Проверка удаления функций"
      >
        {#each systemAnalysis.removals as removal (removal.functionId)}
          <button
            type="button"
            class={`sys-removal${removal.remainsComplete ? " is-redundant" : ""}${activeFunctionId === removal.functionId ? " is-active-fn" : ""}`}
            aria-pressed={activeFunctionId === removal.functionId}
            title="Подсветить функцию и её классы"
            onclick={() => toggleActiveFunction(removal.functionId)}
          >
            <span class="sys-removal-head">
              <span class="sys-fn-id">{removal.label}</span>
              <span class="sys-removal-state">
                {removal.remainsComplete ? "можно убрать" : "неполна"}
              </span>
            </span>
            <span class="sys-removal-classes">
              {#if removal.remainsComplete}
                после удаления всё ещё полна
              {:else}
                блокируют: {removal.blockingClasses.map((id) => classLabel(id)).join(", ") || "—"}
              {/if}
            </span>
          </button>
        {/each}
      </div>
      {#if systemAnalysis.construction}
        <div class="sys-construction" id="system-construction">
          <h2>Как свидетели собирают полный базис</h2>
          <p class="hint">
            Свидетели вне пяти классов дают константы, отрицание и конъюнкцию.
            Ниже — конкретные подстановки для выбранных функций.
          </p>
          <div class="sys-symbols" id="system-symbols">
            {#each systemAnalysis.construction.symbols as symbol (symbol)}
              <span class="pill ok">{SYMBOL_LABELS[symbol]}</span>
            {/each}
          </div>
          <ol class="sys-steps">
            {#each systemAnalysis.construction.steps as step (step.id)}
              <li class="sys-step" data-step={step.id}>
                <div class="sys-step-head">
                  <span class="sys-step-title">{step.title}</span>
                  {#if step.witnessId}
                    {@const stepFunction = functionById(step.witnessId)}
                    <button
                      type="button"
                      class="sys-fn-link"
                      aria-pressed={activeFunctionId === step.witnessId}
                      onclick={() => toggleActiveFunction(step.witnessId ?? "")}
                    >{stepFunction?.label ?? step.witnessId}</button>
                  {/if}
                </div>
                <p class="sys-step-text">{step.text}</p>
                {#if step.tex}
                  <div class="sys-step-tex"><Formula tex={step.tex} /></div>
                {/if}
              </li>
            {/each}
          </ol>
        </div>
      {/if}
    {:else}
      <div class="status warn" id="minimal-verdict" role="status">
        Минимальность определяют только для полных систем. Сейчас система неполна:
        сначала нужен свидетель вне каждого из пяти классов.
      </div>
      <div class="sys-blocking" id="system-blocking">
        <h3>Где застревает замыкание</h3>
        <p class="hint">
          Неполнота всегда объясняется одним классом Поста: если все функции лежат
          в классе, любая их суперпозиция остаётся в нём.
        </p>
        <ul class="sys-blocking-list">
          {#each systemAnalysis.classes.filter((cls) => cls.contained) as cls (cls.id)}
            <li class="sys-blocking-item">
              <button
                type="button"
                class="sys-fn-link"
                aria-pressed={activeClassId === cls.id}
                onclick={() => toggleActiveClass(cls.id)}
              ><Formula tex={cls.tex} /> {cls.name}</button>
              <span class="sys-blocking-prop">— {cls.title}: {cls.property}</span>
              <p>{cls.invariant}</p>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
  </section>
{/if}

<ChallengeCard
  title="Сколько функций от двух переменных"
  prompt={String.raw`Сколько существует булевых функций от двух переменных?`}
  formulas={[String.raw`f: \{0,1\}^2 \to \{0,1\}`, String.raw`2^{2^2} = ?`]}
  inputLabel="Число функций"
  placeholder="число"
  accepted={["16", "шестнадцать"]}
  hint={String.raw`У функции две переменные, то есть $2^2 = 4$ возможных входа. На каждом входе значение выбирается независимо из двух вариантов, $0$ или $1$.`}
  explanation={String.raw`На четырёх наборах переменных функция независимо выбирает 0 или 1, поэтому всего $2^4 = 16$ функций.`}
  applyLabel="Показать таблицу на 2 переменных"
  onApply={applyChallengeScenario}
/>
