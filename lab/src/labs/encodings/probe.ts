/* Minimum-budget probes run after a successful solve. */

import { pluralRu } from "../../domain/counting";
import { type DfaInput, encodeDfa } from "../../domain/encoding/automaton";
import { type CircuitInput, encodeCircuit } from "../../domain/encoding/circuit";
import { solve } from "../../domain/encoding/cnf";
import { type ColorInput, encodeColoring } from "../../domain/encoding/color";
import { encodeFormula, type FormulaInput } from "../../domain/encoding/formula";
import { encodeTree, type TreeInput } from "../../domain/encoding/tree";
import type { Mode } from "./scenarios";

export interface ProbeInputs {
  color: ColorInput;
  automaton: DfaInput;
  tree: TreeInput;
  formula: FormulaInput;
  circuit: CircuitInput;
}

export function probeMinimum(mode: Mode, inputs: ProbeInputs): string | null {
  const limit = 30000;
  if (mode === "color") {
    const state = inputs.color;
    let best = state.k;
    for (let k = state.k - 1; k >= 1; k--) {
      const result = solve(encodeColoring({ ...state, k }).formula, limit);
      if (result.model) best = k;
      else if (result.stats.limitHit) return null;
    }
    return `Минимальное число цветов: χ = ${best}.`;
  }
  if (mode === "automaton") {
    const state = inputs.automaton;
    let best = state.k;
    for (let k = state.k - 1; k >= 1; k--) {
      const result = solve(encodeDfa({ k, words: state.words }).formula, limit);
      if (result.model) best = k;
      else if (result.stats.limitHit) return null;
    }
    return `Минимальное число состояний: ${best} ${pluralRu(best, "состояние", "состояния", "состояний")}.`;
  }
  if (mode === "tree") {
    const state = inputs.tree;
    let best = state.depth;
    for (let depth = state.depth - 1; depth >= 1; depth--) {
      const result = solve(encodeTree({ ...state, depth }).formula, limit);
      if (result.model) best = depth;
      else if (result.stats.limitHit) return null;
    }
    return `Минимальная глубина в диапазоне 1–3: ${best}.`;
  }
  if (mode === "formula") {
    const state = inputs.formula;
    let best = state.gates;
    for (let gates = state.gates - 1; gates >= 1; gates--) {
      const result = solve(encodeFormula({ ...state, gates }).formula, limit);
      if (result.model) best = gates;
      else if (result.stats.limitHit) return null;
    }
    return `Минимальное число операций: ${best}.`;
  }
  if (mode === "circuit") {
    const state = inputs.circuit;
    let best = state.gates;
    for (let gates = state.gates - 1; gates >= 1; gates--) {
      const result = solve(encodeCircuit({ ...state, gates }).formula, limit);
      if (result.model) best = gates;
      else if (result.stats.limitHit) return null;
    }
    return `Минимальное число вентилей: ${best} ${pluralRu(best, "вентиль", "вентиля", "вентилей")}.`;
  }
  return null;
}
