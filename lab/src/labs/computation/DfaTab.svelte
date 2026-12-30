<script>
  import { pluralRu } from "../../domain/counting";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import GraphEditor from "../shared/GraphEditor.svelte";
  import StepButtons from "../shared/StepButtons.svelte";
  import StepModeSwitch from "../shared/StepModeSwitch.svelte";
  import { binaryWordError, DFA_PRESETS, dfaPresetById, removeDfaState, runDfa } from "./model";

  const initial = dfaPresetById("ends01") ?? DFA_PRESETS[0];

  const INITIAL_POSITIONS = [
    [115, 185],
    [305, 70],
    [495, 185],
  ];
  let presetId = $state("ends01");
  let transitions = $state(initial.transitions.map((row) => row.slice()));
  let accepting = $state(initial.accepting.slice());
  let positions = $state(INITIAL_POSITIONS.map(([x, y]) => ({ x, y })));
  let word = $state("101");
  let step = $state(0);
  let stepMode = $state(false);

  const definition = $derived({ id: presetId, label: "", description: "", transitions, accepting });
  const wordError = $derived(binaryWordError(word));
  const run = $derived(runDfa(definition, wordError ? "" : word));
  const nodes = $derived(
    transitions.map((_, index) => ({
      id: String(index),
      label: `q${index}`,
      x: positions[index]?.x ?? 115 + index * 70,
      y: positions[index]?.y ?? 185,
      accepting: accepting[index] ?? false,
    })),
  );
  const edges = $derived.by(() => {
    const list = [];
    transitions.forEach((row, state) => {
      row.forEach((target, symbol) => {
        list.push({
          id: `${state}-${symbol}-${target}`,
          from: String(state),
          to: String(target),
          label: String(symbol),
          curve: symbol === 0 ? -1 : 1,
        });
      });
    });
    return list;
  });
  const stateOptions = $derived(transitions.map((_, index) => index));
  const normalized = $derived(run.normalized);
  const path = $derived(run.path);
  const maxStep = $derived(normalized.length);
  const currentIndex = $derived(stepMode ? Math.min(step, maxStep) : maxStep);
  const currentState = $derived(path[currentIndex] ?? 0);
  const atEnd = $derived(currentIndex >= maxStep);
  const activeEdge = $derived(
    currentIndex > 0
      ? `${path[currentIndex - 1]}-${normalized[currentIndex - 1]}-${path[currentIndex]}`
      : "",
  );
  const trace = $derived(
    path
      .slice(0, currentIndex + 1)
      .map((state) => `q${state}`)
      .join(" → "),
  );
  const remaining = $derived(normalized.slice(currentIndex));

  function choosePreset(id) {
    presetId = id;
    const preset = dfaPresetById(id);
    if (!preset) return;
    transitions = preset.transitions.map((row) => row.slice());
    accepting = preset.accepting.slice();
    positions = INITIAL_POSITIONS.map(([x, y]) => ({ x, y }));
    word = "101";
    step = 0;
  }

  function setPositions(nextNodes) {
    positions = nextNodes.map((node) => ({ x: node.x, y: node.y }));
  }

  function addNode(position) {
    const index = transitions.length;
    transitions = [...transitions.map((row) => row.slice()), [index, index]];
    accepting = [...accepting, false];
    positions = [...positions, { x: position.x, y: position.y }];
    step = 0;
    presetId = "custom";
  }

  function removeState(index) {
    if (transitions.length <= 1 || !Number.isInteger(index) || index <= 0 || index >= transitions.length) return;
    const next = removeDfaState(definition, index);
    transitions = next.transitions;
    accepting = next.accepting;
    positions = positions.filter((_, position) => position !== index);
    step = 0;
    presetId = "custom";
  }

  function removeNode(id) {
    removeState(Number(id));
  }

  function createEdge(from, to, label) {
    const state = Number(from);
    const symbol = Number(label);
    const target = Number(to);
    transitions = transitions.map((row, rowIndex) =>
      rowIndex === state ? row.map((value, colIndex) => (colIndex === symbol ? target : value)) : row,
    );
    step = 0;
    presetId = "custom";
  }

  function setWord(value) {
    word = value;
    step = 0;
  }

  function setTransition(state, symbol, value) {
    transitions = transitions.map((row, rowIndex) =>
      rowIndex === state ? row.map((target, colIndex) => (colIndex === symbol ? Number(value) : target)) : row,
    );
    step = 0;
    presetId = "custom";
  }

  function toggleAccept(state) {
    accepting = accepting.map((value, index) => (index === state ? !value : value));
    step = 0;
    presetId = "custom";
  }

  function nextStep() {
    step = Math.min(maxStep, step + 1);
  }

  function runAll() {
    step = maxStep;
  }

  function resetStep() {
    step = 0;
  }

  function setMode(mode) {
    stepMode = mode === "steps";
    step = 0;
  }

  function stepsWord(count) {
    return `${count} ${pluralRu(count, "шаг", "шага", "шагов")}`;
  }
</script>

<div class="theory-tab theory-dfa">
  <Panel
    class="theory-controls-panel"
    help={{
      title: "ДКА и слово",
      summary: "Задайте переходы и входное слово — вердикт, конечное состояние и трасса видны сразу.",
      details: [
        "Пресет выбирает стартовый автомат; таблица и граф позволяют менять переходы, старт и принимающие состояния.",
        "Режим «Результат» сразу показывает принято/отвергнуто и конечное состояние после всего слова.",
        "Режим «По шагам» сбрасывает курсор в начало и открывает кнопки Назад/Шаг/В конец для разбора перехода за переходом.",
        "Клик по ребру или таблице меняет переход; после изменения слова или автомата результат пересчитывается сразу.",
        "Двойной клик по полю добавляет состояние, Delete или крестик в таблице удаляет выбранное состояние; стартовое q0 защищено, а переходы в удалённое состояние перенаправляются в q0.",
      ],
    }}
  >
    <div class="controls theory-controls">
      <PresetPicker
        mode="select"
        label="Автомат"
        className="theory-field dfa-preset-control"
        value={presetId}
        groups={[{
          items: [
            ...DFA_PRESETS.map((preset) => ({ id: preset.id, label: preset.label })),
            { id: "custom", label: "своя таблица" },
          ],
        }]}
        onChoose={choosePreset}
      />
      <label class="theory-field dfa-word-field">
        <span class="control-label">Входное слово</span>
        <input class="dfa-word" type="text" inputmode="numeric" value={word} oninput={(event) => setWord(event.currentTarget.value)} aria-invalid={wordError ? "true" : undefined} placeholder="только 0 и 1" />
      </label>
      <div class="theory-mode-switch">
        <StepModeSwitch {stepMode} onChange={setMode} />
      </div>
      {#if stepMode}
        <StepButtons
          className="theory-step-buttons"
          items={[
            { label: "Сброс", onClick: resetStep, disabled: step === 0 },
            { label: "Шаг", onClick: nextStep, disabled: atEnd },
            { label: "В конец", onClick: runAll, disabled: atEnd },
          ]}
        />
      {/if}
    </div>
    <p class="theory-note">{presetId === "custom" ? "Автомат изменён: отредактируйте переходы или принимающие состояния." : dfaPresetById(presetId)?.description}</p>
    <div class={`theory-status dfa-result ${wordError ? "is-bad" : atEnd ? (run.accepted ? "is-ok" : "is-bad") : ""}`} role="status">
      {#if wordError}
        <b>ошибка ввода</b>
        <span>{wordError}</span>
      {:else}
        <b>{atEnd ? (run.accepted ? "принято" : "отвергнуто") : "выполняется"}</b>
        <span>{stepMode ? `шаг ${currentIndex} из ${maxStep} · состояние q${currentState}` : `итог: ${stepsWord(maxStep)} · конечное состояние q${currentState}`}</span>
        <span class="theory-step-indicator">q0 → … → q{path.at(-1) ?? 0}</span>
      {/if}
    </div>
  </Panel>

  <div class="theory-work">
    <Panel class="dfa-graph-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Диаграмма</div>
          <h2>Переходы автомата</h2>
        </div>
        <span class="theory-formula"><Formula tex={String.raw`\delta: Q \times \{0,1\} \to Q`} /></span>
      </div>
      <GraphEditor
        nodes={nodes}
        edges={edges}
        width={600}
        height={300}
        nodeRadius={27}
        nodeClass="dfa-node"
        startNodeId="0"
        currentNodeId={String(currentState)}
        activeEdgeId={activeEdge}
        edgeOptions={[{ id: "0", label: "0" }, { id: "1", label: "1" }]}
        edgeModalTitle="Новый переход"
        edgeModalDescription="Выберите символ, по которому автомат переходит из одной вершины в другую."
        svgAriaLabel="Диаграмма автомата"
        onNodesChange={setPositions}
        onAddNode={addNode}
        onCreateEdge={createEdge}
        onNodeDelete={removeNode}
      />
      <div class="theory-legend">
        <span><i class="theory-swatch theory-swatch-start"></i>стартовое q0</span>
        <span><i class="theory-swatch theory-swatch-accept"></i>двойной круг - принимающее</span>
        <span><i class="theory-swatch theory-swatch-current"></i>текущее состояние</span>
      </div>
      <div class="dfa-trace">
        <div><span class="theory-k">Трасса:</span> <b>{trace || "q0"}</b></div>
        <div><span class="theory-k">Осталось:</span> <b>{remaining || "—"}</b></div>
      </div>
    </Panel>

    <div class="theory-side">
      <Panel class="dfa-table-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Таблица</div>
            <h2>Переходы и принятие</h2>
          </div>
        </div>
        <table class="data dfa-table">
          <thead>
            <tr><th>состояние</th><th>0</th><th>1</th><th>принимает</th></tr>
          </thead>
          <tbody>
            {#each transitions as row, state (state)}
              <tr class:is-current={currentState === state}>
                <th scope="row">
                  <span class="dfa-state-cell">
                    <span>q{state}{state === 0 ? " · старт" : ""}</span>
                    {#if state > 0 && transitions.length > 1}
                      <button type="button" class="dfa-remove-state" aria-label={`Удалить q${state}`} onclick={() => removeState(state)}>×</button>
                    {/if}
                  </span>
                </th>
                {#each row as target, symbol (symbol)}
                  <td>
                    <select class="dfa-transition" aria-label={`q${state} по ${symbol}`} value={target.toString()} onchange={(event) => setTransition(state, symbol, event.currentTarget.value)}>
                      {#each stateOptions as value}
                        <option value={value.toString()}>q{value}</option>
                      {/each}
                    </select>
                  </td>
                {/each}
                <td>
                  <input class="dfa-accept-toggle" type="checkbox" checked={accepting[state]} aria-label={`q${state} принимающее`} onchange={() => toggleAccept(state)} />
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
        <p class="theory-note">Тащите вершины мышкой, двойной клик по полю добавляет состояние, Delete или × удаляет вершину, Ctrl-протяжка задаёт переход. Стартовое q0 не удаляется; переходы в удалённое состояние перенаправляются в q0.</p>
      </Panel>
    </div>
  </div>
</div>
