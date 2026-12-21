<script>
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import {
    addTmState,
    binaryWordError,
    buildTmFromDraft,
    clampTmStepLimit,
    emptyTmDraft,
    formatTmTransition,
    removeTmState,
    runTm,
    setTmCell,
    setTmStateRole,
    TM_PRESETS,
    tmDraftFromMachine,
    tmPresetById,
  } from "./model";

  const STATUS_LABELS = {
    running: "работает",
    accept: "принято",
    reject: "отвергнуто",
    limit: "лимит шагов",
  };

  let machineId = $state("increment");
  let input = $state("101");
  let cursor = $state(0);
  let stepMode = $state(false);
  let limitText = $state("300");
  let customDraft = $state(null);
  let newStateName = $state("");
  let draftError = $state("");

  const validation = $derived.by(() => {
    if (machineId === "custom" && customDraft) return buildTmFromDraft(customDraft);
    return { machine: tmPresetById(machineId) ?? TM_PRESETS[0], issues: [] };
  });
  const machine = $derived(validation.machine);
  const maxSteps = $derived(clampTmStepLimit(limitText));
  const hasErrors = $derived(validation.issues.length > 0);
  const isCustom = $derived(machineId === "custom" && Boolean(customDraft));
  const wordError = $derived(binaryWordError(input));
  const run = $derived(runTm(machine, wordError ? "" : input, hasErrors || wordError ? 0 : maxSteps));
  const frames = $derived(run.frames);
  const safeCursor = $derived(stepMode ? Math.min(cursor, frames.length - 1) : frames.length - 1);
  const current = $derived(frames[safeCursor] ?? frames[0]);
  const atEnd = $derived(safeCursor >= frames.length - 1);
  const statusLabel = $derived(wordError ? "ошибка ввода" : hasErrors ? "ошибка программы" : STATUS_LABELS[current.status] ?? current.status);
  const statusTone = $derived(
    wordError || hasErrors ? "bad" : current.status === "accept" ? "ok" : current.status === "reject" ? "bad" : current.status,
  );
  const tapeText = $derived(current.tape.join("").replace(/_/g, ""));
  const activeKey = $derived(current.transitionKey ?? "");
  const issueByKey = $derived(new Map(validation.issues.map((issue) => [issue.key, issue])));
  const tableStates = $derived(isCustom && customDraft ? customDraft.states : machine.states);
  const description = $derived(
    isCustom
      ? "Своя машина: состояния, роли и переходы редактируются. Пустая ячейка означает отсутствие перехода."
      : machine.description,
  );
  const traceWindow = $derived.by(() => {
    if (frames.length <= 600) {
      return {
        items: frames.map((frame, index) => ({ frame, index })),
        start: 0,
        end: frames.length,
      };
    }
    let start = Math.max(0, safeCursor - 100);
    let end = Math.min(frames.length, start + 200);
    start = Math.max(0, end - 200);
    return {
      items: frames.slice(start, end).map((frame, offset) => ({ frame, index: start + offset })),
      start,
      end,
    };
  });

  function chooseMachine(id) {
    if (id === "custom" && !customDraft) {
      const source = tmPresetById(machineId) ?? TM_PRESETS[0];
      customDraft = tmDraftFromMachine(source);
    }
    machineId = id;
    cursor = 0;
    draftError = "";
  }

  function editAsCustom() {
    const source = tmPresetById(machineId) ?? TM_PRESETS[0];
    customDraft = tmDraftFromMachine(source);
    machineId = "custom";
    cursor = 0;
    draftError = "";
  }

  function resetCustomDraft() {
    customDraft = emptyTmDraft();
    newStateName = "";
    draftError = "";
    cursor = 0;
  }

  function setInput(value) {
    input = value;
    cursor = 0;
  }

  function setLimit(value) {
    limitText = value;
    cursor = 0;
  }

  function normalizeLimitInput() {
    limitText = String(maxSteps);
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

  function setMode(mode) {
    stepMode = mode === "steps";
    cursor = 0;
  }

  function selectFrame(index) {
    stepMode = true;
    cursor = Math.max(0, Math.min(index, frames.length - 1));
  }

  function jumpToState(state) {
    const index = frames.findIndex((frame) => frame.state === state);
    if (index >= 0) selectFrame(index);
  }

  function jumpToTransition(state, symbol) {
    const key = `${state}|${symbol}`;
    const index = frames.findIndex((frame) => frame.transitionKey === key);
    if (index >= 0) selectFrame(index);
  }

  function transitionFor(state, symbol) {
    const transition = machine.transitions[`${state}|${symbol}`];
    if (!transition) return "—";
    return formatTmTransition(transition);
  }

  function cellValue(state, symbol) {
    if (isCustom && customDraft) return customDraft.cells[`${state}|${symbol}`] ?? "";
    return transitionFor(state, symbol);
  }

  function setCell(state, symbol, value) {
    if (!customDraft) return;
    customDraft = setTmCell(customDraft, state, symbol, value);
    draftError = "";
    cursor = 0;
  }

  function setRole(role, state) {
    if (!customDraft) return;
    customDraft = setTmStateRole(customDraft, role, state);
    draftError = "";
    cursor = 0;
  }

  function addState() {
    if (!customDraft) return;
    const result = addTmState(customDraft, newStateName);
    if (result.error) {
      draftError = result.error;
      return;
    }
    customDraft = result.draft;
    newStateName = "";
    draftError = "";
    cursor = 0;
  }

  function removeState(name) {
    if (!customDraft) return;
    const result = removeTmState(customDraft, name);
    if (result.error) {
      draftError = result.error;
      return;
    }
    customDraft = result.draft;
    draftError = "";
    cursor = 0;
  }

  function canRemove(state) {
    if (!isCustom || !customDraft) return false;
    return state !== customDraft.start && state !== customDraft.accept && state !== customDraft.reject;
  }

  function onStateKeydown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      addState();
    }
  }
</script>

<div class="theory-tab theory-tm">
  <Panel
    class="theory-controls-panel"
    help={{
      title: "Машина Тьюринга",
      summary: "Лента, головка и таблица переходов; итог запуска виден сразу, шаги — по запросу.",
      details: [
        "Пресет выбирает готовую машину; свой вариант собирается в таблице переходов справа.",
        "Поле «Лента на входе» задаёт начальное слово; пустое поле соответствует одной пустой клетке.",
        "Режим «Результат» сразу показывает конечную ленту и статус: принято, отвергнуто или лимит шагов.",
        "Включите «По шагам», чтобы листать конфигурации кнопками или кликом по строке трассы.",
      ],
    }}
  >
    <div class="controls theory-controls">
      <PresetPicker
        mode="select"
        label="Машина"
        className="theory-field tm-preset-control"
        value={machineId}
        groups={[{
          items: [
            ...TM_PRESETS.map((preset) => ({ id: preset.id, label: preset.label })),
            { id: "custom", label: "своя машина" },
          ],
        }]}
        onChoose={chooseMachine}
      />
      <label class="theory-field tm-input-field">
        <span class="control-label">Лента на входе</span>
        <input class="tm-input" type="text" inputmode="numeric" value={input} oninput={(event) => setInput(event.currentTarget.value)} aria-invalid={wordError ? "true" : undefined} placeholder="0 и 1; пусто = одна пустая клетка" />
      </label>
      <label class="theory-field tm-limit-field">
        <span class="control-label">Лимит шагов</span>
        <input
          class="tm-limit"
          type="number"
          min="1"
          max="5000"
          step="1"
          value={limitText}
          oninput={(event) => setLimit(event.currentTarget.value)}
          onblur={normalizeLimitInput}
        />
      </label>
      <div class="theory-mode-switch">
        <Segmented
          options={[{ id: "result", label: "Результат" }, { id: "steps", label: "По шагам" }]}
          value={stepMode ? "steps" : "result"}
          onChange={setMode}
          label="Режим разбора"
        />
      </div>
      {#if stepMode}
        <div class="theory-step-buttons">
          <button type="button" onclick={resetStep} disabled={safeCursor === 0}>Сброс</button>
          <button type="button" onclick={prevStep} disabled={safeCursor === 0}>Назад</button>
          <button type="button" onclick={nextStep} disabled={atEnd}>Следующий шаг</button>
          <button type="button" onclick={runAll} disabled={atEnd}>В конец</button>
        </div>
      {/if}
    </div>
    <p class="theory-note">{description}</p>
    <p class="theory-note tm-limit-note">Шагов за запуск: {maxSteps}. Диапазон 1–5000, по умолчанию 300.</p>
    <div class={`theory-status tm-status is-${statusTone}`} role="status">
      {#if wordError}
        <b>ошибка ввода</b>
        <span>{wordError}</span>
      {:else}
        <b>{statusLabel}</b>
        <span>{stepMode ? `шаг ${current.step} из ${maxSteps}; состояние ${current.state}` : `итог: шаг ${current.step}; состояние ${current.state}`}</span>
        <span class="theory-step-indicator">лента {tapeText || "—"}</span>
      {/if}
    </div>
    {#if wordError}
      <div class="theory-warning tm-input-warning" role="alert">{wordError}</div>
    {:else if hasErrors}
      <div class="theory-warning tm-invalid-warning">Программа не запущена: исправьте ошибки в таблице переходов.</div>
    {:else if current.status === "limit"}
      <div class="theory-warning">Машина не остановилась за {maxSteps} шагов. Это не доказательство незавершения - лишь граница наблюдения.</div>
    {/if}
  </Panel>

  <div class="theory-work">
    <Panel class="tm-tape-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Конфигурация</div>
          <h2>Лента и головка</h2>
        </div>
        <span class="theory-formula">{current.state} · шаг {current.step}</span>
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
        {#if traceWindow.start > 0 || traceWindow.end < frames.length}
          <div class="tm-trace-window-note">кадры {traceWindow.start}–{traceWindow.end - 1} из {frames.length}</div>
        {/if}
        {#each traceWindow.items as item (item.index)}
          <button type="button" class={`tm-trace-row${item.index === safeCursor ? " is-current" : ""}`} onclick={() => selectFrame(item.index)}>
            <span class="tm-trace-step">{item.frame.step}</span>
            <span class="tm-trace-state">{item.frame.state}</span>
            <span class="tm-trace-tape">{item.frame.tape.map((symbol) => (symbol === "_" ? "·" : symbol)).join("")}</span>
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
        {#if isCustom}
          <span class="tm-edit-badge">своя машина</span>
        {:else}
          <button type="button" class="tm-edit-toggle" onclick={editAsCustom}>Редактировать как свою</button>
        {/if}
      </div>
      {#if isCustom && customDraft}
        <div class="tm-state-controls">
          <label class="tm-role-field">
            <span class="control-label">старт</span>
            <select class="tm-role-select" aria-label="Стартовое состояние" value={customDraft.start} onchange={(event) => setRole("start", event.currentTarget.value)}>
              {#each customDraft.states as state}
                <option value={state}>{state}</option>
              {/each}
            </select>
          </label>
          <label class="tm-role-field">
            <span class="control-label">принять</span>
            <select class="tm-role-select" aria-label="Принимающее состояние" value={customDraft.accept} onchange={(event) => setRole("accept", event.currentTarget.value)}>
              {#each customDraft.states as state}
                <option value={state}>{state}</option>
              {/each}
            </select>
          </label>
          <label class="tm-role-field">
            <span class="control-label">отвергнуть</span>
            <select class="tm-role-select" aria-label="Отвергающее состояние" value={customDraft.reject} onchange={(event) => setRole("reject", event.currentTarget.value)}>
              {#each customDraft.states as state}
                <option value={state}>{state}</option>
              {/each}
            </select>
          </label>
        </div>
        <div class="tm-state-add">
          <input
            class="tm-new-state"
            type="text"
            value={newStateName}
            aria-label="Имя нового состояния"
            placeholder="новое состояние"
            oninput={(event) => (newStateName = event.currentTarget.value)}
            onkeydown={onStateKeydown}
          />
          <button type="button" class="tm-add-state-btn" onclick={addState} disabled={!newStateName.trim()}>Добавить состояние</button>
          <button type="button" class="tm-empty-btn" onclick={resetCustomDraft}>Пустая машина</button>
        </div>
        {#if draftError}
          <div class="tm-edit-error" role="alert">{draftError}</div>
        {/if}
        {#if validation.issues.length > 0}
          <ul class="tm-issues" aria-label="Ошибки программы">
            {#each validation.issues as issue}
              <li>{issue.message}</li>
            {/each}
          </ul>
        {/if}
      {/if}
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
            {#each tableStates as state}
              {@const stateIssue = issueByKey.get(`state:${state}`)}
              <tr class:is-current={state === current.state}>
                <th scope="row">
                  <div class="tm-state-head">
                    <button type="button" class="tm-state-jump" onclick={() => jumpToState(state)} title="Показать шаг в этом состоянии">{state}</button>
                    {#if canRemove(state)}
                      <button type="button" class="tm-state-remove" aria-label={`Удалить ${state}`} onclick={() => removeState(state)}>×</button>
                    {/if}
                  </div>
                  {#if stateIssue}
                    <span class="tm-cell-error">{stateIssue.message}</span>
                  {/if}
                </th>
                {#each machine.symbols as symbol}
                  {@const key = `${state}|${symbol}`}
                  {@const issue = issueByKey.get(key)}
                  {#if isCustom && customDraft}
                    <td class:is-active={activeKey === key} class:has-error={Boolean(issue)} title={issue?.message}>
                      <input
                        class="tm-transition-input"
                        type="text"
                        value={cellValue(state, symbol)}
                        aria-label={`${state} по ${symbol === "_" ? "␣" : symbol}`}
                        aria-invalid={Boolean(issue)}
                        placeholder="—"
                        oninput={(event) => setCell(state, symbol, event.currentTarget.value)}
                      />
                    </td>
                  {:else}
                    <td class:is-active={activeKey === key}>
                      {#if transitionFor(state, symbol) === "—"}
                        <span class="tm-transition-missing">—</span>
                      {:else}
                        <button type="button" class="tm-transition-view" onclick={() => jumpToTransition(state, symbol)} title="Показать шаг с этим переходом">
                          {transitionFor(state, symbol)}
                        </button>
                      {/if}
                    </td>
                  {/if}
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="theory-note">
        {#if isCustom}
          Ячейка читается как «записать, сдвинуть (L/R/N), новое состояние». Пустая ячейка - отсутствие перехода; пустой символ записывается как <code>_</code> или <code>␣</code>. Клик по состоянию показывает шаг с ним.
        {:else}
          Ячейка читается как «записать, сдвинуть, новое состояние». Принятие и отвержение - листья дерева вычисления. Клик по состоянию или переходу показывает соответствующий шаг трассы.
        {/if}
      </p>
    </Panel>
  </div>
</div>
