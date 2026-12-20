/* Height and width: Mirsky levels, Dilworth chains and their witnesses. */

import { describe, expect, test } from "bun:test";
import {
  allPairBounds,
  blockers,
  decompose,
  dilworthCertificate,
  extremals,
  inspectLattice,
  isAntichain,
  isChain,
  isLattice,
  isLinearOrder,
  longestChain,
  maximumMatching,
  minChainPartition,
  minimalRemaining,
  mirskyLevels,
  orderDiagnostics,
  pairBounds,
  presetM3,
  presetN5,
  strictDerivative,
  strictPairs,
  subsetBounds,
  widestAntichain,
} from "../src/domain/order";
import { type Matrix, transitiveClosure } from "../src/domain/sets";

function divisibility(n: number): Matrix {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (j + 1) % (i + 1) === 0));
}

function poset(n: number, pairs: Array<[number, number]>): Matrix {
  const matrix = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j));
  for (const [a, b] of pairs) matrix[a - 1][b - 1] = true;
  return matrix;
}

function antichain(n: number): Matrix {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j));
}

function chain(n: number): Matrix {
  return Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i <= j));
}

function branchAndIsolate(): Matrix {
  return poset(4, [
    [1, 2],
    [1, 3],
  ]);
}

function randomPoset(n: number, seed: number): Matrix {
  let state = seed >>> 0;
  const rand = (): number => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const order = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const matrix = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (rand() < 0.35) matrix[order[i] - 1][order[j] - 1] = true;
    }
  }
  return transitiveClosure(matrix);
}

function flat(values: number[][]): number[] {
  return values.flat().sort((a, b) => a - b);
}

function allValues(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i + 1);
}

describe("blockers and minimal elements", () => {
  test("divisibility: 4 waits for 1 and 2", () => {
    const matrix = divisibility(4);
    expect(blockers(matrix, [], 4)).toEqual([1, 2]);
    expect(blockers(matrix, [], 1)).toEqual([]);
    expect(minimalRemaining(matrix, [])).toEqual([1]);
  });

  test("divisibility: the frontier opens after 1", () => {
    const matrix = divisibility(4);
    expect(minimalRemaining(matrix, [1])).toEqual([2, 3]);
    expect(minimalRemaining(matrix, [1, 2])).toEqual([3, 4]);
  });
});

describe("Mirsky levels", () => {
  test("divisibility gives one antichain per level", () => {
    expect(mirskyLevels(divisibility(4))).toEqual([[1], [2, 3], [4]]);
    expect(mirskyLevels(divisibility(5))).toEqual([[1], [2, 3, 5], [4]]);
    expect(mirskyLevels(chain(4))).toEqual([[1], [2], [3], [4]]);
    expect(mirskyLevels(antichain(4))).toEqual([[1, 2, 3, 4]]);
  });

  test("a branch over an isolated element splits into two levels", () => {
    expect(mirskyLevels(branchAndIsolate())).toEqual([
      [1, 4],
      [2, 3],
    ]);
  });

  test("every level is an antichain and levels partition the set", () => {
    for (const matrix of [divisibility(6), antichain(5), chain(6), branchAndIsolate()]) {
      const levels = mirskyLevels(matrix);
      expect(flat(levels)).toEqual(allValues(matrix.length));
      for (const level of levels) expect(isAntichain(matrix, level)).toBe(true);
      expect(levels.length).toBe(longestChain(matrix).length);
    }
  });
});

describe("chain and antichain classification", () => {
  test("divisibility classifies comparable and incomparable subsets", () => {
    const matrix = divisibility(4);
    expect(isChain(matrix, [1, 2, 4])).toBe(true);
    expect(isChain(matrix, [2, 3])).toBe(false);
    expect(isAntichain(matrix, [2, 3])).toBe(true);
    expect(isAntichain(matrix, [1, 2])).toBe(false);
    expect(isChain(matrix, [1, 2, 3])).toBe(false);
    expect(isAntichain(matrix, [1, 3, 4])).toBe(false);
  });

  test("a single element is both a chain and an antichain", () => {
    const matrix = divisibility(4);
    expect(isChain(matrix, [3])).toBe(true);
    expect(isAntichain(matrix, [3])).toBe(true);
  });
});

describe("witnesses", () => {
  test("divisibility: height 3 and width 2", () => {
    expect(longestChain(divisibility(4))).toEqual([1, 2, 4]);
    expect(widestAntichain(divisibility(4))).toEqual([2, 3]);
  });

  test("a chain has height n and width one", () => {
    expect(longestChain(chain(4))).toEqual([1, 2, 3, 4]);
    expect(widestAntichain(chain(4))).toEqual([1]);
  });

  test("an antichain has height one and width n", () => {
    expect(longestChain(antichain(4))).toEqual([1]);
    expect(widestAntichain(antichain(4))).toEqual([1, 2, 3, 4]);
  });

  test("width can exceed height", () => {
    const matrix = branchAndIsolate();
    expect(longestChain(matrix)).toEqual([1, 2]);
    expect(widestAntichain(matrix)).toEqual([2, 3, 4]);
    expect(widestAntichain(matrix).length).toBeGreaterThan(longestChain(matrix).length);
  });
});

describe("Dilworth chains", () => {
  test("divisibility needs two chains", () => {
    const matrix = divisibility(4);
    const chains = minChainPartition(matrix);
    expect(chains.length).toBe(2);
    expect(flat(chains)).toEqual(allValues(4));
    for (const item of chains) expect(isChain(matrix, item)).toBe(true);
  });

  test("a chain is one block and an antichain has singletons", () => {
    expect(minChainPartition(chain(4)).length).toBe(1);
    expect(minChainPartition(antichain(4)).length).toBe(4);
  });

  test("the wide branch needs three chains", () => {
    const matrix = branchAndIsolate();
    const chains = minChainPartition(matrix);
    expect(chains.length).toBe(3);
    for (const item of chains) expect(isChain(matrix, item)).toBe(true);
  });
});

describe("decomposition invariants", () => {
  const matrices: Array<[string, Matrix]> = [
    ["divisibility", divisibility(6)],
    ["chain", chain(6)],
    ["antichain", antichain(6)],
    ["branch", branchAndIsolate()],
    ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) =>
      [4, 5, 6].map((n) => ["random-" + n + "-" + seed, randomPoset(n, seed)] as [string, Matrix]),
    ),
  ];

  test("dimensions match the optimal partitions", () => {
    for (const [name, matrix] of matrices) {
      const d = decompose(matrix);
      expect([name, d.height]).toEqual([name, d.levels.length]);
      expect([name, d.height]).toEqual([name, d.longestChain.length]);
      expect([name, d.width]).toEqual([name, d.widestAntichain.length]);
      expect([name, d.width]).toEqual([name, d.chains.length]);
      expect(flat(d.levels)).toEqual(allValues(matrix.length));
      expect(flat(d.chains)).toEqual(allValues(matrix.length));
    }
  });

  test("every level is an antichain and every chain is a chain", () => {
    for (const [, matrix] of matrices) {
      const d = decompose(matrix);
      for (const level of d.levels) expect(isAntichain(matrix, level)).toBe(true);
      for (const item of d.chains) expect(isChain(matrix, item)).toBe(true);
    }
  });

  test("the grid has at most one rook per row and column", () => {
    for (const [name, matrix] of matrices) {
      const d = decompose(matrix);
      const cells = new Set<string>();
      for (let value = 1; value <= matrix.length; value++) {
        const key = d.chainOf[value - 1] + ":" + d.levelOf[value - 1];
        expect([name, cells.has(key)]).toEqual([name, false]);
        cells.add(key);
      }
    }
  });

  test("a longest chain hits every level", () => {
    for (const [name, matrix] of matrices) {
      const d = decompose(matrix);
      const levels = new Set(d.longestChain.map((value) => d.levelOf[value - 1]));
      expect([name, levels.size]).toEqual([name, d.height]);
    }
  });

  test("a widest antichain hits every chain", () => {
    for (const [name, matrix] of matrices) {
      const d = decompose(matrix);
      const chains = new Set(d.widestAntichain.map((value) => d.chainOf[value - 1]));
      expect([name, chains.size]).toEqual([name, d.chains.length]);
    }
  });
});

function bruteMatchingSize(matrix: Matrix): number {
  const total = matrix.length;
  const used = new Array<boolean>(total).fill(false);
  const search = (from: number): number => {
    if (from >= total) return 0;
    let best = search(from + 1);
    for (let to = 0; to < total; to++) {
      if (from === to || !matrix[from][to] || used[to]) continue;
      used[to] = true;
      best = Math.max(best, 1 + search(from + 1));
      used[to] = false;
    }
    return best;
  };
  return search(0);
}

describe("Dilworth certificate", () => {
  const shuffledChain = transitiveClosure(
    poset(5, [
      [5, 2],
      [2, 1],
      [4, 3],
    ]),
  );
  const cases: Array<[string, Matrix]> = [
    ["divisibility-6", divisibility(6)],
    ["chain-6", chain(6)],
    ["antichain-6", antichain(6)],
    ["branch-and-isolate", branchAndIsolate()],
    ["shuffled-chain", shuffledChain],
    ...[1, 2, 3, 4].flatMap((seed) =>
      [4, 5, 6].map((n) => ["random-" + n + "-" + seed, randomPoset(n, seed)] as [string, Matrix]),
    ),
  ];

  test("maximum matching is valid and exact against exhaustive search", () => {
    for (const [name, matrix] of cases) {
      const matching = maximumMatching(matrix);
      const left = new Set<number>();
      const right = new Set<number>();
      for (const [from, to] of matching) {
        expect([name, from === to]).toEqual([name, false]);
        expect([name, matrix[from - 1][to - 1]]).toEqual([name, true]);
        expect([name, left.has(from)]).toEqual([name, false]);
        expect([name, right.has(to)]).toEqual([name, false]);
        left.add(from);
        right.add(to);
      }
      expect([name, matching.length]).toEqual([name, bruteMatchingSize(matrix)]);
    }
  });

  test("matching chains partition the order, follow it, and meet the antichain once", () => {
    for (const [name, matrix] of cases) {
      const certificate = dilworthCertificate(matrix);
      const total = matrix.length;
      expect([name, certificate.checks.matching]).toEqual([name, true]);
      expect([name, certificate.checks.chainCover]).toEqual([name, true]);
      expect([name, certificate.checks.antichain]).toEqual([name, true]);
      expect([name, certificate.checks.hits]).toEqual([name, true]);
      expect([name, certificate.checks.sizes]).toEqual([name, true]);
      expect([name, certificate.optimal]).toEqual([name, true]);
      expect([name, certificate.chains.length]).toEqual([name, total - certificate.matching.length]);
      expect(flat(certificate.chains)).toEqual(allValues(total));
      for (const chain of certificate.chains) {
        for (let index = 1; index < chain.length; index++) {
          expect([name, matrix[chain[index - 1] - 1][chain[index] - 1]]).toEqual([name, true]);
        }
      }
      const antiSet = new Set(certificate.antichain);
      certificate.chains.forEach((chain, row) => {
        const hits = chain.filter((value) => antiSet.has(value));
        expect([name, certificate.chainHits[row]]).toEqual([name, hits]);
        expect([name, hits.length]).toEqual([name, 1]);
      });
      expect([name, certificate.chains.length]).toEqual([name, certificate.antichain.length]);
    }
  });

  test("decomposition carries the same certificate as the standalone builder", () => {
    for (const [name, matrix] of cases) {
      const d = decompose(matrix);
      expect([name, d.certificate]).toEqual([name, dilworthCertificate(matrix)]);
      expect([name, d.certificate.chains]).toEqual([name, d.chains]);
      expect([name, d.certificate.chains]).toEqual([name, minChainPartition(matrix)]);
      expect([name, d.certificate.antichain]).toEqual([name, d.widestAntichain]);
      expect([name, d.certificate.optimal]).toEqual([name, true]);
    }
  });

  test("the shuffled chain is ordered by the relation, not by labels", () => {
    const certificate = dilworthCertificate(shuffledChain);
    const chain = certificate.chains.find((item) => item.includes(5));
    expect(chain).toEqual([5, 2, 1]);
    expect(certificate.chains.find((item) => item.includes(4))).toEqual([4, 3]);
    expect(certificate.chains.length).toBe(2);
  });

  test("empty and singleton orders certify trivially", () => {
    const empty = dilworthCertificate([]);
    expect(empty.optimal).toBe(true);
    expect(empty.chains).toEqual([]);
    expect(empty.antichain).toEqual([]);
    expect(empty.chainHits).toEqual([]);
    const one = dilworthCertificate([[true]]);
    expect(one.optimal).toBe(true);
    expect(one.matching).toEqual([]);
    expect(one.chains).toEqual([[1]]);
    expect(one.antichain).toEqual([1]);
    expect(one.chainHits).toEqual([[1]]);
  });

  test("certificate checks reject relations that are not partial orders", () => {
    const cyclic: Matrix = [
      [true, true],
      [true, true],
    ];
    const nontransitive = poset(3, [
      [1, 2],
      [2, 3],
    ]);
    expect(dilworthCertificate(cyclic).optimal).toBe(false);
    expect(dilworthCertificate(nontransitive).optimal).toBe(false);
  });
});

describe("strict derivative and order kind", () => {
  test("R_< = R \\ id clears the diagonal and keeps off-diagonal pairs", () => {
    const matrix = divisibility(4);
    const strict = strictDerivative(matrix);
    expect(strict.map((row) => row.map((value) => Number(value)))).toEqual([
      [0, 1, 1, 1],
      [0, 0, 0, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(strictPairs(matrix)).toEqual([
      [1, 2],
      [1, 3],
      [1, 4],
      [2, 4],
    ]);
    for (let i = 0; i < strict.length; i++) expect(strict[i][i]).toBe(false);
  });

  test("linearity detects whether every pair is comparable", () => {
    expect(isLinearOrder(chain(4))).toBe(true);
    expect(isLinearOrder(divisibility(4))).toBe(false);
    expect(isLinearOrder(antichain(4))).toBe(false);
    expect(isLinearOrder(chain(1))).toBe(true);
  });

  test("diagnostics separate linear, partial and non-order relations", () => {
    const linear = orderDiagnostics(chain(3));
    expect(linear.kind).toBe("linear");
    expect(linear.linear).toBe(true);
    expect(linear.strictPairs).toEqual([
      [1, 2],
      [1, 3],
      [2, 3],
    ]);

    const partial = orderDiagnostics(divisibility(4));
    expect(partial.kind).toBe("partial");
    expect(partial.linear).toBe(false);
    expect(partial.strict).toEqual(strictDerivative(divisibility(4)));

    const broken = orderDiagnostics(
      poset(3, [
        [1, 2],
        [2, 3],
      ]),
    );
    expect(broken.kind).toBe("not-order");
    expect(broken.linear).toBe(false);
  });
});

describe("four-way extremals", () => {
  test("D4 has least 1 but two maximal elements and no greatest", () => {
    const ext = extremals(divisibility(4));
    expect(ext.minimal).toEqual([1]);
    expect(ext.maximal).toEqual([3, 4]);
    expect(ext.least).toEqual([1]);
    expect(ext.greatest).toEqual([]);
    expect(ext.rows).toEqual([
      { role: "minimal", elements: [1], exists: true, unique: true },
      { role: "maximal", elements: [3, 4], exists: true, unique: false },
      { role: "least", elements: [1], exists: true, unique: true },
      { role: "greatest", elements: [], exists: false, unique: false },
    ]);
  });

  test("branch with an isolated element has two minimal and three maximal elements", () => {
    const ext = extremals(branchAndIsolate());
    expect(ext.minimal).toEqual([1, 4]);
    expect(ext.maximal).toEqual([2, 3, 4]);
    expect(ext.least).toEqual([]);
    expect(ext.greatest).toEqual([]);
    expect(ext.rows.find((row) => row.role === "least")).toEqual({
      role: "least",
      elements: [],
      exists: false,
      unique: false,
    });
  });

  test("a chain has unique least and greatest, also minimal and maximal", () => {
    const ext = extremals(chain(4));
    expect(ext.minimal).toEqual([1]);
    expect(ext.maximal).toEqual([4]);
    expect(ext.least).toEqual([1]);
    expect(ext.greatest).toEqual([4]);
    expect(ext.rows.every((row) => row.exists && row.unique)).toBe(true);
  });

  test("an empty order has no extremals", () => {
    const ext = extremals([]);
    expect(ext.rows.map((row) => [row.exists, row.unique])).toEqual([
      [false, false],
      [false, false],
      [false, false],
      [false, false],
    ]);
  });
});

function divisors12(): Matrix {
  const values = [1, 2, 3, 4, 6, 12];
  return values.map((a) => values.map((b) => b % a === 0));
}

describe("lattice inspector", () => {
  test("bounds and meet/join in the divisor lattice D12", () => {
    const matrix = divisors12();
    const pair = pairBounds(matrix, 2, 3);
    expect(pair.lower).toEqual([1]);
    expect(pair.upper).toEqual([5, 6]);
    expect(pair.meet).toBe(1);
    expect(pair.join).toBe(5);
    expect(pairBounds(matrix, 4, 5)).toMatchObject({
      lower: [1, 2],
      upper: [6],
      meet: 2,
      join: 6,
    });
    expect(pairBounds(matrix, 2, 2)).toMatchObject({ meet: 2, join: 2 });
    expect(subsetBounds(matrix, [2, 3])).toEqual({
      lower: [1],
      upper: [5, 6],
      glb: 1,
      lub: 5,
    });
    expect(subsetBounds(matrix, [4, 5])).toEqual({
      lower: [1, 2],
      upper: [6],
      glb: 2,
      lub: 6,
    });
    const pairs = allPairBounds(matrix);
    expect(pairs.length).toBe(21);
    expect(pairs.filter((item) => item.meet === null || item.join === null)).toEqual([]);
    expect(isLattice(matrix)).toBe(true);
  });

  test("D12 is a distributive lattice without witnesses", () => {
    const report = inspectLattice(divisors12());
    expect(report.isLattice).toBe(true);
    expect(report.classification).toBe("distributive");
    expect(report.distributive).toBe(true);
    expect(report.modular).toBe(true);
    expect(report.missing).toEqual([]);
    expect(report.distributiveWitness).toBeNull();
    expect(report.modularWitness).toBeNull();
  });

  test("a non-lattice reports the missing join and meet witnesses", () => {
    const matrix = branchAndIsolate();
    expect(isLattice(matrix)).toBe(false);
    const report = inspectLattice(matrix);
    expect(report.isLattice).toBe(false);
    expect(report.classification).toBe("not-lattice");
    expect(report.distributive).toBe(false);
    expect(report.modular).toBe(false);
    const missing23 = report.missing.find((pair) => pair.a === 2 && pair.b === 3);
    expect(missing23?.meet).toBe(1);
    expect(missing23?.join).toBeNull();
    const missing14 = report.missing.find((pair) => pair.a === 1 && pair.b === 4);
    expect(missing14?.meet).toBeNull();
    expect(missing14?.join).toBeNull();
    expect(report.missing.length).toBe(4);

    const invertedV = poset(3, [
      [2, 1],
      [3, 1],
    ]);
    const pair23 = inspectLattice(invertedV).missing.find((pair) => pair.a === 2 && pair.b === 3);
    expect(pair23?.meet).toBeNull();
    expect(pair23?.join).toBe(1);
  });
});

describe("M3 and N5 presets", () => {
  test("M3 is a modular non-distributive lattice with a triple witness", () => {
    const matrix = presetM3();
    expect(matrix.length).toBe(5);
    expect(orderDiagnostics(matrix).kind).toBe("partial");
    const report = inspectLattice(matrix);
    expect(report.isLattice).toBe(true);
    expect(report.classification).toBe("modular-not-distributive");
    expect(report.modular).toBe(true);
    expect(report.modularWitness).toBeNull();
    expect(report.distributive).toBe(false);
    expect(report.distributiveWitness).toEqual({
      a: 2,
      b: 3,
      c: 4,
      form: "meet-over-join",
      lhs: 2,
      rhs: 1,
    });
    expect(pairBounds(matrix, 3, 4)).toMatchObject({ meet: 1, join: 5 });
  });

  test("N5 is a non-modular lattice with distributive and modular witnesses", () => {
    const matrix = presetN5();
    expect(matrix.length).toBe(5);
    expect(orderDiagnostics(matrix).kind).toBe("partial");
    const report = inspectLattice(matrix);
    expect(report.isLattice).toBe(true);
    expect(report.classification).toBe("non-modular");
    expect(report.modular).toBe(false);
    expect(report.distributive).toBe(false);
    expect(report.distributiveWitness).toEqual({
      a: 2,
      b: 3,
      c: 4,
      form: "join-over-meet",
      lhs: 2,
      rhs: 3,
    });
    expect(report.modularWitness).toEqual({ a: 2, b: 4, c: 3, lhs: 2, rhs: 3 });
  });
});
