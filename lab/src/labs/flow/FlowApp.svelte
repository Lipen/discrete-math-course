<script>
  import { onMount } from "svelte";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import GraphEditor from "../shared/GraphEditor.svelte";
  import MathText from "../shared/MathText.svelte";
  import Modal from "../shared/Modal.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import StepButtons from "../shared/StepButtons.svelte";
  import StepModeSwitch from "../shared/StepModeSwitch.svelte";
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
    parseCapacity,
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
  let basePresetId = $state(initial.id);
  let flowBendEpoch = $state(0);
  let step = $state(0);
  let stepMode = $state(false);
  let decompIndex = $state(-1);
  let addNotice = $state("");
  let flowPositions = $state.raw({});
  let flowSelectedEdge = $state(null);
  let flowHoverEdge = $state(null);
  let flowHoverNode = $state(null);
  let showResidual = $state(false);
  let flowEdgeEdit = $state(null);
  let capacityIssue = $state(null);
  let capacityDraft = $state(null);

  let matchPresetId = $state(initialMatch.id);
  let baseMatchPresetId = $state(initialMatch.id);
  let matchBendEpoch = $state(0);
  const flowPickerGroups = $derived([
    {
      id: "flow",
      items: FLOW_PRESETS.map((preset) => {
        const result = maxFlow(preset.n, preset.edges);
        return {
          id: preset.id,
          label: preset.label,
          description: preset.description,
          meta: [`${preset.n} вершин`, `${preset.edges.length} рёбер`, `max flow ${result.ok ? result.maxFlow : 0}`],
          preset,
          nodes: flowLayout(preset.n),
        };
      }),
    },
  ]);
  const sideY = (count) => {
    if (count <= 1) return [160];
    return Array.from(
      { length: count },
      (_, index) => Math.round(75 + (index * 170) / (count - 1)),
    );
  };
  const matchPickerGroups = $derived([
    {
      id: "matching",
      items: MATCHING_PRESETS.map((preset) => {
        const result = bipartiteMatching(preset.left, preset.right, preset.edges);
        return {
          id: preset.id,
          label: preset.label,
          description: preset.description,
          meta: [
            `|X| = ${preset.left}`,
            `|Y| = ${preset.right}`,
            `${preset.edges.length} рёбер`,
            `ν = ${result.ok ? result.size : 0}`,
          ],
          preset,
          leftNodes: sideY(preset.left).map((y) => [155, y]),
          rightNodes: sideY(preset.right).map((y) => [435, y]),
        };
      }),
    },
  ]);
  let matchLeft = $state(initialMatch.left);
  let matchRight = $state(initialMatch.right);
  let matchEdges = $state(initialMatch.edges.map((edge) => ({ ...edge })));
  let matchWitnessKey = $state("");
  let matchHover = $state("");

  const names = $derived(vertexNames(n));
  const positions = $derived(flowLayout(n));
  const result = $derived(maxFlow(n, edges));
  const stepCount = $derived(result.steps.length);
  const effectiveStep = $derived(stepMode ? Math.min(step, stepCount) : stepCount);
  const atEnd = $derived(result.ok && effectiveStep === stepCount);
  const currentStep = $derived(effectiveStep > 0 ? result.steps[effectiveStep - 1] : null);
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
  const cutEdges = $derived(new Set(atEnd && result.ok ? result.cut.edges : []));
  const cutLeft = $derived(new Set(atEnd && result.ok ? result.cut.left : []));
  const cutRight = $derived(new Set(atEnd && result.ok ? result.cut.right : []));
  const certificate = $derived(atEnd && result.ok ? cutCertificate(n, edges, result.flows) : null);
  const cutBackEdges = $derived(new Set(atEnd && certificate ? certificate.backward.map((witness) => witness.edge) : []));
  const nOptions = [3, 4, 5, 6, 7, 8].map((value) => ({ id: String(value), label: String(value) }));
  const flowCapacityOptions = [1, 2, 3, 4, 5].map((value) => ({ id: String(value), label: String(value) }));
  const hasCustomFlowPositions = $derived(Object.keys(flowPositions).length > 0);
  const flowBendKey = $derived(`${n}:${edges.map((edge) => `${edge.from}-${edge.to}`).join(",")}:${flowBendEpoch}`);

  const flowGraphNodes = $derived(
    positions.map(([baseX, baseY], index) => {
      const stored = flowPositions[String(index)];
      const isLeft = cutLeft.has(index);
      const isRight = cutRight.has(index);
      const classes = [
        index === 0 ? "is-source" : "",
        index === n - 1 ? "is-sink" : "",
        isLeft ? "is-cut-left" : "",
        isRight ? "is-cut-right" : "",
        showResidual && currentReachable.includes(index) ? "is-reachable" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const rings = [];
      if (showResidual && currentReachable.includes(index)) {
        rings.push({ className: "flow-reach-ring", radius: 30 });
      }
      return {
        id: String(index),
        x: stored?.x ?? baseX,
        y: stored?.y ?? baseY,
        label: nodeLabel(index),
        className: classes,
        subLabel: atEnd && result.ok ? (isLeft ? "A" : "B") : undefined,
        subLabelClass: "flow-cut-side",
        rings,
        ariaLabel: `Вершина ${nodeLabel(index)}${isLeft ? " в доле A разреза" : isRight ? " в доле B разреза" : ""}`,
      };
    }),
  );

  const flowGraphEdges = $derived.by(() => {
    if (showResidual) {
      return currentResidual.map((arc) => {
        const reverse = arc.direction === -1;
        const className = [
          "flow-edge",
          "is-residual",
          reverse ? "is-reverse" : "",
          flowSelectedEdge === arc.edge ? "is-selected" : "",
          flowHoverEdge === arc.edge ? "is-hover" : "",
        ]
          .filter(Boolean)
          .join(" ");
        return {
          id: `res-${arc.edge}-${arc.direction}`,
          from: String(arc.from),
          to: String(arc.to),
          directed: true,
          label: String(arc.residual),
          labelClass: `flow-edge-label is-residual${reverse ? " is-reverse" : ""}`,
          className,
          arrowClass: reverse ? "flow-arrow-head is-residual is-reverse" : "flow-arrow-head is-residual",
          data: {
            "data-edge": arc.edge,
            "data-direction": arc.direction,
            "data-residual": arc.residual,
          },
          ariaLabel: `Остаточная дуга ${nodeLabel(arc.from)} → ${nodeLabel(arc.to)}: запас ${arc.residual}`,
          title: `Остаточный запас ${nodeLabel(arc.from)} → ${nodeLabel(arc.to)}: ${arc.residual}`,
          interactive: true,
        };
      });
    }
    return edges.map((edge, index) => {
      const isCut = cutEdges.has(index);
      const isCutBack = cutBackEdges.has(index);
      const selected = flowSelectedEdge === index;
      const hovered = flowHoverEdge === index;
      const incident = flowHoverNode !== null && (edge.from === flowHoverNode || edge.to === flowHoverNode);
      const flow = currentFlows[index] ?? 0;
      const labelClass = [
        "flow-edge-label",
        isCut ? "is-cut" : "",
        isCutBack ? "is-cut-back" : "",
        pathEdges.has(index) ? "is-path" : "",
        decompEdges.has(index) ? "is-decomp" : "",
        selected ? "is-selected" : "",
      ]
        .filter(Boolean)
        .join(" ");
      return {
        id: `e${index}`,
        from: String(edge.from),
        to: String(edge.to),
        directed: true,
        label: `${flow}/${edge.cap}`,
        labelClass,
        className: [
          "flow-edge",
          pathEdges.has(index) ? "is-path" : "",
          isCut ? "is-cut" : "",
          isCutBack ? "is-cut-back" : "",
          decompEdges.has(index) ? "is-decomp" : "",
          flow > 0 ? "has-flow" : "",
          selected ? "is-selected" : "",
          hovered ? "is-hover" : "",
          incident ? "is-incident" : "",
        ]
          .filter(Boolean)
          .join(" "),
        arrowClass: isCut ? "flow-arrow-head is-cut" : isCutBack ? "flow-arrow-head is-cut-back" : "flow-arrow-head",
        data: { "data-edge": index },
        ariaLabel: `Ребро ${nodeLabel(edge.from)} → ${nodeLabel(edge.to)}: поток ${flow}, пропускная способность ${edge.cap}`,
        title: `${nodeLabel(edge.from)} → ${nodeLabel(edge.to)}: f = ${flow}, c = ${edge.cap}`,
        interactive: true,
      };
    });
  });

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
  const matchNodes = $derived([
    ...leftPoints.map(([x, y], index) => {
      const rings = [];
      if (coverLeftSet.has(index)) rings.push({ className: "match-node-cover", radius: 28 });
      if (witnessLeftSet.has(index)) rings.push({ className: "match-node-hall", radius: 34 });
      return {
        id: `l${index}`,
        x,
        y,
        label: matchNames.left[index] ?? String(index),
        className: leftNodeClasses[index].replace(/^match-node\s*/, ""),
        circleClass: "match-node-body",
        rings,
      };
    }),
    ...rightPoints.map(([x, y], index) => {
      const rings = [];
      if (coverRightSet.has(index)) rings.push({ className: "match-node-cover", radius: 28 });
      if (witnessNeighborSet.has(index)) rings.push({ className: "match-node-hall", radius: 34 });
      return {
        id: `r${index}`,
        x,
        y,
        label: matchNames.right[index] ?? String(index),
        className: rightNodeClasses[index].replace(/^match-node\s*/, ""),
        circleClass: "match-node-body",
        rings,
      };
    }),
  ]);

  const matchGraphEdges = $derived.by(() => {
    const list = matchEdges.map((edge, index) => {
      const key = matchKey(edge.left, edge.right);
      return {
        id: key,
        from: `l${edge.left}`,
        to: `r${edge.right}`,
        className: matchEdgeClasses[index],
        underlayClass: witnessEdgeIndexes.has(index) ? "match-edge-hall" : undefined,
        directed: false,
        curve: 0,
        groupClass: "match-edge-group",
        hitClass: "match-edge-hit",
        ariaLabel: `Ребро ${matchNames.left[edge.left] ?? edge.left} — ${matchNames.right[edge.right] ?? edge.right}: убрать`,
        interactive: true,
      };
    });
    if (hoverPair && !hoverPair.exists) {
      list.push({
        id: "__preview",
        from: `l${hoverPair.left}`,
        to: `r${hoverPair.right}`,
        className: "match-edge-preview",
        directed: false,
        curve: 0,
        interactive: false,
      });
    }
    return list;
  });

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

  function setTex(indices, side) {
    if (indices.length === 0) return String.raw`\varnothing`;
    const names = side === "left" ? matchNames.left : matchNames.right;
    const items = indices.map((index) => names[index] ?? String(index));
    return `\\{${items.join(", ")}\\}`;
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

  function resetMatchSelection() {
    matchWitnessKey = "";
    matchHover = "";
    matchBendEpoch += 1;
  }

  function chooseMatchPreset(id) {
    const preset = matchingPresetById(id);
    if (!preset) return;
    matchPresetId = id;
    baseMatchPresetId = id;
    matchLeft = preset.left;
    matchRight = preset.right;
    matchEdges = preset.edges.map((edge) => ({ ...edge }));
    resetMatchSelection();
  }

  function resetMatchExample() {
    chooseMatchPreset(matchingPresetById(matchPresetId) ? matchPresetId : baseMatchPresetId);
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

  function handleMatchEdgeClick(key) {
    if (key === "__preview") return;
    const [left, right] = key.split("-").map(Number);
    if (!Number.isInteger(left) || !Number.isInteger(right)) return;
    toggleBipartiteEdge(left, right);
  }

  function resetFlowSelection() {
    flowSelectedEdge = null;
    flowHoverEdge = null;
    flowHoverNode = null;
    flowEdgeEdit = null;
    capacityIssue = null;
    capacityDraft = null;
  }

  function handleWindowPointerDown(event) {
    if (mode !== "flow") return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (
      target.closest(".flow-graph-panel") ||
      target.closest(".flow-edges-panel") ||
      target.closest(".modal-panel") ||
      target.closest(".modal-backdrop")
    ) {
      return;
    }
    resetFlowSelection();
  }

  function focusAndSelect(node) {
    requestAnimationFrame(() => {
      node.focus?.();
      node.select?.();
    });
  }

  function openFlowEdgeEdit(id) {
    const index = flowEdgeIndexFromId(id);
    if (index === null) return;
    flowSelectedEdge = index;
    capacityIssue = null;
    flowEdgeEdit = { index, cap: String(edges[index].cap), error: "" };
  }

  function saveFlowEdgeEdit() {
    if (!flowEdgeEdit) return;
    const index = flowEdgeEdit.index;
    if (!edges[index]) {
      flowEdgeEdit = null;
      return;
    }
    const parsed = parseCapacity(flowEdgeEdit.cap);
    if (!parsed.ok) {
      flowEdgeEdit.error = parsed.error;
      return;
    }
    flowEdgeEdit = null;
    if (edges[index].cap === parsed.cap) {
      flowSelectedEdge = index;
      return;
    }
    updateEdge(index, { cap: parsed.cap });
    flowSelectedEdge = index;
  }

  function updateFlowPositions(next) {
    const mapped = {};
    for (const node of next) mapped[String(node.id)] = { x: node.x, y: node.y };
    flowPositions = mapped;
  }

  function flowEdgeIndexFromId(id) {
    if (!id) return null;
    let raw = id;
    if (id.startsWith("res-")) raw = id.split("-")[1];
    else if (id.startsWith("e")) raw = id.slice(1);
    const index = Number(raw);
    return Number.isInteger(index) && index >= 0 && index < edges.length ? index : null;
  }

  function handleFlowEdgeClick(id) {
    const index = flowEdgeIndexFromId(id);
    if (index === null) return;
    flowSelectedEdge = flowSelectedEdge === index ? null : index;
  }

  function handleFlowEdgeHover(id) {
    flowHoverEdge = id ? flowEdgeIndexFromId(id) : null;
  }

  function handleFlowNodeHover(id) {
    flowHoverNode = id === null ? null : Number(id);
  }

  function addFlowEdgeBetween(from, to, cap) {
    if (!Number.isInteger(from) || !Number.isInteger(to) || from === to) {
      addNotice = "Петля в сети потока не нужна: выберите две разные вершины.";
      return;
    }
    const clamped = Math.max(1, Math.min(999, Number.isFinite(cap) ? Math.round(cap) : 1));
    edges = [...edges, { from, to, cap: clamped }];
    presetId = "custom";
    resetStep();
    resetFlowSelection();
    addNotice = "";
  }

  function resetStep() {
    step = 0;
    decompIndex = -1;
    addNotice = "";
  }

  function setStepMode(mode) {
    stepMode = mode === "steps";
    step = 0;
    decompIndex = -1;
  }

  function goToStep(value) {
    stepMode = true;
    step = value;
    decompIndex = -1;
  }

  function resetFlowLayout() {
    flowPositions = {};
    flowBendEpoch += 1;
    resetFlowSelection();
  }

  function choosePreset(id) {
    const preset = presetById(id);
    if (!preset) return;
    presetId = id;
    basePresetId = id;
    n = preset.n;
    edges = preset.edges.map((edge) => ({ ...edge }));
    showResidual = false;
    resetFlowLayout();
    resetStep();
  }

  function resetFlowExample() {
    choosePreset(presetById(presetId) ? presetId : basePresetId);
  }

  function applyChallengeScenario() {
    changeMode("flow");
    choosePreset("trace");
  }

  function setN(value) {
    const next = Number(value);
    n = next;
    edges = edges.filter((edge) => edge.from < next && edge.to < next);
    presetId = "custom";
    resetFlowLayout();
    resetStep();
  }

  function updateEdge(index, patch) {
    edges = edges.map((edge, row) => (row === index ? { ...edge, ...patch } : edge));
    presetId = "custom";
    resetFlowSelection();
    resetStep();
  }

  function setCapacity(index, value) {
    const parsed = parseCapacity(value);
    if (!parsed.ok) {
      capacityIssue = { index, message: `Ребро ${index + 1}: ${parsed.error}` };
      capacityDraft = { index, raw: value };
      return;
    }
    capacityIssue = null;
    capacityDraft = null;
    if (!edges[index] || edges[index].cap === parsed.cap) return;
    updateEdge(index, { cap: parsed.cap });
  }

  function setEdgeEndpoint(index, field, value) {
    updateEdge(index, { [field]: Number(value) });
  }

  function removeEdge(index) {
    edges = edges.filter((_, row) => row !== index);
    presetId = "custom";
    resetFlowSelection();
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
    resetFlowSelection();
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
    if (effectiveStep === 0) {
      return stepMode
        ? `Сеть готова. Шаг 0 из ${stepCount}: нажмите «Следующий шаг», чтобы пройти увеличивающие пути; длина потока 0.`
        : `Сеть готова. Включите «По шагам», чтобы пройти увеличивающие пути: длина потока 0.`;
    }
    return `Шаг ${effectiveStep} из ${stepCount}: поток увеличился на ${currentStep?.bottleneck ?? 0}, величина ${currentValue}.`;
  });
</script>

<svelte:window onpointerdown={handleWindowPointerDown} />

<div class="flow-app">
  <Panel class="flow-controls-panel">
    <div class="controls flow-controls">
      <div class="control-group flow-mode-control">
        <span class="control-label">Режим</span>
        <Segmented options={modeOptions} value={mode} onChange={changeMode} label="Режим лаборатории" />
      </div>
      {#if mode === "flow"}
        <PresetPicker
          label="Пресет"
          className="flow-field flow-preset-control"
          value={presetId}
          groups={flowPickerGroups}
          customLabel="Своя сеть"
          modalEyebrow="примеры"
          modalTitle="Выбрать пример сети"
          modalDescription="Готовые сети с разной структурой, разрезами и числом увеличивающих путей."
          footerNote="Выбор пресета заменит текущую сеть, раскладку и шаги."
          customFooterNote="Сейчас выбрана своя сеть; выбор пресета заменит её."
          onChoose={choosePreset}
          onReset={resetFlowExample}
        >
          {#snippet preview(item)}
            <svg class="flow-preset-preview" viewBox="0 0 590 320">
              {#each item.preset.edges as edge}
                {@const from = item.nodes[edge.from]}
                {@const to = item.nodes[edge.to]}
                {#if from && to}
                  <line class="pv-edge" x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />
                {/if}
              {/each}
              {#each item.nodes as point, index}
                <circle
                  class="pv-node"
                  class:pv-source={index === 0}
                  class:pv-sink={index === item.preset.n - 1}
                  cx={point[0]}
                  cy={point[1]}
                  r="24"
                />
              {/each}
            </svg>
          {/snippet}
        </PresetPicker>
        <div class="control-group">
          <span class="control-label">Вершин</span>
          <Segmented options={nOptions} value={String(n)} onChange={setN} label="Число вершин" />
        </div>
      {:else}
        <PresetPicker
          label="Пресет"
          className="flow-field flow-preset-control match-preset-control"
          value={matchPresetId}
          groups={matchPickerGroups}
          customLabel="Свой граф"
          modalEyebrow="примеры"
          modalTitle="Выбрать двудольный граф"
          modalDescription="Готовые двудольные графы: совершенное паросочетание, дефицит Холла и цикл."
          footerNote="Выбор пресета заменит текущий двудольный граф и паросочетание."
          customFooterNote="Сейчас выбран свой граф; выбор пресета заменит его."
          onChoose={chooseMatchPreset}
          onReset={resetMatchExample}
        >
          {#snippet preview(item)}
            <svg class="flow-preset-preview" viewBox="0 0 590 320">
              {#each item.preset.edges as edge}
                {@const from = item.leftNodes[edge.left]}
                {@const to = item.rightNodes[edge.right]}
                {#if from && to}
                  <line class="pv-edge" x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} />
                {/if}
              {/each}
              {#each item.leftNodes as point}
                <circle class="pv-node pv-left" cx={point[0]} cy={point[1]} r="24" />
              {/each}
              {#each item.rightNodes as point}
                <circle class="pv-node pv-right" cx={point[0]} cy={point[1]} r="24" />
              {/each}
            </svg>
          {/snippet}
        </PresetPicker>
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
    <Panel
      class="flow-graph-panel"
      help={{
        title: "Граф потока и остаточная сеть",
        summary: "Максимальный поток и минимальный разрез показаны сразу; детали - по шагам.",
        details: [
          "Толщина и подпись на дуге показывают текущий поток и пропускную способность.",
          "В режиме «Результат» подсвечены максимальный поток и минимальный разрез.",
          "Режим «По шагам» разбирает увеличивающие пути: Назад, Следующий шаг, В конец.",
          "Переключатель остаточной сети показывает дуги с остаточным запасом и достижимую из s часть.",
        ],
      }}
    >
      <div class="panel-head">
        <div>
          <div class="eyebrow">Сеть</div>
          <h2>Поток и остаточные пути</h2>
        </div>
        <Formula tex={"c = \\sum_{e \\in \\delta^+(A)} c(e)"} />
      </div>
      <div class="flow-graph-steps">
        <div class="flow-step-mode">
          <StepModeSwitch {stepMode} onChange={setStepMode} />
        </div>
        {#if stepMode}
          <StepButtons
            className="flow-step-buttons"
            items={[
              { label: "Назад", onClick: prevStep, disabled: step === 0 },
              {
                label: "Следующий шаг",
                className: "flow-step-next",
                onClick: nextStep,
                disabled: !result.ok || step >= stepCount,
              },
              { label: "В конец", onClick: runAll, disabled: !result.ok || step >= stepCount },
              { label: "Сброс", onClick: resetStep, disabled: step === 0 },
            ]}
          />
        {/if}
        <span class="flow-step-indicator">
          {stepMode ? `шаг ${effectiveStep} из ${stepCount}` : `итог: поток ${result.ok ? result.maxFlow : 0}`}
        </span>
      </div>
      <div class="flow-canvas">
        <GraphEditor
          nodes={flowGraphNodes}
          edges={flowGraphEdges}
          width={590}
          height={320}
          nodeRadius={24}
          nodeClass="flow-node"
          labelClass="flow-node-label"
          subLabelClass="flow-cut-side"
          edgePadding={4}
          singleEdgeCurve={0}
          svgClass="flow-svg"
          layoutEnabled={true}
          allowAddNodes={false}
          allowConnect={true}
          draggable={true}
          edgeDraggable={true}
          edgeOptions={flowCapacityOptions}
          edgeModalTitle="Новое ребро сети"
          edgeModalDescription="Выберите начальную пропускную способность; потом её можно изменить в редакторе."
          svgAriaLabel="Ориентированная сеть с потоком и пропускными способностями"
          onNodesChange={updateFlowPositions}
          onCreateEdge={(from, to, option) => addFlowEdgeBetween(Number(from), Number(to), Number(option))}
          onEdgeClick={handleFlowEdgeClick}
          onEdgeHover={handleFlowEdgeHover}
          onNodeHover={handleFlowNodeHover}
          onEdgeDoubleClick={(id) => openFlowEdgeEdit(id)}
          onBackgroundClick={resetFlowSelection}
          bendResetKey={flowBendKey}
        />
      </div>
      <div class="flow-graph-tools">
        <button
          type="button"
          class={`flow-tool-toggle${showResidual ? " is-active" : ""}`}
          aria-pressed={showResidual}
          onclick={() => {
            showResidual = !showResidual;
            resetFlowSelection();
          }}
        >
          {showResidual ? "Показать поток f/c" : "Остаточная сеть"}
        </button>
        {#if hasCustomFlowPositions}
          <button type="button" class="flow-tool-button" onclick={resetFlowLayout}>
            Сбросить вершины
          </button>
        {/if}
        <span class="flow-tool-note">
          {showResidual
            ? "На графе остаточные дуги с запасом; обведённые вершины достижимы из s."
            : "Вершины и рёбра можно перетаскивать; двойной клик по ребру меняет пропускную способность; «соединить» добавляет ребро."}
        </span>
      </div>
      <div class="flow-legend">
        {#if showResidual}
          <span><i class="flow-swatch flow-swatch-residual"></i>остаточная дуга вперёд</span>
          <span><i class="flow-swatch flow-swatch-residual is-reverse"></i>обратная дуга: можно уменьшить поток</span>
          <span><i class="flow-swatch flow-swatch-reach"></i>вершина достижима из s</span>
        {:else}
          <span><i class="flow-swatch flow-swatch-edge"></i>f / c</span>
          <span><i class="flow-swatch flow-swatch-path"></i>текущий путь</span>
          <span><i class="flow-swatch flow-swatch-cut"></i>ребро разреза A → B</span>
          {#if cutBackEdges.size > 0}
            <span><i class="flow-swatch flow-swatch-cut-back"></i>обратное ребро B → A</span>
          {/if}
          <span><i class="flow-swatch flow-swatch-decomp"></i>путь разложения</span>
        {/if}
      </div>
      <div class="flow-current-path">
        {#if showResidual}
          Остаточная сеть для шага {effectiveStep}: дуги подписаны остаточным запасом; достижимые из s вершины обведены.
          {#if result.ok && !sinkReachable}
            Вершина t недостижима — перед вами разрез A / B.
          {/if}
        {:else if currentStep}
          Путь: <b>{pathText(currentStep.path)}</b>, пропущено Δ = <b>{currentStep.bottleneck}</b>.
        {:else}
          Текущий поток нулевой; нажмите «Следующий шаг», чтобы найти увеличивающий путь.
        {/if}
      </div>
      {#if flowSelectedEdge !== null && edges[flowSelectedEdge]}
        {@const selectedEdge = edges[flowSelectedEdge]}
        {@const selectedFlow = currentFlows[flowSelectedEdge] ?? 0}
        <div class="flow-selected-edge">
          Выбрано ребро <b>{nodeLabel(selectedEdge.from)} → {nodeLabel(selectedEdge.to)}</b>: поток <b>{selectedFlow}</b> /
          <b>{selectedEdge.cap}</b>; остаток <b>{selectedEdge.cap - selectedFlow}</b>.
        </div>
      {/if}
      {#if atEnd && result.ok && certificate && !showResidual}
        <div class="flow-cut-graph-note">
          Разрез на графе: <b>A</b> — синие вершины с подписью A, <b>B</b> — янтарные с подписью B; рёбра A → B красные
          и насыщены, рёбра B → A пунктирные с нулевым потоком.
        </div>
      {/if}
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
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (строка — контейнер полей; выбор дублируется focusin и клавиатурной навигацией по полям) -->
            <div
              class={`flow-edge-row${flowSelectedEdge === index ? " is-selected" : ""}${flowHoverEdge === index ? " is-hover" : ""}`}
              onmouseenter={() => (flowHoverEdge = index)}
              onmouseleave={() => {
                if (flowHoverEdge === index) flowHoverEdge = null;
              }}
              onclick={(event) => {
                const target = event.target;
                if (target instanceof Element && target.closest("button, select, input")) return;
                flowSelectedEdge = index;
              }}
              onfocusin={() => (flowSelectedEdge = index)}
              onfocusout={(event) => {
                const next = event.relatedTarget;
                if (next instanceof Node && event.currentTarget.contains(next)) return;
                if (flowSelectedEdge === index) flowSelectedEdge = null;
              }}
            >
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
              <input
                class="flow-edge-cap"
                type="number"
                min="0"
                max="999"
                step="1"
                aria-label={`Пропускная способность ребра ${index + 1}`}
                aria-invalid={capacityIssue?.index === index ? "true" : undefined}
                aria-describedby={capacityIssue?.index === index ? "flow-capacity-error" : undefined}
                value={capacityDraft?.index === index ? capacityDraft.raw : edge.cap}
                oninput={(event) => setCapacity(index, event.currentTarget.value)}
              />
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
        {#if capacityIssue}
          <div class="flow-error" id="flow-capacity-error" role="alert">{capacityIssue.message}</div>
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
              <button type="button" class={`flow-step-row${effectiveStep === index + 1 ? " is-current" : ""}`} onclick={() => goToStep(index + 1)}>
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
            <Formula tex={String.raw`c(A, B) = `} />{" "}<b class="flow-cut-value">{certificate.capacity}</b><Formula tex={String.raw` = |f| = `} />{" "}<b class="flow-max-value">{certificate.flowOnCut}</b>
          </div>
          <p class="flow-cert-line">
            {certificate.tight
              ? `Сертификат сходится: все рёбра A→B насыщены (${certificate.forward.length}), все обратные B→A пусты (${certificate.backward.length}).`
              : "Сертификат не сходится: проверьте поток и разрез."}
          </p>
          <div class="flow-verdict is-ok">Max-flow = min-cut: пропускная способность разреза совпадает с потоком.</div>
          <p class="flow-cut-guide">
            На графе: <b>A</b> — синие вершины с подписью A, <b>B</b> — янтарные с подписью B. Прямые рёбра A → B
            выделены красным и насыщены, обратные B → A — янтарным пунктиром и несут нулевой поток. Включите
            «Остаточная сеть», чтобы увидеть, почему из A невозможно добраться до t.
          </p>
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
          {#snippet matchBackdrop()}
            <text class="match-part-label" x="155" y="28" text-anchor="middle">X</text>
            <text class="match-part-label" x="435" y="28" text-anchor="middle">Y</text>
          {/snippet}
          <GraphEditor
            nodes={matchNodes}
            edges={matchGraphEdges}
            width={590}
            height={320}
            nodeRadius={22}
            nodeClass="match-node"
            edgePadding={5}
            svgClass="flow-svg match-svg"
            layoutEnabled={false}
            allowAddNodes={false}
            allowConnect={false}
            draggable={false}
            backdrop={matchBackdrop}
            svgAriaLabel="Двудольный граф с паросочетанием, покрытием Кёнига и свидетелем Холла"
            bendResetKey={`${matchPresetId}:${matchBendEpoch}`}
            onEdgeClick={(id) => handleMatchEdgeClick(id)}
            onEdgeHover={(id) => {
              matchHover = id ?? "";
            }}
          />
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
            <MathText text={`Свидетель Холла: $S = ${setTex(activeWitness.left, "left")}$, $N(S) = ${setTex(activeWitness.neighbors, "right")}$; дефицит $\\delta = ${activeWitness.deficiency}$.`} />
          {:else if matchResult.ok}
            <MathText text={String.raw`Для всех $S \subseteq X$ выполнено $|N(S)| \ge |S|$: паросочетание покрывает долю $X$.`} />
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
              <h2>Рёбра <Formula tex={String.raw`X \times Y`} /></h2>
            </div>
            <span class="flow-algo-tag">|E| = {matchEdges.length}</span>
          </div>
          <div class="match-matrix-wrap">
            <div class="match-matrix" style={`grid-template-columns: 30px repeat(${matchRight}, minmax(34px, 1fr));`}>
              <span class="match-matrix-corner"><Formula tex={String.raw`X \setminus Y`} /></span>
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
            <p class="match-set-line"><MathText text={String.raw`$C = (X \setminus Z_x) \cup Z_y$`} /></p>
            <p class="match-set-line"><MathText text={`$X \\setminus Z_x = ${setTex(matchResult.cover.left, "left")}$`} /></p>
            <p class="match-set-line"><MathText text={`$Z_y = ${setTex(matchResult.cover.right, "right")}$`} /></p>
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
            <p class="match-set-line"><MathText text={`$Z_x = ${setTex(matchResult.reachableLeft, "left")}$`} /></p>
            <p class="match-set-line"><MathText text={`$Z_y = ${setTex(matchResult.reachableRight, "right")}$`} /></p>
            <p class="flow-cert-line">Покрытие проверено: {matchResult.cover.coversAllEdges ? "каждое ребро имеет конец в C" : "есть непокрытое ребро"}. Размер минимален: <MathText text={String.raw`$|C| = \nu(G)$`} />.</p>
            <div class="flow-cut-total"><Formula tex={String.raw`|C| = \tau(G) = `} />{" "}<b class="flow-cut-value">{matchResult.cover.size}</b><Formula tex={String.raw` = \nu(G) = `} />{" "}<b class="flow-max-value">{matchResult.size}</b></div>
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
            <p class="match-set-line"><MathText text={`$S = ${setTex(activeWitness.left, "left")}$; $N(S) = ${setTex(activeWitness.neighbors, "right")}$`} /></p>
            <p class="match-hall-ineq"><Formula tex={String.raw`|N(S)|`} /> = <b>{activeWitness.neighbors.length}</b> &lt; <b>{activeWitness.left.length}</b> = <Formula tex={String.raw`|S|`} />; <MathText text={String.raw`дефицит $\delta$ = `} /><b>{activeWitness.deficiency}</b>.</p>
            <p class="flow-cut-sub"><MathText text={String.raw`Все дефицитные множества $S \subseteq X$:`} /></p>
            <div class="match-hall-list">
              {#each matchDeficiencies as witness (witnessKey(witness))}
                <button
                  type="button"
                  class={`match-hall-row${activeWitnessKey === witnessKey(witness) ? " is-active" : ""}`}
                  aria-pressed={activeWitnessKey === witnessKey(witness)}
                  onclick={() => selectMatchWitness(witness)}
                >
                  <span><MathText text={`$S = ${setTex(witness.left, "left")}$`} /></span>
                  <span class="match-hall-meta">
                    {#if witnessKey(witness) === canonicalWitnessKey}
                      <span class="match-hall-tag"><Formula tex={String.raw`Z_x`} /></span>
                    {/if}
                    <MathText text={`$|N| = ${witness.neighbors.length} < ${witness.left.length}$`} />
                  </span>
                </button>
              {/each}
            </div>
            <p class="flow-cert-line">
              {#if activeWitnessKey === canonicalWitnessKey}
                <MathText text={`$S = Z_x$ из чередующегося обхода; дефицит $|X| - \\nu(G) = ${matchLeft - matchResult.size}$ максимален.`} />
              {:else}
                <MathText text={`$Z_x$ из обхода равно $${setTex(matchResult.hallWitness.left, "left")}$; сейчас выбрано другое дефицитное множество.`} />
              {/if}
            </p>
            <p class="flow-cert-line">Условие Холла нарушено: паросочетания, покрывающего X, не существует.</p>
          {:else}
            <p class="match-set-line"><MathText text={String.raw`Условие Холла выполнено: для всех $S \subseteq X$ выполнено $|N(S)| \ge |S|$.`} /></p>
            <p class="flow-cert-line">По теореме Холла паросочетание покрывает всю долю X — это подтверждает поток величины {matchResult.size}.</p>
          {/if}
        </Panel>

        <Panel class="flow-residual-panel match-flow-panel">
          <div class="panel-head">
            <div>
              <div class="eyebrow">Связь с потоком</div>
              <h2><MathText text={String.raw`Сведение к сети $s \to X \to Y \to t$`} /></h2>
            </div>
            <span class="flow-algo-tag">Эдмондс - Карп</span>
          </div>
          {#if !matchResult.ok}
            <p class="flow-muted">Сначала исправьте граф.</p>
          {:else}
            <p class="match-set-line"><MathText text={String.raw`Все пропускные способности 1; насыщенные рёбра $X \to Y$ — рёбра паросочетания.`} /></p>
            <div class="match-flow-grid">
              <span class="match-flow-stat"><Formula tex={String.raw`|f|`} /> = <b>{matchResult.flow.maxFlow}</b></span>
              <span class="match-flow-stat"><Formula tex={String.raw`c(A, B)`} /> = <b>{matchResult.flow.cut.capacity}</b></span>
              <span class="match-flow-stat">путей: <b>{matchResult.flow.steps.length}</b></span>
            </div>
            <p class="flow-cut-sub">Рёбра минимального разреза сведения:</p>
            <div class="match-pairs">
              {#each matchCutLabels as label (label)}
                <span class="match-chip">{label}</span>
              {/each}
              {#if matchCutLabels.length === 0}
                <span class="flow-muted"><Formula tex={String.raw`\varnothing`} /></span>
              {/if}
            </div>
            <p class="flow-cert-line">Остаточно достижимы: <MathText text={`$s$, $Z_x = ${setTex(matchResult.reachableLeft, "left")}$, $Z_y = ${setTex(matchResult.reachableRight, "right")}$. Ёмкость разреза равна покрытию Кёнига: $${matchResult.flow.cut.capacity} = |C|$.`} /></p>
          {/if}
        </Panel>
      </div>
    </div>
  {/if}
  {#if mode === "flow"}
    <ChallengeCard
      title="Величина максимального потока"
      prompt="В сети с вершинами s, a, b, t заданы пропускные способности дуг. Найдите максимальный поток из s в t. Введите целое число."
      formulas={["s \\to a: 3,\\quad s \\to b: 2,\\quad a \\to b: 1", "a \\to t: 2,\\quad b \\to t: 3"]}
      inputLabel="Максимальный поток"
      placeholder="число"
      accepted={["5", "пять"]}
      hint={"По теореме Форда — Фалкерсона $|f| = c(A,B)$: найдите разрез, который ограничивает поток сверху, и постройте поток той же величины."}
      explanation={"Поток 5: по 2 единицы идут через $s \\to a \\to t$ и $s \\to b \\to t$, ещё 1 — через $s \\to a \\to b \\to t$. Разрез $\\{s,a,b\\} \\to \\{t\\}$ имеет ёмкость $a\\to t + b\\to t = 2 + 3 = 5$, поэтому большего потока нет."}
      applyLabel="Показать сеть на стенде"
      onApply={applyChallengeScenario}
      help={{
        title: "Максимальный поток и минимальный разрез",
        summary: "По теореме Форда — Фалкерсона величина максимального потока равна ёмкости минимального разреза.",
        details: [
          "Сумма потоков по рёбрам, выходящим из s, не больше 5.",
          "Разрез {s,a,b} | {t} пропускает только рёбра a→t и b→t с суммарной ёмкостью 5.",
          "Кнопка на стенде выберет сеть с тремя увеличивающими путями и покажет разложение потока.",
        ],
      }}
    />
  {/if}
  {#if flowEdgeEdit && edges[flowEdgeEdit.index]}
    {@const editEdge = edges[flowEdgeEdit.index]}
    <Modal
      eyebrow="Ребро сети"
      title={`${nodeLabel(editEdge.from)} → ${nodeLabel(editEdge.to)}`}
      description={`Поток f = ${currentFlows[flowEdgeEdit.index] ?? 0}. Изменение c сбрасывает проход алгоритма.`}
      onClose={() => (flowEdgeEdit = null)}
    >
      <label class="graph-edit-field">
        <span>Пропускная способность c</span>
        <input
          type="number"
          min="0"
          max="999"
          step="1"
          value={flowEdgeEdit.cap}
          aria-invalid={flowEdgeEdit.error ? "true" : undefined}
          aria-describedby={flowEdgeEdit.error ? "flow-edit-error" : undefined}
          use:focusAndSelect
          oninput={(event) => {
            flowEdgeEdit.cap = event.currentTarget.value;
            flowEdgeEdit.error = "";
          }}
          onkeydown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              saveFlowEdgeEdit();
            }
          }}
        />
      </label>
      {#if flowEdgeEdit.error}
        <p class="flow-error" id="flow-edit-error" role="alert">{flowEdgeEdit.error}</p>
      {/if}
      {#snippet footer()}
        <button type="button" onclick={() => (flowEdgeEdit = null)}>Отмена</button>
        <button type="button" class="active" onclick={saveFlowEdgeEdit}>Сохранить</button>
      {/snippet}
    </Modal>
  {/if}
</div>
