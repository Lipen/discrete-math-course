<script>
  let { result, onSelect = () => {} } = $props();
</script>

{#if result.exact && result.solutions.length > 1}
  <div class="solution-switch">
    <div class="solution-head">
      <span class="solution-label">Минимальные варианты</span>
      <span class="solution-meta">Вариант {result.solutionIndex + 1} из {result.solutions.length}</span>
    </div>
    {#if result.solutions.length <= 8}
      <div class="solution-tabs" role="tablist" aria-label="Равноценные минимальные варианты">
        {#each result.solutions as solution, index}
          <button
            type="button"
            role="tab"
            class="solution-tab"
            class:active={index === result.solutionIndex}
            aria-selected={index === result.solutionIndex}
            aria-label={`Вариант ${index + 1}`}
            title={solution.formula}
            onclick={() => onSelect(index)}
          >Вариант {index + 1}</button>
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
