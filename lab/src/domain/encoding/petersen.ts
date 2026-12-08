/* The Petersen graph with a fixed vertex order: outer 5-cycle, inner star, spokes. */

import type { Edge } from "./graph-utils";

export const petersenEdges: Edge[] = [];

for (let i = 0; i < 5; i++) {
  petersenEdges.push([i, (i + 1) % 5]);
  petersenEdges.push([5 + i, 5 + ((i + 2) % 5)]);
  petersenEdges.push([i, 5 + i]);
}

export const petersenDegrees: number[] = Array.from({ length: 10 }, () => 3);
