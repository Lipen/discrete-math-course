<script>
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import {
    FLOW_PRESETS,
    maxFlow,
    presetById,
    residualArcs,
    validateNetwork,
    vertexName,
    vertexNames,
  } from "./model";

  const initial = presetById("book") ?? FLOW_PRESETS[0];

  let n = $state(initial.n);
  let edges = $state(initial.edges.map((edge) => ({ ...edge })));
  let presetId = $state("book");
  let step = $state(0);

  const names = $derived(vertexNames(n));
  const result = $derived(maxFlow(n, edges));
  const stepCount = $derived(result.steps.length);
  const atEnd = $derived(result.ok && step === stepCount);
  const currentStep = $derived(step > 0 ? result.steps[step - 1] : null);
  const currentFlows = $derived(
    currentStep ? currentStep.flows : edges.map(() => 0),
  );
  const currentValue = $derived(currentStep ? currentStep.value : 0);
  const currentResidual = $derived(residualArcs(n, edges, currentFlows));
  const pathEdges = $derived(new Set(currentStep ? currentStep.pathEdges : []));
  const cutEdges = $derived(new Set(atEnd ? result.cut.edges : []));
  const cutLeft = $derived(new Set(atEnd ? result.cut.left : []));
  const nOptions = [4, 5, 6].map((value) => ({ id: String(value), label: String(value) }));

  const positions = $derived(
    n === 4
      ? [[70, 160], [260, 70], [260, 250], [500, 160]]
      : n === 5
        ? [[60, 160], [220, 70], [220, 250], [380, 160], [530, 160]]
        : [[50, 160], [200, 70], [200, 250], [370, 70], [370, 250], [540, 160]],
  );

  function resetStep() {
    step = 0;
  }

  function choosePreset(id) {
    presetId = id;
    const preset = presetById(id);
    if (!preset) return;
    n = preset.n;
    edges = preset.edges.map((edge) => ({ ...edge }));
    step = 0;
  }

  function setN(value) {
    const next = Number(value);
    n = next;
    edges = edges.filter((edge) => edge.from < next && edge.to < next);
    presetId = "custom";
    step = 0;
  }

  function updateEdge(index, patch) {
    edges = edges.map((edge, row) => (row === index ? { ...edge, ...patch } : edge));
    presetId = "custom";
    step = 0;
  }

  function setCapacity(index, value) {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed)) return;
    updateEdge(index, { cap: Math.max(0, Math.min(99, parsed)) });
  }

  function setEdgeEndpoint(index, field, value) {
    updateEdge(index, { [field]: Number(value) });
  }

  function removeEdge(index) {
    edges = edges.filter((_, row) => row !== index);
    presetId = "custom";
    step = 0;
  }

  function addEdge() {
    for (let from = 0; from < n; from++) {
      for (let to = 0; to < n; to++) {
        if (from === to) continue;
        if (!edges.some((edge) => edge.from === from && edge.to === to)) {
          edges = [...edges, { from, to, cap: 1 }];
          presetId = "custom";
          step = 0;
          return;
        }
      }
    }
  }

  function nextStep() {
    step = Math.min(stepCount, step + 1);
  }

  function prevStep() {
    step = Math.max(0, step - 1);
  }

  function runAll() {
    step = stepCount;
  }

  function edgeGeometry(edge) {
    const from = positions[edge.from] ?? [60, 160];
    const to = positions[edge.to] ?? [530, 160];
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const length = Math.hypot(dx, dy) || 1;
    const pad = 28;
    return {
      x1: from[0] + (dx / length) * pad,
      y1: from[1] + (dy / length) * pad,
      x2: to[0] - (dx / length) * pad,
      y2: to[1] - (dy / length) * pad,
      lx: (from[0] + to[0]) / 2,
      ly: (from[1] + to[1]) / 2 - 7,
    };
  }

  function pathText(path) {
    return path.map((node) => vertexName(n, node)).join(" → ");
  }

  function nodeLabel(node) {
    return names[node] ?? String(node);
  }

  const statusText = $derived.by(() => {
    if (!result.ok) return result.error ?? "Сеть некорректна.";
    if (atEnd) {
      return stepCount === 0
        ? "Увеличивающих путей нет: поток нулевой, разрез уже минимален."
        : `Максимальный поток = ${result.maxFlow}; минимальный разрез = ${result.cut.capacity}.`;
    }
    if (step === 0) {
      return `Сеть готова. Нажмите «Следующий шаг»: длина потока 0, впереди ${stepCount} увелич. путей.`;
    }
    return `Шаг ${step} из ${stepCount}: поток увеличился на ${currentStep?.bottleneck ?? 0}, величина ${currentValue}.`;
  });
</script>

<div class="flow-app">
  <Panel class="flow-controls-panel">
    <div class="controls flow-controls">
      <label class="flow-field flow-preset-control">
        <span class="control-label">Пресет</span>
        <select value={presetId} onchange={(event) => choosePreset(event.currentTarget.value)}>
          {#each FLOW_PRESETS as preset}
            <option value={preset.id}>{preset.label}</option>
          {/each}
          <option value="custom">своя сеть</option>
        </select>
      </label>
      <div class="control-group">
        <span class="control-label">Вершин</span>
        <Segmented options={nOptions} value={String(n)} onChange={setN} label="Число вершин" />
      </div>
      <div class="flow-step-buttons">
        <button type="button" onclick={prevStep} disabled={step === 0}>Назад</button>
        <button type="button" onclick={nextStep} disabled={!result.ok || step >= stepCount}>Следующий шаг</button>
        <button type="button" onclick={runAll} disabled={!result.ok || step >= stepCount}>В конец</button>
        <button type="button" onclick={resetStep} disabled={step === 0}>Сброс</button>
      </div>
    </div>
    <p class="flow-preset-desc">{presetId === "custom" ? "Своя сеть: редактируйте рёбра и пропускные способности." : presetById(presetId)?.description}</p>
    <div class={`flow-verdict ${atEnd && result.ok ? "is-ok" : ""}`} role="status">
      {statusText}
      <span class="flow-step-indicator">шаг {step} из {stepCount}</span>
    </div>
  </Panel>

  <div class="flow-work">
    <Panel class="flow-graph-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Сеть</div>
          <h2>Поток и остаточные пути</h2>
        </div>
        <Formula tex={"c = \\sum_{e \\in \\delta^+(A)} c(e)"} />
      </div>
      <div class="flow-canvas">
        <svg class="flow-svg" viewBox="0 0 590 320" role="img" aria-label="Ориентированная сеть с потоком и пропускными способностями">
          <defs>
            <marker id="flow-arrow" viewBox="0 0 9 7" refX="8" refY="3.5" markerWidth="8" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L9,3.5 L0,7 z" />
            </marker>
          </defs>
          {#each edges as edge, index (index)}
            {@const p = edgeGeometry(edge)}
            <line
              class={`flow-edge${pathEdges.has(index) ? " is-path" : ""}${cutEdges.has(index) ? " is-cut" : ""}${currentFlows[index] > 0 ? " has-flow" : ""}`}
              x1={p.x1}
              y1={p.y1}
              x2={p.x2}
              y2={p.y2}
              marker-end="url(#flow-arrow)"
            />
            <text class={`flow-edge-label${cutEdges.has(index) ? " is-cut" : ""}`} x={p.lx} y={p.ly} text-anchor="middle">
              {currentFlows[index] ?? 0}/{edge.cap}
            </text>
          {/each}
          {#each positions as [x, y], index (index)}
            <g class={`flow-node${index === 0 ? " is-source" : index === n - 1 ? " is-sink" : ""}${cutLeft.has(index) ? " is-left" : ""}`}>
              <circle cx={x} cy={y} r="24" />
              <text x={x} y={y + 1} text-anchor="middle" dominant-baseline="middle">{nodeLabel(index)}</text>
            </g>
          {/each}
        </svg>
      </div>
      <div class="flow-legend">
        <span><i class="flow-swatch flow-swatch-edge"></i>f / c</span>
        <span><i class="flow-swatch flow-swatch-path"></i>текущий путь</span>
        <span><i class="flow-swatch flow-swatch-cut"></i>ребро минимального разреза</span>
      </div>
      <div class="flow-current-path">
        {#if currentStep}
          Путь: <b>{pathText(currentStep.path)}</b>, пропущено Δ = <b>{currentStep.bottleneck}</b>.
        {:else}
          Текущий поток нулевой; нажмите «Следующий шаг», чтобы найти увеличивающий путь.
        {/if}
      </div>
    </Panel>

    <div class="flow-side">
      <Panel class="flow-edges-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Редактор</div>
            <h2>Рёбра и пропускные способности</h2>
          </div>
        </div>
        <div class="flow-edge-list">
          {#each edges as edge, index (index)}
            <div class="flow-edge-row">
              <select class="flow-edge-from" aria-label={`Откуда ребро ${index + 1}`} value={edge.from.toString()} onchange={(event) => setEdgeEndpoint(index, "from", event.currentTarget.value)}>
                {#each names as name, value}
                  <option value={value.toString()}>{name}</option>
                {/each}
              </select>
              <span class="flow-arrow-symbol">→</span>
              <select class="flow-edge-to" aria-label={`Куда ребро ${index + 1}`} value={edge.to.toString()} onchange={(event) => setEdgeEndpoint(index, "to", event.currentTarget.value)}>
                {#each names as name, value}
                  <option value={value.toString()}>{name}</option>
                {/each}
              </select>
              <input class="flow-edge-cap" type="number" min="0" max="99" aria-label={`Пропускная способность ребра ${index + 1}`} value={edge.cap} oninput={(event) => setCapacity(index, event.currentTarget.value)} />
              <button type="button" class="flow-edge-remove" aria-label={`Удалить ребро ${index + 1}`} onclick={() => removeEdge(index)}>×</button>
            </div>
          {/each}
        </div>
        <div class="flow-edge-actions">
          <button type="button" onclick={addEdge}>+ ребро</button>
        </div>
        {#if !result.ok}
          <div class="flow-error" role="alert">{result.error}</div>
        {/if}
      </Panel>

      <Panel class="flow-steps-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Алгоритм</div>
            <h2>Увеличивающие пути</h2>
          </div>
          <span class="flow-algo-tag">Эдмондс - Карп</span>
        </div>
        {#if result.steps.length === 0}
          <p class="flow-muted">Увеличивающих путей нет.</p>
        {:else}
          <div class="flow-steps">
            {#each result.steps as item, index}
              <button type="button" class={`flow-step-row${step === index + 1 ? " is-current" : ""}`} onclick={() => (step = index + 1)}>
                <span class="flow-step-index">{index + 1}</span>
                <span class="flow-step-path">{pathText(item.path)}</span>
                <span class="flow-step-delta">Δ={item.bottleneck}</span>
              </button>
            {/each}
          </div>
        {/if}
      </Panel>

      <Panel class="flow-residual-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Остаточная сеть</div>
            <h2>Остаточные рёбра</h2>
          </div>
        </div>
        {#if currentResidual.length === 0}
          <p class="flow-muted">Положительных остаточных рёбер нет.</p>
        {:else}
          <div class="flow-residual-list">
            {#each currentResidual as arc}
              <span class={`flow-residual-arc${arc.direction === -1 ? " is-reverse" : ""}`}>
                {nodeLabel(arc.from)} → {nodeLabel(arc.to)} <b>{arc.residual}</b>
              </span>
            {/each}
          </div>
        {/if}
      </Panel>

      <Panel class="flow-cut-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Двойственность</div>
            <h2>Минимальный разрез</h2>
          </div>
        </div>
        {#if atEnd && result.ok}
          <p class="flow-cut-sets">A = {#each result.cut.left as node}<span>{nodeLabel(node)}</span>{/each}; B = {#each result.cut.right as node}<span>{nodeLabel(node)}</span>{/each}</p>
          <div class="flow-cut-list">
            {#each result.cut.edges as edgeIndex}
              {@const edge = edges[edgeIndex]}
              <span class="flow-cut-edge">{nodeLabel(edge.from)} → {nodeLabel(edge.to)} : {edge.cap}</span>
            {/each}
          </div>
          <div class="flow-cut-total">
            c(A, B) = <b class="flow-cut-value">{result.cut.capacity}</b> = |f| = <b class="flow-max-value">{result.maxFlow}</b>
          </div>
          <div class="flow-verdict is-ok">Max-flow = min-cut: пропускная способность разреза совпадает с потоком.</div>
        {:else if !result.ok}
          <p class="flow-muted">Сначала исправьте сеть.</p>
        {:else}
          <p class="flow-muted">Дойдите до конца алгоритма - остаточная сеть покажет разрез A / B.</p>
        {/if}
      </Panel>
    </div>
  </div>
</div>
