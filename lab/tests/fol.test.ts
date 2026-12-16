/* First-order parsing and evaluation on finite models. */

import { describe, expect, test } from "bun:test";
import type { Model } from "../src/domain/fol";
import {
  clausesOf,
  evalFormula,
  freeVars,
  initialModel,
  parse,
  prenexNormalForm,
  quantifierRows,
  quantifierScopes,
  skolemize,
  toPlain,
  toTex,
} from "../src/domain/fol";

function model(): Model {
  return {
    domain: [1, 2],
    preds: { P: new Set([1]), Q: new Set([1, 2]), R: new Set(["1,2"]) },
  };
}

describe("parsing", () => {
  test("quantifier binds tighter than conjunction", () => {
    const ast = parse("forall x P(x) & Q(1)");
    expect(ast.type).toBe("and");
    if (ast.type !== "and") throw new Error("unreachable");
    expect(ast.a.type).toBe("forall");
  });

  test("free variables ignore bound names", () => {
    expect(Array.from(freeVars(parse("forall x R(x, y)")).values())).toEqual(["y"]);
    expect(Array.from(freeVars(parse("P(1)")).values())).toEqual([]);
  });

  test("rejects unknown predicates and arities", () => {
    expect(() => parse("S(1)")).toThrow();
    expect(() => parse("R(1)")).toThrow();
    expect(() => parse("P(1, 2)")).toThrow();
  });

  test("unicode quantifiers normalize", () => {
    expect(freeVars(parse("∃x P(x)")).size).toBe(0);
  });
});

describe("quantifier scopes", () => {
  test("collects nested and sibling quantifiers in reading order", () => {
    const ast = parse("(∀x ∃y R(x, y)) ∧ ∀z P(z)");
    const scopes = quantifierScopes(ast);
    expect(scopes.map((scope) => [scope.index, scope.type, scope.variable, scope.depth])).toEqual([
      [0, "forall", "x", 0],
      [1, "exists", "y", 1],
      [2, "forall", "z", 0],
    ]);
    expect(scopes[0].body.type).toBe("exists");
    expect(scopes[1].body).toMatchObject({ type: "atom", pred: "R" });
    expect(scopes[2].body).toMatchObject({ type: "atom", pred: "P" });
  });

  test("scope follows quantifier under negation and inside a binary body", () => {
    const scopes = quantifierScopes(parse("¬∀x (P(x) → ∃y R(x, y))"));
    expect(scopes).toHaveLength(2);
    expect(scopes[0].body.type).toBe("impl");
    expect(scopes[1].body.type).toBe("atom");
    expect(toPlain(scopes[0].body)).toBe("P(x) → (∃y R(x, y))");
  });

  test("quantifier-free formulas have no scopes", () => {
    expect(quantifierScopes(parse("P(1) & Q(2)"))).toEqual([]);
  });
});

describe("evaluation", () => {
  test("existential and universal over the domain", () => {
    expect(evalFormula(parse("forall x Q(x)"), {}, model())).toBe(true);
    expect(evalFormula(parse("forall x P(x)"), {}, model())).toBe(false);
    expect(evalFormula(parse("exists x P(x)"), {}, model())).toBe(true);
    expect(evalFormula(parse("exists x R(x, x)"), {}, model())).toBe(false);
  });

  test("mixed order of quantifiers changes meaning", () => {
    const m: Model = {
      domain: [1, 2],
      preds: { P: new Set(), Q: new Set(), R: new Set(["1,1", "2,2"]) },
    };
    expect(evalFormula(parse("forall x exists y R(x, y)"), {}, m)).toBe(true);
    expect(evalFormula(parse("exists y forall x R(x, y)"), {}, m)).toBe(false);
  });

  test("quantifier rows expose each witness", () => {
    const rows = quantifierRows(parse("exists x P(x)"), model());
    expect(rows).toEqual([
      { value: 1, truth: true },
      { value: 2, truth: false },
    ]);
  });

  test("free variable without assignment throws", () => {
    expect(() => evalFormula(parse("P(y)"), {}, model())).toThrow();
  });

  test("initial model has a stable shape", () => {
    const m = initialModel(3);
    expect(m.domain).toEqual([1, 2, 3]);
    expect(m.preds.P).toEqual(new Set([1]));
    expect(m.preds.R.size).toBe(0);
  });
});

describe("rendering", () => {
  test("toTex keeps quantifier scope", () => {
    expect(toTex(parse("forall x P(x) & Q(1)"))).toBe("\\left(\\forall x\\,P(x)\\right) \\land Q(1)");
  });

  test("nested quantifiers need no extra parentheses", () => {
    expect(toTex(parse("forall x exists y R(x, y)"))).toBe("\\forall x\\,\\exists y\\,R(x, y)");
  });

  test("binary quantifier body is parenthesized", () => {
    expect(toTex(parse("forall x (P(x) -> Q(x))"))).toBe("\\forall x\\,\\left(P(x) \\to Q(x)\\right)");
  });

  test("toPlain matches the rendered quantifier scope", () => {
    expect(toPlain(parse("forall x P(x) & Q(1)"))).toBe("(∀x P(x)) ∧ Q(1)");
    expect(toPlain(parse("forall x (P(x) -> Q(x))"))).toBe("∀x (P(x) → Q(x))");
    expect(toPlain(parse("exists x P(x)"))).toBe("∃x P(x)");
  });
});

describe("prenex normal form", () => {
  test("already prenex formula stays unchanged without steps", () => {
    const result = prenexNormalForm(parse("∀x ∃y R(x, y)"));
    expect(result.steps).toEqual([]);
    expect(result.prefix).toEqual([
      { type: "forall", variable: "x" },
      { type: "exists", variable: "y" },
    ]);
    expect(toPlain(result.matrix)).toBe("R(x, y)");
    expect(toPlain(result.formula)).toBe("∀x ∃y R(x, y)");
    expect(result.renamed).toBe(false);
  });

  test("negates quantifiers and pulls them with explicit steps", () => {
    const result = prenexNormalForm(parse("¬∀x (P(x) → ∃y R(x, y))"));
    expect(result.steps.map((step) => step.kind)).toEqual(["eliminate", "negate", "pull"]);
    expect(result.steps[1].detail).toContain("¬∀x → ∃x¬");
    expect(result.prefix).toEqual([
      { type: "exists", variable: "x" },
      { type: "forall", variable: "y" },
    ]);
    expect(toPlain(result.matrix)).toBe("P(x) ∧ ¬R(x, y)");
    expect(toPlain(result.formula)).toBe("∃x ∀y (P(x) ∧ ¬R(x, y))");
  });

  test("renames duplicate binders before pulling", () => {
    const result = prenexNormalForm(parse("(∀x P(x)) ∨ (∀x Q(x))"));
    expect(result.renamed).toBe(true);
    expect(result.steps.map((step) => step.kind)).toEqual(["rename", "pull", "pull"]);
    expect(result.prefix).toEqual([
      { type: "forall", variable: "x" },
      { type: "forall", variable: "x1" },
    ]);
    expect(toPlain(result.matrix)).toBe("P(x) ∨ Q(x1)");
    expect(toPlain(result.formula)).toBe("∀x ∀x1 (P(x) ∨ Q(x1))");
  });

  test("renaming avoids capturing free variables", () => {
    const original = parse("(∀x P(x)) ∧ Q(x)");
    const result = prenexNormalForm(original);
    expect(result.renamed).toBe(true);
    expect(result.prefix).toEqual([{ type: "forall", variable: "x1" }]);
    expect(toPlain(result.matrix)).toBe("P(x1) ∧ Q(x)");
    const m: Model = {
      domain: [1, 2],
      preds: { P: new Set([2]), Q: new Set([1]), R: new Set() },
    };
    for (const x of m.domain) {
      expect(evalFormula(result.formula, { x }, m)).toBe(evalFormula(original, { x }, m));
    }
  });

  test("preserves truth on finite models", () => {
    const formulas = [
      "¬∀x (P(x) → ∃y R(x, y))",
      "(∀x P(x)) ∨ (∀x Q(x))",
      "(∀x P(x)) → (∃y Q(y))",
      "¬∀x P(x) ↔ ∃x ¬P(x)",
      "∀x (P(x) ∧ ∃x Q(x))",
    ];
    const models: Model[] = [
      model(),
      { domain: [1, 2], preds: { P: new Set([1, 2]), Q: new Set([2]), R: new Set(["1,2"]) } },
      { domain: [1, 2], preds: { P: new Set([2]), Q: new Set([1]), R: new Set(["2,2"]) } },
    ];
    for (const text of formulas) {
      const original = parse(text);
      const pnf = prenexNormalForm(original).formula;
      for (const m of models) {
        expect(evalFormula(pnf, {}, m)).toBe(evalFormula(original, {}, m));
      }
    }
  });
});

describe("Skolemization", () => {
  test("universal-existential witness becomes a function", () => {
    const result = skolemize(parse("∀x ∃y R(x, y)"));
    expect(result.symbols).toEqual([{ variable: "y", kind: "function", name: "f", args: ["x"] }]);
    expect(result.prefix).toEqual(["x"]);
    expect(toPlain(result.formula)).toBe("∀x R(x, f(x))");
    expect(result.clauses.map(toPlain)).toEqual(["R(x, f(x))"]);
    expect(freeVars(result.formula).size).toBe(0);
    expect(toTex(result.formula)).toBe("\\forall x\\,R(x, f(x))");
  });

  test("top-level existential witness becomes a constant", () => {
    const result = skolemize(parse("∃y ∀x R(x, y)"));
    expect(result.symbols).toEqual([{ variable: "y", kind: "const", name: "c", args: [] }]);
    expect(result.prefix).toEqual(["x"]);
    expect(toPlain(result.formula)).toBe("∀x R(x, c)");
  });

  test("nested quantifiers collect universal dependencies in order", () => {
    const result = skolemize(parse("∀x ∃y ∀z ∃w R(y, w)"));
    expect(result.symbols).toEqual([
      { variable: "y", kind: "function", name: "f", args: ["x"] },
      { variable: "w", kind: "function", name: "g", args: ["x", "z"] },
    ]);
    expect(result.prefix).toEqual(["x", "z"]);
    expect(toPlain(result.formula)).toBe("∀x ∀z R(f(x), g(x, z))");
    expect(result.clauses.map(toPlain)).toEqual(["R(f(x), g(x, z))"]);
  });

  test("lecture example: prenex then Skolemize", () => {
    const result = skolemize(parse("¬∀x (P(x) → ∃y R(x, y))"));
    expect(result.symbols).toEqual([{ variable: "x", kind: "const", name: "c", args: [] }]);
    expect(result.prefix).toEqual(["y"]);
    expect(toPlain(result.formula)).toBe("∀y (P(c) ∧ ¬R(c, y))");
    expect(result.clauses.map(toPlain)).toEqual(["P(c)", "¬R(c, y)"]);
  });

  test("clauses distribute conjunction over disjunction", () => {
    const result = skolemize(parse("∀x (P(x) ∨ (Q(x) ∧ R(x, x)))"));
    expect(result.clauses.map(toPlain)).toEqual(["P(x) ∨ Q(x)", "P(x) ∨ R(x, x)"]);
  });

  test("clause form handles constants, tautologies and true", () => {
    expect(clausesOf(parse("P(1) & Q(1)")).map(toPlain)).toEqual(["P(1)", "Q(1)"]);
    expect(clausesOf(parse("P(1) | true")).map(toPlain)).toEqual([]);
    expect(clausesOf(parse("false")).map(toPlain)).toEqual(["⊥"]);
  });

  test("fresh Skolem symbols avoid existing variable names", () => {
    const result = skolemize(parse("∃f ∀c R(c, f)"));
    expect(result.symbols).toEqual([{ variable: "f", kind: "const", name: "c1", args: [] }]);
    expect(toPlain(result.formula)).toBe("∀c R(c, c1)");
  });

  test("fresh Skolem symbols avoid names introduced by renaming", () => {
    const result = skolemize(parse("∃c (P(c) ∧ ∀c R(c, c))"));
    expect(result.symbols).toEqual([{ variable: "c", kind: "const", name: "c2", args: [] }]);
    expect(result.prefix).toEqual(["c1"]);
    expect(toPlain(result.formula)).toBe("∀c1 (P(c2) ∧ R(c1, c1))");
  });
});
