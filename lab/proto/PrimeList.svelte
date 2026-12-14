<script>
  import Formula from "./Formula.svelte";

  let { result, activePrime = 0, onSelect = () => {} } = $props();
</script>

<div class="prime-list" role="list">
  {#if !result.primes.length}
    <p class="empty">Простых импликантов нет: функция тождественно 0.</p>
  {/if}
  {#each result.primes as prime, index}
    <button
      type="button"
      class="prime-row"
      class:is-active={activePrime === index}
      class:is-essential={prime.essential}
      aria-pressed={activePrime === index}
      onclick={() => onSelect(index)}
      onmouseenter={() => onSelect(index)}
      onfocus={() => onSelect(index)}
    >
      <Formula tex={prime.term} />
      {#if prime.essential}<span class="tag">существенная</span>{/if}
      <span class="prime-covers">m{prime.ones.join(", m")}</span>
    </button>
  {/each}
</div>
