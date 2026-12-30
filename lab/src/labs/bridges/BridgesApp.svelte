<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import GraphEditor from "../shared/GraphEditor.svelte";
  import { removeIndexedVertex } from "../../core/graph";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import StepButtons from "../shared/StepButtons.svelte";
  import StepModeSwitch from "../shared/StepModeSwitch.svelte";
  import {
    analyzeCuts,
    BRIDGE_PRESETS,
    connectedComponents,
    edgesFromPairs,
    presetById,
    removalImpact,
    vertexName,
  } from "./model";

  const EDGE_OPTIONS = [{ id: "edge", label: "ребро" }];
  const PHASE_LABEL = {
    init: "старт",
    enter: "вход",
    tree: "дерево",
    back: "назад",
    skip: "пропуск",
    exit: "выход",
    done: "готово",
  };
  const initial = presetById("network") ?? BRIDGE_PRESETS[0];

  let presetId = $state(initial.id);
  let basePresetId = $state(initial.id);
  let positions = $state(initial.positions.map(([x, y]) => ({ x, y })));
  let edges = $state(edgesFromPairs(initial.edges));
  let step = $state(0);
  let stepMode = $state(false);
  let selectedEdgeId = $state(null);
  let removal = $state(null);
  let addNotice = $state("");
  let bendEpoch = $state(0);

  const presetGroups = $derived([
    {
      id: "bridges",
      items: BRIDGE_PRESETS.map((preset) => ({
        id: preset.id,
        label: preset.label,
        description: preset.description,
        meta: [`${preset.positions.length} вершин`, `${preset.edges.length} рёбер`, "неориентированный"],
        preset,
      })),
    },
  ]);
  const preset = $derived(presetId === "custom" ? null : (presetById(presetId) ?? null));
  const presetDesc = $derived(
    presetId === "custom"
      ? "Свой граф: тяните вершины, двойной клик по фону добавит вершину, Delete удалит её вместе с рёбрами, «соединить» или Ctrl-протяжка добавит ребро; клик по ребру выбирает его."
      : (preset?.description ?? ""),
  );

  const n = $derived(positions.length);
  const result = $derived(analyzeCuts(n, edges));
  const steps = $derived(result.steps);
  const stepCount = $derived(Math.max(0, steps.length - 1));
  const safeStep = $derived(stepMode ? Math.min(step, stepCount) : stepCount);
  const currentStep = $derived(steps[safeStep] ?? null);
  const atEnd = $derived(safeStep === stepCount);
  const currentPhase = $derived(PHASE_LABEL[currentStep?.phase ?? ""] ?? "");
  const currentBridges = $derived(currentStep?.bridges ?? []);
  const currentArticulations = $derived(currentStep?.articulations ?? []);
  const components = $derived(result.components);
  const activeEdgeId = $derived(currentStep?.activeEdge ?? selectedEdgeId);

  const bendResetKey = $derived(
    `${presetId}:${edges.map((edge) => `${edge.id}:${edge.from}-${edge.to}`).join(",")}:${bendEpoch}`,
  );

  const removalOptions = $derived.by(() => {
    const bridgeIds = new Set(result.bridgeIds);
    const articulationSet = new Set(result.articulations);
    return [
      ...result.bridgeEdges.map((edge) => ({
        id: `edge:${edge.id}`,
        label: `мост ${vertexName(edge.from)}–${vertexName(edge.to)} (${edge.id})`,
        cut: true,
      })),
      ...result.articulations.map((vertex) => ({
        id: `vertex:${vertex}`,
        label: `точка сочленения ${vertexName(vertex)}`,
        cut: true,
      })),
      ...edges
        .filter((edge) => !bridgeIds.has(edge.id))
        .map((edge) => ({
          id: `edge:${edge.id}`,
          label: `ребро ${vertexName(edge.from)}–${vertexName(edge.to)} (${edge.id})`,
          cut: false,
        })),
      ...Array.from({ length: n }, (_, vertex) => vertex)
        .filter((vertex) => !articulationSet.has(vertex))
        .map((vertex) => ({
          id: `vertex:${vertex}`,
          label: `вершина ${vertexName(vertex)}`,
          cut: false,
        })),
    ];
  });

  const removalSpec = $derived.by(() => {
    if (!removal) return null;
    const separator = removal.indexOf(":");
    if (separator < 0) return null;
    const kind = removal.slice(0, separator);
    const id = removal.slice(separator + 1);
    if (kind !== "edge" && kind !== "vertex") return null;
    return { kind, id };
  });
  const impact = $derived(removalImpact(n, edges, removalSpec));

  function nextStep() {
    step = Math.min(safeStep + 1, stepCount);
    selectedEdgeId = null;
  }

  function prevStep() {
    step = Math.max(safeStep - 1, 0);
    selectedEdgeId = null;
  }

  function lastStep() {
    step = stepCount;
    selectedEdgeId = null;
  }

  function resetStep() {
    step = 0;
    selectedEdgeId = null;
  }

  function setStepMode(mode) {
    stepMode = mode === "steps";
    step = 0;
    selectedEdgeId = null;
  }

  function choosePreset(id) {
    const next = presetById(id);
    if (!next) return;
    presetId = id;
    basePresetId = id;
    positions = next.positions.map(([x, y]) => ({ x, y }));
    edges = edgesFromPairs(next.edges);
    step = 0;
    selectedEdgeId = null;
    removal = null;
    addNotice = "";
    bendEpoch += 1;
  }

  function applyChallengeScenario() {
    choosePreset("network");
  }

  function resetExample() {
    choosePreset(basePresetId);
  }

  function updatePositions(next) {
    positions = next.map((node) => ({ x: node.x, y: node.y }));
  }

  function nextEdgeId() {
    let max = -1;
    for (const edge of edges) {
      const match = /^e(\d+)$/.exec(edge.id);
      if (match) max = Math.max(max, Number(match[1]));
    }
    return `e${max + 1}`;
  }

  function hasEdge(from, to) {
    return edges.some(
      (edge) => (edge.from === from && edge.to === to) || (edge.from === to && edge.to === from),
    );
  }

  function resetAfterEdit() {
    presetId = "custom";
    step = 0;
    selectedEdgeId = null;
    removal = null;
    addNotice = "";
  }

  function addEdgeBetween(from, to) {
    if (!Number.isInteger(from) || !Number.isInteger(to)) return;
    if (from === to) {
      addNotice = "Петля не добавляется: рассматриваются простые графы.";
      return;
    }
    if (hasEdge(from, to)) {
      addNotice = "Такое ребро уже есть.";
      return;
    }
    edges = [...edges, { id: nextEdgeId(), from, to }];
    resetAfterEdit();
  }

  function addNodeAt(point) {
    if (positions.length >= 10) {
      addNotice = "В редакторе до 10 вершин; сбросьте пример, чтобы начать заново.";
      return;
    }
    positions = [...positions, { x: point.x, y: point.y }];
    resetAfterEdit();
  }

  function removeSelectedEdge() {
    if (!selectedEdgeId) return;
    edges = edges.filter((edge) => edge.id !== selectedEdgeId);
    resetAfterEdit();
  }

  function removeNode(id) {
    const next = removeIndexedVertex(positions, edges, Number(id));
    if (!next) {
      addNotice = "В графе должна остаться хотя бы одна вершина.";
      return;
    }
    positions = next.positions;
    edges = next.edges;
    resetAfterEdit();
  }

  function selectEdge(id) {
    selectedEdgeId = selectedEdgeId === id ? null : id;
  }

  function clearEdgeSelection() {
    selectedEdgeId = null;
  }

  function toggleRemoval(id) {
    removal = removal === id ? null : id;
  }

  function clearRemoval() {
    removal = null;
  }

  function removalPart(kind, id) {
    if (!removal) return false;
    return removal === `${kind}:${id}`;
  }

  function nodeState(v) {
    const color = currentStep?.color[v] ?? "white";
    const d = currentStep?.disc?.[v] ?? null;
    const low = currentStep?.low?.[v] ?? null;
    const isCurrent = currentStep?.current === v;
    const isArticulation = currentArticulations.includes(v);
    const isRemoved = removalPart("vertex", String(v));
    const classes = [
      isCurrent ? "is-current" : "",
      color === "gray" ? "is-stack" : "",
      color === "black" ? "is-done" : "",
      color === "white" ? "is-unreached" : "",
      isArticulation ? "is-articulation" : "",
      isRemoved ? "is-removed" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const sub = d === null ? "—" : low === null ? `d=${d}` : `${d}/${low}`;
    const state = color === "white" ? "не открыта" : color === "gray" ? "в стеке" : "завершена";
    return {
      classes,
      sub,
      title: `Вершина ${vertexName(v)}: ${state}${d === null ? "" : `, d=${d}`}${low === null ? "" : `, low=${low}`}${isArticulation ? ", точка сочленения" : ""}`,
    };
  }

  const graphNodes = $derived(
    positions.map((point, v) => {
      const state = nodeState(v);
      return {
        id: String(v),
        x: point.x,
        y: point.y,
        label: vertexName(v),
        className: state.classes,
        subLabel: state.sub,
        subLabelClass: "br-node-sub",
        title: state.title,
        ariaLabel: state.title,
      };
    }),
  );

  const graphEdges = $derived(
    edges.map((edge) => {
      const active = activeEdgeId === edge.id;
      const selected = selectedEdgeId === edge.id;
      const isBridge = currentBridges.includes(edge.id);
      const isTree = currentStep?.treeEdges?.includes(edge.id);
      const isBack = currentStep?.backEdges?.includes(edge.id);
      const removed =
        removalPart("edge", edge.id) ||
        removalPart("vertex", String(edge.from)) ||
        removalPart("vertex", String(edge.to));
      const role = isBridge ? "bridge" : isTree ? "tree" : isBack ? "back" : "";
      const className = [
        "br-edge",
        role ? `is-${role}` : "",
        active ? "is-active" : "",
        selected ? "is-selected" : "",
        removed ? "is-removed" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const roleName =
        role === "bridge"
          ? "мост"
          : role === "tree"
            ? "древесное ребро"
            : role === "back"
              ? "обратное ребро"
              : "ребро";
      return {
        id: edge.id,
        from: String(edge.from),
        to: String(edge.to),
        directed: false,
        className,
        data: { "data-edge": edge.id },
        ariaLabel: `${roleName} ${vertexName(edge.from)}–${vertexName(edge.to)}`,
        title: `${vertexName(edge.from)} — ${vertexName(edge.to)}${isBridge ? " (мост)" : ""}`,
        interactive: true,
      };
    }),
  );

  const graphEdgesCount = $derived(edges.length);
  const vertexRows = $derived(
    Array.from({ length: n }, (_, v) => {
      const color = currentStep?.color[v] ?? "white";
      const d = currentStep?.disc?.[v] ?? null;
      const low = currentStep?.low?.[v] ?? null;
      const parent = currentStep?.parent?.[v] ?? null;
      const isArticulation = currentArticulations.includes(v);
      const isCurrent = currentStep?.current === v;
      let role = "—";
      if (isArticulation) role = "сочленение";
      else if (color === "gray") role = "в стеке";
      else if (color === "black") role = "завершена";
      else role = "не открыта";
      return {
        v,
        name: vertexName(v),
        d,
        low,
        parent: parent === null ? null : vertexName(parent),
        color,
        isCurrent,
        isArticulation,
        role,
      };
    }),
  );
  const bridgeCount = $derived(currentBridges.length);
  const articulationCount = $derived(currentArticulations.length);
  const isCutFree = $derived(
    atEnd && result.bridgeEdges.length === 0 && result.articulations.length === 0,
  );

  const finalVerdict = $derived.by(() => {
    if (!atEnd) return "";
    const bridges = result.bridgeEdges;
    const articulations = result.articulations;
    if (bridges.length === 0 && articulations.length === 0) {
      return "Мостов и точек сочленения нет: ни одно ребро и ни одна вершина не рвёт связность графа.";
    }
    const bridgePart = bridges.length
      ? `мосты: ${bridges.map((edge) => `${edge.id} (${vertexName(edge.from)}–${vertexName(edge.to)})`).join(", ")}`
      : "мостов нет";
    const articulationPart = articulations.length
      ? `точки сочленения: ${articulations.map(vertexName).join(", ")}`
      : "точек сочленения нет";
    return `${bridgePart}; ${articulationPart}.`;
  });
</script>

<div class="br-app">
  <Panel class="br-controls-panel">
    <PresetPicker
      label="Пресет"
      className="br-field br-preset-control"
      value={presetId}
      groups={presetGroups}
      customLabel="Свой граф"
      modalEyebrow="примеры"
      modalTitle="Выбрать граф"
      modalDescription="Готовые графы с мостами, точками сочленения, полным отсутствием разрезов и двумя компонентами."
      footerNote="Выбор пресета заменит текущий граф и сбросит шаги."
      customFooterNote="Сейчас выбран свой граф; выбор пресета заменит его."
      onChoose={choosePreset}
      onReset={resetExample}
    >
      {#snippet preview(item)}
        <svg class="br-preset-preview" viewBox="0 0 590 320">
          {#each item.preset.edges as [fromIndex, toIndex], edgeIndex (edgeIndex)}
            {@const from = item.preset.positions[fromIndex]}
            {@const to = item.preset.positions[toIndex]}
            {#if from && to}
              <line class="br-pv-edge" x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />
            {/if}
          {/each}
          {#each item.preset.positions as point, index (index)}
            <circle class="br-pv-node" cx={point[0]} cy={point[1]} r="21" />
          {/each}
        </svg>
      {/snippet}
    </PresetPicker>
    <p class="br-preset-desc">{presetDesc}</p>
    {#if addNotice}
      <p class="br-notice" role="status" aria-live="polite">{addNotice}</p>
    {/if}
  </Panel>

  <div class="br-work">
    <Panel class="br-graph-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Граф</div>
          <h2>DFS и low-link</h2>
        </div>
        <div class="br-head-actions">
          {#if selectedEdgeId}
            <button type="button" class="ghost-btn" onclick={removeSelectedEdge}>Удалить ребро</button>
          {/if}
          <span class="br-shape"><Formula tex={`|V| = ${n},\\quad |E| = ${graphEdgesCount}`} /></span>
        </div>
      </div>
      <div class="br-stepbar">
        <div class="br-step-mode">
          <StepModeSwitch {stepMode} onChange={setStepMode} />
        </div>
        {#if stepMode}
          <StepButtons
            className="br-step-buttons"
            items={[
              { label: "Назад", onClick: prevStep, disabled: safeStep === 0 },
              {
                label: "Следующий шаг",
                className: "br-step-next",
                onClick: nextStep,
                disabled: safeStep >= stepCount,
              },
              { label: "В конец", onClick: lastStep, disabled: safeStep >= stepCount },
              { label: "Сброс", onClick: resetStep, disabled: safeStep === 0 },
            ]}
          />
        {/if}
        <div class="br-step-status">
          <span class="br-phase">{currentPhase}</span>
          <span class="br-step-indicator">
            {stepMode ? `шаг ${safeStep} из ${stepCount}` : `итог: мостов ${result.bridgeEdges.length}, точек ${result.articulations.length}`}
          </span>
        </div>
      </div>
      <div class="br-canvas">
        <GraphEditor
          nodes={graphNodes}
          edges={graphEdges}
          width={590}
          height={320}
          nodeRadius={24}
          nodeClass="br-node"
          labelClass="br-node-label"
          subLabelClass="br-node-sub"
          edgePadding={4}
          singleEdgeCurve={0}
          svgClass="br-svg"
          layoutEnabled={true}
          allowAddNodes={true}
          allowConnect={true}
          draggable={true}
          edgeOptions={EDGE_OPTIONS}
          edgeModalTitle="Новое ребро графа"
          edgeModalDescription="Добавьте ребро между выбранными вершинами."
          currentNodeId={
            currentStep?.current !== null && currentStep?.current !== undefined
              ? String(currentStep.current)
              : null
          }
          activeEdgeId={activeEdgeId}
          bendResetKey={bendResetKey}
          svgAriaLabel="Неориентированный граф и поиск мостов"
          onNodesChange={updatePositions}
          onAddNode={addNodeAt}
          onCreateEdge={(from, to) => addEdgeBetween(Number(from), Number(to))}
          onNodeDelete={removeNode}
          onEdgeClick={selectEdge}
          onBackgroundClick={clearEdgeSelection}
        />
      </div>
      <div class="br-legend" aria-label="Обозначения">
        <span><i class="br-swatch br-swatch-tree"></i>древесное</span>
        <span><i class="br-swatch br-swatch-back"></i>обратное (цикл)</span>
        <span><i class="br-swatch br-swatch-bridge"></i>мост</span>
        <span><i class="br-swatch br-swatch-cut"></i>выемка</span>
        <span><i class="br-swatch br-swatch-stack"></i>в стеке</span>
        <span><i class="br-swatch br-swatch-done"></i>завершена</span>
      </div>
      <p class="br-note">
        Клик по ребру выбирает его для удаления. Двойной клик по фону добавляет вершину; Delete удаляет выбранную вершину с её рёбрами; «соединить» или Ctrl-протяжка добавляет ребро.
      </p>
    </Panel>

    <div class="br-side">
      <Panel class="br-trace-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Трасса</div>
            <h2>Стек и low-link</h2>
          </div>
          <span class="br-phase">{currentPhase}</span>
        </div>
        <p class="br-message" role="status" aria-live="polite">{currentStep?.message ?? "Запустите шаги DFS."}</p>
        <div class="br-chips-head">
          <span class="br-panel-label">Стек DFS</span>
          <span class="br-chips-count">{currentStep?.stack.length ?? 0}</span>
        </div>
        <div class="br-chips">
          {#each currentStep?.stack ?? [] as vertex (vertex)}
            <span class="br-chip is-stack">{vertexName(vertex)}</span>
          {:else}
            <span class="br-muted">пусто</span>
          {/each}
        </div>
        {#if currentStep?.activeEdge}
          <div class="br-chips-head br-chips-second">
            <span class="br-panel-label">Активное ребро</span>
            <span class="br-chips-count">{currentStep.activeEdge}</span>
          </div>
          <div class="br-chips">
            <span class="br-chip is-edge">{currentStep.activeEdge}</span>
          </div>
        {/if}
      </Panel>

      <Panel class="br-diagnostics-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Диагностика</div>
            <h2>Времена и разрезы</h2>
          </div>
        </div>
        <div class="br-counts">
          <span class="br-count-card">компонент <b>{components.length}</b></span>
          <span class="br-count-card is-bridge">мостов <b>{bridgeCount}</b></span>
          <span class="br-count-card is-articulation">сочленений <b>{articulationCount}</b></span>
        </div>
        <div class="br-table-wrap">
          <table class="br-table">
            <thead>
              <tr>
                <th>v</th>
                <th>d</th>
                <th>low</th>
                <th>p</th>
                <th>роль</th>
              </tr>
            </thead>
            <tbody>
              {#each vertexRows as row (row.v)}
                <tr
                  class:is-gray={row.color === "gray"}
                  class:is-black={row.color === "black"}
                  class:is-current={row.isCurrent}
                  class:is-articulation={row.isArticulation}
                >
                  <th scope="row">{row.name}</th>
                  <td class="br-num">{row.d ?? "—"}</td>
                  <td class="br-num">{row.low ?? "—"}</td>
                  <td>{row.parent ?? "—"}</td>
                  <td>{row.role}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#if atEnd}
          <div class={`br-verdict${isCutFree ? " is-ok" : ""}`} role="status" aria-live="polite">{finalVerdict}</div>
        {/if}
      </Panel>

      <Panel class="br-removal-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Выемка</div>
            <h2>Что ломает граф</h2>
          </div>
          {#if removal}
            <button type="button" class="ghost-btn" onclick={clearRemoval}>Снять выемку</button>
          {/if}
        </div>
        {#if removalOptions.length === 0}
          <p class="br-note">В графе нет рёбер и вершин для выемки.</p>
        {:else}
          {#if result.bridgeEdges.length === 0 && result.articulations.length === 0}
            <p class="br-note">
              Мостов и точек сочленения нет — попробуйте любое ребро или вершину: число компонент не изменится.
            </p>
          {:else}
            <p class="br-note">
              Сначала идут найденные DFS мосты и точки сочленения; остальные рёбра и вершины тоже можно проверить — панель покажет, рвёт ли выемка связность.
            </p>
          {/if}
          <div class="br-removal-list" role="group" aria-label="Кандидаты на выемку">
            {#each removalOptions as option (option.id)}
              <button
                type="button"
                class={`br-removal-chip${removal === option.id ? " is-active" : ""}${option.cut ? " is-cut" : ""}`}
                aria-pressed={removal === option.id}
                onclick={() => toggleRemoval(option.id)}
              >{option.label}</button>
            {/each}
          </div>
        {/if}
        {#if removal && impact}
          <div class={`br-impact${impact.broken ? " is-broken" : ""}`} role="status" aria-live="polite">
            <p>{impact.message}</p>
            <div class="br-parts">
              <span class="br-parts-label">после выемки</span>
              {#each impact.after as component (component.join("-"))}
                <span class="br-part">{component.map(vertexName).join("")}</span>
              {/each}
            </div>
          </div>
        {/if}
      </Panel>
    </div>
  </div>

  <ChallengeCard
    title="Сколько мостов в сети"
    prompt={String.raw`Сколько мостов в графе с вершинами $A, B, C, D, E, F, G$ и рёбрами $AB, BC, CA, CD, DE, EF, FD, EG$?`}
    formulas={[String.raw`V = \{A, B, C, D, E, F, G\}`, String.raw`E = \{AB, BC, CA, CD, DE, EF, FD, EG\}`]}
    inputLabel="Число мостов"
    placeholder="число"
    accepted={["2", "два"]}
    hint={String.raw`Ребро $e$ — мост, если после удаления $e$ граф распадается на две части. Внутри треугольников мостов нет.`}
    explanation={String.raw`Треугольники $ABC$ и $DEF$ замкнуты в циклы, поэтому их внутренние рёбра не мосты. Мосты — ребро $CD$, соединяющее два треугольника, и ребро $EG$, единственный путь к вершине $G$. Всего 2 моста.`}
    applyLabel="Показать сеть на стенде"
    onApply={applyChallengeScenario}
  />
</div>
