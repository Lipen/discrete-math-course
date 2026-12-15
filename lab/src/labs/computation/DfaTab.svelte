<script>
  import Panel from "../shared/Panel.svelte";
  import { DFA_PRESETS, dfaPresetById, normalizeWord, runDfa } from "./model";

  const initial = dfaPresetById("ends01") ?? DFA_PRESETS[0];

  let presetId = $state("ends01");
  let transitions = $state(initial.transitions.map((row) => row.slice()));
  let accepting = $state(initial.accepting.slice());
  let word = $state("101");
  let step = $state(0);

  const definition = $derived({ id: presetId, label: "", description: "", transitions, accepting });
  const run = $derived(runDfa(definition, word));
  const normalized = $derived(run.normalized);
  const path = $derived(run.path);
  const maxStep = $derived(normalized.length);
  const currentIndex = $derived(Math.min(step, maxStep));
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

  const POS = [
    [115, 185],
    [305, 70],
    [495, 185],
  ];

  function edgePath(from, to, symbol) {
    const [x1, y1] = POS[from];
    const [x2, y2] = POS[to];
    if (from === to) {
      const lift = -1;
      return `M ${x1 - 10} ${y1 + lift * 26} C ${x1 - 48} ${y1 + lift * 76}, ${x1 + 48} ${y1 + lift * 76}, ${x1 + 10} ${y1 + lift * 26}`;
    }
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const pad = 27;
    const sx = x1 + ux * pad;
    const sy = y1 + uy * pad;
    const ex = x2 - ux * pad;
    const ey = y2 - uy * pad;
    const sign = symbol === 0 ? -1 : 1;
    const cx = (x1 + x2) / 2 + (-dy / length) * 15 * sign;
    const cy = (y1 + y2) / 2 + (dx / length) * 15 * sign;
    return `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`;
  }

  function edgeLabel(from, to, symbol) {
    const [x1, y1] = POS[from];
    const [x2, y2] = POS[to];
    if (from === to) {
      const lift = -1;
      return { x: x1, y: y1 + lift * 66 };
    }
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.hypot(dx, dy) || 1;
    const sign = symbol === 0 ? -1 : 1;
    return {
      x: (x1 + x2) / 2 + (-dy / length) * 13 * sign,
      y: (y1 + y2) / 2 + (dx / length) * 13 * sign,
    };
  }

  function isActiveEdge(from, to, symbol) {
    return activeEdge === `${from}-${symbol}-${to}`;
  }

  function choosePreset(id) {
    presetId = id;
    const preset = dfaPresetById(id);
    if (!preset) return;
    transitions = preset.transitions.map((row) => row.slice());
    accepting = preset.accepting.slice();
    word = "101";
    step = 0;
  }

  function setWord(value) {
    word = normalizeWord(value);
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
</script>

<div class="theory-tab theory-dfa">
  <Panel class="theory-controls-panel">
    <div class="controls theory-controls">
      <label class="theory-field dfa-preset-control">
        <span class="control-label">Автомат</span>
        <select value={presetId} onchange={(event) => choosePreset(event.currentTarget.value)}>
          {#each DFA_PRESETS as preset}
            <option value={preset.id}>{preset.label}</option>
          {/each}
          <option value="custom">своя таблица</option>
        </select>
      </label>
      <label class="theory-field dfa-word-field">
        <span class="control-label">Входное слово</span>
        <input class="dfa-word" type="text" inputmode="numeric" value={word} oninput={(event) => setWord(event.currentTarget.value)} placeholder="только 0 и 1" />
      </label>
      <div class="theory-step-buttons">
        <button type="button" onclick={resetStep} disabled={step === 0}>Сброс</button>
        <button type="button" onclick={nextStep} disabled={atEnd}>Шаг</button>
        <button type="button" onclick={runAll} disabled={atEnd}>В конец</button>
      </div>
    </div>
    <p class="theory-note">{presetId === "custom" ? "Автомат изменён: отредактируйте переходы или принимающие состояния." : dfaPresetById(presetId)?.description}</p>
    <div class={`theory-status dfa-result ${atEnd ? (run.accepted ? "is-ok" : "is-bad") : ""}`} role="status">
      <b>{atEnd ? (run.accepted ? "принято" : "отвергнуто") : "выполняется"}</b>
      <span>шаг {currentIndex} из {maxStep}; состояние q{currentState}</span>
      <span class="theory-step-indicator">q0 → … → q{path.at(-1) ?? 0}</span>
    </div>
  </Panel>

  <div class="theory-work">
    <Panel class="dfa-graph-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Диаграмма</div>
          <h2>Переходы автомата</h2>
        </div>
        <span class="theory-formula">δ: Q × {"{0,1}"} → Q</span>
      </div>
      <div class="dfa-canvas">
        <svg class="dfa-svg" viewBox="0 0 600 300" role="img" aria-label="Диаграмма автомата с тремя состояниями">
          <defs>
            <marker id="dfa-arrow" viewBox="0 0 9 7" refX="8" refY="3.5" markerWidth="8" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L9,3.5 L0,7 z" />
            </marker>
          </defs>
          <line class="dfa-start-arrow" x1="42" y1="185" x2="80" y2="185" marker-end="url(#dfa-arrow)" />
          <text class="dfa-start-label" x="24" y="176">старт</text>
          {#each transitions as row, state (state)}
            {#each row as target, symbol (symbol)}
              {@const label = edgeLabel(state, target, symbol)}
              <path
                class={`dfa-transition-edge${isActiveEdge(state, target, symbol) ? " is-active" : ""}`}
                d={edgePath(state, target, symbol)}
                marker-end="url(#dfa-arrow)"
              />
              <text class={`dfa-edge-label${isActiveEdge(state, target, symbol) ? " is-active" : ""}`} x={label.x} y={label.y} text-anchor="middle">{symbol}</text>
            {/each}
          {/each}
          {#each POS as [x, y], state}
            <g class={`dfa-node${currentState === state ? " is-current" : ""}${accepting[state] ? " is-accepting" : ""}`}>
              {#if accepting[state]}
                <circle class="dfa-accept-ring" cx={x} cy={y} r="33" />
              {/if}
              <circle class="dfa-node-circle" cx={x} cy={y} r="27" />
              <text class="dfa-node-label" x={x} y={y + 1} text-anchor="middle" dominant-baseline="middle">q{state}</text>
            </g>
          {/each}
        </svg>
      </div>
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
                <th scope="row">q{state}{state === 0 ? " · старт" : ""}</th>
                {#each row as target, symbol (symbol)}
                  <td>
                    <select class="dfa-transition" aria-label={`q${state} по ${symbol}`} value={target.toString()} onchange={(event) => setTransition(state, symbol, event.currentTarget.value)}>
                      {#each [0, 1, 2] as value}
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
        <p class="theory-note">Меняйте переходы и принимающие состояния - текущая трасса немедленно пересчитается.</p>
      </Panel>
    </div>
  </div>
</div>
