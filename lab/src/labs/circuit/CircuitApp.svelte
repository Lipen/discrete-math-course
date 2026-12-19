<script>
  import {
    buildTruthTable,
    captureTraceSample,
    cloneCircuit,
    defaultInputs,
    nodeValue,
    resetState,
    settle,
    stepSequential,
    traceSignals,
    validateWire,
  } from "../../domain/circuit/netlist";
  import CircuitEditor from "../shared/circuit/CircuitEditor.svelte";
  import CircuitPreview from "../shared/circuit/CircuitPreview.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import TruthTableView from "../shared/circuit/TruthTableView.svelte";
  import WaveformView from "../shared/circuit/WaveformView.svelte";
  import { nodeGeometry } from "../shared/circuit/node-geometry";
  import { snapToGrid } from "../shared/circuit/wire-router";
  import { CIRCUIT_PRESETS, presetById } from "./presets";

  let presetId = $state(CIRCUIT_PRESETS[0].id);
  let circuit = $state(cloneCircuit(presetById(presetId).circuit));
  let selected = $state(null);
  let inputs = $state(defaultInputs(circuit));
  let simState = $state(resetState(circuit));
  let values = $state(settle(circuit, inputs, simState).values);
  let converged = $state(true);
  let trace = $state([captureTraceSample(circuit, inputs, values, 0)]);
  let stepCount = $state(0);
  let nodeCounter = $state(0);
  let wireCounter = $state(0);

  const presetOptions = CIRCUIT_PRESETS.map((preset) => ({
    id: preset.id,
    label: preset.label,
    description: preset.description,
    meta: preset.meta,
    circuit: preset.circuit,
  }));

  const palette = [
    {
      title: "Вентили",
      items: [
        { kind: "and", label: "AND" },
        { kind: "or", label: "OR" },
        { kind: "not", label: "NOT" },
        { kind: "xor", label: "XOR" },
        { kind: "nand", label: "NAND" },
        { kind: "nor", label: "NOR" },
      ],
    },
    {
      title: "Блоки",
      items: [
        { kind: "mux2", label: "MUX" },
        { kind: "ha", label: "HA" },
        { kind: "fa", label: "FA" },
        { kind: "dff", label: "DFF" },
        { kind: "dlatch", label: "D-LATCH" },
      ],
    },
    {
      title: "Клеммы",
      items: [
        { kind: "input", label: "Вход" },
        { kind: "output", label: "Выход" },
      ],
    },
  ];

  const inputNodes = $derived(circuit.nodes.filter((node) => node.kind === "input"));
  const outputNodes = $derived(circuit.nodes.filter((node) => node.kind === "output"));
  const clockNode = $derived(inputNodes.find((node) => node.clock) ?? null);
  const nodeValues = $derived.by(() => {
    const map = {};
    for (const node of circuit.nodes) {
      if (node.kind === "input" || node.kind === "output") {
        map[node.id] = nodeValue(circuit, values, node.id);
      }
    }
    return map;
  });
  const truth = $derived(buildTruthTable(circuit));
  const signals = $derived(traceSignals(circuit));
  const currentBits = $derived(truth.inputs.map((input) => inputs[input.id] ?? 0));
  const currentPreset = $derived(CIRCUIT_PRESETS.find((preset) => preset.id === presetId) ?? null);
  const labelFor = $derived(selected?.type === "node" ? "Удалить узел" : selected?.type === "wire" ? "Удалить провод" : "Удалить");
  const canDelete = $derived(Boolean(selected));

  function resetSimulation(nextCircuit = circuit) {
    inputs = defaultInputs(nextCircuit);
    simState = resetState(nextCircuit);
    const settled = settle(nextCircuit, inputs, simState);
    values = settled.values;
    converged = settled.converged;
    stepCount = 0;
    trace = [captureTraceSample(nextCircuit, inputs, values, 0)];
  }

  function replaceCircuit(nextCircuit, keepSelection = false) {
    circuit = nextCircuit;
    presetId = "";
    if (!keepSelection) selected = null;
    resetSimulation(nextCircuit);
  }

  function choosePreset(id) {
    const preset = presetById(id);
    presetId = preset.id;
    selected = null;
    circuit = cloneCircuit(preset.circuit);
    resetSimulation(circuit);
  }

  function resetPreset() {
    choosePreset(presetId || CIRCUIT_PRESETS[0].id);
  }

  function resetStateOnly() {
    resetSimulation(circuit);
  }

  function applyInputs(nextInputs) {
    const result = stepSequential(circuit, nextInputs, simState);
    inputs = nextInputs;
    simState = result.state;
    values = result.values;
    converged = result.converged;
    stepCount += 1;
    trace = [...trace, captureTraceSample(circuit, inputs, values, stepCount)];
  }

  function toggleInput(nodeId) {
    applyInputs({ ...inputs, [nodeId]: inputs[nodeId] === 1 ? 0 : 1 });
  }

  function pulseClock() {
    if (!clockNode) return;
    let next = inputs;
    if (next[clockNode.id] === 1) {
      next = { ...next, [clockNode.id]: 0 };
      applyInputs(next);
    }
    next = { ...next, [clockNode.id]: 1 };
    applyInputs(next);
    next = { ...next, [clockNode.id]: 0 };
    applyInputs(next);
  }

  function pickTruthRow(bits) {
    if (!truth.ok) return;
    const next = { ...inputs };
    truth.inputs.forEach((input, index) => {
      next[input.id] = bits[index];
    });
    applyInputs(next);
  }

  function moveNode(id, x, y) {
    circuit = {
      ...circuit,
      nodes: circuit.nodes.map((node) => (node.id === id ? { ...node, x, y } : node)),
    };
  }

  function connect(from, to) {
    if (!from || !to || from.node === to.node) return;
    const filtered = circuit.wires.filter(
      (wire) => !(wire.to.node === to.node && wire.to.port === to.port),
    );
    const nextWire = {
      id: `w${Date.now()}-${wireCounter++}`,
      from: { ...from },
      to: { ...to },
    };
    if (!validateWire(circuit, nextWire)) return;
    replaceCircuit({ ...circuit, wires: [...filtered, nextWire] });
    selected = { type: "wire", id: nextWire.id };
  }

  function nextInputLabel() {
    const used = new Set(inputNodes.map((node) => node.label));
    for (let code = 65; code <= 90; code++) {
      const letter = String.fromCharCode(code);
      if (!used.has(letter)) return letter;
    }
    return `X${used.size + 1}`;
  }

  function nextOutputLabel() {
    const candidates = ["Y", "Z", "W", "V", "U", "T", "R", "P", "Q", "S"];
    const used = new Set(outputNodes.map((node) => node.label));
    for (const letter of candidates) if (!used.has(letter)) return letter;
    return `Y${used.size + 1}`;
  }

  function freePosition(kind) {
    const probe = { id: "probe", kind, x: 0, y: 0, label: "" };
    const size = nodeGeometry(probe);
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 4; column++) {
        const x = snapToGrid(56 + column * 192);
        const y = snapToGrid(48 + row * 128);
        if (x + size.w > 920 || y + size.h > 448) continue;
        const occupied = circuit.nodes.some(
          (node) =>
            Math.abs(node.x - x) < 150 &&
            Math.abs(node.y - y) < 95,
        );
        if (!occupied) return { x, y };
      }
    }
    return {
      x: snapToGrid(72 + (circuit.nodes.length % 4) * 40),
      y: snapToGrid(72 + (circuit.nodes.length % 3) * 36),
    };
  }

  function addNode(kind) {
    const position = freePosition(kind);
    const label =
      kind === "input"
        ? nextInputLabel()
        : kind === "output"
          ? nextOutputLabel()
          : kind === "mux2"
            ? "MUX"
            : kind === "ha"
              ? "HA"
              : kind === "fa"
                ? "FA"
                : kind === "dff"
                  ? "DFF"
                  : kind === "dlatch"
                    ? "D-LATCH"
                    : "";
    const node = {
      id: `n${Date.now()}-${nodeCounter++}`,
      kind,
      x: position.x,
      y: position.y,
      label,
    };
    replaceCircuit({ ...circuit, nodes: [...circuit.nodes, node] });
    selected = { type: "node", id: node.id };
  }

  function deleteSelected() {
    if (!selected) return;
    if (selected.type === "node") {
      removeNode(selected.id);
    } else if (selected.type === "wire") {
      replaceCircuit({ ...circuit, wires: circuit.wires.filter((wire) => wire.id !== selected.id) });
    }
  }

  function removeNode(nodeId) {
    const next = {
      nodes: circuit.nodes.filter((node) => node.id !== nodeId),
      wires: circuit.wires.filter((wire) => wire.from.node !== nodeId && wire.to.node !== nodeId),
    };
    replaceCircuit(next);
  }

  function statusText() {
    if (!converged) return "Схема не сошлась за 64 шага: проверьте обратные связи.";
    if (converged && circuit.nodes.some((node) => node.kind === "dff" || node.kind === "dlatch")) {
      return "Последовательная схема: переключайте входы и нажимайте «Импульс такта» на фронте.";
    }
    return "Комбинационная схема: переключайте входы — таблица истинности и провода обновляются сразу.";
  }
</script>

{#snippet circuitPreview(item)}
  <CircuitPreview circuit={item.circuit} />
{/snippet}

<div class="circ-app">
  <Panel class="circ-preset-panel">
    <div class="circ-top-row">
      <PresetPicker
        mode="cards"
        label="Схема"
        value={presetId}
        customLabel="Своя схема"
        resetLabel="Сброс"
        resetTitle="Вернуть выбранный пресет"
        modalEyebrow="примеры"
        modalTitle="Выбрать схему"
        modalDescription="Комбинационные и последовательные схемы: вентили, высокоуровневые блоки и память."
        footerNote="Выбор пресета заменит текущую схему и сбросит состояние."
        className="circ-preset-control"
        groups={[{ items: presetOptions }]}
        onChoose={choosePreset}
        onReset={resetPreset}
        preview={circuitPreview}
      />
      <div class="circ-inputs-block">
        <span class="control-label">Входы</span>
        <div class="circ-inputs">
          {#each inputNodes as node (node.id)}
            <button
              type="button"
              class={`circ-input-btn ${inputs[node.id] === 1 ? "is-on" : ""}`}
              aria-pressed={inputs[node.id] === 1}
              onclick={() => toggleInput(node.id)}
            >
              <span>{node.label}</span>
              <b>{inputs[node.id] ?? 0}</b>
            </button>
          {/each}
          {#if inputNodes.length === 0}
            <span class="circ-muted">добавьте вход</span>
          {/if}
        </div>
      </div>
      <div class="circ-top-actions">
        {#if clockNode}
          <button type="button" class="circ-pulse-btn" onclick={pulseClock}>
            Импульс {clockNode.label}
          </button>
        {/if}
        <button type="button" onclick={resetStateOnly}>Сброс состояния</button>
      </div>
    </div>
    <p class="circ-hint">
      {#if currentPreset}
        <b>{currentPreset.label}.</b> {currentPreset.description}
      {:else}
        Своя схема: перетаскивайте узлы, соединяйте порты и добавляйте компоненты из палитры.
      {/if}
      {statusText()}
    </p>
  </Panel>

  <Panel class="circ-editor-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Редактор</div>
        <h2>Схема и её состояние</h2>
      </div>
      <div class="circ-editor-actions">
        <button type="button" class="ghost-btn" disabled={!canDelete} onclick={deleteSelected}>
          {labelFor}
        </button>
      </div>
    </div>
    <div class="circ-palette">
      {#each palette as group (group.title)}
        <div class="circ-palette-group">
          <span class="circ-palette-title">{group.title}</span>
          <div class="circ-palette-buttons">
            {#each group.items as item (item.kind)}
              <button type="button" class="circ-palette-btn" onclick={() => addNode(item.kind)}>
                {item.label}
              </button>
            {/each}
          </div>
        </div>
      {/each}
    </div>
    <CircuitEditor
      {circuit}
      {values}
      {nodeValues}
      {selected}
      onselect={(item) => (selected = item)}
      onmovenode={moveNode}
      onconnect={connect}
      ondelete={deleteSelected}
    />
    {#if !converged}
      <div class="circ-warning">
        Схема не сошлась за 64 шага: проверьте обратные связи или удалите цикл.
      </div>
    {/if}
    <div class="circ-stats">
      <span>узлов: {circuit.nodes.length}</span>
      <span>проводов: {circuit.wires.length}</span>
      <span>входов: {inputNodes.length}</span>
      <span>выходов: {outputNodes.length}</span>
      <span>событий: {trace.length}</span>
    </div>
  </Panel>

  <div class="circ-analysis-grid">
    <Panel class="circ-truth-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Таблица истинности</div>
          <h2>Все наборы входов</h2>
        </div>
        {#if truth.ok}
          <span class="circ-panel-note">{truth.rows.length} строк</span>
        {/if}
      </div>
      <TruthTableView result={truth} current={truth.ok ? currentBits : null} onpick={pickTruthRow} />
    </Panel>
    <Panel class="circ-wave-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Временная диаграмма</div>
          <h2>События и сигналы</h2>
        </div>
        <span class="circ-panel-note">шагов: {trace.length}</span>
      </div>
      <WaveformView {trace} {signals} />
    </Panel>
  </div>
</div>
