/* Huffman lab: greedy merges, tree layout, prefix codes and code cost. */

export interface Entry {
  symbol: string;
  weight: number;
}

export interface TreeNode {
  id: number;
  symbol: string | null;
  weight: number;
  left: TreeNode | null;
  right: TreeNode | null;
  order: number;
}

export interface Merge {
  left: TreeNode;
  right: TreeNode;
  weight: number;
}

export interface Stats {
  total: number;
  L: number;
  H: number;
  gap: number;
  merges: Merge[];
}

export interface HuffmanModel {
  tree: TreeNode | null;
  codes: Map<TreeNode, string>;
  stats: Stats;
}

export interface CodeRow {
  symbol: string;
  weight: number;
  code: string;
}

export interface EdgeLayout {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  labelX: number;
  labelY: number;
  bit: string;
}

export interface NodeLayout {
  x: number;
  y: number;
  isLeaf: boolean;
  symbol: string | null;
  weight: number;
  code: string;
}

export interface TreeLayout {
  width: number;
  height: number;
  edges: EdgeLayout[];
  nodes: NodeLayout[];
}

export const PRESET_OPTIONS: { value: string; label: string }[] = [
  { value: "classic", label: "классический пример" },
  { value: "equal", label: "равные частоты" },
  { value: "skew", label: "сильно неравные" },
  { value: "two", label: "два символа" },
];

const presets: Record<string, [string, number][]> = {
  classic: [
    ["A", 45],
    ["B", 13],
    ["C", 12],
    ["D", 16],
    ["E", 9],
    ["F", 5],
  ],
  equal: [
    ["A", 1],
    ["B", 1],
    ["C", 1],
    ["D", 1],
  ],
  skew: [
    ["A", 70],
    ["B", 10],
    ["C", 10],
    ["D", 5],
    ["E", 5],
  ],
  two: [
    ["A", 1],
    ["B", 1],
  ],
};

export function entriesForPreset(name: string): Entry[] {
  return presets[name].map(([symbol, weight]) => ({ symbol, weight }));
}

export function entriesToText(entries: Entry[]): string {
  return entries.map((e) => e.symbol + " " + e.weight).join("\n");
}

export function parseFrequencies(text: string): Entry[] {
  const rows: Entry[] = [];
  const seen = new Set<string>();
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const match = line.match(/^(.+?)[\s:=]+(\d+(?:[.,]\d+)?)$/);
    if (!match) throw new Error("Строка " + (i + 1) + ": ожидается имя и положительный вес.");
    const symbol = match[1].trim();
    const weight = Number(match[2].replace(",", "."));
    if (!Number.isFinite(weight) || weight <= 0)
      throw new Error("Строка " + (i + 1) + ": вес должен быть положительным.");
    if (seen.has(symbol)) throw new Error("Символ «" + symbol + "» повторяется.");
    seen.add(symbol);
    rows.push({ symbol, weight });
  }
  if (rows.length === 0) throw new Error("Нужен хотя бы один символ.");
  return rows;
}

export function computeHuffman(entries: Entry[]): HuffmanModel {
  const nodes: TreeNode[] = [];
  const merges: Merge[] = [];
  let counter = 0;
  for (const entry of entries) {
    nodes.push({
      id: counter++,
      symbol: entry.symbol,
      weight: entry.weight,
      left: null,
      right: null,
      order: counter,
    });
  }
  while (nodes.length > 1) {
    nodes.sort((a, b) => a.weight - b.weight || a.order - b.order);
    const left = nodes[0];
    const right = nodes[1];
    nodes.splice(0, 2);
    const parent: TreeNode = {
      id: counter++,
      symbol: null,
      weight: left.weight + right.weight,
      left,
      right,
      order: counter,
    };
    nodes.push(parent);
    merges.push({ left, right, weight: parent.weight });
  }
  const tree = nodes[0] || null;
  const codes = new Map<TreeNode, string>();
  if (tree) {
    if (!tree.left && !tree.right) {
      codes.set(tree, "0");
    } else {
      assignCodes(tree, "", codes);
    }
  }
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  let L = 0;
  let H = 0;
  for (const [node, code] of codes) {
    const p = node.weight / total;
    L += p * code.length;
    H -= p * Math.log2(p);
  }
  const stats: Stats = { total, L, H, gap: L - H, merges };
  return { tree, codes, stats };
}

function assignCodes(node: TreeNode, prefix: string, codes: Map<TreeNode, string>): void {
  if (!node.left && !node.right) {
    codes.set(node, prefix || "0");
    return;
  }
  if (node.left) assignCodes(node.left, prefix + "0", codes);
  if (node.right) assignCodes(node.right, prefix + "1", codes);
}

export function codeRows(codes: Map<TreeNode, string>): CodeRow[] {
  const rows: CodeRow[] = [];
  for (const [node, code] of codes) {
    if (node.symbol === null) continue;
    rows.push({ symbol: node.symbol, weight: node.weight, code });
  }
  rows.sort((a, b) => a.code.length - b.code.length || a.symbol.localeCompare(b.symbol));
  return rows;
}

export function nodeLabel(node: TreeNode): string {
  return node.symbol ? node.symbol + " (" + node.weight + ")" : "(" + node.weight + ")";
}

function leafList(node: TreeNode | null): TreeNode[] {
  if (!node) return [];
  if (!node.left && !node.right) return [node];
  return leafList(node.left).concat(leafList(node.right));
}

function depthOf(node: TreeNode | null, target: TreeNode, depth: number): number {
  if (node === target) return depth;
  if (!node) return -1;
  const left = depthOf(node.left, target, depth + 1);
  if (left >= 0) return left;
  return depthOf(node.right, target, depth + 1);
}

export function layoutTree(tree: TreeNode | null, codes: Map<TreeNode, string>): TreeLayout | null {
  if (!tree) return null;
  const leaves = leafList(tree);
  const leafCount = Math.max(1, leaves.length);
  const maxDepth = Math.max(0, ...leaves.map((leaf) => depthOf(tree, leaf, 0)));
  const width = Math.max(620, leafCount * 96 + 120);
  const height = Math.max(260, (maxDepth + 1) * 90 + 90);
  const xs = new Map<TreeNode, number>();
  const ys = new Map<TreeNode, number>();

  function layout(node: TreeNode, depth: number): number {
    ys.set(node, 46 + depth * 90);
    if (!node.left && !node.right) {
      const index = leaves.indexOf(node);
      const x = 70 + (index * (width - 140)) / Math.max(1, leaves.length - 1);
      xs.set(node, x);
      return x;
    }
    const leftX = node.left ? layout(node.left, depth + 1) : 0;
    const rightX = node.right ? layout(node.right, depth + 1) : 0;
    const x = (leftX + rightX) / 2;
    xs.set(node, x);
    return x;
  }
  layout(tree, 0);

  function coord(map: Map<TreeNode, number>, node: TreeNode): number {
    const value = map.get(node);
    if (value === undefined) throw new Error("Узел вне раскладки дерева");
    return value;
  }

  const edges: EdgeLayout[] = [];
  function collectEdges(node: TreeNode | null): void {
    if (!node || (!node.left && !node.right)) return;
    const links: [TreeNode | null, string][] = [
      [node.left, "0"],
      [node.right, "1"],
    ];
    for (const [child, bit] of links) {
      if (!child) continue;
      const nodeX = coord(xs, node);
      const nodeY = coord(ys, node);
      const childX = coord(xs, child);
      const childY = coord(ys, child);
      edges.push({
        x1: nodeX,
        y1: nodeY + 22,
        x2: childX,
        y2: childY - 22,
        labelX: (nodeX + childX) / 2 + (bit === "0" ? -9 : 9),
        labelY: (nodeY + childY) / 2,
        bit,
      });
      collectEdges(child);
    }
  }
  collectEdges(tree);

  const nodes: NodeLayout[] = [];
  function collectNodes(node: TreeNode | null): void {
    if (!node) return;
    nodes.push({
      x: coord(xs, node),
      y: coord(ys, node),
      isLeaf: !node.left && !node.right,
      symbol: node.symbol,
      weight: node.weight,
      code: codes.get(node) || "",
    });
    collectNodes(node.left);
    collectNodes(node.right);
  }
  collectNodes(tree);

  return { width, height, edges, nodes };
}
