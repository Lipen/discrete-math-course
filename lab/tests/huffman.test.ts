import { describe, expect, test } from "bun:test";
import {
  checkPrefixFree,
  codeRows,
  compareWithShannonFano,
  computeHuffman,
  decodeStream,
  type Entry,
  encodeStream,
  entriesForPreset,
  type HuffmanModel,
  kraftForLengths,
  kraftForRows,
  layoutTree,
  nodeName,
  parseLengthList,
  shannonFano,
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

describe("Kraft inequality, intervals and channel bounds", () => {
  test("classic code partitions [0, 1) into dyadic code intervals", () => {
    const model = computeHuffman(entriesForPreset("classic"));
    const rows = codeRows(model.codes);
    const kraft = kraftForRows(rows, model.stats.H, model.stats.L);
    expect(kraft.kraftSum).toBeCloseTo(1, 12);
    expect(kraft.kraftHolds).toBe(true);
    expect(kraft.kraftComplete).toBe(true);
    expect(kraft.prefixFree).toBe(true);
    expect(kraft.conflicts).toEqual([]);
    expect(kraft.overlapFree).toBe(true);
    expect(kraft.boundsHold).toBe(true);
    expect(kraft.lowerBoundHolds).toBe(true);
    expect(kraft.upperBoundHolds).toBe(true);
    expect(kraft.singleSymbol).toBe(false);

    const intervals = kraft.intervals;
    expect(intervals.map((item) => item.symbol)).toEqual(["A", "C", "B", "F", "E", "D"]);
    expect(intervals[0].start).toBe(0);
    expect(intervals[0].end).toBeCloseTo(0.5, 12);
    expect(intervals.at(-1)?.end).toBeCloseTo(1, 12);
    for (let i = 0; i < intervals.length; i++) {
      const item = intervals[i];
      expect(item.term).toBeCloseTo(2 ** -item.length, 12);
      expect(item.end - item.start).toBeCloseTo(item.term, 12);
      expect(item.center).toBeCloseTo((item.start + item.end) / 2, 12);
      if (i > 0) expect(item.start).toBeCloseTo(intervals[i - 1].end, 12);
    }
    const c = intervals.find((item) => item.symbol === "C");
    expect(c?.code).toBe("100");
    expect(c?.start).toBeCloseTo(0.5, 12);
    expect(c?.end).toBeCloseTo(0.625, 12);
  });

  test("all multi-symbol presets satisfy the Kraft and Shannon bounds", () => {
    for (const name of ["classic", "equal", "skew", "two"]) {
      const entries = entriesForPreset(name);
      const model = computeHuffman(entries);
      const kraft = kraftForRows(codeRows(model.codes), model.stats.H, model.stats.L);
      expect(kraft.kraftSum).toBeCloseTo(1, 12);
      expect(kraft.kraftHolds).toBe(true);
      expect(kraft.prefixFree).toBe(true);
      expect(kraft.overlapFree).toBe(true);
      expect(kraft.lowerBoundHolds).toBe(true);
      expect(kraft.upperBoundHolds).toBe(true);
      expect(kraft.boundsHold).toBe(true);
      expect(model.stats.H).toBeLessThanOrEqual(model.stats.L + 1e-12);
      expect(model.stats.L).toBeLessThan(model.stats.H + 1);
    }
  });

  test("equal-weight code reaches entropy exactly, single symbol is a strict-bound edge case", () => {
    const equal = computeHuffman(entriesForPreset("equal"));
    const equalKraft = kraftForRows(codeRows(equal.codes), equal.stats.H, equal.stats.L);
    expect(equal.stats.H).toBeCloseTo(2, 12);
    expect(equal.stats.L).toBeCloseTo(2, 12);
    expect(equalKraft.boundsHold).toBe(true);
    expect(equalKraft.intervals.map((item) => [item.start, item.end])).toEqual([
      [0, 0.25],
      [0.25, 0.5],
      [0.5, 0.75],
      [0.75, 1],
    ]);

    const single = computeHuffman([{ symbol: "A", weight: 7 }]);
    const singleRows = codeRows(single.codes);
    expect(singleRows).toEqual([{ symbol: "A", weight: 7, code: "0" }]);
    const singleKraft = kraftForRows(singleRows, single.stats.H, single.stats.L);
    expect(singleKraft.singleSymbol).toBe(true);
    expect(singleKraft.kraftSum).toBeCloseTo(0.5, 12);
    expect(singleKraft.kraftComplete).toBe(false);
    expect(singleKraft.kraftHolds).toBe(true);
    expect(singleKraft.intervals).toEqual([
      {
        symbol: "A",
        code: "0",
        length: 1,
        term: 0.5,
        start: 0,
        end: 0.5,
        center: 0.25,
      },
    ]);
    expect(singleKraft.lowerBoundHolds).toBe(true);
    expect(singleKraft.upperBoundHolds).toBe(false);
    expect(singleKraft.boundsHold).toBe(false);
  });

  test("prefix-free check flags prefix conflicts and overlaps", () => {
    const broken = [
      { symbol: "A", weight: 1, code: "0" },
      { symbol: "B", weight: 1, code: "01" },
      { symbol: "C", weight: 1, code: "10" },
    ];
    const check = checkPrefixFree(broken);
    expect(check.ok).toBe(false);
    expect(check.conflicts).toEqual([{ symbolA: "A", codeA: "0", symbolB: "B", codeB: "01" }]);
    const kraft = kraftForRows(broken, 0, 1);
    expect(kraft.prefixFree).toBe(false);
    expect(kraft.overlapFree).toBe(false);
    expect(kraft.kraftHolds).toBe(true);
    expect(kraft.kraftComplete).toBe(true);

    const duplicate = [
      { symbol: "A", weight: 1, code: "01" },
      { symbol: "B", weight: 1, code: "01" },
    ];
    expect(checkPrefixFree(duplicate).ok).toBe(false);
    const dupKraft = kraftForRows(duplicate, 0, 1);
    expect(dupKraft.overlapFree).toBe(false);
    expect(dupKraft.kraftSum).toBeCloseTo(0.5, 12);
  });

  test("arbitrary lengths follow the Kraft-McMillan criterion", () => {
    const full = kraftForLengths(parseLengthList("1, 2, 3, 3"));
    expect(full.error).toBeNull();
    expect(full.lengths).toEqual([1, 2, 3, 3]);
    expect(full.kraftSum).toBeCloseTo(1, 12);
    expect(full.kraftHolds).toBe(true);
    expect(full.kraftComplete).toBe(true);
    expect(full.intervals.map((item) => [item.start, item.end])).toEqual([
      [0, 0.5],
      [0.5, 0.75],
      [0.75, 0.875],
      [0.875, 1],
    ]);

    const impossible = kraftForLengths(parseLengthList("1 1 2"));
    expect(impossible.lengths).toEqual([1, 1, 2]);
    expect(impossible.kraftSum).toBeCloseTo(1.25, 12);
    expect(impossible.kraftHolds).toBe(false);
    expect(impossible.kraftComplete).toBe(false);
    expect(impossible.intervals.at(-1)?.end).toBeCloseTo(1.25, 12);

    const loose = kraftForLengths([2, 2, 2]);
    expect(loose.kraftSum).toBeCloseTo(0.75, 12);
    expect(loose.kraftHolds).toBe(true);
    expect(loose.kraftComplete).toBe(false);

    expect(kraftForLengths([1, 0]).error).not.toBeNull();
    expect(kraftForLengths([]).error).not.toBeNull();
    expect(() => parseLengthList("1, x")).toThrow();
    expect(() => parseLengthList(" ")).toThrow();
  });
});

describe("Shannon-Fano comparison", () => {
  test("textbook five-symbol frequencies fall short of Huffman by 0.01 bit", () => {
    const entries: Entry[] = [
      { symbol: "A", weight: 35 },
      { symbol: "B", weight: 17 },
      { symbol: "C", weight: 17 },
      { symbol: "D", weight: 16 },
      { symbol: "E", weight: 15 },
    ];
    const huffman = computeHuffman(entries);
    const sf = shannonFano(entries);
    const comparison = compareWithShannonFano(entries, huffman);
    expect(huffman.stats.L).toBeCloseTo(2.3, 12);
    expect(sf.L).toBeCloseTo(2.31, 12);
    expect(comparison.huffmanL).toBeCloseTo(2.3, 12);
    expect(comparison.shannonFanoL).toBeCloseTo(2.31, 12);
    expect(comparison.difference).toBeCloseTo(0.01, 12);

    const sfCodes = Object.fromEntries(sf.rows.map((row) => [row.symbol, row.code]));
    expect(sfCodes).toEqual({ A: "00", B: "01", C: "10", D: "110", E: "111" });
    expect(checkPrefixFree(sf.rows).ok).toBe(true);
    expect(sf.splits[0]).toEqual({
      step: 1,
      symbols: ["A", "B", "C", "D", "E"],
      left: ["A", "B"],
      right: ["C", "D", "E"],
      leftWeight: 52,
      rightWeight: 48,
      difference: 4,
    });
    expect(comparison.rows.map((row) => row.symbol)).toEqual(["A", "B", "C", "D", "E"]);
    const a = comparison.rows.find((row) => row.symbol === "A");
    expect(a).toEqual({
      symbol: "A",
      weight: 35,
      huffmanCode: "0",
      huffmanLength: 1,
      shannonFanoCode: "00",
      shannonFanoLength: 2,
    });
  });

  test("book example matches Huffman average exactly", () => {
    const entries: Entry[] = [
      { symbol: "A", weight: 40 },
      { symbol: "B", weight: 25 },
      { symbol: "C", weight: 20 },
      { symbol: "D", weight: 10 },
      { symbol: "E", weight: 5 },
    ];
    const huffman = computeHuffman(entries);
    const comparison = compareWithShannonFano(entries, huffman);
    expect(comparison.huffmanL).toBeCloseTo(2.1, 12);
    expect(comparison.shannonFanoL).toBeCloseTo(2.1, 12);
    expect(comparison.difference).toBeCloseTo(0, 12);
    const sfCodes = Object.fromEntries(comparison.rows.map((row) => [row.symbol, row.shannonFanoCode]));
    expect(sfCodes).toEqual({ A: "0", B: "10", C: "110", D: "1110", E: "1111" });
  });

  test("Huffman is never longer than Shannon-Fano on presets", () => {
    for (const name of ["classic", "equal", "skew", "two"]) {
      const entries = entriesForPreset(name);
      const huffman = computeHuffman(entries);
      const sf = shannonFano(entries);
      const comparison = compareWithShannonFano(entries, huffman);
      expect(comparison.difference).toBeGreaterThanOrEqual(-1e-9);
      expect(comparison.difference).toBeCloseTo(sf.L - huffman.stats.L, 12);
      expect(checkPrefixFree(sf.rows).ok).toBe(true);
      expect(comparison.rows.every((row) => row.huffmanCode.length === row.huffmanLength)).toBe(true);
      expect(comparison.rows.every((row) => row.shannonFanoCode.length === row.shannonFanoLength)).toBe(true);
    }
    const equal = shannonFano(entriesForPreset("equal"));
    expect(equal.rows.map((row) => row.code)).toEqual(["00", "01", "10", "11"]);
    expect(equal.L).toBeCloseTo(2, 12);
  });

  test("single and empty sources are handled consistently", () => {
    const single = shannonFano([{ symbol: "A", weight: 3 }]);
    expect(single.rows).toEqual([{ symbol: "A", weight: 3, code: "0" }]);
    expect(single.splits).toEqual([]);
    expect(single.L).toBe(1);
    expect(shannonFano([])).toEqual({ rows: [], L: 0, splits: [] });
  });
});

describe("Stream encoding, decoding and prefix-free check", () => {
  test("classic preset encodes and decodes symbol by symbol with a trace", () => {
    const model = computeHuffman(entriesForPreset("classic"));
    const rows = codeRows(model.codes);
    expect(checkPrefixFree(rows)).toEqual({ ok: true, conflicts: [] });

    const encoded = encodeStream(["B", "A", "D"], rows);
    expect(encoded).toEqual({ symbols: ["B", "A", "D"], bits: "1010111", ok: true, missing: [] });

    const decoded = decodeStream("1010111", rows);
    expect(decoded.ok).toBe(true);
    expect(decoded.error).toBeNull();
    expect(decoded.symbols).toEqual(["B", "A", "D"]);
    expect(decoded.consumed).toBe(7);
    expect(decoded.leftover).toBe("");
    expect(decoded.steps).toEqual([
      { symbol: "B", code: "101", startBit: 0, endBit: 3 },
      { symbol: "A", code: "0", startBit: 3, endBit: 4 },
      { symbol: "D", code: "111", startBit: 4, endBit: 7 },
    ]);

    const roundtrip = encodeStream(
      codeRows(model.codes).map((row) => row.symbol),
      rows,
    );
    expect(roundtrip.bits).toBe(
      ["A", "B", "C", "D", "E", "F"].map((symbol) => rows.find((row) => row.symbol === symbol)?.code).join(""),
    );
    expect(decodeStream(roundtrip.bits, rows).symbols).toEqual(["A", "B", "C", "D", "E", "F"]);
  });

  test("a worked stream from the book example decodes by prefixes", () => {
    const entries: Entry[] = [
      { symbol: "A", weight: 40 },
      { symbol: "B", weight: 25 },
      { symbol: "C", weight: 20 },
      { symbol: "D", weight: 10 },
      { symbol: "E", weight: 5 },
    ];
    const rows = codeRows(computeHuffman(entries).codes);
    const encoded = encodeStream(["C", "E", "A"], rows);
    const decoded = decodeStream(encoded.bits, rows);
    expect(encoded.ok).toBe(true);
    expect(decoded.ok).toBe(true);
    expect(decoded.symbols).toEqual(["C", "E", "A"]);
    expect(decoded.steps.map((step) => step.code).join("")).toBe(encoded.bits);
    for (const step of decoded.steps) {
      expect(encoded.bits.slice(step.startBit, step.endBit)).toBe(step.code);
    }
  });

  test("incomplete, invalid and unknown streams are reported instead of guessed", () => {
    const rows = codeRows(computeHuffman(entriesForPreset("classic")).codes);
    const incomplete = decodeStream("10110", rows);
    expect(incomplete.ok).toBe(false);
    expect(incomplete.symbols).toEqual(["B"]);
    expect(incomplete.leftover).toBe("10");
    expect(incomplete.consumed).toBe(3);
    expect(incomplete.error).not.toBeNull();
    expect(incomplete.steps).toHaveLength(1);

    const invalid = decodeStream("102", rows);
    expect(invalid.ok).toBe(false);
    expect(invalid.symbols).toEqual([]);
    expect(invalid.error).toContain("Позиция 3");
    expect(invalid.consumed).toBe(2);

    const empty = decodeStream("", rows);
    expect(empty).toEqual({
      symbols: [],
      steps: [],
      consumed: 0,
      leftover: "",
      ok: true,
      error: null,
    });

    const unknown = encodeStream(["A", "Z", "A", "Z"], rows);
    expect(unknown.ok).toBe(false);
    expect(unknown.missing).toEqual(["Z"]);
    expect(unknown.bits).toBe("00");
    expect(encodeStream([], rows)).toEqual({ symbols: [], bits: "", ok: true, missing: [] });
  });

  test("prefix conflicts are caught before decoding depends on them", () => {
    const rows = [
      { symbol: "A", weight: 1, code: "0" },
      { symbol: "B", weight: 1, code: "01" },
      { symbol: "C", weight: 1, code: "1" },
    ];
    const check = checkPrefixFree(rows);
    expect(check.ok).toBe(false);
    expect(check.conflicts).toContainEqual({
      symbolA: "A",
      codeA: "0",
      symbolB: "B",
      codeB: "01",
    });
    const decoded = decodeStream("01", rows);
    expect(decoded.ok).toBe(true);
    expect(decoded.symbols).toEqual(["A", "C"]);
  });

  test("Shannon-Fano rows also round-trip through the stream codec", () => {
    const entries: Entry[] = [
      { symbol: "A", weight: 35 },
      { symbol: "B", weight: 17 },
      { symbol: "C", weight: 17 },
      { symbol: "D", weight: 16 },
      { symbol: "E", weight: 15 },
    ];
    const rows = shannonFano(entries).rows;
    const sequence = ["E", "A", "D", "B", "C", "C"];
    const encoded = encodeStream(sequence, rows);
    expect(encoded.ok).toBe(true);
    const decoded = decodeStream(encoded.bits, rows);
    expect(decoded.ok).toBe(true);
    expect(decoded.symbols).toEqual(sequence);
  });

  test("single-symbol tree centers its only leaf", () => {
    const model = computeHuffman([{ symbol: "A", weight: 7 }]);
    const layout = layoutTree(model.tree, model.codes);
    expect(layout?.nodes).toHaveLength(1);
    expect(layout?.nodes[0].x).toBeCloseTo(310, 0);
    expect(layout?.nodes[0].y).toBeCloseTo(130, 0);
  });
});
