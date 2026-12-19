<script>
  import { gateGeometry } from "./geometry";

  let { kind, x, y, w, h, label = "" } = $props();
  const geometry = $derived(gateGeometry(kind, x, y, w, h));
  const text = $derived(label || geometry.label.text);
</script>

<g class={`circ-gate circ-gate-${kind}`}>
  <path class="circ-gate-body" d={geometry.body} />
  {#if geometry.extra}
    <path class="circ-gate-extra" d={geometry.extra} />
  {/if}
  {#if geometry.bubble}
    <circle
      class="circ-gate-bubble"
      cx={geometry.bubble.cx}
      cy={geometry.bubble.cy}
      r={geometry.bubble.r}
    />
  {/if}
  <text class="circ-gate-name" x={geometry.label.x} y={geometry.label.y}>{text}</text>
</g>
