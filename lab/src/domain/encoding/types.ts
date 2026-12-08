import type { Formula } from "./cnf";

export interface Built<T> {
  formula: Formula;
  decode(model: number[]): T | null;
  unsatReason(): string | null;
}

export interface EncodingPreset<T> {
  id: string;
  label: string;
  input: T;
  expect: "sat" | "unsat";
}
