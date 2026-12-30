<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import GraphEditor from "../shared/GraphEditor.svelte";
  import { remapIndexAfterRemoval, removeIndexedVertex } from "../../core/graph";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import StepButtons from "../shared/StepButtons.svelte";
  import StepModeSwitch from "../shared/StepModeSwitch.svelte";
  import {
    bfs,
    dfs,
    edgesFromPairs,
    GRAPH_PRESETS,
    presetById,
    vertexName,
  } from "./model";

  const initial = presetById("hex") ?? GRAPH_PRESETS[0];
  const algorithmOptions = [
    { id: "bfs", label: "BFS · волна" },
    { id: "dfs", label: "DFS · рекурсия" },
  ];
  const directionOptions = [
    { id: "undirected", label: "без стрелок" },
    { id: "directed", label: "со стрелками" },
  ];
  const EDGE_OPTIONS = [{ id: "edge", label: "ребро" }];
  const PHASE_LABEL = {
    init: "старт",
    dequeue: "очередь",
    discover: "дерево",
    skip: "пропуск",
    finish: "обработано",
    enter: "вход",
    back: "назад",
    forward: "вперёд",
    cross: "сшив",
    exit: "выход",
    done: "готово",
  };

  let presetId = $state(initial.id);
  let basePresetId = $state(initial.id);
  let positions = $state(initial.positions.map(([x, y]) => ({ x, y })));
  let edges = $state(edgesFromPairs(initial.edges));
  let directed = $state(initial.directed);
  let algorithm = $state("bfs");
  let source = $state(initial.source);
  let step = $state(0);
  let stepMode = $state(false);
  let bendEpoch = $state(0);
  let selectedEdgeId = $state(null);
  let addNotice = $state("");

  const presetGroups = $derived([
    {
      id: "graphs",
      items: GRAPH_PRESETS.map((preset) => ({
        id: preset.id,
        label: preset.label,
        description: preset.description,
        meta: [
          `${preset.positions.length} вершин`,
          `${preset.edges.length} рёбер`,
          preset.directed ? "ориентированный" : "неориентированный",
        ],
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
  const vertexOptions = $derived(
    Array.from({ length: n }, (_, index) => ({ id: String(index), label: vertexName(index) })),
  );
  const bfsResult = $derived(bfs(n, edges, directed, source));
  const dfsResult = $derived(dfs(n, edges, directed, source));
  const steps = $derived(algorithm === "bfs" ? bfsResult.steps : dfsResult.steps);
  const stepCount = $derived(steps.length > 0 ? steps.length - 1 : 0);
  const safeStep = $derived(stepMode ? Math.min(step, stepCount) : stepCount);
  const currentStep = $derived(steps[safeStep] ?? null);
  const resultOrder = $derived(
    (algorithm === "bfs" ? bfsResult.order : dfsResult.order).map(vertexName).join(" → "),
  );
  const atEnd = $derived(safeStep === stepCount);
  const activeEdgeId = $derived(currentStep?.activeEdge ?? selectedEdgeId);
  const currentPhase = $derived(PHASE_LABEL[currentStep?.phase ?? ""] ?? "");
  const isBfs = $derived(algorithm === "bfs");

  const bendResetKey = $derived(
    `${presetId}:${edges.map((edge) => `${edge.id}:${edge.from}-${edge.to}`).join(",")}:${bendEpoch}`,
  );

  function resetTrace() {
    step = 0;
    selectedEdgeId = null;
  }

  function setAlgorithm(next) {
    algorithm = next;
    resetTrace();
  }

  function setSource(next) {
    source = Number(next);
    resetTrace();
  }

  function setDirection(next) {
    directed = next === "directed";
    presetId = "custom";
    resetTrace();
  }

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
    directed = next.directed;
    source = next.source;
    step = 0;
    selectedEdgeId = null;
    addNotice = "";
    bendEpoch += 1;
  }

  function applyChallengeScenario() {
    choosePreset("hex");
    setAlgorithm("bfs");
    setSource(0);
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
    if (directed) return edges.some((edge) => edge.from === from && edge.to === to);
    return edges.some(
      (edge) => (edge.from === from && edge.to === to) || (edge.from === to && edge.to === from),
    );
  }

  function addEdgeBetween(from, to) {
    if (!Number.isInteger(from) || !Number.isInteger(to)) return;
    if (hasEdge(from, to)) {
      addNotice = "Такое ребро уже есть.";
      return;
    }
    edges = [...edges, { id: nextEdgeId(), from, to }];
    presetId = "custom";
    selectedEdgeId = null;
    step = 0;
    addNotice = "";
  }

  function addNodeAt(point) {
    if (positions.length >= 10) {
      addNotice = "В редакторе до 10 вершин; сбросьте пример, чтобы начать заново.";
      return;
    }
    positions = [...positions, { x: point.x, y: point.y }];
    presetId = "custom";
    step = 0;
    addNotice = "";
  }

  function removeSelectedEdge() {
    if (!selectedEdgeId) return;
    edges = edges.filter((edge) => edge.id !== selectedEdgeId);
    selectedEdgeId = null;
    presetId = "custom";
    step = 0;
    addNotice = "";
  }

  function removeNode(id) {
    const index = Number(id);
    const next = removeIndexedVertex(positions, edges, index);
    if (!next) {
      addNotice = "В графе должна остаться хотя бы одна вершина.";
      return;
    }
    positions = next.positions;
    edges = next.edges;
    source = remapIndexAfterRemoval(source, index);
    presetId = "custom";
    step = 0;
    selectedEdgeId = null;
    addNotice = "";
    bendEpoch += 1;
  }

  function selectEdge(id) {
    selectedEdgeId = selectedEdgeId === id ? null : id;
  }

  function clearEdgeSelection() {
    selectedEdgeId = null;
  }

  function bfsNodeState(v) {
    if (!currentStep) return { classes: "", sub: "—", title: `Вершина ${vertexName(v)}` };
    const d = currentStep.dist[v];
    const classes = [
      v === source ? "is-source" : "",
      currentStep.current === v ? "is-current" : "",
      currentStep.queue.includes(v) ? "is-queued" : "",
      d !== null ? "is-reached" : "is-unreached",
      d !== null ? `gt-level-${Math.min(d, 5)}` : "",
    ]
      .filter(Boolean)
      .join(" ");
    const sub = d === null ? "—" : `d=${d}`;
    const parent = currentStep.parent[v] === null ? "нет" : vertexName(currentStep.parent[v]);
    return {
      classes,
      sub,
      title: `Вершина ${vertexName(v)}: ${d === null ? "не открыта" : `расстояние ${d}, родитель ${parent}`}`,
    };
  }

  function dfsNodeState(v) {
    if (!currentStep) return { classes: "", sub: "—", title: `Вершина ${vertexName(v)}` };
    const color = currentStep.color[v];
    const d = currentStep.discovery[v];
    const f = currentStep.finish[v];
    const classes = [
      v === source ? "is-source" : "",
      currentStep.current === v ? "is-current" : "",
      color === "gray" ? "is-stack" : "",
      color === "black" ? "is-done" : "",
      d === null ? "is-unreached" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const sub = d === null ? "—" : f === null ? `d=${d}` : `${d}/${f}`;
    const state = color === "white" ? "белая" : color === "gray" ? "в стеке" : "завершена";
    return {
      classes,
      sub,
      title: `Вершина ${vertexName(v)}: ${state}${d === null ? "" : `, d=${d}`}${f === null ? "" : `, f=${f}`}`,
    };
  }

  const graphNodes = $derived(
    positions.map((point, v) => {
      const state = isBfs ? bfsNodeState(v) : dfsNodeState(v);
      return {
        id: String(v),
        x: point.x,
        y: point.y,
        label: vertexName(v),
        className: state.classes,
        subLabel: state.sub,
        subLabelClass: "gt-node-sub",
        title: state.title,
        ariaLabel: state.title,
        rings:
          v === source ? [{ className: "gt-source-ring", radius: 29 }] : [],
      };
    }),
  );

  const graphEdges = $derived(
    edges.map((edge) => {
      let role = "";
      if (isBfs) {
        if (currentStep?.treeEdges?.includes(edge.id)) role = "tree";
        else if (currentStep?.nonTreeEdges?.includes(edge.id)) role = "extra";
      } else {
        role = currentStep?.edgeClasses?.[edge.id] ?? "";
      }
      const active = activeEdgeId === edge.id;
      const selected = selectedEdgeId === edge.id;
      const roleClass = role ? `is-${role}` : "";
      const roleName =
        role === "tree"
          ? "ребро дерева"
          : role === "extra"
            ? "ребро вне дерева"
            : role === "back"
              ? "обратное ребро"
              : role === "forward"
                ? "прямое ребро"
                : role === "cross"
                  ? "сшивающее ребро"
                  : "ребро";
      return {
        id: edge.id,
        from: String(edge.from),
        to: String(edge.to),
        directed,
        className: ["gt-edge", roleClass, active ? "is-active" : "", selected ? "is-selected" : ""]
          .filter(Boolean)
          .join(" "),
        arrowClass: ["gt-arrow", roleClass].filter(Boolean).join(" "),
        data: { "data-edge": edge.id },
        ariaLabel: `${roleName} ${vertexName(edge.from)} → ${vertexName(edge.to)}`,
        title: `${vertexName(edge.from)} ${directed ? "→" : "—"} ${vertexName(edge.to)}`,
        interactive: true,
      };
    }),
  );

  const diagnosticRows = $derived(
    Array.from({ length: n }, (_, v) => {
      if (isBfs) {
        const d = currentStep?.dist?.[v] ?? null;
        const parent = currentStep?.parent?.[v] ?? null;
        return {
          name: vertexName(v),
          d: d === null ? "—" : String(d),
          f: parent === null ? "—" : vertexName(parent),
          state: d === null ? "white" : currentStep?.current === v ? "current" : "visited",
        };
      }
      const color = currentStep?.color?.[v] ?? "white";
      const d = currentStep?.discovery?.[v] ?? null;
      const f = currentStep?.finish?.[v] ?? null;
      return {
        name: vertexName(v),
        d: d === null ? "—" : String(d),
        f: f === null ? "—" : String(f),
        state: color,
      };
    }),
  );

  const bfsLevels = $derived.by(() => {
    if (!isBfs || !currentStep) return [];
    const order = currentStep.order ?? [];
    const levels = [];
    for (const v of order) {
      const d = currentStep.dist[v];
      if (d === null) continue;
      if (!levels[d]) levels[d] = [];
      levels[d].push(vertexName(v));
    }
    return levels.filter(Boolean);
  });

  const edgeRoleCounts = $derived.by(() => {
    if (!currentStep) return { tree: 0, extra: 0, back: 0, forward: 0, cross: 0 };
    if (isBfs) {
      return {
        tree: currentStep.treeEdges.length,
        extra: currentStep.nonTreeEdges.length,
        back: 0,
        forward: 0,
        cross: 0,
      };
    }
    const map = currentStep.edgeClasses ?? {};
    const counts = { tree: 0, extra: 0, back: 0, forward: 0, cross: 0 };
    for (const role of Object.values(map)) counts[role] += 1;
    return counts;
  });

  const finalVerdict = $derived.by(() => {
    if (!atEnd) return "";
    if (isBfs) {
      const unreachable = bfsResult.unreachable;
      return `BFS завершён: открыто ${bfsResult.order.length} из ${n}, максимум расстояния ${bfsResult.maxDistance ?? "—"}${unreachable.length ? `; недостижимы ${unreachable.map(vertexName).join(", ")}` : ""}.`;
    }
    if (directed) {
      if (dfsResult.isDag) {
        return `DFS завершён: обратных рёбер нет, граф ациклический. Топологический порядок: ${(dfsResult.topologicalOrder ?? []).map(vertexName).join(" → ")}.`;
      }
      if (dfsResult.cycleWitness) {
        return `DFS завершён: цикл обнаружен по обратному ребру ${vertexName(dfsResult.cycleWitness.from)} → ${vertexName(dfsResult.cycleWitness.to)}.`;
      }
      return "DFS завершён: в графе есть цикл вне достижимой из старта части.";
    }
    if (dfsResult.cycleWitness) {
      return `DFS завершён: неориентированный граф содержит цикл (обратное ребро ${vertexName(dfsResult.cycleWitness.from)} → ${vertexName(dfsResult.cycleWitness.to)}).`;
    }
    return "DFS завершён: в достижимой части цикла нет — это дерево или лес.";
  });

</script>

<div class="gt-app">
  <Panel class="gt-controls-panel">
    <div class="controls gt-controls">
      <div class="control-group">
        <span class="control-label">Алгоритм</span>
        <Segmented
          options={algorithmOptions}
          value={algorithm}
          onChange={setAlgorithm}
          label="Алгоритм обхода"
        />
      </div>
      <PresetPicker
        label="Пресет"
        className="gt-field gt-preset-control"
        value={presetId}
        groups={presetGroups}
        customLabel="Свой граф"
        modalEyebrow="примеры"
        modalTitle="Выбрать граф"
        modalDescription="Готовые графы с циклами, DAG, ориентированным контуром и двумя компонентами."
        footerNote="Выбор пресета заменит текущий граф, старт и шаги."
        customFooterNote="Сейчас выбран свой граф; выбор пресета заменит его."
        onChoose={choosePreset}
        onReset={resetExample}
      >
        {#snippet preview(item)}
          <svg class="gt-preset-preview" viewBox="0 0 590 320">
            {#each item.preset.edges as [fromIndex, toIndex], edgeIndex (edgeIndex)}
              {@const from = item.preset.positions[fromIndex]}
              {@const to = item.preset.positions[toIndex]}
              {#if from && to}
                <line class="gt-pv-edge" x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />
              {/if}
            {/each}
            {#each item.preset.positions as point, index (index)}
              <circle
                class="gt-pv-node"
                class:gt-pv-source={index === item.preset.source}
                cx={point[0]}
                cy={point[1]}
                r="21"
              />
            {/each}
          </svg>
        {/snippet}
      </PresetPicker>
      <div class="control-group">
        <span class="control-label">Старт</span>
        <Segmented
          options={vertexOptions}
          value={String(source)}
          onChange={setSource}
          label="Стартовая вершина"
        />
      </div>
      <div class="control-group">
        <span class="control-label">Направление</span>
        <Segmented
          options={directionOptions}
          value={directed ? "directed" : "undirected"}
          onChange={setDirection}
          label="Ориентация рёбер"
        />
      </div>
    </div>
    <p class="gt-preset-desc">{presetDesc}</p>
    {#if addNotice}
      <p class="gt-notice" role="status" aria-live="polite">{addNotice}</p>
    {/if}
  </Panel>

  <div class="gt-work">
    <Panel class="gt-graph-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Граф</div>
          <h2>{isBfs ? "Волна BFS" : "Рекурсия DFS"}</h2>
        </div>
        <div class="gt-head-actions">
          {#if selectedEdgeId}
            <button type="button" class="ghost-btn" onclick={removeSelectedEdge}>Удалить ребро</button>
          {/if}
          <span class="gt-shape"><Formula tex={`|V| = ${n},\\quad |E| = ${edges.length}`} /></span>
        </div>
      </div>
      <div class="gt-stepbar">
        <div class="gt-step-mode">
          <StepModeSwitch {stepMode} onChange={setStepMode} />
        </div>
        {#if stepMode}
          <StepButtons
            className="gt-step-buttons"
            label="Шаги обхода"
            items={[
              { label: "Назад", onClick: prevStep, disabled: safeStep === 0 },
              {
                label: "Следующий шаг",
                className: "gt-step-next",
                onClick: nextStep,
                disabled: safeStep >= stepCount,
              },
              { label: "В конец", onClick: lastStep, disabled: safeStep >= stepCount },
              { label: "Сброс", onClick: resetStep, disabled: safeStep === 0 },
            ]}
          />
        {/if}
        <span class="gt-step-indicator">
          {stepMode ? `шаг ${safeStep} из ${stepCount}` : `итог: ${resultOrder || "обход завершён"}`}
        </span>
      </div>
      <div class="gt-canvas">
        <GraphEditor
          nodes={graphNodes}
          edges={graphEdges}
          width={590}
          height={320}
          nodeRadius={24}
          nodeClass="gt-node"
          labelClass="gt-node-label"
          subLabelClass="gt-node-sub"
          edgePadding={4}
          singleEdgeCurve={0}
          svgClass="gt-svg"
          layoutEnabled={true}
          allowAddNodes={true}
          allowConnect={true}
          draggable={true}
          edgeOptions={EDGE_OPTIONS}
          edgeModalTitle="Новое ребро графа"
          edgeModalDescription="Добавьте ребро между выбранными вершинами."
          currentNodeId={currentStep?.current !== null && currentStep?.current !== undefined ? String(currentStep.current) : null}
          activeEdgeId={activeEdgeId}
          bendResetKey={bendResetKey}
          svgAriaLabel="Граф и текущий обход"
          onNodesChange={updatePositions}
          onAddNode={addNodeAt}
          onCreateEdge={(from, to) => addEdgeBetween(Number(from), Number(to))}
          onNodeDelete={removeNode}
          onEdgeClick={selectEdge}
          onBackgroundClick={clearEdgeSelection}
        />
      </div>
      <div class="gt-legend" aria-label="Обозначения">
        {#if isBfs}
          <span><i class="gt-swatch gt-swatch-tree"></i>ребро дерева BFS</span>
          <span><i class="gt-swatch gt-swatch-extra"></i>ребро вне дерева</span>
          <span><i class="gt-swatch gt-swatch-reached"></i>открыта</span>
        {:else}
          <span><i class="gt-swatch gt-swatch-tree"></i>дерево</span>
          <span><i class="gt-swatch gt-swatch-back"></i>обратное (цикл)</span>
          <span><i class="gt-swatch gt-swatch-forward"></i>прямое</span>
          <span><i class="gt-swatch gt-swatch-cross"></i>сшивающее</span>
        {/if}
        <span><i class="gt-swatch gt-swatch-source"></i>старт</span>
        {#if !isBfs}
          <span><i class="gt-swatch gt-swatch-stack"></i>в стеке</span>
          <span><i class="gt-swatch gt-swatch-done"></i>завершена</span>
        {/if}
      </div>
      <p class="gt-note">
        Клик по ребру выбирает его для удаления. Двойной клик по фону добавляет вершину; Delete удаляет выбранную вершину с её рёбрами; «соединить» или Ctrl-протяжка добавляет ребро.
      </p>
    </Panel>

    <div class="gt-side">
      <Panel class="gt-trace-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Трасса</div>
            <h2>{isBfs ? "Очередь и слои" : "Стек и таймеры"}</h2>
          </div>
          <span class="gt-phase">{currentPhase}</span>
        </div>
        <p class="gt-message" role="status" aria-live="polite">{currentStep?.message ?? "Выберите старт и пройдите обход."}</p>
        <div class="gt-chips-head">
          <span class="gt-panel-label">{isBfs ? "Очередь" : "Стек"}</span>
          <span class="gt-chips-count">{isBfs ? (currentStep?.queue.length ?? 0) : (currentStep?.stack.length ?? 0)}</span>
        </div>
        <div class="gt-chips">
          {#if isBfs}
            {#each currentStep?.queue ?? [] as v (v)}
              <span class="gt-chip is-queue">{vertexName(v)}</span>
            {:else}
              <span class="gt-muted">пусто</span>
            {/each}
          {:else}
            {#each currentStep?.stack ?? [] as v (v)}
              <span class="gt-chip is-stack">{vertexName(v)}</span>
            {:else}
              <span class="gt-muted">пусто</span>
            {/each}
          {/if}
        </div>
        {#if isBfs}
          <div class="gt-chips-head gt-chips-second">
            <span class="gt-panel-label">Порядок открытия</span>
          </div>
          <div class="gt-chips">
            {#each currentStep?.order ?? [] as v (v)}
              <span class="gt-chip">{vertexName(v)}</span>
            {:else}
              <span class="gt-muted">—</span>
            {/each}
          </div>
        {:else}
          <div class="gt-chips-head gt-chips-second">
            <span class="gt-panel-label">Порядок входа</span>
          </div>
          <div class="gt-chips">
            {#each currentStep?.order ?? [] as v (v)}
              <span class="gt-chip">{vertexName(v)}</span>
            {:else}
              <span class="gt-muted">—</span>
            {/each}
          </div>
        {/if}
      </Panel>

      <Panel class="gt-diagnostics-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Диагностика</div>
            <h2>{isBfs ? "Расстояния и родители" : "Времена и классификация"}</h2>
          </div>
        </div>
        <div class="tw-table-wrap gt-table-wrap">
          <table class="tw-table gt-table">
            <thead>
              <tr>
                <th>вершина</th>
                <th><Formula tex="d" /></th>
                <th>{isBfs ? "родитель" : "f"}</th>
              </tr>
            </thead>
            <tbody>
              {#each diagnosticRows as row (row.name)}
                <tr class={`is-${row.state}`}>
                  <th scope="row">{row.name}</th>
                  <td class="gt-num">{row.d}</td>
                  <td class="gt-num">{row.f}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <div class="gt-counts">
          <span class="gt-count-card">
            <b>{edgeRoleCounts.tree}</b>
            {isBfs ? "дерево BFS" : "дерево"}
          </span>
          {#if isBfs}
            <span class="gt-count-card">
              <b>{edgeRoleCounts.extra}</b>
              вне дерева
            </span>
          {:else}
            <span class="gt-count-card is-back">
              <b>{edgeRoleCounts.back}</b>
              назад
            </span>
            <span class="gt-count-card is-forward">
              <b>{edgeRoleCounts.forward}</b>
              вперёд
            </span>
            <span class="gt-count-card is-cross">
              <b>{edgeRoleCounts.cross}</b>
              сшив
            </span>
          {/if}
        </div>
        {#if isBfs}
          <div class="gt-levels">
            <span class="gt-panel-label">Слои BFS</span>
            <div class="gt-levels-list">
              {#each bfsLevels as level, index (index)}
                <span class="gt-level">
                  <b>{index}</b>
                  {level.join(" ")}
                </span>
              {:else}
                <span class="gt-muted">—</span>
              {/each}
            </div>
          </div>
        {/if}
        {#if atEnd}
          <div class="gt-verdict" class:is-ok={isBfs || dfsResult.isDag || !dfsResult.cycleWitness} role="status" aria-live="polite">
            {finalVerdict}
          </div>
        {:else}
          <p class="gt-note">Пройдите обход до конца, чтобы увидеть итог.</p>
        {/if}
      </Panel>
    </div>
  </div>

  <ChallengeCard
    title="Рёбра вне дерева BFS"
    prompt={String.raw`В графе-шестиугольнике с хордой выполнен поиск в ширину из вершины $A$. Сколько рёбер не войдут в дерево BFS?`}
    formulas={[String.raw`V = \{A, B, C, D, E, F\}`, String.raw`E = \{AB, BC, CD, DE, EF, FA, BE\}`]}
    inputLabel="Число рёбер вне дерева"
    placeholder="число"
    accepted={["2", "две"]}
    hint={String.raw`Дерево BFS связного графа содержит $|V| - 1$ рёбер. Сравните это число с общим числом рёбер графа.`}
    explanation={String.raw`В графе семь рёбер. Дерево BFS связного графа из шести вершин содержит пять рёбер, поэтому вне дерева остаются $7 - 5 = 2$ ребра: $DE$ и $EF$.`}
    applyLabel="Показать BFS на стенде"
    onApply={applyChallengeScenario}
  />
</div>
