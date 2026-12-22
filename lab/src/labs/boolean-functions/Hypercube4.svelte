<script lang="ts">
  import { buildHypercube4Scene } from "./hypercube4";

  let {
    values,
    witness = null,
    neighbors = new Set<number>(),
    onToggle = (_m: number) => {},
  } = $props();

  const width = 480;
  const height = 380;

  let yaw = $state(0);
  let pitch = $state(0.45);
  let twist = $state(0);
  let drag = $state<{ pointerId: number; x: number; y: number; yaw: number; pitch: number } | null>(
    null,
  );
  let svgEl = $state<SVGSVGElement | null>(null);

  const scene = $derived(buildHypercube4Scene({ width, height, yaw, pitch, twist }));
  const twistDegrees = $derived(Math.round((twist * 180) / Math.PI));

  function resetView(): void {
    yaw = 0;
    pitch = 0.45;
    twist = 0;
  }

  function startDrag(event: PointerEvent): void {
    const target = event.target as Element | null;
    if (target?.closest?.(".hc4-node")) return;
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    svgEl?.focus?.();
    try {
      svgEl?.setPointerCapture?.(event.pointerId);
    } catch {
      // Захват не критичен: слушатели pointer*-событий остаются на svg.
    }
    drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch };
  }

  function moveDrag(event: PointerEvent): void {
    if (!drag || event.pointerId !== drag.pointerId) return;
    yaw = drag.yaw - (event.clientX - drag.x) * 0.008;
    pitch = Math.max(-1.25, Math.min(1.25, drag.pitch + (event.clientY - drag.y) * 0.008));
  }

  function endDrag(event: PointerEvent): void {
    if (!drag) return;
    if (event && event.pointerId !== drag.pointerId) return;
    const pointerId = drag.pointerId;
    drag = null;
    try {
      if (svgEl?.hasPointerCapture?.(pointerId)) svgEl.releasePointerCapture(pointerId);
    } catch {
      // Захват уже мог быть потерян браузером.
    }
  }

  function handleKey(event: KeyboardEvent): void {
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

  function handleNodeKey(event: KeyboardEvent, m: number): void {
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      event.stopPropagation();
      onToggle(m);
    }
  }
</script>

<div class="hc4">
  <div class="hc4-controls">
    <label class="hc4-twist">
      <span>4D-поворот</span>
      <input
        type="range"
        min="-180"
        max="180"
        step="1"
        value={String(twistDegrees)}
        oninput={(event) => {
          twist = (Number(event.currentTarget.value) * Math.PI) / 180;
        }}
      />
      <output>{twistDegrees}°</output>
    </label>
    <button type="button" class="ghost" onclick={resetView}>Сброс ракурса</button>
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex (вращение гиперкуба с клавиатуры; svg не входит в интерактивные роли Svelte) -->
  <svg
    class="hc4-svg"
    viewBox={`0 0 ${width} ${height}`}
    role="group"
    tabindex="0"
    aria-label="Четырёхмерный гиперкуб: 16 вершин и 32 ребра. Потяните, чтобы вращать; стрелки тоже вращают."
    bind:this={svgEl}
    onpointerdown={startDrag}
    onpointermove={moveDrag}
    onpointerup={endDrag}
    onpointercancel={endDrag}
    onlostpointercapture={endDrag}
    onkeydown={handleKey}
  >
    {#each scene.edges as edge (edge.key)}
      <line
        class={`hc4-edge${edge.kind === 0 ? " is-fourth" : ""}`}
        x1={edge.x1}
        y1={edge.y1}
        x2={edge.x2}
        y2={edge.y2}
      />
    {/each}

    {#each scene.vertices as vertex (vertex.m)}
      {@const bit = values[vertex.m] ?? 0}
      <g
        class={`hc-node hc4-node ${bit === 1 ? "is-one" : "is-zero"}${witness === vertex.m ? " is-witness" : ""}${neighbors.has(vertex.m) ? " is-neighbor" : ""}`}
        role="button"
        tabindex="0"
        data-m={vertex.m}
        data-focus-key={`cube-${vertex.m}`}
        aria-label={`минтерм ${vertex.bits}, значение ${bit}, переключить`}
        aria-pressed={bit === 1}
        onclick={() => onToggle(vertex.m)}
        onkeydown={(event) => handleNodeKey(event, vertex.m)}
      >
        <circle class="hc4-vertex" cx={vertex.x} cy={vertex.y} r="13.5" />
        <text class="hc4-bits" x={vertex.x} y={vertex.y - 1.5}>{vertex.bits}</text>
        <text class="hc4-value" x={vertex.x} y={vertex.y + 8}>{bit}</text>
      </g>
    {/each}
  </svg>
</div>
