<script>
  import { formatMs } from "./model";
  import Sparkline from "./Sparkline.svelte";

  let { kind, result, solving } = $props();

  const isDpll = $derived(kind === "dpll");
  const title = $derived(isDpll ? "DPLL" : "WalkSAT");
  const status = $derived.by(() => {
    if (solving) return { text: "поиск...", cls: "warn" };
    if (!result) return { text: "ждёт", cls: "" };
    if (isDpll) {
      if (result.model) return { text: "SAT", cls: "ok" };
      if (result.stats.limitHit) return { text: "лимит", cls: "warn" };
      return { text: "UNSAT", cls: "bad" };
    }
    return result.model ? { text: "SAT", cls: "ok" } : { text: "не нашёл", cls: "warn" };
  });
  const metrics = $derived.by(() => {
    if (isDpll && result) {
      const stats = result.stats;
      return [
        { label: "узлов", value: String(stats.nodes) },
        { label: "ветвлений", value: String(stats.decisions) },
        { label: "пропагаций", value: String(stats.propagations) },
        { label: "конфликтов", value: String(stats.conflicts) },
        { label: "время", value: formatMs(result.elapsed) },
      ];
    }
    if (!isDpll && result) {
      const stats = result.stats;
      return [
        { label: "флипов", value: String(stats.flips) },
        { label: "рестартов", value: String(stats.restarts) },
        { label: "минимум", value: String(stats.best) },
        { label: "время", value: formatMs(result.elapsed) },
      ];
    }
    return [{ label: "состояние", value: "—" }];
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
