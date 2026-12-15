/* Relations lab: counterexample witnesses and highlighted graph edges. */

import { describe, expect, test } from "bun:test";
import { relationMatrix, relationProperties } from "../src/domain/sets";
import {
  graphLayout,
  propertyWitness,
  propertyWitnesses,
  WITNESS_PROPERTIES,
  witnessCountLabel,
} from "../src/labs/relations/model";

describe("reflexive witness", () => {
  test("finds the first missing diagonal pair and counts all misses", () => {
    const matrix = relationMatrix(4, [
      [1, 1],
      [4, 4],
    ]);
    const witness = propertyWitness(matrix, "reflexive");
    expect(witness).toEqual({
      property: "reflexive",
      kind: "missing-diagonal",
      present: [],
      missing: [[2, 2]],
      count: 2,
      text: "Нет петли у элемента 2: пара (2,2) отсутствует.",
    });
  });

  test("a full diagonal has no witness", () => {
    expect(
      propertyWitness(
        relationMatrix(3, [
          [1, 1],
          [2, 2],
          [3, 3],
        ]),
        "reflexive",
      ),
    ).toBeNull();
  });
});

describe("symmetric witness", () => {
  test("reports a present pair whose reverse is missing", () => {
    const matrix = relationMatrix(4, [
      [1, 2],
      [2, 1],
      [4, 3],
    ]);
    expect(propertyWitness(matrix, "symmetric")).toEqual({
      property: "symmetric",
      kind: "missing-reverse",
      present: [[4, 3]],
      missing: [[3, 4]],
      count: 1,
      text: "Пара (4,3) есть, а обратной (3,4) нет.",
    });
  });

  test("reports the other direction when only the higher pair exists", () => {
    const witness = propertyWitness(relationMatrix(3, [[2, 3]]), "symmetric");
    expect(witness?.present).toEqual([[2, 3]]);
    expect(witness?.missing).toEqual([[3, 2]]);
    expect(witness?.count).toBe(1);
  });

  test("loops and mutual pairs do not break symmetry", () => {
    const matrix = relationMatrix(3, [
      [1, 1],
      [2, 2],
      [1, 2],
      [2, 1],
    ]);
    expect(propertyWitness(matrix, "symmetric")).toBeNull();
  });
});

describe("transitive witness", () => {
  test("reports a two-step chain without its shortcut", () => {
    const matrix = relationMatrix(4, [
      [1, 2],
      [2, 3],
      [3, 4],
    ]);
    expect(propertyWitness(matrix, "transitive")).toEqual({
      property: "transitive",
      kind: "missing-shortcut",
      present: [
        [1, 2],
        [2, 3],
      ],
      missing: [[1, 3]],
      count: 2,
      text: "Цепочка 1 → 2 → 3 есть, а пары (1,3) нет.",
    });
  });

  test("a cycle needs its diagonal pair", () => {
    const witness = propertyWitness(
      relationMatrix(2, [
        [1, 2],
        [2, 1],
      ]),
      "transitive",
    );
    expect(witness?.present).toEqual([
      [1, 2],
      [2, 1],
    ]);
    expect(witness?.missing).toEqual([[1, 1]]);
    expect(witness?.count).toBe(2);
  });

  test("a closed relation has no witness", () => {
    const matrix = relationMatrix(3, [
      [1, 1],
      [1, 2],
      [2, 3],
      [1, 3],
    ]);
    expect(propertyWitness(matrix, "transitive")).toBeNull();
  });
});

describe("antisymmetric witness", () => {
  test("reports both directions between distinct elements and ignores loops", () => {
    const matrix = relationMatrix(4, [
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
      [1, 2],
      [2, 1],
      [3, 4],
      [4, 3],
      [2, 3],
    ]);
    expect(propertyWitness(matrix, "antisymmetric")).toEqual({
      property: "antisymmetric",
      kind: "both-directions",
      present: [
        [1, 2],
        [2, 1],
      ],
      missing: [],
      count: 2,
      text: "Есть обе пары (1,2) и (2,1), хотя 1 ≠ 2.",
    });
  });

  test("one-way pairs and loops are compatible with antisymmetry", () => {
    const matrix = relationMatrix(3, [
      [1, 1],
      [1, 2],
      [2, 3],
      [1, 3],
    ]);
    expect(propertyWitness(matrix, "antisymmetric")).toBeNull();
  });
});

describe("propertyWitnesses", () => {
  test("lists one witness per failed property in fixed order", () => {
    const matrix = relationMatrix(3, [
      [1, 2],
      [2, 1],
      [2, 3],
    ]);
    const witnesses = propertyWitnesses(matrix);
    expect(witnesses.map((witness) => witness.property)).toEqual([...WITNESS_PROPERTIES]);
    expect(witnesses.map((witness) => witness.property)).toEqual([
      "reflexive",
      "symmetric",
      "transitive",
      "antisymmetric",
    ]);
  });

  test("identity relation satisfies all four properties", () => {
    const identity = relationMatrix(4, [
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 4],
    ]);
    expect(propertyWitnesses(identity)).toEqual([]);
  });

  test("every witness agrees with relationProperties and points at real or absent pairs", () => {
    const samples = [
      relationMatrix(3, [
        [1, 2],
        [2, 1],
        [2, 3],
      ]),
      relationMatrix(4, [
        [1, 2],
        [2, 3],
        [3, 4],
      ]),
      relationMatrix(4, [
        [1, 1],
        [2, 2],
        [1, 2],
        [2, 1],
      ]),
      relationMatrix(3, []),
    ];
    for (const matrix of samples) {
      const props = relationProperties(matrix);
      for (const property of WITNESS_PROPERTIES) {
        const witness = propertyWitness(matrix, property);
        expect(witness !== null).toBe(!props[property]);
        if (!witness) continue;
        expect(witness.property).toBe(property);
        expect(witness.count).toBeGreaterThan(0);
        expect(witness.text.length).toBeGreaterThan(0);
        for (const [a, b] of witness.present) expect(matrix[a - 1][b - 1]).toBe(true);
        for (const [a, b] of witness.missing) expect(matrix[a - 1][b - 1]).toBe(false);
      }
    }
  });
});

describe("witness count label", () => {
  test("uses Russian plural forms", () => {
    expect(witnessCountLabel(1)).toBe("1 нарушение");
    expect(witnessCountLabel(2)).toBe("2 нарушения");
    expect(witnessCountLabel(4)).toBe("4 нарушения");
    expect(witnessCountLabel(5)).toBe("5 нарушений");
    expect(witnessCountLabel(11)).toBe("11 нарушений");
    expect(witnessCountLabel(21)).toBe("21 нарушение");
    expect(witnessCountLabel(22)).toBe("22 нарушения");
  });
});

describe("graph witness highlight", () => {
  test("marks only the highlighted pair and keeps added marks separate", () => {
    const matrix = relationMatrix(3, [
      [1, 1],
      [1, 2],
      [2, 1],
    ]);
    const layout = graphLayout(matrix, new Set(["2,1"]), new Set(["1,2"]));
    const witnessEdges = layout.edges.filter((edge) => edge.cls.split(" ").includes("witness"));
    const addedEdges = layout.edges.filter((edge) => edge.cls.split(" ").includes("added"));
    expect(witnessEdges).toHaveLength(1);
    expect(addedEdges).toHaveLength(1);
    expect(witnessEdges[0].cls).toContain("witness");
    expect(addedEdges[0].cls).toContain("added");
  });

  test("without highlight no edge gets the witness class", () => {
    const matrix = relationMatrix(2, [[1, 2]]);
    const layout = graphLayout(matrix, new Set());
    expect(layout.edges.every((edge) => !edge.cls.includes("witness"))).toBe(true);
  });
});
