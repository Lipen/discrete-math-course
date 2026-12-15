/* Directed flow networks: Edmonds-Karp augmentations, residual arcs and max-flow/min-cut duality. */

export interface FlowEdge {
  from: number;
  to: number;
  cap: number;
}

export interface ResidualArc {
  from: number;
  to: number;
  residual: number;
  edge: number;
  direction: 1 | -1;
}

export interface FlowStep {
  path: number[];
  pathEdges: number[];
  bottleneck: number;
  flows: number[];
  value: number;
}

export interface FlowCut {
  left: number[];
  right: number[];
  edges: number[];
  capacity: number;
}

export interface MaxFlowResult {
  ok: boolean;
  error?: string;
  steps: FlowStep[];
  maxFlow: number;
  flows: number[];
  cut: FlowCut;
  residual: ResidualArc[];
  reachable: number[];
}

export interface FlowPreset {
  id: string;
  label: string;
  description: string;
  n: number;
  edges: FlowEdge[];
}

export function vertexNames(n: number): string[] {
  if (n === 4) return ["s", "a", "b", "t"];
  if (n === 5) return ["s", "a", "b", "c", "t"];
  if (n === 6) return ["s", "a", "b", "c", "d", "t"];
  return Array.from({ length: n }, (_, index) => (index === 0 ? "s" : index === n - 1 ? "t" : `v${index}`));
}

export const FLOW_PRESETS: FlowPreset[] = [
  {
    id: "book",
    label: "Книжный пример: max 7",
    description: "s→a 5, s→b 3, a→t 3, b→t 4, a→b 2. Поток 7 и разрез {s,a,b} | {t} ёмкости 7.",
    n: 4,
    edges: [
      { from: 0, to: 1, cap: 5 },
      { from: 0, to: 2, cap: 3 },
      { from: 1, to: 3, cap: 3 },
      { from: 2, to: 3, cap: 4 },
      { from: 1, to: 2, cap: 2 },
    ],
  },
  {
    id: "trace",
    label: "Трассировка книги: max 5",
    description: "s→a 3, s→b 2, a→b 1, a→t 2, b→t 3. Три увеличивающих пути.",
    n: 4,
    edges: [
      { from: 0, to: 1, cap: 3 },
      { from: 0, to: 2, cap: 2 },
      { from: 1, to: 2, cap: 1 },
      { from: 1, to: 3, cap: 2 },
      { from: 2, to: 3, cap: 3 },
    ],
  },
  {
    id: "bottleneck",
    label: "Узкое место: max 3",
    description: "Пять вершин; c→t пропускает 3, хотя из s выходит 6.",
    n: 5,
    edges: [
      { from: 0, to: 1, cap: 4 },
      { from: 0, to: 2, cap: 2 },
      { from: 1, to: 2, cap: 3 },
      { from: 1, to: 3, cap: 2 },
      { from: 2, to: 3, cap: 4 },
      { from: 3, to: 4, cap: 3 },
    ],
  },
  {
    id: "matching",
    label: "Паросочетание: max 2",
    description: "Двудольная сеть s→a,b; a,b→c,d; c,d→t с единичными пропускными способностями.",
    n: 6,
    edges: [
      { from: 0, to: 1, cap: 1 },
      { from: 0, to: 2, cap: 1 },
      { from: 1, to: 3, cap: 1 },
      { from: 1, to: 4, cap: 1 },
      { from: 2, to: 3, cap: 1 },
      { from: 3, to: 5, cap: 1 },
      { from: 4, to: 5, cap: 1 },
    ],
  },
];

export function presetById(id: string): FlowPreset | undefined {
  return FLOW_PRESETS.find((preset) => preset.id === id);
}

export function validateNetwork(n: number, edges: FlowEdge[]): string | null {
  if (n < 2) return "Нужно хотя бы две вершины.";
  for (const [index, edge] of edges.entries()) {
    if (!Number.isInteger(edge.from) || !Number.isInteger(edge.to)) return `Ребро ${index + 1}: вершина не целая.`;
    if (edge.from < 0 || edge.from >= n || edge.to < 0 || edge.to >= n) return `Ребро ${index + 1}: вершина вне сети.`;
    if (edge.from === edge.to) return `Ребро ${index + 1}: петля не нужна.`;
    if (!Number.isInteger(edge.cap) || edge.cap < 0)
      return `Ребро ${index + 1}: пропускная способность не может быть отрицательной.`;
  }
  return null;
}

export function residualArcs(_n: number, edges: FlowEdge[], flows: number[]): ResidualArc[] {
  const arcs: ResidualArc[] = [];
  for (let index = 0; index < edges.length; index++) {
    const edge = edges[index];
    const flow = flows[index] ?? 0;
    const forward = edge.cap - flow;
    if (forward > 0) arcs.push({ from: edge.from, to: edge.to, residual: forward, edge: index, direction: 1 });
    if (flow > 0) arcs.push({ from: edge.to, to: edge.from, residual: flow, edge: index, direction: -1 });
  }
  return arcs;
}

export function flowValue(_n: number, edges: FlowEdge[], flows: number[]): number {
  let value = 0;
  for (let index = 0; index < edges.length; index++) {
    const edge = edges[index];
    if (edge.from === 0) value += flows[index] ?? 0;
    if (edge.to === 0) value -= flows[index] ?? 0;
  }
  return value;
}

function findAugmentingPath(
  n: number,
  edges: FlowEdge[],
  flows: number[],
): { path: number[]; arcs: number[]; arcsList: ResidualArc[]; bottleneck: number } | null {
  const arcsList = residualArcs(n, edges, flows);
  const adjacency: number[][] = Array.from({ length: n }, () => []);
  for (let index = 0; index < arcsList.length; index++) adjacency[arcsList[index].from].push(index);
  const parentNode = new Array<number>(n).fill(-1);
  const parentArc = new Array<number>(n).fill(-1);
  const queue: number[] = [0];
  parentNode[0] = 0;
  let head = 0;
  while (head < queue.length && parentNode[n - 1] === -1) {
    const node = queue[head++];
    for (const arcIndex of adjacency[node]) {
      const arc = arcsList[arcIndex];
      if (parentNode[arc.to] !== -1) continue;
      parentNode[arc.to] = node;
      parentArc[arc.to] = arcIndex;
      queue.push(arc.to);
      if (arc.to === n - 1) break;
    }
  }
  if (parentNode[n - 1] === -1) return null;
  const path: number[] = [];
  const arcs: number[] = [];
  let node = n - 1;
  let bottleneck = Number.POSITIVE_INFINITY;
  while (node !== 0) {
    path.push(node);
    const arc = arcsList[parentArc[node]];
    arcs.push(parentArc[node]);
    bottleneck = Math.min(bottleneck, arc.residual);
    node = parentNode[node];
  }
  path.push(0);
  path.reverse();
  arcs.reverse();
  return { path, arcs, arcsList, bottleneck };
}

export function maxFlow(n: number, edges: FlowEdge[]): MaxFlowResult {
  const validation = validateNetwork(n, edges);
  const emptyCut: FlowCut = { left: [], right: [], edges: [], capacity: 0 };
  if (validation) {
    return {
      ok: false,
      error: validation,
      steps: [],
      maxFlow: 0,
      flows: edges.map(() => 0),
      cut: emptyCut,
      residual: [],
      reachable: [],
    };
  }
  const flows = edges.map(() => 0);
  const steps: FlowStep[] = [];
  let guard = 0;
  while (guard++ < 1000) {
    const found = findAugmentingPath(n, edges, flows);
    if (!found) break;
    for (const arcIndex of found.arcs) {
      const arc = found.arcsList[arcIndex];
      flows[arc.edge] += arc.direction === 1 ? found.bottleneck : -found.bottleneck;
    }
    const pathEdges = found.arcs.map((arcIndex) => found.arcsList[arcIndex].edge);
    steps.push({
      path: found.path,
      pathEdges,
      bottleneck: found.bottleneck,
      flows: flows.slice(),
      value: flowValue(n, edges, flows),
    });
  }
  const residual = residualArcs(n, edges, flows);
  const reachable = Array.from({ length: n }, () => false);
  const adjacency: number[][] = Array.from({ length: n }, () => []);
  for (const arc of residual) adjacency[arc.from].push(arc.to);
  const queue = [0];
  reachable[0] = true;
  let head = 0;
  while (head < queue.length) {
    const node = queue[head++];
    for (const next of adjacency[node]) {
      if (reachable[next]) continue;
      reachable[next] = true;
      queue.push(next);
    }
  }
  const cutEdges: number[] = [];
  let cutCapacity = 0;
  for (let index = 0; index < edges.length; index++) {
    const edge = edges[index];
    if (reachable[edge.from] && !reachable[edge.to]) {
      cutEdges.push(index);
      cutCapacity += edge.cap;
    }
  }
  const left = Array.from({ length: n }, (_, index) => index).filter((index) => reachable[index]);
  const right = Array.from({ length: n }, (_, index) => index).filter((index) => !reachable[index]);
  return {
    ok: true,
    steps,
    maxFlow: flowValue(n, edges, flows),
    flows,
    cut: { left, right, edges: cutEdges, capacity: cutCapacity },
    residual,
    reachable: left,
  };
}

export function flowOnCut(_n: number, edges: FlowEdge[], flows: number[], left: number[]): number {
  const leftSet = new Set(left);
  let value = 0;
  for (let index = 0; index < edges.length; index++) {
    const edge = edges[index];
    if (leftSet.has(edge.from) && !leftSet.has(edge.to)) value += flows[index] ?? 0;
    if (leftSet.has(edge.to) && !leftSet.has(edge.from)) value -= flows[index] ?? 0;
  }
  return value;
}

export function vertexName(n: number, index: number): string {
  return vertexNames(n)[index] ?? String(index);
}
