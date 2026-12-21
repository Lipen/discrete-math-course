<script>
  import { formatMs } from "./model";
  import Sparkline from "./Sparkline.svelte";

  let { kind, result, solving, cancelled = false } = $props();

  const isDpll = $derived(kind === "dpll");
  const title = $derived(isDpll ? "DPLL" : "WalkSAT");
  const status = $derived.by(() => {
    if (solving) return { text: "поиск...", cls: "warn" };
    if (cancelled) return { text: "остановлен", cls: "warn" };
    if (!result) return { text: "ждёт", cls: "" };
    if (isDpll) {
      if (result.model) return { text: "SAT", cls: "ok" };
      if (result.stats.limitHit) return { text: "лимит", cls: "warn" };
      return { text: "UNSAT", cls: "bad" };
    }
    return result.model ? { text: "SAT", cls: "ok" } : { text: "не нашёл", cls: "warn" };
  });
  const metrics = $derived.by(() => {
    const stats = result?.stats;
    if (isDpll) {
      return [
        { label: "узлов", value: stats ? String(stats.nodes) : "—" },
        { label: "ветвлений", value: stats ? String(stats.decisions) : "—" },
        { label: "распространений", value: stats ? String(stats.propagations) : "—" },
        { label: "конфликтов", value: stats ? String(stats.conflicts) : "—" },
        { label: "время", value: result ? formatMs(result.elapsed) : "—" },
      ];
    }
    return [
      { label: "флипов", value: stats ? String(stats.flips) : "—" },
      { label: "рестартов", value: stats ? String(stats.restarts) : "—" },
      { label: "лучшее", value: stats ? String(stats.best) : "—" },
      { label: "время", value: result ? formatMs(result.elapsed) : "—" },
    ];
  });
  const history = $derived(!isDpll && result ? result.history : []);
</script>

<div class={`sat-solver ${kind}`}>
  <div class="sat-solver-head">
    <b>{title}</b>
    <span class={`sat-pill ${status.cls}`.trim()}>{status.text}</span>
  </div>
  <p class="sat-solver-note">
    {isDpll ? "полный поиск · UNSAT — доказательство" : "локальный поиск · не доказывает UNSAT"}
  </p>
  <div class="sat-solver-metrics">
    {#each metrics as item (item.label)}
      <div class="sat-metric">
        <span class="sat-metric-k">{item.label}</span>
        <b class="sat-metric-v">{item.value}</b>
      </div>
    {/each}
  </div>
  {#if !isDpll}
    <Sparkline {history} />
  {/if}
</div>
