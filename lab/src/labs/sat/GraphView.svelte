<script>
  let { preset, colors } = $props();

  const width = 320;
  const height = 250;
  const points = $derived(
    Array.from({ length: preset.n }, (_, index) => {
      const angle = -Math.PI / 2 + (index / preset.n) * Math.PI * 2;
      return { x: 160 + Math.cos(angle) * 94, y: 120 + Math.sin(angle) * 86 };
    }),
  );
</script>

<div class="sat-graph-wrap">
  <svg viewBox={`0 0 ${width} ${height}`} class="sat-graph" role="img" aria-label={`Граф ${preset.label}`}>
    {#each preset.edges as [u, v]}
      <line x1={points[u].x} y1={points[u].y} x2={points[v].x} y2={points[v].y} class="sat-graph-edge" />
    {/each}
    {#each points as point, vertex (vertex)}
      <circle
        cx={point.x}
        cy={point.y}
        r={preset.n > 8 ? 12 : 16}
        class={`sat-graph-node${colors ? ` term-${colors[vertex] % 12} is-colored` : ""}`}
      />
      <text
        x={point.x}
        y={point.y + 4}
        class={`sat-graph-label${colors ? " is-colored" : ""}`}
        text-anchor="middle"
      >{vertex + 1}</text>
    {/each}
  </svg>
</div>
