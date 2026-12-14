<script>
  import { mapLayout } from "./domain";
  import Formula from "./Formula.svelte";

  let {
    state,
    highlight = [],
    covered = [],
    newOnes = [],
    remaining = [],
    onCell = () => {},
    compact = false,
  } = $props();

  const layout = $derived(mapLayout(state.n));
  const rowLabel = $derived(axisLabel(1, layout.rowBits));
  const colLabel = $derived(axisLabel(layout.rowBits + 1, layout.colBits));

  function axisLabel(start, bits) {
    return Array.from({ length: bits }, (_, index) => `x_${start + index}`).join(" ");
  }

  function grayBits(code, width) {
    return code.toString(2).padStart(width, "0");
  }
</script>

<div class="kmap-wrap" class:compact>
  <div class="kmap" style={`--cols:${layout.cols.length}`}>
    <div class="kmap-corner">
      <Formula tex={rowLabel} />
      <span class="axis-sep">/</span>
      <Formula tex={colLabel} />
    </div>
    {#each layout.cols as col}
      <div class="kmap-axis kmap-col-axis"><span class="gray">{grayBits(col, layout.colBits)}</span></div>
    {/each}
    {#each layout.rows as row}
      <div class="kmap-axis kmap-row-axis"><span class="gray">{grayBits(row, layout.rowBits)}</span></div>
      {#each layout.cols as col}
        {@const minterm = layout.mintermOf(row, col)}
        {@const value = state.cells[minterm]}
        <button
          type="button"
          class="kmap-cell v-{value === 'X' ? 'x' : value}"
          class:is-hl={highlight.includes(minterm)}
          class:is-covered={covered.includes(minterm)}
          class:is-new={newOnes.includes(minterm)}
          class:is-remaining={remaining.includes(minterm)}
          onclick={() => onCell(minterm)}
          aria-label={`m${minterm}: ${value}`}
          title={`m_${minterm} = ${value}`}
        >
          <span class="cell-value">{value}</span>
          <span class="cell-minterm">m{minterm}</span>
        </button>
      {/each}
    {/each}
  </div>
  <div class="kmap-legend">
    <span><i class="sw v1"></i>1</span>
    <span><i class="sw v0"></i>0</span>
    <span><i class="sw vx"></i>X</span>
    <span class="legend-hint">клик по клетке: 0 → 1 → X</span>
  </div>
</div>
