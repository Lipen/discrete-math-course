<script>
  import { renderTex } from "../shared/katex";

  let { tex, display = false } = $props();
  let html = $derived(renderTex(tex, display));
</script>

<span class={display ? "math-display" : "math-inline"}>{@html html}</span>
