/* Miter equivalence: Tseitin clauses, differing-input witnesses and inspection links. */

import { describe, expect, test } from "bun:test";
import type { GateType } from "../src/domain/encoding/circuit";
import { solve, unsatisfiedClauses } from "../src/domain/encoding/cnf";
import {
  describeClause,
  describeVariable,
  hasHighlights,
  type InspectionContext,
} from "../src/domain/encoding/inspect";
import {
  encodeMiter,
  type MiterInput,
  type MiterWitness,
  miterCost,
  miterPresets,
  simulateMiter,
} from "../src/domain/encoding/miter";
import type { Built } from "../src/domain/encoding/types";

function solveCase(input: MiterInput): {
  built: Built<MiterWitness>;
  model: number[] | null;
  witness: MiterWitness | null;
} {
  const built = encodeMiter(input);
  const result = solve(built.formula);
  expect(result.stats.limitHit).toBe(false);
  if (!result.model) return { built, model: null, witness: null };
  expect(unsatisfiedClauses(built.formula, result.model)).toEqual([]);
  const witness = built.decode(result.model);
  expect(witness).not.toBeNull();
  return { built, model: result.model, witness };
}

function presetInput(id: string): (typeof miterPresets)[number]["input"] {
  const preset = miterPresets.find((item) => item.id === id);
  if (!preset) throw new Error(`нет пресета ${id}`);
  return preset.input;
}

describe("miter equivalence", () => {
  test("presets solve as declared and decode differing inputs", () => {
    expect(new Set(miterPresets.map((preset) => preset.id)).size).toBe(miterPresets.length);
    expect(miterPresets.some((preset) => preset.expect === "sat")).toBe(true);
    expect(miterPresets.some((preset) => preset.expect === "unsat")).toBe(true);
    for (const preset of miterPresets) {
      const { built, model, witness } = solveCase(preset.input);
      expect(model !== null).toBe(preset.expect === "sat");
      if (model) {
        expect(witness).not.toBeNull();
        if (witness) {
          const rows = simulateMiter(preset.input);
          const row = rows[witness.row];
          expect(row).toBeDefined();
          expect(row.differs).toBe(true);
          expect(witness.inputs).toEqual(row.inputs);
          expect(witness.leftOutputs).toEqual(row.leftOutputs);
          expect(witness.rightOutputs).toEqual(row.rightOutputs);
          expect(witness.leftOutputs).not.toEqual(witness.rightOutputs);
        }
      } else {
        expect(built.unsatReason()).toContain("эквивалентны");
        expect(simulateMiter(preset.input).every((row) => !row.differs)).toBe(true);
      }
      expect(miterCost(preset.input).totalClauses).toBe(built.formula.clauses.length);
      expect(miterCost(preset.input).variables).toBe(built.formula.vars.length);
    }
  });

  test("two-output half-adder miter compares pairs and builds an OR tree", () => {
    const input = presetInput("half-adder");
    expect(input.outputCount).toBe(2);
    const { built, model, witness } = solveCase(input);
    expect(model).toBeNull();
    expect(witness).toBeNull();
    const rows = simulateMiter(input);
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      expect(row.leftOutputs).toHaveLength(2);
      expect(row.rightOutputs).toEqual(row.leftOutputs);
      expect(row.differs).toBe(false);
    }
    const cost = miterCost(input);
    expect(cost.outputs).toBe(2);
    expect(cost.miterClauses).toBe(12);
    expect(cost.variables).toBe(2 + 2 + 5 + 3);
    expect(
      built.formula.vars.filter((variable) => /^d\d+$/.test(variable.name)).map((variable) => variable.name),
    ).toEqual(["d1", "d2"]);
    expect(built.formula.vars.some((variable) => variable.name === "m")).toBe(true);
    expect(built.formula.clauses.filter((clause) => clause.group === "assert")).toHaveLength(1);
  });

  test("multi-output miter finds a differing output pair", () => {
    const input: MiterInput = {
      n: 2,
      outputCount: 2,
      left: [
        { type: "XOR", a: 0, b: 1 },
        { type: "AND", a: 0, b: 1 },
      ],
      right: [
        { type: "XOR", a: 0, b: 1 },
        { type: "XOR", a: 0, b: 1 },
      ],
    };
    const { model, witness } = solveCase(input);
    expect(model).not.toBeNull();
    const row = witness ? simulateMiter(input)[witness.row] : null;
    expect(row?.differs).toBe(true);
    expect(witness?.leftOutputs).toEqual(row?.leftOutputs);
    expect(witness?.rightOutputs).toEqual(row?.rightOutputs);
    expect(witness?.leftOutputs).toHaveLength(2);
    expect(witness?.leftOutputs.some((value, index) => value !== witness?.rightOutputs[index])).toBe(true);
  });

  test("known examples find the expected differing input", () => {
    const orXor = solveCase(presetInput("or-vs-xor"));
    expect(orXor.model).not.toBeNull();
    expect(orXor.witness?.inputs).toEqual([1, 1]);

    const majority = solveCase(presetInput("majority-missing"));
    expect(majority.model).not.toBeNull();
    expect(majority.witness?.inputs).toEqual([0, 1, 1]);

    const demorgan = solveCase(presetInput("demorgan"));
    expect(demorgan.model).toBeNull();
    expect(demorgan.witness).toBeNull();

    const wrongCarry = solveCase(presetInput("half-adder-carry"));
    expect(wrongCarry.model).not.toBeNull();
    expect(wrongCarry.witness?.leftOutputs).toEqual([true, false]);
    expect(wrongCarry.witness?.rightOutputs).toEqual([true, true]);
  });

  test("each gate type encodes exactly its truth table", () => {
    const types: GateType[] = ["NOT", "AND", "OR", "XOR"];
    for (const type of types) {
      const input = {
        n: 2,
        left: [{ type, a: 0, b: 1 }],
        right: [{ type, a: 0, b: 1 }],
      };
      const formula = encodeMiter(input).formula;
      const x1 = formula.vars.find((variable) => variable.name === "x1");
      const x2 = formula.vars.find((variable) => variable.name === "x2");
      const gate = formula.vars.find((variable) => variable.name === "a1");
      expect(x1).toBeDefined();
      expect(x2).toBeDefined();
      expect(gate).toBeDefined();
      if (!x1 || !x2 || !gate) continue;
      const leftClauses = formula.clauses.filter((clause) => clause.group === "left");
      const expectedCount = type === "NOT" ? 2 : type === "XOR" ? 4 : 3;
      expect(leftClauses.length).toBe(expectedCount);
      for (let a = 0; a <= 1; a++) {
        for (let b = 0; b <= 1; b++) {
          for (let z = 0; z <= 1; z++) {
            const assignment = new Map<number, number>([
              [x1.id, a],
              [x2.id, b],
              [gate.id, z],
            ]);
            const satisfied = leftClauses.every((clause) =>
              clause.lits.some((lit) => assignment.get(Math.abs(lit)) === (lit > 0 ? 1 : 0)),
            );
            const result = type === "NOT" ? Number(a === 0) : type === "AND" ? a & b : type === "OR" ? a | b : a ^ b;
            expect(satisfied).toBe(z === result);
          }
        }
      }
    }
  });

  test("miter XOR and unit assertion are present and reject equal gates", () => {
    const input = {
      n: 2,
      left: [{ type: "OR" as const, a: 0, b: 1 }],
      right: [{ type: "OR" as const, a: 0, b: 1 }],
    };
    const formula = encodeMiter(input).formula;
    const miter = formula.vars.find((variable) => variable.name === "m");
    expect(miter).toBeDefined();
    if (!miter) return;
    expect(formula.clauses.filter((clause) => clause.group === "miter").length).toBe(4);
    expect(formula.clauses.filter((clause) => clause.group === "assert")).toEqual([
      { lits: [miter.id], group: "assert" },
    ]);
    expect(solve(formula).model).toBeNull();

    const differing = encodeMiter({
      n: 2,
      left: [{ type: "OR", a: 0, b: 1 }],
      right: [{ type: "XOR", a: 0, b: 1 }],
    });
    const result = solve(differing.formula);
    expect(result.model).not.toBeNull();
    if (!result.model) return;
    const witness = differing.decode(result.model);
    expect(witness?.inputs).toEqual([1, 1]);
  });

  test("cost is linear in gates and compared with the truth-table bound", () => {
    for (let gates = 1; gates <= 5; gates++) {
      const circuit = Array.from({ length: gates }, (_, index) => ({
        type: "AND" as const,
        a: index % 2,
        b: index % 2,
      }));
      const input = {
        n: 2,
        left: circuit,
        right: [{ type: "OR" as const, a: 0, b: 1 }],
      };
      const cost = miterCost(input);
      const built = encodeMiter(input);
      expect(cost.totalClauses).toBe(built.formula.clauses.length);
      expect(cost.variables).toBe(built.formula.vars.length);
      expect(cost.gateClauses).toBe(3 * gates + 3);
      expect(cost.totalClauses).toBe(5 + 3 * gates + 3);
      expect(cost.truthTableRows).toBe(4);
      expect(cost.truthTableClauses).toBe(4);
    }
    const small = miterCost({
      n: 2,
      left: [{ type: "OR", a: 0, b: 1 }],
      right: [{ type: "XOR", a: 0, b: 1 }],
    });
    const big = miterCost({
      n: 8,
      left: [{ type: "OR", a: 0, b: 1 }],
      right: [{ type: "XOR", a: 0, b: 1 }],
    });
    expect(small.totalClauses).toBe(12);
    expect(big.totalClauses).toBe(small.totalClauses);
    expect(big.truthTableRows).toBe(256);
    expect(big.truthTableClauses).toBe(256);
    expect(big.totalClauses).toBeLessThan(big.truthTableClauses);
    expect(small.totalClauses).toBeGreaterThan(small.truthTableClauses);
  });

  test("invalid gate references are explained", () => {
    expect(() =>
      encodeMiter({ n: 2, left: [{ type: "AND", a: 0, b: 2 }], right: [{ type: "OR", a: 0, b: 1 }] }),
    ).toThrow("недоступный вход");
    expect(() => encodeMiter({ n: 2, left: [], right: [{ type: "OR", a: 0, b: 1 }] })).toThrow(
      "нужен хотя бы один вентиль",
    );
  });
});

describe("miter inspection", () => {
  test("every clause and variable of every preset maps to a circuit part", () => {
    for (const preset of miterPresets) {
      const { built, model, witness } = solveCase(preset.input);
      const ctx: InspectionContext = {
        kind: "miter",
        formula: built.formula,
        input: preset.input,
        witness,
        model,
      };
      for (let index = 0; index < ctx.formula.clauses.length; index++) {
        const info = describeClause(ctx, index);
        expect(info).not.toBeNull();
        if (!info) continue;
        expect(info.kind).toBe("clause");
        expect(info.clauseIndex).toBe(index);
        expect(info.groupKey).toBe(ctx.formula.clauses[index].group);
        expect(info.title.length).toBeGreaterThan(0);
        expect(info.semantic.length).toBeGreaterThan(0);
        expect(info.tex.length).toBeGreaterThan(0);
        expect(info.literals.length).toBe(ctx.formula.clauses[index].lits.length);
        expect(hasHighlights(info.highlights)).toBe(true);
        if (ctx.model) expect(info.satisfied).toBe(true);
        else expect(info.satisfied).toBeNull();
      }
      for (const variable of ctx.formula.vars) {
        const info = describeVariable(ctx, variable.id);
        expect(info).not.toBeNull();
        if (!info) continue;
        expect(info.kind).toBe("variable");
        expect(info.variableId).toBe(variable.id);
        expect(info.groupKey).toBe(variable.group);
        expect(info.title.length).toBeGreaterThan(0);
        expect(info.semantic.length).toBeGreaterThan(0);
        expect(hasHighlights(info.highlights)).toBe(true);
        for (const clauseIndex of info.relatedClauses) {
          expect(ctx.formula.clauses[clauseIndex].lits.some((lit) => Math.abs(lit) === variable.id)).toBe(true);
        }
      }
    }
  });

  test("clauses highlight gates, miter and the differing row", () => {
    const input = presetInput("or-vs-xor");
    const { built, model, witness } = solveCase(input);
    if (!model || !witness) throw new Error("OR ≠ XOR должен быть SAT");
    const ctx: InspectionContext = {
      kind: "miter",
      formula: built.formula,
      input,
      witness,
      model,
    };

    const leftClauseIndex = built.formula.clauses.findIndex((clause) => clause.group === "left");
    const leftClause = describeClause(ctx, leftClauseIndex);
    if (!leftClause) throw new Error("клауза схемы A не разобрана");
    expect(leftClause.highlights.leftGates).toEqual([0]);
    expect(leftClause.semantic).toContain("Точный дизъюнкт Цейтина");
    expect(leftClause.facts.some((fact) => fact.label === "Различающий вход")).toBe(true);

    const rightClauseIndex = built.formula.clauses.findIndex((clause) => clause.group === "right");
    const rightClause = describeClause(ctx, rightClauseIndex);
    if (!rightClause) throw new Error("клауза схемы B не разобрана");
    expect(rightClause.highlights.rightGates).toEqual([0]);

    const miterClauseIndex = built.formula.clauses.findIndex((clause) => clause.group === "miter");
    const miterClause = describeClause(ctx, miterClauseIndex);
    if (!miterClause) throw new Error("клауза митера не разобрана");
    expect(miterClause.highlights.miter).toBe(true);
    expect(miterClause.highlights.leftGates).toEqual([0]);
    expect(miterClause.highlights.rightGates).toEqual([0]);

    const assertIndex = built.formula.clauses.findIndex((clause) => clause.group === "assert");
    const assertClause = describeClause(ctx, assertIndex);
    if (!assertClause) throw new Error("единичная клауза митера не разобрана");
    expect(assertClause.highlights.rows).toEqual([witness.row]);
    expect(assertClause.facts.some((fact) => fact.value.includes("x1 = 1") && fact.value.includes("x2 = 1"))).toBe(
      true,
    );
    expect(assertClause.semantic).toContain("эквивалентность");

    const miterVar = built.formula.vars.find((variable) => variable.name === "m");
    if (!miterVar) throw new Error("нет переменной m");
    const miterInfo = describeVariable(ctx, miterVar.id);
    if (!miterInfo) throw new Error("переменная m не разобрана");
    expect(miterInfo.highlights.miter).toBe(true);
    expect(miterInfo.facts.some((fact) => fact.label === "Выходы схем")).toBe(true);

    const inputVar = built.formula.vars.find((variable) => variable.name === "x1");
    if (!inputVar) throw new Error("нет переменной x1");
    const inputInfo = describeVariable(ctx, inputVar.id);
    if (!inputInfo) throw new Error("переменная x1 не разобрана");
    expect(inputInfo.highlights.inputWires).toEqual([0]);
  });

  test("equivalent UNSAT case keeps clause semantics without a model", () => {
    const input = presetInput("demorgan");
    const { built, model, witness } = solveCase(input);
    expect(model).toBeNull();
    expect(witness).toBeNull();
    const ctx: InspectionContext = {
      kind: "miter",
      formula: built.formula,
      input,
      witness: null,
      model: null,
    };
    const assertIndex = built.formula.clauses.findIndex((clause) => clause.group === "assert");
    const info = describeClause(ctx, assertIndex);
    expect(info).not.toBeNull();
    expect(info?.satisfied).toBeNull();
    expect(info?.highlights.miter).toBe(true);
    expect(info?.highlights.rows).toBeUndefined();
    expect(info?.facts.some((fact) => fact.label === "Проверка")).toBe(true);
  });
});
