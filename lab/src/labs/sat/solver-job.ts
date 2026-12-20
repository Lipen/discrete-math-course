/* Build the current SAT instance and run both solvers with progress reporting. */

import { compareDpllStrategies, DPLL_STRATEGIES, solveWalkSat } from "../../domain/sat/solvers";
import { buildCurrent } from "./model";
import type { SolverProgress, SolverRequest, SolverResult } from "./solver-protocol";

export function runSolverJob(request: SolverRequest, onProgress: (progress: SolverProgress) => void): SolverResult {
  const started = performance.now();
  const built = buildCurrent(request.state);
  const options = request.options ?? {};
  const nodeLimit = options.nodeLimit ?? 120000;
  const traceLimit = options.traceLimit ?? 360;
  const maxFlips = options.maxFlips ?? 12000;
  const restartEvery = options.restartEvery ?? 800;
  const stages = DPLL_STRATEGIES.length + 1;

  const strategies = compareDpllStrategies(built.formula, { nodeLimit, traceLimit }, (done, _total, info) => {
    onProgress({
      type: "progress",
      requestId: request.requestId,
      label: `DPLL: ${info.label}`,
      fraction: done / stages,
    });
  });
  const dpll = strategies.find((row) => row.strategy === request.state.strategy)?.result ?? strategies[0].result;

  const walksat = solveWalkSat(built.formula, {
    maxFlips,
    seed: request.state.walkSeed,
    restartEvery,
    traceLimit: options.walkTraceLimit ?? 200,
    onProgress: (flips, limit) => {
      onProgress({
        type: "progress",
        requestId: request.requestId,
        label: `WalkSAT: ${flips.toLocaleString("ru-RU")} / ${limit.toLocaleString("ru-RU")} флипов`,
        fraction: (DPLL_STRATEGIES.length + flips / limit) / stages,
      });
    },
  });

  return {
    type: "result",
    requestId: request.requestId,
    dpll,
    walksat,
    strategies,
    elapsedMs: Math.round(performance.now() - started),
  };
}
