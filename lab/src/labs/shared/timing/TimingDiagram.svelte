<script lang="ts">
  import { onMount } from "svelte";
  import { getMotion, onMotion } from "../../../core/motion";
  import type { TimingBit, TimingSignal, TimingSignalKind } from "./types";

  interface Props {
    signals?: TimingSignal[];
    steps?: number;
    activeStep?: number | null;
    onSelectStep?: ((step: number) => void) | null;
    ariaLabel?: string;
  }

  let {
    signals = [],
    steps = 0,
    activeStep = null,
    onSelectStep = null,
    ariaLabel = "Временная диаграмма",
  }: Props = $props();

  interface Palette {
    ink: string;
    muted: string;
    accent: string;
    accentSoft: string;
    green: string;
    amber: string;
    lineSoft: string;
  }

  interface Tween {
    from: number[][];
    to: number[][];
    start: number;
    duration: number;
  }

  const labelWidth = 98;
  const rightPad = 16;
  const topPad = 20;
  const rowHeight = 34;
  const bottomPad = 26;
  const minColumn = 52;
  const duration = 260;

  let hostEl = $state<HTMLDivElement | null>(null);
  let scrollEl = $state<HTMLDivElement | null>(null);
  let canvasEl = $state<HTMLCanvasElement | null>(null);
  let transient = $state(false);
  let available = $state(0);
  let palette = $state<Palette>({
    ink: "#1d2733",
    muted: "#6d6a63",
    accent: "#2447ff",
    accentSoft: "#dfe5ff",
    green: "#1f7a56",
    amber: "#b45309",
    lineSoft: "#ddd6c8",
  });

  let displayed: number[][] = [];
  let tween: Tween | null = null;
  let frame = 0;

  const width = $derived(
    Math.max(
      available || 340,
      labelWidth + Math.max(steps, 1) * minColumn + rightPad,
    ),
  );
  const height = $derived(topPad + Math.max(signals.length, 1) * rowHeight + bottomPad);
  const columnWidth = $derived((width - labelWidth - rightPad) / Math.max(steps, 1));

  const summary = $derived(
    signals
      .map((signal) => {
        const bits = Array.from({ length: max(0, steps) }, (_, index) => signal.samples[index] ?? 0);
        return `${signal.label}: ${bits.join(" ")}`;
      })
      .join("; "),
  );
  function hasSlotHazard(signal: TimingSignal, index: number): boolean {
    const slots = signal.transients?.[index];
    if (!slots || slots.length === 0) return false;
    const sample = signal.samples[index] ?? 0;
    const previous = index === 0 ? (slots[0] ?? sample) : (signal.samples[index - 1] ?? 0);
    return slots.some((bit) => bit !== "X" && bit !== sample && bit !== previous);
  }
  const hasHazard = $derived(
    transient && signals.some((signal) => signal.samples.some((_, index) => hasSlotHazard(signal, index))),
  );

  function max(a: number, b: number): number {
    return Math.max(a, b);
  }

  function levelOf(bit: TimingBit | undefined): number {
    if (bit === "X") return 0.5;
    return bit === 1 ? 1 : 0;
  }

  function kindColor(kind: TimingSignalKind): string {
    if (kind === "input") return palette.accent;
    if (kind === "output") return palette.green;
    return palette.ink;
  }

  function drawTransientRow(
    ctx: CanvasRenderingContext2D,
    signal: TimingSignal,
    values: number[],
    rowTop: number,
    yHigh: number,
    yLow: number,
    plotLeft: number,
    plotRight: number,
    column: number,
    color: string,
  ): void {
    const count = Math.max(0, steps);
    if (count === 0) return;
    const rampWidth = Math.min(column * 0.28, 36);
    const clampX = (x: number) => Math.max(plotLeft, Math.min(plotRight, x));
    const bitAt = (index: number): TimingBit => signal.samples[index] ?? 0;
    const yOf = (value: number) => yLow - value * (yLow - yHigh);
    const centerY = rowTop + rowHeight / 2 + 1;

    interface Slot {
      x0: number;
      x1: number;
      bit: TimingBit;
      y: number;
      glitch: boolean;
    }
    const entries: Slot[] = [];
    for (let index = 0; index < count; index++) {
      const sampleBit = bitAt(index);
      const raw = signal.transients?.[index];
      const slotBits = raw && raw.length > 0 ? raw : [sampleBit];
      const previousBit = index === 0 ? (slotBits[0] ?? sampleBit) : bitAt(index - 1);
      const slotCount = slotBits.length;
      // Задержка распространения занимает только начало шага, а установившийся
      // уровень (последний под-слот) тянется до конца столбца.
      const transientWidth = slotCount > 1 ? column * 0.36 : 0;
      const slotStep = slotCount > 1 ? transientWidth / (slotCount - 1) : 0;
      const columnStart = plotLeft + index * column;
      for (let slotIndex = 0; slotIndex < slotCount; slotIndex++) {
        const bit = slotBits[slotIndex] ?? sampleBit;
        let value = levelOf(bit);
        if (bit === "X") value = 0.5;
        else if (bit === sampleBit) value = values[index] ?? levelOf(bit);
        else if (index > 0 && bit === previousBit) value = values[index - 1] ?? levelOf(bit);
        const isLast = slotIndex === slotCount - 1;
        entries.push({
          x0: columnStart + (slotCount > 1 && !isLast ? slotIndex * slotStep : transientWidth),
          x1: columnStart + (slotCount > 1 && !isLast ? (slotIndex + 1) * slotStep : column),
          bit,
          y: yOf(value),
          glitch: bit !== "X" && bit !== sampleBit && bit !== previousBit,
        });
      }
    }

    interface Run {
      left: number;
      right: number;
      bit: TimingBit;
      y: number;
      glitch: boolean;
    }
    const runs: Run[] = [];
    for (const entry of entries) {
      const last = runs[runs.length - 1];
      if (last && last.bit === entry.bit && last.glitch === entry.glitch && Math.abs(last.y - entry.y) < 0.01) {
        last.right = entry.x1;
      } else {
        runs.push({
          left: entry.x0,
          right: entry.x1,
          bit: entry.bit,
          y: entry.y,
          glitch: entry.glitch,
        });
      }
    }

    for (const run of runs) {
      if (run.bit !== "X" && !run.glitch) continue;
      const left = clampX(run.left);
      const right = clampX(run.right);
      if (right <= left) continue;
      ctx.save();
      ctx.globalAlpha = run.glitch ? 0.12 : 0.15;
      ctx.fillStyle = palette.amber;
      ctx.fillRect(left, yHigh - 1, right - left, yLow - yHigh + 2);
      ctx.restore();
    }

    let previousY: number | null = null;
    for (const run of runs) {
      const isX = run.bit === "X";
      const isGlitch = run.glitch;
      ctx.strokeStyle = isX || isGlitch ? palette.amber : color;
      ctx.lineWidth = isX ? 1.8 : isGlitch ? 2.4 : 2.2;
      ctx.setLineDash(isX ? [5, 4] : []);
      let segStart = clampX(run.left);
      if (previousY !== null && Math.abs(previousY - run.y) > 0.01) {
        const start = clampX(run.left);
        const runWidth = clampX(run.right) - start;
        const edgeWidth = Math.min(rampWidth, runWidth);
        if (edgeWidth > 0.5) {
          const end = start + edgeWidth;
          ctx.beginPath();
          ctx.moveTo(start, previousY);
          ctx.bezierCurveTo(
            start + edgeWidth * 0.42,
            previousY,
            start + edgeWidth * 0.58,
            run.y,
            end,
            run.y,
          );
          ctx.stroke();
          segStart = end;
        }
      }
      const segEnd = clampX(run.right);
      if (segEnd > segStart) {
        ctx.beginPath();
        ctx.moveTo(segStart, run.y);
        ctx.lineTo(segEnd, run.y);
        ctx.stroke();
      }
      previousY = run.y;
    }
    ctx.setLineDash([]);
    ctx.fillStyle = palette.amber;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    for (let index = 0; index < count; index++) {
      if (bitAt(index) !== "X") continue;
      const colLeft = plotLeft + index * column;
      const colRight = colLeft + column;
      for (const run of runs) {
        if (run.bit !== "X") continue;
        const left = clampX(Math.max(run.left, colLeft));
        const right = clampX(Math.min(run.right, colRight));
        if (right > left) ctx.fillText("×", (left + right) / 2, centerY);
      }
    }
  }

  function readPalette(): void {
    const host = hostEl ?? document.documentElement;
    const style = getComputedStyle(host);
    const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
    palette = {
      ink: read("--ink", "#1d2733"),
      muted: read("--muted", "#6d6a63"),
      accent: read("--accent", "#2447ff"),
      accentSoft: read("--accent-soft", "#dfe5ff"),
      green: read("--green", "#1f7a56"),
      amber: read("--amber", "#b45309"),
      lineSoft: read("--line-soft", "#ddd6c8"),
    };
  }

  function targetRows(): number[][] {
    return signals.map((signal) =>
      Array.from({ length: Math.max(steps, 1) }, (_, index) => levelOf(signal.samples[index] ?? 0)),
    );
  }

  function tweenRows(now: number): number[][] {
    if (!tween) return displayed;
    const progress = Math.min(1, (now - tween.start) / tween.duration);
    const eased = 1 - (1 - progress) ** 3;
    return tween.to.map((row, rowIndex) =>
      row.map((target, index) => {
        const sourceRow = tween?.from[rowIndex];
        const source =
          sourceRow && index < sourceRow.length
            ? sourceRow[index]
            : sourceRow && sourceRow.length
              ? sourceRow[sourceRow.length - 1]
              : 0;
        return source + (target - source) * eased;
      }),
    );
  }

  function draw(now: number): void {
    const canvas = canvasEl;
    if (!canvas || width < 1 || height < 1) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const rows = tweenRows(now);
    const plotLeft = labelWidth;
    const plotRight = width - rightPad;
    const column = columnWidth;

    if (activeStep !== null && activeStep >= 0 && activeStep < steps) {
      ctx.fillStyle = palette.accentSoft;
      ctx.fillRect(plotLeft + activeStep * column, 2, column, height - 4);
    }

    if (steps > 1) {
      ctx.save();
      ctx.strokeStyle = palette.muted;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let index = 1; index < steps; index++) {
        const x = Math.round(plotLeft + index * column) + 0.5;
        ctx.moveTo(x, topPad - 4);
        ctx.lineTo(x, height - bottomPad + 2);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = '600 12px "JetBrains Mono", monospace';
    for (let rowIndex = 0; rowIndex < signals.length; rowIndex++) {
      const signal = signals[rowIndex];
      const rowTop = topPad + rowIndex * rowHeight;
      const centerY = rowTop + rowHeight / 2;
      ctx.fillStyle = palette.ink;
      ctx.fillText(signal.label, 6, centerY + 1);

      const railY = rowTop + rowHeight - 8;
      ctx.strokeStyle = palette.lineSoft;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, railY);
      ctx.lineTo(plotRight, railY);
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.font = '10.5px "JetBrains Mono", monospace';
    for (let index = 0; index < steps; index++) {
      const x = plotLeft + (index + 0.5) * column;
      ctx.fillStyle = activeStep === index ? palette.accent : palette.muted;
      ctx.fillText(String(index + 1), x, height - 10);
    }

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let rowIndex = 0; rowIndex < signals.length; rowIndex++) {
      const signal = signals[rowIndex];
      const rowTop = topPad + rowIndex * rowHeight;
      const yHigh = rowTop + 7;
      const yLow = rowTop + rowHeight - 10;
      const values = rows[rowIndex] ?? [];
      const color = kindColor(signal.kind);
      if (transient) {
        drawTransientRow(ctx, signal, values, rowTop, yHigh, yLow, plotLeft, plotRight, column, color);
        continue;
      }

      let previousY = yLow - (values[0] ?? 0) * (yLow - yHigh);
      for (let index = 0; index < steps; index++) {
        const x0 = plotLeft + index * column;
        const x1 = x0 + column;
        const value = values[index] ?? 0;
        const y = yLow - value * (yLow - yHigh);
        const isX = signal.samples[index] === "X";

        ctx.strokeStyle = isX ? palette.amber : color;
        ctx.lineWidth = isX ? 1.8 : 2.2;
        ctx.setLineDash(isX ? [5, 4] : []);
        ctx.beginPath();
        if (index === 0) {
          ctx.moveTo(x0, y);
        } else {
          ctx.moveTo(x0, previousY);
          ctx.lineTo(x0, y);
        }
        ctx.lineTo(x1, y);
        ctx.stroke();

        if (isX) {
          ctx.setLineDash([]);
          ctx.fillStyle = palette.amber;
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillText("×", x0 + column / 2, rowTop + rowHeight / 2 + 1);
        }
        previousY = y;
      }
    }
    ctx.setLineDash([]);
  }

  function tick(now: number): void {
    if (tween && now - tween.start >= tween.duration) {
      displayed = tween.to;
      tween = null;
    }
    draw(now);
    if (tween) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
    }
  }

  function requestDraw(): void {
    if (frame) return;
    frame = requestAnimationFrame(tick);
  }

  function animateToNext(): void {
    const next = targetRows();
    const now = performance.now();
    const previous = tweenRows(now);
    const from = next.map((row, rowIndex) => {
      const sourceRow = previous[rowIndex];
      return row.map((value, index) => {
        if (sourceRow && index < sourceRow.length) return sourceRow[index];
        if (sourceRow && sourceRow.length) return sourceRow[sourceRow.length - 1];
        return value;
      });
    });
    if (getMotion() && !transient && signals.length > 0 && steps > 0) {
      tween = { from, to: next, start: now, duration };
      displayed = next;
    } else {
      tween = null;
      displayed = next;
    }
    requestDraw();
  }

  function selectAt(event: MouseEvent): void {
    if (!onSelectStep || !canvasEl || steps === 0) return;
    const rect = canvasEl.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * width;
    const index = Math.floor((x - labelWidth) / columnWidth);
    if (index >= 0 && index < steps) onSelectStep(index);
  }

  $effect(() => {
    void signals;
    void steps;
    animateToNext();
  });

  $effect(() => {
    void activeStep;
    requestDraw();
  });

  $effect(() => {
    void transient;
    if (transient && tween) {
      displayed = tween.to;
      tween = null;
    }
    requestDraw();
  });

  $effect(() => {
    void width;
    void height;
    requestDraw();
  });

  onMount(() => {
    readPalette();
    const ro = new ResizeObserver((entries) => {
      available = entries[0]?.contentRect.width ?? 0;
      requestDraw();
    });
    if (scrollEl) ro.observe(scrollEl);
    const mo = new MutationObserver(() => {
      readPalette();
      requestDraw();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const offMotion = onMotion((enabled) => {
      if (!enabled && tween) {
        displayed = tween.to;
        tween = null;
      }
      requestDraw();
    });
    return () => {
      ro.disconnect();
      mo.disconnect();
      offMotion();
      if (frame) cancelAnimationFrame(frame);
    };
  });
</script>

<div class="timing" bind:this={hostEl}>
  {#if steps === 0 || signals.length === 0}
    <div class="timing-empty">Пока нет данных для временной диаграммы.</div>
  {:else}
    <div class="timing-scroll" bind:this={scrollEl}>
      <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role (холст-диаграмма с aria-label; выбор шага дублируется таблицей) -->
      <canvas
        class="timing-canvas"
        bind:this={canvasEl}
        style={`width:${width}px;height:${height}px`}
        role="img"
        aria-label={`${ariaLabel}. ${summary}${transient ? ". Переходный процесс: наклонные фронты и задержка распространения." : ""}${hasHazard ? " Выброс-газард выделен янтарным." : ""}`}
        onclick={selectAt}
      ></canvas>
    </div>
    <div class="timing-legend">
      {#if signals.some((signal) => signal.kind === "input")}
        <span><i class="timing-key is-input"></i>входы</span>
      {/if}
      {#if signals.some((signal) => signal.kind === "output")}
        <span><i class="timing-key is-output"></i>выходы</span>
      {/if}
      {#if signals.some((signal) => signal.samples.includes("X"))}
        <span><i class="timing-key is-x"></i>X — гонка</span>
      {/if}
      {#if hasHazard}
        <span><i class="timing-key is-hazard"></i>выброс (газард)</span>
      {/if}
      <div class="timing-legend-tail">
        {#if onSelectStep}
          <span class="timing-hint">Клик по столбцу выбирает шаг.</span>
        {/if}
        <button
          type="button"
          class="timing-toggle"
          aria-pressed={transient}
          title="Наклонные фронты и задержка распространения"
          onclick={() => (transient = !transient)}
        >Переходный процесс</button>
      </div>
    </div>
  {/if}
</div>
