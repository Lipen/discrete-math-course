<script>
  let { x, y, w, h, title, sub = "", inputs = [], outputs = [] } = $props();
  const cx = $derived(x + w / 2);
</script>

<g class="circ-block">
  <rect class="circ-block-body" x={x} y={y} width={w} height={h} rx="8" />
  <text class="circ-block-title" x={cx} y={y + h / 2 - (sub ? 5 : -5)}>{title}</text>
  {#if sub}
    <text class="circ-block-sub" x={cx} y={y + h / 2 + 14}>{sub}</text>
  {/if}
  {#each inputs as point (point.y)}
    <circle class="circ-block-port" cx={point.x} cy={point.y} r="3.2" />
  {/each}
  {#each outputs as point (point.y)}
    <circle class="circ-block-port" cx={point.x} cy={point.y} r="3.2" />
  {/each}
</g>
