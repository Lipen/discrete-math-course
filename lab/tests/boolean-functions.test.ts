import { describe, expect, test } from "bun:test";
import {
  analyzePostSystem,
  BINARY_FUNCTIONS,
  COMMON_FUNCTION_PRESETS,
  canonicalForms,
  canonicalTermValue,
  FUNCTION_PALETTE,
  functionById,
  mergeableNeighbors,
  monomialText,
  NOT_FUNCTION,
  PRESETS,
  postProfile,
  resolveFunctions,
  resolveSelection,
  SYSTEM_PRESETS,
  toggleFunctionSelection,
} from "../src/labs/boolean-functions/model";

function spec(id: string) {
  const fn = functionById(id);
  if (!fn) throw new Error(`unknown boolean function: ${id}`);
  return fn;
}

test("ANF monomial variables keep truth-table variable order", () => {
  expect(monomialText(0b011, 3)).toBe("B \\cdot C");
  expect(monomialText(0b101, 3)).toBe("A \\cdot C");
  expect(monomialText(0b111, 3)).toBe("A \\cdot B \\cdot C");
});

function constructionFor(ids: string[]) {
  const construction = analyzePostSystem(ids).construction;
  if (!construction) throw new Error(`no Post construction for: ${ids.join(", ")}`);
  return construction;
}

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

describe("Boolean functions: Post palette and collective classes", () => {
  test("f0..f15 follow the truth-vector numbering from m10", () => {
    expect(BINARY_FUNCTIONS.map((fn) => fn.id)).toEqual(Array.from({ length: 16 }, (_, index) => `f${index}`));
    for (const [index, fn] of BINARY_FUNCTIONS.entries()) {
      expect(fn.n).toBe(2);
      expect(fn.vals).toHaveLength(4);
      expect(fn.vector).toBe(fn.vals.join(""));
      expect(Number.parseInt(fn.vector, 2)).toBe(index);
    }
    expect(functionById("f1")?.vals).toEqual([0, 0, 0, 1]);
    expect(functionById("f6")?.vals).toEqual([0, 1, 1, 0]);
    expect(functionById("f7")?.vals).toEqual([0, 1, 1, 1]);
    expect(functionById("f8")?.vals).toEqual([1, 0, 0, 0]);
    expect(functionById("f13")?.vals).toEqual([1, 1, 0, 1]);
    expect(functionById("f14")?.vals).toEqual([1, 1, 1, 0]);
  });

  test("common presets and NOT point at canonical functions", () => {
    expect(COMMON_FUNCTION_PRESETS.map((preset) => preset.label)).toEqual([
      "NOT",
      "AND",
      "OR",
      "NAND",
      "NOR",
      "XOR",
      "IMP",
    ]);
    const values = Object.fromEntries(
      COMMON_FUNCTION_PRESETS.map((preset) => [preset.label, functionById(preset.functionId)?.vals]),
    );
    expect(values).toEqual({
      NOT: [1, 0],
      AND: [0, 0, 0, 1],
      OR: [0, 1, 1, 1],
      NAND: [1, 1, 1, 0],
      NOR: [1, 0, 0, 0],
      XOR: [0, 1, 1, 0],
      IMP: [1, 1, 0, 1],
    });
    expect(NOT_FUNCTION.n).toBe(1);
    expect(FUNCTION_PALETTE).toHaveLength(17);
    for (const preset of SYSTEM_PRESETS) {
      expect(resolveFunctions(preset.functionIds).map((fn) => fn.id)).toEqual(preset.functionIds);
    }
  });

  test("selection toggles in canonical order and ignores unknown ids", () => {
    expect(toggleFunctionSelection([], "f14")).toEqual(["f14"]);
    expect(toggleFunctionSelection(["f14"], "not")).toEqual(["not", "f14"]);
    expect(toggleFunctionSelection(["not", "f14"], "f14")).toEqual(["not"]);
    expect(toggleFunctionSelection(["f1"], "unknown")).toEqual(["f1"]);
    expect(resolveFunctions(["f1", "not", "f1", "unknown"]).map((fn) => fn.id)).toEqual(["f1", "not"]);
  });

  test("single-function Post profiles match the reference table", () => {
    expect(postProfile(spec("f1")).inside).toEqual({
      t0: true,
      t1: true,
      selfDual: false,
      monotone: true,
      linear: false,
    });
    expect(postProfile(spec("f7")).inside).toEqual({
      t0: true,
      t1: true,
      selfDual: false,
      monotone: true,
      linear: false,
    });
    expect(postProfile(NOT_FUNCTION).inside).toEqual({
      t0: false,
      t1: false,
      selfDual: true,
      monotone: false,
      linear: true,
    });
    expect(postProfile(spec("f6")).inside).toEqual({
      t0: true,
      t1: false,
      selfDual: false,
      monotone: false,
      linear: true,
    });
    expect(postProfile(spec("f14")).inside).toEqual({
      t0: false,
      t1: false,
      selfDual: false,
      monotone: false,
      linear: false,
    });
  });

  test("violation evidence pins exact rows and monomial", () => {
    const nand = postProfile(spec("f14"));
    expect(nand.violations.t0?.reason).toContain("f14(00) = 1");
    expect(nand.violations.t1?.reason).toContain("f14(11) = 0");
    expect(nand.violations.selfDual?.rows).toEqual([1, 2]);
    expect(nand.violations.monotone?.rows).toEqual([1, 3]);
    expect(nand.violations.linear?.monomial).toBe(3);
    expect(postProfile(spec("f1")).violations.selfDual?.rows).toEqual([1, 2]);
    expect(postProfile(NOT_FUNCTION).violations.selfDual).toBeUndefined();
  });

  test("NAND and NOR are one-function minimal complete bases", () => {
    for (const id of ["f14", "f8"]) {
      const analysis = analyzePostSystem([id]);
      expect(analysis.complete).toBe(true);
      expect(analysis.minimal).toBe(true);
      expect(analysis.blocking).toEqual([]);
      expect(
        analysis.classes.every((cls) => !cls.contained && cls.outside.includes(id) && cls.witness?.functionId === id),
      ).toBe(true);
      expect(analysis.removals).toEqual([
        {
          functionId: id,
          label: id,
          remainsComplete: false,
          blockingClasses: ["t0", "t1", "selfDual", "monotone", "linear"],
        },
      ]);
      expect(analysis.redundant).toEqual([]);
      expect(analysis.construction?.symbols).toEqual(["not", "const0", "const1", "and", "or"]);
    }
  });

  test("NOT+AND and NOT+IMP are minimal complete systems with distinct witnesses", () => {
    const notAnd = analyzePostSystem(["not", "f1"]);
    expect(notAnd.complete).toBe(true);
    expect(notAnd.minimal).toBe(true);
    const byId = Object.fromEntries(notAnd.classes.map((cls) => [cls.id, cls]));
    expect(byId.t0.witness?.functionId).toBe("not");
    expect(byId.t1.witness?.functionId).toBe("not");
    expect(byId.selfDual.witness?.functionId).toBe("f1");
    expect(byId.monotone.witness?.functionId).toBe("not");
    expect(byId.linear.witness?.functionId).toBe("f1");
    expect(notAnd.removals.find((item) => item.functionId === "not")).toEqual({
      functionId: "not",
      label: "NOT",
      remainsComplete: false,
      blockingClasses: ["t0", "t1", "monotone"],
    });
    expect(notAnd.removals.find((item) => item.functionId === "f1")?.blockingClasses).toEqual(["selfDual", "linear"]);

    const notImp = analyzePostSystem(["not", "f13"]);
    expect(notImp.complete).toBe(true);
    expect(notImp.minimal).toBe(true);
    expect(notImp.removals.find((item) => item.functionId === "not")?.blockingClasses).toEqual(["t1"]);
    expect(notImp.removals.find((item) => item.functionId === "f13")?.blockingClasses).toEqual(["selfDual", "linear"]);
  });

  test("non-minimal complete system flags removable functions", () => {
    const analysis = analyzePostSystem(["not", "f1", "f6"]);
    expect(analysis.complete).toBe(true);
    expect(analysis.minimal).toBe(false);
    expect(analysis.redundant).toEqual(["f6"]);
    expect(analysis.removals.find((item) => item.functionId === "f6")).toEqual({
      functionId: "f6",
      label: "f6",
      remainsComplete: true,
      blockingClasses: [],
    });
    expect(analysis.removals.find((item) => item.functionId === "not")?.blockingClasses).toEqual(["t0"]);
    expect(analysis.removals.find((item) => item.functionId === "f1")?.blockingClasses).toEqual(["linear"]);
    expect(analysis.construction).not.toBeNull();
  });

  test("incomplete systems report every blocking class and invariant", () => {
    const andXor = analyzePostSystem(["f1", "f6"]);
    expect(andXor.complete).toBe(false);
    expect(andXor.minimal).toBe(false);
    expect(andXor.blocking).toEqual(["t0"]);
    const t0 = andXor.classes.find((cls) => cls.id === "t0");
    expect(t0?.contained).toBe(true);
    expect(t0?.members).toEqual(["f1", "f6"]);
    expect(t0?.outside).toEqual([]);
    expect(t0?.witness).toBeNull();
    expect(t0?.invariant).toContain("константа 1");
    expect(andXor.classes.find((cls) => cls.id === "t1")?.contained).toBe(false);
    expect(andXor.construction).toBeNull();

    expect(analyzePostSystem(["f1", "f7"]).blocking).toEqual(["t0", "t1", "monotone"]);
    const notXor = analyzePostSystem(["not", "f6"]);
    expect(notXor.blocking).toEqual(["linear"]);
    expect(notXor.classes.find((cls) => cls.id === "linear")?.members).toEqual(["not", "f6"]);
  });

  test("empty system is blocked by all five classes and has no witnesses", () => {
    const analysis = analyzePostSystem([]);
    expect(analysis.functions).toEqual([]);
    expect(analysis.complete).toBe(false);
    expect(analysis.minimal).toBe(false);
    expect(analysis.blocking).toEqual(["t0", "t1", "selfDual", "monotone", "linear"]);
    expect(analysis.classes.every((cls) => cls.contained && cls.witness === null && cls.members.length === 0)).toBe(
      true,
    );
    expect(analysis.removals).toEqual([]);
    expect(analysis.redundant).toEqual([]);
    expect(analysis.construction).toBeNull();
  });

  test("analyzePostSystem accepts specs and deduplicates repeated inputs", () => {
    const analysis = analyzePostSystem([NOT_FUNCTION, "f1", "f1", NOT_FUNCTION]);
    expect(analysis.functions.map((fn) => fn.id)).toEqual(["not", "f1"]);
    expect(analysis.complete).toBe(true);
  });
});

describe("Boolean functions: Post constructive witnesses", () => {
  test("NAND construction builds constants, negation and conjunction", () => {
    const construction = constructionFor(["f14"]);
    expect(construction.steps.map((step) => step.id)).toEqual([
      "diagonal-t0",
      "diagonal-t1",
      "self-dual-const",
      "nonlinear-and",
      "basis",
    ]);
    expect(construction.steps.find((step) => step.id === "self-dual-const")?.tex).toBe("f_{14}(x, \\overline{x}) = 1");
    expect(construction.steps.find((step) => step.id === "nonlinear-and")?.tex).toBe(
      "\\overline{f_{14}(x, y)} = x \\land y",
    );
    expect(construction.steps.every((step) => step.text.length > 20 && step.tex.length > 0)).toBe(true);
  });

  test("NOR substitution yields conjunction directly", () => {
    const steps = constructionFor(["f8"]).steps;
    expect(steps.find((step) => step.id === "self-dual-const")?.tex).toBe("f_{8}(x, \\overline{x}) = 0");
    expect(steps.find((step) => step.id === "nonlinear-and")?.tex).toBe(
      "f_{8}(\\overline{x}, \\overline{y}) = x \\land y",
    );
  });

  test("NOT+AND uses nonselfdual witness to obtain constant 0", () => {
    const steps = constructionFor(["not", "f1"]).steps;
    expect(steps.map((step) => step.id)).toEqual([
      "diagonal-t0",
      "diagonal-t1",
      "self-dual-const",
      "nonlinear-and",
      "basis",
    ]);
    expect(steps.find((step) => step.id === "self-dual-const")?.tex).toBe("f_{1}(x, \\overline{x}) = 0");
  });

  test("constant witnesses plus nonmonotone witness give negation", () => {
    const analysis = analyzePostSystem(["f15", "f6", "f1"]);
    expect(analysis.complete).toBe(true);
    expect(analysis.minimal).toBe(true);
    const steps = constructionFor(["f15", "f6", "f1"]).steps;
    expect(steps.map((step) => step.id)).toEqual([
      "diagonal-t0",
      "diagonal-t1",
      "monotone-not",
      "nonlinear-and",
      "basis",
    ]);
    const step = steps.find((item) => item.id === "monotone-not");
    expect(step?.witnessId).toBe("f6");
    expect(step?.tex).toBe("f_{6}(x, 1) = \\overline{x}");
  });

  test("all 20 minimal binary systems from m10 are complete and minimal", () => {
    const systems = [
      ["f8"],
      ["f14"],
      ["f2", "f9"],
      ["f2", "f12"],
      ["f1", "f12"],
      ["f7", "f12"],
      ["f2", "f13"],
      ["f2", "f15"],
      ["f0", "f13"],
      ["f6", "f13"],
      ["f12", "f13"],
      ["f0", "f1", "f9"],
      ["f1", "f6", "f9"],
      ["f0", "f7", "f9"],
      ["f6", "f7", "f9"],
      ["f1", "f6", "f15"],
      ["f6", "f7", "f15"],
      ["f2", "f10"],
      ["f2", "f11"],
      ["f11", "f12"],
    ];
    for (const ids of systems) {
      const analysis = analyzePostSystem(ids);
      expect(analysis.complete).toBe(true);
      expect(analysis.minimal).toBe(true);
      expect(analysis.removals.every((item) => !item.remainsComplete)).toBe(true);
      expect(analysis.construction).not.toBeNull();
    }
  });
});
