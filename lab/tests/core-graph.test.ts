import { describe, expect, test } from "bun:test";
import { remapIndexAfterRemoval, removeIndexedVertex } from "../src/core/graph";

describe("indexed graph vertex removal", () => {
  test("drops incident edges and renumbers the remaining vertices", () => {
    const positions = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ];
    const edges = [
      { id: "a", from: 0, to: 1 },
      { id: "b", from: 1, to: 2 },
      { id: "c", from: 2, to: 3 },
      { id: "d", from: 3, to: 0 },
    ];
    const next = removeIndexedVertex(positions, edges, 1);
    expect(next).not.toBeNull();
    expect(next?.positions).toEqual([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 3, y: 0 },
    ]);
    expect(next?.edges).toEqual([
      { id: "c", from: 1, to: 2 },
      { id: "d", from: 2, to: 0 },
    ]);
    expect(positions).toHaveLength(4);
    expect(edges).toHaveLength(4);
  });

  test("refuses to remove the last vertex or an out-of-range vertex", () => {
    expect(removeIndexedVertex([{ x: 0, y: 0 }], [], 0)).toBeNull();
    expect(
      removeIndexedVertex(
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
        [],
        -1,
      ),
    ).toBeNull();
    expect(
      removeIndexedVertex(
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
        [],
        2,
      ),
    ).toBeNull();
  });

  test("remaps a referenced vertex after removal", () => {
    expect(remapIndexAfterRemoval(0, 0)).toBe(0);
    expect(remapIndexAfterRemoval(2, 1)).toBe(1);
    expect(remapIndexAfterRemoval(1, 2)).toBe(1);
    expect(remapIndexAfterRemoval(3, 1)).toBe(2);
  });
});
