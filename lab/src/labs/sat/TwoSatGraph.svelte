<script>
  import { implicationEdgeText, nodeLabel } from "../../domain/sat/twosat";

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
      const label = nodeLabel(formula, node);
      return {
        id: node,
        x: negative ? width - 92 : 92,
        y: top + index * gap,
        label,
        unsafe: scc.componentOf[node] === scc.componentOf[node ^ 1],
        conflicted: conflictNodeSet.has(node),
        component: scc.componentOf[node] + 1,
        fontSize: label.length <= 2 ? 16 : label.length <= 4 ? 14 : 11,
      };
    });
  });

  const nodeById = $derived(new Map(positions.map((node) => [node.id, node])));

  function edgeGeometry(from, to) {
    if (from.id === to.id) {
      const direction = (from.id & 1) === 1 ? 1 : -1;
      const offsetY = 13;
      const offsetX = Math.sqrt(Math.max(0, radius * radius - offsetY * offsetY));
      const x0 = from.x + direction * offsetX;
      const y0 = from.y - offsetY;
      const y1 = from.y + offsetY;
      const cx = from.x + direction * (radius + 58);
      const cy1 = from.y - 46;
      const cy2 = from.y + 46;
      return {
        d: `M ${x0} ${y0} C ${cx} ${cy1}, ${cx} ${cy2}, ${x0} ${y1}`,
      };
    }
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length;
    const ny = dx / length;
    const bend = Math.min(44, Math.max(24, length * 0.18));
    const cx = (from.x + to.x) / 2 + nx * bend;
    const cy = (from.y + to.y) / 2 + ny * bend;
    const sdx = cx - from.x;
    const sdy = cy - from.y;
    const slen = Math.hypot(sdx, sdy) || 1;
    const sx = from.x + (sdx / slen) * (radius + 2);
    const sy = from.y + (sdy / slen) * (radius + 2);
    const edx = cx - to.x;
    const edy = cy - to.y;
    const elen = Math.hypot(edx, edy) || 1;
    const ex = to.x + (edx / elen) * (radius + 5);
    const ey = to.y + (edy / elen) * (radius + 5);
    return {
      d: `M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`,
    };
  }

  const edgeViews = $derived.by(() =>
    graph.edges
      .map((edge) => {
        const from = nodeById.get(edge.from);
        const to = nodeById.get(edge.to);
        if (!from || !to) return null;
        const geometry = edgeGeometry(from, to);
        const active = activeSet.has(edge.id);
        const isConflict = conflictEdgeSet.has(edge.id);
        const label = implicationEdgeText(formula, edge);
        const clausesText = edge.clauses.map((index) => `C${index + 1}`).join(", ");
        const marker = active
          ? "twosat-arrow-active"
          : isConflict
            ? "twosat-arrow-conflict"
            : "twosat-arrow";
        return { edge, ...geometry, active, isConflict, label, clausesText, marker };
      })
      .filter(Boolean),
  );

  function selectEdgeOnKey(event, id) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onEdgeSelect(id);
  }
</script>

<div class="twosat-graph">
  {#if positions.length === 0}
    <p class="sat-empty">Нет литералов: добавьте хотя бы один дизъюнкт.</p>
  {:else}
    <div class="twosat-graph-wrap">
      <svg
        class="twosat-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label="Граф импликаций 2-SAT"
      >
        <defs>
          <marker
            id="twosat-arrow"
            viewBox="0 0 9 7"
            refX="8"
            refY="3.5"
            markerWidth="8"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L9,3.5 L0,7 z" class="twosat-arrow-head" />
          </marker>
          <marker
            id="twosat-arrow-active"
            viewBox="0 0 9 7"
            refX="8"
            refY="3.5"
            markerWidth="8"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L9,3.5 L0,7 z" class="twosat-arrow-head is-active" />
          </marker>
          <marker
            id="twosat-arrow-conflict"
            viewBox="0 0 9 7"
            refX="8"
            refY="3.5"
            markerWidth="8"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L9,3.5 L0,7 z" class="twosat-arrow-head is-conflict" />
          </marker>
        </defs>

        {#each edgeViews as view (view.edge.id)}
          <g
            class={`twosat-edge-group${view.active ? " is-active" : ""}${view.isConflict ? " is-conflict" : ""}`}
          >
            <title>
              {view.label} · {view.clausesText}
            </title>
            <path class="twosat-edge" d={view.d} marker-end={`url(#${view.marker})`} />
            <path
              class="twosat-edge-hit"
              d={view.d}
              role="button"
              tabindex="0"
              aria-label={`Импликация ${view.label}, клаузы ${view.clausesText}`}
              aria-pressed={view.active ? "true" : "false"}
              onclick={(event) => {
                event.stopPropagation();
                onEdgeSelect(view.edge.id);
              }}
              onkeydown={(event) => selectEdgeOnKey(event, view.edge.id)}
            />
          </g>
        {/each}

        {#each positions as node (node.id)}
          <g
            class={`twosat-node${node.unsafe ? " is-unsafe" : ""}${node.conflicted ? " is-conflict" : ""}`}
            transform={`translate(${node.x} ${node.y})`}
          >
            <title>{node.label} · КСС {node.component}{node.unsafe ? " · конфликт" : ""}</title>
            <circle class="twosat-node-circle" r={radius} />
            <text
              class="twosat-node-label"
              x="0"
              y="1"
              text-anchor="middle"
              dominant-baseline="middle"
              style={`font-size: ${node.fontSize}px`}
            >{node.label}</text>
            <text class="twosat-node-comp" x="0" y={radius + 15} text-anchor="middle">КСС {node.component}</text>
          </g>
        {/each}
      </svg>
    </div>
  {/if}
</div>
