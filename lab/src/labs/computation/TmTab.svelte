<script>
  import Panel from "../shared/Panel.svelte";
  import { normalizeWord, runTm, TM_PRESETS, tmPresetById } from "./model";

  const STATUS_LABELS = {
    running: "работает",
    accept: "принято",
    reject: "отвергнуто",
    limit: "лимит шагов",
  };

  let machineId = $state("increment");
  let input = $state("101");
  let cursor = $state(0);

  const machine = $derived(tmPresetById(machineId) ?? TM_PRESETS[0]);
  const run = $derived(runTm(machine, input, 300));
  const frames = $derived(run.frames);
  const safeCursor = $derived(Math.min(cursor, frames.length - 1));
  const current = $derived(frames[safeCursor] ?? frames[0]);
  const atEnd = $derived(safeCursor >= frames.length - 1);
  const statusLabel = $derived(STATUS_LABELS[current.status] ?? current.status);
  const tapeText = $derived(current.tape.join("").replace(/_/g, ""));

  function chooseMachine(id) {
    machineId = id;
    cursor = 0;
  }

  function setInput(value) {
    input = normalizeWord(value);
    cursor = 0;
  }

  function nextStep() {
    cursor = Math.min(frames.length - 1, safeCursor + 1);
  }

  function prevStep() {
    cursor = Math.max(0, safeCursor - 1);
  }

  function runAll() {
    cursor = frames.length - 1;
  }

  function resetStep() {
    cursor = 0;
  }

  function transitionFor(state, symbol) {
    const transition = machine.transitions[`${state}|${symbol}`];
    if (!transition) return "—";
    return `${transition.write}, ${transition.move}, ${transition.next}`;
  }
</script>

<div class="theory-tab theory-tm">
  <Panel class="theory-controls-panel">
    <div class="controls theory-controls">
      <label class="theory-field tm-preset-control">
        <span class="control-label">Машина</span>
        <select value={machineId} onchange={(event) => chooseMachine(event.currentTarget.value)}>
          {#each TM_PRESETS as preset}
            <option value={preset.id}>{preset.label}</option>
          {/each}
        </select>
      </label>
      <label class="theory-field tm-input-field">
        <span class="control-label">Лента на входе</span>
        <input class="tm-input" type="text" inputmode="numeric" value={input} oninput={(event) => setInput(event.currentTarget.value)} placeholder="0 и 1; пусто = одна пустая клетка" />
      </label>
      <div class="theory-step-buttons">
        <button type="button" onclick={resetStep} disabled={safeCursor === 0}>Сброс</button>
        <button type="button" onclick={prevStep} disabled={safeCursor === 0}>Назад</button>
        <button type="button" onclick={nextStep} disabled={atEnd}>Следующий шаг</button>
        <button type="button" onclick={runAll} disabled={atEnd}>В конец</button>
      </div>
    </div>
    <p class="theory-note">{machine.description}</p>
    <div class={`theory-status tm-status is-${current.status}`} role="status">
      <b>{statusLabel}</b>
      <span>шаг {current.step}; состояние {current.state}</span>
      <span class="theory-step-indicator">лента {tapeText || "—"}</span>
    </div>
    {#if current.status === "limit"}
      <div class="theory-warning">Машина не остановилась за 300 шагов. Это не доказательство незавершения - лишь граница наблюдения.</div>
    {/if}
  </Panel>

  <div class="theory-work">
    <Panel class="tm-tape-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Конфигурация</div>
          <h2>Лента и головка</h2>
        </div>
        <span class="theory-formula">q{current.state} · шаг {current.step}</span>
      </div>
      <div class="tm-tape" aria-label={`Лента: ${current.tape.join("")}; головка в позиции ${current.head}`}>
        {#each current.tape as symbol, index (index)}
          <span class={`tm-cell${index === current.head ? " is-head" : ""}`} class:is-blank={symbol === "_"}>{symbol === "_" ? "·" : symbol}</span>
        {/each}
      </div>
      <div class="tm-head-note">Головка в позиции <b>{current.head}</b>; пустой символ показан точкой.</div>
      <div class="tm-action">
        <span class="theory-k">Последний переход:</span> {current.action}
      </div>
      <div class="theory-trace-list">
        {#each frames as frame, index}
          <button type="button" class={`tm-trace-row${index === safeCursor ? " is-current" : ""}`} onclick={() => (cursor = index)}>
            <span class="tm-trace-step">{frame.step}</span>
            <span class="tm-trace-state">{frame.state}</span>
            <span class="tm-trace-tape">{frame.tape.map((item) => (item === "_" ? "·" : item)).join("")}</span>
          </button>
        {/each}
      </div>
    </Panel>

    <Panel class="tm-rules-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Программа</div>
          <h2>Таблица переходов</h2>
        </div>
      </div>
      <div class="tm-table-wrap">
        <table class="data tm-table">
          <thead>
            <tr>
              <th>состояние</th>
              {#each machine.symbols as symbol}
                <th>{symbol === "_" ? "␣" : symbol}</th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each machine.states as state}
              <tr class:is-current={state === current.state}>
                <th scope="row">{state}</th>
                {#each machine.symbols as symbol}
                  <td>{transitionFor(state, symbol)}</td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="theory-note">Ячейка читается как «записать, сдвинуть, новое состояние». Принятие и отвержение - листья дерева вычисления.</p>
    </Panel>
  </div>
</div>
