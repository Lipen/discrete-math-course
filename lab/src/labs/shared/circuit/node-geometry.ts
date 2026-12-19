/* Geometry for editable circuit nodes: gate shapes, macro blocks and wire routing. */

import type { CircuitNode, NodeKind } from "../../../domain/circuit/netlist";

import { nodePorts } from "../../../domain/circuit/netlist";
import { blockPorts, type GateKind, gateGeometry, type Point } from "./geometry";

export const EDITOR_WIDTH = 960;
export const EDITOR_HEIGHT = 480;

export interface NodeGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
  inputs: Point[];
  outputs: Point[];
  inputLabels: string[];
  outputLabels: string[];
  render: "gate" | "block";
  gateKind?: GateKind;
  title: string;
  sub: string;
}

const GATE_KIND: Partial<Record<NodeKind, GateKind>> = {
  and: "and",
  or: "or",
  not: "not",
  xor: "xor",
  nand: "nand",
  nor: "nor",
};

export function nodeGeometry(node: CircuitNode, value?: 0 | 1): NodeGeometry {
  const ports = nodePorts(node.kind);
  const gateKind = GATE_KIND[node.kind];
  if (gateKind) {
    const w = gateKind === "not" ? 44 : 68;
    const h = gateKind === "not" ? 38 : 46;
    const geometry = gateGeometry(gateKind, node.x, node.y, w, h);
    return {
      x: node.x,
      y: node.y,
      w,
      h,
      inputs: geometry.inputs,
      outputs: [geometry.output],
      inputLabels: [],
      outputLabels: [],
      render: "gate",
      gateKind,
      title: node.label,
      sub: "",
    };
  }

  if (node.kind === "input" || node.kind === "output") {
    const w = 82;
    const h = 44;
    const center = node.y + h / 2;
    const inputPoints = node.kind === "output" ? [{ x: node.x, y: center }] : [];
    const outputPoints = node.kind === "input" ? [{ x: node.x + w, y: center }] : [];
    return {
      x: node.x,
      y: node.y,
      w,
      h,
      inputs: inputPoints,
      outputs: outputPoints,
      inputLabels: [],
      outputLabels: [],
      render: "block",
      title: node.label,
      sub: value === undefined ? "" : String(value),
    };
  }

  if (node.kind === "mux2") {
    const w = 118;
    const h = 88;
    const points = blockPorts(node.x, w, [node.y + 22, node.y + 44, node.y + 66], [node.y + 44]);
    return {
      x: node.x,
      y: node.y,
      w,
      h,
      inputs: points.inputs,
      outputs: points.outputs,
      inputLabels: ports.inputs.map((port) => port.label),
      outputLabels: ports.outputs.map((port) => port.label),
      render: "block",
      title: node.label || "MUX",
      sub: "2:1",
    };
  }

  if (node.kind === "ha") {
    const w = 104;
    const h = 70;
    const points = blockPorts(node.x, w, [node.y + 19, node.y + 51], [node.y + 19, node.y + 51]);
    return {
      x: node.x,
      y: node.y,
      w,
      h,
      inputs: points.inputs,
      outputs: points.outputs,
      inputLabels: ports.inputs.map((port) => port.label),
      outputLabels: ports.outputs.map((port) => port.label),
      render: "block",
      title: node.label || "HA",
      sub: "полусумматор",
    };
  }

  if (node.kind === "fa") {
    const w = 118;
    const h = 88;
    const points = blockPorts(node.x, w, [node.y + 18, node.y + 43, node.y + 68], [node.y + 28, node.y + 60]);
    return {
      x: node.x,
      y: node.y,
      w,
      h,
      inputs: points.inputs,
      outputs: points.outputs,
      inputLabels: ports.inputs.map((port) => port.label),
      outputLabels: ports.outputs.map((port) => port.label),
      render: "block",
      title: node.label || "FA",
      sub: "полный сумматор",
    };
  }

  const w = 118;
  const h = 84;
  const points = blockPorts(node.x, w, [node.y + 24, node.y + 60], [node.y + 24, node.y + 60]);
  return {
    x: node.x,
    y: node.y,
    w,
    h,
    inputs: points.inputs,
    outputs: points.outputs,
    inputLabels: ports.inputs.map((port) => port.label),
    outputLabels: ports.outputs.map((port) => port.label),
    render: "block",
    title: node.label || (node.kind === "dff" ? "DFF" : "D-LATCH"),
    sub: node.kind === "dff" ? "фронт C" : "уровень C",
  };
}

export function portPoint(
  geometry: NodeGeometry,
  portId: string,
  direction: "inputs" | "outputs",
  kind: NodeKind,
): Point | null {
  const ports = direction === "inputs" ? nodePorts(kind).inputs : nodePorts(kind).outputs;
  const index = ports.findIndex((port) => port.id === portId);
  if (index < 0) return null;
  return (direction === "inputs" ? geometry.inputs : geometry.outputs)[index] ?? null;
}

export function wireRoute(from: Point, to: Point): Point[] {
  if (to.x >= from.x + 26) {
    const midX = (from.x + to.x) / 2;
    if (Math.abs(from.y - to.y) < 0.5) return [from, to];
    return [from, { x: midX, y: from.y }, { x: midX, y: to.y }, to];
  }
  const right = Math.max(from.x, to.x) + 34;
  const left = Math.min(from.x, to.x) - 34;
  const laneY = Math.max(from.y, to.y) + 44;
  return [from, { x: right, y: from.y }, { x: right, y: laneY }, { x: left, y: laneY }, { x: left, y: to.y }, to];
}
