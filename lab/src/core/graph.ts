/* Geometry and editing helpers for indexed graphs. */

export interface GraphPoint {
  x: number;
  y: number;
}

export interface IndexedEdge {
  id: string;
  from: number;
  to: number;
}

/** Point on the segment from `from` toward `to`, at a fixed distance. */
export function pointToward(from: GraphPoint, to: GraphPoint, distance: number): GraphPoint {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: from.x + (dx / length) * distance, y: from.y + (dy / length) * distance };
}

/** Keeps a referenced vertex valid after another vertex is removed. */
export function remapIndexAfterRemoval(index: number, removedIndex: number): number {
  if (index === removedIndex) return 0;
  return index > removedIndex ? index - 1 : index;
}

/** Removes a vertex and its incident edges, then renumbers the remaining vertices. */
export function removeIndexedVertex<T extends GraphPoint>(
  positions: readonly T[],
  edges: readonly IndexedEdge[],
  index: number,
): { positions: T[]; edges: IndexedEdge[] } | null {
  if (!Number.isInteger(index) || index < 0 || index >= positions.length || positions.length <= 1) {
    return null;
  }
  const remap = (vertex: number) => (vertex > index ? vertex - 1 : vertex);
  return {
    positions: positions.filter((_, position) => position !== index),
    edges: edges
      .filter((edge) => edge.from !== index && edge.to !== index)
      .map((edge) => ({ ...edge, from: remap(edge.from), to: remap(edge.to) })),
  };
}
