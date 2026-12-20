/* Statements lab: parse/evaluation trail and precedence diagnostics. */

import { describe, expect, test } from "bun:test";
import { parse, truthTable } from "../src/domain/logic";
import {
  analyzeFormula,
  analyzeNormalForms,
  canonicalForms,
  canonicalTermNote,
  defaultEvaluationRow,
  evaluateAnnotatedRow,
  formatGrouped,
  nnfTrail,
  toNnf,
} from "../src/labs/statements/model";

describe("parse/evaluation trail", () => {
  test("builds tokenization, grouping, tree and evaluation stages", () => {
    const trail = analyzeFormula("A ∨ B ∧ C");
    expect(trail.normalized).toBe("A | B & C");
    expect(trail.tokens.map((token) => token.display)).toEqual(["A", "∨", "B", "∧", "C"]);
    expect(trail.tokenList).toBe("A ∨ B ∧ C");
    expect(trail.grouped).toBe("A ∨ (B ∧ C)");
    expect(trail.postfix).toBe("A B C ∧ ∨");
    expect(trail.nodeCount).toBe(5);
    expect(trail.depth).toBe(2);
    expect(trail.steps.map((step) => step.title)).toEqual([
      "Нормализация",
      "Токенизация",
      "Приоритеты",
      "Дерево разбора",
      "Вычисление",
    ]);
    expect(trail.steps[1].detail).toContain("5 токенов");
    expect(trail.evaluation.assignment).toBe("A=0, B=1, C=1");
    expect(trail.evaluation.value).toBe(1);
    expect(trail.evaluation.steps).toEqual([
      { expr: "A", value: 0 },
      { expr: "B", value: 1 },
      { expr: "C", value: 1 },
      { expr: "B ∧ C", value: 1 },
      { expr: "A ∨ (B ∧ C)", value: 1 },
    ]);
  });

  test("trail changes with the formula", () => {
    const first = analyzeFormula("A ∧ B");
    const second = analyzeFormula("A → B");
    expect(first.tokens.map((token) => token.display)).not.toEqual(second.tokens.map((token) => token.display));
    expect(first.grouped).toBe("A ∧ B");
    expect(second.grouped).toBe("A → B");
    expect(second.postfix).toBe("A B →");
    expect(second.evaluation.value).toBe(1);
    expect(second.evaluation.assignment).toBe("A=0, B=0");
  });

  test("handles constants and single variables", () => {
    const constant = analyzeFormula("⊤");
    expect(constant.tokens.map((token) => token.display)).toEqual(["⊤"]);
    expect(constant.evaluation.assignment).toBe("без переменных");
    expect(constant.evaluation.steps).toEqual([{ expr: "⊤", value: 1 }]);
    expect(constant.warnings).toEqual([]);
    expect(analyzeFormula("A").grouped).toBe("A");
  });
});

describe("precedence warnings", () => {
  test("explains A ∨ B ∧ C versus (A ∨ B) ∧ C", () => {
    const trail = analyzeFormula("A ∨ B ∧ C");
    expect(trail.warnings).toHaveLength(1);
    const warning = trail.warnings[0];
    expect(warning.kind).toBe("precedence");
    expect(warning.source).toBe("A ∨ B ∧ C");
    expect(warning.parsed).toBe("A ∨ (B ∧ C)");
    expect(warning.alternative).toBe("(A ∨ B) ∧ C");
    expect(warning.differs).toBe(true);
    expect(warning.witness).toContain("A=1, B=0, C=0");
    expect(warning.text).toContain("∧ > ∨");
    expect(warning.text).toContain("A ∨ (B ∧ C)");
    expect(warning.text).toContain("(A ∨ B) ∧ C");
    expect(warning.text).toContain("не меняется");
  });

  test("explains the reverse precedence mix", () => {
    const trail = analyzeFormula("A ∧ B ∨ C");
    expect(trail.grouped).toBe("(A ∧ B) ∨ C");
    expect(trail.warnings).toHaveLength(1);
    expect(trail.warnings[0].parsed).toBe("(A ∧ B) ∨ C");
    expect(trail.warnings[0].alternative).toBe("A ∧ (B ∨ C)");
  });

  test("explicit parentheses suppress the warning", () => {
    const explicitLeft = analyzeFormula("(A ∨ B) ∧ C");
    const explicitRight = analyzeFormula("A ∨ (B ∧ C)");
    expect(explicitLeft.warnings).toEqual([]);
    expect(explicitRight.warnings).toEqual([]);
    expect(explicitLeft.grouped).toBe("(A ∨ B) ∧ C");
    expect(explicitRight.grouped).toBe("A ∨ (B ∧ C)");
  });

  test("finds precedence mixes inside parentheses", () => {
    const trail = analyzeFormula("A → (B ∨ C ∧ D)");
    expect(trail.warnings).toHaveLength(1);
    expect(trail.warnings[0].source).toBe("B ∨ C ∧ D");
    expect(trail.warnings[0].parsed).toBe("B ∨ (C ∧ D)");
    expect(trail.warnings[0].alternative).toBe("(B ∨ C) ∧ D");
  });

  test("explains right-associative implication", () => {
    const trail = analyzeFormula("A → B → C");
    expect(trail.grouped).toBe("A → (B → C)");
    expect(trail.warnings).toHaveLength(1);
    expect(trail.warnings[0].kind).toBe("associativity");
    expect(trail.warnings[0].parsed).toBe("A → (B → C)");
    expect(trail.warnings[0].alternative).toBe("(A → B) → C");
    expect(analyzeFormula("A → (B → C)").warnings).toEqual([]);
  });

  test("formatGrouped parenthesizes binary children", () => {
    expect(formatGrouped(parse("¬(A ∧ B)"))).toBe("¬(A ∧ B)");
    expect(formatGrouped(parse("A ∨ B ∧ C"))).toBe("A ∨ (B ∧ C)");
    expect(formatGrouped(parse("(A ∨ B) ∧ C"))).toBe("(A ∨ B) ∧ C");
  });
});

describe("negation normal form", () => {
  test("pushes negations through De Morgan to atoms", () => {
    const ast = parse("¬(A ∧ (B ∨ ¬C))");
    expect(formatGrouped(toNnf(ast))).toBe("¬A ∨ (¬B ∧ C)");
    const trail = nnfTrail(ast);
    expect(trail.original).toBe("¬(A ∧ (B ∨ ¬C))");
    expect(trail.alreadyNnf).toBe(false);
    expect(trail.truncated).toBe(false);
    expect(trail.display).toBe("¬A ∨ (¬B ∧ C)");
    expect(trail.steps.map((step) => step.law)).toEqual(["Де Морган", "Де Морган", "Двойное отрицание"]);
    expect(trail.steps.map((step) => step.formula)).toEqual(["¬A ∨ ¬(B ∨ ¬C)", "¬A ∨ (¬B ∧ ¬¬C)", "¬A ∨ (¬B ∧ C)"]);
    expect(trail.steps[0].detail).toContain("¬(φ ∧ ψ)");
  });

  test("eliminates implication and equivalence with a law per step", () => {
    const chain = nnfTrail(parse("(A → B) → C"));
    expect(chain.steps.map((step) => step.law)).toEqual(["Импликация", "Импликация", "Де Морган", "Двойное отрицание"]);
    expect(chain.steps.map((step) => step.formula)).toEqual([
      "¬(A → B) ∨ C",
      "¬(¬A ∨ B) ∨ C",
      "(¬¬A ∧ ¬B) ∨ C",
      "(A ∧ ¬B) ∨ C",
    ]);
    expect(chain.display).toBe("(A ∧ ¬B) ∨ C");

    const iff = nnfTrail(parse("A ↔ B"));
    expect(iff.steps.map((step) => step.law)).toEqual(["Эквивалентность"]);
    expect(iff.display).toBe("(¬A ∨ B) ∧ (A ∨ ¬B)");

    const negatedIff = nnfTrail(parse("¬(A ↔ B)"));
    expect(negatedIff.display).toBe("(A ∧ ¬B) ∨ (¬A ∧ B)");
    expect(formatGrouped(toNnf(parse("¬(A ↔ B)")))).toBe("(A ∧ ¬B) ∨ (¬A ∧ B)");
  });

  test("recognizes existing NNF and handles constants", () => {
    const ready = nnfTrail(parse("A ∧ ¬B"));
    expect(ready.alreadyNnf).toBe(true);
    expect(ready.steps).toEqual([]);
    expect(ready.display).toBe("A ∧ ¬B");
    expect(formatGrouped(toNnf(parse("¬¬(A ∨ B)")))).toBe("A ∨ B");
    const constant = nnfTrail(parse("¬⊤"));
    expect(constant.steps.map((step) => step.law)).toEqual(["Отрицание константы"]);
    expect(constant.display).toBe("⊥");
  });

  test("verifies NNF against the truth table", () => {
    const ast = parse("¬(A ∧ B) ↔ (¬A ∨ ¬B)");
    const analysis = analyzeNormalForms(ast);
    expect(analysis.verified).toBe(true);
    expect(formatGrouped(analysis.nnf.ast)).toBe(analysis.nnf.display);
    const table = truthTable(ast);
    const nnfTable = truthTable(analysis.nnf.ast, table.vars);
    expect(nnfTable.rows.map((row) => row.value)).toEqual(table.rows.map((row) => row.value));
    expect(analyzeFormula("A → B").normalForms.canonical.dnf.count).toBe(3);
  });
});

describe("canonical DNF and CNF", () => {
  test("builds minterms for true rows and maxterms for false rows", () => {
    const forms = canonicalForms(parse("A → B"));
    expect(forms.vars).toEqual(["A", "B"]);
    expect(forms.minterms).toEqual([0, 1, 3]);
    expect(forms.maxterms).toEqual([2]);
    expect(forms.dnf.count).toBe(3);
    expect(forms.dnf.literalCount).toBe(6);
    expect(forms.dnf.terms.map((term) => term.label)).toEqual(["m0", "m1", "m3"]);
    expect(forms.dnf.terms.map((term) => term.display)).toEqual(["¬A ∧ ¬B", "¬A ∧ B", "A ∧ B"]);
    expect(forms.dnf.terms.map((term) => term.assignment)).toEqual(["A=0, B=0", "A=0, B=1", "A=1, B=1"]);
    expect(forms.dnf.display).toBe("(¬A ∧ ¬B) ∨ (¬A ∧ B) ∨ (A ∧ B)");
    expect(forms.cnf.count).toBe(1);
    expect(forms.cnf.literalCount).toBe(2);
    expect(forms.cnf.terms[0]).toMatchObject({
      kind: "maxterm",
      row: 2,
      label: "M2",
      display: "¬A ∨ B",
      assignment: "A=1, B=0",
    });
    expect(forms.cnf.terms[0].literals.map((literal) => [literal.variable, literal.negated])).toEqual([
      ["A", true],
      ["B", false],
    ]);
    expect(forms.cnf.display).toBe("¬A ∨ B");
    expect(forms.totalTerms).toBe(4);
    expect(forms.totalLiterals).toBe(8);
  });

  test("terms reconstruct the truth table and carry row witnesses", () => {
    const ast = parse("(A ∧ B) → C");
    const table = truthTable(ast);
    const forms = canonicalForms(ast, table);
    expect(truthTable(parse(forms.dnf.display), forms.vars).rows.map((row) => row.value)).toEqual(
      table.rows.map((row) => row.value),
    );
    expect(truthTable(parse(forms.cnf.display), forms.vars).rows.map((row) => row.value)).toEqual(
      table.rows.map((row) => row.value),
    );
    for (const term of forms.dnf.terms) {
      const values = truthTable(parse(term.display), forms.vars).rows.map((row) => (row.value ? 1 : 0));
      expect(values).toEqual(table.rows.map((_, index) => (index === term.row ? 1 : 0)));
      expect(term.assignment).toBe(
        forms.vars.map((name, index) => name + "=" + table.rows[term.row].bits[index]).join(", "),
      );
      expect(term.literals).toHaveLength(forms.vars.length);
    }
    for (const term of forms.cnf.terms) {
      const values = truthTable(parse(term.display), forms.vars).rows.map((row) => (row.value ? 1 : 0));
      expect(values).toEqual(table.rows.map((_, index) => (index === term.row ? 0 : 1)));
    }
    expect(forms.dnf.terms.map((term) => term.row)).toEqual(forms.minterms);
    expect(forms.cnf.terms.map((term) => term.row)).toEqual(forms.maxterms);
  });

  test("canonical term witness wording stays local to the term row", () => {
    const forms = canonicalForms(parse("A → B"));
    expect(forms.minterms.length).toBeGreaterThan(1);
    const minterm = canonicalTermNote("minterm");
    expect(minterm).toContain("только на этом наборе");
    expect(minterm).toContain("на нём f = 1");
    expect(minterm).toContain("остальных строках f может быть и 0, и 1");
    expect(minterm).not.toContain("на всех остальных строках f = 0");
    const maxterm = canonicalTermNote("maxterm");
    expect(maxterm).toContain("только на этом наборе");
    expect(maxterm).toContain("на нём f = 0");
    expect(maxterm).toContain("остальных строках f может быть и 0, и 1");
    expect(maxterm).not.toContain("на всех остальных строках f = 1");
  });

  test("handles tautology, contradiction and constants", () => {
    const tautology = canonicalForms(parse("A ∨ ¬A"));
    expect(tautology.dnf.terms.map((term) => term.display)).toEqual(["¬A", "A"]);
    expect(tautology.dnf.display).toBe("¬A ∨ A");
    expect(tautology.cnf.terms).toEqual([]);
    expect(tautology.cnf.display).toBe("⊤");
    expect(tautology.cnf.count).toBe(0);

    const contradiction = canonicalForms(parse("A ∧ ¬A"));
    expect(contradiction.dnf.terms).toEqual([]);
    expect(contradiction.dnf.display).toBe("⊥");
    expect(contradiction.cnf.terms.map((term) => term.display)).toEqual(["A", "¬A"]);
    expect(contradiction.cnf.display).toBe("A ∧ ¬A");

    const top = canonicalForms(parse("⊤"));
    expect(top.vars).toEqual([]);
    expect(top.dnf.terms).toHaveLength(1);
    expect(top.dnf.terms[0].display).toBe("⊤");
    expect(top.dnf.display).toBe("⊤");
    expect(top.cnf.terms).toHaveLength(0);
    expect(top.cnf.display).toBe("⊤");

    const bot = canonicalForms(parse("⊥"));
    expect(bot.dnf.terms).toHaveLength(0);
    expect(bot.dnf.display).toBe("⊥");
    expect(bot.cnf.terms).toHaveLength(1);
    expect(bot.cnf.terms[0].display).toBe("⊥");
    expect(bot.cnf.display).toBe("⊥");
  });
});

describe("annotated subformula evaluation", () => {
  test("annotates every node of the default evaluation row", () => {
    const ast = parse("A ∨ B ∧ C");
    const table = truthTable(ast);
    expect(defaultEvaluationRow(table)).toBe(3);
    const annotated = evaluateAnnotatedRow(ast, table);
    expect(annotated.rowIndex).toBe(3);
    expect(annotated.assignment).toBe("A=0, B=1, C=1");
    expect(annotated.value).toBe(1);
    expect(annotated.steps).toEqual([
      { expr: "A", value: 0, rule: "A = 0" },
      { expr: "B", value: 1, rule: "B = 1" },
      { expr: "C", value: 1, rule: "C = 1" },
      { expr: "B ∧ C", value: 1, rule: "min(1, 1) = 1" },
      { expr: "A ∨ (B ∧ C)", value: 1, rule: "max(0, 1) = 1" },
    ]);
    expect(annotated.tree).toMatchObject({ label: "∨", expr: "A ∨ (B ∧ C)", value: 1, rule: "max(0, 1) = 1" });
    expect(annotated.tree.children.map((child) => [child.label, child.value])).toEqual([
      ["A", 0],
      ["∧", 1],
    ]);
    expect(annotated.tree.children[1].children.map((child) => [child.label, child.value])).toEqual([
      ["B", 1],
      ["C", 1],
    ]);
  });

  test("follows a selected row and applies connective rules", () => {
    const ast = parse("A → B");
    const table = truthTable(ast);
    const falseRow = evaluateAnnotatedRow(ast, table, 2);
    expect(falseRow.assignment).toBe("A=1, B=0");
    expect(falseRow.value).toBe(0);
    expect(falseRow.steps.at(-1)).toEqual({ expr: "A → B", value: 0, rule: "max(1 − 1, 0) = 0" });

    const iffAst = parse("A ↔ B");
    const iff = evaluateAnnotatedRow(iffAst, truthTable(iffAst), 1);
    expect(iff.assignment).toBe("A=0, B=1");
    expect(iff.value).toBe(0);
    expect(iff.steps.at(-1)).toEqual({ expr: "A ↔ B", value: 0, rule: "1 − |0 − 1| = 0" });

    const negAst = parse("¬A");
    const neg = evaluateAnnotatedRow(negAst, truthTable(negAst), 1);
    expect(neg.assignment).toBe("A=1");
    expect(neg.value).toBe(0);
    expect(neg.steps.at(-1)).toEqual({ expr: "¬A", value: 0, rule: "1 − 1 = 0" });

    expect(evaluateAnnotatedRow(ast, table, 99).rowIndex).toBe(0);
  });

  test("trail exposes annotated evaluation for the same default row", () => {
    const trail = analyzeFormula("A ∨ B ∧ C");
    expect(trail.annotated.assignment).toBe(trail.evaluation.assignment);
    expect(trail.annotated.value).toBe(trail.evaluation.value);
    expect(trail.annotated.steps.map((step) => step.value)).toEqual(trail.evaluation.steps.map((step) => step.value));
  });
});
