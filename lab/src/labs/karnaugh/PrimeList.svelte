<script>
  import Formula from "../shared/Formula.svelte";

  let { result, selected = [], activePrime = -1, onSelect = () => {}, onClear = () => {} } = $props();

  const rows = $derived(
    result.primes
      .map((prime, index) => ({ prime, index, position: selected.indexOf(index) }))
      .sort((a, b) => {
        const aSelected = a.position >= 0;
        const bSelected = b.position >= 0;
        if (aSelected && bSelected) return a.position - b.position;
        if (aSelected !== bSelected) return aSelected ? -1 : 1;
        return a.index - b.index;
      }),
  );

  function leave(event) {
    const node = event.currentTarget;
    if (node instanceof HTMLElement && node.matches(":hover")) return;
    if (document.activeElement === node) return;
    onClear();
  }

  function blur(event) {
    const node = event.currentTarget;
    if (node instanceof HTMLElement && node.matches(":hover")) return;
    onClear();
  }
</script>

<div class="prime-list" role="list">
  {#if !result.primes.length}
    <p class="empty">{result.form === "dnf" ? "Простых импликантов нет: функция тождественно 0." : "Простых импликат нет: функция тождественно 1."}</p>
  {/if}
  {#each rows as { prime, index, position }}
    {@const ordinal = position + 1}
    {@const isSelected = position >= 0}
    {@const colorClass = isSelected ? `term-${(ordinal - 1) % 12}` : "term-free"}
    {@const multi = result.exact && result.solutions.length > 1}
    {@const inOther = multi && !isSelected && result.solutions.some((solution, solutionIndex) => solutionIndex !== result.solutionIndex && solution.selected.includes(index))}
    <button
      type="button"
      class={`prime-row ${colorClass}`}
      class:is-active={activePrime === index}
      class:is-selected={isSelected}
      class:is-essential={prime.essential}
      aria-pressed={activePrime === index}
      onclick={() => onSelect(index)}
      onmouseenter={() => onSelect(index)}
      onmouseleave={leave}
      onfocus={() => onSelect(index)}
      onblur={blur}
    >
      <span class={`term-swatch ${colorClass}`} class:is-empty={!isSelected}>{isSelected ? ordinal : ""}</span>
      <span class="prime-term"><Formula tex={result.form === "dnf" ? prime.term : prime.clause} /></span>
      <span class="prime-status">
        {#if prime.essential}
          <span class="tag" title="Входит в каждый минимальный набор">существенная</span>
        {:else if isSelected}
          <span class="tag tag-ok">{multi ? "в этом варианте" : "в минимуме"}</span>
        {:else if inOther}
          <span class="tag tag-alt">в другом варианте</span>
        {:else}
          <span class="tag tag-free">свободная</span>
        {/if}
      </span>
      <span class="prime-meta">
        <span class="prime-covers">m{prime.covers.join(", m")}</span>
        <span class="prime-lit">{prime.literals} лит.</span>
      </span>
    </button>
  {/each}
</div>
