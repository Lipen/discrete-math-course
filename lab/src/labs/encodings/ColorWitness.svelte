<script>
  import { graphPoints, nodeRadius } from "./geometry";

  let { witness, n, k, view } = $props();

  const points = $derived(graphPoints(n, view));
  const radius = $derived(nodeRadius(n, view));
  const smallLabels = $derived(view === "canon" && n === 10);
  const legend = $derived.by(() => {
    const items = [];
    for (let color = 0; color < k; color++) {
      const vertices = witness.colors
        .map((value, vertex) => (value === color ? vertex + 1 : 0))
        .filter((value) => value > 0);
      if (!vertices.length) continue;
      items.push({
        color,
        label: `цвет ${color + 1}: вершины ${vertices.join(", ")}`,
      });
    }
    return items;
  });
</script>

<div class="enc-draw">
  <svg viewBox="0 0 320 250" role="img" aria-label="Раскраска графа">
    {#each witness.edges as [u, v]}
      <line x1={points[u].x} y1={points[u].y} x2={points[v].x} y2={points[v].y} class="enc-edge-line" />
    {/each}
    {#each witness.colors as color, vertex}
      <g class={`term-${color % 12}`}>
        <circle cx={points[vertex].x} cy={points[vertex].y} r={radius} class="enc-node-fill" />
        <text
          x={points[vertex].x}
          y={points[vertex].y + 5}
          class={"enc-node-label" + (smallLabels ? " enc-node-label-sm" : "")}
          text-anchor="middle"
        >{vertex + 1}</text>
      </g>
    {/each}
  </svg>
</div>
<div class="enc-legend">
  {#each legend as item (item.color)}
    <span class={`enc-legend-item term-${item.color % 12}`}>
      <i class="enc-dot"></i>
      <span>{item.label}</span>
    </span>
  {/each}
</div>
<p class="hint">Все {witness.edges.length} рёбер соединяют вершины разных цветов.</p>
