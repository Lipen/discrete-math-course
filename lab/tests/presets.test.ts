/* Karnaugh presets: every sample is well-formed and has an exact minimum. */

import { describe, expect, test } from "bun:test";
import { minimize, PRESETS, previewPreset } from "../src/labs/karnaugh/domain";

describe("Karnaugh presets", () => {
  test("ids are unique and cells are sized for their arity", () => {
    expect(new Set(PRESETS.map((preset) => preset.id)).size).toBe(PRESETS.length);
    for (const preset of PRESETS) {
      expect(preset.n).toBeGreaterThanOrEqual(2);
      expect(preset.n).toBeLessThanOrEqual(6);
      expect(preset.cells.length).toBe(1 << preset.n);
      expect(preset.cells.every((cell) => cell === 0 || cell === 1 || cell === "X")).toBe(true);
    }
  });

  for (const preset of PRESETS) {
    test(preset.id, () => {
      const dnf = minimize(preset.n, preset.cells, "dnf");
      const cnf = minimize(preset.n, preset.cells, "cnf");
      expect(dnf.exact).toBe(true);
      expect(cnf.exact).toBe(true);
      expect(dnf.solutions.length).toBeGreaterThan(0);
      expect(cnf.solutions.length).toBeGreaterThan(0);
      expect(dnf.selected.length).toBe(dnf.terms.length);
      expect(cnf.selected.length).toBe(cnf.terms.length);
      const preview = previewPreset(preset);
      expect(preview.dnf).toBe(dnf.formula);
      expect(preview.cnf).toBe(cnf.formula);
      expect(preview.ones.length).toBe(preset.cells.filter((cell) => cell === 1).length);
      expect(preview.xs.length).toBe(preset.cells.filter((cell) => cell === "X").length);
    });
  }
});
