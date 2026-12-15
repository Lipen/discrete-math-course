<script lang="ts">
  import { bitsOf, fmt, mapLayout, mintermOf } from "../../core/bits";
  import {
    PRESETS,
    VARS,
    anfSummary,
    canonicalForms,
    checkPost,
    mergeableNeighbors,
    postRows,
    resolveSelection,
    type CanonicalSelection,
    vertexCoords,
  } from "./model";
  import Formula from "../shared/Formula.svelte";

  const ARITIES = ["2", "3", "4"];

  let n = $state(3);
  let values = $state<number[]>(PRESETS.maj3.vals.slice());
  let presetId = $state("maj3");
  let selected = $state<CanonicalSelection | null>(null);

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
      ? "Куб размерности 4 не помещается на лист. Карта справа показывает его раскладку, соседние края склеены."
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

  function handlePresetChange(event: Event): void {
    const select = event.currentTarget as HTMLSelectElement;
    if (select.value === "custom") return;
    applyPreset(select.value);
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
</script>

<section class="card">
  <div class="controls">
    <div class="field">
      <span class="field-label">Переменных</span>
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
    <label>Готовая функция
      <select id="preset" value={presetId} onchange={handlePresetChange}>
        <option value="custom">своя</option>
        <optgroup label="2 переменные">
          <option value="and2">A ∧ B</option>
          <option value="or2">A ∨ B</option>
          <option value="xor2">A ⊕ B</option>
          <option value="nand2">A ↑ B (И-НЕ)</option>
          <option value="nor2">A ↓ B (ИЛИ-НЕ)</option>
          <option value="impl2">A → B</option>
        </optgroup>
        <optgroup label="3 переменные">
          <option value="maj3">медиана трёх</option>
          <option value="parity3">чётность трёх</option>
        </optgroup>
      </select>
    </label>
    <div class="btn-row">
      <button id="zero" type="button" onclick={() => fill(0)}>Все нули</button>
      <button id="ones" type="button" onclick={() => fill(1)}>Все единицы</button>
      <button id="random" type="button" onclick={randomize}>Случайно</button>
    </div>
  </div>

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
</section>

<section class="card" id="canonical">
  <h2>Канонические формы: по терму на строку</h2>
  <p class="canon-note">
    СДНФ перечисляет единицы, СКНФ — нули. Вместе они дают ровно 2<sup>n</sup> термов и n·2<sup>n</sup> литералов при любом n: каждая строка получает собственный терм, а соседство наборов из куба и карты в формулы не попадает.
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
</section>

<section class="card">
  <h2>Куб и карта</h2>
  <div class="split">
    <div>
      <h3>Гиперкуб</h3>
      <div class="cube-wrap" id="cube">
        {#if n === 4}
          <p class="muted small">При n = 4 карта показывает раскладку четырёхмерного куба.</p>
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
                  font-size="11"
                  fill="#1d2733"
                >{vertex.bits}</text>
                <text
                  x={vertex.x}
                  y={vertex.y + 13}
                  text-anchor="middle"
                  font-size="11"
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
</section>
