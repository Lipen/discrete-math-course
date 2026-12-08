/* Small graph routines shared by the encoding scenarios. */

export type Edge = [number, number];

export function edgeKey(u: number, v: number): string {
  return u < v ? `${u},${v}` : `${v},${u}`;
}

export function normalizeEdges(n: number, edges: Edge[]): Edge[] {
  const seen = new Set<string>();
  const out: Edge[] = [];
  for (const [rawU, rawV] of edges) {
    if (rawU === rawV) continue;
    if (rawU < 0 || rawV < 0 || rawU >= n || rawV >= n) continue;
    const u = Math.min(rawU, rawV);
    const v = Math.max(rawU, rawV);
    const key = edgeKey(u, v);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([u, v]);
  }
  out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return out;
}

export function adjacency(n: number, edges: Edge[]): number[][] {
  const out = Array.from({ length: n }, () => [] as number[]);
  for (const [u, v] of normalizeEdges(n, edges)) {
    out[u].push(v);
    out[v].push(u);
  }
  return out;
}

export function degree(edges: Edge[], vertex: number): number {
  let count = 0;
  for (const [u, v] of edges) {
    if (u === vertex || v === vertex) count++;
  }
  return count;
}

export function componentCount(n: number, edges: Edge[]): number {
  const adj = adjacency(n, edges);
  const seen = new Uint8Array(n);
  let components = 0;
  for (let start = 0; start < n; start++) {
    if (seen[start]) continue;
    components++;
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const u = stack.pop();
      if (u === undefined) break;
      for (const v of adj[u]) {
        if (!seen[v]) {
          seen[v] = 1;
          stack.push(v);
        }
      }
    }
  }
  return components;
}

export function findBridge(n: number, edges: Edge[]): Edge | null {
  if (componentCount(n, edges) !== 1) return null;
  for (let index = 0; index < edges.length; index++) {
    const rest = edges.filter((_, other) => other !== index);
    if (componentCount(n, rest) !== 1) return edges[index];
  }
  return null;
}

function pathToRoot(vertex: number, parent: Int32Array): number[] {
  const path: number[] = [];
  let current = vertex;
  while (current !== -1) {
    path.push(current);
    current = parent[current];
  }
  return path;
}

/** Returns an odd cycle as a vertex list, or null when the graph is bipartite. */
export function oddCycle(n: number, edges: Edge[]): number[] | null {
  const adj = adjacency(n, edges);
  const color = new Int8Array(n).fill(-1);
  const parent = new Int32Array(n).fill(-1);
  for (let start = 0; start < n; start++) {
    if (color[start] !== -1) continue;
    color[start] = 0;
    const queue = [start];
    for (let head = 0; head < queue.length; head++) {
      const u = queue[head];
      for (const v of adj[u]) {
        if (color[v] === -1) {
          color[v] = 1 - color[u];
          parent[v] = u;
          queue.push(v);
          continue;
        }
        if (color[v] !== color[u]) continue;
        const up = pathToRoot(u, parent);
        const down = pathToRoot(v, parent);
        const seen = new Set(up);
        let lca = -1;
        for (const vertex of down) {
          if (seen.has(vertex)) {
            lca = vertex;
            break;
          }
        }
        if (lca === -1) continue;
        const left: number[] = [];
        for (let x = u; x !== lca; x = parent[x]) left.push(x);
        left.push(lca);
        const right: number[] = [];
        for (let x = v; x !== lca; x = parent[x]) right.push(x);
        return left.concat(right.reverse());
      }
    }
  }
  return null;
}

export function combinations<T>(items: T[], size: number): T[][] {
  if (size < 0 || size > items.length) return [];
  if (size === 0) return [[]];
  const out: T[][] = [];
  const current: T[] = [];
  function walk(start: number): void {
    if (current.length === size) {
      out.push(current.slice());
      return;
    }
    for (let index = start; index < items.length; index++) {
      current.push(items[index]);
      walk(index + 1);
      current.pop();
    }
  }
  walk(0);
  return out;
}

export function clique(n: number, edges: Edge[], size: number): number[] | null {
  if (size > n) return null;
  const adj = adjacency(n, edges);
  const vertices = Array.from({ length: n }, (_, index) => index);
  for (const subset of combinations(vertices, size)) {
    let complete = true;
    for (let i = 0; i < subset.length && complete; i++) {
      for (let j = i + 1; j < subset.length; j++) {
        if (!adj[subset[i]].includes(subset[j])) {
          complete = false;
          break;
        }
      }
    }
    if (complete) return subset;
  }
  return null;
}

/** Erdős–Gallai test for a simple graph with the given degree sequence. */
export function graphical(degrees: number[]): boolean {
  const sorted = [...degrees].sort((a, b) => b - a);
  const n = sorted.length;
  if (sorted.some((value) => value < 0 || value >= n)) return false;
  if (sorted.reduce((sum, value) => sum + value, 0) % 2 !== 0) return false;
  for (let k = 1; k <= n; k++) {
    let left = 0;
    for (let i = 0; i < k; i++) left += sorted[i];
    let right = k * (k - 1);
    for (let i = k; i < n; i++) right += Math.min(sorted[i], k);
    if (left > right) return false;
  }
  return true;
}

export function mantelBound(n: number): number {
  return Math.floor((n * n) / 4);
}
