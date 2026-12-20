import { describe, expect, test } from "bun:test";
import { DPLL_STRATEGIES } from "../src/domain/sat/solvers";
import type { SatState } from "../src/labs/sat/model";
import { runSolverJob } from "../src/labs/sat/solver-job";
import type { SolverProgress } from "../src/labs/sat/solver-protocol";

function state(patch: Partial<SatState> = {}): SatState {
  return {
    scenario: "random",
    constraint: { n: 5, kind: "at-most-k", k: 2 },
    pigeon: { pigeons: 3, holes: 2 },
    color: { preset: "c5", colors: 3 },
    queens: { n: 4 },
    random: { n: 8, m: 20, seed: 20261212 },
    encoding: "sequential",
    strategy: "jeroslow",
    walkSeed: 20261212,
    ...patch,
  };
}

describe("SAT solver worker job", () => {
  test("returns all strategy rows and the selected DPLL result", () => {
    const progress: SolverProgress[] = [];
    const result = runSolverJob({ requestId: 7, state: state() }, (item) => progress.push(item));
    expect(result.requestId).toBe(7);
    expect(result.strategies.map((row) => row.strategy)).toEqual(DPLL_STRATEGIES.map((info) => info.id));
    const selected = result.strategies.find((row) => row.strategy === "jeroslow");
    if (!selected) throw new Error("missing jeroslow strategy row");
    expect(result.dpll).toEqual(selected.result);
    expect(progress.filter((item) => item.label.startsWith("DPLL:"))).toHaveLength(DPLL_STRATEGIES.length);
    expect(progress.every((item) => item.requestId === 7)).toBe(true);
    expect(progress.some((item) => item.fraction > 0 && item.fraction < 1)).toBe(true);
  });

  test("reports WalkSAT flip progress and respects options", () => {
    const progress: SolverProgress[] = [];
    const result = runSolverJob(
      {
        requestId: 9,
        state: state({ scenario: "pigeon", pigeon: { pigeons: 3, holes: 2 } }),
        options: { maxFlips: 600, restartEvery: 800 },
      },
      (item) => progress.push(item),
    );
    const walkMessages = progress.filter((item) => item.label.startsWith("WalkSAT:"));
    expect(walkMessages.length).toBeGreaterThanOrEqual(2);
    expect(result.walksat.stats.flips).toBe(600);
    expect(result.walksat.stats.limitHit).toBe(true);
    for (const message of walkMessages) {
      expect(message.fraction).toBeGreaterThanOrEqual(0.75);
      expect(message.fraction).toBeLessThanOrEqual(1);
    }
  });
});
