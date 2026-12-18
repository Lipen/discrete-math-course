<script>
  import { onMount } from "svelte";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import { initialTab, listenTabHash, setTabHash } from "../shared/tabs";
  import {
    bipartiteMatching,
    bipartiteNames,
    cutCertificate,
    decomposeFlow,
    findMissingEdge,
    FLOW_PRESETS,
    flowLayout,
    hallWitnesses,
    MATCHING_PRESETS,
    matchingPresetById,
    maxFlow,
    presetById,
    residualArcs,
    residualReachable,
    vertexName,
    vertexNames,
  } from "./model";

  const initial = presetById("book") ?? FLOW_PRESETS[0];
  const initialMatch = matchingPresetById("matching") ?? MATCHING_PRESETS[0];
  const modeOptions = [
    { id: "flow", label: "Поток s-t" },
    { id: "matching", label: "Паросочетание" },
  ];
  const matchSizeOptions = [1, 2, 3].map((value) => ({ id: String(value), label: String(value) }));

  let mode = $state(initialTab(["flow", "matching"], "flow"));
  onMount(() =>
    listenTabHash(["flow", "matching"], (next) => {
      if (next !== mode) mode = next;
    }),
  );
  function changeMode(value) {
    mode = value;
    setTabHash(value);
  }
  let n = $state(initial.n);
  let edges = $state(initial.edges.map((edge) => ({ ...edge })));
  let presetId = $state("book");
  let step = $state(0);
  let decompIndex = $state(-1);
  let addNotice = $state("");

  let matchPresetId = $state(initialMatch.id);
  let matchLeft = $state(initialMatch.left);
  let matchRight = $state(initialMatch.right);
  let matchEdges = $state(initialMatch.edges.map((edge) => ({ ...edge })));
  let matchWitnessKey = $state("");
  let matchHover = $state("");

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

  const matchNames = $derived(bipartiteNames(matchLeft, matchRight));
  const matchResult = $derived(bipartiteMatching(matchLeft, matchRight, matchEdges));
  const matchEdgeSet = $derived(new Set(matchEdges.map((edge) => matchKey(edge.left, edge.right))));
  const matchedEdgeIndexes = $derived(new Set(matchResult.matching.map((item) => item.edge)));
  const matchedLeftSet = $derived(new Set(matchResult.matching.map((item) => item.left)));
  const matchedRightSet = $derived(new Set(matchResult.matching.map((item) => item.right)));
  const reachableLeftSet = $derived(new Set(matchResult.reachableLeft));
  const reachableRightSet = $derived(new Set(matchResult.reachableRight));
  const coverLeftSet = $derived(new Set(matchResult.cover.left));
  const coverRightSet = $derived(new Set(matchResult.cover.right));
  const matchDeficiencies = $derived(
    matchResult.ok ? hallWitnesses(matchLeft, matchRight, matchEdges) : [],
  );
  const activeWitness = $derived.by(() => {
    if (!matchResult.ok || !matchResult.hallWitness) return null;
    if (matchWitnessKey) {
      const selected = matchDeficiencies.find((witness) => witnessKey(witness) === matchWitnessKey);
      if (selected) return selected;
    }
    return matchResult.hallWitness;
  });
  const activeWitnessKey = $derived(activeWitness ? witnessKey(activeWitness) : "");
  const canonicalWitnessKey = $derived(matchResult.hallWitness ? witnessKey(matchResult.hallWitness) : "");
  const witnessLeftSet = $derived(new Set(activeWitness ? activeWitness.left : []));
  const witnessNeighborSet = $derived(new Set(activeWitness ? activeWitness.neighbors : []));
  const witnessEdgeIndexes = $derived(
    new Set(
      matchEdges
        .map((edge, index) => (witnessLeftSet.has(edge.left) ? index : -1))
        .filter((index) => index >= 0),
    ),
  );
  const leftPoints = $derived(sidePositions(matchLeft).map((y) => [155, y]));
  const rightPoints = $derived(sidePositions(matchRight).map((y) => [435, y]));
  const matchGeometries = $derived(
    matchEdges.map((edge) => matchEdgeGeometry(edge.left, edge.right)),
  );
  const hoverPair = $derived.by(() => {
    if (!matchHover) return null;
    const parts = matchHover.split("-");
    if (parts.length !== 2) return null;
    const left = Number(parts[0]);
    const right = Number(parts[1]);
    if (
      !Number.isInteger(left) ||
      !Number.isInteger(right) ||
      left < 0 ||
      right < 0 ||
      left >= matchLeft ||
      right >= matchRight
    )
      return null;
    return { left, right, exists: matchEdgeSet.has(matchHover) };
  });
  const hoverGeometry = $derived(hoverPair ? matchEdgeGeometry(hoverPair.left, hoverPair.right) : null);
  const leftNodeClasses = $derived(
    matchNames.left.map((_, index) =>
      [
        "match-node",
        matchedLeftSet.has(index) ? "is-matched" : "",
        reachableLeftSet.has(index) ? "is-reachable" : "",
        coverLeftSet.has(index) ? "is-cover" : "",
        witnessLeftSet.has(index) ? "is-hall" : "",
      ]
        .filter(Boolean)
        .join(" "),
    ),
  );
  const rightNodeClasses = $derived(
    matchNames.right.map((_, index) =>
      [
        "match-node",
        matchedRightSet.has(index) ? "is-matched" : "",
        reachableRightSet.has(index) ? "is-reachable" : "",
        coverRightSet.has(index) ? "is-cover" : "",
        witnessNeighborSet.has(index) ? "is-hall" : "",
      ]
        .filter(Boolean)
        .join(" "),
    ),
  );
  const matchEdgeClasses = $derived(
    matchEdges.map((edge, index) =>
      [
        "match-edge",
        matchedEdgeIndexes.has(index) ? "is-matched" : "",
        matchHover === matchKey(edge.left, edge.right) ? "is-hover" : "",
      ]
        .filter(Boolean)
        .join(" "),
    ),
  );
  const matchStatusText = $derived.by(() => {
    if (!matchResult.ok) return matchResult.error ?? "Двудольный граф некорректен.";
    const main = `Наибольшее паросочетание: ν = ${matchResult.size}; покрытие Кёнига: τ = ${matchResult.cover.size}.`;
    if (matchResult.hallWitness && activeWitness) {
      return `${main} Холл нарушен: |N(S)| = ${activeWitness.neighbors.length} < ${activeWitness.left.length} = |S| для S = ${setNames(activeWitness.left, "left")}.`;
    }
    return `${main} Условие Холла выполнено: паросочетание покрывает X.`;
  });
  const matchHoverCaption = $derived.by(() => {
    if (!hoverPair) return "";
    const leftName = matchNames.left[hoverPair.left] ?? String(hoverPair.left);
    const rightName = matchNames.right[hoverPair.right] ?? String(hoverPair.right);
    return hoverPair.exists
      ? `Ребро ${leftName} — ${rightName} есть в графе; клик по ребру или клетке матрицы уберёт его.`
      : `Ребро ${leftName} — ${rightName} отсутствует; клетка матрицы добавит его.`;
  });
  const matchCutLabels = $derived.by(() => {
    if (!matchResult.ok) return [];
    const reductionNames = vertexNames(matchResult.reduction.n);
    return matchResult.flow.cut.edges.map((edgeIndex) => {
      const edge = matchResult.reduction.edges[edgeIndex];
      return `${reductionNames[edge.from] ?? edge.from} → ${reductionNames[edge.to] ?? edge.to}`;
    });
  });

  function matchKey(left, right) {
    return `${left}-${right}`;
  }

  function witnessKey(witness) {
    return `${witness.left.join(",")}|${witness.neighbors.join(",")}`;
  }

  function setNames(indices, side) {
    if (indices.length === 0) return "∅";
    const names = side === "left" ? matchNames.left : matchNames.right;
    return `{${indices.map((index) => names[index] ?? String(index)).join(", ")}}`;
  }

  function sidePositions(count) {
    if (count <= 0) return [];
    if (count === 1) return [160];
    if (count === 2) return [110, 210];
    if (count === 3) return [75, 160, 245];
    if (count === 4) return [60, 126, 194, 260];
    const top = 55;
    const bottom = 265;
    return Array.from(
      { length: count },
      (_, index) => Math.round(top + (index * (bottom - top)) / (count - 1)),
    );
  }

  function matchEdgeGeometry(leftIndex, rightIndex) {
    const from = leftPoints[leftIndex] ?? [155, 160];
    const to = rightPoints[rightIndex] ?? [435, 160];
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const length = Math.hypot(dx, dy) || 1;
    const pad = 27;
    return {
      x1: from[0] + (dx / length) * pad,
      y1: from[1] + (dy / length) * pad,
      x2: to[0] - (dx / length) * pad,
      y2: to[1] - (dy / length) * pad,
    };
  }

  function resetMatchSelection() {
    matchWitnessKey = "";
    matchHover = "";
  }

  function chooseMatchPreset(id) {
    matchPresetId = id;
    const preset = matchingPresetById(id);
    if (!preset) return;
    matchLeft = preset.left;
    matchRight = preset.right;
    matchEdges = preset.edges.map((edge) => ({ ...edge }));
    resetMatchSelection();
  }

  function setMatchLeft(value) {
    const next = Number(value);
    matchLeft = next;
    matchEdges = matchEdges.filter((edge) => edge.left < next);
    matchPresetId = "custom";
    resetMatchSelection();
  }

  function setMatchRight(value) {
    const next = Number(value);
    matchRight = next;
    matchEdges = matchEdges.filter((edge) => edge.right < next);
    matchPresetId = "custom";
    resetMatchSelection();
  }

  function toggleBipartiteEdge(left, right) {
    const key = matchKey(left, right);
    const exists = matchEdges.some((edge) => matchKey(edge.left, edge.right) === key);
    matchEdges = exists
      ? matchEdges.filter((edge) => matchKey(edge.left, edge.right) !== key)
      : [...matchEdges, { left, right }].sort((a, b) => a.left - b.left || a.right - b.right);
    matchPresetId = "custom";
    resetMatchSelection();
  }

  function fillMatchEdges() {
    const next = [];
    for (let left = 0; left < matchLeft; left++) {
      for (let right = 0; right < matchRight; right++) next.push({ left, right });
    }
    matchEdges = next;
    matchPresetId = "custom";
    resetMatchSelection();
  }

  function clearMatchEdges() {
    matchEdges = [];
    matchPresetId = "custom";
    resetMatchSelection();
  }

  function selectMatchWitness(witness) {
    matchWitnessKey = witnessKey(witness);
  }

  function handleMatchEdgeKey(event, edge) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    toggleBipartiteEdge(edge.left, edge.right);
  }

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
      <div class="control-group flow-mode-control">
        <span class="control-label">Режим</span>
        <Segmented options={modeOptions} value={mode} onChange={changeMode} label="Режим лаборатории" />
      </div>
      {#if mode === "flow"}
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
      {:else}
        <label class="flow-field flow-preset-control match-preset-control">
          <span class="control-label">Пресет</span>
          <select value={matchPresetId} onchange={(event) => chooseMatchPreset(event.currentTarget.value)}>
            {#each MATCHING_PRESETS as preset}
              <option value={preset.id}>{preset.label}</option>
            {/each}
            <option value="custom">свой граф</option>
          </select>
        </label>
        <div class="control-group">
          <span class="control-label">Доля X</span>
          <Segmented options={matchSizeOptions} value={String(matchLeft)} onChange={setMatchLeft} label="Вершин в доле X" />
        </div>
        <div class="control-group">
          <span class="control-label">Доля Y</span>
          <Segmented options={matchSizeOptions} value={String(matchRight)} onChange={setMatchRight} label="Вершин в доле Y" />
        </div>
      {/if}
    </div>
    {#if mode === "flow"}
      <p class="flow-preset-desc">{presetId === "custom" ? "Своя сеть: 3-8 вершин, пропускные способности 0-999, параллельные рёбра считаются отдельно." : presetById(presetId)?.description}</p>
      <div class={`flow-verdict ${atEnd && result.ok ? "is-ok" : ""}`} role="status">
        {statusText}
        <span class="flow-step-indicator">шаг {step} из {stepCount}</span>
      </div>
    {:else}
      <p class="flow-preset-desc">{matchPresetId === "custom" ? "Свой двудольный граф: доли X и Y по 1-3 вершины; сведение к потоку укладывается в 8 вершин." : matchingPresetById(matchPresetId)?.description}</p>
      <div class={`flow-verdict ${matchResult.ok ? (matchResult.hallHolds ? "is-ok" : "is-warn") : ""}`} role="status">
        {matchStatusText}
        <span class="flow-step-indicator">|X|={matchLeft} · |Y|={matchRight} · |E|={matchEdges.length}</span>
      </div>
    {/if}
  </Panel>

  {#if mode === "flow"}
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
  {:else}
    <div class="flow-work match-work">
      <Panel class="flow-graph-panel match-graph-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Двудольный граф</div>
            <h2>Паросочетание, покрытие и Холл</h2>
          </div>
          <Formula tex={"\\nu(G)=\\tau(G)"} />
        </div>
        <div class="flow-canvas">
          <svg class="flow-svg match-svg" viewBox="0 0 590 320" role="img" aria-label="Двудольный граф с паросочетанием, покрытием Кёнига и свидетелем Холла">
            <text class="match-part-label" x="155" y="28" text-anchor="middle">X</text>
            <text class="match-part-label" x="435" y="28" text-anchor="middle">Y</text>
            {#each matchEdges as edge, index (edge.left + "-" + edge.right)}
              {@const p = matchGeometries[index]}
              {@const key = matchKey(edge.left, edge.right)}
              <g
                class="match-edge-group"
                role="button"
                tabindex="0"
                aria-label={`Ребро ${matchNames.left[edge.left] ?? edge.left} — ${matchNames.right[edge.right] ?? edge.right}: убрать`}
                onclick={() => toggleBipartiteEdge(edge.left, edge.right)}
                onkeydown={(event) => handleMatchEdgeKey(event, edge)}
                onmouseenter={() => (matchHover = key)}
                onmouseleave={() => {
                  if (matchHover === key) matchHover = "";
                }}
                onfocus={() => (matchHover = key)}
                onblur={() => {
                  if (matchHover === key) matchHover = "";
                }}
              >
                {#if witnessEdgeIndexes.has(index)}
                  <line class="match-edge-hall" x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} />
                {/if}
                <line class="match-edge-hit" x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} />
                <line class={matchEdgeClasses[index]} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} />
              </g>
            {/each}
            {#if hoverPair && hoverGeometry && !hoverPair.exists}
              <line class="match-edge-preview" x1={hoverGeometry.x1} y1={hoverGeometry.y1} x2={hoverGeometry.x2} y2={hoverGeometry.y2} />
            {/if}
            {#each leftPoints as [x, y], index (index)}
              <g class={leftNodeClasses[index]}>
                <circle class="match-node-body" cx={x} cy={y} r="22" />
                {#if coverLeftSet.has(index)}
                  <circle class="match-node-cover" cx={x} cy={y} r="28" />
                {/if}
                {#if witnessLeftSet.has(index)}
                  <circle class="match-node-hall" cx={x} cy={y} r="34" />
                {/if}
                <text x={x} y={y + 1} text-anchor="middle" dominant-baseline="middle">{matchNames.left[index] ?? String(index)}</text>
              </g>
            {/each}
            {#each rightPoints as [x, y], index (index)}
              <g class={rightNodeClasses[index]}>
                <circle class="match-node-body" cx={x} cy={y} r="22" />
                {#if coverRightSet.has(index)}
                  <circle class="match-node-cover" cx={x} cy={y} r="28" />
                {/if}
                {#if witnessNeighborSet.has(index)}
                  <circle class="match-node-hall" cx={x} cy={y} r="34" />
                {/if}
                <text x={x} y={y + 1} text-anchor="middle" dominant-baseline="middle">{matchNames.right[index] ?? String(index)}</text>
              </g>
            {/each}
          </svg>
        </div>
        <div class="flow-legend">
          <span><i class="flow-swatch flow-swatch-match"></i>ребро паросочетания</span>
          <span><i class="flow-swatch flow-swatch-reach"></i>чередующийся обход Z</span>
          <span><i class="flow-swatch flow-swatch-cover"></i>покрытие Кёнига</span>
          <span><i class="flow-swatch flow-swatch-hall"></i>свидетель Холла</span>
        </div>
        <div class="flow-current-path">
          {#if hoverPair}
            {matchHoverCaption}
          {:else if matchResult.ok && activeWitness}
            Свидетель Холла: <b>S = {setNames(activeWitness.left, "left")}</b>, <b>N(S) = {setNames(activeWitness.neighbors, "right")}</b>; дефицит <b>{activeWitness.deficiency}</b>.
          {:else if matchResult.ok}
            Для всех S ⊆ X выполнено |N(S)| ≥ |S|: паросочетание покрывает долю X.
          {:else}
            {matchResult.error}
          {/if}
        </div>
      </Panel>

      <div class="flow-side">
        <Panel class="flow-edges-panel match-editor-panel">
          <div class="panel-head">
            <div>
              <div class="eyebrow">Редактор</div>
              <h2>Рёбра X × Y</h2>
            </div>
            <span class="flow-algo-tag">|E| = {matchEdges.length}</span>
          </div>
          <div class="match-matrix-wrap">
            <div class="match-matrix" style={`grid-template-columns: 30px repeat(${matchRight}, minmax(34px, 1fr));`}>
              <span class="match-matrix-corner">X ∖ Y</span>
              {#each matchNames.right as name (name)}
                <span class="match-matrix-head">{name}</span>
              {/each}
              {#each matchNames.left as rowName, rowIndex (rowName)}
                <span class="match-matrix-head">{rowName}</span>
                {#each matchNames.right as colName, colIndex (colName)}
                  {@const key = matchKey(rowIndex, colIndex)}
                  {@const on = matchEdgeSet.has(key)}
                  <button
                    type="button"
                    class={`match-cell${on ? " is-on" : ""}${matchHover === key ? " is-linked" : ""}`}
                    aria-pressed={on}
                    aria-label={`Ребро ${rowName} — ${colName}`}
                    onclick={() => toggleBipartiteEdge(rowIndex, colIndex)}
                    onmouseenter={() => (matchHover = key)}
                    onmouseleave={() => {
                      if (matchHover === key) matchHover = "";
                    }}
                    onfocus={() => (matchHover = key)}
                    onblur={() => {
                      if (matchHover === key) matchHover = "";
                    }}
                  >{on ? "1" : "·"}</button>
                {/each}
              {/each}
            </div>
          </div>
          <div class="flow-edge-actions match-edge-actions">
            <button type="button" onclick={fillMatchEdges}>Заполнить</button>
            <button type="button" onclick={clearMatchEdges}>Очистить</button>
          </div>
          <p class="flow-editor-note">Клетка матрицы или ребро на графе переключает ребро графа.</p>
        </Panel>

        <Panel class="flow-steps-panel">
          <div class="panel-head">
            <div>
              <div class="eyebrow">Сертификат</div>
              <h2>Наибольшее паросочетание</h2>
            </div>
            <span class="flow-algo-tag">|M| = {matchResult.ok ? matchResult.size : 0}</span>
          </div>
          {#if !matchResult.ok}
            <p class="flow-muted">Сначала исправьте граф.</p>
          {:else}
            {#if matchResult.matching.length === 0}
              <p class="flow-muted">Паросочетание пустое: подходящих рёбер нет.</p>
            {:else}
              <div class="match-pairs">
                {#each matchResult.matching as item (item.edge)}
                  <span class="match-chip is-matched">{matchNames.left[item.left]} — {matchNames.right[item.right]}</span>
                {/each}
              </div>
            {/if}
            <p class="match-set-line"><b>X</b>: {matchResult.saturatesLeft ? "покрыта полностью" : "не покрыты " + setNames(matchResult.unmatchedLeft, "left")}</p>
            <p class="match-set-line"><b>Y</b>: {matchResult.saturatesRight ? "покрыта полностью" : "не покрыты " + setNames(matchResult.unmatchedRight, "right")}</p>
            {#if matchResult.perfect}
              <p class="flow-cert-line">Паросочетание совершенное: покрывает все вершины обеих долей.</p>
            {/if}
          {/if}
        </Panel>

        <Panel class="flow-cut-panel">
          <div class="panel-head">
            <div>
              <div class="eyebrow">Двойственность</div>
              <h2>Покрытие Кёнига</h2>
            </div>
          </div>
          {#if !matchResult.ok}
            <p class="flow-muted">Сначала исправьте граф.</p>
          {:else}
            <p class="match-set-line"><b>C = (X ∖ Zₓ) ∪ Zᵧ</b></p>
            <p class="match-set-line"><b>X ∖ Zₓ</b> = {setNames(matchResult.cover.left, "left")}</p>
            <p class="match-set-line"><b>Zᵧ</b> = {setNames(matchResult.cover.right, "right")}</p>
            <div class="match-pairs">
              {#each matchResult.cover.left as index (index)}
                <span class="match-chip is-cover">X: {matchNames.left[index]}</span>
              {/each}
              {#each matchResult.cover.right as index (index)}
                <span class="match-chip is-cover">Y: {matchNames.right[index]}</span>
              {/each}
              {#if matchResult.cover.size === 0}
                <span class="flow-muted">C пусто</span>
              {/if}
            </div>
            <p class="flow-cut-sub">Чередующийся обход из непокрытых вершин X:</p>
            <p class="match-set-line"><b>Zₓ</b> = {setNames(matchResult.reachableLeft, "left")}</p>
            <p class="match-set-line"><b>Zᵧ</b> = {setNames(matchResult.reachableRight, "right")}</p>
            <p class="flow-cert-line">Покрытие проверено: {matchResult.cover.coversAllEdges ? "каждое ребро имеет конец в C" : "есть непокрытое ребро"}. Размер минимален: |C| = ν(G).</p>
            <div class="flow-cut-total">|C| = τ(G) = <b class="flow-cut-value">{matchResult.cover.size}</b> = ν(G) = <b class="flow-max-value">{matchResult.size}</b></div>
          {/if}
        </Panel>

        <Panel class="flow-residual-panel">
          <div class="panel-head">
            <div>
              <div class="eyebrow">Критерий</div>
              <h2>Теорема Холла</h2>
            </div>
            <Formula tex={"|N(S)| \\ge |S|"} />
          </div>
          {#if !matchResult.ok}
            <p class="flow-muted">Сначала исправьте граф.</p>
          {:else if matchResult.hallWitness && activeWitness}
            <p class="match-set-line"><b>S</b> = {setNames(activeWitness.left, "left")}; <b>N(S)</b> = {setNames(activeWitness.neighbors, "right")}</p>
            <p class="match-hall-ineq">|N(S)| = <b>{activeWitness.neighbors.length}</b> &lt; <b>{activeWitness.left.length}</b> = |S|; дефицит δ = <b>{activeWitness.deficiency}</b>.</p>
            <p class="flow-cut-sub">Все дефицитные множества S ⊆ X:</p>
            <div class="match-hall-list">
              {#each matchDeficiencies as witness (witnessKey(witness))}
                <button
                  type="button"
                  class={`match-hall-row${activeWitnessKey === witnessKey(witness) ? " is-active" : ""}`}
                  aria-pressed={activeWitnessKey === witnessKey(witness)}
                  onclick={() => selectMatchWitness(witness)}
                >
                  <span>S = {setNames(witness.left, "left")}</span>
                  <span class="match-hall-meta">
                    {#if witnessKey(witness) === canonicalWitnessKey}
                      <span class="match-hall-tag">Zₓ</span>
                    {/if}
                    |N| = {witness.neighbors.length} &lt; {witness.left.length}
                  </span>
                </button>
              {/each}
            </div>
            <p class="flow-cert-line">
              {#if activeWitnessKey === canonicalWitnessKey}
                S = Zₓ из чередующегося обхода; дефицит |X| - ν(G) = {matchLeft - matchResult.size} максимален.
              {:else}
                Zₓ из обхода равно {setNames(matchResult.hallWitness.left, "left")}; сейчас выбрано другое дефицитное множество.
              {/if}
            </p>
            <p class="flow-cert-line">Условие Холла нарушено: паросочетания, покрывающего X, не существует.</p>
          {:else}
            <p class="match-set-line">Условие Холла выполнено: для всех S ⊆ X выполнено |N(S)| ≥ |S|.</p>
            <p class="flow-cert-line">По теореме Холла паросочетание покрывает всю долю X — это подтверждает поток величины {matchResult.size}.</p>
          {/if}
        </Panel>

        <Panel class="flow-residual-panel match-flow-panel">
          <div class="panel-head">
            <div>
              <div class="eyebrow">Связь с потоком</div>
              <h2>Сведение к сети s → X → Y → t</h2>
            </div>
            <span class="flow-algo-tag">Эдмондс - Карп</span>
          </div>
          {#if !matchResult.ok}
            <p class="flow-muted">Сначала исправьте граф.</p>
          {:else}
            <p class="match-set-line">Все пропускные способности 1; насыщенные рёбра X→Y — рёбра паросочетания.</p>
            <div class="match-flow-grid">
              <span class="match-flow-stat">|f| = <b>{matchResult.flow.maxFlow}</b></span>
              <span class="match-flow-stat">c(A,B) = <b>{matchResult.flow.cut.capacity}</b></span>
              <span class="match-flow-stat">путей: <b>{matchResult.flow.steps.length}</b></span>
            </div>
            <p class="flow-cut-sub">Рёбра минимального разреза сведения:</p>
            <div class="match-pairs">
              {#each matchCutLabels as label (label)}
                <span class="match-chip">{label}</span>
              {/each}
              {#if matchCutLabels.length === 0}
                <span class="flow-muted">∅</span>
              {/if}
            </div>
            <p class="flow-cert-line">Остаточно достижимы: s, Zₓ = {setNames(matchResult.reachableLeft, "left")}, Zᵧ = {setNames(matchResult.reachableRight, "right")}. Ёмкость разреза равна покрытию Кёнига: {matchResult.flow.cut.capacity} = |C|.</p>
          {/if}
        </Panel>
      </div>
    </div>
  {/if}
</div>
