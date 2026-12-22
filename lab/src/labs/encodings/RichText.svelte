<script>
  import Formula from "../shared/Formula.svelte";

  let { text, class: className = "" } = $props();

  const parts = $derived.by(() => {
    const raw = [];
    for (const part of text.split(/(\$[^$]*\$)/g)) {
      if (!part) continue;
      if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
        raw.push({ math: true, value: part.slice(1, -1), suffix: "" });
      } else {
        raw.push({ math: false, value: part, suffix: "" });
      }
    }
    const out = [];
    for (let index = 0; index < raw.length; index++) {
      const part = raw[index];
      if (!part.math) {
        out.push(part);
        continue;
      }
      const next = raw[index + 1];
      if (next && !next.math) {
        const punctuation = /^[.,;:!?]+/.exec(next.value);
        if (punctuation) {
          part.suffix = punctuation[0];
          next.value = next.value.slice(part.suffix.length);
          if (!next.value) index++;
        }
      }
      out.push(part);
    }
    return out;
  });
</script>

<p class={className || undefined}>{#each parts as part}{#if part.math}<span class="enc-nowrap"><Formula tex={part.value} />{part.suffix}</span>{:else}{part.value}{/if}{/each}</p>
