/* Deterministic layered auto-layout for schematic nodes. */

import type { Circuit, CircuitNode } from "../../../domain/circuit/netlist";
import { nodePorts } from "../../../domain/circuit/netlist";
import { EDITOR_HEIGHT, EDITOR_WIDTH, type NodeGeometry, nodeGeometry } from "./node-geometry";
import { snapToGrid, WIRE_GRID } from "./wire-router";

const MARGIN = WIRE_GRID * 3;
const MAX_COL_GAP = WIRE_GRID * 25;
const MAX_ROW_GAP = WIRE_GRID * 6;
const NODE_GAP = WIRE_GRID;

interface PlacedNode {
  node: CircuitNode;
  geometry: NodeGeometry;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function geometryFor(node: CircuitNode, x = node.x, y = node.y): NodeGeometry {
  return nodeGeometry({ ...node, x, y });
}

function computeLayers(circuit: Circuit): Map<string, number> {
  const layers = new Map<string, number>();
  const incoming = new Map<string, number>();
  const outgoing = new Map<string, string[]>();

  for (const node of circuit.nodes) {
    layers.set(node.id, 0);
    incoming.set(node.id, 0);
    outgoing.set(node.id, []);
  }
  for (const wire of circuit.wires) {
    if (wire.from.node === wire.to.node) continue;
    if (!layers.has(wire.from.node) || !layers.has(wire.to.node)) continue;
    outgoing.get(wire.from.node)?.push(wire.to.node);
    incoming.set(wire.to.node, (incoming.get(wire.to.node) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const node of circuit.nodes) {
    if ((incoming.get(node.id) ?? 0) === 0) queue.push(node.id);
  }
  const resolved = new Set<string>();
  while (queue.length) {
    const id = queue.shift();
    if (!id) break;
    resolved.add(id);
    const fromLayer = layers.get(id) ?? 0;
    for (const next of outgoing.get(id) ?? []) {
      layers.set(next, Math.max(layers.get(next) ?? 0, fromLayer + 1));
      const left = (incoming.get(next) ?? 0) - 1;
      incoming.set(next, left);
      if (left === 0) queue.push(next);
    }
  }

  let maxResolved = 0;
  for (const id of resolved) maxResolved = Math.max(maxResolved, layers.get(id) ?? 0);
  for (const node of circuit.nodes) {
    if (resolved.has(node.id)) continue;
    // Feedback cycles and their descendants: put them in the last column.
    layers.set(node.id, maxResolved + 1);
  }
  const minimum = Math.min(...layers.values(), 0);
  for (const [id, value] of layers) layers.set(id, value - minimum);
  return layers;
}

function nodeAnchorY(node: CircuitNode, y: number): number {
  return y + geometryFor(node, node.x, y).h / 2;
}

function orderColumn(
  column: CircuitNode[],
  neighbors: Map<string, string[]>,
  anchors: Map<string, number>,
  currentOrder: Map<string, number>,
): CircuitNode[] {
  const scored = column.map((node, index) => {
    const list = (neighbors.get(node.id) ?? []).filter((id) => anchors.has(id));
    const score = list.length
      ? list.reduce((sum, id) => sum + (anchors.get(id) ?? 0), 0) / list.length
      : nodeAnchorY(node, node.y);
    return { node, score, index };
  });
  scored.sort(
    (a, b) => a.score - b.score || (currentOrder.get(a.node.id) ?? a.index) - (currentOrder.get(b.node.id) ?? b.index),
  );
  return scored.map((item) => item.node);
}

export function layoutCircuit(circuit: Circuit): Circuit {
  if (!circuit.nodes.length) return circuit;

  const layers = computeLayers(circuit);
  const layerCount = Math.max(...Array.from(layers.values()), 0) + 1;
  const columns: CircuitNode[][] = Array.from({ length: layerCount }, () => []);
  for (const node of circuit.nodes) columns[layers.get(node.id) ?? 0].push(node);

  const geometries = new Map<string, NodeGeometry>();
  for (const node of circuit.nodes) geometries.set(node.id, nodeGeometry(node));

  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  for (const wire of circuit.wires) {
    if (wire.from.node === wire.to.node) continue;
    if (!geometries.has(wire.from.node) || !geometries.has(wire.to.node)) continue;
    if (!outgoing.has(wire.from.node)) outgoing.set(wire.from.node, []);
    if (!incoming.has(wire.to.node)) incoming.set(wire.to.node, []);
    outgoing.get(wire.from.node)?.push(wire.to.node);
    incoming.get(wire.to.node)?.push(wire.from.node);
  }

  const anchors = new Map<string, number>();
  const order = new Map<string, number>();
  for (const node of circuit.nodes) {
    anchors.set(node.id, nodeAnchorY(node, node.y));
    order.set(node.id, node.y);
  }
  for (const column of columns) column.sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));

  for (let pass = 0; pass < 3; pass++) {
    for (let index = 1; index < columns.length; index++) {
      columns[index] = orderColumn(columns[index], incoming, anchors, order);
    }
    for (let index = columns.length - 2; index >= 0; index--) {
      columns[index] = orderColumn(columns[index], outgoing, anchors, order);
    }
    for (const column of columns) {
      column.forEach((node, idx) => {
        order.set(node.id, idx);
      });
    }
  }

  const availableHeight = EDITOR_HEIGHT - MARGIN * 2;
  const packedColumns: CircuitNode[][] = [];
  for (const column of columns) {
    if (!column.length) continue;
    let chunk: CircuitNode[] = [];
    let used = 0;
    for (const node of column) {
      const height = geometries.get(node.id)?.h ?? 0;
      const nextUsed = chunk.length ? used + NODE_GAP + height : height;
      if (chunk.length && nextUsed > availableHeight) {
        packedColumns.push(chunk);
        chunk = [node];
        used = height;
      } else {
        chunk.push(node);
        used = nextUsed;
      }
    }
    if (chunk.length) packedColumns.push(chunk);
  }

  const widths = packedColumns.map((column) => Math.max(...column.map((node) => geometries.get(node.id)?.w ?? 0)));
  const totalWidths = widths.reduce((sum, width) => sum + width, 0);
  const availableWidth = EDITOR_WIDTH - MARGIN * 2;
  const rawColumnGap =
    packedColumns.length > 1 ? Math.floor((availableWidth - totalWidths) / (packedColumns.length - 1)) : 0;
  const columnGap =
    packedColumns.length > 1 ? Math.floor(Math.max(0, Math.min(rawColumnGap, MAX_COL_GAP)) / WIRE_GRID) * WIRE_GRID : 0;
  const totalWidth = totalWidths + columnGap * Math.max(0, packedColumns.length - 1);
  let cursorX = MARGIN + Math.floor(Math.max(0, availableWidth - totalWidth) / 2 / WIRE_GRID) * WIRE_GRID;

  const placed = new Map<string, PlacedNode>();
  packedColumns.forEach((column, columnIndex) => {
    const x = cursorX;
    const heights = column.map((node) => geometries.get(node.id)?.h ?? 0);
    const sumHeights = heights.reduce((sum, height) => sum + height, 0);
    const rowGap =
      column.length > 1
        ? clamp(Math.floor((availableHeight - sumHeights) / (column.length - 1)), NODE_GAP, MAX_ROW_GAP)
        : 0;
    const totalHeight = sumHeights + rowGap * Math.max(0, column.length - 1);
    let cursorY = MARGIN + Math.floor(Math.max(0, availableHeight - totalHeight) / 2 / WIRE_GRID) * WIRE_GRID;
    column.forEach((node, index) => {
      const height = heights[index];
      const y = cursorY;
      const geometry = geometryFor(node, x, y);
      placed.set(node.id, { node: { ...node, x, y }, geometry });
      anchors.set(node.id, y + height / 2);
      cursorY = y + height + rowGap;
    });
    cursorX = x + widths[columnIndex] + columnGap;
  });

  const overlapsInColumn = (candidate: PlacedNode): boolean => {
    for (const other of placed.values()) {
      if (other.node.id === candidate.node.id) continue;
      if (Math.abs(other.node.x - candidate.node.x) >= WIRE_GRID) continue;
      const top = candidate.geometry.y;
      const bottom = candidate.geometry.y + candidate.geometry.h;
      const otherTop = other.geometry.y;
      const otherBottom = other.geometry.y + other.geometry.h;
      if (top < otherBottom + NODE_GAP && bottom + NODE_GAP > otherTop) return true;
    }
    return false;
  };

  const tryAlign = (nodeId: string, desiredPortY: number, portOffset: number) => {
    const current = placed.get(nodeId);
    if (!current) return;
    const y = clamp(
      snapToGrid(desiredPortY - portOffset),
      MARGIN,
      Math.max(MARGIN, snapToGrid(EDITOR_HEIGHT - MARGIN - current.geometry.h)),
    );
    if (Math.abs(y - current.node.y) < 0.01) return;
    const candidate: PlacedNode = {
      node: { ...current.node, y },
      geometry: geometryFor(current.node, current.node.x, y),
    };
    if (overlapsInColumn(candidate)) return;
    placed.set(nodeId, candidate);
  };

  const alignToIncoming = (node: CircuitNode) => {
    if (node.kind === "input" || node.kind === "output") return;
    const current = placed.get(node.id);
    if (!current) return;
    const ports = nodePorts(node.kind);
    const candidates: Array<{ y: number; distance: number }> = [];
    for (const wire of circuit.wires) {
      if (wire.to.node !== node.id) continue;
      const source = placed.get(wire.from.node);
      if (!source) continue;
      const targetIndex = ports.inputs.findIndex((port) => port.id === wire.to.port);
      const sourceIndex = nodePorts(source.node.kind).outputs.findIndex((port) => port.id === wire.from.port);
      const targetPoint = current.geometry.inputs[targetIndex];
      const sourcePoint = source.geometry.outputs[sourceIndex];
      if (!targetPoint || !sourcePoint) continue;
      const offset = targetPoint.y - current.node.y;
      const y = clamp(
        snapToGrid(sourcePoint.y - offset),
        MARGIN,
        Math.max(MARGIN, snapToGrid(EDITOR_HEIGHT - MARGIN - current.geometry.h)),
      );
      candidates.push({ y, distance: Math.abs(y - current.node.y) });
    }
    candidates.sort((a, b) => a.distance - b.distance);
    for (const option of candidates) {
      if (option.distance < 0.01) return;
      const candidate: PlacedNode = {
        node: { ...current.node, y: option.y },
        geometry: geometryFor(current.node, current.node.x, option.y),
      };
      if (overlapsInColumn(candidate)) continue;
      placed.set(node.id, candidate);
      return;
    }
  };

  for (const column of columns) {
    for (const node of column) alignToIncoming(node);
  }

  for (const node of circuit.nodes) {
    if (node.kind !== "input") continue;
    const wires = circuit.wires.filter((wire) => wire.from.node === node.id && wire.from.port === "y");
    if (wires.length !== 1) continue;
    const target = placed.get(wires[0].to.node);
    if (!target) continue;
    const ports = nodePorts(target.node.kind);
    const index = ports.inputs.findIndex((port) => port.id === wires[0].to.port);
    const point = index >= 0 ? target.geometry.inputs[index] : undefined;
    if (point) tryAlign(node.id, point.y, 24);
  }
  for (const node of circuit.nodes) {
    if (node.kind !== "output") continue;
    const wires = circuit.wires.filter((wire) => wire.to.node === node.id && wire.to.port === "a");
    if (wires.length !== 1) continue;
    const source = placed.get(wires[0].from.node);
    if (!source) continue;
    const ports = nodePorts(source.node.kind);
    const index = ports.outputs.findIndex((port) => port.id === wires[0].from.port);
    const point = index >= 0 ? source.geometry.outputs[index] : undefined;
    if (point) tryAlign(node.id, point.y, 24);
  }

  const ordered: CircuitNode[] = circuit.nodes.map((node) => placed.get(node.id)?.node ?? node);
  return { ...circuit, nodes: ordered };
}
