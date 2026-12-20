import { describe, expect, test } from "bun:test";
import { CHECKER_PROPERTIES, countSequences, runCheck } from "../src/labs/latches/checker";

function check(mode: "sr" | "dlatch" | "dff", propertyId: string, maxDepth = 4) {
  return runCheck({ requestId: 1, mode, propertyId, maxDepth });
}

describe("latches exhaustive checker", () => {
  test("SR latch finds the shortest race after forbidden input", () => {
    const result = check("sr", "race");
    expect(result.counterexample).toEqual([
      { s: true, r: true, d: false, c: false },
      { s: false, r: false, d: false, c: false },
    ]);
    expect(result.checked).toBeLessThanOrEqual(countSequences(2));
  });

  test("SR set-holds property has no counterexample in the checked range", () => {
    const result = check("sr", "set-holds", 3);
    expect(result.counterexample).toBeNull();
    expect(result.checked).toBe(countSequences(3));
  });

  test("D latch is opaque and transparent as specified", () => {
    expect(check("dlatch", "opaque", 3).counterexample).toBeNull();
    const transparent = check("dlatch", "transparent", 3);
    expect(transparent.counterexample).toBeNull();
    expect(transparent.checked).toBe(countSequences(3));
  });

  test("D flip-flop is not transparent while C=1", () => {
    const result = check("dff", "transparent-high", 3);
    expect(result.counterexample).not.toBeNull();
    expect(result.counterexample?.length).toBeLessThanOrEqual(2);
    expect(check("dff", "edge-only", 3).counterexample).toBeNull();
    expect(check("dff", "capture", 3).counterexample).toBeNull();
  });

  test("property registry covers every mode", () => {
    for (const mode of ["sr", "dlatch", "dff"] as const) {
      expect(CHECKER_PROPERTIES[mode].length).toBeGreaterThanOrEqual(2);
    }
    expect(countSequences(2)).toBe(20);
  });
});
