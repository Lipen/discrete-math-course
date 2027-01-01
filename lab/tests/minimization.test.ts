/* Quine–McCluskey model: rounds, coverage chart, dominance/Petrick, greedy comparison. */

import { describe, expect, test } from "bun:test";
import { type CellValue, minimize, PRESETS, quineMcCluskey, type Vars } from "../src/labs/karnaugh/domain";

function fromBits(bits: string): CellValue[] {
  return [...bits].map((bit) => (bit === "1" ? 1 : bit === "0" ? 0 : "X"));
}

function fromMinterms(n: Vars, minterms: number[]): CellValue[] {
  return Array.from({ length: 1 << n }, (_, minterm) => (minterms.includes(minterm) ? 1 : 0));
}

function primeKey(prime: { mask: number; value: number }): string {
  return `${prime.mask}:${prime.value & prime.mask}`;
}

describe("Quine–McCluskey rounds", () => {
  test("example Σm(1,3,5,6,7) groups by weight, marks used terms and leaves two primes", () => {
    const qm = quineMcCluskey(3, fromMinterms(3, [1, 3, 5, 6, 7]), "dnf");

    expect(qm.ones).toEqual([1, 3, 5, 6, 7]);
    expect(qm.included).toEqual([1, 3, 5, 6, 7]);
    expect(qm.rounds.length).toBe(3);

    const first = qm.rounds[0];
    expect(first.groups.map((group) => group.weight)).toEqual([1, 2, 3]);
    expect(first.groups.map((group) => group.terms.map((term) => term.bits))).toEqual([
      ["001"],
      ["011", "101", "110"],
      ["111"],
    ]);
    expect(first.glues).toEqual([
      { a: "001", b: "011", result: "0-1" },
      { a: "001", b: "101", result: "-01" },
      { a: "011", b: "111", result: "-11" },
      { a: "101", b: "111", result: "1-1" },
      { a: "110", b: "111", result: "11-" },
    ]);
    expect(first.groups.flatMap((group) => group.terms).every((term) => term.used)).toBe(true);

    const second = qm.rounds[1];
    expect(second.glues).toEqual([
      { a: "-01", b: "-11", result: "--1" },
      { a: "0-1", b: "1-1", result: "--1" },
    ]);
    const primeTerm11 = second.groups.flatMap((group) => group.terms).find((term) => term.bits === "11-");
    expect(primeTerm11?.used).toBe(false);
    expect(primeTerm11?.ones).toEqual([6, 7]);
    expect(primeTerm11?.primeIndex).toBe(1);
    expect(
      second.groups
        .flatMap((group) => group.terms)
        .filter((term) => term.bits !== "11-")
        .every((term) => term.used),
    ).toBe(true);

    const third = qm.rounds[2];
    expect(third.glues).toEqual([]);
    expect(third.groups.flatMap((group) => group.terms).map((term) => [term.bits, term.used, term.primeIndex])).toEqual(
      [["--1", false, 0]],
    );

    expect(qm.primes.map((row) => [row.index, row.label, row.bits, row.ones, row.essential])).toEqual([
      [0, "P1", "--1", [1, 3, 5, 7], true],
      [1, "P2", "11-", [6, 7], true],
    ]);
    expect(qm.columns.map((column) => [column.minterm, column.coverers, column.essential])).toEqual([
      [1, [0], true],
      [3, [0], true],
      [5, [0], true],
      [6, [1], true],
      [7, [0, 1], false],
    ]);
    expect(qm.essentialPrimes).toEqual([0, 1]);
    expect(qm.essentialColumns).toEqual([1, 3, 5, 6]);
    expect(qm.petrick.forced).toEqual([0, 1]);
    expect(qm.petrick.expression).toBe("P1 · P2 · (P1 ∨ P2)");
    expect(qm.petrick.minimal).toEqual([[0, 1]]);
    expect(qm.petrick.bestTerms).toBe(2);
    expect(qm.petrick.bestLiterals).toBe(3);
  });

  test("partial functions merge over ones and X but only cover ones", () => {
    const cells = fromBits("1X001000");
    const qm = quineMcCluskey(3, cells, "dnf");
    const result = minimize(3, cells, "dnf");

    expect(qm.ones).toEqual([0, 4]);
    expect(qm.included).toEqual([0, 1, 4]);
    expect(qm.primes.map((row) => row.bits)).toEqual(["00-", "-00"]);
    expect(qm.primes.map((row) => row.ones)).toEqual([[0], [0, 4]]);
    expect(result.primes.map((prime) => prime.term)).toEqual(qm.primes.map((row) => row.term));

    const used = qm.rounds.flatMap((round) => round.groups.flatMap((group) => group.terms));
    expect(used.filter((term) => !term.used && term.ones.length === 0)).toEqual([]);

    expect(qm.dominance.rows).toEqual([{ keep: 1, remove: 0 }]);
    expect(qm.dominance.columns).toEqual([{ keep: 4, remove: 0 }]);
    expect(qm.essentialPrimes).toEqual([1]);
    expect(qm.essentialColumns).toEqual([4]);
    expect(qm.petrick.forced).toEqual([1]);
    expect(qm.petrick.minimal).toEqual([[1]]);
    expect(qm.petrick.bestTerms).toBe(1);
    expect(qm.petrick.bestLiterals).toBe(2);
  });

  test("surviving primes and coverage rows align with minimize for every preset in DNF and CNF", () => {
    for (const preset of PRESETS) {
      for (const form of ["dnf", "cnf"] as const) {
        const result = minimize(preset.n, preset.cells, form);
        const qm = quineMcCluskey(preset.n, preset.cells, form);
        const survivors = qm.rounds
          .flatMap((round) => round.groups.flatMap((group) => group.terms))
          .filter((term) => !term.used && term.ones.length > 0);

        expect(survivors.map(primeKey).sort()).toEqual(result.primes.map(primeKey).sort());
        expect(survivors.every((term) => term.primeIndex !== null)).toBe(true);
        expect(qm.primes.map(primeKey)).toEqual(result.primes.map(primeKey));
        expect(qm.primes.map((row) => row.essential)).toEqual(result.primes.map((prime) => prime.essential));
        expect(qm.primes.map((row) => row.ones)).toEqual(result.primes.map((prime) => prime.ones));
        expect(qm.primes.map((row) => row.term)).toEqual(result.primes.map((prime) => prime.term));
        expect(qm.greedy.formula).toBe(result.greedyFormula);
        expect(qm.greedy.selected).toEqual(result.greedySelected);
        expect(qm.greedy.terms).toBe(result.greedySelected.length);

        const targetMinterms = Array.from({ length: 1 << preset.n }, (_, minterm) => minterm).filter((minterm) =>
          form === "dnf" ? preset.cells[minterm] === 1 : preset.cells[minterm] === 0,
        );
        expect(qm.ones).toEqual(targetMinterms);
        expect(qm.columns.map((column) => column.minterm)).toEqual(targetMinterms);
        for (const column of qm.columns) {
          const coverers = qm.primes.filter((row) => row.ones.includes(column.minterm)).map((row) => row.index);
          expect(column.coverers).toEqual(coverers);
          expect(column.essential).toBe(coverers.length === 1);
        }
        expect(qm.essentialColumns).toEqual(
          qm.columns.filter((column) => column.essential).map((column) => column.minterm),
        );

        expect(qm.petrick.truncated).toBe(false);
        const minimalSets = qm.petrick.minimal.map((cover) => [...cover].sort((a, b) => a - b).join(",")).sort();
        const solutionSets = result.solutions
          .map((solution) => [...solution.selected].sort((a, b) => a - b).join(","))
          .sort();
        expect(minimalSets).toEqual(solutionSets);
      }
    }
  });

  test("constant functions have no rounds and an empty covering", () => {
    const zero = quineMcCluskey(2, [0, 0, 0, 0], "dnf");
    expect(zero.rounds).toEqual([]);
    expect(zero.primes).toEqual([]);
    expect(zero.columns).toEqual([]);
    expect(zero.petrick.expression).toBe("1");
    expect(zero.petrick.minimal).toEqual([[]]);
    expect(zero.petrick.bestTerms).toBe(0);
    expect(zero.petrick.bestLiterals).toBe(0);
    expect(zero.greedy.worse).toBe(false);

    const one = quineMcCluskey(2, [1, 1, 1, 1], "dnf");
    expect(
      one.rounds
        .at(-1)
        ?.groups.flatMap((group) => group.terms)
        .map((term) => term.bits),
    ).toEqual(["--"]);
    expect(one.primes.map((row) => row.bits)).toEqual(["--"]);
    expect(one.primes[0].essential).toBe(true);
    expect(one.columns.every((column) => column.essential)).toBe(true);
    expect(one.petrick.minimal).toEqual([[0]]);
  });
});

describe("greedy vs exact and Petrick", () => {
  test("greedy-trap preset shows a concrete greedy failure", () => {
    const preset = PRESETS.find((item) => item.id === "greedy-trap");
    expect(preset).toBeDefined();
    if (!preset) return;
    expect(preset.n).toBe(4);
    expect(preset.cells).toEqual(fromMinterms(4, [0, 1, 3, 4]));

    const result = minimize(preset.n, preset.cells, "dnf");
    expect(result.exact).toBe(true);
    expect(result.terms.length).toBe(2);
    expect(result.literals).toBe(6);
    expect(result.formula).toBe(
      "\\neg x_1 \\cdot \\neg x_2 \\cdot x_4 \\lor \\neg x_1 \\cdot \\neg x_3 \\cdot \\neg x_4",
    );

    expect(result.greedySelected.length).toBe(3);
    expect(result.greedyLiterals).toBe(9);
    expect(result.greedySteps.length).toBe(4);
    expect(result.greedySteps.map((step) => step.kind)).toEqual(["choice", "choice", "choice", "done"]);
    expect(result.greedySteps.slice(0, 3).map((step) => step.newOnes)).toEqual([[0, 1], [3], [4]]);
    expect(result.greedySteps[2].remaining).toEqual([]);
    expect(result.greedySteps.at(-1)?.formula).toBe(result.greedyFormula);
    expect(result.steps.at(-1)?.kind).toBe("done");
    expect(result.steps.filter((step) => step.kind !== "done").every((step) => step.newOnes.length > 0)).toBe(true);

    const qm = quineMcCluskey(preset.n, preset.cells, "dnf");
    expect(qm.greedy.worse).toBe(true);
    expect(qm.greedy.terms).toBe(3);
    expect(qm.greedy.exactTerms).toBe(2);
    expect(qm.greedy.literals).toBe(9);
    expect(qm.greedy.exactLiterals).toBe(6);
    expect(qm.greedy.excessTerms).toBe(1);
    expect(qm.greedy.excessLiterals).toBe(3);
    expect(qm.greedy.steps.map((step) => step.newOnes)).toEqual([[0, 1], [3], [4], []]);

    expect(qm.essentialColumns).toEqual([3, 4]);
    expect(qm.essentialPrimes).toEqual([1, 2]);
    expect(qm.dominance.columns).toEqual(
      expect.arrayContaining([
        { keep: 4, remove: 0 },
        { keep: 3, remove: 1 },
      ]),
    );
    expect(qm.petrick.truncated).toBe(false);
    expect(qm.petrick.minimal).toEqual([[1, 2]]);
    expect(qm.petrick.bestTerms).toBe(2);
    expect(qm.petrick.bestLiterals).toBe(6);
  });

  test("sum3 has no essentials and Petrick yields the same two optimal covers as solution tabs", () => {
    const preset = PRESETS.find((item) => item.id === "sum3");
    expect(preset).toBeDefined();
    if (!preset) return;
    const result = minimize(preset.n, preset.cells, "dnf");
    const qm = quineMcCluskey(preset.n, preset.cells, "dnf");

    expect(qm.essentialPrimes).toEqual([]);
    expect(qm.essentialColumns).toEqual([]);
    expect(qm.columns.every((column) => column.coverers.length === 2 && !column.essential)).toBe(true);
    expect(result.solutions.length).toBe(2);

    expect(qm.petrick.truncated).toBe(false);
    expect(qm.petrick.coverCount).toBe(5);
    expect(qm.petrick.bestTerms).toBe(3);
    expect(qm.petrick.bestLiterals).toBe(6);

    const minimal = qm.petrick.minimal.map((cover) => [...cover].sort((a, b) => a - b).join(",")).sort();
    const variants = result.solutions.map((solution) => [...solution.selected].sort((a, b) => a - b).join(",")).sort();
    expect(minimal).toEqual(variants);
    expect(qm.greedy.terms).toBe(4);
    expect(qm.greedy.literals).toBe(8);
    expect(qm.greedy.exactTerms).toBe(3);
    expect(qm.greedy.exactLiterals).toBe(6);
    expect(qm.greedy.worse).toBe(true);
    expect(qm.greedy.excessTerms).toBe(1);
    expect(qm.greedy.excessLiterals).toBe(2);
  });
});
