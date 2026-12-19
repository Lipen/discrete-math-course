/* Geometry primitives for schematic gates, blocks and orthogonal wires. */

export type GateKind = "and" | "or" | "not" | "nor" | "nand" | "xor";

export interface Point {
  x: number;
  y: number;
}

export type Signal = 0 | 1 | "X" | boolean;

export interface GateGeometry {
  kind: GateKind;
  x: number;
  y: number;
  w: number;
  h: number;
  inputs: Point[];
  output: Point;
  body: string;
  extra?: string;
  bubble?: { cx: number; cy: number; r: number };
  label: { x: number; y: number; text: string };
}

export interface SceneWire {
  points: Point[];
  value?: Signal;
}

export interface SceneJunction {
  x: number;
  y: number;
  value?: Signal;
}

export interface SceneGate {
  kind: GateKind;
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

export interface SceneBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub?: string;
  inputs: Point[];
  outputs: Point[];
}

export interface SceneLabel {
  x: number;
  y: number;
  text: string;
  kind?: "term" | "small";
}

export interface CircuitScene {
  width: number;
  height: number;
  label: string;
  wires: SceneWire[];
  junctions: SceneJunction[];
  gates: SceneGate[];
  blocks: SceneBlock[];
  labels: SceneLabel[];
}

const BUBBLE_R = 5;

function num(value: number): string {
  return Number(value.toFixed(2)).toString();
}

export function wirePath(points: Point[]): string {
  return points.map((point, index) => `${index === 0 ? "M" : "L"} ${num(point.x)} ${num(point.y)}`).join(" ");
}

export function gateGeometry(kind: GateKind, x: number, y: number, w: number, h: number): GateGeometry {
  if (kind === "not") {
    const tip = x + w;
    const cy = y + h / 2;
    return {
      kind,
      x,
      y,
      w,
      h,
      inputs: [{ x, y: cy }],
      output: { x: tip + 2 * BUBBLE_R, y: cy },
      body: `M ${num(x)} ${num(y)} L ${num(tip)} ${num(cy)} L ${num(x)} ${num(y + h)} Z`,
      bubble: { cx: tip + BUBBLE_R, cy, r: BUBBLE_R },
      label: { x: x + w * 0.34, y: cy + 3.2, text: "NOT" },
    };
  }

  if (kind === "and" || kind === "nand") {
    const inset = w - h / 2;
    const tip = x + w;
    const cy = y + h / 2;
    const inverted = kind === "nand";
    return {
      kind,
      x,
      y,
      w,
      h,
      inputs: [
        { x, y: y + h * 0.29 },
        { x, y: y + h * 0.71 },
      ],
      output: { x: tip + (inverted ? 2 * BUBBLE_R : 0), y: cy },
      body: `M ${num(x)} ${num(y)} H ${num(x + inset)} A ${num(h / 2)} ${num(h / 2)} 0 0 1 ${num(x + inset)} ${num(y + h)} H ${num(x)} Z`,
      bubble: inverted ? { cx: tip + BUBBLE_R, cy, r: BUBBLE_R } : undefined,
      label: { x: x + w * 0.42, y: cy + 3.4, text: kind.toUpperCase() },
    };
  }

  const tip = x + w;
  const cy = y + h / 2;
  const inverted = kind === "nor";
  const body = `M ${num(x)} ${num(y)} Q ${num(x + w * 0.55)} ${num(y)} ${num(tip)} ${num(cy)} Q ${num(x + w * 0.55)} ${num(y + h)} ${num(x)} ${num(y + h)} Q ${num(x + w * 0.18)} ${num(cy)} ${num(x)} ${num(y)} Z`;
  const extra =
    kind === "xor"
      ? `M ${num(x - 8)} ${num(y)} Q ${num(x + w * 0.08 - 8)} ${num(cy)} ${num(x - 8)} ${num(y + h)}`
      : undefined;
  const curveT = 1 - 0.29;
  const backX = x + 2 * curveT * (1 - curveT) * 0.18 * w;
  return {
    kind,
    x,
    y,
    w,
    h,
    inputs: [
      { x: backX, y: y + h * 0.29 },
      { x: backX, y: y + h * 0.71 },
    ],
    output: { x: tip + (inverted ? 2 * BUBBLE_R : 0), y: cy },
    body,
    extra,
    bubble: inverted ? { cx: tip + BUBBLE_R, cy, r: BUBBLE_R } : undefined,
    label: { x: x + w * 0.42, y: cy + 3.4, text: kind.toUpperCase() },
  };
}

export function blockPorts(
  x: number,
  w: number,
  leftYs: number[],
  rightYs: number[],
): { inputs: Point[]; outputs: Point[] } {
  return {
    inputs: leftYs.map((py) => ({ x, y: py })),
    outputs: rightYs.map((py) => ({ x: x + w, y: py })),
  };
}
