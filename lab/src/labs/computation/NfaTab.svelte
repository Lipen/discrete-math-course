<script>
  import { pluralRu } from "../../domain/counting";
  import Formula from "../shared/Formula.svelte";
  import GraphEditor from "../shared/GraphEditor.svelte";
  import MathText from "../shared/MathText.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import StepButtons from "../shared/StepButtons.svelte";
  import StepModeSwitch from "../shared/StepModeSwitch.svelte";
  import {
    addNfaState,
    binaryWordError,
    checkNfaDfaEquivalence,
    cloneNfa,
    formatNfaTargets,
    NFA_EPSILON_INDEX,
    NFA_PRESETS,
    NFA_SYMBOLS,
    nfaDiagnostics,
    nfaPresetById,
    parseNfaTargets,
    removeNfaState,
    removeNfaTransitionPair,
    runNfa,
    runSubsetDfa,
    setNfaAccepting,
    setNfaStart,
    setNfaTransition,
    subsetConstruction,
  } from "./model";

  const MAX_EDIT_STATES = 8;
  const initial = nfaPresetById("ends01") ?? NFA_PRESETS[0];

  const PRESET_POSITIONS = {
    ends01: [
      { x: 110, y: 185 },
      { x: 310, y: 95 },
      { x: 510, y: 185 },
    ],
    "third-one": [
      { x: 75, y: 190 },
      { x: 230, y: 95 },
      { x: 390, y: 95 },
      { x: 545, y: 190 },
    ],
    "astar-b": [
      { x: 100, y: 185 },
      { x: 305, y: 185 },
      { x: 510, y: 185 },
    ],
    "eps-trap": [
      { x: 100, y: 175 },
      { x: 290, y: 100 },
      { x: 290, y: 245 },
      { x: 500, y: 175 },
    ],
  };

  const NFA_COLUMNS = [
    { index: NFA_EPSILON_INDEX, label: "ε" },
    { index: 0, label: "0" },
    { index: 1, label: "1" },
  ];

  let presetId = $state("ends01");
  let nfa = $state(cloneNfa(initial));
  let word = $state("1001");
  let step = $state(0);
  let stepMode = $state(false);
  let cellText = $state({});
  let cellErrors = $state({});
  let stateError = $state(null);
  let positions = $state(positionsForPreset(initial));

  const wordError = $derived(binaryWordError(word));
  const run = $derived(runNfa(nfa, wordError ? "" : word));
  const dfa = $derived(subsetConstruction(nfa));
  const dfaRun = $derived(runSubsetDfa(dfa, wordError ? "" : word));
  const diagnostics = $derived(nfaDiagnostics(nfa));
  const checks = $derived(checkNfaDfaEquivalence(nfa, dfa, 5));
  const maxStep = $derived(run.normalized.length);
  const currentIndex = $derived(stepMode ? Math.min(step, maxStep) : maxStep);
  const currentSet = $derived(
    currentIndex === 0 ? run.start : (run.steps[currentIndex - 1]?.after ?? run.start),
  );
  const currentDfaState = $derived(dfaRun.path[currentIndex] ?? 0);
  const activeStep = $derived(currentIndex > 0 ? (run.steps[currentIndex - 1] ?? null) : null);
  const atEnd = $derived(currentIndex >= maxStep);
  const explosionPercent = $derived(
    dfa.totalSubsets > 0 ? Math.min(100, (dfa.states.length / dfa.totalSubsets) * 100) : 0,
  );

  function positionsFor(states) {
    for (const preset of NFA_PRESETS) {
      if (
        preset.states.length === states.length &&
        preset.states.every((name, index) => name === states[index])
      ) {
        return PRESET_POSITIONS[preset.id] ?? [];
      }
    }
    const count = states.length;
    if (count <= 1) return [{ x: 310, y: 170 }];
    if (count === 2) {
      return [
        { x: 130, y: 175 },
        { x: 490, y: 175 },
      ];
    }
    return states.map((_, index) => {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
      return {
        x: Math.round(310 + 210 * Math.cos(angle)),
        y: Math.round(170 + 70 * Math.sin(angle)),
      };
    });
  }

  function positionsForPreset(preset) {
    const fixed = PRESET_POSITIONS[preset.id];
    const fallback = positionsFor(preset.states);
    return Object.fromEntries(
      preset.states.map((name, index) => [name, fixed?.[index] ?? fallback[index] ?? { x: 310, y: 170 }]),
    );
  }

  function edgeKey(fromName, toName) {
    return JSON.stringify([fromName, toName]);
  }

  const graphEdges = $derived.by(() => {
    const grouped = new Map();
    nfa.transitions.forEach((row, from) => {
      row.forEach((targets, symbol) => {
        targets.forEach((to) => {
          if (to < 0 || to >= nfa.states.length) return;
          const fromName = nfa.states[from];
          const toName = nfa.states[to];
          const key = edgeKey(fromName, toName);
          let edge = grouped.get(key);
          if (!edge) {
            edge = { id: key, from: fromName, to: toName, fromIndex: from, toIndex: to, symbols: new Set() };
            grouped.set(key, edge);
          }
          edge.symbols.add(symbol);
        });
      });
    });
    const active = activeStep;
    return [...grouped.values()].map((edge) => {
      const label = [...edge.symbols]
        .sort((a, b) => a - b)
        .map((symbol) => NFA_SYMBOLS[symbol])
        .join(",");
      const isActive = Boolean(
        active &&
          edge.symbols.has(active.symbol) &&
          active.before.includes(edge.fromIndex) &&
          active.moved.includes(edge.toIndex),
      );
      const isEpsilon = edge.symbols.size === 1 && edge.symbols.has(NFA_EPSILON_INDEX);
      return {
        id: edge.id,
        from: edge.from,
        to: edge.to,
        label,
        className: [isEpsilon ? "is-eps" : "", isActive ? "is-active" : ""].filter(Boolean).join(" "),
        labelClass: isActive ? "is-active" : "",
      };
    });
  });

  const graphNodes = $derived(
    nfa.states.map((name, index) => ({
      id: name,
      label: name,
      x: positions[name]?.x ?? 310,
      y: positions[name]?.y ?? 170,
      accepting: nfa.accepting[index] ?? false,
      className: currentSet.includes(index) ? "is-current" : "",
      ariaLabel: `Состояние ${name}${currentSet.includes(index) ? ", текущее" : ""}${nfa.accepting[index] ? ", принимающее" : ""}`,
    })),
  );

  function formatSet(indices, states) {
    if (!indices || indices.length === 0) return "∅";
    return `{${indices.map((index) => states[index] ?? index).join(", ")}}`;
  }

  function nextStateName() {
    let index = 1;
    while (nfa.states.includes(`q${index}`)) index++;
    return `q${index}`;
  }

  function choosePreset(id) {
    presetId = id;
    const preset = nfaPresetById(id);
    if (!preset) return;
    nfa = cloneNfa(preset);
    positions = positionsForPreset(preset);
    word = "1001";
    step = 0;
    cellText = {};
    cellErrors = {};
    stateError = null;
  }

  function clearTableDrafts() {
    cellText = {};
    cellErrors = {};
  }

  function markCustomEdit() {
    presetId = "custom";
    step = 0;
    clearTableDrafts();
  }

  function addState(point = null) {
    if (nfa.states.length >= MAX_EDIT_STATES) {
      stateError = `Не больше ${MAX_EDIT_STATES} состояний: перебор подмножеств станет слишком большим.`;
      return;
    }
    const name = nextStateName();
    const result = addNfaState(nfa, name);
    if (result.error) {
      stateError = result.error;
      return;
    }
    nfa = result.nfa;
    const fallback = positionsFor(result.nfa.states).at(-1) ?? { x: 310, y: 170 };
    positions = { ...positions, [name]: point ?? fallback };
    stateError = null;
    presetId = "custom";
    step = 0;
  }

  function removeState(index) {
    const removedName = nfa.states[index];
    const result = removeNfaState(nfa, index);
    if (result.error) {
      stateError = result.error;
      return;
    }
    nfa = result.nfa;
    const nextPositions = { ...positions };
    delete nextPositions[removedName];
    positions = nextPositions;
    clearTableDrafts();
    stateError = null;
    presetId = "custom";
    step = 0;
  }

  function setPositions(nextNodes) {
    const next = { ...positions };
    for (const node of nextNodes) next[node.id] = { x: node.x, y: node.y };
    positions = next;
  }

  function removeNode(name) {
    const index = nfa.states.indexOf(name);
    if (index >= 0) removeState(index);
  }

  function createGraphEdge(fromName, toName, option) {
    const from = nfa.states.indexOf(fromName);
    const to = nfa.states.indexOf(toName);
    if (from < 0 || to < 0) return;
    const symbol = option === "ε" ? NFA_EPSILON_INDEX : Number(option);
    if (!Number.isInteger(symbol) || symbol < 0 || symbol > NFA_EPSILON_INDEX) return;
    const current = nfa.transitions[from]?.[symbol] ?? [];
    nfa = setNfaTransition(nfa, from, symbol, [...current, to]);
    markCustomEdit();
  }

  function deleteGraphEdge(id) {
    let endpoints;
    try {
      endpoints = JSON.parse(id);
    } catch {
      return;
    }
    if (!Array.isArray(endpoints) || endpoints.length !== 2) return;
    const from = nfa.states.indexOf(endpoints[0]);
    const to = nfa.states.indexOf(endpoints[1]);
    if (from < 0 || to < 0) return;
    nfa = removeNfaTransitionPair(nfa, from, to);
    markCustomEdit();
  }

  function setStart(index) {
    nfa = setNfaStart(nfa, index);
    presetId = "custom";
    step = 0;
  }

  function toggleAccept(index, checked) {
    nfa = setNfaAccepting(nfa, index, checked);
    presetId = "custom";
    step = 0;
  }

  function setCell(state, symbol, text) {
    const key = `${state}:${symbol}`;
    cellText = { ...cellText, [key]: text };
    const parsed = parseNfaTargets(text, nfa.states);
    if (parsed.error) {
      cellErrors = { ...cellErrors, [key]: parsed.error };
      return;
    }
    if (key in cellErrors) {
      const nextErrors = { ...cellErrors };
      delete nextErrors[key];
      cellErrors = nextErrors;
    }
    nfa = setNfaTransition(nfa, state, symbol, parsed.targets);
    presetId = "custom";
    step = 0;
  }

  function setWord(value) {
    word = value;
    step = 0;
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

<div class="theory-tab theory-nfa">
  <Panel
    class="theory-controls-panel"
    help={{
      title: "НКА и подмножества",
      summary: "Недетерминированный автомат с ε-переходами; по шагам видно множество состояний и построенный ДКА.",
      details: [
        "Диаграмма и таблица — один и тот же НКА: вершины и переходы можно тащить, добавлять и удалять, а таблица показывает точные цели по каждому символу.",
        "Режим «Результат» сразу показывает принято/отвергнуто и множество состояний после всего слова.",
        "Режим «По шагам» показывает текущее множество и соответствующий ДКА после каждого символа.",
        "Проверка эквивалентности строит подмножества НКА и сравнивает их с ДКА.",
      ],
    }}
  >
    <div class="controls theory-controls">
      <PresetPicker
        mode="select"
        label="Автомат"
        className="theory-field nfa-preset-control"
        value={presetId}
        groups={[{
          items: [
            ...NFA_PRESETS.map((preset) => ({ id: preset.id, label: preset.label })),
            { id: "custom", label: "свой НКА" },
          ],
        }]}
        onChoose={choosePreset}
      />
      <label class="theory-field nfa-word-field">
        <span class="control-label">Входное слово</span>
        <input class="nfa-word" type="text" inputmode="numeric" value={word} oninput={(event) => setWord(event.currentTarget.value)} aria-invalid={wordError ? "true" : undefined} placeholder="только 0 и 1" />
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
    <p class="theory-note">{presetId === "custom" ? "НКА изменён: правьте граф или таблицу, старт и принимающие состояния." : nfaPresetById(presetId)?.description}</p>
    <div class={`theory-status nfa-result ${wordError ? "is-bad" : atEnd ? (run.accepted ? "is-ok" : "is-bad") : ""}`} role="status">
      {#if wordError}
        <b>ошибка ввода</b>
        <span>{wordError}</span>
      {:else}
        <b>{atEnd ? (run.accepted ? "принято" : "отвергнуто") : "выполняется"}</b>
        <span>{stepMode ? `шаг ${currentIndex} из ${maxStep} · множество ${formatSet(currentSet, nfa.states)}` : `итог: ${stepsWord(maxStep)} · множество ${formatSet(currentSet, nfa.states)}`}</span>
        <span class="theory-step-indicator">НКА {formatSet(currentSet, nfa.states)} · ДКА S{currentDfaState}</span>
      {/if}
    </div>
  </Panel>

  <div class="theory-work">
    <div class="theory-side">
      <Panel class="nfa-graph-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Диаграмма</div>
            <h2><MathText text="НКА и $\varepsilon$-переходы" /></h2>
          </div>
          <span class="theory-formula"><Formula tex={String.raw`\delta: Q \times \{0,1,\varepsilon\} \to \mathcal{P}(Q)`} /></span>
        </div>
        <GraphEditor
          nodes={graphNodes}
          edges={graphEdges}
          width={600}
          height={320}
          nodeRadius={28}
          nodeClass="nfa-node"
          labelClass="nfa-node-label"
          edgeLabelClass="nfa-edge-label"
          edgeClass="nfa-edge"
          startNodeId={nfa.states[nfa.start] ?? null}
          edgePadding={3}
          singleEdgeCurve={0.55}
          edgeOptions={[
            { id: "ε", label: "ε" },
            { id: "0", label: "0" },
            { id: "1", label: "1" },
          ]}
          edgeModalTitle="Новый переход НКА"
          edgeModalDescription="Выберите символ: ε — переход без чтения, 0 или 1 — чтение буквы."
          svgClass="nfa-graph-svg"
          svgAriaLabel={`Диаграмма НКА: ${nfa.states.join(", ")}`}
          onNodesChange={setPositions}
          onAddNode={addState}
          onCreateEdge={createGraphEdge}
          onNodeDelete={removeNode}
          onEdgeDelete={deleteGraphEdge}
        />
        <div class="theory-legend">
          <span><i class="theory-swatch theory-swatch-start"></i>стартовое состояние</span>
          <span><i class="theory-swatch theory-swatch-accept"></i>двойной круг — принимающее</span>
          <span><i class="theory-swatch theory-swatch-current"></i>текущее множество</span>
          <span><i class="nfa-legend-dash"></i>ε-ребро</span>
        </div>
        <p class="theory-note">Двойной клик по полю добавляет состояние, «соединить» или Ctrl-протяжка добавляет переход, Delete удаляет выбранную вершину или ребро. В таблице тот же автомат правится по клеткам.</p>
      </Panel>

      <Panel class="nfa-edit-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Редактор</div>
            <h2>Состояния и переходы</h2>
          </div>
          <button type="button" class="nfa-add-state" onclick={() => addState()} disabled={nfa.states.length >= MAX_EDIT_STATES}>Добавить состояние</button>
        </div>
        {#if stateError}
          <div class="theory-warning">{stateError}</div>
        {:else if nfa.states.length >= MAX_EDIT_STATES}
          <div class="theory-warning nfa-state-limit">Достигнут предел {MAX_EDIT_STATES} состояний: перебор подмножеств станет слишком большим.</div>
        {/if}
        <div class="nfa-table-wrap">
          <table class="data nfa-table nfa-edit-table">
            <thead>
              <tr>
                <th>состояние</th>
                <th>ε</th>
                <th>0</th>
                <th>1</th>
                <th>принимает</th>
              </tr>
            </thead>
            <tbody>
              {#each nfa.states as name, state (state)}
                <tr class:is-current={currentSet.includes(state)} class:is-accepting={nfa.accepting[state]}>
                  <th scope="row">
                    <div class="nfa-state-cell">
                      <input class="nfa-start-radio" type="radio" name="nfa-start" checked={nfa.start === state} aria-label={`${name} — стартовое`} onchange={() => setStart(state)} />
                      <span class="nfa-state-name">{name}</span>
                      {#if nfa.states.length > 1}
                        <button type="button" class="nfa-state-remove" aria-label={`Удалить ${name}`} onclick={() => removeState(state)}>×</button>
                      {/if}
                    </div>
                  </th>
                  {#each NFA_COLUMNS as column (column.label)}
                    {@const key = `${state}:${column.index}`}
                    {@const error = cellErrors[key]}
                    <td class:has-error={Boolean(error)}>
                      <input
                        class="nfa-targets"
                        type="text"
                        value={cellText[key] ?? formatNfaTargets(nfa.transitions[state]?.[column.index] ?? [], nfa.states)}
                        placeholder="∅"
                        aria-label={`${name} по ${column.label}`}
                        aria-invalid={error ? "true" : undefined}
                        oninput={(event) => setCell(state, column.index, event.currentTarget.value)}
                      />
                      {#if error}
                        <span class="nfa-cell-error">{error}</span>
                      {/if}
                    </td>
                  {/each}
                  <td>
                    <input class="nfa-accept-toggle" type="checkbox" checked={nfa.accepting[state] ?? false} aria-label={`${name} принимающее`} onchange={(event) => toggleAccept(state, event.currentTarget.checked)} />
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <p class="theory-note">В клетке перечислите состояния-цели через запятую: <code>q1, q2</code>. Пусто или «—» означает ∅. Радиокнопка задаёт старт, крестик удаляет состояние.</p>
      </Panel>
    </div>

    <div class="theory-side">
      <Panel class="nfa-sim-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Прогон</div>
            <h2>Множества по шагам</h2>
          </div>
          <span class="theory-formula"><Formula tex={String.raw`S' = \varepsilon\text{-closure}\left(\bigcup \delta(q, a)\right)`} /></span>
        </div>
        <div class="nfa-sim-summary">
          <div><span class="theory-k">Прочитано:</span> <b>{run.normalized.slice(0, currentIndex) || "ε"}</b></div>
          <div><span class="theory-k">Текущее множество:</span> <b>{formatSet(currentSet, nfa.states)}</b></div>
          <div><span class="theory-k">Сдвиг шага:</span> <b>{activeStep ? formatSet(activeStep.moved, nfa.states) : "—"}</b></div>
          <div><span class="theory-k">ДКА-состояние:</span> <b>S{currentDfaState}</b></div>
        </div>
        <div class="nfa-trace-wrap">
          <table class="data nfa-table nfa-trace-table">
            <thead>
              <tr><th>шаг</th><th>буква</th><th>сдвиг</th><th>ε-замыкание</th></tr>
            </thead>
            <tbody>
              <tr class:is-current={currentIndex === 0}>
                <th scope="row">0</th>
                <td>ε</td>
                <td>—</td>
                <td>{formatSet(run.start, nfa.states)}</td>
              </tr>
              {#each run.steps.slice(0, currentIndex) as item, index (index)}
                <tr class:is-current={currentIndex === index + 1}>
                  <th scope="row">{index + 1}</th>
                  <td>{item.symbol}</td>
                  <td>{formatSet(item.moved, nfa.states)}</td>
                  <td>{formatSet(item.after, nfa.states)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <p class="theory-note">Сдвиг — преемники по прочитанной букве без ε. Замыкание — множество, с которым автомат идёт дальше.</p>
      </Panel>

      <Panel class="nfa-closure-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Диагностика</div>
            <h2><MathText text="$\varepsilon$-замыкание" /></h2>
          </div>
          <span class="theory-formula"><Formula tex={String.raw`\varepsilon\text{-closure}(\{q\})`} /></span>
        </div>
        <div class="nfa-closures">
          {#each diagnostics.closures as closure, index (index)}
            <div class="nfa-closure-row">
              <span class="nfa-state-chip">{nfa.states[index]}</span>
              <span class="nfa-closure-arrow">→ ε-closure</span>
              <code class="nfa-mono">{formatSet(closure, nfa.states)}</code>
            </div>
          {/each}
        </div>
        <div class="nfa-diagnostics">
          <div class={`nfa-diag ${diagnostics.nullable ? "is-ok" : "is-muted"}`}>
            <b>{diagnostics.nullable ? "Пустое слово принимается" : "Пустое слово отвергается"}</b>
            <span>ε-closure({nfa.states[nfa.start] ?? "?"}) = {formatSet(diagnostics.startClosure, nfa.states)}</span>
            <span>принимающие в замыкании: {formatSet(diagnostics.acceptingInStartClosure, nfa.states)}</span>
          </div>
          <div class={`nfa-diag ${diagnostics.epsilonEdges > 0 ? "is-info" : "is-muted"}`}>
            <b>{diagnostics.epsilonEdges > 0 ? `ε-рёбер: ${diagnostics.epsilonEdges}` : "ε-рёбер нет"}</b>
            <span>{diagnostics.epsilonEdges > 0 ? "замыкание добавляет достижимые по ε состояния после каждого шага" : "замыкание не меняет множества состояний"}</span>
          </div>
          <div class={`nfa-diag ${diagnostics.unreachable.length > 0 ? "is-warn" : "is-muted"}`}>
            <b>{diagnostics.unreachable.length > 0 ? "Есть недостижимые состояния" : "Все состояния достижимы"}</b>
            <span>{diagnostics.unreachable.length > 0 ? diagnostics.unreachable.map((index) => nfa.states[index]).join(", ") : "из старта достижим каждый элемент Q"}</span>
          </div>
        </div>
      </Panel>

      <Panel class="nfa-subset-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Детерминизация</div>
            <h2>Конструкция подмножеств</h2>
          </div>
          <span class="theory-formula"><Formula tex={String.raw`\delta'(S, a) = \varepsilon\text{-closure}\left(\bigcup \delta(q, a)\right)`} /></span>
        </div>
        <div class="nfa-explosion">
          <div class="nfa-explosion-row">
            <span>Состояний ДКА</span>
            <b>{dfa.states.length} из {dfa.totalSubsets}</b>
          </div>
          <div class="nfa-explosion-row">
            <span>НКА → ДКА</span>
            <b>{nfa.states.length} → {dfa.states.length}</b>
          </div>
          <div class="nfa-meter" aria-hidden="true"><span style={`width: ${explosionPercent}%`}></span></div>
          <p class="theory-note">У {nfa.states.length} состояний всего <Formula tex={`2^{${nfa.states.length}} = ${dfa.totalSubsets}`} /> подмножеств; достижимо {dfa.states.length}.</p>
        </div>
        <div class={`nfa-check ${checks.equivalent ? "is-ok" : "is-bad"}`}>
          {#if checks.equivalent}
            НКА и ДКА совпадают на всех {checks.checked} словах длины ≤ {checks.maxLength}
          {:else}
            Расхождение на слове «{checks.counterexample === "" ? "ε" : checks.counterexample}»
          {/if}
        </div>
        <div class="nfa-subset-wrap">
          <table class="data nfa-table nfa-subset-table">
            <thead>
              <tr><th>ДКА</th><th>множество НКА</th><th>0</th><th>1</th><th>принимает</th></tr>
            </thead>
            <tbody>
              {#each dfa.states as item, index (item.id)}
                <tr class:is-current={currentDfaState === index} class:is-accepting={item.accepting}>
                  <th scope="row">S{index}{index === dfa.start ? " · старт" : ""}</th>
                  <td><code class="nfa-mono">{formatSet(item.subset, nfa.states)}</code></td>
                  <td>S{item.transitions[0]}</td>
                  <td>S{item.transitions[1]}</td>
                  <td>{item.accepting ? "да" : "—"}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <p class="theory-note">Строки открываются в порядке обхода; пустое множество ∅ — ловушка, если до неё можно дойти. Принимает ДКА тогда, когда множество содержит принимающее состояние НКА.</p>
      </Panel>
    </div>
  </div>
</div>
