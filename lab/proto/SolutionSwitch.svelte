<script>
  let { result, onSelect = () => {} } = $props();
</script>

{#if result.exact && result.solutions.length > 1}
  <div class="solution-switch">
    <span class="solution-meta">Вариант {result.solutionIndex + 1} из {result.solutions.length}</span>
    {#if result.solutions.length <= 12}
      <div class="solution-strip" role="tablist" aria-label="Равноценные минимальные варианты">
        {#each result.solutions as _solution, index}
          <button
            type="button"
            role="tab"
            class="solution-dot"
            class:active={index === result.solutionIndex}
            aria-selected={index === result.solutionIndex}
            aria-label={`Вариант ${index + 1}`}
            onclick={() => onSelect(index)}
          >{index + 1}</button>
        {/each}
      </div>
    {:else}
      <select
        class="solution-select"
        aria-label="Равноценные минимальные варианты"
        value={String(result.solutionIndex)}
        onchange={(event) => onSelect(Number(event.currentTarget.value))}
      >
        {#each result.solutions as _solution, index}
          <option value={String(index)}>Вариант {index + 1}</option>
        {/each}
      </select>
    {/if}
  </div>
{/if}
