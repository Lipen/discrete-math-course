/* Clause/variable inspection links CNF pieces to decoded objects with concrete witnesses. */

import { describe, expect, test } from "bun:test";
import { dfaPresets, encodeDfa } from "../src/domain/encoding/automaton";
import { circuitPresets, encodeCircuit } from "../src/domain/encoding/circuit";
import { type Formula, solve } from "../src/domain/encoding/cnf";
import { colorPresets, encodeColoring } from "../src/domain/encoding/color";
import { encodeFormula, formulaPresets } from "../src/domain/encoding/formula";
import { encodeGraph, graphPresets } from "../src/domain/encoding/graph";
import { edgeKey } from "../src/domain/encoding/graph-utils";
import { encodeHamilton, hamiltonPresets } from "../src/domain/encoding/hamilton";
import {
  describeClause,
  describeVariable,
  hasHighlights,
  type InspectionContext,
} from "../src/domain/encoding/inspect";
import { encodeTree, treePresets } from "../src/domain/encoding/tree";
import type { Built, EncodingPreset } from "../src/domain/encoding/types";

function solveCase<I, W>(input: I, encode: (input: I) => Built<W>) {
  const built = encode(input);
  const result = solve(built.formula);
  expect(result.stats.limitHit).toBe(false);
  const witness = result.model ? built.decode(result.model) : null;
  if (result.model) expect(witness).not.toBeNull();
  return { built, model: result.model, witness };
}

function presetInput<T>(presets: EncodingPreset<T>[], id: string): T {
  const preset = presets.find((item) => item.id === id);
  if (!preset) throw new Error(`нет пресета ${id}`);
  return preset.input;
}

function assertCoverage(ctx: InspectionContext): void {
  const { formula } = ctx;
  expect(formula.clauses.length).toBeGreaterThan(0);
  for (let index = 0; index < formula.clauses.length; index++) {
    const info = describeClause(ctx, index);
    expect(info).not.toBeNull();
    if (!info) continue;
    expect(info.kind).toBe("clause");
    expect(info.clauseIndex).toBe(index);
    expect(info.groupKey).toBe(formula.clauses[index].group);
    expect(info.title.length).toBeGreaterThan(0);
    expect(info.semantic.length).toBeGreaterThan(0);
    expect(info.tex.length).toBeGreaterThan(0);
    expect(info.literals.length).toBe(formula.clauses[index].lits.length);
    expect(hasHighlights(info.highlights)).toBe(true);
    if (ctx.model) expect(info.satisfied).toBe(true);
    else expect(info.satisfied).toBeNull();
  }
  for (const variable of formula.vars) {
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
      expect(formula.clauses[clauseIndex].lits.some((lit) => Math.abs(lit) === variable.id)).toBe(true);
    }
  }
}

function nonempty<T>(items: T[] | undefined): T[] {
  if (!items || items.length === 0) throw new Error("ожидаемый список отсутствует в разборе");
  return items;
}

describe("inspection coverage", () => {
  test("every clause and variable of every preset maps to an object part", () => {
    for (const preset of colorPresets) {
      const { built, model, witness } = solveCase(preset.input, encodeColoring);
      const ctx: InspectionContext = {
        kind: "color",
        formula: built.formula,
        input: preset.input,
        witness,
        model,
      };
      assertCoverage(ctx);
    }
    for (const preset of hamiltonPresets) {
      const { built, model, witness } = solveCase(preset.input, encodeHamilton);
      const ctx: InspectionContext = {
        kind: "hamilton",
        formula: built.formula,
        input: preset.input,
        witness,
        model,
      };
      assertCoverage(ctx);
    }
    for (const preset of dfaPresets) {
      const { built, model, witness } = solveCase(preset.input, encodeDfa);
      const ctx: InspectionContext = {
        kind: "automaton",
        formula: built.formula,
        input: preset.input,
        witness,
        model,
      };
      assertCoverage(ctx);
    }
    for (const preset of treePresets) {
      const { built, model, witness } = solveCase(preset.input, encodeTree);
      const ctx: InspectionContext = {
        kind: "tree",
        formula: built.formula,
        input: preset.input,
        witness,
        model,
      };
      assertCoverage(ctx);
    }
    for (const preset of circuitPresets) {
      const { built, model, witness } = solveCase(preset.input, encodeCircuit);
      const ctx: InspectionContext = {
        kind: "circuit",
        formula: built.formula,
        input: preset.input,
        witness,
        model,
      };
      assertCoverage(ctx);
    }
    for (const preset of formulaPresets) {
      const { built, model, witness } = solveCase(preset.input, encodeFormula);
      const ctx: InspectionContext = {
        kind: "formula",
        formula: built.formula,
        input: preset.input,
        witness,
        model,
      };
      assertCoverage(ctx);
    }
    for (const preset of graphPresets) {
      const { built, model, witness } = solveCase(preset.input, encodeGraph);
      const ctx: InspectionContext = {
        kind: "graph",
        formula: built.formula,
        input: preset.input,
        witness,
        model,
      };
      assertCoverage(ctx);
    }
  });
});

describe("witness links", () => {
  test("coloring clause highlights its edge, vertices and forbidden color", () => {
    const input = presetInput(colorPresets, "c5");
    const { built, model, witness } = solveCase(input, encodeColoring);
    if (!model || !witness) throw new Error("C5 k=3 должен быть SAT");
    const ctx: InspectionContext = {
      kind: "color",
      formula: built.formula,
      input,
      witness,
      model,
    };
    const edgeIndex = built.formula.clauses.findIndex((clause) => clause.group === "edge");
    const info = describeClause(ctx, edgeIndex);
    if (!info) throw new Error("клауза ребра не разобрана");
    expect(info.highlights.edges).toHaveLength(1);
    expect(info.highlights.vertices).toHaveLength(2);
    const [u, v] = nonempty(info.highlights.edges)[0];
    expect([u, v].sort()).toEqual([...nonempty(info.highlights.vertices)].sort());
    expect(witness.colors[u]).not.toBe(witness.colors[v]);
    const color = info.highlights.color;
    expect(color).toBeDefined();
    expect(witness.colors[u] === color && witness.colors[v] === color).toBe(false);
    expect(info.facts.some((fact) => fact.label === "Цвета в объекте")).toBe(true);

    const atLeastIndex = built.formula.clauses.findIndex(
      (clause) => clause.group === "vertex" && clause.lits.length === input.k,
    );
    const atLeast = describeClause(ctx, atLeastIndex);
    if (!atLeast) throw new Error("клауза «хотя бы один цвет» не разобрана");
    expect(atLeast.highlights.vertices).toHaveLength(1);
    const vertex = nonempty(atLeast.highlights.vertices)[0];
    expect(atLeast.highlights.color).toBe(witness.colors[vertex]);
    expect(atLeast.semantic).toContain("хотя бы один");

    const atMostIndex = built.formula.clauses.findIndex(
      (clause) => clause.group === "vertex" && clause.lits.length === 2 && clause.lits.every((lit) => lit < 0),
    );
    const atMost = describeClause(ctx, atMostIndex);
    if (!atMost) throw new Error("клауза «не два цвета» не разобрана");
    expect(atMost.semantic).toContain("не может");
    expect(atMost.highlights.vertices).toHaveLength(1);

    const variableId = atLeast.variables[0].id;
    const variableInfo = describeVariable(ctx, variableId);
    if (!variableInfo) throw new Error("переменная цвета не разобрана");
    expect(variableInfo.highlights.vertices).toHaveLength(1);
    expect(variableInfo.highlights.color).toBeGreaterThanOrEqual(0);
    expect(variableInfo.relatedClauses.length).toBeGreaterThan(0);
    expect(variableInfo.facts.some((fact) => fact.label === "В модели")).toBe(true);
  });

  test("Hamiltonian clause highlights positions of the decoded cycle", () => {
    const input = presetInput(hamiltonPresets, "c6");
    const { built, model, witness } = solveCase(input, encodeHamilton);
    if (!model || !witness) throw new Error("C6 должен быть SAT");
    const ctx: InspectionContext = {
      kind: "hamilton",
      formula: built.formula,
      input,
      witness,
      model,
    };
    const present = new Set(input.edges.map(([u, v]) => edgeKey(u, v)));
    const adjacentIndex = built.formula.clauses.findIndex((clause) => clause.group === "adjacent");
    const adjacent = describeClause(ctx, adjacentIndex);
    if (!adjacent) throw new Error("клауза смежности не разобрана");
    expect(adjacent.highlights.vertices).toHaveLength(2);
    expect(adjacent.highlights.positions).toHaveLength(2);
    const [u, v] = nonempty(adjacent.highlights.vertices);
    expect(present.has(edgeKey(u, v))).toBe(false);
    expect(adjacent.semantic).toContain("нет ребра");
    const [from, to] = nonempty(adjacent.highlights.positions);
    expect(present.has(edgeKey(witness.order[from], witness.order[to]))).toBe(true);

    const anchorIndex = built.formula.clauses.findIndex((clause) => clause.group === "anchor");
    const anchor = describeClause(ctx, anchorIndex);
    if (!anchor) throw new Error("якорь не разобран");
    expect(anchor.highlights.positions).toEqual([0]);
    expect(witness.order[0]).toBe(0);

    const placeIndex = built.formula.clauses.findIndex(
      (clause) => clause.group === "place" && clause.lits.every((lit) => lit > 0),
    );
    const place = describeClause(ctx, placeIndex);
    if (!place) throw new Error("клауза места не разобрана");
    expect(place.highlights.vertices).toHaveLength(1);
    expect(witness.order).toContain(nonempty(place.highlights.vertices)[0]);

    const chosen = built.formula.vars.find((variable) => /^v\d+p\d+$/.test(variable.name) && model[variable.id] === 1);
    if (!chosen) throw new Error("нет выбранной позиции");
    const variableInfo = describeVariable(ctx, chosen.id);
    if (!variableInfo) throw new Error("переменная позиции не разобрана");
    const position = nonempty(variableInfo.highlights.positions)[0];
    const vertex = nonempty(variableInfo.highlights.vertices)[0];
    expect(witness.order[position]).toBe(vertex);
    expect(variableInfo.facts.some((fact) => fact.label === "Место в объекте")).toBe(true);
  });

  test("automaton step and accept clauses point to transitions and trace endings", () => {
    const input = presetInput(dfaPresets, "even-a");
    const { built, model, witness } = solveCase(input, encodeDfa);
    if (!model || !witness) throw new Error("even-a должен быть SAT");
    const ctx: InspectionContext = {
      kind: "automaton",
      formula: built.formula,
      input,
      witness,
      model,
    };
    const stepIndex = built.formula.clauses.findIndex((clause) => clause.group === "step");
    const step = describeClause(ctx, stepIndex);
    if (!step) throw new Error("шаг не разобран");
    expect(step.highlights.transitions).toHaveLength(1);
    const transition = nonempty(step.highlights.transitions)[0];
    expect(step.highlights.states).toEqual([transition.q, transition.p]);
    expect(step.highlights.words).toHaveLength(1);
    expect(step.semantic).toContain("обязано попасть");
    expect(input.words[nonempty(step.highlights.words)[0]]).toBeDefined();

    const acceptIndex = built.formula.clauses.findIndex((clause) => clause.group === "accept");
    const accept = describeClause(ctx, acceptIndex);
    if (!accept) throw new Error("финал не разобран");
    const wordIndex = nonempty(accept.highlights.words)[0];
    const trace = witness.traces[wordIndex];
    expect(trace).toBeDefined();
    expect(accept.highlights.states).toHaveLength(1);
    expect(accept.semantic).toContain("словарь требует");

    const chosen = built.formula.vars.find(
      (variable) => /^t\d+[ab]\d+$/.test(variable.name) && model[variable.id] === 1,
    );
    if (!chosen) throw new Error("нет выбранного перехода");
    const variableInfo = describeVariable(ctx, chosen.id);
    if (!variableInfo) throw new Error("переменная перехода не разобрана");
    const chosenTransition = nonempty(variableInfo.highlights.transitions)[0];
    expect(witness.next[chosenTransition.q][chosenTransition.c]).toBe(chosenTransition.p);
    expect(variableInfo.facts.some((fact) => fact.label === "Переход в объекте")).toBe(true);
  });

  test("tree clauses highlight leaves and follow the witness path", () => {
    const input = presetInput(treePresets, "majority");
    const { built, model, witness } = solveCase(input, encodeTree);
    if (!model || !witness) throw new Error("majority должен быть SAT");
    const ctx: InspectionContext = {
      kind: "tree",
      formula: built.formula,
      input,
      witness,
      model,
    };
    const leafIndex = built.formula.clauses.findIndex((clause) => clause.group === "leaf");
    const leafInfo = describeClause(ctx, leafIndex);
    if (!leafInfo) throw new Error("лист не разобран");
    expect(leafInfo.highlights.rows).toHaveLength(1);
    expect(leafInfo.highlights.treeNodes).toHaveLength(1);
    const row = nonempty(leafInfo.highlights.rows)[0];
    const leaf = nonempty(leafInfo.highlights.treeNodes)[0];
    let node = 0;
    while (node < witness.leavesFrom) {
      const variable = witness.tests[node];
      node = ((row >> (2 - variable)) & 1) === 0 ? 2 * node + 1 : 2 * node + 2;
    }
    expect(node).toBe(leaf);
    expect(witness.labels[leaf]).toBe(input.f[row]);

    const stepIndex = built.formula.clauses.findIndex(
      (clause) =>
        clause.group === "path" &&
        clause.lits.length === 3 &&
        clause.lits.some((lit) => /^d\d+v\d+$/.test(built.formula.vars[Math.abs(lit) - 1].name)),
    );
    const step = describeClause(ctx, stepIndex);
    if (!step) throw new Error("шаг спуска не разобран");
    expect(step.highlights.treeNodes).toHaveLength(2);
    expect(step.highlights.rows).toHaveLength(1);
    const [a, b] = nonempty(step.highlights.treeNodes);
    expect(a * 2 + 1 === b || a * 2 + 2 === b || b * 2 + 1 === a || b * 2 + 2 === a).toBe(true);
    expect(step.semantic).toContain("обязан перейти");

    const rootIndex = built.formula.clauses.findIndex((clause) => clause.group === "root");
    const root = describeClause(ctx, rootIndex);
    if (!root) throw new Error("корень не разобран");
    expect(root.highlights.treeNodes).toEqual([0]);
    expect(root.highlights.rows).toHaveLength(1);

    const reach = built.formula.vars.find((variable) => /^r\d+_0$/.test(variable.name));
    if (!reach) throw new Error("нет переменной корня");
    const variableInfo = describeVariable(ctx, reach.id);
    if (!variableInfo) throw new Error("переменная достижимости не разобрана");
    expect(variableInfo.highlights.treeNodes).toEqual([0]);
    expect(variableInfo.facts.some((fact) => fact.label === "Путь в объекте")).toBe(true);
  });

  test("circuit clauses highlight gates and truth-table rows", () => {
    const input = presetInput(circuitPresets, "parity");
    const { built, model, witness } = solveCase(input, encodeCircuit);
    if (!model || !witness) throw new Error("parity должна быть SAT");
    const ctx: InspectionContext = {
      kind: "circuit",
      formula: built.formula,
      input,
      witness,
      model,
    };
    const outputIndex = built.formula.clauses.findIndex((clause) => clause.group === "output");
    const output = describeClause(ctx, outputIndex);
    if (!output) throw new Error("выход не разобран");
    expect(output.highlights.rows).toHaveLength(1);
    expect(output.highlights.gates).toEqual([witness.output - 3]);
    const outputRow = nonempty(output.highlights.rows)[0];
    expect(witness.values[witness.output][outputRow]).toBe(input.f[outputRow] === 1);
    expect(output.semantic).toContain("обязан равняться");

    const typeIndex = built.formula.clauses.findIndex(
      (clause) => clause.group === "type" && clause.lits.length === 4 && clause.lits.every((lit) => lit > 0),
    );
    const typeClause = describeClause(ctx, typeIndex);
    if (!typeClause) throw new Error("тип вентиля не разобран");
    expect(typeClause.highlights.gates).toHaveLength(1);
    const gate = nonempty(typeClause.highlights.gates)[0];
    expect(
      typeClause.facts.some((fact) => fact.label === "Тип в объекте" && fact.value.includes(witness.gates[gate].type)),
    ).toBe(true);

    const selectorIndex = built.formula.clauses.findIndex(
      (clause) =>
        clause.group === "eval" &&
        clause.lits.some((lit) => /^[ab]\d+w\d+$/.test(built.formula.vars[Math.abs(lit) - 1].name)),
    );
    const selector = describeClause(ctx, selectorIndex);
    if (!selector) throw new Error("выбор входа не разобран");
    expect(selector.highlights.rows).toHaveLength(1);
    expect(nonempty(selector.highlights.gates).length).toBeGreaterThan(0);
    expect(selector.semantic).toContain("вход");
    expect(selector.facts.some((fact) => fact.label === "В объекте")).toBe(true);

    const usageIndex = built.formula.clauses.findIndex(
      (clause) => clause.group === "usage" && clause.lits.every((lit) => lit > 0),
    );
    const usage = describeClause(ctx, usageIndex);
    if (!usage) throw new Error("использование вентиля не разобрано");
    expect(usage.highlights.gates).toContain(0);
    expect(usage.semantic).toContain("обязан читаться");
    expect(usage.facts.some((fact) => fact.label === "Читатели в объекте" && fact.kind === "ok")).toBe(true);

    const chosenType = built.formula.vars.find(
      (variable) => /^g\d+(AND|OR|XOR|NOT)$/.test(variable.name) && model[variable.id] === 1,
    );
    if (!chosenType) throw new Error("нет выбранного типа вентиля");
    const variableInfo = describeVariable(ctx, chosenType.id);
    if (!variableInfo) throw new Error("переменная типа не разобрана");
    expect(variableInfo.highlights.gates).toHaveLength(1);
    expect(variableInfo.facts.some((fact) => fact.label === "Тип в объекте")).toBe(true);
  });

  test("graph degree and triangle clauses highlight the constrained vertices and edges", () => {
    const input = presetInput(graphPresets, "c5");
    const { built, model, witness } = solveCase(input, encodeGraph);
    if (!model || !witness) throw new Error("C5 по степеням должен быть SAT");
    const ctx: InspectionContext = {
      kind: "graph",
      formula: built.formula,
      input,
      witness,
      model,
    };
    const atMostIndex = built.formula.clauses.findIndex(
      (clause) => clause.group === "degree" && clause.lits.length > 0 && clause.lits.every((lit) => lit < 0),
    );
    const atMost = describeClause(ctx, atMostIndex);
    if (!atMost) throw new Error("верхняя оценка степени не разобрана");
    expect(atMost.highlights.vertices).toHaveLength(1);
    const vertex = nonempty(atMost.highlights.vertices)[0];
    expect(witness.degrees[vertex]).toBe(input.degrees[vertex]);
    expect(nonempty(atMost.highlights.edges).length).toBeGreaterThan(0);
    expect(atMost.semantic).toContain("не больше");
    expect(atMost.facts.some((fact) => fact.label === "Степени в объекте")).toBe(true);

    const atLeastIndex = built.formula.clauses.findIndex(
      (clause) => clause.group === "degree" && clause.lits.length > 0 && clause.lits.every((lit) => lit > 0),
    );
    const atLeast = describeClause(ctx, atLeastIndex);
    if (!atLeast) throw new Error("нижняя оценка степени не разобрана");
    expect(atLeast.highlights.vertices).toHaveLength(1);
    expect(witness.degrees[nonempty(atLeast.highlights.vertices)[0]]).toBe(
      input.degrees[nonempty(atLeast.highlights.vertices)[0]],
    );
    expect(atLeast.semantic).toContain("не меньше");
    expect(atLeast.facts.some((fact) => fact.label === "В подмножестве есть" && fact.kind === "ok")).toBe(true);

    const triangleIndex = built.formula.clauses.findIndex((clause) => clause.group === "triangle");
    const triangle = describeClause(ctx, triangleIndex);
    if (!triangle) throw new Error("запрет треугольника не разобран");
    expect(triangle.highlights.vertices).toHaveLength(3);
    expect(triangle.highlights.triangles).toHaveLength(1);
    expect(nonempty(triangle.highlights.triangles)[0]).toEqual(nonempty(triangle.highlights.vertices));
    expect(triangle.semantic).toContain("запрещён");
    const [a, b, c] = nonempty(triangle.highlights.vertices);
    const allPresent = witness.adjacency[a][b] && witness.adjacency[a][c] && witness.adjacency[b][c];
    expect(allPresent).toBe(false);
    expect(triangle.facts.some((fact) => fact.label === "Рёбра в объекте" && fact.kind === "ok")).toBe(true);

    const presentEdge = built.formula.vars.find(
      (variable) => /^e\d\d$/.test(variable.name) && model[variable.id] === 1,
    );
    if (!presentEdge) throw new Error("нет ребра в модели");
    const edgeInfo = describeVariable(ctx, presentEdge.id);
    if (!edgeInfo) throw new Error("переменная ребра не разобрана");
    const [u, v] = nonempty(edgeInfo.highlights.edges)[0];
    expect(witness.adjacency[u][v]).toBe(true);
    expect(edgeInfo.facts.some((fact) => fact.label === "Ребро в объекте" && fact.kind === "ok")).toBe(true);

    const k4 = presetInput(graphPresets, "k4");
    const unsatCase = solveCase(k4, encodeGraph);
    expect(unsatCase.witness).toBeNull();
    const k4ctx: InspectionContext = {
      kind: "graph",
      formula: unsatCase.built.formula,
      input: k4,
      witness: unsatCase.witness,
      model: unsatCase.model,
    };
    const requiredEdge = unsatCase.built.formula.clauses.findIndex(
      (clause) => clause.group === "degree" && clause.lits.length === 1 && clause.lits[0] > 0,
    );
    const required = describeClause(k4ctx, requiredEdge);
    if (!required) throw new Error("обязательное ребро K4 не разобрано");
    expect(required.highlights.vertices).toHaveLength(2);
    expect(required.satisfied).toBeNull();
    expect(required.facts.some((fact) => fact.kind === "muted")).toBe(true);
  });
});

describe("unmapped pieces and UNSAT", () => {
  test("UNSAT preset keeps semantics and marks missing model", () => {
    const input = presetInput(colorPresets, "k4");
    const { built, model, witness } = solveCase(input, encodeColoring);
    expect(model).toBeNull();
    expect(witness).toBeNull();
    const ctx: InspectionContext = {
      kind: "color",
      formula: built.formula,
      input,
      witness,
      model,
    };
    const edgeIndex = built.formula.clauses.findIndex((clause) => clause.group === "edge");
    const info = describeClause(ctx, edgeIndex);
    if (!info) throw new Error("клауза ребра UNSAT не разобрана");
    expect(info.satisfied).toBeNull();
    expect(info.title).toContain("Ребро");
    expect(info.semantic).toContain("ребра");
    expect(info.highlights.edges).toHaveLength(1);
    expect(info.facts.some((fact) => fact.label === "Проверка")).toBe(true);

    const variableInfo = describeVariable(ctx, built.formula.vars[0].id);
    if (!variableInfo) throw new Error("переменная UNSAT не разобрана");
    expect(variableInfo.highlights.vertices).toHaveLength(1);
    expect(variableInfo.facts.some((fact) => fact.label === "В модели")).toBe(true);
  });

  test("unknown encodings fall back to the group description", () => {
    const formula: Formula = {
      vars: [{ id: 1, name: "z1", group: "test" }],
      clauses: [{ lits: [1], group: "test" }],
      groups: [{ key: "test", title: "Тест", rule: "Правило теста" }],
    };
    const ctx: InspectionContext = {
      kind: "color",
      formula,
      input: { n: 1, k: 1, edges: [] },
      witness: null,
      model: null,
    };
    const clause = describeClause(ctx, 0);
    expect(clause).not.toBeNull();
    expect(clause?.title).toBe("Тест");
    expect(clause?.semantic).toBe("Правило теста");
    expect(clause?.tex).toBe("z1");
    expect(clause?.highlights).toEqual({});
    const variable = describeVariable(ctx, 1);
    expect(variable?.title).toBe("z1");
    expect(variable?.semantic).toBe("Правило теста");
    expect(variable?.relatedClauses).toEqual([0]);
    expect(describeClause(ctx, 2)).toBeNull();
    expect(describeVariable(ctx, 2)).toBeNull();
  });
});

describe("formula tree inspection", () => {
  test("double-use clause explains both input slots", () => {
    const preset = formulaPresets[0];
    const { built, model, witness } = solveCase(preset.input, encodeFormula);
    const ctx: InspectionContext = {
      kind: "formula",
      formula: built.formula,
      input: preset.input,
      witness,
      model,
    };
    const matches = built.formula.clauses
      .map((_, index) => describeClause(ctx, index))
      .filter((info) => info?.title.includes("не на два входа"));
    expect(matches.length).toBeGreaterThan(0);
    for (const info of matches) expect(info?.semantic).toContain("входами a и b");
  });
});
