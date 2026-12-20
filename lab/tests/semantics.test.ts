/* Semantics lab: minimal counterexample certificate, premise core, and probe comparison. */

import { describe, expect, test } from "bun:test";
import * as Logic from "../src/domain/logic";
import {
  analyzeDual,
  analyzeEntailment,
  bitsEqual,
  bitWeight,
  defaultProbeBits,
  type EntailmentAnalysis,
  entailmentVarLimitError,
  evaluateCnf,
  formatCnf,
  inspectProbe,
  MAX_ENTAILMENT_VARS,
  PRESETS,
  toCnf,
} from "../src/labs/semantics/model";

function analyze(premises: string[], conclusion: string): EntailmentAnalysis {
  return analyzeEntailment(
    premises.map((line) => Logic.parse(line)),
    Logic.parse(conclusion),
  );
}

function rowOf(analysis: EntailmentAnalysis, bits: number[]) {
  return analysis.rows.find((row) => bitsEqual(row.bits, bits));
}

function dualOf(premises: string[], conclusion: string) {
  const premiseAsts = premises.map((line) => Logic.parse(line));
  const conclusionAst = Logic.parse(conclusion);
  const analysis = analyzeEntailment(premiseAsts, conclusionAst);
  return {
    analysis,
    dual: analyzeDual(premiseAsts, conclusionAst, analysis),
  };
}

function cnfTextOf(source: string): string {
  return formatCnf(toCnf(Logic.parse(source)));
}

describe("minimal counterexample", () => {
  test("minimizes the number of true variables instead of row order", () => {
    const analysis = analyze(["(¬A ∧ B ∧ C) ∨ (A ∧ ¬B ∧ ¬C)"], "0");
    expect(analysis.holds).toBe(false);
    expect(analysis.counterexampleCount).toBe(2);
    expect(analysis.minimal?.bits).toEqual([1, 0, 0]);
    expect(analysis.minimal?.weight).toBe(1);
    expect(analysis.minimalGroup.map((item) => item.bits)).toEqual([[1, 0, 0]]);
    expect(analysis.layers).toHaveLength(1);
    const layer = analysis.layers[0];
    expect(layer.weight).toBe(0);
    expect(layer.total).toBe(1);
    expect(layer.blockedByPremises).toBe(1);
    expect(layer.conclusionModels).toBe(0);
    expect(layer.counterexamples).toBe(0);
    expect(layer.rows[0].bits).toEqual([0, 0, 0]);
    expect(layer.rows[0].kind).toBe("premise-failure");
    expect(layer.rows[0].failingPremises).toEqual([0]);
  });

  test("certificate separates premise failures from conclusion-true models", () => {
    const analysis = analyze(["1"], "A ↔ B");
    expect(analysis.minimal?.bits).toEqual([0, 1]);
    expect(analysis.minimal?.weight).toBe(1);
    expect(analysis.minimalGroup.map((item) => item.bits)).toEqual([
      [0, 1],
      [1, 0],
    ]);
    expect(analysis.layers).toHaveLength(1);
    const layer = analysis.layers[0];
    expect(layer.weight).toBe(0);
    expect(layer.total).toBe(1);
    expect(layer.blockedByPremises).toBe(0);
    expect(layer.conclusionModels).toBe(1);
    expect(layer.counterexamples).toBe(0);
    expect(layer.rows.map((item) => [item.bits, item.kind])).toEqual([[[0, 0], "conclusion-holds"]]);
  });

  test("weight zero counterexample has an empty certificate", () => {
    const analysis = analyze(["A ∨ ¬A"], "A ∧ ¬A");
    expect(analysis.minimal?.bits).toEqual([0]);
    expect(analysis.minimal?.weight).toBe(0);
    expect(analysis.layers).toEqual([]);
    expect(analysis.minimalGroup.map((item) => item.bits)).toEqual([[0]]);
    expect(defaultProbeBits(analysis)).toEqual([0]);
  });

  test("constant formulas use the single empty assignment", () => {
    const analysis = analyze(["1"], "0");
    expect(analysis.vars).toEqual([]);
    expect(analysis.minimal?.bits).toEqual([]);
    expect(analysis.minimal?.weight).toBe(0);
    expect(analysis.layers).toEqual([]);
    expect(defaultProbeBits(analysis)).toEqual([]);
    expect(inspectProbe(analysis, []).isCounterexample).toBe(true);
  });
});

describe("premise core when entailment holds", () => {
  test("modus ponens core keeps both premises and gives a removal witness for each", () => {
    const premiseAsts = ["A → B", "A"].map((line) => Logic.parse(line));
    const conclusionAst = Logic.parse("B");
    const analysis = analyzeEntailment(premiseAsts, conclusionAst);
    expect(analysis.holds).toBe(true);
    expect(analysis.minimal).toBeNull();
    expect(analysis.layers).toEqual([]);
    expect(analysis.core).toEqual([0, 1]);
    expect(analysis.droppedPremises).toEqual([]);
    expect(analysis.coreConsistent).toBe(true);
    expect(analysis.coreWitnesses.map((witness) => [witness.premiseIndex, witness.bits])).toEqual([
      [0, [1, 0]],
      [1, [0, 0]],
    ]);
    for (const witness of analysis.coreWitnesses) {
      const row = rowOf(analysis, witness.bits);
      if (!row) throw new Error("Нет строки свидетеля.");
      expect(row.conclusion).toBe(false);
      for (const index of analysis.core ?? []) {
        expect(Logic.evaluate(premiseAsts[index], row.env)).toBe(index !== witness.premiseIndex);
      }
      expect(witness.failingPremises).toContain(witness.premiseIndex);
    }
  });

  test("drops a redundant premise from the core", () => {
    const premiseAsts = ["A → B", "A", "A ∨ C"].map((line) => Logic.parse(line));
    const conclusionAst = Logic.parse("B");
    const analysis = analyzeEntailment(premiseAsts, conclusionAst);
    expect(analysis.holds).toBe(true);
    expect(analysis.core).toEqual([0, 1]);
    expect(analysis.droppedPremises).toEqual([2]);
    expect(analysis.coreWitnesses.map((witness) => witness.premiseIndex)).toEqual([0, 1]);
    for (const index of analysis.core ?? []) {
      const rest = (analysis.core ?? []).filter((item) => item !== index).map((item) => premiseAsts[item]);
      expect(Logic.entails(rest, conclusionAst).holds).toBe(false);
    }
  });

  test("inconsistent premises yield a minimal inconsistent core", () => {
    const analysis = analyze(["A", "¬A", "B"], "C");
    expect(analysis.holds).toBe(true);
    expect(analysis.core).toEqual([0, 1]);
    expect(analysis.droppedPremises).toEqual([2]);
    expect(analysis.coreConsistent).toBe(false);
    expect(analysis.conclusionTautology).toBe(false);
    expect(analysis.coreWitnesses).toHaveLength(2);
    const premiseAsts = ["A", "¬A", "B"].map((line) => Logic.parse(line));
    for (const witness of analysis.coreWitnesses) {
      expect(witness.failingPremises).toContain(witness.premiseIndex);
      const row = rowOf(analysis, witness.bits);
      if (!row) throw new Error("Нет строки свидетеля.");
      for (const index of analysis.core ?? []) {
        expect(Logic.evaluate(premiseAsts[index], row.env)).toBe(index !== witness.premiseIndex);
      }
    }
  });

  test("tautological conclusion needs an empty core", () => {
    const analysis = analyze(["A"], "A ∨ ¬A");
    expect(analysis.holds).toBe(true);
    expect(analysis.conclusionTautology).toBe(true);
    expect(analysis.core).toEqual([]);
    expect(analysis.droppedPremises).toEqual([0]);
    expect(analysis.coreConsistent).toBe(true);
    expect(analysis.coreWitnesses).toEqual([]);
    expect(defaultProbeBits(analysis)).toEqual([0]);
  });
});

describe("probe comparator", () => {
  test("classifies minimal, same-weight, heavier, and blocked assignments", () => {
    const analysis = analyze(["1"], "A ↔ B");
    const minimal = inspectProbe(analysis, [0, 1]);
    expect(minimal.isCounterexample).toBe(true);
    expect(minimal.isMinimalCounterexample).toBe(true);
    expect(minimal.relativeWeight).toBe("equal");
    expect(minimal.failingPremises).toEqual([]);

    const sameWeight = inspectProbe(analysis, [1, 0]);
    expect(sameWeight.isCounterexample).toBe(true);
    expect(sameWeight.isMinimalCounterexample).toBe(false);
    expect(sameWeight.relativeWeight).toBe("equal");

    const model = inspectProbe(analysis, [0, 0]);
    expect(model.isModel).toBe(true);
    expect(model.isCounterexample).toBe(false);
    expect(model.relativeWeight).toBe("lighter");
    expect(model.row.conclusion).toBe(true);

    const threeVars = analyze(["(¬A ∧ B ∧ C) ∨ (A ∧ ¬B ∧ ¬C)"], "0");
    const heavy = inspectProbe(threeVars, [0, 1, 1]);
    expect(heavy.isCounterexample).toBe(true);
    expect(heavy.weight).toBe(2);
    expect(heavy.relativeWeight).toBe("heavier");
    expect(heavy.isMinimalCounterexample).toBe(false);

    const reverse = analyze(["A → B", "B"], "A");
    const blocked = inspectProbe(reverse, [0, 0]);
    expect(blocked.isModel).toBe(false);
    expect(blocked.isCounterexample).toBe(false);
    expect(blocked.failingPremises).toEqual([1]);
    expect(blocked.relativeWeight).toBe("lighter");
  });

  test("default probe follows the minimal counterexample or the first core witness", () => {
    const failing = analyze(["1"], "A ↔ B");
    expect(defaultProbeBits(failing)).toEqual([0, 1]);

    const valid = analyze(["A → B", "A"], "B");
    expect(defaultProbeBits(valid)).toEqual([1, 0]);
    const report = inspectProbe(valid, defaultProbeBits(valid));
    expect(report.failingPremises).toEqual([0]);
    expect(report.relativeWeight).toBeNull();
  });
});

describe("preset certificates", () => {
  test("all presets satisfy layer, core, and witness invariants", () => {
    for (const preset of PRESETS) {
      const premiseAsts = preset.premises.map((line) => Logic.parse(line));
      const conclusionAst = Logic.parse(preset.conclusion);
      const analysis = analyzeEntailment(premiseAsts, conclusionAst);
      const failures = analysis.rows.filter((row) => row.premises.every(Boolean) && !row.conclusion);
      expect(analysis.holds).toBe(failures.length === 0);

      if (analysis.holds) {
        expect(analysis.minimal).toBeNull();
        expect(analysis.layers).toEqual([]);
        const core = analysis.core;
        if (!core) throw new Error(`${preset.name}: нет ядра.`);
        expect(core.length + analysis.droppedPremises.length).toBe(premiseAsts.length);
        expect(analysis.coreWitnesses.map((witness) => witness.premiseIndex)).toEqual(core);
        expect(
          Logic.entails(
            core.map((index) => premiseAsts[index]),
            conclusionAst,
          ).holds,
        ).toBe(true);
        for (const index of core) {
          const rest = core.filter((item) => item !== index).map((item) => premiseAsts[item]);
          expect(Logic.entails(rest, conclusionAst).holds).toBe(false);
        }
        for (const witness of analysis.coreWitnesses) {
          const row = rowOf(analysis, witness.bits);
          if (!row) throw new Error(`${preset.name}: нет строки свидетеля.`);
          expect(Logic.evaluate(conclusionAst, row.env)).toBe(false);
          for (const index of core) {
            expect(Logic.evaluate(premiseAsts[index], row.env)).toBe(index !== witness.premiseIndex);
          }
        }
      } else {
        const minimal = analysis.minimal;
        if (!minimal) throw new Error(`${preset.name}: нет минимального контрпримера.`);
        const minWeight = minimal.weight;
        expect(analysis.minimalGroup.length).toBeGreaterThanOrEqual(1);
        expect(analysis.minimalGroup[0].bits).toEqual(minimal.bits);
        for (const row of failures) {
          expect(bitWeight(row.bits)).toBeGreaterThanOrEqual(minWeight);
        }
        const expectedRows = analysis.rows
          .filter((row) => bitWeight(row.bits) < minWeight)
          .map((row) => row.bits.join(""));
        const layerRows = analysis.layers.flatMap((layer) => layer.rows.map((item) => item.bits.join("")));
        expect(layerRows.slice().sort()).toEqual(expectedRows.slice().sort());
        for (const layer of analysis.layers) {
          expect(layer.weight).toBeLessThan(minWeight);
          expect(layer.total).toBe(layer.rows.length);
          expect(layer.blockedByPremises + layer.conclusionModels + layer.counterexamples).toBe(layer.total);
          expect(layer.counterexamples).toBe(0);
          for (const item of layer.rows) {
            expect(item.kind).not.toBe("counterexample");
            expect(item.kind).toBe(item.failingPremises.length ? "premise-failure" : "conclusion-holds");
            const row = rowOf(analysis, item.bits);
            if (!row) throw new Error(`${preset.name}: нет строки слоя.`);
            expect(row.premises.every(Boolean) && !row.conclusion).toBe(false);
          }
        }
      }
    }
  });
});

describe("CNF view of the dual formula set", () => {
  test("converts formulas to equivalent CNF clauses", () => {
    const sources = [
      "A → B",
      "A ↔ B",
      "¬(A ∨ B)",
      "(A ∨ B) ∧ ¬A",
      "A ∨ ¬A",
      "A ∧ ¬A",
      "0",
      "1",
      ...PRESETS.flatMap((preset) => preset.premises.concat([preset.conclusion])),
    ];
    for (const source of sources) {
      const ast = Logic.parse(source);
      const clauses = toCnf(ast);
      const table = Logic.truthTable(ast);
      for (const row of table.rows) {
        expect(evaluateCnf(clauses, row.env)).toBe(row.value);
      }
    }
  });

  test("formats clauses and constants deterministically", () => {
    expect(cnfTextOf("A → B")).toBe("(¬A ∨ B)");
    expect(cnfTextOf("(A ∨ B) ∧ ¬A")).toBe("(A ∨ B) ∧ ¬A");
    expect(cnfTextOf("A ∨ ¬A")).toBe("⊤");
    expect(cnfTextOf("A ∧ ¬A")).toBe("A ∧ ¬A");
    expect(cnfTextOf("1")).toBe("⊤");
    expect(cnfTextOf("0")).toBe("⊥");
  });

  test("exposes each dual formula as an explicit CNF clause set", () => {
    const { dual } = dualOf(["A → B", "A"], "B");
    expect(dual.formulas.map((formula) => [formula.label, formula.role, formula.cnfText])).toEqual([
      ["P1", "premise", "(¬A ∨ B)"],
      ["P2", "premise", "A"],
      ["¬φ", "negated-conclusion", "¬B"],
    ]);
    expect(dual.cnfClauses.map((entry) => [entry.label, entry.text])).toEqual([
      ["P1", "¬A ∨ B"],
      ["P2", "A"],
      ["¬φ", "¬B"],
    ]);
  });
});

describe("dual unsatisfiable core for valid arguments", () => {
  test("modus ponens core includes ¬φ and gives a row witness for every removal", () => {
    const { analysis, dual } = dualOf(["A → B", "A"], "B");
    expect(dual.valid).toBe(true);
    expect(dual.satisfiable).toBe(false);
    expect(dual.emptyPremises).toBe(false);
    expect(dual.tautology).toBe(false);
    expect(dual.minimalCountermodel).toBeNull();
    expect(dual.minimalCountermodelGroup).toEqual([]);
    const core = dual.unsatCore;
    if (!core) throw new Error("Нет невыполнимого ядра.");
    expect(core.formulaIds).toEqual(["premise-0", "premise-1", "negated-conclusion"]);
    expect(core.labels).toEqual(["P1", "P2", "¬φ"]);
    expect(core.kind).toBe("deduction");
    expect(core.witnesses.map((witness) => [witness.formulaId, witness.bits])).toEqual([
      ["premise-0", [1, 0]],
      ["premise-1", [0, 0]],
      ["negated-conclusion", [1, 1]],
    ]);
    for (const witness of core.witnesses) {
      const removed = core.indices.find((index) => dual.formulas[index].id === witness.formulaId);
      if (removed === undefined) throw new Error("Свидетель не найден в ядре.");
      expect(witness.values[removed]).toBe(false);
      for (const index of core.indices) {
        if (index !== removed) expect(witness.values[index]).toBe(true);
      }
      expect(rowOf(analysis, witness.bits)?.bits).toEqual(witness.bits);
      expect(evaluateCnf(dual.formulas[removed].clauses, witness.row.env)).toBe(false);
    }
  });

  test("inconsistent premises make ¬φ redundant in the core", () => {
    const { dual } = dualOf(["A", "¬A", "B"], "C");
    expect(dual.valid).toBe(true);
    const core = dual.unsatCore;
    if (!core) throw new Error("Нет невыполнимого ядра.");
    expect(core.formulaIds).toEqual(["premise-0", "premise-1"]);
    expect(core.labels).toEqual(["P1", "P2"]);
    expect(core.kind).toBe("inconsistent-premises");
    for (const witness of core.witnesses) {
      const removed = core.indices.find((index) => dual.formulas[index].id === witness.formulaId);
      if (removed === undefined) throw new Error("Свидетель не найден в ядре.");
      expect(witness.values[removed]).toBe(false);
      for (const index of core.indices) {
        if (index !== removed) expect(witness.values[index]).toBe(true);
      }
    }
  });

  test("tautological conclusion leaves only ¬φ in the dual core", () => {
    const { dual } = dualOf(["A"], "A ∨ ¬A");
    expect(dual.valid).toBe(true);
    expect(dual.tautology).toBe(true);
    const core = dual.unsatCore;
    if (!core) throw new Error("Нет невыполнимого ядра.");
    expect(core.formulaIds).toEqual(["negated-conclusion"]);
    expect(core.kind).toBe("tautology");
    expect(core.witnesses).toHaveLength(1);
    const witness = core.witnesses[0];
    expect(witness.formulaId).toBe("negated-conclusion");
    expect(witness.values[witness.values.length - 1]).toBe(false);
    expect(witness.row.conclusion).toBe(true);
  });

  test("minimal dual core agrees with every preset entailment", () => {
    for (const preset of PRESETS) {
      const premiseAsts = preset.premises.map((line) => Logic.parse(line));
      const conclusionAst = Logic.parse(preset.conclusion);
      const analysis = analyzeEntailment(premiseAsts, conclusionAst);
      const dual = analyzeDual(premiseAsts, conclusionAst, analysis);
      expect(dual.valid).toBe(analysis.holds);
      expect(dual.tautology).toBe(analysis.conclusionTautology);
      expect(dual.formulas).toHaveLength(premiseAsts.length + 1);
      if (analysis.holds) {
        expect(dual.satisfiable).toBe(false);
        expect(dual.minimalCountermodel).toBeNull();
        const core = dual.unsatCore;
        if (!core) throw new Error(`${preset.name}: нет ядра двойственного набора.`);
        expect(core.indices.length).toBeGreaterThan(0);
        for (const witness of core.witnesses) {
          const removed = core.indices.find((index) => dual.formulas[index].id === witness.formulaId);
          if (removed === undefined) throw new Error(`${preset.name}: свидетель не в ядре.`);
          expect(witness.values[removed]).toBe(false);
          for (const index of core.indices) {
            if (index !== removed) expect(witness.values[index]).toBe(true);
          }
        }
      } else {
        expect(dual.satisfiable).toBe(true);
        expect(dual.unsatCore).toBeNull();
        expect(dual.minimalCountermodel?.bits).toEqual(analysis.minimal?.bits);
        expect(dual.minimalCountermodelGroup.map((item) => item.bits)).toEqual(
          analysis.minimalGroup.map((item) => item.bits),
        );
        for (const item of dual.minimalCountermodelGroup) {
          expect(item.values.every(Boolean)).toBe(true);
        }
      }
    }
  });
});

describe("dual view with empty premises and minimal countermodels", () => {
  test("empty premise set turns validity into unsat of a single ¬φ", () => {
    const { analysis, dual } = dualOf([], "A ∨ ¬A");
    expect(analysis.holds).toBe(true);
    expect(analysis.core).toEqual([]);
    expect(dual.emptyPremises).toBe(true);
    expect(dual.formulas).toHaveLength(1);
    expect(dual.formulas[0].label).toBe("¬φ");
    expect(dual.formulas[0].role).toBe("negated-conclusion");
    expect(dual.formulas[0].cnfText).toBe("A ∧ ¬A");
    expect(dual.valid).toBe(true);
    expect(dual.tautology).toBe(true);
    expect(dual.satisfiable).toBe(false);
    expect(dual.minimalCountermodel).toBeNull();
    expect(dual.unsatCore?.formulaIds).toEqual(["negated-conclusion"]);
    expect(dual.unsatCore?.kind).toBe("tautology");
  });

  test("empty premise set with a countermodel yields a minimal dual model", () => {
    const { analysis, dual } = dualOf([], "A → B");
    expect(analysis.holds).toBe(false);
    expect(dual.emptyPremises).toBe(true);
    expect(dual.valid).toBe(false);
    expect(dual.satisfiable).toBe(true);
    expect(dual.unsatCore).toBeNull();
    expect(dual.minimalCountermodel?.bits).toEqual([1, 0]);
    expect(dual.minimalCountermodel?.weight).toBe(1);
    expect(dual.minimalCountermodel?.values).toEqual([true]);
    expect(dual.minimalCountermodelGroup.map((item) => item.bits)).toEqual([[1, 0]]);
  });

  test("constant validity and contradiction use the empty dual row", () => {
    const valid = dualOf([], "1");
    expect(valid.dual.valid).toBe(true);
    expect(valid.dual.formulas[0].cnfText).toBe("⊥");
    expect(valid.dual.unsatCore?.witnesses[0].bits).toEqual([]);

    const invalid = dualOf([], "0");
    expect(invalid.dual.satisfiable).toBe(true);
    expect(invalid.dual.minimalCountermodel?.bits).toEqual([]);
    expect(invalid.dual.minimalCountermodel?.weight).toBe(0);
    expect(invalid.dual.minimalCountermodel?.values).toEqual([true]);
  });

  test("invalid argument shows a minimal countermodel of Γ ∪ {¬φ}", () => {
    const { analysis, dual } = dualOf(["A → B", "B"], "A");
    expect(dual.valid).toBe(false);
    expect(dual.satisfiable).toBe(true);
    expect(dual.unsatCore).toBeNull();
    expect(dual.minimalCountermodel?.bits).toEqual([0, 1]);
    expect(dual.minimalCountermodel?.weight).toBe(1);
    expect(dual.minimalCountermodel?.values).toEqual([true, true, true]);
    expect(dual.minimalCountermodel?.bits).toEqual(analysis.minimal?.bits);
    expect(dual.minimalCountermodelGroup.map((item) => item.bits)).toEqual([[0, 1]]);

    const tie = dualOf(["1"], "A ↔ B");
    expect(tie.dual.minimalCountermodelGroup.map((item) => item.bits)).toEqual([
      [0, 1],
      [1, 0],
    ]);
  });
});

describe("variable limit", () => {
  const names = (count: number) => Array.from({ length: count }, (_, index) => String.fromCharCode(65 + index));

  test("rejects formulas above the cap with a clear error instead of enumerating", () => {
    const vars = names(MAX_ENTAILMENT_VARS + 1);
    const premiseAsts = [Logic.parse(vars.slice(0, 4).join(" ∧ "))];
    const conclusionAst = Logic.parse(vars.slice(4).join(" ∨ "));
    const error = entailmentVarLimitError(premiseAsts, conclusionAst);
    expect(error).toContain(String(MAX_ENTAILMENT_VARS + 1));
    expect(error).toContain(String(MAX_ENTAILMENT_VARS));
    expect(() => analyzeEntailment(premiseAsts, conclusionAst)).toThrow(/Слишком много переменных/);
  });

  test("accepts formulas at the cap", () => {
    const ast = Logic.parse(names(MAX_ENTAILMENT_VARS).join(" ∧ "));
    expect(entailmentVarLimitError([ast], ast)).toBeNull();
  });
});
