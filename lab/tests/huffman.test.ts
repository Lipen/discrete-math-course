import { describe, expect, test } from "bun:test";
import {
  codeRows,
  computeHuffman,
  type Entry,
  entriesForPreset,
  type HuffmanModel,
  nodeName,
} from "../src/labs/huffman/model";

function optimalWeightedLength(entries: Entry[]): number {
  const n = entries.length;
  if (n <= 1) return 0;
  const size = 1 << n;
  const sums = new Array<number>(size).fill(0);
  for (let mask = 1; mask < size; mask++) {
    const bit = mask & -mask;
    const index = 31 - Math.clz32(bit);
    sums[mask] = sums[mask ^ bit] + entries[index].weight;
  }
  const dp = new Array<number>(size).fill(Number.POSITIVE_INFINITY);
  for (let i = 0; i < n; i++) dp[1 << i] = 0;
  for (let mask = 1; mask < size; mask++) {
    let count = 0;
    for (let bits = mask; bits; bits &= bits - 1) count++;
    if (count <= 1) continue;
    let best = Number.POSITIVE_INFINITY;
    for (let sub = (mask - 1) & mask; sub; sub = (sub - 1) & mask) {
      const other = mask ^ sub;
      if (other === 0) continue;
      best = Math.min(best, dp[sub] + dp[other]);
    }
    dp[mask] = sums[mask] + best;
  }
  return dp[size - 1];
}

function weightedLength(model: HuffmanModel): number {
  return model.stats.L * model.stats.total;
}

function lengthsBySymbol(model: HuffmanModel): Record<string, number> {
  return Object.fromEntries(codeRows(model.codes).map((row) => [row.symbol, row.code.length]));
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items.slice()];
  const result: T[][] = [];
  for (let i = 0; i < items.length; i++) {
    const rest = items.slice(0, i).concat(items.slice(i + 1));
    for (const tail of permutations(rest)) result.push([items[i], ...tail]);
  }
  return result;
}

describe("Huffman merge trace", () => {
  test("classic preset trace follows the greedy queue at every step", () => {
    const entries = entriesForPreset("classic");
    const model = computeHuffman(entries);
    expect(model.stats.merges.length).toBe(entries.length - 1);
    expect(model.stats.initialForest.length).toBe(entries.length);
    expect(model.stats.initialForest.map((item) => item.weight)).toEqual([5, 9, 12, 13, 16, 45]);
    expect(model.stats.initialForest.map((item) => item.label)).toEqual([
      "F (5)",
      "E (9)",
      "C (12)",
      "B (13)",
      "D (16)",
      "A (45)",
    ]);

    for (const merge of model.stats.merges) {
      expect(merge.forestBefore.length).toBe(entries.length - merge.step + 1);
      expect(merge.forestAfter.length).toBe(merge.forestBefore.length - 1);

      const weightsBefore = merge.forestBefore.map((item) => item.weight);
      const weightsAfter = merge.forestAfter.map((item) => item.weight);
      expect(weightsBefore).toEqual([...weightsBefore].sort((a, b) => a - b));
      expect(weightsAfter).toEqual([...weightsAfter].sort((a, b) => a - b));

      expect(merge.left.weight).toBe(weightsBefore[0]);
      expect(merge.right.weight).toBe(weightsBefore[1]);
      expect(merge.weight).toBe(merge.left.weight + merge.right.weight);
      expect(merge.forestBefore[0].label).toBe(nodeName(merge.left));
      expect(merge.forestBefore[1].label).toBe(nodeName(merge.right));

      expect(weightsAfter.reduce((sum, weight) => sum + weight, 0)).toBe(
        weightsBefore.reduce((sum, weight) => sum + weight, 0),
      );
      const removed = new Set([nodeName(merge.left), nodeName(merge.right)]);
      const remaining = merge.forestBefore.map((item) => item.label).filter((label) => !removed.has(label));
      expect(merge.forestAfter.map((item) => item.label)).toEqual(expect.arrayContaining(remaining));
      expect(merge.forestAfter.filter((item) => item.weight === merge.weight).length).toBeGreaterThanOrEqual(1);
    }

    const last = model.stats.merges.at(-1);
    const tree = model.tree;
    if (!tree) throw new Error("Ожидалось построенное дерево");
    expect(last?.forestAfter.length).toBe(1);
    expect(last?.forestAfter[0].weight).toBe(model.stats.total);
    expect(last?.forestAfter[0].label).toBe(nodeName(tree));
    expect(model.stats.merges.every((merge) => merge.tie === null)).toBe(true);
  });

  test("trace changes with edited frequencies instead of using a fixed example", () => {
    const entries: Entry[] = [
      { symbol: "A", weight: 4 },
      { symbol: "B", weight: 2 },
      { symbol: "C", weight: 1 },
    ];
    const model = computeHuffman(entries);
    expect(model.stats.initialForest.map((item) => item.label)).toEqual(["C (1)", "B (2)", "A (4)"]);

    const first = model.stats.merges[0];
    expect(first.step).toBe(1);
    expect(nodeName(first.left)).toBe("C (1)");
    expect(nodeName(first.right)).toBe("B (2)");
    expect(first.weight).toBe(3);
    expect(first.forestBefore.map((item) => item.label)).toEqual(["C (1)", "B (2)", "A (4)"]);
    expect(first.forestAfter.map((item) => item.label)).toEqual(["C+B (3)", "A (4)"]);

    const second = model.stats.merges[1];
    expect(second.step).toBe(2);
    expect(nodeName(second.left)).toBe("C+B (3)");
    expect(nodeName(second.right)).toBe("A (4)");
    expect(second.weight).toBe(7);
    const tree = model.tree;
    if (!tree) throw new Error("Ожидалось построенное дерево");
    expect(second.forestAfter).toEqual([{ id: tree.id, label: "(C+B)+A (7)", weight: 7, symbol: null, isLeaf: false }]);
  });
});

describe("Huffman equal-weight ties", () => {
  test("equal preset names the tied minimum nodes on the first step", () => {
    const model = computeHuffman(entriesForPreset("equal"));
    const first = model.stats.merges[0];
    expect(first.tie).not.toBeNull();
    expect(first.tie?.kind).toBe("minimum");
    expect(first.tie?.weight).toBe(1);
    expect(first.tie?.labels).toEqual(["A (1)", "B (1)", "C (1)", "D (1)"]);
    expect(first.tie?.hasChoice).toBe(true);
    expect(first.tie?.chosen).toEqual(["A (1)", "B (1)"]);

    const second = model.stats.merges[1];
    expect(second.tie?.kind).toBe("minimum");
    expect(second.tie?.labels).toEqual(["C (1)", "D (1)"]);
    expect(second.tie?.hasChoice).toBe(false);

    const third = model.stats.merges[2];
    expect(third.tie?.kind).toBe("minimum");
    expect(third.tie?.labels).toEqual(["A+B (2)", "C+D (2)"]);
    expect(third.tie?.hasChoice).toBe(false);
  });

  test("second-slot tie names all nodes competing for the second minimum", () => {
    const entries: Entry[] = [
      { symbol: "A", weight: 1 },
      { symbol: "B", weight: 2 },
      { symbol: "C", weight: 2 },
    ];
    const model = computeHuffman(entries);
    const first = model.stats.merges[0];
    expect(first.tie).toEqual({
      kind: "second",
      weight: 2,
      labels: ["B (2)", "C (2)"],
      hasChoice: true,
      chosen: ["A (1)", "B (2)"],
    });
    expect(model.stats.merges[1].tie).toBeNull();
  });
});

describe("Huffman optimality under ties", () => {
  const cases: [string, Entry[]][] = [
    ["classic", entriesForPreset("classic")],
    ["equal", entriesForPreset("equal")],
    ["skew", entriesForPreset("skew")],
    ["two", entriesForPreset("two")],
    [
      "three equal weights",
      [
        { symbol: "A", weight: 1 },
        { symbol: "B", weight: 1 },
        { symbol: "C", weight: 1 },
      ],
    ],
    [
      "second-slot tie",
      [
        { symbol: "A", weight: 1 },
        { symbol: "B", weight: 2 },
        { symbol: "C", weight: 2 },
      ],
    ],
    [
      "five equal weights",
      [
        { symbol: "A", weight: 1 },
        { symbol: "B", weight: 1 },
        { symbol: "C", weight: 1 },
        { symbol: "D", weight: 1 },
        { symbol: "E", weight: 1 },
      ],
    ],
  ];

  for (const [name, entries] of cases) {
    test(`greedy tree matches exact optimum: ${name}`, () => {
      const model = computeHuffman(entries);
      const optimum = optimalWeightedLength(entries);
      expect(weightedLength(model)).toBeCloseTo(optimum, 10);
      expect(model.stats.gap).toBeGreaterThanOrEqual(-1e-12);
    });
  }

  test("every tie ordering yields optimal cost, though code lengths can shift", () => {
    const entries: Entry[] = [
      { symbol: "A", weight: 1 },
      { symbol: "B", weight: 1 },
      { symbol: "C", weight: 1 },
    ];
    const optimum = optimalWeightedLength(entries);
    const patterns = new Set<string>();
    for (const order of permutations(entries)) {
      const model = computeHuffman(order);
      expect(weightedLength(model)).toBeCloseTo(optimum, 10);
      const lengths = lengthsBySymbol(model);
      expect(Object.values(lengths).sort()).toEqual([1, 2, 2]);
      patterns.add(`${lengths.A},${lengths.B},${lengths.C}`);
    }
    expect(patterns.size).toBeGreaterThan(1);
  });

  test("second-slot tie choices keep the same optimal cost and swap equal-weight lengths", () => {
    const base: Entry[] = [
      { symbol: "A", weight: 1 },
      { symbol: "B", weight: 2 },
      { symbol: "C", weight: 2 },
    ];
    const optimum = optimalWeightedLength(base);
    const patterns = new Set<string>();
    for (const order of permutations(base)) {
      const model = computeHuffman(order);
      expect(weightedLength(model)).toBeCloseTo(optimum, 10);
      const lengths = lengthsBySymbol(model);
      expect(lengths.A).toBe(2);
      expect([lengths.B, lengths.C].sort()).toEqual([1, 2]);
      patterns.add(`${lengths.B},${lengths.C}`);
    }
    expect(patterns.size).toBeGreaterThan(1);
  });
});
