<script>
  let { x, y, w, h, title, sub = "", inputs = [], outputs = [], inputLabels = [], outputLabels = [] } = $props();
  const cx = $derived(x + w / 2);
</script>

<g class="circ-block">
  <rect class="circ-block-body" x={x} y={y} width={w} height={h} rx="8" />
  <text class="circ-block-title" x={cx} y={y + h / 2 - (sub ? 5 : -5)}>{title}</text>
  {#if sub}
    <text class="circ-block-sub" x={cx} y={y + h / 2 + 14}>{sub}</text>
  {/if}
  {#each inputs as point, index (point.y)}
    <circle class="circ-block-port" cx={point.x} cy={point.y} r="3.2" aria-hidden="true" />
    {#if inputLabels[index]}
      <text class="circ-pin-label" x={point.x + 8} y={point.y + 3.5} text-anchor="start">
        {inputLabels[index]}
      </text>
    {/if}
  {/each}
  {#each outputs as point, index (point.y)}
    <circle class="circ-block-port" cx={point.x} cy={point.y} r="3.2" aria-hidden="true" />
    {#if outputLabels[index]}
      <text class="circ-pin-label" x={point.x - 8} y={point.y + 3.5} text-anchor="end">
        {outputLabels[index]}
      </text>
    {/if}
  {/each}
</g>
