<script>
  import { pipelineStages, SCENARIO_LIST } from "./model";

  let { scenario, current, dpll, walksat, solving, onScenario } = $props();
  const stages = $derived(pipelineStages(current, dpll, walksat, solving));
</script>

<section class="card sat-top">
  <div class="segmented" id="scenarios" role="group" aria-label="Сценарий">
    {#each SCENARIO_LIST as item (item.id)}
      <button
        type="button"
        class={item.id === scenario ? "active" : ""}
        data-action="scenario"
        data-scenario={item.id}
        data-focus-key={`scenario-${item.id}`}
        aria-pressed={item.id === scenario ? "true" : "false"}
        onclick={() => onScenario(item.id)}
      >{item.label}</button>
    {/each}
  </div>
  <div class="sat-pipeline" id="pipeline" role="list" aria-label="Конвейер SAT">
    {#each stages as stage, index (stage.label)}
      {#if index}<span class="sat-pipe-arrow" aria-hidden="true">→</span>{/if}
      <div class={`sat-pipe-stage ${stage.state}`} role="listitem">
        <span class="sat-pipe-kicker">{stage.label}</span>
        <b class="sat-pipe-value">{stage.value}</b>
      </div>
    {/each}
  </div>
</section>
