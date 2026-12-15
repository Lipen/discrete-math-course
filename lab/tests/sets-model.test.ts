/* Sets lab: concrete finite model, Venn regions and inclusion checks. */

import { describe, expect, test } from "bun:test";
import { parse } from "../src/domain/setexpr";
import {
  buildModelPreset,
  checkExpressions,
  formatSetTex,
  INITIAL_LEFT,
  INITIAL_RIGHT,
  inspectModel,
  partitionModel,
  patternOf,
  toggleModelBit,
} from "../src/labs/sets/model";

describe("sets lab concrete model", () => {
  test("default model represents every membership type once", () => {
    const model = buildModelPreset("all");
    expect(model.map((element) => element.label)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(model.map((element) => patternOf(element.membership).bits)).toEqual([
      "000",
      "001",
      "010",
      "011",
      "100",
      "101",
      "110",
      "111",
    ]);

    const regions = partitionModel(model);
    expect(regions.map((region) => region.elements)).toEqual([[1], [2], [3], [4], [5], [6], [7], [8]]);
    const report = inspectModel(model, parse("A"), parse("A"));
    expect(report.regions).toEqual(regions);
    expect(report.leftSet).toEqual([5, 6, 7, 8]);
    expect(report.equal).toBe(true);
  });

  test("empty preset puts all elements outside A, B and C", () => {
    const model = buildModelPreset("empty");
    expect(model.every((element) => patternOf(element.membership).bits === "000")).toBe(true);

    const report = inspectModel(model, parse("A \\ (B \\ C)"), parse("(A \\ B) ∪ C"));
    expect(report.regions[0].elements).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(report.regions.slice(1).every((region) => region.elements.length === 0)).toBe(true);
    expect(report.leftSet).toEqual([]);
    expect(report.rightSet).toEqual([]);
    expect(report.equal).toBe(true);
    expect(report.leftSubsetRight).toBe(true);
    expect(report.rightSubsetLeft).toBe(true);
  });

  test("toggling a bit is immutable and moves the element to another region", () => {
    const before = buildModelPreset("all");
    const after = toggleModelBit(before, 2, "c");

    expect(patternOf(before[1].membership).bits).toBe("001");
    expect(before.filter((element) => patternOf(element.membership).bits === "000")).toHaveLength(1);

    const moved = after.find((element) => element.label === 2);
    if (!moved) throw new Error("Элемент 2 пропал после переключения бита.");
    expect(patternOf(moved.membership).bits).toBe("000");
    expect(
      after.filter((element) => patternOf(element.membership).bits === "000").map((element) => element.label),
    ).toEqual([1, 2]);
    expect(after.filter((element) => patternOf(element.membership).bits === "001")).toEqual([]);
  });

  test("initial false identity has concrete counterexamples 2 and 4", () => {
    const report = inspectModel(buildModelPreset("all"), parse(INITIAL_LEFT), parse(INITIAL_RIGHT));
    expect(report.leftSet).toEqual([5, 6, 8]);
    expect(report.rightSet).toEqual([2, 4, 5, 6, 8]);
    expect(report.leftOnly).toEqual([]);
    expect(report.rightOnly).toEqual([2, 4]);
    expect(report.mismatch).toEqual([2, 4]);
    expect(report.equal).toBe(false);
    expect(report.leftSubsetRight).toBe(true);
    expect(report.rightSubsetLeft).toBe(false);
  });

  test("distributivity agrees on every concrete element and both inclusions", () => {
    const report = inspectModel(buildModelPreset("all"), parse("A ∩ (B ∪ C)"), parse("(A ∩ B) ∪ (A ∩ C)"));
    expect(report.leftSet).toEqual([6, 7, 8]);
    expect(report.rightSet).toEqual([6, 7, 8]);
    expect(report.mismatch).toEqual([]);
    expect(report.equal).toBe(true);
    expect(report.leftSubsetRight).toBe(true);
    expect(report.rightSubsetLeft).toBe(true);
  });

  test("subset failure keeps the reverse inclusion true", () => {
    const report = inspectModel(buildModelPreset("all"), parse("A"), parse("A ∪ B"));
    expect(report.leftSet).toEqual([5, 6, 7, 8]);
    expect(report.rightSet).toEqual([3, 4, 5, 6, 7, 8]);
    expect(report.leftOnly).toEqual([]);
    expect(report.rightOnly).toEqual([3, 4]);
    expect(report.leftSubsetRight).toBe(true);
    expect(report.rightSubsetLeft).toBe(false);
  });

  test("set formatting, pattern lookup and checked expressions stay wired", () => {
    expect(formatSetTex([])).toBe("\\varnothing");
    expect(formatSetTex([2, 4])).toBe("\\{2, 4\\}");
    expect(patternOf({ a: true, b: false, c: true }).bits).toBe("101");
    expect(patternOf({ a: false, b: false, c: false }).index).toBe(0);

    const checked = checkExpressions(INITIAL_LEFT, INITIAL_RIGHT);
    expect(checked.ok).toBe(true);
    if (checked.ok) {
      expect(checked.selectedPattern).toBe(1);
      expect(checked.leftExpr.type).toBe("diff");
      expect(checked.rightExpr.type).toBe("or");
    }
  });
});
