<script lang="ts">
  import { nodePorts, portKey } from "../../../domain/circuit/netlist";
  import Block from "./Block.svelte";
  import Gate from "./Gate.svelte";
  import { EDITOR_HEIGHT, EDITOR_WIDTH, nodeGeometry } from "./node-geometry";
  import { routeWires, snapToGrid, WIRE_GRID, wirePathWithHops } from "./wire-router";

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

  const geometryLayout = $derived(
    circuit.nodes.map((node) => ({
      node,
      geometry: nodeGeometry(node),
    })),
  );

  const layout = $derived(
    circuit.nodes.map((node) => ({
      node,
      geometry: nodeGeometry(node, nodeValues[node.id]),
    })),
  );

  const portPositions = $derived.by(() => {
    const positions: Record<string, { x: number; y: number }> = {};
    for (const { node, geometry } of geometryLayout) {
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

  const routeResult = $derived.by(() => {
    const requestWires = circuit.wires
      .map((wire) => {
        const from = portPositions[portKey(wire.from.node, wire.from.port)];
        const to = portPositions[portKey(wire.to.node, wire.to.port)];
        if (!from || !to) return null;
        return {
          id: wire.id,
          from,
          to,
          sourceKey: portKey(wire.from.node, wire.from.port),
          fromNode: wire.from.node,
          toNode: wire.to.node,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    const obstacles = geometryLayout.map(({ node, geometry }) => ({
      id: node.id,
      x: geometry.x,
      y: geometry.y,
      w: geometry.w,
      h: geometry.h,
    }));
    return routeWires(requestWires, obstacles, {
      width: EDITOR_WIDTH,
      height: EDITOR_HEIGHT,
    });
  });

  const wireViews = $derived(
    circuit.wires.map((wire) => {
      const routed = routeResult.wires[wire.id];
      const points = routed?.points ?? [];
      const hops = routed?.hops ?? [];
      return {
        wire,
        points,
        hops,
        path: points.length ? wirePathWithHops(points, hops) : "",
      };
    }),
  );

  function junctionValue(junction) {
    const wire = circuit.wires.find((item) => item.id === junction.wireId);
    return wire ? wireValue(wire) : 0;
  }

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
    const margin = WIRE_GRID * 3;
    const x = clamp(
      snapToGrid(point.x - dragging.dx),
      margin,
      EDITOR_WIDTH - geometry.w - margin,
    );
    const y = clamp(
      snapToGrid(point.y - dragging.dy),
      margin,
      EDITOR_HEIGHT - geometry.h - margin,
    );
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
      <pattern id="circ-grid-minor" width={WIRE_GRID} height={WIRE_GRID} patternUnits="userSpaceOnUse">
        <path d={`M ${WIRE_GRID} 0 H 0 V ${WIRE_GRID}`} class="circ-editor-grid-minor" />
      </pattern>
      <pattern
        id="circ-grid-major"
        width={WIRE_GRID * 5}
        height={WIRE_GRID * 5}
        patternUnits="userSpaceOnUse"
      >
        <path d={`M ${WIRE_GRID * 5} 0 H 0 V ${WIRE_GRID * 5}`} class="circ-editor-grid-major" />
      </pattern>
    </defs>
    <rect
      class="circ-editor-bg"
      width={EDITOR_WIDTH}
      height={EDITOR_HEIGHT}
      fill="url(#circ-grid-minor)"
      onpointerdown={clearSelection}
    />
    <rect
      class="circ-editor-grid-major-bg"
      width={EDITOR_WIDTH}
      height={EDITOR_HEIGHT}
      fill="url(#circ-grid-major)"
      pointer-events="none"
    />

    {#each wireViews as view (view.wire.id)}
      {@const selectedWire = selected?.type === "wire" && selected.id === view.wire.id}
      <g class:is-selected={selectedWire}>
        <path
          class="circ-wire-hit"
          d={view.path}
          onpointerdown={(event) => selectWire(event, view.wire)}
        />
        <path
          class={`circ-wire ${tone(wireValue(view.wire))} ${selectedWire ? "is-selected" : ""}`}
          d={view.path}
        />
      </g>
    {/each}

    {#each routeResult.junctions as junction (`${junction.sourceKey}:${junction.x}:${junction.y}`)}
      <circle
        class={`circ-junction ${tone(junctionValue(junction))}`}
        cx={junction.x}
        cy={junction.y}
        r="3.4"
        aria-hidden="true"
      />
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
    Кликните выходной порт, затем входной, чтобы провести провод. Узлы прилипают к сетке 8 px.
    Пересечения показываются перемычками, разветвления — точками. Вершины перетаскиваются, Delete удаляет выбранное.
  </p>
</div>
