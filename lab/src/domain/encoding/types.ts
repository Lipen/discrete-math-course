import type { Formula } from "./cnf";

export interface Built<T> {
  formula: Formula;
  decode(model: number[]): T | null;
  unsatReason(): string | null;
}

/**
 * `input` carries the instance plus a reference budget for tests. The lab page
 * keeps the user's current budget when applying a preset; only the instance changes.
 */
export interface EncodingPreset<T> {
  id: string;
  label: string;
  input: T;
  expect: "sat" | "unsat";
  /** Известное (эталонное) решение для пресета; показывается в лаборатории. */
  reference?: unknown;
}
