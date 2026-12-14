<script>
  import { renderTex } from "./katex";

  let { tex, display = false, tone = "" } = $props();
  let html = $derived(renderTex(tex, display));
</script>

<span class="formula {tone}" class:formula-display={display}>{@html html}</span>
