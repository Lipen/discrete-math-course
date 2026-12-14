<script>
  import { graphPoints, nodeRadius } from "./geometry";

  let { n, edges, view } = $props();

  const points = $derived(graphPoints(n, view));
  const radius = $derived(nodeRadius(n, view, true));
  const smallLabels = $derived(view === "canon" && n === 10);
</script>

<div class="enc-draw enc-preview">
  <svg viewBox="0 0 320 240" role="img" aria-label="Граф задачи">
    {#each edges as [u, v]}
      <line x1={points[u].x} y1={points[u].y} x2={points[v].x} y2={points[v].y} class="enc-edge-line" />
    {/each}
    {#each points as point, vertex}
      <circle cx={point.x} cy={point.y} r={radius} class="enc-node" />
      <text
        x={point.x}
        y={point.y + 5}
        class={"enc-node-label" + (smallLabels ? " enc-node-label-sm" : "")}
        text-anchor="middle"
      >{vertex + 1}</text>
    {/each}
  </svg>
</div>
