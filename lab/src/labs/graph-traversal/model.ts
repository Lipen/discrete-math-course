/* Graph traversal model: presets, BFS with layers, DFS with edge classification and timestamps. */

export interface RawEdge {
  id: string;
  from: number;
  to: number;
}

export interface GraphPreset {
  id: string;
  label: string;
  description: string;
  directed: boolean;
  source: number;
  positions: Array<[number, number]>;
  edges: Array<[number, number]>;
}

export const GRAPH_PRESETS: GraphPreset[] = [
  {
    id: "hex",
    label: "Шестиугольник с хордой",
    description: "Неориентированный цикл с одной хордой: BFS даёт слои, DFS находит обратное ребро.",
    directed: false,
    source: 0,
    positions: [
      [82, 170],
      [205, 75],
      [385, 75],
      [520, 170],
      [390, 270],
      [205, 270],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 0],
      [1, 4],
    ],
  },
  {
    id: "dag",
    label: "План проекта",
    description: "Ориентированный ациклический граф: DFS даёт лес без обратных рёбер и топологический порядок.",
    directed: true,
    source: 0,
    positions: [
      [72, 170],
      [205, 85],
      [205, 255],
      [365, 85],
      [365, 255],
      [520, 170],
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 3],
      [1, 4],
      [2, 4],
      [3, 5],
      [4, 5],
    ],
  },
  {
    id: "cycle",
    label: "Контур с ответвлением",
    description: "Ориентированный цикл и ветвь: DFS находит обратное ребро и не даёт топологического порядка.",
    directed: true,
    source: 0,
    positions: [
      [76, 170],
      [205, 80],
      [365, 70],
      [510, 140],
      [420, 270],
      [220, 280],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 0],
      [1, 5],
      [5, 3],
    ],
  },
  {
    id: "split",
    label: "Два компонента",
    description: "Несвязный граф: из выбранного старта видны не все вершины, и обход это показывает.",
    directed: false,
    source: 0,
    positions: [
      [86, 135],
      [195, 78],
      [195, 208],
      [402, 92],
      [515, 170],
      [402, 248],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 0],
      [3, 4],
      [4, 5],
    ],
  },
];

export function presetById(id: string): GraphPreset | undefined {
  return GRAPH_PRESETS.find((preset) => preset.id === id);
}

export function vertexName(index: number): string {
  if (index >= 0 && index < 26) return String.fromCharCode(65 + index);
  return `v${index + 1}`;
}

export function edgesFromPairs(pairs: Array<[number, number]>): RawEdge[] {
  return pairs.map(([from, to], index) => ({ id: `e${index}`, from, to }));
}

export interface AdjacencyEntry {
  to: number;
  edge: RawEdge;
}

export function adjacencyList(n: number, edges: RawEdge[], directed: boolean): AdjacencyEntry[][] {
  const adj: AdjacencyEntry[][] = Array.from({ length: Math.max(0, n) }, () => []);
  for (const edge of edges) {
    if (!Number.isInteger(edge.from) || !Number.isInteger(edge.to)) continue;
    if (edge.from < 0 || edge.to < 0 || edge.from >= n || edge.to >= n) continue;
    adj[edge.from].push({ to: edge.to, edge });
    if (!directed && edge.from !== edge.to) adj[edge.to].push({ to: edge.from, edge });
  }
  for (const list of adj) {
    list.sort((a, b) => a.to - b.to || a.edge.id.localeCompare(b.edge.id));
  }
  return adj;
}

export type BfsPhase = "init" | "dequeue" | "discover" | "skip" | "finish" | "done";

export interface BfsStep {
  phase: BfsPhase;
  current: number | null;
  activeEdge: string | null;
  queue: number[];
  dist: Array<number | null>;
  parent: Array<number | null>;
  order: number[];
  treeEdges: string[];
  nonTreeEdges: string[];
  message: string;
}

export interface BfsResult {
  directed: boolean;
  source: number;
  steps: BfsStep[];
  dist: Array<number | null>;
  parent: Array<number | null>;
  order: number[];
  levels: number[][];
  treeEdges: string[];
  nonTreeEdges: string[];
  unreachable: number[];
  maxDistance: number | null;
}

export function bfs(n: number, edges: RawEdge[], directed: boolean, source: number): BfsResult {
  const safeN = Math.max(0, n);
  const adj = adjacencyList(safeN, edges, directed);
  const dist: Array<number | null> = new Array(safeN).fill(null);
  const parent: Array<number | null> = new Array(safeN).fill(null);
  const order: number[] = [];
  const queue: number[] = [];
  const tree = new Set<string>();
  const nonTree = new Set<string>();
  const steps: BfsStep[] = [];
  let current: number | null = null;
  let activeEdge: string | null = null;

  const snapshot = (phase: BfsPhase, message: string) => {
    steps.push({
      phase,
      current,
      activeEdge,
      queue: [...queue],
      dist: [...dist],
      parent: [...parent],
      order: [...order],
      treeEdges: [...tree],
      nonTreeEdges: [...nonTree],
      message,
    });
  };

  if (!Number.isInteger(source) || source < 0 || source >= safeN) {
    snapshot("done", "Источник вне графа: обход не начат.");
    return {
      directed,
      source,
      steps,
      dist,
      parent,
      order,
      levels: [],
      treeEdges: [],
      nonTreeEdges: [],
      unreachable: Array.from({ length: safeN }, (_, index) => index),
      maxDistance: null,
    };
  }

  dist[source] = 0;
  order.push(source);
  queue.push(source);
  snapshot("init", `Старт: ${vertexName(source)} в очереди, расстояние 0.`);

  while (queue.length > 0) {
    const u = queue.shift() as number;
    current = u;
    activeEdge = null;
    snapshot("dequeue", `${vertexName(u)} выходит из очереди.`);
    for (const entry of adj[u] ?? []) {
      const v = entry.to;
      activeEdge = entry.edge.id;
      if (dist[v] === null) {
        dist[v] = (dist[u] as number) + 1;
        parent[v] = u;
        order.push(v);
        queue.push(v);
        tree.add(entry.edge.id);
        snapshot(
          "discover",
          `Ребро ${vertexName(u)} — ${vertexName(v)}: ${vertexName(v)} ещё не открыта, дерево BFS, d = ${dist[v]}.`,
        );
      } else if (tree.has(entry.edge.id)) {
        snapshot("skip", `Ребро ${vertexName(u)} — ${vertexName(v)}: обратная сторона ребра дерева.`);
      } else {
        nonTree.add(entry.edge.id);
        snapshot(
          "skip",
          `Ребро ${vertexName(u)} — ${vertexName(v)}: ${vertexName(v)} уже открыта (d = ${dist[v]}), ребро вне дерева.`,
        );
      }
    }
    activeEdge = null;
    snapshot("finish", `${vertexName(u)} обработана.`);
  }

  current = null;
  activeEdge = null;
  const unreachable: number[] = [];
  for (let v = 0; v < safeN; v++) if (dist[v] === null) unreachable.push(v);
  const maxDistance = dist.reduce<number | null>(
    (best, value) => (value !== null && (best === null || value > best) ? value : best),
    null,
  );
  const levelCount = maxDistance === null ? 0 : maxDistance + 1;
  const levels: number[][] = Array.from({ length: levelCount }, () => []);
  for (const v of order) {
    const d = dist[v];
    if (d !== null) levels[d].push(v);
  }
  const suffix =
    unreachable.length > 0
      ? `достижимо ${order.length} из ${safeN}; недостижимы: ${unreachable.map(vertexName).join(", ")}.`
      : `достижимы все ${safeN} вершин.`;
  snapshot("done", `Очередь пуста: ${suffix}`);

  return {
    directed,
    source,
    steps,
    dist,
    parent,
    order,
    levels,
    treeEdges: [...tree],
    nonTreeEdges: [...nonTree],
    unreachable,
    maxDistance,
  };
}

export type DfsPhase = "init" | "enter" | "skip" | "back" | "forward" | "cross" | "exit" | "done";
export type DfsEdgeRole = "tree" | "back" | "forward" | "cross";
export type DfsColor = "white" | "gray" | "black";

export interface DfsStep {
  phase: DfsPhase;
  current: number | null;
  activeEdge: string | null;
  color: DfsColor[];
  discovery: Array<number | null>;
  finish: Array<number | null>;
  parent: Array<number | null>;
  stack: number[];
  order: number[];
  edgeClasses: Record<string, DfsEdgeRole>;
  message: string;
}

export interface DfsResult {
  directed: boolean;
  source: number;
  steps: DfsStep[];
  discovery: Array<number | null>;
  finish: Array<number | null>;
  parent: Array<number | null>;
  order: number[];
  edgeClasses: Record<string, DfsEdgeRole>;
  treeEdges: string[];
  backEdges: string[];
  forwardEdges: string[];
  crossEdges: string[];
  unreachable: number[];
  topologicalOrder: number[] | null;
  isDag: boolean | null;
  cycleWitness: { edge: string; from: number; to: number } | null;
}

function dfsForestTopologicalOrder(n: number, edges: RawEdge[], source: number): number[] | null {
  const safeN = Math.max(0, n);
  const adj = adjacencyList(safeN, edges, true);
  const color: DfsColor[] = new Array(safeN).fill("white");
  const finish: number[] = [];
  let acyclic = true;
  const visit = (u: number) => {
    color[u] = "gray";
    for (const entry of adj[u] ?? []) {
      const v = entry.to;
      if (color[v] === "gray") {
        acyclic = false;
        return;
      }
      if (color[v] === "white") visit(v);
      if (!acyclic) return;
    }
    color[u] = "black";
    finish.push(u);
  };
  const roots: number[] = [];
  if (Number.isInteger(source) && source >= 0 && source < safeN) roots.push(source);
  for (let v = 0; v < safeN; v++) {
    if (v !== source) roots.push(v);
  }
  for (const root of roots) {
    if (color[root] === "white") visit(root);
    if (!acyclic) return null;
  }
  return finish.reverse();
}

export function dfs(n: number, edges: RawEdge[], directed: boolean, source: number): DfsResult {
  const safeN = Math.max(0, n);
  const adj = adjacencyList(safeN, edges, directed);
  const color: DfsColor[] = new Array(safeN).fill("white");
  const discovery: Array<number | null> = new Array(safeN).fill(null);
  const finish: Array<number | null> = new Array(safeN).fill(null);
  const parent: Array<number | null> = new Array(safeN).fill(null);
  const order: number[] = [];
  const stack: number[] = [];
  const edgeClass = new Map<string, DfsEdgeRole>();
  const steps: DfsStep[] = [];
  let current: number | null = null;
  let activeEdge: string | null = null;
  let timer = 0;
  const witnessState: { value: { edge: string; from: number; to: number } | null } = { value: null };

  const snapshot = (phase: DfsPhase, message: string) => {
    steps.push({
      phase,
      current,
      activeEdge,
      color: [...color],
      discovery: [...discovery],
      finish: [...finish],
      parent: [...parent],
      stack: [...stack],
      order: [...order],
      edgeClasses: Object.fromEntries(edgeClass),
      message,
    });
  };

  if (!Number.isInteger(source) || source < 0 || source >= safeN) {
    snapshot("done", "Источник вне графа: обход не начат.");
    const topo = directed ? dfsForestTopologicalOrder(safeN, edges, source) : null;
    return {
      directed,
      source,
      steps,
      discovery,
      finish,
      parent,
      order,
      edgeClasses: {},
      treeEdges: [],
      backEdges: [],
      forwardEdges: [],
      crossEdges: [],
      unreachable: Array.from({ length: safeN }, (_, index) => index),
      topologicalOrder: topo,
      isDag: directed ? topo !== null : null,
      cycleWitness: null,
    };
  }

  snapshot("init", `Старт из ${vertexName(source)}: стек пуст, все вершины белые.`);

  const visit = (u: number, incoming: { edgeId: string; from: number } | null) => {
    color[u] = "gray";
    discovery[u] = ++timer;
    order.push(u);
    stack.push(u);
    current = u;
    activeEdge = incoming?.edgeId ?? null;
    snapshot(
      "enter",
      incoming
        ? `По ребру ${vertexName(incoming.from)} → ${vertexName(u)} входим в ${vertexName(u)}: d = ${timer}.`
        : `Входим в ${vertexName(u)}: d = ${timer}.`,
    );
    for (const entry of adj[u] ?? []) {
      const v = entry.to;
      activeEdge = entry.edge.id;
      if (!directed && edgeClass.has(entry.edge.id)) {
        snapshot("skip", `Ребро ${vertexName(u)} — ${vertexName(v)} уже разобрано.`);
        continue;
      }
      if (color[v] === "white") {
        edgeClass.set(entry.edge.id, "tree");
        parent[v] = u;
        visit(v, { edgeId: entry.edge.id, from: u });
        current = u;
        activeEdge = entry.edge.id;
      } else if (color[v] === "gray") {
        edgeClass.set(entry.edge.id, "back");
        if (witnessState.value === null) witnessState.value = { edge: entry.edge.id, from: u, to: v };
        snapshot("back", `Ребро ${vertexName(u)} → ${vertexName(v)}: ${vertexName(v)} в стеке → обратное, есть цикл.`);
      } else {
        const role: DfsEdgeRole = (discovery[v] as number) > (discovery[u] as number) ? "forward" : "cross";
        edgeClass.set(entry.edge.id, role);
        snapshot(
          role,
          role === "forward"
            ? `Ребро ${vertexName(u)} → ${vertexName(v)}: ${vertexName(v)} уже черная и потомок → прямое.`
            : `Ребро ${vertexName(u)} → ${vertexName(v)}: ${vertexName(v)} уже черная, не потомок → сшивающее.`,
        );
      }
    }
    activeEdge = null;
    color[u] = "black";
    finish[u] = ++timer;
    stack.pop();
    current = stack[stack.length - 1] ?? null;
    snapshot("exit", `Выходим из ${vertexName(u)}: f = ${timer}.`);
  };

  visit(source, null);
  current = null;
  activeEdge = null;
  const unreachable: number[] = [];
  for (let v = 0; v < safeN; v++) if (discovery[v] === null) unreachable.push(v);
  const topo = directed ? dfsForestTopologicalOrder(safeN, edges, source) : null;
  const isDag = directed ? topo !== null : null;
  if (directed) {
    snapshot(
      "done",
      isDag
        ? `Обход завершён: обратных рёбер нет, граф ациклический; топологический порядок найден.`
        : witnessState.value
          ? `Обход завершён: обратное ребро ${vertexName(witnessState.value.from)} → ${vertexName(witnessState.value.to)} показывает цикл.`
          : "Обход завершён: есть цикл вне достижимой части.",
    );
  } else {
    snapshot(
      "done",
      witnessState.value
        ? "Обход завершён: неориентированный граф содержит цикл."
        : "Обход завершён: в достижимой части цикла нет (дерево).",
    );
  }

  const edgeClasses = Object.fromEntries(edgeClass) as Record<string, DfsEdgeRole>;
  const byRole = (role: DfsEdgeRole) =>
    [...edgeClass.entries()].filter(([, value]) => value === role).map(([id]) => id);
  return {
    directed,
    source,
    steps,
    discovery,
    finish,
    parent,
    order,
    edgeClasses,
    treeEdges: byRole("tree"),
    backEdges: byRole("back"),
    forwardEdges: byRole("forward"),
    crossEdges: byRole("cross"),
    unreachable,
    topologicalOrder: topo,
    isDag,
    cycleWitness: witnessState.value,
  };
}
