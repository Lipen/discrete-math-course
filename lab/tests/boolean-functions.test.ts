import { describe, expect, test } from "bun:test";
import {
  canonicalForms,
  canonicalTermValue,
  mergeableNeighbors,
  PRESETS,
  resolveSelection,
} from "../src/labs/boolean-functions/model";

describe("Boolean functions: canonical DNF and CNF", () => {
  test("AND2 has one minterm and three maxterms", () => {
    const values = [0, 0, 0, 1];
    const summary = canonicalForms(values, 2);
    expect(values).toEqual([0, 0, 0, 1]);
    expect(summary.dnf.terms.map((term) => term.row)).toEqual([3]);
    expect(summary.dnf.terms[0].tex).toBe("A \\land B");
    expect(summary.dnf.terms[0].bits).toEqual([1, 1]);
    expect(summary.dnf.count).toBe(1);
    expect(summary.dnf.literals).toBe(2);
    expect(summary.dnf.tex).toBe("(A \\land B)");
    expect(summary.cnf.terms.map((term) => term.row)).toEqual([0, 1, 2]);
    expect(summary.cnf.terms.map((term) => term.tex)).toEqual([
      "A \\lor B",
      "A \\lor \\overline{B}",
      "\\overline{A} \\lor B",
    ]);
    expect(summary.cnf.count).toBe(3);
    expect(summary.cnf.literals).toBe(6);
    expect(summary.assignments).toBe(4);
    expect(summary.totalTerms).toBe(4);
    expect(summary.totalLiterals).toBe(8);
  });

  test("XOR2 shows the dual split of rows", () => {
    const summary = canonicalForms([0, 1, 1, 0], 2);
    expect(summary.dnf.terms.map((term) => term.row)).toEqual([1, 2]);
    expect(summary.dnf.tex).toBe("(\\overline{A} \\land B) \\lor (A \\land \\overline{B})");
    expect(summary.cnf.terms.map((term) => term.row)).toEqual([0, 3]);
    expect(summary.cnf.tex).toBe("(A \\lor B) \\land (\\overline{A} \\lor \\overline{B})");
  });

  test("constant functions keep the empty canonical side as 0 or 1", () => {
    const zero = canonicalForms([0, 0, 0, 0, 0, 0, 0, 0], 3);
    expect(zero.dnf.terms).toEqual([]);
    expect(zero.dnf.tex).toBe("0");
    expect(zero.dnf.count).toBe(0);
    expect(zero.cnf.count).toBe(8);
    expect(zero.cnf.literals).toBe(24);
    expect(zero.cnf.terms[7].tex).toBe("\\overline{A} \\lor \\overline{B} \\lor \\overline{C}");
    expect(zero.totalLiterals).toBe(24);

    const one = canonicalForms([1, 1, 1, 1], 2);
    expect(one.dnf.count).toBe(4);
    expect(one.cnf.terms).toEqual([]);
    expect(one.cnf.tex).toBe("1");
    expect(one.cnf.literals).toBe(0);
    expect(one.totalLiterals).toBe(8);
  });

  test("canonical term evaluates to its unique active row", () => {
    const summary = canonicalForms([0, 0, 0, 1], 2);
    const minterm = summary.dnf.terms[0];
    expect([0, 1, 2, 3].map((row) => canonicalTermValue(minterm, row))).toEqual([0, 0, 0, 1]);
    const maxterm = summary.cnf.terms[1];
    expect([0, 1, 2, 3].map((row) => canonicalTermValue(maxterm, row))).toEqual([1, 0, 1, 1]);
  });

  test("every preset splits all rows between DNF and CNF exactly once", () => {
    for (const preset of Object.values(PRESETS)) {
      const summary = canonicalForms(preset.vals, preset.n);
      const rows = [...summary.dnf.terms, ...summary.cnf.terms].map((term) => term.row).sort((a, b) => a - b);
      expect(rows).toEqual(Array.from({ length: 1 << preset.n }, (_, row) => row));
      expect(summary.totalTerms).toBe(1 << preset.n);
      expect(summary.totalLiterals).toBe(preset.n * (1 << preset.n));
    }
  });

  test("maxterms and minterms list literals with opposite polarity", () => {
    const summary = canonicalForms([0, 0, 0, 1, 0, 1, 1, 1], 3);
    expect(summary.dnf.terms.map((term) => term.row)).toEqual([3, 5, 6, 7]);
    expect(summary.cnf.terms.map((term) => term.row)).toEqual([0, 1, 2, 4]);
    expect(summary.cnf.terms[3].tex).toBe("\\overline{A} \\lor B \\lor C");
    expect(summary.dnf.literals).toBe(12);
    expect(summary.cnf.literals).toBe(12);
    expect(summary.totalLiterals).toBe(24);
  });
});

describe("Boolean functions: witness selection and neighbors", () => {
  const maj3 = [0, 0, 0, 1, 0, 1, 1, 1];

  test("selection falls back to the first owned term", () => {
    expect(resolveSelection(null, maj3)).toEqual({ kind: "minterm", row: 3 });
    expect(resolveSelection({ kind: "minterm", row: 5 }, maj3)).toEqual({
      kind: "minterm",
      row: 5,
    });
    expect(resolveSelection({ kind: "maxterm", row: 4 }, maj3)).toEqual({
      kind: "maxterm",
      row: 4,
    });
    expect(resolveSelection({ kind: "maxterm", row: 5 }, maj3)).toEqual({
      kind: "minterm",
      row: 3,
    });
    expect(resolveSelection(null, [0, 0, 0, 0])).toEqual({
      kind: "maxterm",
      row: 0,
    });
    expect(resolveSelection(null, [1, 1, 1, 1])).toEqual({
      kind: "minterm",
      row: 0,
    });
  });

  test("mergeable neighbors are Hamming-distance-one rows with the same value", () => {
    expect(mergeableNeighbors(3, maj3, 3)).toEqual([7]);
    expect(mergeableNeighbors(0, maj3, 3)).toEqual([1, 2, 4]);
    expect(mergeableNeighbors(7, maj3, 3)).toEqual([3, 5, 6]);
    expect(mergeableNeighbors(-1, maj3, 3)).toEqual([]);
    expect(mergeableNeighbors(8, maj3, 3)).toEqual([]);
  });
});
