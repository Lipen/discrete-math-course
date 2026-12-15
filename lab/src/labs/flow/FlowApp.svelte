<script>
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import {
    cutCertificate,
    decomposeFlow,
    findMissingEdge,
    FLOW_PRESETS,
    flowLayout,
    maxFlow,
    presetById,
    residualArcs,
    residualReachable,
    vertexName,
    vertexNames,
  } from "./model";

  const initial = presetById("book") ?? FLOW_PRESETS[0];

  let n = $state(initial.n);
  let edges = $state(initial.edges.map((edge) => ({ ...edge })));
  let presetId = $state("book");
  let step = $state(0);
  let decompIndex = $state(-1);
  let addNotice = $state("");

  const names = $derived(vertexNames(n));
  const positions = $derived(flowLayout(n));
  const result = $derived(maxFlow(n, edges));
  const stepCount = $derived(result.steps.length);
  const atEnd = $derived(result.ok && step === stepCount);
  const currentStep = $derived(step > 0 ? result.steps[step - 1] : null);
  const currentFlows = $derived(
    currentStep ? currentStep.flows : edges.map(() => 0),
  );
  const currentValue = $derived(currentStep ? currentStep.value : 0);
  const currentResidual = $derived(residualArcs(n, edges, currentFlows));
  const currentReachable = $derived(residualReachable(n, edges, currentFlows));
  const sinkReachable = $derived(currentReachable.includes(n - 1));
  const decomp = $derived(decomposeFlow(n, edges, currentFlows));
  const selectedDecomp = $derived(decompIndex >= 0 ? (decomp.paths[decompIndex] ?? null) : null);
  const decompEdges = $derived(new Set(selectedDecomp ? selectedDecomp.edges : []));
  const pathEdges = $derived(new Set(currentStep ? currentStep.pathEdges : []));
  const cutEdges = $derived(new Set(atEnd ? result.cut.edges : []));
  const cutLeft = $derived(new Set(atEnd ? result.cut.left : []));
  const certificate = $derived(atEnd && result.ok ? cutCertificate(n, edges, result.flows) : null);
  const nOptions = [3, 4, 5, 6, 7, 8].map((value) => ({ id: String(value), label: String(value) }));
  const geometries = $derived(edges.map((edge, index) => edgeGeometry(edge, index, edges, positions)));
  const edgeClasses = $derived(
    edges.map((_, index) =>
      [
        "flow-edge",
        pathEdges.has(index) ? "is-path" : "",
        cutEdges.has(index) ? "is-cut" : "",
        decompEdges.has(index) ? "is-decomp" : "",
        currentFlows[index] > 0 ? "has-flow" : "",
      ]
        .filter(Boolean)
        .join(" "),
    ),
  );

  function resetStep() {
    step = 0;
    decompIndex = -1;
    addNotice = "";
  }

  function goToStep(value) {
    step = value;
    decompIndex = -1;
  }

  function choosePreset(id) {
    presetId = id;
    const preset = presetById(id);
    if (!preset) return;
    n = preset.n;
    edges = preset.edges.map((edge) => ({ ...edge }));
    resetStep();
  }

  function setN(value) {
    const next = Number(value);
    n = next;
    edges = edges.filter((edge) => edge.from < next && edge.to < next);
    presetId = "custom";
    resetStep();
  }

  function updateEdge(index, patch) {
    edges = edges.map((edge, row) => (row === index ? { ...edge, ...patch } : edge));
    presetId = "custom";
    resetStep();
  }

  function setCapacity(index, value) {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed)) return;
    updateEdge(index, { cap: Math.max(0, Math.min(999, parsed)) });
  }

  function setEdgeEndpoint(index, field, value) {
    updateEdge(index, { [field]: Number(value) });
  }

  function removeEdge(index) {
    edges = edges.filter((_, row) => row !== index);
    presetId = "custom";
    resetStep();
  }

  function addEdge() {
    const candidate = findMissingEdge(n, edges);
    if (!candidate) {
      addNotice = "Все направленные пары уже есть; измените или удалите ребро.";
      return;
    }
    edges = [...edges, candidate];
    presetId = "custom";
    resetStep();
  }

  function nextStep() {
    goToStep(Math.min(stepCount, step + 1));
  }

  function prevStep() {
    goToStep(Math.max(0, step - 1));
  }

  function runAll() {
    goToStep(stepCount);
  }

  function chooseDecomp(index) {
    decompIndex = decompIndex === index ? -1 : index;
  }

  function edgeGeometry(edge, index, allEdges, points) {
    const from = points[edge.from] ?? [60, 160];
    const to = points[edge.to] ?? [530, 160];
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const length = Math.hypot(dx, dy) || 1;
    const pad = 28;
    const x1 = from[0] + (dx / length) * pad;
    const y1 = from[1] + (dy / length) * pad;
    const x2 = to[0] - (dx / length) * pad;
    const y2 = to[1] - (dy / length) * pad;
    const low = Math.min(edge.from, edge.to);
    const high = Math.max(edge.from, edge.to);
    const group = allEdges
      .map((item, row) => ({ item, row }))
      .filter(({ item }) => Math.min(item.from, item.to) === low && Math.max(item.from, item.to) === high);
    const count = group.length;
    const slot = group.findIndex(({ row }) => row === index);
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    if (count <= 1) {
      return { x1, y1, x2, y2, lx: mx, ly: my - 7, d: "", curved: false };
    }
    const a = points[low] ?? from;
    const b = points[high] ?? to;
    const cdx = b[0] - a[0];
    const cdy = b[1] - a[1];
    const clen = Math.hypot(cdx, cdy) || 1;
    const perpX = -cdy / clen;
    const perpY = cdx / clen;
    const offset = (slot - (count - 1) / 2) * 24;
    const cx = mx + perpX * offset * 2;
    const cy = my + perpY * offset * 2;
    return {
      x1,
      y1,
      x2,
      y2,
      lx: mx + perpX * offset,
      ly: my + perpY * offset - 7,
      d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      curved: true,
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
    <p class="flow-preset-desc">{presetId === "custom" ? "Своя сеть: 3-8 вершин, пропускные способности 0-999, параллельные рёбра считаются отдельно." : presetById(presetId)?.description}</p>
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
            {@const p = geometries[index] ?? edgeGeometry(edge, index, edges, positions)}
            {#if p.curved}
              <path class={edgeClasses[index]} d={p.d} marker-end="url(#flow-arrow)" />
            {:else}
              <line
                class={edgeClasses[index]}
                x1={p.x1}
                y1={p.y1}
                x2={p.x2}
                y2={p.y2}
                marker-end="url(#flow-arrow)"
              />
            {/if}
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
        <span><i class="flow-swatch flow-swatch-decomp"></i>путь разложения</span>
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
              <input class="flow-edge-cap" type="number" min="0" max="999" aria-label={`Пропускная способность ребра ${index + 1}`} value={edge.cap} oninput={(event) => setCapacity(index, event.currentTarget.value)} />
              <button type="button" class="flow-edge-remove" aria-label={`Удалить ребро ${index + 1}`} onclick={() => removeEdge(index)}>×</button>
            </div>
          {/each}
        </div>
        <div class="flow-edge-actions">
          <button type="button" onclick={addEdge}>+ ребро</button>
        </div>
        {#if addNotice}
          <p class="flow-editor-note" role="status">{addNotice}</p>
        {/if}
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
              <button type="button" class={`flow-step-row${step === index + 1 ? " is-current" : ""}`} onclick={() => goToStep(index + 1)}>
                <span class="flow-step-index">{index + 1}</span>
                <span class="flow-step-path">{pathText(item.path)}</span>
                <span class="flow-step-delta">Δ={item.bottleneck}</span>
              </button>
            {/each}
          </div>
        {/if}
      </Panel>

      <Panel class="flow-decomp-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Свидетель</div>
            <h2>Разложение потока</h2>
          </div>
          <span class="flow-algo-tag">путей: {decomp.paths.length}</span>
        </div>
        {#if decomp.paths.length === 0 && decomp.cycles.length === 0}
          <p class="flow-muted">Поток пока нулевой: разлагать нечего.</p>
        {:else}
          <div class="flow-decomp-list">
            {#each decomp.paths as item, index}
              <button
                type="button"
                class={`flow-decomp-row${decompIndex === index ? " is-active" : ""}`}
                aria-pressed={decompIndex === index}
                onclick={() => chooseDecomp(index)}
              >
                <span class="flow-step-index">{index + 1}</span>
                <span class="flow-decomp-path">{pathText(item.path)}</span>
                <span class="flow-step-delta">×{item.amount}</span>
              </button>
            {/each}
            {#each decomp.cycles as item}
              <div class="flow-decomp-row is-cycle">
                <span class="flow-step-index">↻</span>
                <span class="flow-decomp-path">{pathText(item.path)}</span>
                <span class="flow-step-delta">×{item.amount}</span>
              </div>
            {/each}
          </div>
          <p class="flow-decomp-note">
            {#if selectedDecomp}
              Путь <b>{pathText(selectedDecomp.path)}</b> несёт <b>{selectedDecomp.amount}</b> ед.; рёбра подсвечены на графе.
            {:else if atEnd && result.ok}
              Сумма путей = <b>{decomp.total}</b> = |f|. Нажмите путь, чтобы увидеть его на графе.
            {:else}
              Текущий поток разложен на {decomp.paths.length} путей, сумма {decomp.total}.
            {/if}
          </p>
        {/if}
      </Panel>

      <Panel class="flow-residual-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Остаточная сеть</div>
            <h2>Остаточные рёбра</h2>
          </div>
        </div>
        {#if result.ok}
          <div class="flow-reach">
            <span class="flow-reach-label">Из s достижимы</span>
            {#each names as name, index}
              <span class={`flow-reach-chip${currentReachable.includes(index) ? " is-on" : ""}`}>{name}</span>
            {/each}
            <span class={`flow-reach-status ${sinkReachable ? "is-open" : "is-closed"}`}>
              {sinkReachable ? "t достижим - есть ещё путь" : "t недостижим - разрез готов"}
            </span>
          </div>
        {/if}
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
        {#if atEnd && result.ok && certificate}
          <p class="flow-cut-sets">A = {#each certificate.left as node}<span>{nodeLabel(node)}</span>{/each}; B = {#each certificate.right as node}<span>{nodeLabel(node)}</span>{/each}</p>
          <p class="flow-cut-sub">Прямые рёбра A → B (все насыщены):</p>
          <div class="flow-cut-list">
            {#each certificate.forward as witness}
              <span class={`flow-cut-edge${witness.saturated ? " is-tight" : " is-bad"}`}>
                {nodeLabel(witness.from)} → {nodeLabel(witness.to)} : {witness.flow}/{witness.cap}
              </span>
            {/each}
          </div>
          {#if certificate.backward.length > 0}
            <p class="flow-cut-sub">Обратные рёбра B → A (поток нулевой):</p>
            <div class="flow-cut-list">
              {#each certificate.backward as witness}
                <span class={`flow-cut-back${witness.flow === 0 ? " is-tight" : " is-bad"}`}>
                  {nodeLabel(witness.from)} → {nodeLabel(witness.to)} : {witness.flow}/{witness.cap}
                </span>
              {/each}
            </div>
          {/if}
          <div class="flow-cut-total">
            c(A, B) = <b class="flow-cut-value">{certificate.capacity}</b> = |f| = <b class="flow-max-value">{certificate.flowOnCut}</b>
          </div>
          <p class="flow-cert-line">
            {certificate.tight
              ? `Сертификат сходится: все рёбра A→B насыщены (${certificate.forward.length}), все обратные B→A пусты (${certificate.backward.length}).`
              : "Сертификат не сходится: проверьте поток и разрез."}
          </p>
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
