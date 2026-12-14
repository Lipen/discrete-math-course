<script>
  import { PRESETS } from "./domain";

  let { state, actions, compact = false } = $props();
  const current = $derived(PRESETS.find((preset) => preset.id === state.preset)?.label ?? "своя карта");
</script>

<div class="controls" class:compact>
  <div class="control-group">
    <span class="control-label">Переменные</span>
    <div class="seg" role="group" aria-label="Число переменных">
      {#each [3, 4, 5, 6] as count}
        <button
          type="button"
          class:active={state.n === count}
          aria-pressed={state.n === count}
          onclick={() => actions.setN(count)}
        >{count}</button>
      {/each}
    </div>
  </div>
  <div class="control-group sample-control">
    <span class="control-label">Образец</span>
    <button type="button" class="sample-button" onclick={() => actions.openPicker()}>
      <span class="sample-name">{current}</span>
      <span class="sample-open">выбрать образец</span>
    </button>
  </div>
</div>
