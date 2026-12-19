<script lang="ts">
  import { nodePorts, portKey } from "../../../domain/circuit/netlist";
  import Block from "./Block.svelte";
  import Gate from "./Gate.svelte";
  import { wirePath } from "./geometry";
  import {
    EDITOR_HEIGHT,
    EDITOR_WIDTH,
    nodeGeometry,
    wireRoute,
  } from "./node-geometry";

  let {
    circuit,
    values = {},
    nodeValues = {},
    selected = null,
    onselect = (_item) => {},
    onmovenode = (_id, _x, _y) => {},
    onconnect = (_from, _to) => {},
    ondelete = () => {},
  } = $props();

  let svgEl = $state(null);
  let dragging = $state(null);
  let pendingFrom = $state(null);

  $effect(() => {
    void circuit;
    pendingFrom = null;
  });

  const layout = $derived(
    circuit.nodes.map((node) => ({
      node,
      geometry: nodeGeometry(node, nodeValues[node.id]),
    })),
  );

  const portPositions = $derived.by(() => {
    const positions: Record<string, { x: number; y: number }> = {};
    for (const { node, geometry } of layout) {
      const ports = nodePorts(node.kind);
      ports.inputs.forEach((port, index) => {
        const point = geometry.inputs[index];
        if (point) positions[portKey(node.id, port.id)] = point;
      });
      ports.outputs.forEach((port, index) => {
        const point = geometry.outputs[index];
        if (point) positions[portKey(node.id, port.id)] = point;
      });
    }
    return positions;
  });

  const wireViews = $derived(
    circuit.wires.map((wire) => {
      const from = portPositions[portKey(wire.from.node, wire.from.port)];
      const to = portPositions[portKey(wire.to.node, wire.to.port)];
      return {
        wire,
        points: from && to ? wireRoute(from, to) : [],
      };
    }),
  );

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function toSvg(event) {
    const matrix = svgEl?.getScreenCTM();
    if (!matrix || !svgEl) return { x: 0, y: 0 };
    const point = svgEl.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return { x: local.x, y: local.y };
  }

  function tone(value) {
    return value === 1 ? "is-on" : "is-off";
  }

  function wireValue(wire) {
    return values[portKey(wire.from.node, wire.from.port)] ?? 0;
  }

  function startDrag(event, node) {
    if (event.button !== 0) return;
    event.stopPropagation();
    onselect({ type: "node", id: node.id });
    const point = toSvg(event);
    dragging = { id: node.id, dx: point.x - node.x, dy: point.y - node.y };
    svgEl?.setPointerCapture?.(event.pointerId);
  }

  function moveNode(event) {
    if (!dragging) return;
    const point = toSvg(event);
    const node = circuit.nodes.find((item) => item.id === dragging.id);
    if (!node) return;
    const geometry = nodeGeometry(node);
    const x = clamp(Math.round(point.x - dragging.dx), 8, EDITOR_WIDTH - geometry.w - 8);
    const y = clamp(Math.round(point.y - dragging.dy), 8, EDITOR_HEIGHT - geometry.h - 8);
    onmovenode(dragging.id, x, y);
  }

  function endDrag(event) {
    if (!dragging) return;
    svgEl?.releasePointerCapture?.(event.pointerId);
    dragging = null;
  }

  function selectWire(event, wire) {
    event.stopPropagation();
    onselect({ type: "wire", id: wire.id });
  }

  function clearSelection(event) {
    event?.stopPropagation?.();
    pendingFrom = null;
    onselect(null);
  }

  function clickPort(event, node, portId, direction) {
    event.stopPropagation();
    if (direction === "out") {
      if (pendingFrom?.node === node.id && pendingFrom?.port === portId) {
        pendingFrom = null;
      } else {
        pendingFrom = { node: node.id, port: portId };
      }
      onselect({ type: "node", id: node.id });
      return;
    }
    if (pendingFrom && pendingFrom.node !== node.id) {
      const from = pendingFrom;
      pendingFrom = null;
      onconnect(from, { node: node.id, port: portId });
    } else {
      onselect({ type: "node", id: node.id });
    }
  }

  function keydown(event) {
    if (event.key === "Escape") {
      pendingFrom = null;
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && selected) {
      event.preventDefault();
      pendingFrom = null;
      ondelete();
    }
  }

</script>

<div class="circ-editor-wrap">
  <svg
    bind:this={svgEl}
    class="circ-editor-svg"
    viewBox={`0 0 ${EDITOR_WIDTH} ${EDITOR_HEIGHT}`}
    role="application"
    aria-label="Редактор логической схемы"
    tabindex="0"
    onpointermove={moveNode}
    onpointerup={endDrag}
    onpointercancel={endDrag}
    onkeydown={keydown}
  >
    <defs>
      <pattern id="circ-grid" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M 20 0 L 0 0 0 20" class="circ-editor-grid" />
      </pattern>
    </defs>
    <rect
      class="circ-editor-bg"
      width={EDITOR_WIDTH}
      height={EDITOR_HEIGHT}
      fill="url(#circ-grid)"
      onpointerdown={clearSelection}
    />

    {#each wireViews as view (view.wire.id)}
      {@const selectedWire = selected?.type === "wire" && selected.id === view.wire.id}
      <g class:is-selected={selectedWire}>
        <path
          class="circ-wire-hit"
          d={wirePath(view.points)}
          onpointerdown={(event) => selectWire(event, view.wire)}
        />
        <path
          class={`circ-wire ${tone(wireValue(view.wire))} ${selectedWire ? "is-selected" : ""}`}
          d={wirePath(view.points)}
        />
      </g>
    {/each}

    {#each layout as { node, geometry } (node.id)}
      <g
        class={`circ-node ${selected?.type === "node" && selected.id === node.id ? "is-selected" : ""}`}
        onpointerdown={(event) => startDrag(event, node)}
      >
        <rect
          class="circ-node-outline"
          x={geometry.x - 7}
          y={geometry.y - 7}
          width={geometry.w + 14}
          height={geometry.h + 14}
          rx="6"
        />
        {#if geometry.render === "gate"}
          <Gate
            kind={geometry.gateKind}
            x={node.x}
            y={node.y}
            w={geometry.w}
            h={geometry.h}
            label={node.label}
          />
        {:else}
          <Block
            x={node.x}
            y={node.y}
            w={geometry.w}
            h={geometry.h}
            title={geometry.title}
            sub={geometry.sub}
            inputs={geometry.inputs}
            outputs={geometry.outputs}
            inputLabels={geometry.inputLabels}
            outputLabels={geometry.outputLabels}
          />
        {/if}
      </g>
    {/each}

    {#each layout as { node, geometry } (node.id)}
      {@const ports = nodePorts(node.kind)}
      {#each ports.inputs as port, index (port.id)}
        {@const point = geometry.inputs[index]}
        {#if point}
          <circle
            class={`circ-port-hit circ-port-in ${pendingFrom && pendingFrom.node !== node.id ? "is-ready" : ""}`}
            cx={point.x}
            cy={point.y}
            r="17"
            role="button"
            tabindex="0"
            aria-label={`Вход ${port.label || port.id} узла ${node.label || node.id}`}
            onclick={(event) => clickPort(event, node, port.id, "in")}
            onkeydown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                clickPort(event, node, port.id, "in");
              }
            }}
            onpointerdown={(event) => event.stopPropagation()}
          />
          <circle
            class={`circ-port circ-port-in ${pendingFrom && pendingFrom.node !== node.id ? "is-ready" : ""}`}
            cx={point.x}
            cy={point.y}
            r="4.2"
            aria-hidden="true"
          />
        {/if}
      {/each}
      {#each ports.outputs as port, index (port.id)}
        {@const point = geometry.outputs[index]}
        {#if point}
          <circle
            class={`circ-port-hit circ-port-out ${pendingFrom?.node === node.id && pendingFrom?.port === port.id ? "is-pending" : ""}`}
            cx={point.x}
            cy={point.y}
            r="17"
            role="button"
            tabindex="0"
            aria-label={`Выход ${port.label || port.id} узла ${node.label || node.id}`}
            onclick={(event) => clickPort(event, node, port.id, "out")}
            onkeydown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                clickPort(event, node, port.id, "out");
              }
            }}
            onpointerdown={(event) => event.stopPropagation()}
          />
          <circle
            class={`circ-port circ-port-out ${pendingFrom?.node === node.id && pendingFrom?.port === port.id ? "is-pending" : ""}`}
            cx={point.x}
            cy={point.y}
            r="4.2"
            aria-hidden="true"
          />
        {/if}
      {/each}
    {/each}
  </svg>
  <p class="circ-editor-hint">
    Кликните выходной порт, затем входной, чтобы провести провод. Вершины перетаскиваются; Delete удаляет выбранное.
  </p>
</div>
