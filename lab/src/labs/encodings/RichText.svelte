<script>
  import Formula from "../shared/Formula.svelte";

  let { text, class: className = "" } = $props();

  const parts = $derived.by(() => {
    const out = [];
    for (const part of text.split(/(\$[^$]*\$)/g)) {
      if (!part) continue;
      if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
        out.push({ math: true, value: part.slice(1, -1) });
      } else {
        out.push({ math: false, value: part });
      }
    }
    return out;
  });
</script>

<p class={className || undefined}>{#each parts as part}{#if part.math}<Formula tex={part.value} />{:else}{part.value}{/if}{/each}</p>
