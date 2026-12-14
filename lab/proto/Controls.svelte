<script>
  import { PRESETS } from "./domain";

  let { state, actions, compact = false } = $props();
  const available = $derived(PRESETS.filter((preset) => preset.n === state.n));
</script>

<div class="controls" class:compact>
  <div class="control-group">
    <span class="control-label">Переменные</span>
    <div class="seg" role="group" aria-label="Число переменных">
      {#each [3, 4] as count}
        <button
          type="button"
          class:active={state.n === count}
          aria-pressed={state.n === count}
          onclick={() => actions.setN(count)}
        >{count}</button>
      {/each}
    </div>
  </div>
  <label class="control-group">
    <span class="control-label">Образец</span>
    <select value={state.preset} onchange={(event) => actions.setPreset(event.currentTarget.value)}>
      {#if !available.some((preset) => preset.id === state.preset)}
        <option value="custom">своя</option>
      {/if}
      {#each available as preset}
        <option value={preset.id}>{preset.label}</option>
      {/each}
    </select>
  </label>
</div>
