<script>
  import Formula from "./Formula.svelte";

  let { text = "" } = $props();
  const parts = $derived(text.split("$"));
</script>

{#each parts as part, index (index)}
  {#if index % 2 === 1}
    <Formula tex={part} />
  {:else}
    {part}
  {/if}
{/each}
