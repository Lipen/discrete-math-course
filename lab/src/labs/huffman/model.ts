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

export interface ForestNode {
  id: number;
  label: string;
  weight: number;
  symbol: string | null;
  isLeaf: boolean;
}

export type TieKind = "minimum" | "second";

export interface TieInfo {
  kind: TieKind;
  weight: number;
  labels: string[];
  hasChoice: boolean;
  chosen: string[];
}

export interface Merge {
  step: number;
  left: TreeNode;
  right: TreeNode;
  parentId: number;
  weight: number;
  tie: TieInfo | null;
  forestBefore: ForestNode[];
  forestAfter: ForestNode[];
}

export interface Stats {
  total: number;
  L: number;
  H: number;
  gap: number;
  initialForest: ForestNode[];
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
  parentId: number;
  childId: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  labelX: number;
  labelY: number;
  bit: string;
}

export interface NodeLayout {
  id: number;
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

function compareNodes(a: TreeNode, b: TreeNode): number {
  return a.weight - b.weight || a.order - b.order;
}

function toForestNode(node: TreeNode): ForestNode {
  return {
    id: node.id,
    label: nodeName(node),
    weight: node.weight,
    symbol: node.symbol,
    isLeaf: !node.left && !node.right,
  };
}

function snapshotForest(nodes: TreeNode[]): ForestNode[] {
  return nodes.map(toForestNode);
}

function detectTie(nodes: TreeNode[], left: TreeNode, right: TreeNode): TieInfo | null {
  const chosen = [nodeName(left), nodeName(right)];
  const minNodes = nodes.filter((node) => node.weight === left.weight);
  if (minNodes.length >= 2) {
    return {
      kind: "minimum",
      weight: left.weight,
      labels: minNodes.map(nodeName),
      hasChoice: minNodes.length > 2,
      chosen,
    };
  }
  const secondNodes = nodes.filter((node) => node.weight === right.weight);
  if (secondNodes.length >= 2) {
    return {
      kind: "second",
      weight: right.weight,
      labels: secondNodes.map(nodeName),
      hasChoice: true,
      chosen,
    };
  }
  return null;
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
  const initialForest = snapshotForest([...nodes].sort(compareNodes));
  while (nodes.length > 1) {
    nodes.sort(compareNodes);
    const forestBefore = snapshotForest(nodes);
    const left = nodes[0];
    const right = nodes[1];
    const tie = detectTie(nodes, left, right);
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
    nodes.sort(compareNodes);
    const forestAfter = snapshotForest(nodes);
    merges.push({
      step: merges.length + 1,
      left,
      right,
      parentId: parent.id,
      weight: parent.weight,
      tie,
      forestBefore,
      forestAfter,
    });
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
  const stats: Stats = { total, L, H, gap: L - H, initialForest, merges };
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

function clusterName(node: TreeNode): string {
  if (node.symbol !== null) return node.symbol;
  const left = node.left ? clusterName(node.left) : "?";
  const right = node.right ? clusterName(node.right) : "?";
  const leftText = node.left && node.left.symbol === null ? "(" + left + ")" : left;
  const rightText = node.right && node.right.symbol === null ? "(" + right + ")" : right;
  return leftText + "+" + rightText;
}

export function nodeName(node: TreeNode): string {
  return clusterName(node) + " (" + node.weight + ")";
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
  const solo = leaves.length === 1;
  const maxDepth = Math.max(0, ...leaves.map((leaf) => depthOf(tree, leaf, 0)));
  const width = Math.max(620, leafCount * 96 + 120);
  const height = Math.max(260, (maxDepth + 1) * 90 + 90);
  const xs = new Map<TreeNode, number>();
  const ys = new Map<TreeNode, number>();

  function layout(node: TreeNode, depth: number): number {
    ys.set(node, solo ? height / 2 : 46 + depth * 90);
    if (!node.left && !node.right) {
      const index = leaves.indexOf(node);
      const x = solo ? width / 2 : 70 + (index * (width - 140)) / Math.max(1, leaves.length - 1);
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
        parentId: node.id,
        childId: child.id,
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
      id: node.id,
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

export interface PrefixConflict {
  symbolA: string;
  codeA: string;
  symbolB: string;
  codeB: string;
}

export interface PrefixCheck {
  ok: boolean;
  conflicts: PrefixConflict[];
}

export function prefixConflicts(rows: CodeRow[]): PrefixConflict[] {
  const conflicts: PrefixConflict[] = [];
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i];
      const b = rows[j];
      if (a.code.startsWith(b.code) || b.code.startsWith(a.code)) {
        conflicts.push({ symbolA: a.symbol, codeA: a.code, symbolB: b.symbol, codeB: b.code });
      }
    }
  }
  return conflicts;
}

export function checkPrefixFree(rows: CodeRow[]): PrefixCheck {
  const conflicts = prefixConflicts(rows);
  return { ok: conflicts.length === 0, conflicts };
}

export interface CodeInterval {
  symbol: string;
  code: string;
  length: number;
  term: number;
  start: number;
  end: number;
  center: number;
}

export interface KraftAnalysis {
  intervals: CodeInterval[];
  kraftSum: number;
  kraftHolds: boolean;
  kraftComplete: boolean;
  prefixFree: boolean;
  conflicts: PrefixConflict[];
  overlapFree: boolean;
  lowerBoundHolds: boolean;
  upperBoundHolds: boolean;
  boundsHold: boolean;
  singleSymbol: boolean;
}

const KRAFT_EPS = 1e-9;

function binaryPoint(code: string): number {
  let value = 0;
  for (let i = 0; i < code.length; i++) {
    if (code[i] === "1") value += 2 ** -(i + 1);
  }
  return value;
}

export function kraftForRows(rows: CodeRow[], H: number, L: number): KraftAnalysis {
  const intervals: CodeInterval[] = rows
    .map((row) => {
      const length = row.code.length;
      const term = 2 ** -length;
      const start = binaryPoint(row.code);
      const end = start + term;
      return {
        symbol: row.symbol,
        code: row.code,
        length,
        term,
        start,
        end,
        center: (start + end) / 2,
      };
    })
    .sort((a, b) => a.start - b.start || a.length - b.length || a.symbol.localeCompare(b.symbol));
  const kraftSum = intervals.reduce((sum, item) => sum + item.term, 0);
  const prefix = checkPrefixFree(rows);
  let overlapFree = true;
  let cursor = 0;
  for (const item of intervals) {
    if (item.start < cursor - KRAFT_EPS) {
      overlapFree = false;
      break;
    }
    cursor = Math.max(cursor, item.end);
  }
  const lowerBoundHolds = H <= L + KRAFT_EPS;
  const upperBoundHolds = L < H + 1 - KRAFT_EPS;
  return {
    intervals,
    kraftSum,
    kraftHolds: kraftSum <= 1 + KRAFT_EPS,
    kraftComplete: Math.abs(kraftSum - 1) <= KRAFT_EPS,
    prefixFree: prefix.ok,
    conflicts: prefix.conflicts,
    overlapFree,
    lowerBoundHolds,
    upperBoundHolds,
    boundsHold: lowerBoundHolds && upperBoundHolds,
    singleSymbol: rows.length <= 1,
  };
}

export interface LengthInterval {
  index: number;
  length: number;
  term: number;
  start: number;
  end: number;
  center: number;
}

export interface KraftLengthCheck {
  lengths: number[];
  intervals: LengthInterval[];
  kraftSum: number;
  kraftHolds: boolean;
  kraftComplete: boolean;
  error: string | null;
}

export function parseLengthList(text: string): number[] {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) throw new Error("Введите длины кодовых слов через запятую.");
  const lengths: number[] = [];
  for (let i = 0; i < parts.length; i++) {
    const token = parts[i];
    const value = Number(token);
    if (!Number.isInteger(value) || value <= 0)
      throw new Error("Длина " + (i + 1) + ": «" + token + "» не положительное целое число.");
    lengths.push(value);
  }
  return lengths;
}

export function kraftForLengths(lengths: number[]): KraftLengthCheck {
  if (!lengths.length) {
    return {
      lengths: lengths.slice(),
      intervals: [],
      kraftSum: 0,
      kraftHolds: false,
      kraftComplete: false,
      error: "Нужна хотя бы одна длина.",
    };
  }
  for (let i = 0; i < lengths.length; i++) {
    if (!Number.isInteger(lengths[i]) || lengths[i] <= 0) {
      return {
        lengths: lengths.slice(),
        intervals: [],
        kraftSum: 0,
        kraftHolds: false,
        kraftComplete: false,
        error: "Длина " + (i + 1) + " должна быть положительным целым числом.",
      };
    }
  }
  const ordered = lengths
    .map((length, index) => ({ length, index }))
    .sort((a, b) => a.length - b.length || a.index - b.index);
  let cursor = 0;
  const intervals: LengthInterval[] = ordered.map((item) => {
    const term = 2 ** -item.length;
    const start = cursor;
    const end = start + term;
    cursor = end;
    return { index: item.index, length: item.length, term, start, end, center: (start + end) / 2 };
  });
  const kraftSum = intervals.reduce((sum, item) => sum + item.term, 0);
  return {
    lengths: lengths.slice(),
    intervals,
    kraftSum,
    kraftHolds: kraftSum <= 1 + KRAFT_EPS,
    kraftComplete: Math.abs(kraftSum - 1) <= KRAFT_EPS,
    error: null,
  };
}

export interface ShannonFanoSplit {
  step: number;
  symbols: string[];
  left: string[];
  right: string[];
  leftWeight: number;
  rightWeight: number;
  difference: number;
}

export interface ShannonFanoModel {
  rows: CodeRow[];
  L: number;
  splits: ShannonFanoSplit[];
}

interface ShannonFanoItem {
  symbol: string;
  weight: number;
  order: number;
}

export function shannonFano(entries: Entry[]): ShannonFanoModel {
  if (entries.length === 0) return { rows: [], L: 0, splits: [] };
  if (entries.length === 1) {
    return {
      rows: [{ symbol: entries[0].symbol, weight: entries[0].weight, code: "0" }],
      L: 1,
      splits: [],
    };
  }
  const items: ShannonFanoItem[] = entries
    .map((entry, index) => ({ symbol: entry.symbol, weight: entry.weight, order: index }))
    .sort((a, b) => b.weight - a.weight || a.order - b.order);
  const codes = new Map<number, string>();
  const splits: ShannonFanoSplit[] = [];

  function divide(group: ShannonFanoItem[], prefix: string): void {
    if (group.length === 1) {
      codes.set(group[0].order, prefix || "0");
      return;
    }
    const total = group.reduce((sum, item) => sum + item.weight, 0);
    let leftSum = 0;
    let bestK = 1;
    let bestDiff = Number.POSITIVE_INFINITY;
    let bestLeft = 0;
    let bestRight = total;
    for (let k = 1; k < group.length; k++) {
      leftSum += group[k - 1].weight;
      const rightSum = total - leftSum;
      const diff = Math.abs(leftSum - rightSum);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestK = k;
        bestLeft = leftSum;
        bestRight = rightSum;
      }
    }
    const left = group.slice(0, bestK);
    const right = group.slice(bestK);
    splits.push({
      step: splits.length + 1,
      symbols: group.map((item) => item.symbol),
      left: left.map((item) => item.symbol),
      right: right.map((item) => item.symbol),
      leftWeight: bestLeft,
      rightWeight: bestRight,
      difference: bestDiff,
    });
    divide(left, prefix + "0");
    divide(right, prefix + "1");
  }

  divide(items, "");
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  const rows: CodeRow[] = entries.map((entry, index) => ({
    symbol: entry.symbol,
    weight: entry.weight,
    code: codes.get(index) || "",
  }));
  rows.sort((a, b) => a.code.length - b.code.length || a.symbol.localeCompare(b.symbol));
  let L = 0;
  if (total > 0) {
    for (const row of rows) L += (row.weight / total) * row.code.length;
  }
  return { rows, L, splits };
}

export interface CodingComparisonRow {
  symbol: string;
  weight: number;
  huffmanCode: string;
  huffmanLength: number;
  shannonFanoCode: string;
  shannonFanoLength: number;
}

export interface ShannonFanoComparison {
  rows: CodingComparisonRow[];
  huffmanL: number;
  shannonFanoL: number;
  difference: number;
  splits: ShannonFanoSplit[];
}

export function compareWithShannonFano(entries: Entry[], model: HuffmanModel): ShannonFanoComparison {
  const sf = shannonFano(entries);
  const huffmanBySymbol = new Map<string, CodeRow>();
  for (const row of codeRows(model.codes)) {
    if (!huffmanBySymbol.has(row.symbol)) huffmanBySymbol.set(row.symbol, row);
  }
  const sfBySymbol = new Map<string, CodeRow>();
  for (const row of sf.rows) {
    if (!sfBySymbol.has(row.symbol)) sfBySymbol.set(row.symbol, row);
  }
  const rows: CodingComparisonRow[] = entries.map((entry) => {
    const huffman = huffmanBySymbol.get(entry.symbol);
    const shannon = sfBySymbol.get(entry.symbol);
    const huffmanCode = huffman ? huffman.code : "";
    const shannonFanoCode = shannon ? shannon.code : "";
    return {
      symbol: entry.symbol,
      weight: entry.weight,
      huffmanCode,
      huffmanLength: huffmanCode.length,
      shannonFanoCode,
      shannonFanoLength: shannonFanoCode.length,
    };
  });
  rows.sort((a, b) => b.weight - a.weight || a.symbol.localeCompare(b.symbol));
  return {
    rows,
    huffmanL: model.stats.L,
    shannonFanoL: sf.L,
    difference: sf.L - model.stats.L,
    splits: sf.splits,
  };
}

export interface EncodedStream {
  symbols: string[];
  bits: string;
  ok: boolean;
  missing: string[];
}

export function encodeStream(symbols: string[], rows: CodeRow[]): EncodedStream {
  const bySymbol = new Map<string, string>();
  for (const row of rows) {
    if (!bySymbol.has(row.symbol)) bySymbol.set(row.symbol, row.code);
  }
  let bits = "";
  const missing: string[] = [];
  for (const symbol of symbols) {
    const code = bySymbol.get(symbol);
    if (code === undefined) {
      if (!missing.includes(symbol)) missing.push(symbol);
      continue;
    }
    bits += code;
  }
  return { symbols: symbols.slice(), bits, ok: missing.length === 0, missing };
}

export interface DecodeStep {
  symbol: string;
  code: string;
  startBit: number;
  endBit: number;
}

export interface DecodedStream {
  symbols: string[];
  steps: DecodeStep[];
  consumed: number;
  leftover: string;
  ok: boolean;
  error: string | null;
}

interface DecodeTrieNode {
  symbol: string | null;
  children: Map<string, DecodeTrieNode>;
}

function trieNode(): DecodeTrieNode {
  return { symbol: null, children: new Map() };
}

export function decodeStream(bits: string, rows: CodeRow[]): DecodedStream {
  const root = trieNode();
  for (const row of rows) {
    if (row.code.length === 0) continue;
    let node = root;
    let valid = true;
    for (const bit of row.code) {
      if (bit !== "0" && bit !== "1") {
        valid = false;
        break;
      }
      let next = node.children.get(bit);
      if (!next) {
        next = trieNode();
        node.children.set(bit, next);
      }
      node = next;
    }
    if (valid && node.symbol === null) node.symbol = row.symbol;
  }
  const steps: DecodeStep[] = [];
  const symbols: string[] = [];
  let node = root;
  let chunkStart = 0;
  for (let i = 0; i < bits.length; i++) {
    const bit = bits[i];
    if (bit !== "0" && bit !== "1") {
      return {
        symbols,
        steps,
        consumed: i,
        leftover: bits.slice(chunkStart),
        ok: false,
        error: "Позиция " + (i + 1) + ": «" + bit + "» не является битом.",
      };
    }
    const next = node.children.get(bit);
    if (!next) {
      return {
        symbols,
        steps,
        consumed: chunkStart,
        leftover: bits.slice(chunkStart),
        ok: false,
        error: "Позиция " + (i + 1) + ": после «" + bits.slice(chunkStart, i + 1) + "» нет кодового слова.",
      };
    }
    node = next;
    if (node.symbol !== null) {
      steps.push({
        symbol: node.symbol,
        code: bits.slice(chunkStart, i + 1),
        startBit: chunkStart,
        endBit: i + 1,
      });
      symbols.push(node.symbol);
      chunkStart = i + 1;
      node = root;
    }
  }
  if (node !== root) {
    const leftover = bits.slice(chunkStart);
    return {
      symbols,
      steps,
      consumed: chunkStart,
      leftover,
      ok: false,
      error: "Хвост «" + leftover + "» обрывается на незавершённом коде.",
    };
  }
  return { symbols, steps, consumed: bits.length, leftover: "", ok: true, error: null };
}
