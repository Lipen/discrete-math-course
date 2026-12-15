/* Relations lab: pure matrix, closure and graph helpers. */

import { type GraphPoint, pointToward } from "../../core/graph";
import * as Sets from "../../domain/sets";

export type Pair = [number, number];

export function defaultMatrix(size: number): Sets.Matrix {
  const matrix: Sets.Matrix = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  for (let i = 0; i < size; i++) {
    matrix[i][i] = true;
    if (i + 1 < size && i % 2 === 0) {
      matrix[i][i + 1] = true;
      matrix[i + 1][i] = true;
    }
  }
  return matrix;
}

export function pairKey(a: number, b: number): string {
  return a + "," + b;
}

export function keysOf(pairs: Pair[]): Set<string> {
  return new Set(pairs.map(([a, b]) => pairKey(a, b)));
}

export function pairsTex(matrix: Sets.Matrix): string {
  const pairs = Sets.relationPairs(matrix);
  return pairs.length ? "\\{" + pairs.map(([a, b]) => "(" + a + "," + b + ")").join(", ") + "\\}" : "\\varnothing";
}

export function pairsListTex(pairs: Pair[]): string {
  return "\\{" + pairs.map(([a, b]) => "(" + a + "," + b + ")").join(",\\ ") + "\\}";
}

export function addedPairs(current: Sets.Matrix, base: Sets.Matrix): Pair[] {
  const before = keysOf(Sets.relationPairs(base));
  return Sets.relationPairs(current).filter(([a, b]) => !before.has(pairKey(a, b)));
}

export function roundsLabel(value: number): string {
  if (value === 1) return "1 раунд";
  if (value < 5) return value + " раунда";
  return value + " раундов";
}

export function composition(matrix: Sets.Matrix): { square: Sets.Matrix; inverse: Sets.Matrix } {
  const n = matrix.length;
  const square: Sets.Matrix = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      for (let k = 0; k < n; k++) {
        if (matrix[i][k] && matrix[k][j]) {
          square[i][j] = true;
          break;
        }
      }
    }
  }
  const inverse = matrix.map((row, i) => row.map((_value, j) => matrix[j][i]));
  return { square, inverse };
}

export type GraphEdge =
  | { kind: "path"; d: string; cls: string }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; cls: string };

export interface GraphLayout {
  nodes: GraphPoint[];
  edges: GraphEdge[];
}

export function graphLayout(matrix: Sets.Matrix, recent: Set<string>): GraphLayout {
  const n = matrix.length;
  const width = 520;
  const height = 470;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 175;
  const nodes: GraphPoint[] = [];
  for (let i = 0; i < n; i++) {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
    nodes.push({ x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) });
  }

  const edges: GraphEdge[] = [];
  const edgeGap = 30;
  const edgeClass = (from: number, to: number) => "rel-edge" + (recent.has(pairKey(from + 1, to + 1)) ? " added" : "");

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (!matrix[i][j]) continue;
      const a = nodes[i];
      const b = nodes[j];
      if (i === j) {
        const loopY = Math.max(18, a.y - 70);
        edges.push({
          kind: "path",
          d:
            "M " +
            (a.x - 15) +
            " " +
            (a.y - 26) +
            " C " +
            (a.x - 45) +
            " " +
            loopY +
            ", " +
            (a.x + 45) +
            " " +
            loopY +
            ", " +
            (a.x + 15) +
            " " +
            (a.y - 26),
          cls: edgeClass(i, i) + " rel-loop",
        });
        continue;
      }

      const mutual = matrix[j][i] && i < j;
      if (mutual) {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const ox = (-dy / len) * 20;
        const oy = (dx / len) * 20;
        const firstControl = { x: mx + ox, y: my + oy };
        const secondControl = { x: mx - ox, y: my - oy };
        const firstStart = pointToward(a, firstControl, edgeGap);
        const firstEnd = pointToward(b, firstControl, edgeGap);
        const secondStart = pointToward(b, secondControl, edgeGap);
        const secondEnd = pointToward(a, secondControl, edgeGap);
        edges.push({
          kind: "path",
          d:
            "M " +
            firstStart.x +
            " " +
            firstStart.y +
            " Q " +
            firstControl.x +
            " " +
            firstControl.y +
            " " +
            firstEnd.x +
            " " +
            firstEnd.y,
          cls: edgeClass(i, j),
        });
        edges.push({
          kind: "path",
          d:
            "M " +
            secondStart.x +
            " " +
            secondStart.y +
            " Q " +
            secondControl.x +
            " " +
            secondControl.y +
            " " +
            secondEnd.x +
            " " +
            secondEnd.y,
          cls: edgeClass(j, i),
        });
      } else {
        const start = pointToward(a, b, edgeGap);
        const end = pointToward(b, a, edgeGap);
        edges.push({
          kind: "line",
          x1: start.x,
          y1: start.y,
          x2: end.x,
          y2: end.y,
          cls: edgeClass(i, j),
        });
      }
    }
  }
  return { nodes, edges };
}
