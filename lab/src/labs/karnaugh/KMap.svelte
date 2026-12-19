<script>
  import { mapLayout } from "./domain";
  import { renderFrames } from "./frames";
  import { longPress } from "../../core/gestures";
  import Formula from "../shared/Formula.svelte";

  let {
    model,
    primes = [],
    selected = [],
    activePrime = -1,
    highlight = [],
    covered = [],
    newOnes = [],
    remaining = [],
    onCell = () => {},
    onLayer = () => {},
    compact = false,
  } = $props();

  const layout = $derived(mapLayout(model.n));
  const activeOrdinal = $derived(activePrime >= 0 ? selected.indexOf(activePrime) : -1);
  const activeCovers = $derived(
    activePrime >= 0 && primes[activePrime] ? new Set(primes[activePrime].covers) : new Set(),
  );
  const activeColorClass = $derived(
    activePrime < 0 ? "" : activeOrdinal >= 0 ? `term-${activeOrdinal % 12}` : "term-free",
  );
  const termPips = $derived(buildTermPips(primes, selected));
  const rowLabel = $derived(axisLabel(1, layout.rowBits));
  const colLabel = $derived(axisLabel(layout.rowBits + 1, layout.colBits));
  const layerVars = $derived(
    Array.from({ length: layout.layerBits }, (_, index) => `x_${layout.baseBits + 1 + index}`).join(" "),
  );
  const layerLabel = $derived(
    Array.from({ length: layout.layerBits }, (_, index) => `x${layout.baseBits + 1 + index}`).join(", "),
  );

  let gridEl = $state();

  $effect(() => {
    const grid = gridEl;
    if (!grid) return;
    const request = {
      grid,
      rows: layout.rows,
      cols: layout.cols,
      colBits: layout.colBits,
      layerBits: layout.layerBits,
      layer: model.layer,
      primes,
      selected,
      activePrime,
    };
    const draw = () => renderFrames(request);
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(grid);
    window.addEventListener("resize", draw);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", draw);
    };
  });

  function buildTermPips(allPrimes, selectedIndices) {
    const map = new Map();
    selectedIndices.forEach((primeIndex, position) => {
      const prime = allPrimes[primeIndex];
      if (!prime) return;
      for (const minterm of prime.covers) {
        const list = map.get(minterm);
        if (list) {
          if (!list.includes(position)) list.push(position);
        } else {
          map.set(minterm, [position]);
        }
      }
    });
    return map;
  }

  function cellClass(value, minterm) {
    const base = `kmap-cell v-${value === "X" ? "x" : value}`;
    return activeCovers.has(minterm) ? `${base} is-term-active ${activeColorClass}` : base;
  }

  function axisLabel(start, bits) {
    return Array.from({ length: bits }, (_, index) => `x_${start + index}`).join(" ");
  }

  function grayBits(code, width) {
    return code.toString(2).padStart(width, "0");
  }
</script>

<div class="kmap-wrap" class:compact>
  {#if layout.layerBits > 0}
    <div class="kmap-layers" role="group" aria-label="Слой карты">
      <span class="layer-caption">Слой</span>
      {#each layout.layers as layer}
        <button
          type="button"
          class="layer-btn"
          class:active={model.layer === layer}
          aria-pressed={model.layer === layer}
          onclick={() => onLayer(layer)}
        >
          <Formula tex={`${layerVars} = ${grayBits(layer, layout.layerBits)}`} />
        </button>
      {/each}
    </div>
  {/if}
  <div class="kmap" bind:this={gridEl} style={`--cols:${layout.cols.length}`}>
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
        {@const minterm = layout.mintermOf(row, col, model.layer)}
        {@const value = model.cells[minterm]}
        {@const pips = termPips.get(minterm) ?? []}
        <button
          type="button"
          data-m={minterm}
          class={cellClass(value, minterm)}
          class:is-hl={highlight.includes(minterm)}
          class:is-covered={covered.includes(minterm)}
          class:is-new={newOnes.includes(minterm)}
          class:is-remaining={remaining.includes(minterm)}
          onclick={(event) => onCell(minterm, event.shiftKey)}
          use:longPress={{ onLongPress: () => onCell(minterm, true) }}
          aria-label={`m${minterm}: ${value}; клик — 0 или 1, долгое нажатие, Shift или ПКМ — X`}
          title={`m_${minterm} = ${value} · клик: 0 ↔ 1 · долгое нажатие / Shift / ПКМ: X ↔ 0/1`}
        >
          <span class="cell-value">{value}</span>
          <span class="cell-minterm">m{minterm}</span>
          <span class="cell-terms" aria-hidden="true">
            {#each pips as position}
              <i class={`term-pip term-${position % 12}${position === activeOrdinal ? " is-active-pip" : ""}`}></i>
            {/each}
          </span>
        </button>
      {/each}
    {/each}
  </div>
  <div class="kmap-legend">
    <span><i class="sw v1"></i>1</span>
    <span><i class="sw v0"></i>0</span>
    <span><i class="sw vx"></i>X</span>
    <span class="legend-hint">клик: 0 ↔ 1 · долгое нажатие / Shift / ПКМ: X ↔ 0/1</span>
  </div>
  <p class="kmap-note">
    Карта замкнута в тор: верхний край соседний с нижним, левый с правым.
    {#if layout.layerBits > 0}Слои различаются {layerLabel}.{/if}
  </p>
</div>
