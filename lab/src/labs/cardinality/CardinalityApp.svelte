<script lang="ts">
  import { onMount } from "svelte";
  import Formula from "../shared/Formula.svelte";
  import {
    ARITHMETIC_ROWS,
    BUS_SEATS,
    busGridData,
    checkRoomQuery,
    hotelSvg,
    integerOf,
    makeDiagonalTable,
    movesFor,
    PAIR_WINDOW_COUNT,
    PAIR_WINDOW_SUM,
    pairDiagonal,
    pairingState,
    pairingWitness,
    pairIntegerOf,
    pairWindow,
    plural,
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
    { id: "pairs", label: "Пары" },
    { id: "integers", label: "Целые" },
    { id: "diagonal", label: "Диагональ" },
  ];
  const GROUP_OPTIONS = [2, 3, 4, 5];
  const HEADS = Array.from({ length: BUS_SEATS }, (_, i) => i + 1);
  const INTEGER_FORMULA =
    "f(n) = \\begin{cases} 0, & n = 0 \\\\ (n+1)/2, & n \\text{ нечётно} \\\\ -n/2, & n \\text{ чётно} \\end{cases}";
  const ALEPH_TEX = "\\aleph_0 = \\left|\\mathbb{N}\\right|";
  const DIAGONAL_FORMULA = "d_i = 1 - b_{ii}";
  const PAIR_FORMULA =
    "\\begin{aligned} \\operatorname{room}(b,n) &= \\frac{s(s+1)}{2} + b + 1 \\\\ s &= b + n - 1 \\end{aligned}";
  const PAIR_INVERSE_FORMULA = "T_s < k \\le T_{s+1},\\quad b = k - T_s - 1,\\quad n = s - b + 1";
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
  let pairRoom = $state(1);
  let pairProbeInput = $state("11");
  let pairProbeChecked = $state("11");
  let linkedPairRoom = $state<number | null>(null);
  let hotelTimer: number | null = null;

  const hotel = $derived(stateFor(scenario, step, groupSize));
  const stepItems = $derived(Array.from({ length: hotel.maxStep + 1 }, (_, i) => i));
  const grid = $derived(busGridData(step));
  const moves = $derived(movesFor(hotel, scenario, step));
  const integerValues = $derived(
    Array.from({ length: integerSteps + 1 }, (_, n) => ({ n, value: integerOf(n) })),
  );
  const pairGrid = $derived(pairWindow(pairRoom));
  const pairState = $derived(pairingState(pairRoom));
  const pairProof = $derived(pairState ? pairingWitness(pairState) : null);
  const pairStepText = $derived(
    pairState
      ? `Шаг ${pairState.room} из ${PAIR_WINDOW_COUNT}: комната ${pairState.room} — пара B${pairState.bus}·${pairState.seat}, диагональ s = ${pairState.sum}.`
      : "",
  );
  const pairWindowText = $derived(
    pairGrid.contiguous
      ? `В окне ${pairGrid.count} ${plural(pairGrid.count, "пара", "пары", "пар")}, ${pairGrid.distinct} ${plural(pairGrid.distinct, "разная комната", "разные комнаты", "разных комнат")}: номера 1–${PAIR_WINDOW_COUNT} идут подряд.`
      : `В окне ${pairGrid.count} ${plural(pairGrid.count, "пара", "пары", "пар")}, ${pairGrid.distinct} ${plural(pairGrid.distinct, "разная комната", "разные комнаты", "разных комнат")}: в номерах есть пропуск.`,
  );
  const probeResult = $derived(checkRoomQuery(pairProbeChecked));
  const probeState = $derived(probeResult.ok ? probeResult.state : null);
  const probeProof = $derived(probeState ? pairingWitness(probeState) : null);
  const probeDiagonal = $derived(probeState ? pairDiagonal(probeState.sum, 6) : null);
  const linkedInteger = $derived(linkedPairRoom === null ? null : pairIntegerOf(linkedPairRoom));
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

  function selectPairRoom(room: number): void {
    pairRoom = Math.min(PAIR_WINDOW_COUNT, Math.max(1, room));
  }

  function stepPair(delta: number): void {
    selectPairRoom(pairRoom + delta);
  }

  function resetIntegers(): void {
    integerSteps = 8;
    linkedPairRoom = null;
  }

  function signedInteger(value: number): string {
    return value < 0 ? `−${Math.abs(value)}` : String(value);
  }

  function openInBusGrid(): void {
    const sum = pairState?.sum ?? 0;
    stopAuto();
    activeTab = "hotel";
    scenario = "buses";
    step = sum + 1;
    if (!reduceMotion) startAuto();
  }

  function openPairsFromBuses(): void {
    const diagonal = step > 0 ? step - 1 : 0;
    const sum = Math.min(diagonal, PAIR_WINDOW_SUM);
    const firstRoom = (sum * (sum + 1)) / 2 + 1;
    pairRoom = Math.min(PAIR_WINDOW_COUNT, firstRoom);
    showTab("pairs");
  }

  function openInIntegers(): void {
    if (!pairState) return;
    linkedPairRoom = pairState.room;
    const composed = pairIntegerOf(pairState.room);
    if (composed && integerSteps < composed.n) {
      integerSteps = Math.ceil(composed.n / 4) * 4;
    }
    showTab("integers");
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
            <div class="btn-row" style="margin-top:8px">
              <button type="button" id="buses-to-pairs" onclick={openPairsFromBuses}>
                Разобрать нумерацию пар
              </button>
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

  <div class="tab-panel" class:hidden={activeTab !== "pairs"} id="tab-pairs">
    <div class="split-wide-left">
      <div class="pair-main">
        <h3>Пары N×N</h3>
        <p class="hint">
          Автобус b и место n задают пару (b, n). Диагональ s = b + n − 1 собирает пары с одинаковой суммой:
          сначала s = 0, затем s = 1 и так далее. Та же формула нумерует комнаты в сетке автобусов.
        </p>
        <div class="btn-row" id="pair-controls">
          <button id="pair-prev" type="button" onclick={() => stepPair(-1)} disabled={pairRoom <= 1}>Назад</button>
          <button
            id="pair-next"
            type="button"
            class="active"
            onclick={() => stepPair(1)}
            disabled={pairRoom >= PAIR_WINDOW_COUNT}
          >Следующая пара</button>
          <button id="pair-reset" type="button" onclick={() => selectPairRoom(1)}>Сброс</button>
        </div>
        <p class="hint pair-step" id="pair-step" aria-live="polite">{pairStepText}</p>
        <div class="pair-grid-wrap">
          <div class="pair-grid" id="pair-grid">
            <div class="pair-corner">автобус \ место</div>
            {#each HEADS as seat (seat)}
              <div class="pair-head">место {seat}</div>
            {/each}
            {#each pairGrid.rows as row (row.bus)}
              <div class="pair-row-label">B{row.bus}</div>
              {#each row.cells as cell (cell.seat)}
                <button
                  type="button"
                  class={`pair-cell${cell.state === "done" ? " is-done" : ""}${cell.state === "current" ? " is-current" : ""}${cell.onDiagonal ? " is-diagonal" : ""}`}
                  aria-pressed={cell.state === "current"}
                  aria-label={`Комната ${cell.room}: автобус ${cell.bus}, место ${cell.seat}, диагональ ${cell.sum}`}
                  onclick={() => selectPairRoom(cell.room)}
                >
                  <b>№{cell.room}</b>
                  <small>s={cell.sum}</small>
                </button>
              {/each}
              {#each Array.from({ length: BUS_SEATS - row.cells.length }, (_, blank) => blank) as blank (blank)}
                <span class="pair-blank" aria-hidden="true"></span>
              {/each}
            {/each}
          </div>
        </div>
        <p class="hint">
          Окно берёт полные диагонали 0–{PAIR_WINDOW_SUM}. {pairWindowText} Следующие диагонали продолжают
          нумерацию без пропусков.
        </p>
        <h3 class="pair-subhead">Лента комнат</h3>
        <div class="pair-ribbon" id="pair-ribbon" role="group" aria-label="Порядок комнат по парам">
          {#each pairGrid.ordered as cell (cell.room)}
            <button
              type="button"
              class={`pair-ribbon-item${cell.state === "done" ? " is-done" : ""}${cell.state === "current" ? " is-current" : ""}${cell.onDiagonal ? " is-diagonal" : ""}`}
              aria-pressed={cell.state === "current"}
              onclick={() => selectPairRoom(cell.room)}
            >
              <b>№{cell.room}</b>
              <small>B{cell.bus}·{cell.seat}</small>
            </button>
          {/each}
        </div>
      </div>

      <div class="pair-side">
        <h3>Почему все пары достигнуты</h3>
        <div class="formula-box" id="pair-formula">
          <Formula tex={PAIR_FORMULA} display />
        </div>
        {#if pairState && pairProof}
          <div class="pair-selected" id="pair-selected">
            <div class="pair-selected-head">
              <span class="pair-kicker">Выбрано</span>
              <b>Комната {pairState.room} · {pairProof.pairLabel}</b>
            </div>
            <dl class="pair-facts">
              <div>
                <dt>Диагональ</dt>
                <dd>{pairProof.sumLine}</dd>
              </div>
              <div>
                <dt>Формула</dt>
                <dd>{pairProof.formulaLine}</dd>
              </div>
            </dl>
            <ul class="pair-proof" id="pair-proof">
              <li>{pairProof.beforeLine}</li>
              <li>{pairProof.diagonalLine}</li>
              <li>{pairProof.nextLine}</li>
            </ul>
            <div class="status ok" id="pair-status" role="status" aria-live="polite" aria-atomic="true">
              {pairProof.status} {pairWindowText}
            </div>
            <p class="hint pair-integer-note" id="pair-integer-note">{pairProof.integerLine}</p>
          </div>
        {/if}
        <div class="btn-row pair-actions">
          <button type="button" id="pair-to-buses" onclick={openInBusGrid}>Открыть в сетке автобусов</button>
          <button type="button" id="pair-to-integers" onclick={openInIntegers}>К нумерации целых</button>
        </div>
        <h3 class="pair-subhead">Проверить комнату по номеру</h3>
        <p class="hint">
          Формула работает для любой комнаты, даже вне окна. Введите k и найдите единственную пару.
        </p>
        <form
          class="pair-query"
          novalidate
          onsubmit={(event) => {
            event.preventDefault();
            pairProbeChecked = pairProbeInput;
          }}
        >
          <label for="pair-room-input">Номер комнаты</label>
          <input
            id="pair-room-input"
            type="number"
            min="1"
            max="1000000"
            step="1"
            value={pairProbeInput}
            oninput={(event) => (pairProbeInput = event.currentTarget.value)}
          />
          <button type="submit" id="pair-room-check">Проверить</button>
        </form>
        <div id="pair-probe" role="status" aria-live="polite" aria-atomic="true">
          {#if probeResult.ok && probeState && probeProof && probeDiagonal}
            <div class="pair-probe-result">
              <p class="pair-probe-head">
                <b>Комната {probeState.room} → {probeProof.pairLabel}</b>
                <span>{probeProof.sumLine}</span>
              </p>
              <p class="hint">{probeProof.formulaLine}</p>
              <p class="hint">
                {probeProof.diagonalLine} {probeProof.nextLine}
              </p>
              <p class="pair-members">
                {#each probeDiagonal.members as member (member.room)}
                  <span class={`pair-member${member.room === probeState.room ? " is-current" : ""}`}>
                    B{member.bus}·{member.seat} → {member.room}
                  </span>
                {/each}
                {#if probeDiagonal.truncated}
                  <span class="pair-member is-muted">
                    … ещё {probeDiagonal.total - probeDiagonal.members.length}
                  </span>
                {/if}
              </p>
              <p class="hint">
                {probeState.inWindow
                  ? `Пара попадает в окно первых ${PAIR_WINDOW_COUNT} комнат.`
                  : `Пара вне окна первых ${PAIR_WINDOW_COUNT} комнат: это диагональ s = ${probeState.sum}, комнаты ${probeState.diagonalFirstRoom}–${probeState.diagonalLastRoom}; формула всё равно находит её однозначно.`}
              </p>
            </div>
          {:else if !probeResult.ok}
            <div class="status warn" id="pair-probe-error">{probeResult.error}</div>
          {/if}
        </div>
        <p class="hint pair-inverse">
          Обратная формула: <Formula tex={PAIR_INVERSE_FORMULA} />.
          Здесь диагональ не ломается: пар счётно много, каждая диагональ конечна. На вкладке «Диагональ» тот же
          приём строит последовательность вне любого списка.
        </p>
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
          <button id="integers-reset" type="button" onclick={resetIntegers}>Сброс</button>
        </div>
        <div class="mapping-grid" id="integers-list" style="margin-top:14px">
          {#each integerValues as item (item.n)}
            <div class={`map-column${linkedPairRoom !== null && item.n === linkedPairRoom - 1 ? " linked" : ""}`}>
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
        {#if linkedPairRoom !== null && linkedInteger}
          <div class="status info" id="integers-link" role="status" aria-live="polite" style="margin-top:8px">
            Комната {linkedPairRoom} из пар соответствует n = {linkedPairRoom} − 1 = {linkedInteger.n}, поэтому в
            нумерации целых ей достаётся f({linkedInteger.n}) = {signedInteger(linkedInteger.value)}.
          </div>
        {/if}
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
