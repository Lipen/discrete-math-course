<script lang="ts">
  import {
    defaultInputs,
    nodePorts,
    nodeValue,
    portKey,
    resetState,
    settle,
  } from "../../../domain/circuit/netlist";
  import Block from "./Block.svelte";
  import Gate from "./Gate.svelte";
  import { EDITOR_HEIGHT, EDITOR_WIDTH, nodeGeometry } from "./node-geometry";
  import { routeWires, wirePathWithHops } from "./wire-router";

  let { circuit } = $props();

  const values = $derived(settle(circuit, defaultInputs(circuit), resetState(circuit)).values);
  const nodeValues = $derived.by(() => {
    const map = {};
    for (const node of circuit.nodes) {
      if (node.kind === "input" || node.kind === "output") {
        map[node.id] = nodeValue(circuit, values, node.id);
      }
    }
    return map;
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
    const positions = {};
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
      return {
        wire,
        path: routed ? wirePathWithHops(routed.points, routed.hops) : "",
        value: values[portKey(wire.from.node, wire.from.port)] ?? 0,
      };
    }),
  );

  const bounds = $derived.by(() => {
    if (layout.length === 0) return { x: 0, y: 0, w: 300, h: 180 };
    const xs: number[] = [];
    const ys: number[] = [];
    for (const { geometry } of layout) {
      xs.push(geometry.x, geometry.x + geometry.w);
      ys.push(geometry.y, geometry.y + geometry.h);
    }
    for (const routed of Object.values(routeResult.wires)) {
      for (const point of routed.points) {
        xs.push(point.x);
        ys.push(point.y);
      }
    }
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);
    return { x: minX - 16, y: minY - 16, w: maxX - minX + 32, h: maxY - minY + 32 };
  });
</script>

<svg
  class="circ-preview"
  viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`}
  role="img"
  aria-label="Превью схемы"
>
  {#each wireViews as view (view.wire.id)}
    <path class={`circ-wire ${view.value === 1 ? "is-on" : "is-off"}`} d={view.path} />
  {/each}
  {#each layout as { node, geometry } (node.id)}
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
  {/each}
</svg>
