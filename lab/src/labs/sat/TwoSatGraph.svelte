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

  const curveById = $derived.by(() => {
    const byId = new Map(positions.map((node) => [node.id, node]));
    const verticalGroups = new Map();
    for (const edge of graph.edges) {
      const from = byId.get(String(edge.from));
      const to = byId.get(String(edge.to));
      if (!from || !to || from.id === to.id || Math.abs(from.x - to.x) > 1) continue;
      const key = from.id < to.id ? `${from.id}|${to.id}` : `${to.id}|${from.id}`;
      if (!verticalGroups.has(key)) verticalGroups.set(key, []);
      verticalGroups.get(key).push({ edge, from, to });
    }
    const curves = new Map();
    for (const group of verticalGroups.values()) {
      const skip = Math.abs(group[0].from.y - group[0].to.y) > 100;
      if (skip) {
        group.forEach((item, index) => {
          const outward = item.from.x < width / 2 ? 1 : -1;
          const vertical = item.from.y <= item.to.y ? 1 : -1;
          const magnitude = group.length === 1 ? 3.8 : 3.4 + index * 2.2;
          curves.set(item.edge.id, outward * vertical * magnitude);
        });
      } else if (group.length === 1) {
        const item = group[0];
        const inward = item.from.x < width / 2 ? -1 : 1;
        const vertical = item.from.y <= item.to.y ? 1 : -1;
        curves.set(item.edge.id, inward * vertical * 0.9);
      }
    }
    return curves;
  });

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
        ariaLabel: `Импликация ${label}, дизъюнкты ${clausesText}`,
        pressed: active,
        curve: curveById.get(edge.id),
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
        singleEdgeCurve={1.2}
        bendResetKey={formula}
        svgAriaLabel="Граф импликаций 2-SAT"
        onEdgeClick={(id) => onEdgeSelect(id)}
      />
    </div>
  {/if}
</div>
