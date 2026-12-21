/* 2-SAT: parser, implication graph, SCC, model extraction and conflict witness. */

import { describe, expect, test } from "bun:test";
import {
  buildImplicationGraph,
  clauseImplicationsText,
  clauseText,
  computeScc,
  findImplicationPath,
  formulaText,
  literalNode,
  literalText,
  nodeLabel,
  parseTwoSat,
  satisfiesTwoSat,
  solveTwoSat,
  TWO_SAT_PRESETS,
  type TwoSatFormula,
  type TwoSatPath,
  twoSatPreset,
} from "../src/domain/sat/twosat";

function parsed(input: string): TwoSatFormula {
  const result = parseTwoSat(input);
  if (!result.ok) throw new Error(`Не разобралось: ${result.error}`);
  return result.formula;
}

function edgePairs(formula: TwoSatFormula): string[] {
  const graph = buildImplicationGraph(formula);
  return graph.edges.map((edge) => `${nodeLabel(formula, edge.from)}->${nodeLabel(formula, edge.to)}`).sort();
}

function bruteSat(formula: TwoSatFormula): boolean {
  const n = formula.variables.length;
  for (let mask = 0; mask < 2 ** n; mask++) {
    const bits = Array.from({ length: n }, (_, index) => ((mask >> index) & 1) === 1);
    if (satisfiesTwoSat(formula, bits)) return true;
  }
  return false;
}

function expectPath(formula: TwoSatFormula, path: TwoSatPath): void {
  const graph = buildImplicationGraph(formula);
  expect(path.nodes.length).toBeGreaterThanOrEqual(2);
  expect(path.edgeIds.length).toBe(path.nodes.length - 1);
  for (let i = 0; i + 1 < path.nodes.length; i++) {
    const from = path.nodes[i];
    const to = path.nodes[i + 1];
    const edge = graph.edges.find((item) => item.from === from && item.to === to);
    expect(edge).toBeDefined();
    if (!edge) continue;
    expect(path.edgeIds[i]).toBe(edge.id);
    for (const clause of edge.clauses) expect(path.clauses).toContain(clause);
  }
}

describe("2-SAT parser", () => {
  test("parses the components-model preset", () => {
    const preset = twoSatPreset("components-model");
    const formula = parsed(preset.input);
    expect(formula.variables).toEqual(["x", "y", "z"]);
    expect(formula.clauses).toHaveLength(4);
    expect(formula.clauses.map((clause) => clause.lits)).toEqual([
      [1, 2],
      [-1, 3],
      [-2, 3],
      [-3, 1],
    ]);
    expect(formulaText(formula)).toBe("(x ∨ y) ∧ (¬x ∨ z) ∧ (¬y ∨ z) ∧ (¬z ∨ x)");
  });

  test("parses the contradiction preset", () => {
    const preset = twoSatPreset("contradiction");
    const formula = parsed(preset.input);
    expect(formula.variables).toEqual(["x", "y"]);
    expect(formula.clauses.map((clause) => clause.lits)).toEqual([
      [1, 2],
      [-1, 2],
      [1, -2],
      [-1, -2],
    ]);
  });

  test("accepts ascii operators, newlines and unit clauses", () => {
    const result = parseTwoSat("x | ~y\n!z & not x");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.formula.variables).toEqual(["x", "y", "z"]);
    expect(result.formula.clauses.map((clause) => clause.lits)).toEqual([[1, -2], [-3], [-1]]);
    expect(clauseText(result.formula, result.formula.clauses[0])).toBe("x ∨ ¬y");
  });

  test("preserves first-occurrence variable order and double negation", () => {
    const formula = parsed("(b ∨ ¬a) ∧ (¬¬c ∨ a)");
    expect(formula.variables).toEqual(["b", "a", "c"]);
    expect(formula.clauses.map((clause) => clause.lits)).toEqual([
      [1, -2],
      [3, 2],
    ]);
  });

  test("parses an empty formula and rejects malformed 2-CNF", () => {
    const empty = parseTwoSat("   \n ");
    expect(empty.ok).toBe(true);
    if (empty.ok) {
      expect(empty.formula.variables).toEqual([]);
      expect(empty.formula.clauses).toEqual([]);
    }

    const three = parseTwoSat("(x ∨ y ∨ z)");
    expect(three.ok).toBe(false);
    if (!three.ok) expect(three.error).toContain("3 литералов");

    const nestedAnd = parseTwoSat("x ∨ (y ∧ z)");
    expect(nestedAnd.ok).toBe(false);
    if (!nestedAnd.ok) expect(nestedAnd.error).toContain("Конъюнкция внутри дизъюнкта");

    const arrow = parseTwoSat("x -> y");
    expect(arrow.ok).toBe(false);
    if (!arrow.ok) expect(arrow.error).toContain("Импликация");

    const unclosed = parseTwoSat("(x ∨ y");
    expect(unclosed.ok).toBe(false);

    const badNot = parseTwoSat("¬(x ∨ y)");
    expect(badNot.ok).toBe(false);
    if (!badNot.ok) expect(badNot.error).toContain("Отрицание");
  });

  test("renders clause implications for binary and unit clauses", () => {
    const formula = parsed("(x ∨ y)");
    expect(clauseImplicationsText(formula, formula.clauses[0])).toBe("¬x → y, ¬y → x");
    const unit = parsed("(¬x)");
    expect(clauseImplicationsText(unit, unit.clauses[0])).toBe("x → ¬x");
    expect(literalText(formula, -1)).toBe("¬x");
  });
});

describe("implication graph", () => {
  test("each 2-clause yields exactly two contraposed implications", () => {
    const formula = parsed("(x ∨ y)");
    expect(edgePairs(formula)).toEqual(["¬x->y", "¬y->x"]);
    expect(literalNode(1)).toBe(0);
    expect(literalNode(-1)).toBe(1);
  });

  test("components-model preset has 6 nodes and 8 implications", () => {
    const formula = parsed(twoSatPreset("components-model").input);
    const graph = buildImplicationGraph(formula);
    expect(graph.nodeCount).toBe(6);
    expect(graph.edges).toHaveLength(8);
    expect(edgePairs(formula)).toEqual(["¬x->¬z", "¬x->y", "¬y->x", "¬z->¬x", "¬z->¬y", "x->z", "y->z", "z->x"].sort());
    for (const edge of graph.edges) expect(edge.clauses).toHaveLength(1);
  });

  test("unit clause adds one implication and duplicate implications merge clauses", () => {
    const unit = parsed("(x)");
    expect(edgePairs(unit)).toEqual(["¬x->x"]);
    expect(buildImplicationGraph(unit).edges[0].clauses).toEqual([0]);

    const duplicated = parsed("(x ∨ y) ∧ (x ∨ y)");
    const graph = buildImplicationGraph(duplicated);
    expect(graph.edges).toHaveLength(2);
    for (const edge of graph.edges) expect(edge.clauses).toEqual([0, 1]);
  });

  test("findImplicationPath returns a shortest directed path", () => {
    const formula = parsed(twoSatPreset("contradiction").input);
    const graph = buildImplicationGraph(formula);
    const path = findImplicationPath(graph, literalNode(1), literalNode(-1));
    expect(path).not.toBeNull();
    if (!path) return;
    expect(path.nodes[0]).toBe(literalNode(1));
    expect(path.nodes[path.nodes.length - 1]).toBe(literalNode(-1));
    expectPath(formula, path);
  });
});

describe("SCC and model extraction", () => {
  test("components-model preset: {x,z} and {¬x,¬z} are separate SCCs, model is 111", () => {
    const formula = parsed(twoSatPreset("components-model").input);
    const solution = solveTwoSat(formula);
    expect(solution.satisfiable).toBe(true);
    expect(solution.conflict).toBeNull();
    expect(solution.assignment).toEqual([true, true, true]);
    expect(solution.model).toEqual({ x: true, y: true, z: true });
    expect(satisfiesTwoSat(formula, solution.assignment ?? [])).toBe(true);

    const component = solution.scc.componentOf;
    expect(component[literalNode(1)]).toBe(component[literalNode(3)]);
    expect(component[literalNode(-1)]).toBe(component[literalNode(-3)]);
    expect(component[literalNode(1)]).not.toBe(component[literalNode(-1)]);
    expect(solution.scc.componentCount).toBe(4);
    expect(solution.scc.components.map((nodes) => nodes.map((node) => nodeLabel(formula, node)))).toEqual([
      ["¬x", "¬z"],
      ["¬y"],
      ["y"],
      ["x", "z"],
    ]);
    expect(solution.condensation).toEqual([
      { from: 0, to: 2 },
      { from: 1, to: 3 },
      { from: 2, to: 3 },
      { from: 0, to: 1 },
    ]);
    expect(solution.statuses.map((status) => status.sameComponent)).toEqual([false, false, false]);
    expect(solution.statuses.map((status) => status.value)).toEqual([true, true, true]);
  });

  test("contradiction preset: x and ¬x share an SCC and have concrete paths", () => {
    const formula = parsed(twoSatPreset("contradiction").input);
    const solution = solveTwoSat(formula);
    expect(solution.satisfiable).toBe(false);
    expect(solution.assignment).toBeNull();
    expect(solution.model).toBeNull();
    expect(solution.conflict).not.toBeNull();
    const conflict = solution.conflict;
    if (!conflict) return;
    expect(solution.scc.componentOf[conflict.positiveNode]).toBe(solution.scc.componentOf[conflict.negativeNode]);
    expect(conflict.component).toBe(solution.scc.componentOf[conflict.positiveNode]);
    expect(conflict.forward.nodes[0]).toBe(conflict.positiveNode);
    expect(conflict.forward.nodes[conflict.forward.nodes.length - 1]).toBe(conflict.negativeNode);
    expect(conflict.backward.nodes[0]).toBe(conflict.negativeNode);
    expect(conflict.backward.nodes[conflict.backward.nodes.length - 1]).toBe(conflict.positiveNode);
    expectPath(formula, conflict.forward);
    expectPath(formula, conflict.backward);
    expect(bruteSat(formula)).toBe(false);
  });

  test("two-models preset yields a model with two SCCs and no contradiction", () => {
    const formula = parsed(twoSatPreset("two-models").input);
    const solution = solveTwoSat(formula);
    expect(solution.satisfiable).toBe(true);
    expect(solution.assignment).not.toBeNull();
    expect(satisfiesTwoSat(formula, solution.assignment ?? [])).toBe(true);
    expect(solution.assignment).toEqual([true, false, true]);
    expect(solution.scc.componentCount).toBe(2);
    expect(solution.condensation).toEqual([]);
  });

  test("unit contradiction and unit forcing", () => {
    const unsat = parsed("(x) ∧ (¬x)");
    const unsatSolution = solveTwoSat(unsat);
    expect(unsatSolution.satisfiable).toBe(false);
    expect(unsatSolution.conflict?.variableName).toBe("x");
    if (unsatSolution.conflict) {
      expectPath(unsat, unsatSolution.conflict.forward);
      expectPath(unsat, unsatSolution.conflict.backward);
    }

    const positive = solveTwoSat(parsed("x"));
    expect(positive.satisfiable).toBe(true);
    expect(positive.assignment).toEqual([true]);

    const negative = solveTwoSat(parsed("¬x"));
    expect(negative.satisfiable).toBe(true);
    expect(negative.assignment).toEqual([false]);
    expect(satisfiesTwoSat(parsed("¬x"), negative.assignment ?? [])).toBe(true);
  });

  test("tautology is satisfiable and empty formula has empty model", () => {
    const tautology = parsed("(x ∨ ¬x)");
    const solution = solveTwoSat(tautology);
    expect(solution.satisfiable).toBe(true);
    expect(satisfiesTwoSat(tautology, solution.assignment ?? [])).toBe(true);
    expect(solution.graph.edges).toHaveLength(2);
    expect(solution.scc.componentCount).toBe(2);
    expect(solution.scc.componentOf[literalNode(1)]).not.toBe(solution.scc.componentOf[literalNode(-1)]);

    const empty = solveTwoSat(parsed(""));
    expect(empty.satisfiable).toBe(true);
    expect(empty.assignment).toEqual([]);
    expect(empty.model).toEqual({});
    expect(empty.graph.nodeCount).toBe(0);
    expect(empty.scc.components).toEqual([]);
  });

  test("SCC components cover every node and condensation edges go forward in topological order", () => {
    const formula = parsed(twoSatPreset("components-model").input);
    const graph = buildImplicationGraph(formula);
    const scc = computeScc(graph);
    const seen = new Set<number>();
    for (const component of scc.components) {
      for (const node of component) {
        expect(seen.has(node)).toBe(false);
        seen.add(node);
      }
    }
    expect(seen.size).toBe(graph.nodeCount);
    for (const edge of graph.edges) {
      const from = scc.componentOf[edge.from];
      const to = scc.componentOf[edge.to];
      if (from !== to) expect(from).toBeLessThan(to);
    }
  });
});

describe("2-SAT exhaustive cross-check", () => {
  test("random 2-CNF formulas agree with brute force and witnesses are valid", () => {
    let seed = 20261216;
    const random = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    const names = ["x", "y", "z"];
    for (let trial = 0; trial < 160; trial++) {
      const n = 2 + (trial % 2);
      const m = 1 + Math.floor(random() * 6);
      const clauses: string[] = [];
      for (let c = 0; c < m; c++) {
        const length = random() < 0.15 ? 1 : 2;
        const lits: string[] = [];
        for (let k = 0; k < length; k++) {
          const variable = Math.floor(random() * n);
          const negative = random() < 0.5;
          lits.push(`${negative ? "¬" : ""}${names[variable]}`);
        }
        clauses.push(`(${lits.join(" ∨ ")})`);
      }
      const formula = parsed(clauses.join(" ∧ "));
      const solution = solveTwoSat(formula);
      const expected = bruteSat(formula);
      expect(solution.satisfiable).toBe(expected);

      const graph = solution.graph;
      for (const edge of graph.edges) {
        const from = solution.scc.componentOf[edge.from];
        const to = solution.scc.componentOf[edge.to];
        if (from !== to) expect(from).toBeLessThan(to);
      }
      for (const status of solution.statuses) {
        expect(status.sameComponent).toBe(status.positiveComponent === status.negativeComponent);
        if (solution.satisfiable) {
          expect(status.sameComponent).toBe(false);
          expect(status.value).toBe(solution.assignment?.[status.index] ?? null);
        } else {
          expect(status.value).toBeNull();
        }
      }

      if (solution.satisfiable) {
        expect(solution.assignment).not.toBeNull();
        expect(satisfiesTwoSat(formula, solution.assignment ?? [])).toBe(true);
        expect(solution.conflict).toBeNull();
      } else {
        expect(solution.assignment).toBeNull();
        expect(solution.conflict).not.toBeNull();
        const conflict = solution.conflict;
        if (!conflict) continue;
        expect(solution.scc.componentOf[conflict.positiveNode]).toBe(solution.scc.componentOf[conflict.negativeNode]);
        expect(conflict.forward.nodes[0]).toBe(conflict.positiveNode);
        expect(conflict.forward.nodes[conflict.forward.nodes.length - 1]).toBe(conflict.negativeNode);
        expect(conflict.backward.nodes[0]).toBe(conflict.negativeNode);
        expect(conflict.backward.nodes[conflict.backward.nodes.length - 1]).toBe(conflict.positiveNode);
        expectPath(formula, conflict.forward);
        expectPath(formula, conflict.backward);
      }
    }
  });

  test("every preset parses and solves consistently", () => {
    for (const preset of TWO_SAT_PRESETS) {
      const formula = parsed(preset.input);
      const solution = solveTwoSat(formula);
      expect(solution.formula).toBe(formula);
      if (solution.satisfiable) {
        expect(satisfiesTwoSat(formula, solution.assignment ?? [])).toBe(true);
      } else {
        expect(solution.conflict).not.toBeNull();
      }
    }
  });
});
