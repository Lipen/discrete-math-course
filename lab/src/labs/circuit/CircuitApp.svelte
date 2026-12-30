<script>
  import {
    buildTruthTable,
    cloneCircuit,
    defaultInputs,
    nodeValue,
    simulateCircuitSequence,
    validateWire,
  } from "../../domain/circuit/netlist";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import CircuitEditor from "../shared/circuit/CircuitEditor.svelte";
  import CircuitPreview from "../shared/circuit/CircuitPreview.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import TruthTableView from "../shared/circuit/TruthTableView.svelte";
  import SequenceEditor from "../shared/timing/SequenceEditor.svelte";
  import TimingDiagram from "../shared/timing/TimingDiagram.svelte";
  import { layoutCircuit } from "../shared/circuit/layout";
  import { nodeGeometry } from "../shared/circuit/node-geometry";
  import { snapToGrid } from "../shared/circuit/wire-router";
  import { CIRCUIT_PRESETS, defaultCircuitSequence, presetById } from "./presets";

  const initialPreset = presetById(CIRCUIT_PRESETS[0].id);

  const initialSequence = defaultCircuitSequence(initialPreset);
  let presetId = $state(initialPreset.id);
  let basePresetId = $state(initialPreset.id);
  let circuit = $state(cloneCircuit(initialPreset.circuit));
  let sequence = $state(initialSequence);
  let activeStep = $state(initialSequence.length - 1);
  let selected = $state(null);
  let connectionError = $state("");
  let nodeCounter = $state(0);
  let wireCounter = $state(0);

  const MAX_SEQUENCE_STEPS = 24;

  const editorHelp = {
    title: "Редактор схем",
    summary: "Соберите схему из вентилей и блоков и проверьте её на последовательности входов.",
    details: [
      "Добавляйте элементы из палитры; узлы перетаскиваются по сетке 8 px.",
      "Кнопка «Уложить» расставляет узлы по слоям и выравнивает порты, чтобы провода не извивались лишний раз.",
      "Кликните выходной порт, затем входной, чтобы провести провод; выбранный провод удаляется кнопкой справа сверху.",
      "Провода обходят корпуса, разветвления отмечаются точками, пересечения - перемычками.",
      "С клавиатуры: Tab выбирает узел или провод, Enter/Space выделяет, стрелки двигают узел (Shift - крупнее), Delete удаляет выбранное.",
      "Схема показывает состояние на выбранном шаге последовательности; клик по шагу меняет момент времени.",
    ],
  };

  const truthHelp = {
    title: "Таблица истинности",
    summary: "Все наборы входов комбинационной схемы; строка выбранного шага подсвечена.",
    details: [
      "Для комбинационной схемы таблица пересчитывается сразу при изменении соединений.",
      "Клик по строке выбирает подходящий шаг последовательности или подставляет этот входной набор в текущий шаг.",
      "Если в схеме есть память, таблица не строится: поведение зависит от предыдущего состояния и читается по временной диаграмме.",
    ],
  };

  const waveHelp = {
    title: "Временная диаграмма схемы",
    summary: "Сигналы входов и выходов на временной диаграмме по шагам последовательности.",
    details: [
      "Каждый столбец - один шаг; вертикальные переходы показывают смену уровня.",
      "Кнопка «Переходный процесс» разворачивает шаг в под-слои распространения: выход отстаёт на глубину пути, а разные по длине пути дают кратковременный выброс-газард; выбросы подсвечиваются янтарным.",
      "Клик по столбцу выбирает шаг: провода схемы окрашиваются значениями именно на нём.",
      "Для последовательных схем фронт такта C захватывает значение входа по правилам D-защёлки или D-триггера.",
      "Переключатель анимации в шапке включает и выключает плавный морфинг линий в обычном режиме; в переходном процессе диаграмма перестраивается сразу.",
    ],
  };

  const sequenceHelp = {
    title: "Входная последовательность",
    summary: "Таблица стимулов: меняйте 0/1 и сразу видите новую диаграмму и схему.",
    details: [
      "Клетка 0/1 задаёт значение входа на шаге; схема и диаграмма пересчитываются сразу.",
      "Кнопка «+ Добавить шаг» или плюс в конце таблицы добавляет шаг копированием последнего вектора.",
      "Выберите шаг и удалите его крестиком.",
      "Для каждого пресета подготовлена типовая последовательность; при изменении набора входов она обновляется автоматически.",
    ],
  };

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
  const inputDefs = $derived(inputNodes.map((node) => ({ id: node.id, label: node.label })));
  const editorSequence = $derived(
    sequence.map((step) => {
      const row = {};
      for (const node of inputNodes) row[node.id] = step[node.id] === 1 ? 1 : 0;
      return row;
    }),
  );

  const simulation = $derived(simulateCircuitSequence(circuit, sequence));
  const activeSimulation = $derived(
    simulation.steps[Math.min(activeStep, simulation.steps.length - 1)] ?? {
      inputs: defaultInputs(circuit),
      values: {},
      converged: true,
    },
  );
  const activeInputs = $derived(activeSimulation.inputs);
  const values = $derived(activeSimulation.values);
  const converged = $derived(activeSimulation.converged);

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
  const currentBits = $derived(truth.inputs.map((input) => activeInputs[input.id] ?? 0));

  const diagramSignals = $derived.by(() => {
    const inputs = inputNodes.map((node) => ({
      id: node.id,
      label: node.label,
      kind: "input",
      samples: simulation.steps.map((step) => (step.inputs[node.id] ?? 0)),
    }));
    const outputs = outputNodes.map((node) => ({
      id: node.id,
      label: node.label,
      kind: "output",
      samples: simulation.steps.map((step) => {
        const value = nodeValue(circuit, step.values, node.id);
        return value === 1 ? 1 : 0;
      }),
      transients: simulation.steps.map((step) => step.outputTransients[node.id] ?? []),
    }));
    return [...inputs, ...outputs];
  });

  const currentPreset = $derived(CIRCUIT_PRESETS.find((preset) => preset.id === presetId) ?? null);
  const labelFor = $derived(
    selected?.type === "node" ? "Удалить узел" : selected?.type === "wire" ? "Удалить провод" : "Удалить",
  );
  const canDelete = $derived(Boolean(selected));

  function sequenceFor(nextCircuit, nextPresetId = "") {
    const preset = CIRCUIT_PRESETS.find((item) => item.id === nextPresetId);
    return defaultCircuitSequence(
      preset ?? {
        id: nextPresetId,
        label: "",
        description: "",
        meta: [],
        circuit: nextCircuit,
      },
    );
  }

  function resetSequenceFor(nextCircuit = circuit, nextPresetId = presetId) {
    sequence = sequenceFor(nextCircuit, nextPresetId);
    activeStep = Math.max(0, sequence.length - 1);
  }

  function inputSignature(nextCircuit) {
    return nextCircuit.nodes
      .filter((node) => node.kind === "input")
      .map((node) => node.id)
      .sort()
      .join("|");
  }

  function replaceCircuit(nextCircuit) {
    const keepSequence =
      sequence.length > 0 && inputSignature(circuit) === inputSignature(nextCircuit);
    circuit = nextCircuit;
    presetId = "";
    connectionError = "";
    selected = null;
    if (keepSequence) {
      activeStep = Math.min(activeStep, sequence.length - 1);
    } else {
      resetSequenceFor(nextCircuit, "");
    }
  }

  function choosePreset(id) {
    const preset = presetById(id);
    presetId = preset.id;
    basePresetId = preset.id;
    connectionError = "";
    selected = null;
    circuit = cloneCircuit(preset.circuit);
    resetSequenceFor(circuit, preset.id);
  }

  function applyChallengeScenario() {
    choosePreset("half-adder");
  }

  function resetPreset() {
    choosePreset(basePresetId || presetId || CIRCUIT_PRESETS[0].id);
  }

  function resetExample() {
    resetSequenceFor(circuit, presetId);
  }

  function selectStep(index) {
    activeStep = Math.max(0, Math.min(index, simulation.steps.length - 1));
  }

  function updateSequence(next) {
    sequence = next.map((step) => {
      const copy = {};
      for (const node of inputNodes) copy[node.id] = step[node.id] === 1 ? 1 : 0;
      return copy;
    });
    activeStep = Math.min(activeStep, sequence.length - 1);
  }

  function pickTruthRow(bits) {
    if (!truth.ok) return;
    const target = {};
    truth.inputs.forEach((input, index) => {
      target[input.id] = bits[index];
    });
    const match = sequence.findIndex((step) =>
      truth.inputs.every((input) => (step[input.id] ?? 0) === target[input.id]),
    );
    if (match >= 0) {
      activeStep = match;
      return;
    }
    const next = sequence.map((step) => ({ ...step }));
    next[activeStep] = { ...next[activeStep], ...target };
    sequence = next;
  }

  function moveNode(id, x, y) {
    circuit = {
      ...circuit,
      nodes: circuit.nodes.map((node) => (node.id === id ? { ...node, x, y } : node)),
    };
  }

  function layoutNodes() {
    circuit = { ...circuit, nodes: layoutCircuit(circuit).nodes };
    connectionError = "";
  }

  function nodeTitle(id) {
    const node = circuit.nodes.find((item) => item.id === id);
    return node?.label || node?.kind || id;
  }

  function connect(from, to) {
    if (!from || !to) {
      connectionError = "Провод отклонён: выберите выходной и входной порты.";
      return;
    }
    if (from.node === to.node) {
      connectionError = `Провод отклонён: нельзя соединить выход и вход одного узла «${nodeTitle(from.node)}».`;
      return;
    }
    const filtered = circuit.wires.filter(
      (wire) => !(wire.to.node === to.node && wire.to.port === to.port),
    );
    const nextWire = {
      id: `w${Date.now()}-${wireCounter++}`,
      from: { ...from },
      to: { ...to },
    };
    if (!validateWire(circuit, nextWire)) {
      connectionError = "Провод отклонён: соединять можно только выход одного узла со входом другого.";
      return;
    }
    connectionError = "";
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
          (node) => Math.abs(node.x - x) < 150 && Math.abs(node.y - y) < 95,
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

  function deleteSelected(target = selected) {
    if (!target) return;
    if (target.type === "node") {
      removeNode(target.id);
    } else if (target.type === "wire") {
      replaceCircuit({ ...circuit, wires: circuit.wires.filter((wire) => wire.id !== target.id) });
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
    if (circuit.nodes.some((node) => node.kind === "dff" || node.kind === "dlatch")) {
      return "Последовательная схема: типовой пример уже показан на диаграмме; меняйте шаги в таблице входов, чтобы увидеть другой сценарий.";
    }
    return "Комбинационная схема: провода, таблица истинности и временная диаграмма обновляются сразу.";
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
        footerNote="Выбор пресета заменит текущую схему и сбросит последовательность."
        className="circ-preset-control"
        groups={[{ items: presetOptions }]}
        onChoose={choosePreset}
        onReset={resetPreset}
        preview={circuitPreview}
      />
      <div class="circ-inputs-block">
        <span class="control-label">Показанный шаг</span>
        <span class="circ-step-chip">шаг {activeStep + 1} из {sequence.length}</span>
      </div>
      <div class="circ-top-actions">
        <button type="button" onclick={resetExample}>Сбросить последовательность</button>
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

  <Panel class="circ-editor-panel" help={editorHelp}>
    <div class="panel-head">
      <div>
        <div class="eyebrow">Редактор</div>
        <h2>Схема и её состояние</h2>
      </div>
      <div class="circ-editor-actions">
        <button type="button" class="ghost-btn" onclick={layoutNodes}>Уложить</button>
        <button type="button" class="ghost-btn" disabled={!canDelete} onclick={() => deleteSelected()}>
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
    {#if connectionError}
      <div class="circ-warning" role="status" aria-live="polite">{connectionError}</div>
    {/if}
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
      <span>шагов: {sequence.length}</span>
    </div>
  </Panel>

  <div class="circ-analysis-grid">
    <Panel class="circ-truth-panel" help={truthHelp}>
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
    <Panel class="circ-wave-panel" help={waveHelp}>
      <div class="panel-head">
        <div>
          <div class="eyebrow">Временная диаграмма</div>
          <h2>Сигналы по шагам</h2>
        </div>
        <span class="circ-panel-note">шагов: {diagramSignals[0]?.samples.length ?? 0}</span>
      </div>
      <TimingDiagram
        signals={diagramSignals}
        steps={simulation.steps.length}
        {activeStep}
        onSelectStep={selectStep}
        ariaLabel="Временная диаграмма схемы"
      />
      <p class="circ-wave-note">
        Типовой пример показан сразу. Клик по столбцу выбирает шаг на схеме; меняйте значения в таблице входов снизу.
      </p>
    </Panel>
  </div>

  <Panel class="circ-sequence-panel" help={sequenceHelp}>
    <div class="panel-head">
      <div>
        <div class="eyebrow">Стимулы</div>
        <h2>Последовательность входов</h2>
      </div>
    </div>
    {#if inputDefs.length}
      <SequenceEditor
        inputs={inputDefs}
        sequence={editorSequence}
        {activeStep}
        onSelectStep={selectStep}
        onChange={updateSequence}
        maxSteps={MAX_SEQUENCE_STEPS}
        label="Входные векторы"
        hint="Клетки 0/1 задают значения входов по шагам. Новый шаг копирует последний вектор. Выберите шаг и удалите его крестиком."
      />
    {:else}
      <p class="circ-muted">Добавьте вход (клемму «Вход») из палитры, чтобы задать последовательность.</p>
    {/if}
  </Panel>

  <ChallengeCard
    title="XOR из вентилей NAND"
    prompt={String.raw`Сколько двухвходовых вентилей NAND нужно, чтобы собрать функцию $x \oplus y$?`}
    formulas={[String.raw`x \uparrow y = \neg(x \land y)`, String.raw`x \oplus y = (x \uparrow (x \uparrow y)) \uparrow (y \uparrow (x \uparrow y))`]}
    inputLabel="Число вентилей NAND"
    placeholder="число"
    accepted={["4", "четыре"]}
    hint={String.raw`Соберите $x \uparrow y$ одним вентилем. Из него и исходных $x$, $y$ можно получить $x \uparrow (x \uparrow y)$ и $y \uparrow (x \uparrow y)$, а затем объединить результаты последним вентилем.`}
    explanation={String.raw`Формула $x \oplus y = (x \uparrow (x \uparrow y)) \uparrow (y \uparrow (x \uparrow y))$ использует четыре вентиля NAND: один общий $x \uparrow y$ и три вокруг него. Меньшим числом XOR не собрать.`}
    applyLabel="Открыть полусумматор с XOR"
    onApply={applyChallengeScenario}
  />
</div>
