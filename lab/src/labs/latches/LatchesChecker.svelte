<script>
  import { onDestroy } from "svelte";
  import { pluralRu } from "../../domain/counting";
  import Panel from "../shared/Panel.svelte";
  import { CHECKER_MAX_DEPTH, CHECKER_PROPERTIES, countSequences } from "./checker";
  import CheckerWorker from "./checker.worker?worker";

  let { mode, onApply } = $props();

  const maxDepth = CHECKER_MAX_DEPTH;
  const checkerHelp = {
    title: "Проверка перебором",
    summary: "Ищет контрпример ко всем последовательностям входов до 9 шагов включительно.",
    details: [
      "Для каждого свойства перебираются все последовательности входов длины от 1 до 9; поиск идёт по возрастанию длины, поэтому найденный контрпример кратчайший.",
      "Проверка выполняется в отдельном Web Worker: интерфейс не замирает, прогресс обновляется на лету.",
      "Кнопка «Показать контрпример в лабе» подставляет найденную последовательность в редактор и выбирает последний шаг.",
      "Свойства с контрпримером показывают, где модель ведёт себя не так, как ожидается; свойства без контрпримера подтверждены на всём переборе.",
    ],
  };

  let chosen = $state({});
  let running = $state(false);
  let showProgress = $state(false);
  let checked = $state(0);
  let total = $state(0);
  let result = $state(null);
  let errorText = $state("");
  let worker = null;
  let progressTimer = 0;
  let requestSeq = 0;

  const properties = $derived(CHECKER_PROPERTIES[mode]);
  const selectedId = $derived(chosen[mode] ?? properties[0].id);
  const selected = $derived(properties.find((item) => item.id === selectedId) ?? properties[0]);
  const expectedViolation = $derived(selected.expectViolation === true);
  const resultOk = $derived(
    result ? (expectedViolation ? Boolean(result.counterexample) : !result.counterexample) : false,
  );
  const percent = $derived(total > 0 ? Math.min(100, Math.round((checked / total) * 100)) : 0);

  function stop() {
    if (progressTimer) {
      clearTimeout(progressTimer);
      progressTimer = 0;
    }
    showProgress = false;
    if (worker) {
      worker.terminate();
      worker = null;
    }
    running = false;
  }

  function selectProperty(id) {
    stop();
    chosen = { ...chosen, [mode]: id };
    result = null;
    errorText = "";
    checked = 0;
    total = 0;
  }

  function run() {
    stop();
    result = null;
    errorText = "";
    checked = 0;
    total = countSequences(maxDepth);
    running = true;
    showProgress = false;
    const current = new CheckerWorker();
    const requestId = ++requestSeq;
    worker = current;
    progressTimer = window.setTimeout(() => {
      progressTimer = 0;
      if (running && worker === current) showProgress = true;
    }, 150);
    current.onmessage = (event) => {
      const data = event.data;
      if (!data || data.requestId !== requestId) return;
      if (data.type === "progress") {
        checked = data.checked;
        total = data.total;
        return;
      }
      if (data.type === "result") {
        if (progressTimer) {
          clearTimeout(progressTimer);
          progressTimer = 0;
        }
        showProgress = false;
        checked = data.checked;
        total = data.total;
        result = data;
        running = false;
        current.terminate();
        if (worker === current) worker = null;
      }
    };
    current.onerror = (event) => {
      if (progressTimer) {
        clearTimeout(progressTimer);
        progressTimer = 0;
      }
      showProgress = false;
      errorText = event.message || "Не удалось выполнить проверку.";
      running = false;
      current.terminate();
      if (worker === current) worker = null;
    };
    current.postMessage({ requestId, mode, propertyId: selected.id, maxDepth });
  }

  function applyCounterexample() {
    if (result?.counterexample && onApply) onApply(result.counterexample);
  }

  function stepLabel(step) {
    return mode === "sr" ? `S=${step.s ? 1 : 0}, R=${step.r ? 1 : 0}` : `D=${step.d ? 1 : 0}, C=${step.c ? 1 : 0}`;
  }

  function countLabel(value) {
    return value.toLocaleString("ru-RU");
  }

  function timeLabel(ms) {
    return ms < 1 ? "<1 мс" : `${ms} мс`;
  }

  $effect(() => {
    mode;
    stop();
    result = null;
    errorText = "";
    checked = 0;
    total = 0;
  });

  onDestroy(stop);
</script>

<Panel class="seq-checker-panel" help={checkerHelp}>
  <div class="panel-head">
    <div>
      <div class="eyebrow">Проверка</div>
      <h2>Перебор последовательностей</h2>
    </div>
    <span class="checker-limit">до {maxDepth} шагов</span>
  </div>

  <div class="checker">
    <div class="checker-props" role="group" aria-label="Проверяемые свойства">
      {#each properties as property}
        <button
          type="button"
          aria-pressed={selected.id === property.id}
          class:is-active={selected.id === property.id}
          onclick={() => selectProperty(property.id)}
        >{property.title}</button>
      {/each}
    </div>

    <p class="checker-statement">{selected.statement}</p>

    <div class="checker-actions">
      <button type="button" class="btn btn-primary" onclick={run} disabled={running} aria-busy={running}>
        Проверить перебором
      </button>
      {#if running && showProgress}
        <div class="checker-progress" role="status" aria-live="polite">
          <span>Проверено: {countLabel(checked)} / {countLabel(total)}</span>
          <span class="checker-bar" aria-hidden="true"><i style={`width: ${percent}%`}></i></span>
        </div>
      {/if}
    </div>

    {#if errorText}
      <p class="checker-error" role="alert">{errorText}</p>
    {/if}

    {#if result}
      <div class="checker-result" class:is-bad={!resultOk} class:is-ok={resultOk} role="status">
        {#if result.counterexample}
          <p>
            {#if expectedViolation}
              <b>Миф опровергнут:</b> найден контрпример длины {result.counterexample.length} — при C=1 триггер не прозрачен.
            {:else}
              <b>Свойство нарушено:</b> найден контрпример длины {result.counterexample.length}.
            {/if}
            За {timeLabel(result.elapsedMs)} проверено {countLabel(result.checked)}
            {pluralRu(result.checked, "последовательность", "последовательности", "последовательностей")}.
          </p>
          <ol class="checker-sequence">
            {#each result.counterexample as step, index}
              <li><span>шаг {index + 1}</span><b>{stepLabel(step)}</b></li>
            {/each}
          </ol>
          <button type="button" class="btn" onclick={applyCounterexample}>Показать контрпример в лабе</button>
        {:else}
          <p>
            {#if expectedViolation}
              <b>Миф подтвердился перебором.</b>
            {:else}
              <b>Свойство подтверждено перебором.</b>
            {/if}
            Проверены все {countLabel(result.checked)}
            {pluralRu(result.checked, "последовательность", "последовательности", "последовательностей")} до {result.maxDepth} шагов
            за {timeLabel(result.elapsedMs)} — контрпримера нет.
          </p>
        {/if}
      </div>
    {/if}
  </div>
</Panel>

<style>
  .checker {
    display: grid;
    gap: 10px;
    min-width: 0;
  }
  .checker-limit {
    color: var(--muted);
    font-family: var(--mono);
    font-size: 12px;
    white-space: nowrap;
  }
  .checker-props {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .checker-props button {
    padding: 5px 10px;
    border: 1px solid var(--line-soft);
    border-radius: 2px;
    background: var(--surface);
    color: var(--muted);
    font-family: inherit;
    font-size: 12.5px;
    line-height: 1.2;
    cursor: pointer;
  }
  .checker-props button:hover {
    border-color: var(--line);
    color: var(--ink);
  }
  .checker-props button.is-active {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--ink);
    font-weight: 650;
  }
  .checker-statement {
    margin: 0;
    color: var(--ink);
    font-size: 13.5px;
    line-height: 1.5;
  }
  .checker-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .checker-progress {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    color: var(--muted);
    font-family: var(--mono);
    font-size: 12px;
  }
  .checker-bar {
    display: inline-block;
    width: 140px;
    height: 4px;
    overflow: hidden;
    border-radius: 2px;
    background: var(--line-soft);
  }
  .checker-bar i {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 90ms linear;
  }
  .checker-result {
    display: grid;
    justify-items: start;
    gap: 8px;
    padding: 10px 12px;
    border: 1px solid var(--line-soft);
    border-left: 3px solid var(--green);
    border-radius: 0 2px 2px 0;
    background: var(--surface);
    font-size: 13.5px;
    line-height: 1.5;
  }
  .checker-result.is-bad {
    border-left-color: var(--amber);
  }
  .checker-result p {
    margin: 0;
  }
  .checker-sequence {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .checker-sequence li {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    padding: 4px 8px;
    border: 1px solid var(--line-soft);
    border-radius: 2px;
    background: var(--surface);
  }
  .checker-sequence span {
    color: var(--muted);
    font-family: var(--mono);
    font-size: 11px;
    text-transform: uppercase;
  }
  .checker-sequence b {
    color: var(--ink);
    font-family: var(--mono);
    font-size: 12.5px;
  }
  .checker-error {
    margin: 0;
    color: var(--amber);
    font-size: 13px;
  }
</style>
