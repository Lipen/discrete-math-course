<script>
  import Formula from "../shared/Formula.svelte";

  let { result, activePrime = -1, onSelect = () => {}, onClear = () => {} } = $props();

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

<div class="term-formula" aria-label={result.form === "dnf" ? "Минимальная ДНФ" : "Минимальная КНФ"}>
  {#if !result.terms.length}
    <Formula tex={result.form === "dnf" ? "0" : "1"} />
  {:else}
    <span class="formula-prefix"><Formula tex="f =" /></span>
    {#each result.terms as term, position}
      {@const primeIndex = result.selected[position]}
      <button
        type="button"
        class={`formula-term term-${position % 12}`}
        class:is-active={activePrime === primeIndex}
        onclick={() => onSelect(primeIndex)}
        onmouseenter={() => onSelect(primeIndex)}
        onmouseleave={leave}
        onfocus={() => onSelect(primeIndex)}
        onblur={blur}
      >
        <span class={`term-no term-${position % 12}`}>{position + 1}</span>
        <Formula tex={result.form === "dnf" ? term.term : term.clause} />
      </button>
      {#if position < result.terms.length - 1}
        <span class="formula-or"><Formula tex={result.form === "dnf" ? "\\lor" : "\\land"} /></span>
      {/if}
    {/each}
  {/if}
</div>
