<script>
  let { trace = [], signals = [] } = $props();

  const minColumnWidth = 52;
  const labelWidth = 90;
  const rowHeight = 34;
  const topPad = 26;
  const bottomPad = 22;

  let scrollEl = $state(null);
  let available = $state(0);
  const columnWidth = $derived(
    Math.max(
      minColumnWidth,
      (available - labelWidth - 18) / Math.max(trace.length, 1),
    ),
  );
  const width = $derived(labelWidth + Math.max(trace.length, 1) * columnWidth + 18);
  const height = $derived(topPad + Math.max(signals.length, 1) * rowHeight + bottomPad);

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
    const count = trace.length;
    const widthValue = available;
    if (!scrollEl || count === 0 || widthValue === 0) return;
    scrollEl.scrollLeft =
      scrollEl.scrollWidth > scrollEl.clientWidth ? scrollEl.scrollWidth : 0;
  });

  function rowY(index) {
    return topPad + index * rowHeight;
  }

  function highY(index) {
    return rowY(index) + 7;
  }

  function lowY(index) {
    return rowY(index) + rowHeight - 10;
  }

  function sampleValue(sample, signal) {
    return sample?.values[signal.id] ?? 0;
  }

  function levelPath(signal, signalIndex) {
    if (trace.length === 0) return "";
    const yHigh = highY(signalIndex);
    const yLow = lowY(signalIndex);
    const parts = [];
    let previous = null;
    for (let index = 0; index < trace.length; index++) {
      const bit = sampleValue(trace[index], signal);
      const x0 = labelWidth + index * columnWidth;
      const x1 = x0 + columnWidth;
      const y = bit === 1 ? yHigh : yLow;
      if (previous === null) {
        parts.push(`M ${x0} ${y}`);
      } else if (previous !== bit) {
        const prevY = previous === 1 ? yHigh : yLow;
        parts.push(`V ${y}`);
      }
      parts.push(`H ${x1}`);
      previous = bit;
    }
    return parts.join(" ");
  }
</script>

<div class="circ-wave-wrap">
  {#if trace.length <= 1 || signals.length === 0}
    <div class="circ-wave-empty">
      <b>Исходное состояние</b>
      <span>Переключите вход — после первого события здесь появится временная диаграмма.</span>
    </div>
  {:else}
    <div class="circ-wave-scroll" bind:this={scrollEl}>
      <svg
        class="circ-wave-svg"
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="img"
        aria-label="Временная диаграмма сигналов"
      >
        <rect
          class="circ-wave-current"
          x={labelWidth + (trace.length - 1) * columnWidth}
          y="4"
          width={columnWidth}
          height={height - 8}
        />
        {#each signals as signal, signalIndex (signal.id)}
          <text class={`circ-wave-label is-${signal.kind}`} x="8" y={rowY(signalIndex) + 19}>
            {signal.label}
            {#if signal.kind === "input"}(вход){/if}
          </text>
          <line
            class="circ-wave-rail"
            x1={labelWidth}
            x2={width - 10}
            y1={rowY(signalIndex) + rowHeight - 2}
            y2={rowY(signalIndex) + rowHeight - 2}
          />
          <path
            class={`circ-wave-signal is-${signal.kind}`}
            d={levelPath(signal, signalIndex)}
          />
        {/each}
        {#each trace as sample, index (sample.time)}
          <text
            class="circ-wave-time"
            x={labelWidth + index * columnWidth + columnWidth / 2}
            y={height - 6}
            text-anchor="middle"
          >
            {sample.time}
          </text>
        {/each}
      </svg>
    </div>
    <div class="circ-wave-legend">
      <span><i class="circ-wave-key is-input"></i>входы</span>
      <span><i class="circ-wave-key is-output"></i>выходы</span>
      <span class="circ-wave-note">
        {#if trace.length <= 1}
          Показано исходное состояние: переключите вход, чтобы добавить события.
        {:else}
          Каждое переключение входа — новый столбец. Последний столбец выделен.
        {/if}
      </span>
    </div>
  {/if}
</div>
