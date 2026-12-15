/* Semantics lab: minimal counterexample certificate, premise core, and probe comparison. */

import { describe, expect, test } from "bun:test";
import * as Logic from "../src/domain/logic";
import {
  analyzeEntailment,
  bitsEqual,
  bitWeight,
  defaultProbeBits,
  type EntailmentAnalysis,
  inspectProbe,
  PRESETS,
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
