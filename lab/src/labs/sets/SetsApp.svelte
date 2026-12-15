<script lang="ts">
  import { patternDescription } from "../../domain/setexpr";
  import Formula from "../shared/Formula.svelte";
  import {
    CASES,
    INITIAL_LEFT,
    INITIAL_RIGHT,
    checkExpressions,
    type CheckResult,
    type Row,
    type SetCase,
  } from "./model";

  const POSITIONS: Record<string, { x: number; y: number }> = {
    "000": { x: 90, y: 250 },
    "100": { x: 160, y: 190 },
    "010": { x: 260, y: 270 },
    "110": { x: 330, y: 210 },
    "001": { x: 90, y: 100 },
    "101": { x: 160, y: 40 },
    "011": { x: 260, y: 120 },
    "111": { x: 330, y: 60 },
  };

  const CUBE_EDGES: Array<[string, string]> = [
    ["000", "100"],
    ["000", "010"],
    ["000", "001"],
    ["100", "110"],
    ["100", "101"],
    ["010", "110"],
    ["010", "011"],
    ["001", "101"],
    ["001", "011"],
    ["110", "111"],
    ["101", "111"],
    ["011", "111"],
  ];

  const initial = checkExpressions(INITIAL_LEFT, INITIAL_RIGHT);

  let left = $state(INITIAL_LEFT);
  let right = $state(INITIAL_RIGHT);
  let result = $state.raw<CheckResult>(initial);
  let selectedPattern = $state(initial.ok ? initial.selectedPattern : 0);

  const rows = $derived(result.ok ? result.rows : []);
  const leftTex = $derived(result.ok ? result.leftTex : "");
  const rightTex = $derived(result.ok ? result.rightTex : "");
  const statusKind = $derived(result.ok ? result.statusKind : "bad");
  const selectedRow = $derived(rows.find((row) => row.pattern.index === selectedPattern) ?? null);
  const badRows = $derived(rows.filter((row) => !row.match));
  const patternCount = $derived(
    result.ok ? (badRows.length ? `${badRows.length} различий` : "8 / 8") : "",
  );

  function check(): void {
    const next = checkExpressions(left, right);
    result = next;
    selectedPattern = next.ok ? next.selectedPattern : 0;
  }

  function applyCase(item: SetCase): void {
    left = item.left;
    right = item.right;
    check();
  }

  function selectPattern(index: number): void {
    selectedPattern = index;
  }

  function handleNodeKey(event: KeyboardEvent, index: number): void {
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      selectPattern(index);
    }
  }

  function nodeLabel(row: Row): string {
    return (
      "Тип " +
      row.pattern.bits +
      ": " +
      patternDescription(row.pattern) +
      ", значения совпадают: " +
      (row.match ? "да" : "нет")
    );
  }
</script>

<section class="card sets-workbench" aria-labelledby="identity-title">
  <div class="sets-head">
    <div>
      <h2 id="identity-title">Два выражения</h2>
      <p>Соберите тождество или загрузите готовую пару. Пробел и регистр не важны.</p>
    </div>
    <div class={`status ${statusKind}`} id="identity-status" role="status" aria-live="polite" aria-atomic="true">{result.statusText}</div>
  </div>

  <form
    class="sets-form"
    id="identity-form"
    onsubmit={(event) => {
      event.preventDefault();
      check();
    }}
  >
    <label class="sets-expr">
      <span>Левая часть</span>
      <input id="left-input" type="text" bind:value={left} spellcheck="false" autocomplete="off">
    </label>
    <span class="sets-equal" aria-hidden="true">=</span>
    <label class="sets-expr">
      <span>Правая часть</span>
      <input id="right-input" type="text" bind:value={right} spellcheck="false" autocomplete="off">
    </label>
    <button class="sets-check" id="check" type="submit">Проверить</button>
  </form>
  <p class="sets-syntax">Синтаксис: A, B, C, ∪, ∩, \, △, ᶜ и скобки. Вместо ∪ и ∩ можно писать | и &amp;.</p>

  <div class="sets-cases" id="cases" aria-label="Готовые пары выражений">
    {#each CASES as item (item.id)}
      <button
        type="button"
        class="sets-case"
        data-case={item.id}
        title={`${item.left} = ${item.right}`}
        onclick={() => applyCase(item)}
      >{item.name}</button>
    {/each}
  </div>

  <div class="sets-preview" id="preview" aria-live="polite">
    <span id="left-preview">{#if leftTex}<Formula tex={leftTex} />{/if}</span>
    <span class="sets-preview-eq">=</span>
    <span id="right-preview">{#if rightTex}<Formula tex={rightTex} />{/if}</span>
  </div>

  <div class="sets-stage">
    <section class="sets-cube-panel" aria-labelledby="cube-title">
      <div class="sets-panel-head">
        <div>
          <h3 id="cube-title">Типы элементов</h3>
          <p>Клик по вершине выбирает тип элемента. Красные вершины ломают тождество.</p>
        </div>
        <span class="pill" id="pattern-count">{patternCount}</span>
      </div>
      <div class="sets-cube" id="cube">
        {#if rows.length}
          <svg
            viewBox="0 0 420 320"
            role="group"
            aria-label="Куб типов элементов"
            class="sets-cube-svg"
          >
            {#each CUBE_EDGES as [from, to] (from + "-" + to)}
              <line
                x1={POSITIONS[from].x}
                y1={POSITIONS[from].y}
                x2={POSITIONS[to].x}
                y2={POSITIONS[to].y}
                class="sets-cube-edge"
              />
            {/each}

            <text x="116" y="210" class="sets-axis-label">A</text>
            <text x="208" y="276" class="sets-axis-label">B</text>
            <text x="66" y="170" class="sets-axis-label">C</text>

            {#each rows as row (row.pattern.index)}
              {@const pos = POSITIONS[row.pattern.bits]}
              <g
                class={`sets-cube-node ${row.match ? "is-match" : "is-mismatch"}${row.pattern.index === selectedPattern ? " is-selected" : ""}`}
                data-focus-key={`sets-pattern-${row.pattern.bits}`}
                data-pattern={row.pattern.bits}
                role="button"
                tabindex="0"
                aria-pressed={row.pattern.index === selectedPattern}
                aria-label={nodeLabel(row)}
                onclick={() => selectPattern(row.pattern.index)}
                onkeydown={(event) => handleNodeKey(event, row.pattern.index)}
              >
                <circle cx={pos.x} cy={pos.y} r="20" class="sets-cube-circle" />
                <text x={pos.x} y={pos.y + 4} text-anchor="middle" class="sets-cube-label">
                  {row.pattern.bits}
                </text>
              </g>
            {/each}
          </svg>
        {/if}
      </div>
    </section>

    <section class="sets-readout-panel" aria-labelledby="witness-title">
      <div class="sets-panel-head">
        <h3 id="witness-title">Контрпример</h3>
      </div>
      <div id="witness" aria-live="polite">
        {#if result.ok}
          {#if !rows.length}
            <p class="hint">Введите корректные выражения и нажмите «Проверить».</p>
          {:else if selectedRow}
            {#if !badRows.length}
              <div class="sets-witness-title ok">Тождество</div>
              <p class="sets-witness-copy">
                Совпало во всех восьми типах элементов. Для выражений от A, B и C других вариантов нет.
              </p>
            {:else if selectedRow.match}
              <div class="sets-witness-title">Здесь совпало</div>
              <p class="sets-witness-copy">
                Левая и правая части дают {selectedRow.left ? "1." : "0."} Выберите красную вершину, чтобы увидеть контрпример.
              </p>
            {:else}
              <div class="sets-witness-title bad">Контрпример</div>
              <div class="sets-witness-bits">{selectedRow.pattern.bits}</div>
              <p class="sets-witness-copy">{patternDescription(selectedRow.pattern)}</p>
              <div class="sets-witness-values">
                <span class={`sets-witness-value ${selectedRow.left ? "is-true" : "is-false"}`}>
                  <b>левая</b><Formula tex={selectedRow.left ? "1" : "0"} />
                </span>
                <span class={`sets-witness-value ${selectedRow.right ? "is-true" : "is-false"}`}>
                  <b>правая</b><Formula tex={selectedRow.right ? "1" : "0"} />
                </span>
              </div>
              <p class="hint">Возьмите один элемент x с такой принадлежностью. Значения уже различаются.</p>
            {/if}
          {/if}
        {/if}
      </div>
    </section>
  </div>
</section>

<section class="card sets-checks" aria-labelledby="checks-title">
  <div class="sets-checks-head">
    <div>
      <h2 id="checks-title">Все восемь проверок</h2>
      <p>Один тип элемента это одна строка. Если строки совпали во всех восьми, других вариантов для A, B и C нет.</p>
    </div>
  </div>
  <div class="tt-wrap" id="pattern-table">
    {#if rows.length}
      <table class="data sets-pattern-table">
        <caption class="sr-only">Значения обеих частей на всех типах элементов</caption>
        <thead>
          <tr>
            {#each ["A", "B", "C", "левая", "правая", "итог"] as text (text)}
              <th scope="col">{text}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each rows as row (row.pattern.index)}
            <tr
              class={`${row.match ? "" : "is-mismatch"}${row.pattern.index === selectedPattern ? " is-selected" : ""}`}
              aria-label={`Тип ${row.pattern.bits}, ${row.match ? "совпало" : "различие"}`}
            >
              {#each row.pattern.bits.split("") as bit, index (index)}
                <td class="mono">{bit}</td>
              {/each}
              <td class={`sets-value ${row.left ? "is-true" : "is-false"}`}><Formula tex={row.left ? "1" : "0"} /></td>
              <td class={`sets-value ${row.right ? "is-true" : "is-false"}`}><Formula tex={row.right ? "1" : "0"} /></td>
              <td>
                <span class={`pill ${row.match ? "ok" : "no"}`}>{row.match ? "совпало" : "различие"}</span>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>
</section>
