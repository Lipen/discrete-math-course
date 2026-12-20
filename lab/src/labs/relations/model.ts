/* Relations lab: pure matrix, closure and graph helpers. */

import { type GraphPoint, pointToward } from "../../core/graph";
import * as Sets from "../../domain/sets";

export type Pair = [number, number];

export function defaultMatrix(size: number): Sets.Matrix {
  const matrix: Sets.Matrix = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  for (let i = 0; i + 1 < size; i++) matrix[i][i + 1] = true;
  return matrix;
}

/** Equivalence relation with blocks {1,2}, {3,4}, ... and singleton tail. */
export function blocksMatrix(size: number): Sets.Matrix {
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

/** Second relation S: the chain 1 → 2 → … → n, so S∘R and R∘S differ in general. */
export function defaultSecondMatrix(size: number): Sets.Matrix {
  const matrix: Sets.Matrix = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  for (let i = 0; i + 1 < size; i++) matrix[i][i + 1] = true;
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

/**
 * Boolean product outer ∘ inner: (i,j) holds iff there is k with
 * inner(i,k) and outer(k,j). Reads right to left, as in S∘R = S(R(_)).
 */
export function compose(outer: Sets.Matrix, inner: Sets.Matrix): Sets.Matrix {
  const rows = inner.length;
  const middle = outer.length;
  const columns = outer[0]?.length ?? 0;
  const result: Sets.Matrix = Array.from({ length: rows }, () => new Array<boolean>(columns).fill(false));
  for (let i = 0; i < rows; i++) {
    const innerRow = inner[i];
    for (let k = 0; k < middle; k++) {
      if (!innerRow[k]) continue;
      const outerRow = outer[k];
      for (let j = 0; j < columns; j++) {
        if (outerRow[j]) result[i][j] = true;
      }
    }
  }
  return result;
}

/**
 * All intermediate elements k (1-based) for result cell (row, col) (1-based)
 * of outer ∘ inner: inner(row,k) and outer(k,col).
 */
export function composeWitnesses(outer: Sets.Matrix, inner: Sets.Matrix, row: number, col: number): number[] {
  const i = row - 1;
  const j = col - 1;
  if (i < 0 || j < 0 || i >= inner.length || j >= (outer[0]?.length ?? 0)) return [];
  const out: number[] = [];
  for (let k = 0; k < outer.length; k++) {
    if (inner[i]?.[k] && outer[k]?.[j]) out.push(k + 1);
  }
  return out;
}

export function matricesEqual(left: Sets.Matrix, right: Sets.Matrix): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) {
    if (left[i].length !== right[i].length) return false;
    for (let j = 0; j < left[i].length; j++) {
      if (left[i][j] !== right[i][j]) return false;
    }
  }
  return true;
}

export interface TransitivityCheck {
  holds: boolean;
  /** Pairs in R² that are absent from R (1-based). */
  missing: Pair[];
}

/** Transitivity criterion: R is transitive iff R∘R ⊆ R. */
export function transitivityCheck(
  matrix: Sets.Matrix,
  square: Sets.Matrix = compose(matrix, matrix),
): TransitivityCheck {
  const missing: Pair[] = [];
  for (let i = 0; i < square.length; i++) {
    for (let j = 0; j < square[i].length; j++) {
      if (square[i][j] && !matrix[i]?.[j]) missing.push([i + 1, j + 1]);
    }
  }
  return { holds: missing.length === 0, missing };
}

export function composition(matrix: Sets.Matrix): { square: Sets.Matrix; inverse: Sets.Matrix } {
  const inverse = matrix.map((row, i) => row.map((_value, j) => matrix[j][i]));
  return { square: compose(matrix, matrix), inverse };
}

export const WITNESS_PROPERTIES = ["reflexive", "symmetric", "transitive", "antisymmetric"] as const;

export type WitnessProperty = (typeof WITNESS_PROPERTIES)[number];

export type WitnessKind = "missing-diagonal" | "missing-reverse" | "missing-shortcut" | "both-directions";

export interface PropertyWitness {
  property: WitnessProperty;
  kind: WitnessKind;
  /** Pairs present in R that take part in the counterexample (1-based). */
  present: Pair[];
  /** Pairs that the property requires but R lacks (1-based). */
  missing: Pair[];
  /** Number of counterexamples of this kind in the whole relation. */
  count: number;
  /** Plain-language explanation of the first counterexample. */
  text: string;
}

function reflexiveWitness(matrix: Sets.Matrix): PropertyWitness | null {
  let first = -1;
  let count = 0;
  for (let i = 0; i < matrix.length; i++) {
    if (matrix[i][i]) continue;
    count++;
    if (first < 0) first = i;
  }
  if (first < 0) return null;
  const x = first + 1;
  return {
    property: "reflexive",
    kind: "missing-diagonal",
    present: [],
    missing: [[x, x]],
    count,
    text: `Нет петли у элемента ${x}: пара (${x},${x}) отсутствует.`,
  };
}

function symmetricWitness(matrix: Sets.Matrix): PropertyWitness | null {
  const n = matrix.length;
  let count = 0;
  let first: { present: Pair; missing: Pair } | null = null;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (matrix[i][j] === matrix[j][i]) continue;
      count++;
      if (first) continue;
      if (matrix[i][j]) first = { present: [i + 1, j + 1], missing: [j + 1, i + 1] };
      else first = { present: [j + 1, i + 1], missing: [i + 1, j + 1] };
    }
  }
  if (!first) return null;
  return {
    property: "symmetric",
    kind: "missing-reverse",
    present: [first.present],
    missing: [first.missing],
    count,
    text: `Пара (${first.present[0]},${first.present[1]}) есть, а обратной (${first.missing[0]},${first.missing[1]}) нет.`,
  };
}

function transitiveWitness(matrix: Sets.Matrix): PropertyWitness | null {
  const n = matrix.length;
  let count = 0;
  let first: { a: number; b: number; c: number } | null = null;
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      if (!matrix[a][b]) continue;
      for (let c = 0; c < n; c++) {
        if (!matrix[b][c] || matrix[a][c]) continue;
        count++;
        if (!first) first = { a: a + 1, b: b + 1, c: c + 1 };
      }
    }
  }
  if (!first) return null;
  const { a, b, c } = first;
  return {
    property: "transitive",
    kind: "missing-shortcut",
    present: [
      [a, b],
      [b, c],
    ],
    missing: [[a, c]],
    count,
    text: `Цепочка ${a} → ${b} → ${c} есть, а пары (${a},${c}) нет.`,
  };
}

function antisymmetricWitness(matrix: Sets.Matrix): PropertyWitness | null {
  const n = matrix.length;
  let count = 0;
  let first: [number, number] | null = null;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!matrix[i][j] || !matrix[j][i]) continue;
      count++;
      if (!first) first = [i + 1, j + 1];
    }
  }
  if (!first) return null;
  const [a, b] = first;
  return {
    property: "antisymmetric",
    kind: "both-directions",
    present: [
      [a, b],
      [b, a],
    ],
    missing: [],
    count,
    text: `Есть обе пары (${a},${b}) и (${b},${a}), хотя ${a} ≠ ${b}.`,
  };
}

/** First counterexample for a property, or null when the property holds. */
export function propertyWitness(matrix: Sets.Matrix, property: WitnessProperty): PropertyWitness | null {
  switch (property) {
    case "reflexive":
      return reflexiveWitness(matrix);
    case "symmetric":
      return symmetricWitness(matrix);
    case "transitive":
      return transitiveWitness(matrix);
    case "antisymmetric":
      return antisymmetricWitness(matrix);
  }
}

/** One first counterexample for every failed property, in a fixed order. */
export function propertyWitnesses(matrix: Sets.Matrix): PropertyWitness[] {
  const out: PropertyWitness[] = [];
  for (const property of WITNESS_PROPERTIES) {
    const witness = propertyWitness(matrix, property);
    if (witness) out.push(witness);
  }
  return out;
}

export function witnessCountLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return count + " нарушение";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return count + " нарушения";
  return count + " нарушений";
}

export type GraphEdge =
  | { kind: "path"; d: string; cls: string }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; cls: string };

export interface GraphLayout {
  nodes: GraphPoint[];
  edges: GraphEdge[];
}

export function graphLayout(
  matrix: Sets.Matrix,
  recent: Set<string>,
  highlight: Set<string> = new Set(),
  highlightClass = "witness",
): GraphLayout {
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
  const edgeClass = (from: number, to: number) => {
    const key = pairKey(from + 1, to + 1);
    return "rel-edge" + (recent.has(key) ? " added" : "") + (highlight.has(key) ? " " + highlightClass : "");
  };

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (!matrix[i][j]) continue;
      // A mutual pair is drawn once from the lower index as two curved arcs.
      if (i !== j && matrix[j][i] && i > j) continue;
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
