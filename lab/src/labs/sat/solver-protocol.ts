/* Messages exchanged between the SAT page and its solver Web Worker. */

import type { DpllResult, StrategyComparison, WalkSatResult } from "../../domain/sat/solvers";
import type { SatState } from "./model";

export interface SolverOptions {
  nodeLimit?: number;
  traceLimit?: number;
  maxFlips?: number;
  restartEvery?: number;
  walkTraceLimit?: number;
}

export interface SolverRequest {
  requestId: number;
  state: SatState;
  options?: SolverOptions;
}

export interface SolverProgress {
  type: "progress";
  requestId: number;
  label: string;
  fraction: number;
}

export interface SolverResult {
  type: "result";
  requestId: number;
  dpll: DpllResult;
  walksat: WalkSatResult;
  strategies: StrategyComparison[];
  elapsedMs: number;
}

export type SolverResponse = SolverProgress | SolverResult;
