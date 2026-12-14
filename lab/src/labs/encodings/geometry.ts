/* Pure helpers shared by the encoding editors and witness renderers. */

import type { GateType } from "../../domain/encoding/circuit";
import { type Edge, edgeKey } from "../../domain/encoding/graph-utils";
import type { GraphView } from "./scenarios";

export interface Point {
  x: number;
  y: number;
}

export function clone<T>(value: T): T {
  return structuredClone(value);
}

export function plural(value: number, one: string, few: string, many: string): string {
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function timeLabel(elapsed: number): string {
  return elapsed < 1 ? "<1 мс" : elapsed < 10 ? `${elapsed.toFixed(1)} мс` : `${Math.round(elapsed)} мс`;
}

export function toggleEdge(edges: Edge[], u: number, v: number): Edge[] {
  const key = edgeKey(u, v);
  const index = edges.findIndex(([a, b]) => edgeKey(a, b) === key);
  if (index === -1) return [...edges, [Math.min(u, v), Math.max(u, v)]];
  return edges.filter((_, position) => position !== index);
}

export function trimEdges(edges: Edge[], n: number): Edge[] {
  return edges.filter(([u, v]) => u < n && v < n);
}

export function petersenPoints(): Point[] {
  const cx = 160;
  const cy = 120;
  const points: Point[] = [];
  for (let i = 0; i < 10; i++) {
    const outer = i < 5;
    const index = i % 5;
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / 5;
    const radius = outer ? 104 : 72;
    points.push({ x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) });
  }
  return points;
}

export function nodeRadius(n: number, view: GraphView, preview = false): number {
  if (view === "canon" && n === 10) return 10;
  if (n >= 10) return 11;
  if (n === 9) return 14;
  return preview ? 18 : 19;
}

export function circlePoints(n: number, cx = 160, cy = 118, radius = 82): Point[] {
  return Array.from({ length: n }, (_, index) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / n;
    return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
  });
}

export function graphPoints(n: number, view: GraphView): Point[] {
  return view === "canon" && n === 10 ? petersenPoints() : circlePoints(n);
}

export function bitAt(row: number, variable: number): number {
  return (row >> (2 - variable)) & 1;
}

export function gateValue(type: GateType, a: boolean, b: boolean): boolean {
  if (type === "AND") return a && b;
  if (type === "OR") return a || b;
  if (type === "XOR") return a !== b;
  return !a;
}

export function treePositions(depth: number): Point[] {
  const count = 2 ** (depth + 1) - 1;
  const positions = new Array<Point>(count);
  for (let level = 0; level <= depth; level++) {
    const nodes = 2 ** level;
    for (let index = 0; index < nodes; index++) {
      positions[2 ** level - 1 + index] = {
        x: 40 + ((index + 0.5) * 600) / nodes,
        y: 34 + level * 76,
      };
    }
  }
  return positions;
}

export function randomEdges(n: number, probability: number): Edge[] {
  const edges: Edge[] = [];
  for (let u = 0; u < n; u++) {
    for (let v = u + 1; v < n; v++) if (Math.random() < probability) edges.push([u, v]);
  }
  return edges;
}
