/* Relations lab: counterexample witnesses and highlighted graph edges. */

import { describe, expect, test } from "bun:test";
import { relationMatrix, relationProperties } from "../src/domain/sets";
import {
  compose,
  composeWitnesses,
  composition,
  defaultSecondMatrix,
  graphLayout,
  matricesEqual,
  propertyWitness,
  propertyWitnesses,
  transitivityCheck,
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

  test("supports a separate highlight class for composition paths", () => {
    const matrix = relationMatrix(2, [[1, 2]]);
    const layout = graphLayout(matrix, new Set(), new Set(["1,2"]), "compose");
    const composeEdges = layout.edges.filter((edge) => edge.cls.split(" ").includes("compose"));
    expect(composeEdges).toHaveLength(1);
    expect(composeEdges[0].cls).not.toContain("witness");
  });
});

describe("general relation composition", () => {
  test("S∘R runs R first and S second, and the reverse order differs", () => {
    const R = relationMatrix(3, [
      [1, 2],
      [2, 3],
    ]);
    const S = relationMatrix(3, [
      [2, 1],
      [3, 3],
    ]);
    expect(compose(S, R)).toEqual(
      relationMatrix(3, [
        [1, 1],
        [2, 3],
      ]),
    );
    expect(compose(R, S)).toEqual(relationMatrix(3, [[2, 2]]));
    expect(matricesEqual(compose(S, R), compose(R, S))).toBe(false);
  });

  test("composes relations across different carriers", () => {
    const R = [
      [true, false],
      [false, true],
      [true, false],
    ];
    const S = [
      [true, false, false],
      [false, true, false],
    ];
    expect(compose(S, R)).toEqual([
      [true, false, false],
      [false, true, false],
      [true, false, false],
    ]);
  });

  test("lists every intermediate k for a clicked result cell", () => {
    const R = relationMatrix(4, [
      [1, 2],
      [1, 3],
      [2, 1],
      [3, 4],
    ]);
    const S = relationMatrix(4, [
      [1, 2],
      [2, 4],
      [3, 4],
    ]);
    expect(composeWitnesses(S, R, 1, 4)).toEqual([2, 3]);
    expect(composeWitnesses(S, R, 1, 1)).toEqual([]);
    expect(composeWitnesses(S, R, 5, 1)).toEqual([]);
    expect(composeWitnesses(R, S, 1, 1)).toEqual([2]);
  });

  test("witness sets agree with the Boolean product for every cell", () => {
    const R = relationMatrix(3, [
      [1, 2],
      [2, 3],
      [3, 1],
    ]);
    const S = relationMatrix(3, [
      [1, 1],
      [1, 3],
      [2, 2],
      [3, 3],
    ]);
    const cases: Array<[boolean[][], boolean[][]]> = [
      [S, R],
      [R, S],
    ];
    for (const [outer, inner] of cases) {
      const product = compose(outer, inner);
      for (let i = 0; i < product.length; i++) {
        for (let j = 0; j < product[i].length; j++) {
          const witnesses = composeWitnesses(outer, inner, i + 1, j + 1);
          expect(witnesses.length > 0).toBe(product[i][j]);
          for (const k of witnesses) {
            expect(inner[i][k - 1]).toBe(true);
            expect(outer[k - 1][j]).toBe(true);
          }
        }
      }
    }
  });

  test("keeps the existing square and inverse helper", () => {
    const matrix = relationMatrix(3, [
      [1, 2],
      [2, 3],
    ]);
    expect(composition(matrix).square).toEqual(relationMatrix(3, [[1, 3]]));
    expect(composition(matrix).inverse).toEqual(
      relationMatrix(3, [
        [2, 1],
        [3, 2],
      ]),
    );
  });

  test("default second relation is a chain without loops", () => {
    expect(defaultSecondMatrix(4)).toEqual(
      relationMatrix(4, [
        [1, 2],
        [2, 3],
        [3, 4],
      ]),
    );
    expect(defaultSecondMatrix(1)).toEqual([[false]]);
  });

  test("matricesEqual compares shapes and cells", () => {
    expect(matricesEqual(relationMatrix(2, [[1, 2]]), relationMatrix(2, [[1, 2]]))).toBe(true);
    expect(matricesEqual(relationMatrix(2, [[1, 2]]), relationMatrix(2, [[2, 1]]))).toBe(false);
    expect(matricesEqual([[true]], [[true, false]])).toBe(false);
  });
});

describe("transitivity check R∘R ⊆ R", () => {
  test("reports pairs of R² missing from R", () => {
    const chain = relationMatrix(3, [
      [1, 2],
      [2, 3],
    ]);
    expect(transitivityCheck(chain)).toEqual({ holds: false, missing: [[1, 3]] });
  });

  test("a closed relation passes the containment check", () => {
    const closed = relationMatrix(3, [
      [1, 1],
      [1, 2],
      [2, 3],
      [1, 3],
    ]);
    expect(transitivityCheck(closed)).toEqual({ holds: true, missing: [] });
  });

  test("a cycle needs its diagonal pairs", () => {
    const cycle = relationMatrix(2, [
      [1, 2],
      [2, 1],
    ]);
    expect(transitivityCheck(cycle)).toEqual({
      holds: false,
      missing: [
        [1, 1],
        [2, 2],
      ],
    });
  });
});

describe("associativity of composition", () => {
  test("parenthesizing three relations does not change the product", () => {
    const R = relationMatrix(4, [
      [1, 2],
      [2, 3],
      [3, 4],
    ]);
    const S = relationMatrix(4, [
      [1, 3],
      [2, 1],
      [3, 2],
      [4, 4],
    ]);
    const T = relationMatrix(4, [
      [1, 4],
      [2, 2],
      [3, 1],
      [4, 3],
    ]);
    const left = compose(compose(T, S), R);
    const right = compose(T, compose(S, R));
    expect(left).toEqual(right);
    expect(matricesEqual(left, right)).toBe(true);
  });
});
