/* Bridges and articulation points: presets, Tarjan DFS low-link trace, and removal impact. */

export interface RawEdge {
  id: string;
  from: number;
  to: number;
}

export interface BridgePreset {
  id: string;
  label: string;
  description: string;
  positions: Array<[number, number]>;
  edges: Array<[number, number]>;
}

export const BRIDGE_PRESETS: BridgePreset[] = [
  {
    id: "network",
    label: "Сеть с перемычкой",
    description: "Два цикла и хвост, соединённые мостами: видны и рёберные, и вершинные разрезы.",
    positions: [
      [75, 120],
      [160, 62],
      [160, 178],
      [300, 120],
      [405, 55],
      [405, 185],
      [535, 120],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 0],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 3],
      [4, 6],
    ],
  },
  {
    id: "rings",
    label: "Два кольца с перемычкой",
    description: "Два треугольника соединены единственным ребром: это мост, а его концы — точки сочленения.",
    positions: [
      [86, 120],
      [180, 55],
      [180, 185],
      [380, 120],
      [475, 55],
      [475, 185],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 0],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 3],
    ],
  },
  {
    id: "star",
    label: "Звезда",
    description: "Каждое ребро — мост; центр — точка сочленения, листья не являются сочленениями.",
    positions: [
      [300, 120],
      [120, 120],
      [300, 35],
      [480, 120],
      [300, 205],
    ],
    edges: [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
    ],
  },
  {
    id: "wheel",
    label: "Колесо",
    description:
      "Цикл с центром: мостов нет, точек сочленения нет — ни одно ребро и ни одна вершина не рвёт связность.",
    positions: [
      [300, 120],
      [300, 35],
      [425, 85],
      [405, 205],
      [195, 205],
      [175, 85],
    ],
    edges: [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
      [0, 5],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 1],
    ],
  },
  {
    id: "split",
    label: "Два лагеря",
    description: "Несвязный граф: DFS-лес, треугольник и путь из трёх вершин; компоненты считаются отдельно.",
    positions: [
      [85, 120],
      [180, 55],
      [180, 185],
      [360, 80],
      [450, 120],
      [540, 160],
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

export function presetById(id: string): BridgePreset | undefined {
  return BRIDGE_PRESETS.find((preset) => preset.id === id);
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

export function adjacencyUndirected(
  n: number,
  edges: RawEdge[],
  removedVertex: number | null = null,
  removedEdgeId: string | null = null,
): AdjacencyEntry[][] {
  const size = Math.max(0, n);
  const adj: AdjacencyEntry[][] = Array.from({ length: size }, () => []);
  for (const edge of edges) {
    if (edge.id === removedEdgeId) continue;
    if (edge.from === removedVertex || edge.to === removedVertex) continue;
    if (!Number.isInteger(edge.from) || !Number.isInteger(edge.to)) continue;
    if (edge.from < 0 || edge.to < 0 || edge.from >= size || edge.to >= size || edge.from === edge.to) continue;
    adj[edge.from].push({ to: edge.to, edge });
    adj[edge.to].push({ to: edge.from, edge });
  }
  for (const list of adj) list.sort((a, b) => a.to - b.to || a.edge.id.localeCompare(b.edge.id));
  return adj;
}

export interface Removal {
  kind: "edge" | "vertex";
  id: string;
}

export function connectedComponents(n: number, edges: RawEdge[], removal: Removal | null = null): number[][] {
  const removedVertex = removal?.kind === "vertex" ? Number(removal.id) : null;
  const removedEdgeId = removal?.kind === "edge" ? removal.id : null;
  const adj = adjacencyUndirected(n, edges, removedVertex, removedEdgeId);
  const seen = new Array<boolean>(n).fill(false);
  if (removedVertex !== null && removedVertex >= 0 && removedVertex < n) seen[removedVertex] = true;
  const components: number[][] = [];
  for (let start = 0; start < n; start++) {
    if (seen[start]) continue;
    const part: number[] = [];
    const queue = [start];
    seen[start] = true;
    for (let head = 0; head < queue.length; head++) {
      const u = queue[head];
      part.push(u);
      for (const entry of adj[u]) {
        if (seen[entry.to]) continue;
        seen[entry.to] = true;
        queue.push(entry.to);
      }
    }
    part.sort((a, b) => a - b);
    components.push(part);
  }
  components.sort((a, b) => a[0] - b[0]);
  return components;
}

export type CutPhase = "init" | "enter" | "tree" | "back" | "skip" | "exit" | "done";

export interface CutStep {
  phase: CutPhase;
  current: number | null;
  activeEdge: string | null;
  disc: Array<number | null>;
  low: Array<number | null>;
  parent: Array<number | null>;
  color: Array<"white" | "gray" | "black">;
  stack: number[];
  treeEdges: string[];
  backEdges: string[];
  bridges: string[];
  articulations: number[];
  message: string;
}

export interface CutResult {
  steps: CutStep[];
  disc: Array<number | null>;
  low: Array<number | null>;
  parent: Array<number | null>;
  bridgeEdges: RawEdge[];
  bridgeIds: string[];
  articulations: number[];
  components: number[][];
  treeEdges: string[];
  backEdges: string[];
}

export function analyzeCuts(n: number, edges: RawEdge[]): CutResult {
  const safeN = Math.max(0, n);
  const adj = adjacencyUndirected(safeN, edges);
  const disc = new Array<number | null>(safeN).fill(null);
  const low = new Array<number | null>(safeN).fill(null);
  const parent = new Array<number | null>(safeN).fill(null);
  const parentEdge = new Array<string | null>(safeN).fill(null);
  const color = new Array<"white" | "gray" | "black">(safeN).fill("white");
  const childCount = new Array<number>(safeN).fill(0);
  const stack: number[] = [];
  const treeEdges = new Set<string>();
  const backEdges = new Set<string>();
  const bridgeIds = new Set<string>();
  const articulations = new Set<number>();
  const steps: CutStep[] = [];
  let current: number | null = null;
  let activeEdge: string | null = null;
  let timer = 1;
  let rootCount = 0;

  const snapshot = (phase: CutPhase, message: string) => {
    steps.push({
      phase,
      current,
      activeEdge,
      disc: [...disc],
      low: [...low],
      parent: [...parent],
      color: [...color],
      stack: [...stack],
      treeEdges: [...treeEdges],
      backEdges: [...backEdges],
      bridges: [...bridgeIds],
      articulations: [...articulations].sort((a, b) => a - b),
      message,
    });
  };

  const dfs = (u: number) => {
    disc[u] = timer;
    low[u] = disc[u];
    timer += 1;
    color[u] = "gray";
    stack.push(u);
    current = u;
    activeEdge = null;
    const parentName = parent[u] === null ? "корень дерева" : `родитель ${vertexName(parent[u] as number)}`;
    snapshot(
      "enter",
      `Входим в ${vertexName(u)} (${parentName}): d(${vertexName(u)})=${disc[u]}, low(${vertexName(u)})=${low[u]}.`,
    );

    for (const entry of adj[u]) {
      const v = entry.to;
      const edge = entry.edge;
      if (edge.id === parentEdge[u]) {
        current = u;
        activeEdge = edge.id;
        snapshot("skip", `Ребро ${edge.id} — то же, по которому пришли; обратный проход пропускается.`);
        continue;
      }
      if (disc[v] === null) {
        treeEdges.add(edge.id);
        parent[v] = u;
        parentEdge[v] = edge.id;
        childCount[u] += 1;
        current = u;
        activeEdge = edge.id;
        snapshot(
          "tree",
          `Ребро ${edge.id} (${vertexName(u)}–${vertexName(v)}) древесное: спускаемся в ${vertexName(v)}.`,
        );
        dfs(v);
        current = u;
        activeEdge = edge.id;
      } else if ((disc[v] as number) < (disc[u] as number)) {
        backEdges.add(edge.id);
        low[u] = Math.min(low[u] as number, disc[v] as number);
        current = u;
        activeEdge = edge.id;
        snapshot(
          "back",
          `Ребро ${edge.id} (${vertexName(u)}–${vertexName(v)}) ведёт к предку: low(${vertexName(u)}) становится ${low[u]}.`,
        );
      } else {
        current = u;
        activeEdge = edge.id;
        snapshot(
          "skip",
          `Ребро ${edge.id} ведёт в уже открытую вершину ${vertexName(v)}; при обходе вниз оно не меняет low.`,
        );
      }
    }

    color[u] = "black";
    stack.pop();
    current = u;
    activeEdge = null;
    const updates: string[] = [];
    if (parent[u] !== null) {
      const p = parent[u] as number;
      low[p] = Math.min(low[p] as number, low[u] as number);
      if ((low[u] as number) > (disc[p] as number)) {
        const bridgeId = parentEdge[u] as string;
        bridgeIds.add(bridgeId);
        updates.push(`ребро ${bridgeId} (${vertexName(p)}–${vertexName(u)}) — мост`);
      }
      if (parent[p] !== null && (low[u] as number) >= (disc[p] as number)) {
        articulations.add(p);
        updates.push(`${vertexName(p)} — точка сочленения`);
      }
    } else if (childCount[u] > 1) {
      articulations.add(u);
      updates.push(`${vertexName(u)} — точка сочленения (корень с ${childCount[u]} детьми)`);
    }
    const tail = updates.length ? ` ${updates.join("; ")}.` : "";
    snapshot(
      "exit",
      `Выходим из ${vertexName(u)}: low=${low[u]}, d=${disc[u]}; стек снова ${stack.map(vertexName).join(" → ") || "пуст"}.${tail}`,
    );
  };

  current = null;
  activeEdge = null;
  snapshot(
    "init",
    `Граф: ${safeN} вершин, ${adj.reduce((sum, list) => sum + list.length, 0) / 2} рёбер. Запускаем DFS-лес.`,
  );
  for (let start = 0; start < safeN; start++) {
    if (color[start] !== "white") continue;
    rootCount += 1;
    if (rootCount > 1) {
      current = null;
      activeEdge = null;
      snapshot("enter", `Следующая компонента связности: стартуем DFS из ${vertexName(start)}.`);
    }
    dfs(start);
  }
  current = null;
  activeEdge = null;
  const components = connectedComponents(safeN, edges);
  const bridgeList = [...bridgeIds]
    .map((id) => edges.find((edge) => edge.id === id))
    .filter((edge): edge is RawEdge => Boolean(edge))
    .sort((a, b) => a.id.localeCompare(b.id));
  const finalMessage =
    `DFS завершён: компонент связности ${components.length}, мостов ${bridgeList.length}` +
    `${bridgeList.length ? ` (${bridgeList.map((edge) => edge.id).join(", ")})` : ""}, ` +
    `точек сочленения ${articulations.size}${
      articulations.size
        ? ` (${[...articulations]
            .sort((a, b) => a - b)
            .map(vertexName)
            .join(", ")})`
        : ""
    }.`;
  snapshot("done", finalMessage);
  return {
    steps,
    disc: [...disc],
    low: [...low],
    parent: [...parent],
    bridgeEdges: bridgeList,
    bridgeIds: bridgeList.map((edge) => edge.id),
    articulations: [...articulations].sort((a, b) => a - b),
    components,
    treeEdges: [...treeEdges],
    backEdges: [...backEdges],
  };
}

export interface RemovalImpact {
  removedLabel: string;
  before: number[][];
  after: number[][];
  broken: boolean;
  message: string;
}

export function removalImpact(n: number, edges: RawEdge[], removal: Removal | null): RemovalImpact {
  const before = connectedComponents(n, edges);
  if (!removal) {
    return { removedLabel: "ничего не удалено", before, after: before, broken: false, message: "" };
  }
  const after = connectedComponents(n, edges, removal);
  let removedLabel: string;
  if (removal.kind === "vertex") {
    const vertex = Number(removal.id);
    removedLabel = `вершина ${vertexName(vertex)}`;
  } else {
    const edge = edges.find((item) => item.id === removal.id);
    removedLabel = edge ? `ребро ${edge.id} (${vertexName(edge.from)}–${vertexName(edge.to)})` : `ребро ${removal.id}`;
  }
  const broken = after.length > before.length;
  const parts = after.map((component) => component.map(vertexName).join("")).join(" | ");
  const message = broken
    ? `После удаления (${removedLabel}) компонент стало ${after.length} вместо ${before.length}: ${parts}.`
    : `После удаления (${removedLabel}) граф остаётся связным в прежних компонентах: ${parts || "пусто"}.`;
  return { removedLabel, before, after, broken, message };
}
