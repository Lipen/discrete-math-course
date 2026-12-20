/* Directed flow networks: Edmonds-Karp augmentations, residual arcs, max-flow/min-cut duality, and bipartite matching via unit-capacity reduction. */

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

export interface FlowPath {
  path: number[];
  edges: number[];
  amount: number;
}

export interface FlowDecomposition {
  paths: FlowPath[];
  cycles: FlowPath[];
  total: number;
}

export interface CutEdgeWitness {
  edge: number;
  from: number;
  to: number;
  cap: number;
  flow: number;
  saturated: boolean;
}

export interface CutCertificate {
  left: number[];
  right: number[];
  forward: CutEdgeWitness[];
  backward: CutEdgeWitness[];
  capacity: number;
  flowOnCut: number;
  tight: boolean;
}

export interface FlowPreset {
  id: string;
  label: string;
  description: string;
  n: number;
  edges: FlowEdge[];
}

export interface BipartiteEdge {
  left: number;
  right: number;
}

export interface BipartitePreset {
  id: string;
  label: string;
  description: string;
  left: number;
  right: number;
  edges: BipartiteEdge[];
}

export interface BipartiteReduction {
  n: number;
  edges: FlowEdge[];
  sourceEdges: number[];
  middleEdges: number[];
  sinkEdges: number[];
}

export interface MatchingEdge {
  edge: number;
  left: number;
  right: number;
}

export interface KonigCover {
  left: number[];
  right: number[];
  size: number;
  coversAllEdges: boolean;
}

export interface HallWitness {
  left: number[];
  neighbors: number[];
  deficiency: number;
}

export interface BipartiteMatchingResult {
  ok: boolean;
  error?: string;
  matching: MatchingEdge[];
  size: number;
  unmatchedLeft: number[];
  unmatchedRight: number[];
  saturatesLeft: boolean;
  saturatesRight: boolean;
  perfect: boolean;
  reachableLeft: number[];
  reachableRight: number[];
  cover: KonigCover;
  hallWitness: HallWitness | null;
  hallHolds: boolean;
  reduction: BipartiteReduction;
  flow: MaxFlowResult;
}

export const FLOW_VIEWBOX = { width: 590, height: 320 } as const;
export const MIN_FLOW_VERTICES = 2;
export const MAX_FLOW_VERTICES = 8;

export function vertexNames(n: number): string[] {
  if (n <= 0) return [];
  if (n === 1) return ["s"];
  const letters = "abcdefghijklmnopqrstuvwxyz";
  return Array.from({ length: n }, (_, index) => {
    if (index === 0) return "s";
    if (index === n - 1) return "t";
    const letter = letters[index - 1];
    return letter ?? `v${index}`;
  });
}

export function flowLayout(n: number): [number, number][] {
  if (n <= 0) return [];
  if (n === 1) return [[295, 160]];
  if (n === 2)
    return [
      [80, 160],
      [510, 160],
    ];
  if (n === 3)
    return [
      [80, 160],
      [295, 160],
      [510, 160],
    ];
  if (n === 4)
    return [
      [70, 160],
      [260, 70],
      [260, 250],
      [500, 160],
    ];
  if (n === 5)
    return [
      [60, 160],
      [220, 70],
      [220, 250],
      [380, 160],
      [530, 160],
    ];
  if (n === 6)
    return [
      [50, 160],
      [200, 70],
      [200, 250],
      [370, 70],
      [370, 250],
      [540, 160],
    ];
  if (n === 7)
    return [
      [50, 160],
      [200, 55],
      [200, 160],
      [200, 265],
      [380, 105],
      [380, 215],
      [540, 160],
    ];
  if (n === 8)
    return [
      [50, 160],
      [200, 55],
      [200, 160],
      [200, 265],
      [380, 55],
      [380, 160],
      [380, 265],
      [540, 160],
    ];
  const points: [number, number][] = [];
  for (let index = 0; index < n; index++) {
    const angle = -Math.PI / 2 + (index / n) * Math.PI * 2;
    points.push([Math.round(295 + Math.cos(angle) * 220), Math.round(160 + Math.sin(angle) * 120)]);
  }
  return points;
}

export function bipartiteFlowNetwork(left: number, right: number, edges: BipartiteEdge[]): BipartiteReduction {
  const networkEdges: FlowEdge[] = [];
  const sourceEdges: number[] = [];
  const middleEdges: number[] = [];
  const sinkEdges: number[] = [];
  for (let index = 0; index < left; index++) {
    sourceEdges.push(networkEdges.length);
    networkEdges.push({ from: 0, to: 1 + index, cap: 1 });
  }
  for (const edge of edges) {
    middleEdges.push(networkEdges.length);
    networkEdges.push({ from: 1 + edge.left, to: 1 + left + edge.right, cap: 1 });
  }
  for (let index = 0; index < right; index++) {
    sinkEdges.push(networkEdges.length);
    networkEdges.push({ from: 1 + left + index, to: 1 + left + right, cap: 1 });
  }
  return { n: left + right + 2, edges: networkEdges, sourceEdges, middleEdges, sinkEdges };
}

export const MATCHING_PRESETS: BipartitePreset[] = [
  {
    id: "matching",
    label: "K₂,₂: совершенное",
    description:
      "Доли X={a,b}, Y={c,d}; рёбра a–c, a–d, b–c, b–d. Полный двудольный граф: ν=τ=2, покрытие Кёнига X={a,b}.",
    left: 2,
    right: 2,
    edges: [
      { left: 0, right: 0 },
      { left: 0, right: 1 },
      { left: 1, right: 0 },
      { left: 1, right: 1 },
    ],
  },
  {
    id: "hall",
    label: "Дефицит Холла: ν=2",
    description:
      "Доли X={a,b,c}, Y={d,e}; рёбра a–d, a–e, b–d, c–d. У S={b,c} один сосед d: |N(S)|=1<2=|S|; покрытие Кёнига {a,d}.",
    left: 3,
    right: 2,
    edges: [
      { left: 0, right: 0 },
      { left: 0, right: 1 },
      { left: 1, right: 0 },
      { left: 2, right: 0 },
    ],
  },
  {
    id: "cycle",
    label: "Цикл C₆: совершенное",
    description: "Доли X={a,b,c}, Y={d,e,f}; рёбра a–d, a–f, b–d, b–e, c–e, c–f. Совершенное паросочетание ν=τ=3.",
    left: 3,
    right: 3,
    edges: [
      { left: 0, right: 0 },
      { left: 0, right: 2 },
      { left: 1, right: 0 },
      { left: 1, right: 1 },
      { left: 2, right: 1 },
      { left: 2, right: 2 },
    ],
  },
];

const matchingBipartite = MATCHING_PRESETS[0];
const matchingReduction = bipartiteFlowNetwork(
  matchingBipartite.left,
  matchingBipartite.right,
  matchingBipartite.edges,
);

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
    label: "Паросочетание K₂,₂: max 2",
    description: "Двудольная сеть K₂,₂: s→a, s→b; a→c, a→d, b→c, b→d; c→t, d→t; все пропускные способности 1.",
    n: matchingReduction.n,
    edges: matchingReduction.edges.map((edge) => ({ ...edge })),
  },
  {
    id: "layered",
    label: "Двухслойная: max 9",
    description: "Восемь вершин: из s выходит 9 единиц, двухслойная середина и три ребра в t.",
    n: 8,
    edges: [
      { from: 0, to: 1, cap: 4 },
      { from: 0, to: 2, cap: 3 },
      { from: 0, to: 3, cap: 2 },
      { from: 1, to: 4, cap: 3 },
      { from: 1, to: 5, cap: 2 },
      { from: 2, to: 4, cap: 2 },
      { from: 2, to: 5, cap: 3 },
      { from: 2, to: 6, cap: 2 },
      { from: 3, to: 5, cap: 2 },
      { from: 4, to: 6, cap: 2 },
      { from: 4, to: 7, cap: 4 },
      { from: 5, to: 6, cap: 3 },
      { from: 5, to: 7, cap: 3 },
      { from: 6, to: 7, cap: 3 },
    ],
  },
];

export function presetById(id: string): FlowPreset | undefined {
  return FLOW_PRESETS.find((preset) => preset.id === id);
}

export function matchingPresetById(id: string): BipartitePreset | undefined {
  return MATCHING_PRESETS.find((preset) => preset.id === id);
}

export const MAX_FLOW_CAPACITY = 999;
const CAPACITY_ERROR = `Пропускная способность должна быть целым числом от 0 до ${MAX_FLOW_CAPACITY}.`;

export type CapacityParse = { ok: true; cap: number } | { ok: false; error: string };

export function parseCapacity(raw: string): CapacityParse {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return { ok: false, error: CAPACITY_ERROR };
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_FLOW_CAPACITY) {
    return { ok: false, error: CAPACITY_ERROR };
  }
  return { ok: true, cap: value };
}

export function validateNetwork(n: number, edges: FlowEdge[]): string | null {
  if (!Number.isInteger(n) || n < MIN_FLOW_VERTICES)
    return "Нужно хотя бы две вершины: источник и сток должны различаться.";
  if (n > MAX_FLOW_VERTICES) return `Сеть поддерживает не больше ${MAX_FLOW_VERTICES} вершин.`;
  for (const [index, edge] of edges.entries()) {
    if (!Number.isInteger(edge.from) || !Number.isInteger(edge.to)) return `Ребро ${index + 1}: вершина не целая.`;
    if (edge.from < 0 || edge.from >= n || edge.to < 0 || edge.to >= n) return `Ребро ${index + 1}: вершина вне сети.`;
    if (edge.from === edge.to) return `Ребро ${index + 1}: петля не нужна.`;
    if (!Number.isInteger(edge.cap) || edge.cap < 0 || edge.cap > MAX_FLOW_CAPACITY)
      return `Ребро ${index + 1}: ${CAPACITY_ERROR.toLowerCase()}`;
  }
  return null;
}

export function validateBipartite(left: number, right: number, edges: BipartiteEdge[]): string | null {
  if (!Number.isInteger(left) || left < 0) return "Размер левой доли должен быть целым неотрицательным числом.";
  if (!Number.isInteger(right) || right < 0) return "Размер правой доли должен быть целым неотрицательным числом.";
  if (left + right + 2 > MAX_FLOW_VERTICES)
    return `Сведение к потоку поддерживает не больше ${MAX_FLOW_VERTICES} вершин: |X| + |Y| ≤ ${MAX_FLOW_VERTICES - 2}.`;
  const seen = new Set<string>();
  for (const [index, edge] of edges.entries()) {
    if (!Number.isInteger(edge.left) || !Number.isInteger(edge.right)) return `Ребро ${index + 1}: вершина не целая.`;
    if (edge.left < 0 || edge.left >= left || edge.right < 0 || edge.right >= right)
      return `Ребро ${index + 1}: вершина вне доли.`;
    const key = `${edge.left}:${edge.right}`;
    if (seen.has(key)) return `Ребро ${index + 1}: такая пара уже есть.`;
    seen.add(key);
  }
  return null;
}

export function findMissingEdge(n: number, edges: FlowEdge[]): FlowEdge | null {
  for (let from = 0; from < n; from++) {
    for (let to = 0; to < n; to++) {
      if (from === to) continue;
      if (!edges.some((edge) => edge.from === from && edge.to === to)) return { from, to, cap: 1 };
    }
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

function reachableFromSource(n: number, residual: ResidualArc[]): number[] {
  if (n <= 0) return [];
  const reachable = new Array<boolean>(n).fill(false);
  const adjacency: number[][] = Array.from({ length: n }, () => []);
  for (const arc of residual) {
    if (arc.from < 0 || arc.from >= n || arc.to < 0 || arc.to >= n) continue;
    adjacency[arc.from].push(arc.to);
  }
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
  return Array.from({ length: n }, (_, index) => index).filter((index) => reachable[index]);
}

export function residualReachable(n: number, edges: FlowEdge[], flows: number[]): number[] {
  return reachableFromSource(n, residualArcs(n, edges, flows));
}

export function cutCertificate(n: number, edges: FlowEdge[], flows: number[]): CutCertificate {
  const left = residualReachable(n, edges, flows);
  const leftSet = new Set(left);
  const right = Array.from({ length: Math.max(0, n) }, (_, index) => index).filter((index) => !leftSet.has(index));
  const forward: CutEdgeWitness[] = [];
  const backward: CutEdgeWitness[] = [];
  let capacity = 0;
  let flowOnCut = 0;
  for (let index = 0; index < edges.length; index++) {
    const edge = edges[index];
    const flow = flows[index] ?? 0;
    const witness: CutEdgeWitness = {
      edge: index,
      from: edge.from,
      to: edge.to,
      cap: edge.cap,
      flow,
      saturated: flow === edge.cap,
    };
    const fromLeft = leftSet.has(edge.from);
    const toLeft = leftSet.has(edge.to);
    if (fromLeft && !toLeft) {
      forward.push(witness);
      capacity += edge.cap;
      flowOnCut += flow;
    } else if (!fromLeft && toLeft) {
      backward.push(witness);
      flowOnCut -= flow;
    }
  }
  const tight = forward.every((edge) => edge.flow === edge.cap) && backward.every((edge) => edge.flow === 0);
  return { left, right, forward, backward, capacity, flowOnCut, tight };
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
  const left = reachableFromSource(n, residual);
  const leftSet = new Set(left);
  const cutEdges: number[] = [];
  let cutCapacity = 0;
  for (let index = 0; index < edges.length; index++) {
    const edge = edges[index];
    if (leftSet.has(edge.from) && !leftSet.has(edge.to)) {
      cutEdges.push(index);
      cutCapacity += edge.cap;
    }
  }
  const right = Array.from({ length: n }, (_, index) => index).filter((index) => !leftSet.has(index));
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

export function decomposeFlow(n: number, edges: FlowEdge[], flows: number[]): FlowDecomposition {
  const remaining = edges.map((_, index) => Math.max(0, flows[index] ?? 0));
  const paths: FlowPath[] = [];
  const cycles: FlowPath[] = [];

  const findPath = (start: number, target: number): { nodes: number[]; edges: number[] } | null => {
    if (start === target) return { nodes: [start], edges: [] };
    if (start < 0 || start >= n || target < 0 || target >= n) return null;
    const parentNode = new Array<number>(n).fill(-1);
    const parentEdge = new Array<number>(n).fill(-1);
    const queue = [start];
    parentNode[start] = start;
    let head = 0;
    while (head < queue.length && parentNode[target] === -1) {
      const node = queue[head++];
      for (let index = 0; index < edges.length; index++) {
        const edge = edges[index];
        if (remaining[index] <= 0 || edge.from !== node) continue;
        if (parentNode[edge.to] !== -1) continue;
        parentNode[edge.to] = node;
        parentEdge[edge.to] = index;
        queue.push(edge.to);
        if (edge.to === target) break;
      }
    }
    if (parentNode[target] === -1) return null;
    const nodes: number[] = [];
    const used: number[] = [];
    let node = target;
    while (node !== start) {
      nodes.push(node);
      used.push(parentEdge[node]);
      node = parentNode[node];
    }
    nodes.push(start);
    nodes.reverse();
    used.reverse();
    return { nodes, edges: used };
  };

  while (true) {
    const found = findPath(0, n - 1);
    if (!found || found.edges.length === 0) break;
    let amount = Number.POSITIVE_INFINITY;
    for (const index of found.edges) amount = Math.min(amount, remaining[index]);
    if (!(amount > 0) || !Number.isFinite(amount)) break;
    for (const index of found.edges) remaining[index] -= amount;
    paths.push({ path: found.nodes, edges: found.edges, amount });
  }

  for (let startEdge = 0; startEdge < edges.length; startEdge++) {
    while (remaining[startEdge] > 0) {
      const edge = edges[startEdge];
      const returnPath = findPath(edge.to, edge.from);
      if (!returnPath) break;
      const cycleEdges = [startEdge, ...returnPath.edges];
      let amount = remaining[startEdge];
      for (const index of returnPath.edges) amount = Math.min(amount, remaining[index]);
      if (!(amount > 0) || !Number.isFinite(amount)) break;
      for (const index of cycleEdges) remaining[index] -= amount;
      cycles.push({
        path: [edge.from, ...returnPath.nodes],
        edges: cycleEdges,
        amount,
      });
    }
  }

  const total = paths.reduce((sum, item) => sum + item.amount, 0);
  return { paths, cycles, total };
}

function compareIndexLists(a: number[], b: number[]): number {
  for (let index = 0; index < Math.min(a.length, b.length); index++) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return a.length - b.length;
}

export function hallWitnesses(left: number, right: number, edges: BipartiteEdge[]): HallWitness[] {
  if (validateBipartite(left, right, edges)) return [];
  const witnesses: HallWitness[] = [];
  for (let mask = 1; mask < 1 << left; mask++) {
    const subset: number[] = [];
    const neighbors = new Set<number>();
    for (let index = 0; index < left; index++) {
      if ((mask & (1 << index)) !== 0) subset.push(index);
    }
    for (const edge of edges) {
      if ((mask & (1 << edge.left)) !== 0) neighbors.add(edge.right);
    }
    const neighborList = [...neighbors].sort((a, b) => a - b);
    if (neighborList.length < subset.length) {
      witnesses.push({
        left: subset,
        neighbors: neighborList,
        deficiency: subset.length - neighborList.length,
      });
    }
  }
  witnesses.sort(
    (a, b) =>
      a.left.length - b.left.length || compareIndexLists(a.left, b.left) || compareIndexLists(a.neighbors, b.neighbors),
  );
  return witnesses;
}

export function bipartiteMatching(left: number, right: number, edges: BipartiteEdge[]): BipartiteMatchingResult {
  const validation = validateBipartite(left, right, edges);
  if (validation) {
    return {
      ok: false,
      error: validation,
      matching: [],
      size: 0,
      unmatchedLeft: [],
      unmatchedRight: [],
      saturatesLeft: false,
      saturatesRight: false,
      perfect: false,
      reachableLeft: [],
      reachableRight: [],
      cover: { left: [], right: [], size: 0, coversAllEdges: true },
      hallWitness: null,
      hallHolds: false,
      reduction: { n: 0, edges: [], sourceEdges: [], middleEdges: [], sinkEdges: [] },
      flow: maxFlow(0, []),
    };
  }
  const reduction = bipartiteFlowNetwork(left, right, edges);
  const flow = maxFlow(reduction.n, reduction.edges);
  const flows = flow.flows;
  const matching: MatchingEdge[] = [];
  for (let index = 0; index < edges.length; index++) {
    if ((flows[reduction.middleEdges[index]] ?? 0) > 0) {
      const edge = edges[index];
      matching.push({ edge: index, left: edge.left, right: edge.right });
    }
  }
  const matchedLeft = new Set(matching.map((edge) => edge.left));
  const matchedRight = new Set(matching.map((edge) => edge.right));
  const unmatchedLeft = Array.from({ length: left }, (_, index) => index).filter((index) => !matchedLeft.has(index));
  const unmatchedRight = Array.from({ length: right }, (_, index) => index).filter((index) => !matchedRight.has(index));
  const reachableSet = new Set(flow.reachable);
  const reachableLeft = Array.from({ length: left }, (_, index) => index).filter((index) =>
    reachableSet.has(1 + index),
  );
  const reachableRight = Array.from({ length: right }, (_, index) => index).filter((index) =>
    reachableSet.has(1 + left + index),
  );
  const reachableLeftSet = new Set(reachableLeft);
  const coverLeft = Array.from({ length: left }, (_, index) => index).filter((index) => !reachableLeftSet.has(index));
  const coverRight = reachableRight.slice();
  const coverLeftSet = new Set(coverLeft);
  const coverRightSet = new Set(coverRight);
  const coversAllEdges = edges.every((edge) => coverLeftSet.has(edge.left) || coverRightSet.has(edge.right));
  const cover: KonigCover = {
    left: coverLeft,
    right: coverRight,
    size: coverLeft.length + coverRight.length,
    coversAllEdges,
  };
  const saturatesLeft = unmatchedLeft.length === 0;
  const saturatesRight = unmatchedRight.length === 0;
  const perfect = left === right && saturatesLeft;
  const hallWitness = saturatesLeft
    ? null
    : {
        left: reachableLeft.slice(),
        neighbors: reachableRight.slice(),
        deficiency: reachableLeft.length - reachableRight.length,
      };
  return {
    ok: true,
    matching,
    size: matching.length,
    unmatchedLeft,
    unmatchedRight,
    saturatesLeft,
    saturatesRight,
    perfect,
    reachableLeft,
    reachableRight,
    cover,
    hallWitness,
    hallHolds: saturatesLeft,
    reduction,
    flow,
  };
}

export function bipartiteNames(left: number, right: number): { left: string[]; right: string[] } {
  const names = vertexNames(left + right + 2);
  return {
    left: names.slice(1, 1 + left),
    right: names.slice(1 + left, 1 + left + right),
  };
}

export function vertexName(n: number, index: number): string {
  return vertexNames(n)[index] ?? String(index);
}
