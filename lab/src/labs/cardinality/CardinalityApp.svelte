<script lang="ts">
  import { onMount } from "svelte";
  import Formula from "../shared/Formula.svelte";
  import {
    ARITHMETIC_ROWS,
    BUS_SEATS,
    busGridData,
    hotelSvg,
    integerOf,
    makeDiagonalTable,
    movesFor,
    type Scenario,
    stateFor,
    stepDetail,
    stepTitle,
    type Tab,
  } from "./model";

  const SCENARIOS: Array<{ id: Scenario; label: string }> = [
    { id: "one", label: "Один гость" },
    { id: "group", label: "Группа" },
    { id: "bus", label: "Бесконечный автобус" },
    { id: "buses", label: "Бесконечно много автобусов" },
  ];
  const TABS: Array<{ id: Tab; label: string }> = [
    { id: "hotel", label: "Отель" },
    { id: "integers", label: "Целые" },
    { id: "diagonal", label: "Диагональ" },
  ];
  const GROUP_OPTIONS = [2, 3, 4, 5];
  const HEADS = Array.from({ length: BUS_SEATS }, (_, i) => i + 1);
  const INTEGER_FORMULA =
    "f(n) = \\begin{cases} 0, & n = 0 \\\\ (n+1)/2, & n \\text{ нечётно} \\\\ -n/2, & n \\text{ чётно} \\end{cases}";
  const ALEPH_TEX = "\\aleph_0 = \\left|\\mathbb{N}\\right|";
  const DIAGONAL_FORMULA = "d_i = 1 - b_{ii}";
  const reduceMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let activeTab = $state<Tab>("hotel");
  let scenario = $state<Scenario>("one");
  let step = $state(0);
  let groupSize = $state(2);
  let integerSteps = $state(8);
  let diagonalStep = $state(0);
  let diagonalTable = $state.raw<number[][]>(makeDiagonalTable());
  let finiteTried = $state(false);
  let hotelTimer: number | null = null;

  const hotel = $derived(stateFor(scenario, step, groupSize));
  const stepItems = $derived(Array.from({ length: hotel.maxStep + 1 }, (_, i) => i));
  const grid = $derived(busGridData(step));
  const moves = $derived(movesFor(hotel, scenario, step));
  const integerValues = $derived(
    Array.from({ length: integerSteps + 1 }, (_, n) => ({ n, value: integerOf(n) })),
  );
  const hotelHeading = $derived(
    scenario === "one"
      ? "Один гость"
      : scenario === "group"
        ? "Конечная группа"
        : scenario === "bus"
          ? "Бесконечный автобус"
          : "Бесконечно много автобусов",
  );
  const diagonalView = $derived.by(() => {
    if (diagonalStep === 0) {
      return {
        kind: "warn",
        status: "Список строк готов. Нажмите шаг, чтобы выделить диагональ.",
        hint: "Пока перед нами только список. Диагональ ещё не построена.",
      };
    }
    if (diagonalStep === 1) {
      return {
        kind: "warn",
        status: "Диагональ задают клетки b_ii. Они берут по одному биту из каждой строки.",
        hint: "На следующем шаге каждый диагональный бит перевернётся.",
      };
    }
    return {
      kind: "ok",
      status:
        "Строка d отличается от каждой строки s_i в позиции i. Значит списка всех последовательностей нет.",
      hint: "Для любой строки i выполнено d_i ≠ b_ii, поэтому d не равна ни одной строке списка.",
    };
  });

  function stopAuto(): void {
    if (hotelTimer !== null) {
      clearInterval(hotelTimer);
      hotelTimer = null;
    }
  }

  function startAuto(): void {
    stopAuto();
    if (reduceMotion) {
      step = stateFor(scenario, step, groupSize).maxStep;
      return;
    }
    hotelTimer = window.setInterval(() => {
      const max = stateFor(scenario, step, groupSize).maxStep;
      step = step >= max ? 0 : step + 1;
    }, 3000);
  }

  function showTab(name: Tab): void {
    activeTab = name;
    if (name === "hotel") startAuto();
    else stopAuto();
  }

  function setScenario(name: Scenario): void {
    stopAuto();
    scenario = name;
    step = 0;
    startAuto();
  }

  function setGroupSize(value: string): void {
    const next = Number(value);
    if (next === groupSize) return;
    groupSize = next;
    step = 0;
    startAuto();
  }

  function groupKeydown(event: KeyboardEvent): void {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const container = event.currentTarget as HTMLElement;
    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>("button[data-value]"));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + delta + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[next].focus();
    const value = buttons[next].dataset.value;
    if (value !== undefined) setGroupSize(value);
  }

  function showArithmetic(target: Scenario | "diagonal"): void {
    if (target === "diagonal") {
      showTab("diagonal");
    } else {
      showTab("hotel");
      setScenario(target);
    }
  }

  function newDiagonal(): void {
    diagonalTable = makeDiagonalTable();
    diagonalStep = 0;
  }

  function stepDiagonal(): void {
    if (diagonalStep < 2) diagonalStep += 1;
  }

  onMount(() => {
    if (activeTab === "hotel") startAuto();
    return () => stopAuto();
  });
</script>

<section class="card">
  <div class="tabs" id="tabs">
    {#each TABS as item (item.id)}
      <button
        type="button"
        data-tab={item.id}
        class:active={activeTab === item.id}
        aria-pressed={activeTab === item.id}
        onclick={() => showTab(item.id)}
      >{item.label}</button>
    {/each}
  </div>

  <div class="tab-panel" class:hidden={activeTab !== "hotel"} id="tab-hotel">
    <div class="scenario-switch" id="hotel-scenarios">
      {#each SCENARIOS as item (item.id)}
        <button
          type="button"
          data-scenario={item.id}
          class:active={scenario === item.id}
          aria-pressed={scenario === item.id}
          onclick={() => setScenario(item.id)}
        >{item.label}</button>
      {/each}
    </div>
    <div class="field hotel-group" id="group-wrap" class:hidden={scenario !== "group"}>
      <span class="field-label">Группа</span>
      <div
        class="segmented"
        id="group-size"
        role="group"
        aria-label="Размер группы"
        onkeydown={groupKeydown}
      >
        {#each GROUP_OPTIONS as size (size)}
          <button
            type="button"
            data-value={String(size)}
            class:active={groupSize === size}
            aria-pressed={groupSize === size}
            onclick={() => setGroupSize(String(size))}
          >{size}</button>
        {/each}
      </div>
    </div>

    <div class="hotel-board">
      <div>
        <h3 id="hotel-title">{hotelHeading}</h3>
        <p class="hint" id="hotel-hint">{hotel.localHint}</p>
        <div class="hotel-stage" id="hotel-stage">
          {#if scenario === "buses"}
            <div class="bus-grid">
              <div class="bus-corner">автобус \ место</div>
              {#each HEADS as seat (seat)}
                <div class="bus-head">место {seat}</div>
              {/each}
              {#each grid.rows as row (row.bus)}
                <div class="bus-row">B{row.bus}</div>
                {#each row.cells as cell (cell.seat)}
                  <div
                    class={`bus-cell${cell.shown ? " assigned" : ""}${cell.current ? " current" : ""}`}
                  >
                    <span class="bus-room">№{cell.room}</span>
                    <small>{cell.shown ? "занята" : "ждёт"}</small>
                  </div>
                {/each}
              {/each}
            </div>
            <p class="hint">
              Нижняя лента показывает окно комнат. В сетке отмечено, какая пара займёт комнату.
            </p>
            <div class="bus-rooms">
              {#each grid.rooms as item (item.room)}
                <div
                  class={`bus-room-card${item.assigned ? " assigned" : ""}${item.current ? " current" : ""}`}
                >
                  <small>комната {item.room}</small>
                  <b>{item.label}</b>
                </div>
              {/each}
            </div>
          {:else}
            <div class="hotel-svg-wrap">{@html hotelSvg(hotel, reduceMotion)}</div>
          {/if}
        </div>
        <p class="hint hotel-legend">
          Гости стоят внутри комнат.
          Общая скобка-стрелка показывает сдвиг всех старых жильцов, а стрелки снаружи ведут новых гостей к комнатам.
          «Вход» означает место снаружи, откуда гость попадает в отель.
        </p>
        <div
          class={`status ${step === 0 ? "warn" : "ok"}`}
          id="hotel-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          style="margin-top:10px"
        >{hotel.note}</div>
        <div class="formula-box" id="hotel-formula" style="margin-top:10px">
          <Formula tex={hotel.formulaTex} display />
        </div>
      </div>

      <aside class="hotel-aside">
        <h3>Шаги</h3>
        <ol class="hotel-steps" id="hotel-steps" aria-label="Шаги сценария">
          {#each stepItems as i (i)}
            <li
              class={`hotel-step${i === step ? " active" : ""}${i < step ? " done" : ""}`}
              aria-current={i === step ? "step" : undefined}
            >
              <b>{scenario === "buses" ? (i === 0 ? "S" : String(i - 1)) : String(i)}</b>
              <span>
                <strong>{stepTitle(scenario, i)}</strong>
                <small>{stepDetail(scenario, groupSize, i)}</small>
              </span>
            </li>
          {/each}
        </ol>
        <h3 class="hotel-subhead">Кто куда</h3>
        <div class="hotel-moves" id="hotel-moves">
          {#if moves.length}
            {#each moves as move, index (index)}
              <div class={`move-row ${move.kind}`}>
                <span class="move-from">{move.label}</span>
                <span class="move-arrow">→</span>
                <span class="move-to">комната {move.room}</span>
              </div>
            {/each}
            {#if scenario === "one" && step === 1}
              <p class="hint">G10 уезжает в комнату 11 и дальше, за пределы окна.</p>
            {:else if scenario === "group" && step === 1}
              <p class="hint">Последние {groupSize} жильцов уезжают за пределы окна.</p>
            {:else if scenario === "bus" && step === 1}
              <p class="hint">G6 и дальше уезжают в комнаты 12, 14, …</p>
            {/if}
          {:else}
            <p class="hint">Пока никто не двигался.</p>
          {/if}
        </div>
        <div class="hotel-equation" id="hotel-equation">
          <Formula tex={hotel.equationTex} display />
        </div>
        <div class="hotel-callout" id="hotel-callout">{hotel.calloutText}</div>
      </aside>
    </div>

    <section class="finite-panel">
      <div>
        <h3>Конечный отель</h3>
        <p class="hint">Три комнаты и три гостя. Четвёртому гостю места нет.</p>
      </div>
      <div class="finite-rooms" id="finite-rooms">
        {#each [1, 2, 3] as i (i)}
          <div class="finite-room">
            <small>комната {i}</small>
            <b>G{i}</b>
          </div>
        {/each}
        {#if finiteTried}
          <div class="finite-room waiting">
            <small>снаружи</small>
            <b>новый</b>
          </div>
        {/if}
      </div>
      <div class="btn-row">
        <button id="finite-try" type="button" onclick={() => (finiteTried = true)}>Заселить нового</button>
        <button id="finite-reset" type="button" onclick={() => (finiteTried = false)}>Сброс</button>
      </div>
      <div
        class={`status ${finiteTried ? "bad" : "warn"}`}
        id="finite-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >{finiteTried
          ? "Гостей четыре, комнат три. Свободной комнаты нет, сдвиг не помогает."
          : "Три комнаты заняты тремя гостями."}</div>
    </section>

    <div class="card-slim">
      <h2>Кардинальная арифметика</h2>
      <p class="hint">
        Нажмите на строку, чтобы вернуться к сценарию, который её показывает. Обозначение:
        <Formula tex={ALEPH_TEX} />.
      </p>
      <div id="arithmetic">
        <table class="data arithmetic-table">
          <thead>
            <tr>
              <th class="left">равенство</th>
              <th class="left">что показывает</th>
              <th class="left">открыть</th>
            </tr>
          </thead>
          <tbody>
            {#each ARITHMETIC_ROWS as row (row.label)}
              <tr>
                <td class="left"><Formula tex={row.tex} /></td>
                <td class="left">{row.label}</td>
                <td class="left">
                  <button
                    type="button"
                    aria-label={"Показать сценарий: " + row.label}
                    onclick={() => showArithmetic(row.target)}
                  >Показать</button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <div class="tab-panel" class:hidden={activeTab !== "integers"} id="tab-integers">
    <div class="split-wide-left">
      <div>
        <h3>Целые числа</h3>
        <p class="hint">
          Нумерация выдаёт каждому целому свой натуральный номер. Ни один номер не пропущен и не повторён.
        </p>
        <div class="btn-row">
          <button id="integers-add" type="button" class="active" onclick={() => (integerSteps += 4)}>
            Добавить пару
          </button>
          <button id="integers-reset" type="button" onclick={() => (integerSteps = 8)}>Сброс</button>
        </div>
        <div class="mapping-grid" id="integers-list" style="margin-top:14px">
          {#each integerValues as item (item.n)}
            <div class="map-column">
              <small>n={item.n}</small>
              <span class="map-arrow">↓</span>
              <b>{item.value}</b>
            </div>
          {/each}
        </div>
      </div>
      <div>
        <h3>Формула</h3>
        <div class="formula-box" id="integers-formula">
          <Formula tex={INTEGER_FORMULA} display />
        </div>
        <div
          class="status ok"
          id="integers-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          style="margin-top:8px"
        >Каждое целое появляется ровно один раз: 0, 1, −1, 2, −2, …</div>
        <p class="hint">
          Ноль стоит в начале. Дальше идут пары: положительное число получает нечётный номер, отрицательное
          чётный.
        </p>
      </div>
    </div>
  </div>

  <div class="tab-panel" class:hidden={activeTab !== "diagonal"} id="tab-diagonal">
    <div class="split-wide-left">
      <div>
        <h3>Диагональ Кантора</h3>
        <p class="hint">
          Строки задают гипотетический список двоичных последовательностей. Диагональ строит
          последовательность, которой в списке нет.
        </p>
        <div class="btn-row">
          <button
            id="diagonal-step"
            type="button"
            class="active"
            disabled={diagonalStep >= 2}
            onclick={stepDiagonal}
          >{diagonalStep >= 2 ? "Готово" : "Следующий шаг"}</button>
          <button id="diagonal-random" type="button" onclick={newDiagonal}>Новая таблица</button>
        </div>
        <div class="tt-wrap" id="diagonal-table" style="margin-top:12px">
          <table class="data">
            <thead>
              <tr>
                <th>строка</th>
                {#each [1, 2, 3, 4, 5, 6] as col (col)}
                  <th>{col}</th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each diagonalTable as row, i (i)}
                <tr>
                  <th>s{i + 1}</th>
                  {#each row as bit, j (j)}
                    <td class={`mono${diagonalStep >= 1 && i === j ? " diag" : ""}`}>{bit}</td>
                  {/each}
                </tr>
              {/each}
              {#if diagonalStep >= 2}
                <tr class="hl">
                  <th>d</th>
                  {#each Array.from({ length: 5 }, (_, j) => j) as j (j)}
                    <td class="mono diag">{1 - diagonalTable[j][j]}</td>
                  {/each}
                  <td class="muted">…</td>
                </tr>
              {/if}
            </tbody>
          </table>
        </div>
      </div>
      <div>
        <h3>Почему новой строки нет в списке</h3>
        <div class="formula-box" id="diagonal-formula">
          <Formula tex={DIAGONAL_FORMULA} />
        </div>
        <div
          class={`status ${diagonalView.kind}`}
          id="diagonal-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          style="margin-top:8px"
        >{diagonalView.status}</div>
        <p class="hint" id="diagonal-hint">{diagonalView.hint}</p>
      </div>
    </div>
  </div>
</section>
