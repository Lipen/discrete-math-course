<script>
  import { untrack } from "svelte";
  import { mapLayout } from "./domain";
  import { buildCubeScene, drawCube } from "./cube";
  import Formula from "../shared/Formula.svelte";

  let {
    model,
    primes = [],
    selected = [],
    activePrime = -1,
    onLayer = () => {},
  } = $props();

  const layout = $derived(mapLayout(model.n));
  const baseDim = $derived(Math.min(model.n, 4));
  const baseLabel = $derived(baseDim === 1 ? "x1" : `x1…x${baseDim}`);
  const layerVars = $derived(
    Array.from({ length: layout.layerBits }, (_, index) => `x_${layout.baseBits + 1 + index}`).join(
      " ",
    ),
  );
  const layerLabel = $derived(
    Array.from({ length: layout.layerBits }, (_, index) => `x${layout.baseBits + 1 + index}`).join(
      ", ",
    ),
  );
  const layerExpr = $derived(
    layout.layerBits > 0
      ? `${Array.from({ length: layout.layerBits }, (_, index) => `x${layout.baseBits + 1 + index}`).join("")} = ${model.layer.toString(2).padStart(layout.layerBits, "0")}`
      : "",
  );

  const initialDim = untrack(() => Math.min(model.n, 4));
  let yaw = $state(-0.55);
  let pitch = $state(initialDim === 4 ? 0 : 0.35);
  let twist = $state(0);
  let lastDim = initialDim;
  let drag = null;
  let stageEl = $state();
  let canvasEl = $state();
  let size = $state({ width: 0, height: 0 });
  let palette = $state(null);

  const scene = $derived(
    buildCubeScene({
      n: model.n,
      cells: model.cells,
      layer: model.layer,
      primes,
      selected,
      activePrime,
      yaw,
      pitch,
      twist,
      width: size.width,
      height: size.height,
    }),
  );

  function grayBits(code, width) {
    return code.toString(2).padStart(width, "0");
  }

  function resetView() {
    yaw = -0.55;
    pitch = baseDim === 4 ? 0 : 0.35;
    twist = 0;
  }

  $effect(() => {
    const dim = Math.min(model.n, 4);
    if (dim !== lastDim) {
      lastDim = dim;
      resetView();
    }
  });

  function startDrag(event) {
    const target = event.currentTarget;
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    target?.focus?.();
    try {
      target?.setPointerCapture?.(event.pointerId);
    } catch {
      // Захват не критичен: указатель уже на канве.
    }
    drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch };
  }

  function moveDrag(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    yaw = drag.yaw - dx * 0.008;
    pitch = Math.max(-1.25, Math.min(1.25, drag.pitch + dy * 0.008));
  }

  function endDrag(event) {
    if (!drag) return;
    if (event?.pointerId !== undefined && event.pointerId !== drag.pointerId) return;
    const pointerId = drag.pointerId;
    drag = null;
    try {
      const target = event?.currentTarget ?? canvasEl;
      if (target?.hasPointerCapture?.(pointerId)) target.releasePointerCapture(pointerId);
    } catch {
      // Захват уже мог быть потерян.
    }
  }

  function handleKey(event) {
    if (event.key === "ArrowLeft") {
      yaw -= 0.12;
      event.preventDefault();
    } else if (event.key === "ArrowRight") {
      yaw += 0.12;
      event.preventDefault();
    } else if (event.key === "ArrowUp") {
      pitch = Math.max(-1.25, pitch - 0.1);
      event.preventDefault();
    } else if (event.key === "ArrowDown") {
      pitch = Math.min(1.25, pitch + 0.1);
      event.preventDefault();
    } else if (event.key === "Home") {
      resetView();
      event.preventDefault();
    }
  }

  function readPalette() {
    const host = document.querySelector(".lab-app") ?? document.body;
    const root = getComputedStyle(host);
    const read = (name) => root.getPropertyValue(name).trim();
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:absolute;left:-9999px;top:-9999px;width:24px;height:24px;visibility:hidden;pointer-events:none";
    host.appendChild(probe);
    const readVar = (className, name) => {
      probe.className = className;
      return getComputedStyle(probe).getPropertyValue(name).trim();
    };
    const terms = Array.from({ length: 12 }, (_, index) => ({
      color: readVar(`term-${index}`, "--term-color"),
      soft: readVar(`term-${index}`, "--term-soft"),
      ink: readVar(`term-${index}`, "--term-ink"),
    }));
    const free = {
      color: readVar("term-free", "--term-color"),
      soft: readVar("term-free", "--term-soft"),
      ink: readVar("term-free", "--term-ink"),
    };
    const nodeColor = (className) => {
      probe.className = `kmap-cell ${className}`;
      const style = getComputedStyle(probe);
      return {
        fill: style.backgroundColor,
        border: style.borderTopColor,
        text: style.color,
      };
    };
    const result = {
      terms,
      free,
      paper: read("--paper"),
      ink: read("--ink"),
      muted: read("--muted"),
      line: read("--line"),
      value0: nodeColor("v-0"),
      value1: nodeColor("v-1"),
      valueX: nodeColor("v-x"),
    };
    probe.remove();
    return result;
  }

  $effect(() => {
    const stage = stageEl;
    if (!stage) return;
    const measure = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        size = { width: rect.width, height: rect.height };
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  });

  let themeVersion = $state(0);

  $effect(() => {
    const observer = new MutationObserver(() => {
      themeVersion += 1;
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  });

  $effect(() => {
    themeVersion;
    palette = readPalette();
  });

  $effect(() => {
    const canvas = canvasEl;
    if (!canvas || !palette || size.width < 1 || size.height < 1) return;
    drawCube(canvas, scene, palette);
  });
</script>

<div class="cube-view">
  <div class="cube-toolbar">
    <div class="cube-title">
      Куб состояний
      <span class="muted">· {baseLabel}{#if layout.layerBits > 0}{" · "}слой {layerExpr}{/if}</span>
    </div>
    <div class="btn-row">
      <button type="button" class="ghost" onclick={resetView}>Сброс ракурса</button>
    </div>
  </div>

  {#if layout.layerBits > 0}
    <div class="cube-layers" role="group" aria-label="Слой куба">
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

  {#if baseDim === 4}
    <label class="cube-twist">
      <span>4D-поворот</span>
      <input
        type="range"
        min="-180"
        max="180"
        step="1"
        value={String(Math.round((twist * 180) / Math.PI))}
        oninput={(event) => {
          twist = (Number(event.currentTarget.value) * Math.PI) / 180;
        }}
      />
      <span class="cube-twist-value">{Math.round((twist * 180) / Math.PI)}°</span>
    </label>
  {/if}

  <div class="cube-stage" bind:this={stageEl}>
    <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role (холст куба с aria-label; вращение дублируется ползунками) -->
    <canvas
      class="cube-canvas"
      bind:this={canvasEl}
      role="img"
      tabindex="0"
      aria-label="Куб состояний: вершины — минтермы, цветные рёбра — выбранные термы. Потяните, чтобы вращать; стрелки тоже вращают."
      onpointerdown={startDrag}
      onpointermove={moveDrag}
      onpointerup={endDrag}
      onpointercancel={endDrag}
      onlostpointercapture={endDrag}
      onkeydown={handleKey}
    ></canvas>
  </div>

  <p class="cube-note">
    Вершина — набор {baseLabel}; ребро соединяет наборы, различающиеся одним битом.
    Цветные рёбра — выбранные термы, точки под вершиной — все термы, которые её покрывают.
    {#if layout.layerBits > 0}
      Слой фиксирует {layerLabel}; куб показывает 4D-срез.
    {:else if baseDim === 4}
      Четвёртая координата проецируется перспективой; ползунок 4D-поворота меняет ракурс.
    {/if}
    Потяните, чтобы вращать.
  </p>
</div>
