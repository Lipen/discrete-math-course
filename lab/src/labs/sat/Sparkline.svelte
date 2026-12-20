<script>
  import { pluralRu } from "../../domain/counting";

  let { history = [] } = $props();

  const width = 260;
  const height = 60;
  const points = $derived.by(() => {
    if (!history.length) return "";
    const step = Math.max(1, Math.ceil(history.length / 240));
    const max = Math.max(1, ...history);
    const out = [];
    for (let i = 0; i < history.length; i += step) {
      const x = (i / Math.max(1, history.length - 1)) * width;
      const y = height - (history[i] / max) * (height - 8) - 4;
      out.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return out.join(" ");
  });
  const label = $derived(
    history.length
      ? `неудовлетворённых клауз: минимум ${Math.min(...history)} · ${history.length} ${pluralRu(history.length, "шаг", "шага", "шагов")}`
      : "график появится после решения",
  );
</script>

<div class="sat-spark-wrap">
  <svg
    viewBox={`0 0 ${width} ${height}`}
    class="sat-spark"
    role="img"
    aria-label="Неудовлетворённые клаузы по флипам"
  >
    {#if !history.length}
      <text x={width / 2} y={height / 2 + 4} class="sat-spark-empty" text-anchor="middle">нет данных</text>
    {:else}
      <polyline points={points} class="sat-spark-line" />
    {/if}
  </svg>
  <p class="sat-spark-label">{label}</p>
</div>
