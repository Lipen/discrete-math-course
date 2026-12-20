<script lang="ts">
  interface Bar {
    label: string;
    value: string;
    height: number;
    tone: "pos" | "neg" | "zero";
  }

  let { bars, label }: { bars: Bar[]; label: string } = $props();
</script>

<div class="gf-bars" role="img" aria-label={label}>
  {#each bars as bar, index (index)}
    <span
      aria-hidden="true"
      class={`gf-bar is-${bar.tone}`}
      style={`height:${bar.height}%`}
      title={`${bar.label} = ${bar.value}`}
    ></span>
  {/each}
</div>

<style>
  .gf-bars {
    display: flex;
    align-items: flex-end;
    gap: 4px;
    height: 104px;
    padding: 8px 8px 4px;
    border: 1px solid var(--line);
    background: var(--surface);
    border-radius: 2px;
    overflow: hidden;
  }

  .gf-bar {
    flex: 1 1 0;
    min-width: 4px;
    border-radius: 2px 2px 0 0;
    transition: height 0.18s ease;
    opacity: 0.9;
  }

  .gf-bar.is-pos {
    background: var(--accent);
  }

  .gf-bar.is-neg {
    background: var(--red);
  }

  .gf-bar.is-zero {
    background: var(--muted);
    opacity: 0.35;
  }

  :global(html[data-motion="off"]) .gf-bar {
    transition: none;
  }
</style>
