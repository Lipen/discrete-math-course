<script>
  let { mode, history } = $props();

  const LEFT = 70;
  const MIN_COL = 36;
  const ROW = 34;
  const TOP = 24;
  const BOTTOM = 24;
  let scrollEl = $state(null);
  let available = $state(0);
  const COL = $derived(
    Math.max(MIN_COL, (available - LEFT - 18) / Math.max(history.length, 1)),
  );

  function bit(value) {
    if (value === true || value === 1 || value === "1") return "1";
    if (value === false || value === 0 || value === "0") return "0";
    return "x";
  }

  const rowDefs = $derived(
    mode === "sr"
      ? [
          { label: "S", get: (sample) => bit(sample.inputs.s) },
          { label: "R", get: (sample) => bit(sample.inputs.r) },
          { label: "Q", get: (sample) => bit(sample.q) },
          { label: "Q̄", get: (sample) => bit(sample.qbar) },
        ]
      : mode === "dlatch"
        ? [
            { label: "D", get: (sample) => bit(sample.inputs.d) },
            { label: "C", get: (sample) => bit(sample.inputs.c) },
            { label: "S′", get: (sample) => bit(sample.sGate) },
            { label: "R′", get: (sample) => bit(sample.rGate) },
            { label: "Q", get: (sample) => bit(sample.q) },
          ]
        : [
            { label: "D", get: (sample) => bit(sample.inputs.d) },
            { label: "C", get: (sample) => bit(sample.inputs.c) },
            { label: "M", get: (sample) => bit(sample.master) },
            { label: "Q", get: (sample) => bit(sample.q) },
          ],
  );

  const width = $derived(LEFT + Math.max(1, history.length) * COL + 18);
  const height = $derived(TOP + rowDefs.length * ROW + BOTTOM);

  $effect(() => {
    const el = scrollEl;
    if (!el) return;
    const update = () => {
      const style = getComputedStyle(el);
      const horizontalPadding =
        (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0);
      available = Math.max(0, el.clientWidth - horizontalPadding);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  });

  $effect(() => {
    const count = history.length;
    const widthValue = available;
    if (!scrollEl || count === 0 || widthValue === 0) return;
    scrollEl.scrollLeft =
      scrollEl.scrollWidth > scrollEl.clientWidth ? scrollEl.scrollWidth : 0;
  });

  function yAt(rowIndex, value) {
    const base = TOP + rowIndex * ROW;
    if (value === "1") return base + 8;
    if (value === "0") return base + 24;
    return base + 16;
  }
</script>

<div class="seq-wave-scroll" bind:this={scrollEl}>
  <svg
    class="seq-wave"
    viewBox={`0 0 ${width} ${height}`}
    width={width}
    height={height}
    role="img"
    aria-label="Временная диаграмма входов и выходов"
  >
    {#each history as sample, index}
      <rect
        class="seq-wave-col"
        class:is-current={index === history.length - 1}
        x={LEFT + index * COL}
        y={TOP - 2}
        width={COL}
        height={rowDefs.length * ROW + 2}
      />
    {/each}

    {#each rowDefs as row, rowIndex}
      <text class="seq-wave-label" x="8" y={TOP + rowIndex * ROW + 16}>{row.label}</text>
      {#each history as sample, index}
        {@const value = row.get(sample)}
        {@const y = yAt(rowIndex, value)}
        <line
          class={`seq-wave-line ${value === "1" ? "is-high" : value === "0" ? "is-low" : "is-x"}`}
          x1={LEFT + index * COL}
          x2={LEFT + (index + 1) * COL}
          y1={y}
          y2={y}
        />
        {#if value === "x"}
          <text class="seq-wave-x" x={LEFT + index * COL + COL / 2} y={TOP + rowIndex * ROW + 21}>×</text>
        {/if}
      {/each}
      {#each history as sample, index}
        {#if index > 0}
          {@const previous = row.get(history[index - 1])}
          {@const current = row.get(sample)}
          {#if previous !== current}
            <line
              class={`seq-wave-edge ${previous === "x" || current === "x" ? "is-x" : ""}`}
              x1={LEFT + index * COL}
              x2={LEFT + index * COL}
              y1={yAt(rowIndex, previous === "x" ? "1" : previous)}
              y2={yAt(rowIndex, current === "x" ? "0" : current)}
            />
          {/if}
        {/if}
      {/each}
    {/each}

    {#each history as sample, index}
      <text
        class="seq-wave-tick"
        class:is-current={index === history.length - 1}
        x={LEFT + index * COL + COL / 2}
        y={height - 6}
      >
        {sample.t}
      </text>
    {/each}
  </svg>
</div>
