/* A complete DPLL with a trace and an incomplete WalkSAT for comparison. */

import { clauseText, type Formula, literalText } from "../encoding/cnf";
import { mulberry32 } from "./problems";

export type TraceKind = "decision" | "prop" | "conflict" | "backtrack" | "sat";

export interface TraceStep {
  type: TraceKind;
  level: number;
  text: string;
}

export interface SolverStats {
  decisions: number;
  propagations: number;
  conflicts: number;
  nodes: number;
  limitHit: boolean;
}

export interface DpllResult {
  model: number[] | null;
  stats: SolverStats;
  trace: TraceStep[];
  traceTruncated: boolean;
  elapsed: number;
}

export type DpllStrategy = "jeroslow" | "occurrence" | "index";

export interface DpllStrategyInfo {
  id: DpllStrategy;
  label: string;
  short: string;
}

export const DPLL_STRATEGIES: DpllStrategyInfo[] = [
  { id: "jeroslow", label: "Jeroslow–Wang", short: "веса 2^-|C|" },
  { id: "occurrence", label: "Частота", short: "число вхождений" },
  { id: "index", label: "По индексу", short: "x₁ → xₙ" },
];

export interface DpllOptions {
  nodeLimit?: number;
  traceLimit?: number;
  strategy?: DpllStrategy;
}

export function solveDpll(formula: Formula, options: DpllOptions = {}): DpllResult {
  const nodeLimit = options.nodeLimit ?? 120000;
  const traceLimit = options.traceLimit ?? 400;
  const strategy = options.strategy ?? "jeroslow";
  const started = performance.now();
  const n = formula.vars.length;
  const clauses = formula.clauses;
  const assignment = new Int8Array(n + 1);
  const trail: number[] = [];
  const trace: TraceStep[] = [];
  const stats: SolverStats = { decisions: 0, propagations: 0, conflicts: 0, nodes: 0, limitHit: false };
  let traceTruncated = false;

  const score = new Float64Array(n + 1);
  if (strategy === "jeroslow") {
    for (const clause of clauses) {
      const weight = 2 ** -clause.lits.length;
      for (const lit of clause.lits) score[Math.abs(lit)] += weight;
    }
  } else if (strategy === "occurrence") {
    for (const clause of clauses) {
      for (const lit of clause.lits) score[Math.abs(lit)] += 1;
    }
  }
  const order = Array.from({ length: n }, (_, index) => index + 1);
  if (strategy !== "index") {
    order.sort((a, b) => score[b] - score[a] || a - b);
  }

  function push(step: TraceStep): void {
    if (trace.length < traceLimit) trace.push(step);
    else traceTruncated = true;
  }

  function assign(v: number, value: boolean): boolean {
    const want = value ? 1 : -1;
    if (assignment[v] !== 0) return assignment[v] === want;
    assignment[v] = want;
    trail.push(v);
    return true;
  }

  function undo(mark: number): void {
    while (trail.length > mark) {
      const v = trail.pop();
      if (v !== undefined) assignment[v] = 0;
    }
  }

  function propagate(level: number): boolean {
    let changed = true;
    while (changed) {
      changed = false;
      for (const clause of clauses) {
        let unassigned = 0;
        let unit = 0;
        let satisfied = false;
        for (const lit of clause.lits) {
          const value = assignment[Math.abs(lit)];
          if (value === 0) {
            unassigned++;
            unit = lit;
          } else if (value === (lit > 0 ? 1 : -1)) {
            satisfied = true;
            break;
          }
        }
        if (satisfied) continue;
        if (unassigned === 0) {
          stats.conflicts++;
          push({ type: "conflict", level, text: `конфликт: ${clauseText(formula, clause)}` });
          return false;
        }
        if (unassigned === 1) {
          const v = Math.abs(unit);
          if (assignment[v] !== 0) continue;
          assign(v, unit > 0);
          stats.propagations++;
          push({
            type: "prop",
            level,
            text: `${literalText(formula, unit)} = 1 из ${clauseText(formula, clause)}`,
          });
          changed = true;
        }
      }
    }
    return true;
  }

  function search(level: number): number[] | null {
    if (stats.nodes >= nodeLimit) {
      stats.limitHit = true;
      return null;
    }
    stats.nodes++;
    if (!propagate(level)) return null;

    let next = 0;
    for (const id of order) {
      if (assignment[id] === 0) {
        next = id;
        break;
      }
    }
    if (next === 0) {
      push({ type: "sat", level, text: "все переменные означены" });
      return Array.from(assignment);
    }

    for (const value of [false, true]) {
      const mark = trail.length;
      stats.decisions++;
      assign(next, value);
      push({
        type: "decision",
        level: level + 1,
        text: `${literalText(formula, next)} = ${value ? 1 : 0}`,
      });
      const found = search(level + 1);
      if (found) return found;
      undo(mark);
      if (stats.limitHit) break;
      push({
        type: "backtrack",
        level: level + 1,
        text: `откат ${literalText(formula, next)}`,
      });
    }
    return null;
  }

  const model = search(0);
  return {
    model,
    stats,
    trace,
    traceTruncated,
    elapsed: performance.now() - started,
  };
}

export interface StrategyComparison {
  strategy: DpllStrategy;
  label: string;
  short: string;
  nodes: number;
  decisions: number;
  conflicts: number;
  propagations: number;
  model: boolean;
  limitHit: boolean;
  firstDecision: string | null;
  result: DpllResult;
}

export function compareDpllStrategies(
  formula: Formula,
  options: DpllOptions = {},
  onProgress?: (done: number, total: number, info: DpllStrategyInfo) => void,
): StrategyComparison[] {
  const total = DPLL_STRATEGIES.length;
  return DPLL_STRATEGIES.map((info, index) => {
    const result = solveDpll(formula, { ...options, strategy: info.id });
    const decision = result.trace.find((step) => step.type === "decision");
    const row = {
      strategy: info.id,
      label: info.label,
      short: info.short,
      nodes: result.stats.nodes,
      decisions: result.stats.decisions,
      conflicts: result.stats.conflicts,
      propagations: result.stats.propagations,
      model: result.model !== null,
      limitHit: result.stats.limitHit,
      firstDecision: decision?.text ?? null,
      result,
    };
    onProgress?.(index + 1, total, info);
    return row;
  });
}

export interface WalkSatOptions {
  maxFlips?: number;
  probability?: number;
  seed?: number;
  restartEvery?: number;
  traceLimit?: number;
  onProgress?: (flips: number, maxFlips: number) => void;
}

export interface WalkSatStep {
  flip: number;
  clause: number[];
  literal: number;
  before: number;
  after: number;
  reason: "random" | "break";
  breakCount?: number;
  candidateBreaks?: Array<{ literal: number; breaks: number }>;
}

export interface WalkSatStats {
  flips: number;
  restarts: number;
  best: number;
  limitHit: boolean;
}

export interface WalkSatResult {
  model: number[] | null;
  stats: WalkSatStats;
  history: number[];
  trace: WalkSatStep[];
  elapsed: number;
  complete: false;
}

export function solveWalkSat(formula: Formula, options: WalkSatOptions = {}): WalkSatResult {
  const started = performance.now();
  const maxFlips = options.maxFlips ?? 20000;
  const probability = options.probability ?? 0.45;
  const restartEvery = options.restartEvery ?? 800;
  const traceLimit = options.traceLimit ?? 200;
  const progressEvery = Math.max(250, Math.ceil(maxFlips / 20));
  const rng = mulberry32(options.seed ?? 20261212);
  const n = formula.vars.length;
  const clauses = formula.clauses.map((clause) => clause.lits);
  const stats: WalkSatStats = { flips: 0, restarts: 0, best: clauses.length, limitHit: false };
  const history: number[] = [];
  const trace: WalkSatStep[] = [];
  const assignment = new Array<boolean>(n + 1).fill(false);

  function randomAssignment(): void {
    for (let i = 1; i <= n; i++) assignment[i] = rng() < 0.5;
  }

  function satClause(clause: number[]): boolean {
    return clause.some((lit) => (lit > 0 ? assignment[lit] : !assignment[-lit]));
  }

  function unsatisfied(): number[] {
    const out: number[] = [];
    clauses.forEach((clause, index) => {
      if (!satClause(clause)) out.push(index);
    });
    return out;
  }

  function currentModel(): number[] {
    const model = new Array<number>(n + 1).fill(-1);
    for (let i = 1; i <= n; i++) model[i] = assignment[i] ? 1 : -1;
    return model;
  }

  if (clauses.length === 0) {
    return {
      model: currentModel(),
      stats,
      history,
      trace,
      elapsed: performance.now() - started,
      complete: false,
    };
  }

  randomAssignment();
  let nextRestart = restartEvery;
  while (stats.flips < maxFlips) {
    const unsat = unsatisfied();
    const before = unsat.length;
    stats.best = Math.min(stats.best, before);
    history.push(before);
    if (unsat.length === 0) {
      return {
        model: currentModel(),
        stats,
        history,
        trace,
        elapsed: performance.now() - started,
        complete: false,
      };
    }
    if (restartEvery > 0 && stats.flips >= nextRestart) {
      stats.restarts++;
      randomAssignment();
      nextRestart += restartEvery;
      continue;
    }

    const clause = clauses[unsat[Math.floor(rng() * unsat.length)]];
    let chosen = clause[0];
    let reason: "random" | "break";
    let chosenBreak: number | undefined;
    let scoredBreaks: Array<{ literal: number; breaks: number }> | undefined;
    if (rng() < probability) {
      chosen = clause[Math.floor(rng() * clause.length)];
      reason = "random";
    } else {
      const satisfiedBefore = clauses.map((item) => item.some((lit) => assignment[Math.abs(lit)] === lit > 0));
      let best = Number.POSITIVE_INFINITY;
      const candidates: number[] = [];
      const scored: Array<{ literal: number; breaks: number }> = [];
      for (const lit of clause) {
        const variable = Math.abs(lit);
        assignment[variable] = !assignment[variable];
        let breaks = 0;
        for (let index = 0; index < clauses.length; index++) {
          if (!satisfiedBefore[index]) continue;
          const item = clauses[index];
          if (!item.some((other) => assignment[Math.abs(other)] === other > 0)) breaks++;
        }
        assignment[variable] = !assignment[variable];
        scored.push({ literal: lit, breaks });
        if (breaks < best) {
          best = breaks;
          candidates.length = 0;
          candidates.push(lit);
        } else if (breaks === best) {
          candidates.push(lit);
        }
      }
      chosen = candidates[Math.floor(rng() * candidates.length)];
      reason = "break";
      chosenBreak = best;
      scoredBreaks = scored;
    }
    assignment[Math.abs(chosen)] = !assignment[Math.abs(chosen)];
    stats.flips++;
    if (options.onProgress && (stats.flips % progressEvery === 0 || stats.flips === maxFlips)) {
      options.onProgress(stats.flips, maxFlips);
    }
    if (trace.length < traceLimit) {
      trace.push({
        flip: stats.flips,
        clause: clause.slice(),
        literal: chosen,
        before,
        after: unsatisfied().length,
        reason,
        ...(reason === "break" ? { breakCount: chosenBreak, candidateBreaks: scoredBreaks } : {}),
      });
    }
  }

  const finalUnsat = unsatisfied();
  stats.best = Math.min(stats.best, finalUnsat.length);
  history.push(finalUnsat.length);
  if (finalUnsat.length === 0) {
    return {
      model: currentModel(),
      stats,
      history,
      trace,
      elapsed: performance.now() - started,
      complete: false,
    };
  }
  stats.limitHit = true;
  return {
    model: null,
    stats,
    history,
    trace,
    elapsed: performance.now() - started,
    complete: false,
  };
}

export function modelSatisfies(formula: Formula, model: number[]): boolean {
  return formula.clauses.every((clause) => clause.lits.some((lit) => model[Math.abs(lit)] === (lit > 0 ? 1 : -1)));
}
