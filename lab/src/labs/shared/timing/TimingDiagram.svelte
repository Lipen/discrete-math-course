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
      ctx.fillText(String(index), x, height - 10);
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
    if (getMotion() && signals.length > 0 && steps > 0) {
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
      <canvas
        class="timing-canvas"
        bind:this={canvasEl}
        style={`width:${width}px;height:${height}px`}
        role="img"
        aria-label={`${ariaLabel}. ${summary}`}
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
      {#if onSelectStep}
        <span class="timing-hint">Клик по столбцу выбирает шаг.</span>
      {/if}
    </div>
  {/if}
</div>
