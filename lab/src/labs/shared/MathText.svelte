<script lang="ts">
  import { splitInlineMath } from "../../core/math-text";
  import Formula from "./Formula.svelte";

  let { text }: { text: string } = $props();
  const parts = $derived(splitInlineMath(text));
</script>

{#each parts as part}
  {#if part.kind === "math"}<Formula tex={part.value} />{:else}{part.value}{/if}
{/each}
