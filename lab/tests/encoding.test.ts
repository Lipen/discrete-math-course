/* Encoders: every preset solves as declared, and every witness checks out. */

import { describe, expect, test } from "bun:test";
import { dfaPresets, encodeDfa } from "../src/domain/encoding/automaton";
import { circuitPresets, encodeCircuit } from "../src/domain/encoding/circuit";
import { type Formula, solve, unsatisfiedClauses } from "../src/domain/encoding/cnf";
import { colorPresets, encodeColoring } from "../src/domain/encoding/color";
import { encodeGraph, graphPresets } from "../src/domain/encoding/graph";
import { encodeHamilton, hamiltonPresets } from "../src/domain/encoding/hamilton";
import { petersenEdges } from "../src/domain/encoding/petersen";
import { encodeTree, treePresets } from "../src/domain/encoding/tree";
import type { Built, EncodingPreset } from "../src/domain/encoding/types";

function checkBuilt<T>(built: Built<T>, expectSat: boolean): T | null {
  const result = solve(built.formula);
  expect(result.stats.limitHit).toBe(false);
  expect(result.model !== null).toBe(expectSat);
  if (!result.model) return null;
  expect(unsatisfiedClauses(built.formula, result.model)).toEqual([]);
  const witness = built.decode(result.model);
  expect(witness).not.toBeNull();
  return witness;
}

function checkPresets<T>(presets: EncodingPreset<T>[], encode: (input: T) => Built<unknown>): void {
  for (const preset of presets) {
    const built = encode(preset.input);
    checkBuilt(built, preset.expect === "sat");
  }
}

describe("DPLL", () => {
  test("matches brute force on small random formulas", () => {
    let seed = 20261208;
    const random = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let round = 0; round < 40; round++) {
      const n = 2 + Math.floor(random() * 5);
      const m = 1 + Math.floor(random() * 12);
      const clauses: Formula["clauses"] = [];
      for (let index = 0; index < m; index++) {
        const length = 1 + Math.floor(random() * Math.min(3, n));
        const clause: number[] = [];
        while (clause.length < length) {
          const variable = 1 + Math.floor(random() * n);
          if (clause.some((lit) => Math.abs(lit) === variable)) continue;
          clause.push(random() < 0.5 ? -variable : variable);
        }
        clauses.push({ lits: clause, group: "test" });
      }
      const formula: Formula = {
        vars: Array.from({ length: n }, (_, index) => ({ id: index + 1, name: `x${index + 1}`, group: "test" })),
        clauses,
        groups: [{ key: "test", title: "test", rule: "test" }],
      };
      let brute = false;
      for (let mask = 0; mask < 1 << n && !brute; mask++) {
        brute = clauses.every((clause) =>
          clause.lits.some((lit) => ((mask >> (Math.abs(lit) - 1)) & 1) === (lit > 0 ? 1 : 0)),
        );
      }
      expect(solve(formula).model !== null).toBe(brute);
    }
  });
});

describe("colouring", () => {
  test("presets solve as declared", () => {
    checkPresets(colorPresets, (input) => encodeColoring(input));
  });

  test("Petersen is not two-colourable", () => {
    const built = encodeColoring({ n: 10, k: 2, edges: petersenEdges });
    expect(built.unsatReason()).toContain("Нечётный цикл");
  });

  test("budget changes the answer", () => {
    const c5 = colorPresets.find((item) => item.id === "c5");
    const wheel = colorPresets.find((item) => item.id === "wheel");
    const k4 = colorPresets.find((item) => item.id === "k4");
    const k5 = colorPresets.find((item) => item.id === "k5");
    if (!c5 || !wheel || !k4 || !k5) throw new Error("нет пресета");
    expect(solve(encodeColoring({ ...c5.input, k: 2 }).formula).model).toBeNull();
    expect(solve(encodeColoring({ ...c5.input, k: 3 }).formula).model).not.toBeNull();
    expect(solve(encodeColoring({ ...wheel.input, k: 3 }).formula).model).toBeNull();
    expect(solve(encodeColoring({ ...wheel.input, k: 4 }).formula).model).not.toBeNull();
    expect(solve(encodeColoring({ ...k4.input, k: 4 }).formula).model).not.toBeNull();
    expect(solve(encodeColoring({ ...k5.input, k: 5 }).formula).model).not.toBeNull();
  });

  test("odd cycle and clique are named", () => {
    const odd = encodeColoring({
      n: 5,
      k: 2,
      edges: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 0],
      ],
    });
    expect(odd.unsatReason()).toContain("Нечётный цикл");
    const k4 = encodeColoring({
      n: 4,
      k: 3,
      edges: [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 2],
        [1, 3],
        [2, 3],
      ],
    });
    expect(k4.unsatReason()).toContain("K4");
  });
});

describe("Hamiltonian cycle", () => {
  test("presets solve as declared", () => {
    checkPresets(hamiltonPresets, (input) => encodeHamilton(input));
  });

  test("Petersen is non-Hamiltonian without a simple certificate", () => {
    const built = encodeHamilton({ n: 10, edges: petersenEdges });
    expect(solve(built.formula).model).toBeNull();
    expect(built.unsatReason()).toBeNull();
  });

  test("bridge and degree are named", () => {
    const bridge = encodeHamilton({
      n: 6,
      edges: [
        [0, 1],
        [1, 2],
        [2, 0],
        [3, 4],
        [4, 5],
        [5, 3],
        [2, 3],
      ],
    });
    expect(bridge.unsatReason()).toContain("Мост");
    const star = encodeHamilton({
      n: 6,
      edges: [
        [0, 1],
        [0, 2],
        [0, 3],
        [0, 4],
        [0, 5],
      ],
    });
    expect(star.unsatReason()).toContain("степень");
  });
});

describe("DFA synthesis", () => {
  test("presets solve as declared", () => {
    checkPresets(dfaPresets, (input) => encodeDfa(input));
  });

  test("budget changes the answer", () => {
    const endsAb = dfaPresets.find((item) => item.id === "ends-ab");
    const endsAab = dfaPresets.find((item) => item.id === "ends-aab");
    if (!endsAb || !endsAab) throw new Error("нет пресета");
    expect(solve(encodeDfa({ ...endsAb.input, k: 2 }).formula).model).toBeNull();
    expect(solve(encodeDfa({ ...endsAab.input, k: 3 }).formula).model).toBeNull();
  });

  test("a contradictory dictionary is explained", () => {
    const built = encodeDfa({
      k: 2,
      words: [
        { text: "a", accept: true },
        { text: "a", accept: false },
      ],
    });
    expect(built.unsatReason()).toContain("и как принятое, и как отвергнутое");
  });
});

describe("decision tree", () => {
  test("presets solve as declared", () => {
    checkPresets(treePresets, (input) => encodeTree(input));
  });

  test("budget changes the answer", () => {
    const parity = treePresets.find((item) => item.id === "parity");
    const majority = treePresets.find((item) => item.id === "majority");
    const and3 = treePresets.find((item) => item.id === "and3");
    if (!parity || !majority || !and3) throw new Error("нет пресета");
    const parity2 = encodeTree({ ...parity.input, depth: 2 });
    expect(solve(parity2.formula).model).toBeNull();
    const parityReason = parity2.unsatReason();
    expect(parityReason).toContain("Дерево глубины 2 невозможно");
    expect(parityReason).toContain("Постоянных подкубов нет");

    const majority2 = encodeTree({ ...majority.input, depth: 2 });
    expect(solve(majority2.formula).model).toBeNull();
    const majorityReason = majority2.unsatReason();
    expect(majorityReason).toContain("Дерево глубины 2 невозможно");
    expect(majorityReason).toContain("x1=0");
    expect(majorityReason).toContain("x2=1");

    const and3_2 = encodeTree({ ...and3.input, depth: 2 });
    expect(solve(and3_2.formula).model).toBeNull();
    const and3Reason = and3_2.unsatReason();
    expect(and3Reason).toContain("Дерево глубины 2 невозможно");
    expect(and3Reason).toContain("x1=1");
  });
});

describe("circuit synthesis", () => {
  test("presets solve as declared", () => {
    checkPresets(circuitPresets, (input) => encodeCircuit(input));
  });

  test("budget changes the answer", () => {
    const parity = circuitPresets.find((item) => item.id === "parity");
    const and3 = circuitPresets.find((item) => item.id === "and3");
    if (!parity || !and3) throw new Error("нет пресета");
    expect(solve(encodeCircuit({ ...parity.input, gates: 1 }).formula).model).toBeNull();
    expect(solve(encodeCircuit({ ...and3.input, gates: 1 }).formula).model).toBeNull();
    const two = encodeCircuit({ ...parity.input, gates: 2 });
    const model = solve(two.formula).model;
    expect(model).not.toBeNull();
    if (!model) return;
    const witness = two.decode(model);
    expect(witness).not.toBeNull();
    expect(witness?.gates.every((gate) => gate.type === "XOR" || gate.type === "NOT")).toBe(true);
  });
});

describe("graph synthesis", () => {
  test("presets solve as declared", () => {
    checkPresets(graphPresets, (input) => encodeGraph(input));
  });

  test("Mantel, handshake and Erdős–Gallai are named", () => {
    expect(encodeGraph({ n: 4, degrees: [3, 3, 3, 3], triangleFree: true }).unsatReason()).toContain("Мантель");
    expect(encodeGraph({ n: 4, degrees: [3, 3, 3, 2], triangleFree: false }).unsatReason()).toContain("рукопожатиях");
    expect(encodeGraph({ n: 4, degrees: [3, 3, 1, 1], triangleFree: false }).unsatReason()).toContain("Эрдёша");
  });
});
