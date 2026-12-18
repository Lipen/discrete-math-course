<script>
  import { implicationEdgeText, nodeLabel } from "../../domain/sat/twosat";
  import GraphEditor from "../shared/GraphEditor.svelte";

  let {
    formula,
    graph,
    scc,
    activeEdgeIds = [],
    conflict = null,
    onEdgeSelect = () => {},
  } = $props();

  const width = 400;
  const radius = 22;
  const height = $derived(Math.max(220, 100 + Math.max(0, formula.variables.length - 1) * 74));
  const activeSet = $derived(new Set(activeEdgeIds));
  const conflictEdgeSet = $derived.by(() => {
    if (!conflict) return new Set();
    return new Set([...conflict.forward.edgeIds, ...conflict.backward.edgeIds]);
  });
  const conflictNodeSet = $derived.by(() => {
    if (!conflict) return new Set();
    return new Set([conflict.positiveNode, conflict.negativeNode]);
  });

  const positions = $derived.by(() => {
    const count = formula.variables.length;
    const gap = count > 1 ? Math.min(76, Math.max(0, (height - 100) / (count - 1))) : 0;
    const top = height / 2 - (gap * (count - 1)) / 2;
    return Array.from({ length: count * 2 }, (_, node) => {
      const index = node >> 1;
      const negative = (node & 1) === 1;
      return {
        id: String(node),
        x: negative ? width - 92 : 92,
        y: top + index * gap,
        label: nodeLabel(formula, node),
        unsafe: scc.componentOf[node] === scc.componentOf[node ^ 1],
        conflicted: conflictNodeSet.has(node),
        component: scc.componentOf[node] + 1,
      };
    });
  });

  const nodes = $derived.by(() =>
    positions.map((node) => {
      const classes = [node.unsafe ? "is-unsafe" : "", node.conflicted ? "is-conflict" : ""]
        .filter(Boolean)
        .join(" ");
      return {
        id: node.id,
        x: node.x,
        y: node.y,
        label: node.label,
        subLabel: `КСС ${node.component}`,
        circleClass: "twosat-node-circle",
        className: classes,
        title: `${node.label} · КСС ${node.component}${node.unsafe ? " · конфликт" : ""}`,
        fontSize: node.label.length <= 2 ? 16 : node.label.length <= 4 ? 14 : 12.5,
      };
    }),
  );

  const edges = $derived.by(() =>
    graph.edges.map((edge) => {
      const from = String(edge.from);
      const to = String(edge.to);
      const active = activeSet.has(edge.id);
      const isConflict = conflictEdgeSet.has(edge.id);
      const label = implicationEdgeText(formula, edge);
      const clausesText = edge.clauses.map((index) => `C${index + 1}`).join(", ");
      const groupClass = [
        "twosat-edge-group",
        active ? "is-active" : "",
        isConflict ? "is-conflict" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const markerClass = active
        ? "twosat-arrow-head is-active"
        : isConflict
          ? "twosat-arrow-head is-conflict"
          : "twosat-arrow-head";
      return {
        id: edge.id,
        from,
        to,
        className: `twosat-edge${active ? " is-active" : ""}${isConflict ? " is-conflict" : ""}`,
        groupClass,
        arrowClass: markerClass,
        hitClass: "twosat-edge-hit",
        title: `${label} · ${clausesText}`,
        ariaLabel: `Импликация ${label}, клаузы ${clausesText}`,
        pressed: active,
      };
    }),
  );
</script>

<div class="twosat-graph">
  {#if positions.length === 0}
    <p class="sat-empty">Нет литералов: добавьте хотя бы один дизъюнкт.</p>
  {:else}
    <div class="twosat-graph-wrap">
      <GraphEditor
        {nodes}
        {edges}
        width={width}
        height={height}
        nodeRadius={radius}
        nodeClass="twosat-node"
        labelClass="twosat-node-label"
        subLabelClass="twosat-node-comp"
        layoutEnabled={false}
        allowAddNodes={false}
        allowConnect={false}
        draggable={false}
        edgePadding={2}
        svgAriaLabel="Граф импликаций 2-SAT"
        onEdgeClick={(id) => onEdgeSelect(id)}
      />
    </div>
  {/if}
</div>
