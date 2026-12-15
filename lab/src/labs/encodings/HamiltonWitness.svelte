<script>
  import { edgeKey } from "../../domain/encoding/graph-utils";
  import { graphPoints, nodeRadius } from "./geometry";

  let { witness, n, view, highlight = null } = $props();

  const points = $derived(graphPoints(n, view));
  const radius = $derived(nodeRadius(n, view));
  const smallLabels = $derived(view === "canon" && n === 10);
  const hotVertices = $derived(new Set(highlight?.vertices ?? []));
  const hotPositions = $derived(new Set(highlight?.positions ?? []));
  const hotEdges = $derived(new Set((highlight?.edges ?? []).map(([u, v]) => edgeKey(u, v))));
  const cycle = $derived(
    new Set(
      witness.order.map((vertex, index) =>
        edgeKey(vertex, witness.order[(index + 1) % witness.order.length]),
      ),
    ),
  );
  const orderText = $derived(
    `${witness.order.map((vertex) => `v${vertex + 1}`).join(" → ")} → v${witness.order[0] + 1}`,
  );
</script>

<div class="enc-draw">
  <svg viewBox="0 0 320 250" role="img" aria-label="Гамильтонов цикл">
    {#each witness.edges as [u, v]}
      {@const hot = hotEdges.has(edgeKey(u, v))}
      <line
        x1={points[u].x}
        y1={points[u].y}
        x2={points[v].x}
        y2={points[v].y}
        class={(cycle.has(edgeKey(u, v)) ? "enc-cycle-edge" : "enc-edge-line") + (hot ? " is-inspected" : "")}
      />
    {/each}
    {#each witness.order as vertex, position}
      {@const hot = hotVertices.has(vertex) || hotPositions.has(position)}
      <circle
        cx={points[vertex].x}
        cy={points[vertex].y}
        r={radius}
        class={"enc-node" + (hot ? " is-inspected" : "")}
      />
      <text
        x={points[vertex].x}
        y={points[vertex].y + 5}
        class={"enc-node-label" + (smallLabels ? " enc-node-label-sm" : "")}
        text-anchor="middle"
      >{vertex + 1}</text>
      <text
        x={points[vertex].x}
        y={points[vertex].y + 34}
        class={"enc-node-sub" + (hot ? " is-inspected" : "")}
        text-anchor="middle"
      >#{position + 1}</text>
    {/each}
  </svg>
</div>
<p class="enc-order">{orderText}</p>
<p class="hint">Толстые рёбра образуют цикл. Каждая вершина встречается ровно один раз, каждое соседство есть в графе.</p>
