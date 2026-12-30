<script>
  import { onDestroy } from "svelte";
  import { getMotion } from "../../core/motion";
  import Modal from "./Modal.svelte";
  import { circularLayout, forceLayout } from "./graph-layout";

  let {
    nodes = [],
    edges = [],
    width = 600,
    height = 300,
    nodeRadius = 27,
    nodeClass = "",
    edgeClass = "",
    labelClass = "",
    edgeLabelClass = "",
    subLabelClass = "",
    startArrowClass = "",
    startLabelClass = "",
    startNodeId = null,
    currentNodeId = null,
    activeEdgeId = null,
    edgeOptions = [{ id: "edge", label: "ребро" }],
    edgeModalTitle = "Новое ребро",
    edgeModalDescription = "Выберите параметр ребра.",
    allowAddNodes = true,
    allowConnect = true,
    draggable = true,
    layoutEnabled = true,
    edgePadding = 0,
    singleEdgeCurve = 0.7,
    arrowClass = "",
    svgClass = "",
    backdrop = null,
    svgAriaLabel = "Редактор графа",
    onNodesChange = null,
    onAddNode = () => {},
    onCreateEdge = () => {},
    onNodeDelete = null,
    onEdgeDelete = null,
    onNodeHover = null,
    onNodeClick = null,
    onEdgeHover = null,
    onEdgeClick = null,
    onEdgeDoubleClick = null,
    onEdgeLabelChange = null,
    onBackgroundClick = null,
    edgeDraggable = false,
    bendResetKey = null,
    edgeEditTitle = "Редактировать ребро",
    edgeEditDescription = "Измените подпись ребра.",
    edgeEditField = "Текст на ребре",
  } = $props();

  const markerId = "graph-arrow-" + Math.random().toString(36).slice(2, 8);
  let svgEl = $state(null);
  let layoutMode = $state("manual");
  let connectMode = $state(false);
  let connectAnchor = $state(null);
  let dragging = $state(null);
  let edgeDraft = $state(null);
  let nodeHoverPointer = $state(null);
  let nodeHoverFocus = $state(null);
  let edgeHoverPointer = $state(null);
  let edgeHoverFocus = $state(null);
  let edgeBends = $state.raw({});
  let edgeEdit = $state(null);
  let reportedNodeHover = null;
  let reportedEdgeHover = null;
  let suppressEdgeClickId = null;
  let dragCleanup = null;
  const bendFrames = new Map();
  let lastBendResetKey = null;

  const nodeById = $derived(new Map(nodes.map((node) => [node.id, node])));
  const draftFrom = $derived(dragging?.kind === "connect" ? (nodeById.get(dragging.from) ?? null) : null);
  const startNode = $derived(startNodeId === null ? null : (nodeById.get(startNodeId) ?? null));
  const canDrag = $derived(Boolean(draggable && onNodesChange));
  const canActivate = $derived(Boolean(canDrag || allowConnect || onNodeClick));
  const interactiveNodes = $derived(Boolean(canActivate || onNodeHover));
  const activeNodeHover = $derived.by(() => {
    const id = nodeHoverPointer ?? nodeHoverFocus;
    return id !== null && nodes.some((node) => node.id === id) ? id : null;
  });
  const activeEdgeHover = $derived.by(() => {
    const id = edgeHoverPointer ?? edgeHoverFocus;
    return id !== null && edges.some((edge) => edge.id === id && edge.interactive !== false) ? id : null;
  });
  const edgeHitInteractive = $derived(Boolean(onEdgeClick || onEdgeDoubleClick || onEdgeLabelChange || onEdgeDelete));
  const edgeDragEnabled = $derived(Boolean(edgeDraggable));

  $effect(() => {
    if (bendResetKey !== lastBendResetKey) {
      lastBendResetKey = bendResetKey;
      cancelAllBendAnimations();
      edgeBends = {};
    }
  });

  $effect(() => {
    if (activeNodeHover !== reportedNodeHover) {
      reportedNodeHover = activeNodeHover;
      onNodeHover?.(activeNodeHover);
    }
  });
  $effect(() => {
    if (activeEdgeHover !== reportedEdgeHover) {
      reportedEdgeHover = activeEdgeHover;
      onEdgeHover?.(activeEdgeHover);
    }
  });
  const arrowClasses = $derived.by(() => {
    const map = new Map([["", `${markerId}-0`]]);
    for (const edge of edges) {
      const cls = String(edge.arrowClass ?? arrowClass ?? "");
      if (!map.has(cls)) map.set(cls, `${markerId}-${map.size}`);
    }
    return map;
  });
  const defaultMarker = $derived(arrowClasses.get("") ?? `${markerId}-0`);
  function markerFor(edge) {
    const cls = String(edge.arrowClass ?? arrowClass ?? "");
    return `url(#${arrowClasses.get(cls) ?? defaultMarker})`;
  }

  const edgeCurves = $derived.by(() => {
    const result = new Map();
    const groups = new Map();
    for (const edge of edges) {
      if (typeof edge.curve === "number") {
        result.set(edge.id, edge.curve);
        continue;
      }
      const key = edge.from < edge.to ? `${edge.from}\u0000${edge.to}` : `${edge.to}\u0000${edge.from}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(edge);
    }
    for (const group of groups.values()) {
      group.forEach((edge, index) => {
        const canonical =
          group.length === 1
            ? singleEdgeCurve
            : group.length === 2
              ? (index === 0 ? -1.2 : 1.2)
              : (index - (group.length - 1) / 2) * 1.4;
        // Normal flips for a reversed edge; use canonical orientation so opposite edges land on opposite sides.
        const orientation = String(edge.from) <= String(edge.to) ? 1 : -1;
        result.set(edge.id, canonical * orientation);
      });
    }
    return result;
  });

  function edgeGeometry(edge, curve, bend = { x: 0, y: 0 }) {
    const bx = bend.x ?? 0;
    const by = bend.y ?? 0;
    if (typeof edge.path === "string") {
      const from = nodeById.get(edge.from);
      const to = nodeById.get(edge.to);
      const point =
        edge.labelPoint ??
        (from && to ? { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 } : { x: 0, y: 0 });
      return { d: edge.path, labelX: point.x + bx, labelY: point.y + by };
    }
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    if (!from || !to) return null;
    if (edge.from === edge.to) {
      const yBase = from.y - nodeRadius + 1;
      return {
        d: `M ${from.x - 10} ${yBase} C ${from.x - 48 + bx * 2} ${yBase - 50 + by * 2}, ${from.x + 48 + bx * 2} ${yBase - 50 + by * 2}, ${from.x + 10} ${yBase}`,
        labelX: from.x + bx,
        labelY: from.y - nodeRadius - 39 + by,
      };
    }
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const pad = nodeRadius + Math.max(0, edgePadding);
    const sx = from.x + ux * pad;
    const sy = from.y + uy * pad;
    const ex = to.x - ux * pad;
    const ey = to.y - uy * pad;
    const curveValue = curve ?? 0.7;
    const cx = (from.x + to.x) / 2 + (-dy / length) * 15 * curveValue + bx * 2;
    const cy = (from.y + to.y) / 2 + (dx / length) * 15 * curveValue + by * 2;
    const orientation = String(edge.from) <= String(edge.to) ? 1 : -1;
    const labelShift = curveValue === 0 ? 9 * orientation : 13 * curveValue;
    return {
      d: `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`,
      labelX: (from.x + to.x) / 2 + (-dy / length) * labelShift + bx,
      labelY: (from.y + to.y) / 2 + (dx / length) * labelShift + by,
    };
  }

  function validBend(edge) {
    const bend = edgeBends[edge.id];
    if (!bend || bend.from !== edge.from || bend.to !== edge.to) return { x: 0, y: 0 };
    return { x: bend.x ?? 0, y: bend.y ?? 0 };
  }

  function labelBox(x, y, text) {
    const w = Math.max(20, String(text).length * 9 + 8);
    const h = 18;
    return { left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 };
  }

  function boxesOverlap(a, b, pad = 4) {
    return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
  }

  function resolveEdgeLabels(views) {
    const placed = [];
    const nodeBoxes = [];
    for (const node of nodes) {
      const r = nodeRadius + 4;
      nodeBoxes.push({ left: node.x - r, right: node.x + r, top: node.y - r, bottom: node.y + r });
      if (node.subLabel) {
        nodeBoxes.push({
          left: node.x - 16,
          right: node.x + 16,
          top: node.y + nodeRadius + 2,
          bottom: node.y + nodeRadius + 24,
        });
      }
    }
    const offsets = [
      [0, 0],
      [0, -10],
      [0, 10],
      [-14, 0],
      [14, 0],
      [0, -19],
      [0, 19],
      [-20, -10],
      [20, -10],
      [-20, 10],
      [20, 10],
      [0, -27],
      [0, 27],
      [-28, 0],
      [28, 0],
      [-28, -20],
      [28, -20],
      [-28, 20],
      [28, 20],
      [0, -36],
      [0, 36],
      [-38, 0],
      [38, 0],
      [-38, -20],
      [38, -20],
      [-38, 20],
      [38, 20],
      [0, -45],
      [0, 45],
      [-48, 0],
      [48, 0],
      [-48, -28],
      [48, -28],
      [-48, 28],
      [48, 28],
      [0, -54],
      [0, 54],
      [-56, 0],
      [56, 0],
    ];
    return views.map((view) => {
      if (view.edge.label === undefined || view.edge.label === "") return view;
      const text = String(view.edge.label);
      let best = null;
      for (const [dx, dy] of offsets) {
        const x = view.labelX + dx;
        const y = view.labelY + dy;
        if (x < 14 || x > width - 14 || y < 12 || y > height - 12) continue;
        const box = labelBox(x, y, text);
        let hits = 0;
        for (const nodeBox of nodeBoxes) if (boxesOverlap(box, nodeBox, 2)) hits += 2;
        for (const other of placed) if (boxesOverlap(box, other, 4)) hits += 1;
        const score = hits * 100 + Math.hypot(dx, dy);
        if (!best || score < best.score) best = { x, y, box, score };
        if (hits === 0) break;
      }
      if (!best) return view;
      placed.push(best.box);
      return { ...view, labelX: best.x, labelY: best.y };
    });
  }

  const edgeViews = $derived.by(() =>
    resolveEdgeLabels(
      edges
        .map((edge) => {
          const geometry = edgeGeometry(edge, edgeCurves.get(edge.id), validBend(edge));
          return geometry ? { edge, ...geometry, marker: markerFor(edge) } : null;
        })
        .filter(Boolean),
    ),
  );

  function toPoint(event) {
    if (!svgEl) return { x: 0, y: 0 };
    const rect = svgEl.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * width;
    const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * height;
    return { x, y };
  }

  function clampPoint(x, y) {
    return {
      x: Math.max(nodeRadius + 8, Math.min(width - nodeRadius - 8, x)),
      y: Math.max(nodeRadius + 8, Math.min(height - nodeRadius - 8, y)),
    };
  }

  function finishDrag() {
    if (dragCleanup) dragCleanup();
  }

  function cancelBendAnimation(id) {
    const frame = bendFrames.get(id);
    if (frame !== undefined) {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame);
      bendFrames.delete(id);
    }
  }

  function cancelAllBendAnimations() {
    for (const frame of bendFrames.values()) {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame);
    }
    bendFrames.clear();
  }

  function setEdgeBend(edge, x, y) {
    const next = { ...edgeBends };
    if (Math.hypot(x, y) < 0.08) delete next[edge.id];
    else next[edge.id] = { x, y, from: edge.from, to: edge.to };
    edgeBends = next;
  }

  function springEdgeBend(edge, current) {
    cancelBendAnimation(edge.id);
    const target = { x: current.x * 0.62, y: current.y * 0.62 };
    if (!getMotion() || Math.hypot(current.x, current.y) < 1) {
      setEdgeBend(edge, target.x, target.y);
      return;
    }
    const from = { ...current };
    const started = performance.now();
    const duration = 340;
    const ease = (t) => {
      const c1 = 1.15;
      const c3 = c1 + 1;
      return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
    };
    const frame = (now) => {
      const t = Math.min(1, (now - started) / duration);
      const value = ease(t);
      setEdgeBend(edge, from.x + (target.x - from.x) * value, from.y + (target.y - from.y) * value);
      if (t < 1) bendFrames.set(edge.id, requestAnimationFrame(frame));
      else bendFrames.delete(edge.id);
    };
    bendFrames.set(edge.id, requestAnimationFrame(frame));
  }

  function startEdgeDrag(event, edge) {
    if (event.button !== undefined && event.button !== 0) return;
    if (dragCleanup || connectMode || !edgeDragEnabled) return;
    if (typeof edge.path === "string") return;
    event.stopPropagation();
    cancelBendAnimation(edge.id);
    const start = toPoint(event);
    const base = validBend(edge);
    let active = true;
    let moved = false;
    let last = { ...base };
    const move = (moveEvent) => {
      if (!active) return;
      const point = toPoint(moveEvent);
      const dx = point.x - start.x;
      const dy = point.y - start.y;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;
      last = { x: base.x + dx, y: base.y + dy };
      setEdgeBend(edge, last.x, last.y);
    };
    const up = () => {
      if (!active) return;
      active = false;
      finishDrag();
      if (moved) {
        suppressEdgeClickId = edge.id;
        window.setTimeout(() => {
          if (suppressEdgeClickId === edge.id) suppressEdgeClickId = null;
        }, 40);
        springEdgeBend(edge, last);
      }
    };
    dragCleanup = () => {
      active = false;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      dragCleanup = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  function openEdgeEditor(edge) {
    if (onEdgeDoubleClick) {
      onEdgeDoubleClick(edge.id);
      return;
    }
    if (!onEdgeLabelChange) return;
    edgeEdit = { id: edge.id, value: String(edge.editLabel ?? edge.label ?? "") };
  }

  function saveEdgeEdit() {
    if (!edgeEdit) return;
    const draft = edgeEdit;
    edgeEdit = null;
    onEdgeLabelChange?.(draft.id, draft.value);
  }

  function focusAndSelect(node) {
    requestAnimationFrame(() => {
      node.focus?.();
      node.select?.();
    });
  }

  function beginNodeDrag(event, node) {
    if (event.button !== undefined && event.button !== 0) return;
    if (dragCleanup) return;
    if (connectMode) {
      event.preventDefault();
      event.stopPropagation();
      chooseConnectNode(node);
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      if (allowConnect) beginConnect(event, node);
      return;
    }
    if (!canDrag) return;
    event.preventDefault();
    event.stopPropagation();
    const start = toPoint(event);
    const baseNodes = nodes.map((item) => ({ ...item }));
    let active = true;
    const move = (moveEvent) => {
      if (!active) return;
      const point = toPoint(moveEvent);
      const dx = point.x - start.x;
      const dy = point.y - start.y;
      const next = baseNodes.map((item) => {
        if (item.id !== node.id) return item;
        const position = clampPoint(item.x + dx, item.y + dy);
        return { ...item, ...position };
      });
      onNodesChange(next);
    };
    const up = () => {
      active = false;
      finishDrag();
    };
    dragCleanup = () => {
      active = false;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      dragCleanup = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  function beginConnect(event, node) {
    if (dragCleanup || !allowConnect || !onCreateEdge) return;
    event.preventDefault();
    event.stopPropagation();
    const start = toPoint(event);
    dragging = { kind: "connect", from: node.id, x: start.x, y: start.y };
    let active = true;
    let last = start;
    const move = (moveEvent) => {
      if (!active) return;
      last = toPoint(moveEvent);
      dragging = { ...dragging, x: last.x, y: last.y };
    };
    const up = () => {
      active = false;
      const target = nodes.find((item) => Math.hypot(item.x - last.x, item.y - last.y) <= nodeRadius * 1.35);
      const from = dragging?.from ?? node.id;
      finishDrag();
      dragging = null;
      if (target && onCreateEdge) {
        edgeDraft = { from, to: target.id };
      }
    };
    dragCleanup = () => {
      active = false;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      dragCleanup = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }

  function activateEdgeByKey(event, edge) {
    if ((event.key === "Delete" || event.key === "Backspace") && onEdgeDelete) {
      event.preventDefault();
      event.stopPropagation();
      onEdgeDelete(edge.id);
      return;
    }
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    if (onEdgeClick) onEdgeClick(edge.id);
    else openEdgeEditor(edge);
  }

  function onCanvasDblClick(event) {
    if (!allowAddNodes || !onAddNode) return;
    if (event.target instanceof Element && event.target.closest(".graph-node, .graph-edge, .graph-edge-label")) return;
    const point = clampPoint(toPoint(event).x, toPoint(event).y);
    onAddNode(point);
  }

  function chooseEdge(option) {
    if (!edgeDraft) return;
    const draft = edgeDraft;
    edgeDraft = null;
    connectMode = false;
    connectAnchor = null;
    if (onCreateEdge) onCreateEdge(draft.from, draft.to, option.id);
  }

  function toggleConnectMode() {
    if (!allowConnect) return;
    connectMode = !connectMode;
    connectAnchor = null;
  }

  function cancelConnect() {
    connectMode = false;
    connectAnchor = null;
  }

  function chooseConnectNode(node) {
    if (!connectMode || !allowConnect) return;
    if (connectAnchor === null) {
      connectAnchor = node.id;
      return;
    }
    const from = connectAnchor;
    connectAnchor = null;
    connectMode = false;
    edgeDraft = { from, to: node.id };
  }

  function moveNodeByKey(event, node) {
    if (event.key === "Escape") {
      cancelConnect();
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && onNodeDelete) {
      event.preventDefault();
      event.stopPropagation();
      onNodeDelete(node.id);
      return;
    }
    if (connectMode) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        chooseConnectNode(node);
      }
      return;
    }
    if ((event.key === "Enter" || event.key === " ") && onNodeClick) {
      event.preventDefault();
      event.stopPropagation();
      onNodeClick(node.id);
      return;
    }
    if (!canDrag) return;
    const step = event.shiftKey ? 16 : 6;
    let dx = 0;
    let dy = 0;
    if (event.key === "ArrowLeft") dx = -step;
    else if (event.key === "ArrowRight") dx = step;
    else if (event.key === "ArrowUp") dy = -step;
    else if (event.key === "ArrowDown") dy = step;
    else return;
    event.preventDefault();
    event.stopPropagation();
    const next = nodes.map((item) => {
      if (item.id !== node.id) return item;
      return { ...item, ...clampPoint(item.x + dx, item.y + dy) };
    });
    onNodesChange(next);
  }

  function onCanvasClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    const onNode = Boolean(target?.closest(".graph-node"));
    const onEdge = Boolean(target?.closest(".graph-edge-group"));
    if (!onNode && !onEdge) onBackgroundClick?.(event);
    if (!connectMode) return;
    if (onNode) return;
    connectAnchor = null;
  }

  function setLayoutMode(mode) {
    layoutMode = mode;
    if (mode === "force") applyForceLayout();
    else if (mode === "circle") applyCircularLayout();
  }

  function applyLayout() {
    if (layoutMode === "force") applyForceLayout();
    else if (layoutMode === "circle") applyCircularLayout();
  }

  function forceMinDistance() {
    let labelChars = 2;
    let edgeChars = 0;
    for (const node of nodes) {
      labelChars = Math.max(labelChars, String(node.label ?? node.id).length);
      if (node.subLabel) labelChars = Math.max(labelChars, String(node.subLabel).length);
    }
    for (const edge of edges) {
      if (edge.label !== undefined && edge.label !== "") edgeChars = Math.max(edgeChars, String(edge.label).length);
    }
    const hasSubLabel = nodes.some((node) => Boolean(node.subLabel));
    const nodeClearance =
      nodeRadius * 2 + (hasSubLabel ? 40 : 24) + Math.max(0, labelChars - 2) * 4;
    const edgeClearance = edgeChars > 0 ? nodeRadius * 2 + 30 : 0;
    return Math.round(Math.max(nodeClearance, edgeClearance));
  }

  function clearEdgeBends() {
    cancelAllBendAnimations();
    edgeBends = {};
  }

  function applyForceLayout() {
    if (!onNodesChange) return;
    clearEdgeBends();
    onNodesChange(
      forceLayout(nodes, edges, {
        width,
        height,
        padding: nodeRadius + 14,
        iterations: 140,
        minDistance: forceMinDistance(),
      }),
    );
  }

  function applyCircularLayout() {
    if (!onNodesChange) return;
    clearEdgeBends();
    onNodesChange(circularLayout(nodes, { width, height, padding: nodeRadius + 12 }));
  }

  onDestroy(() => {
    finishDrag();
    cancelAllBendAnimations();
  });
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === "Escape" && connectMode) {
      event.preventDefault();
      cancelConnect();
    }
  }}
/>
<div class={`graph-editor${connectMode ? " is-connecting" : ""}`}>
  {#if layoutEnabled}
    <div class="graph-toolbar">
      <div class="graph-mode" role="group" aria-label="Режим раскладки графа">
        <button type="button" class={layoutMode === "manual" ? "active" : ""} aria-pressed={layoutMode === "manual"} onclick={() => setLayoutMode("manual")}>вручную</button>
        <button type="button" class={layoutMode === "force" ? "active" : ""} aria-pressed={layoutMode === "force"} onclick={() => setLayoutMode("force")}>пружины</button>
        <button type="button" class={layoutMode === "circle" ? "active" : ""} aria-pressed={layoutMode === "circle"} onclick={() => setLayoutMode("circle")}>круг</button>
      </div>
      {#if layoutMode === "force" || layoutMode === "circle"}
        <button type="button" class="graph-relayout" onclick={applyLayout}>разложить</button>
      {/if}
      {#if allowConnect}
        <button type="button" class={`graph-tool${connectMode ? " active" : ""}`} aria-pressed={connectMode} onclick={toggleConnectMode}>
          {connectMode ? "отменить" : "соединить"}
        </button>
      {/if}
      <span class="graph-hint">
        {#if connectMode}
          {connectAnchor === null ? "кликните первую вершину" : "кликните вторую вершину · Esc отменить"}
        {:else}
          {#if allowAddNodes}двойной клик — вершина{/if}
          {#if allowAddNodes && (allowConnect || canDrag)} · {/if}
          {#if allowConnect}Ctrl-протяжка — ребро{/if}
          {#if allowConnect && canDrag} · {/if}
          {#if canDrag}перетаскивание / стрелки{/if}
          {#if (canDrag || allowConnect) && (onNodeDelete || onEdgeDelete)} · Delete — удалить{/if}
        {/if}
      </span>
    </div>
  {/if}
  <div class="graph-canvas">
    <svg
      bind:this={svgEl}
      class={`graph-editor-svg${svgClass ? " " + svgClass : ""}`}
      viewBox={`0 0 ${width} ${height}`}
      role={interactiveNodes || onEdgeClick ? "group" : "img"}
      aria-label={svgAriaLabel}
      ondblclick={onCanvasDblClick}
      onclick={onCanvasClick}
    >
      <defs>
        {#each [...arrowClasses.entries()] as [cls, id] (id)}
          <marker id={id} viewBox="0 0 9 7" refX="8" refY="3.5" markerWidth="8" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L9,3.5 L0,7 z" class={`graph-arrow-head${cls ? " " + cls : ""}`} />
          </marker>
        {/each}
      </defs>
      {#if backdrop}
        {@render backdrop()}
      {/if}
      {#if startNode}
        <line
          class={`graph-start-arrow ${startArrowClass}`}
          x1={startNode.x - nodeRadius - 52}
          y1={startNode.y}
          x2={startNode.x - nodeRadius - 8}
          y2={startNode.y}
          marker-end={`url(#${defaultMarker})`}
        />
        <text class={`graph-start-label ${startLabelClass}`} x={startNode.x - nodeRadius - 72} y={startNode.y - 9}>старт</text>
      {/if}
      {#each edgeViews as view (view.edge.id)}
        <!-- svelte-ignore a11y_no_static_element_interactions (группа только синхронизирует подсветку ребра при наведении) -->
        <g
          class={`graph-edge-group${view.edge.groupClass ? " " + view.edge.groupClass : ""}`}
          onpointerenter={() => {
            if (view.edge.interactive !== false) edgeHoverPointer = view.edge.id;
          }}
          onpointerleave={() => {
            if (edgeHoverPointer === view.edge.id) edgeHoverPointer = null;
          }}
        >
          {#if view.edge.title}
            <title>{view.edge.title}</title>
          {/if}
          {#if view.edge.underlayClass}
            <path class={`graph-edge-underlay ${view.edge.underlayClass}`} d={view.d} />
          {/if}
          <path
            {...(view.edge.data ?? {})}
            class={`graph-edge ${edgeClass}${view.edge.className ? " " + view.edge.className : ""}${activeEdgeId === view.edge.id ? " is-active" : ""}${activeEdgeHover === view.edge.id ? " is-hover" : ""}`}
            d={view.d}
            marker-end={view.edge.directed === false ? undefined : view.marker}
            style={view.edge.style}
          />
          {#if view.edge.label !== undefined && view.edge.label !== ""}
            <text
              class={`graph-edge-label ${edgeLabelClass || labelClass}${view.edge.labelClass ? " " + view.edge.labelClass : ""}${activeEdgeId === view.edge.id ? " is-active" : ""}`}
              x={view.labelX}
              y={view.labelY}
              text-anchor="middle"
            >{view.edge.label}</text>
          {/if}
          {#if view.edge.id !== undefined && view.edge.interactive !== false && (edgeHitInteractive || (edgeDragEnabled && typeof view.edge.path !== "string"))}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex (хит-область получает role=button и tabindex по одному условию, Svelte не связывает их) -->
            <path
              class={`graph-edge-hit${view.edge.hitClass ? " " + view.edge.hitClass : ""}`}
              d={view.d}
              data-edge-hit={view.edge.id}
              role={edgeHitInteractive ? "button" : undefined}
              tabindex={edgeHitInteractive ? 0 : undefined}
              aria-label={view.edge.ariaLabel || view.edge.label || "Ребро"}
              aria-pressed={edgeHitInteractive ? (view.edge.pressed ?? activeEdgeId === view.edge.id) ? "true" : "false" : undefined}
              onpointerdown={edgeDragEnabled && typeof view.edge.path !== "string" ? (event) => startEdgeDrag(event, view.edge) : undefined}
              ondblclick={edgeHitInteractive ? (event) => {
                event.stopPropagation();
                openEdgeEditor(view.edge);
              } : undefined}
              onclick={onEdgeClick ? (event) => {
                event.stopPropagation();
                if (suppressEdgeClickId === view.edge.id) {
                  suppressEdgeClickId = null;
                  return;
                }
                onEdgeClick(view.edge.id);
              } : undefined}
              onkeydown={edgeHitInteractive ? (event) => activateEdgeByKey(event, view.edge) : undefined}
              onfocus={(event) => {
                if (
                  view.edge.interactive !== false &&
                  event.currentTarget?.matches?.(":focus-visible")
                ) {
                  edgeHoverFocus = view.edge.id;
                }
              }}
              onblur={() => {
                if (edgeHoverFocus === view.edge.id) edgeHoverFocus = null;
              }}
            />
          {/if}
        </g>
      {/each}
      {#if dragging?.kind === "connect" && draftFrom}
        <line
          class="graph-draft-edge"
          x1={draftFrom.x}
          y1={draftFrom.y}
          x2={dragging.x}
          y2={dragging.y}
          stroke-dasharray="5 4"
          marker-end={`url(#${defaultMarker})`}
        />
      {/if}
      {#each nodes as node (node.id)}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (роль узла вычисляется из флагов draggable/allowConnect/onNodeClick; tabindex включается только для интерактивного режима) -->
        <g
          class={`graph-node ${nodeClass}${node.className ? " " + node.className : ""}${activeNodeHover === node.id ? " is-hover" : ""}${connectAnchor === node.id ? " is-connect-source" : ""}${currentNodeId === node.id ? " is-current" : ""}${node.accepting ? " is-accepting" : ""}${interactiveNodes ? "" : " is-static"}`}
          transform={`translate(${node.x} ${node.y})`}
          role={canActivate ? "button" : interactiveNodes ? "img" : undefined}
          tabindex={canActivate ? 0 : undefined}
          aria-label={node.ariaLabel ?? `Вершина ${node.label ?? node.id}`}
          aria-pressed={node.ariaPressed}
          data-node-id={node.id}
          data-focus-key={node.focusKey}
          onpointerdown={canDrag || allowConnect ? (event) => beginNodeDrag(event, node) : undefined}
          onclick={onNodeClick ? (event) => { if (!connectMode) { event.stopPropagation(); onNodeClick(node.id); } } : undefined}
          onkeydown={canActivate ? (event) => moveNodeByKey(event, node) : undefined}
          onpointerenter={() => {
            nodeHoverPointer = node.id;
          }}
          onpointerleave={() => {
            if (nodeHoverPointer === node.id) nodeHoverPointer = null;
          }}
      onfocus={(event) => {
        if (event.currentTarget?.matches?.(":focus-visible")) nodeHoverFocus = node.id;
      }}
      onblur={() => {
        if (nodeHoverFocus === node.id) nodeHoverFocus = null;
      }}
      >
          {#if node.title}
            <title>{node.title}</title>
          {/if}
          {#if node.accepting}
            <circle class="graph-accept-ring" r={nodeRadius + 6} />
          {/if}
          {#each node.rings ?? [] as ring, index (index)}
            <circle class={`graph-node-ring ${ring.className ?? ""}`} r={ring.radius ?? nodeRadius + 6} />
          {/each}
          <circle
            class={`graph-node-circle${node.circleClass ? " " + node.circleClass : ""}${node.className ? " " + node.className : ""}`}
            r={nodeRadius}
            style={node.circleStyle}
          />
          <text
            class={`graph-node-label ${labelClass}`}
            x="0"
            y="1"
            text-anchor="middle"
            dominant-baseline="middle"
            style={[node.fontSize ? `font-size: ${node.fontSize}px` : "", node.labelStyle ?? ""].filter(Boolean).join("; ") || undefined}
          >{node.label ?? node.id}</text>
          {#if node.subLabel}
            <text
              class={`graph-node-sub ${subLabelClass}`}
              x="0"
              y={nodeRadius + 15}
              text-anchor="middle"
            >{node.subLabel}</text>
          {/if}
          {#if node.underline}
            <rect
              class={`graph-node-underline ${node.underlineClass ?? ""}`}
              x="-7"
              y={nodeRadius - 9}
              width="14"
              height="2.6"
              rx="1.3"
              aria-hidden="true"
            />
          {/if}
        </g>
      {/each}
    </svg>
  </div>
  {#if edgeDraft}
    <Modal
      eyebrow="Новое ребро"
      title={edgeModalTitle}
      description={edgeModalDescription}
      onClose={() => (edgeDraft = null)}
    >
      <p class="graph-modal-endpoints">
        Из <b>{nodeById.get(edgeDraft.from)?.label ?? edgeDraft.from}</b> в
        <b>{nodeById.get(edgeDraft.to)?.label ?? edgeDraft.to}</b>
      </p>
      <div class="graph-edge-options" role="group" aria-label="Параметр ребра">
        {#each edgeOptions as option (option.id)}
          <button type="button" class="graph-edge-option" onclick={() => chooseEdge(option)}>{option.label}</button>
        {/each}
      </div>
    </Modal>
  {/if}
  {#if edgeEdit}
    <Modal
      eyebrow="Ребро"
      title={edgeEditTitle}
      description={edgeEditDescription}
      onClose={() => (edgeEdit = null)}
    >
      <label class="graph-edit-field">
        <span>{edgeEditField}</span>
        <input
          type="text"
          value={edgeEdit.value}
          use:focusAndSelect
          oninput={(event) => (edgeEdit.value = event.currentTarget.value)}
          onkeydown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              saveEdgeEdit();
            }
          }}
        />
      </label>
      {#snippet footer()}
        <button type="button" onclick={() => (edgeEdit = null)}>Отмена</button>
        <button type="button" class="active" onclick={saveEdgeEdit}>Сохранить</button>
      {/snippet}
    </Modal>
  {/if}
</div>
