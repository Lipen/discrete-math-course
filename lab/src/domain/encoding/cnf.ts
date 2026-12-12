/* CNF builder, clause renderer and a small DPLL solver. */

export interface Clause {
  lits: number[];
  group: string;
}

export interface CnfGroup {
  key: string;
  title: string;
  rule: string;
}

export interface CnfVar {
  id: number;
  name: string;
  group: string;
  /** Optional TeX label for readable subscripts in the page inspector. */
  tex?: string;
}

export interface Formula {
  vars: CnfVar[];
  clauses: Clause[];
  groups: CnfGroup[];
}

export class CnfBuilder {
  private vars: CnfVar[] = [];
  private clauses: Clause[] = [];
  private groups: CnfGroup[] = [];
  private known = new Set<string>();

  group(key: string, title: string, rule: string): void {
    if (this.known.has(key)) return;
    this.known.add(key);
    this.groups.push({ key, title, rule });
  }

  var(name: string, group: string, tex?: string): number {
    if (!this.known.has(group)) throw new Error(`Группа ${group} не объявлена`);
    const id = this.vars.length + 1;
    this.vars.push({ id, name, group, tex });
    return id;
  }

  add(lits: number[], group: string): void {
    if (!this.known.has(group)) throw new Error(`Группа ${group} не объявлена`);
    this.clauses.push({ lits, group });
  }

  atLeastOne(ids: number[], group: string): void {
    this.add(ids, group);
  }

  atMostOne(ids: number[], group: string): void {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) this.add([-ids[i], -ids[j]], group);
    }
  }

  exactlyOne(ids: number[], group: string): void {
    this.atLeastOne(ids, group);
    this.atMostOne(ids, group);
  }

  finish(): Formula {
    return { vars: this.vars, clauses: this.clauses, groups: this.groups };
  }
}

export function literalText(formula: Formula, lit: number): string {
  const id = Math.abs(lit);
  const name = formula.vars[id - 1]?.name ?? `x${id}`;
  return (lit < 0 ? "¬" : "") + name;
}

export function clauseText(formula: Formula, clause: Clause): string {
  if (clause.lits.length === 0) return "⊥";
  return clause.lits.map((lit) => literalText(formula, lit)).join(" ∨ ");
}

export interface SolveStats {
  decisions: number;
  propagations: number;
  conflicts: number;
  nodes: number;
  limitHit: boolean;
}

export interface SolveResult {
  model: number[] | null;
  stats: SolveStats;
}

/**
 * DPLL with unit propagation. Variables are ordered by a static Jeroslow-Wang
 * score, which keeps the search small on the encodings of this laboratory.
 */
export function solve(formula: Formula, nodeLimit = 60000): SolveResult {
  const n = formula.vars.length;
  const clauses = formula.clauses;
  const assignment = new Int8Array(n + 1);
  const trail: number[] = [];
  const stats: SolveStats = { decisions: 0, propagations: 0, conflicts: 0, nodes: 0, limitHit: false };

  const score = new Float64Array(n + 1);
  for (const clause of clauses) {
    const weight = 2 ** -clause.lits.length;
    for (const lit of clause.lits) score[Math.abs(lit)] += weight;
  }
  const order = Array.from({ length: n }, (_, index) => index + 1).sort((a, b) => score[b] - score[a]);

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

  function propagate(): boolean {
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
          return false;
        }
        if (unassigned === 1) {
          const v = Math.abs(unit);
          if (assignment[v] !== 0) continue;
          assignment[v] = unit > 0 ? 1 : -1;
          trail.push(v);
          stats.propagations++;
          changed = true;
        }
      }
    }
    return true;
  }

  function search(): boolean {
    if (stats.nodes >= nodeLimit) {
      stats.limitHit = true;
      return false;
    }
    stats.nodes++;
    if (!propagate()) return false;

    let next = 0;
    for (const id of order) {
      if (assignment[id] === 0) {
        next = id;
        break;
      }
    }
    if (next === 0) return true;

    const mark = trail.length;
    for (const value of [false, true]) {
      stats.decisions++;
      assign(next, value);
      if (search()) return true;
      undo(mark);
      if (stats.limitHit) break;
    }
    return false;
  }

  const satisfied = search();
  return {
    model: satisfied ? Array.from(assignment) : null,
    stats,
  };
}

export function unsatisfiedClauses(formula: Formula, model: number[]): number[] {
  const out: number[] = [];
  formula.clauses.forEach((clause, index) => {
    const satisfied = clause.lits.some((lit) => model[Math.abs(lit)] === (lit > 0 ? 1 : -1));
    if (!satisfied) out.push(index);
  });
  return out;
}
