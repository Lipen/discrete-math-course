/* Semantic map between CNF clauses/variables and decoded witnesses for the encoding lab. */

import type { DfaInput, DfaWitness } from "./automaton";
import type { CircuitInput, CircuitWitness, GateType } from "./circuit";
import type { Clause, Formula } from "./cnf";
import type { ColorInput, ColorWitness } from "./color";
import type { FormulaInput, FormulaWitness } from "./formula";
import type { GraphInput, GraphWitness } from "./graph";
import type { HamiltonInput, HamiltonWitness } from "./hamilton";
import { type MiterInput, type MiterWitness, miterOutputWires } from "./miter";
import type { TreeInput, TreeWitness } from "./tree";

export type EncodingKind = "color" | "hamilton" | "automaton" | "tree" | "formula" | "circuit" | "graph" | "miter";

interface WitnessMap {
  color: ColorWitness;
  hamilton: HamiltonWitness;
  automaton: DfaWitness;
  tree: TreeWitness;
  formula: FormulaWitness;
  circuit: CircuitWitness;
  graph: GraphWitness;
  miter: MiterWitness;
}

interface InputMap {
  color: ColorInput;
  hamilton: HamiltonInput;
  automaton: DfaInput;
  tree: TreeInput;
  formula: FormulaInput;
  circuit: CircuitInput;
  graph: GraphInput;
  miter: MiterInput;
}

export type InspectionContext = {
  [K in EncodingKind]: {
    kind: K;
    formula: Formula;
    input: InputMap[K];
    witness: WitnessMap[K] | null;
    model: number[] | null;
  };
}[EncodingKind];

type ContextOf<K extends EncodingKind> = Extract<InspectionContext, { kind: K }>;
type GateContext = Extract<InspectionContext, { kind: "circuit" | "formula" }>;

export interface TransitionRef {
  q: number;
  c: number;
  p: number;
}

export interface Highlights {
  vertices?: number[];
  edges?: Array<[number, number]>;
  color?: number;
  positions?: number[];
  states?: number[];
  transitions?: TransitionRef[];
  words?: number[];
  treeNodes?: number[];
  rows?: number[];
  gates?: number[];
  triangles?: number[][];
  leftGates?: number[];
  rightGates?: number[];
  miter?: boolean;
  inputWires?: number[];
}

export interface LiteralView {
  lit: number;
  id: number;
  tex: string;
  truth: boolean | null;
}

export interface VariableView {
  id: number;
  tex: string;
  value: boolean | null;
}

export interface InspectFact {
  label: string;
  value: string;
  kind?: "ok" | "bad" | "muted";
}

export interface Inspection {
  kind: "clause" | "variable";
  clauseIndex: number | null;
  variableId: number | null;
  groupKey: string;
  groupTitle: string;
  groupRule: string;
  title: string;
  semantic: string;
  tex: string;
  literals: LiteralView[];
  variables: VariableView[];
  facts: InspectFact[];
  highlights: Highlights;
  satisfied: boolean | null;
  relatedClauses: number[];
}

interface ClauseSpec {
  title: string;
  semantic: string;
  highlights?: Highlights;
  facts?: InspectFact[];
}

interface VariableSpec {
  title: string;
  semantic: string;
  highlights?: Highlights;
  facts?: InspectFact[];
}

function fact(label: string, value: string, kind?: InspectFact["kind"]): InspectFact {
  return kind ? { label, value, kind } : { label, value };
}

function varTex(formula: Formula, id: number): string {
  const variable = formula.vars[id - 1];
  return variable?.tex ?? variable?.name ?? `x${id}`;
}

function literalTex(formula: Formula, lit: number): string {
  return (lit < 0 ? "\\neg " : "") + varTex(formula, Math.abs(lit));
}

function clauseTex(formula: Formula, lits: number[]): string {
  if (lits.length === 0) return "\\bot";
  return lits.map((lit) => literalTex(formula, lit)).join(" \\lor ");
}

function truthOf(model: number[] | null, lit: number): boolean | null {
  if (!model) return null;
  const value = model[Math.abs(lit)];
  if (value === undefined || value === 0) return null;
  return value === (lit > 0 ? 1 : -1);
}

function variableValue(model: number[] | null, id: number): boolean | null {
  if (!model) return null;
  const value = model[id];
  if (value === undefined || value === 0) return null;
  return value === 1;
}

function groupOf(formula: Formula, key: string): { key: string; title: string; rule: string } {
  return formula.groups.find((group) => group.key === key) ?? { key, title: key, rule: "" };
}

function clauseEvaluation(ctx: InspectionContext, literals: LiteralView[], satisfied: boolean | null): InspectFact {
  if (ctx.model === null) {
    return fact(
      "Проверка",
      ctx.witness
        ? "модель не назначена: объект не связан с дизъюнктом"
        : "модели нет: дизъюнкт остаётся требованием без декодированного объекта",
      "muted",
    );
  }
  if (!satisfied) return fact("В модели", "дизъюнкт ложен — модель не подходит", "bad");
  const trueLiteral = literals.find((literal) => literal.truth === true);
  if (!trueLiteral) return fact("В модели", "дизъюнкт истинен", "ok");
  const variable = ctx.formula.vars[trueLiteral.id - 1];
  const name = variable?.name ?? `x${trueLiteral.id}`;
  return fact("В модели", `дизъюнкт истинен: выполнен литерал ${trueLiteral.lit < 0 ? "¬" : ""}${name}`, "ok");
}

function buildClauseInspection(ctx: InspectionContext, index: number, spec: ClauseSpec | null): Inspection | null {
  const clause = ctx.formula.clauses[index];
  if (!clause) return null;
  const group = groupOf(ctx.formula, clause.group);
  const literals: LiteralView[] = clause.lits.map((lit) => ({
    lit,
    id: Math.abs(lit),
    tex: literalTex(ctx.formula, lit),
    truth: truthOf(ctx.model, lit),
  }));
  const seen = new Set<number>();
  const variables: VariableView[] = [];
  for (const lit of clause.lits) {
    const id = Math.abs(lit);
    if (seen.has(id)) continue;
    seen.add(id);
    variables.push({
      id,
      tex: varTex(ctx.formula, id),
      value: variableValue(ctx.model, id),
    });
  }
  const satisfied = ctx.model ? literals.some((literal) => literal.truth === true) : null;
  const facts = [...(spec?.facts ?? [])];
  facts.push(clauseEvaluation(ctx, literals, satisfied));
  return {
    kind: "clause",
    clauseIndex: index,
    variableId: null,
    groupKey: clause.group,
    groupTitle: group.title,
    groupRule: group.rule,
    title: spec?.title ?? group.title ?? `Дизъюнкт ${index + 1}`,
    semantic: spec?.semantic ?? (group.rule || "Дизъюнкт группы ограничений."),
    tex: clauseTex(ctx.formula, clause.lits),
    literals,
    variables,
    facts,
    highlights: spec?.highlights ?? {},
    satisfied,
    relatedClauses: [],
  };
}

function buildVariableInspection(ctx: InspectionContext, id: number, spec: VariableSpec | null): Inspection | null {
  const variable = ctx.formula.vars[id - 1];
  if (!variable) return null;
  const group = groupOf(ctx.formula, variable.group);
  const value = variableValue(ctx.model, id);
  const relatedClauses = ctx.formula.clauses.flatMap((clause, index) =>
    clause.lits.some((lit) => Math.abs(lit) === id) ? [index] : [],
  );
  const facts = [...(spec?.facts ?? [])];
  if (value === null) facts.push(fact("В модели", "переменная не назначена", "muted"));
  else facts.push(fact("В модели", `значение ${value ? 1 : 0}`, value ? "ok" : "muted"));
  return {
    kind: "variable",
    clauseIndex: null,
    variableId: id,
    groupKey: variable.group,
    groupTitle: group.title,
    groupRule: group.rule,
    title: spec?.title ?? variable.name,
    semantic: spec?.semantic ?? (group.rule || "Переменная кодировки."),
    tex: varTex(ctx.formula, id),
    literals: [{ lit: id, id, tex: varTex(ctx.formula, id), truth: value }],
    variables: [{ id, tex: varTex(ctx.formula, id), value }],
    facts,
    highlights: spec?.highlights ?? {},
    satisfied: null,
    relatedClauses,
  };
}

/* -------------------------------------------------------------------------- */
/* Coloring                                                                   */
/* -------------------------------------------------------------------------- */

function parseColorVar(formula: Formula, id: number): { v: number; c: number } | null {
  const match = /^x(\d+)c(\d+)$/.exec(formula.vars[id - 1]?.name ?? "");
  if (!match) return null;
  return { v: Number(match[1]) - 1, c: Number(match[2]) - 1 };
}

function colorClauseSpec(ctx: ContextOf<"color">, clause: Clause): ClauseSpec | null {
  const refs: Array<{ v: number; c: number; pos: boolean }> = [];
  for (const lit of clause.lits) {
    const ref = parseColorVar(ctx.formula, Math.abs(lit));
    if (!ref) return null;
    refs.push({ ...ref, pos: lit > 0 });
  }
  if (!refs.length) return null;
  const vertices = [...new Set(refs.map((ref) => ref.v))];
  const colors = [...new Set(refs.map((ref) => ref.c))];
  const witness = ctx.witness;
  if (clause.group === "edge") {
    if (refs.length !== 2 || refs.some((ref) => ref.pos) || refs[0].c !== refs[1].c) return null;
    const [a, b] = refs;
    if (a.v === b.v) return null;
    const u = Math.min(a.v, b.v);
    const v = Math.max(a.v, b.v);
    const color = a.c;
    const facts: InspectFact[] = [];
    if (witness) {
      facts.push(
        fact("Цвета в объекте", `v${a.v + 1} → ${witness.colors[a.v] + 1}, v${b.v + 1} → ${witness.colors[b.v] + 1}`),
      );
    }
    return {
      title: `Ребро ${u + 1}–${v + 1} · цвет ${color + 1}`,
      semantic: `Если вершина ${a.v + 1} получит цвет ${color + 1}, вершина ${b.v + 1} не может получить тот же цвет: концы ребра ${u + 1}–${v + 1} обязаны различаться.`,
      highlights: { vertices: [a.v, b.v], edges: [[u, v]], color },
      facts,
    };
  }
  if (clause.group === "vertex") {
    if (vertices.length !== 1) return null;
    const vertex = vertices[0];
    const actualColor = witness ? witness.colors[vertex] : -1;
    const highlights: Highlights = { vertices: [vertex] };
    if (actualColor >= 0) highlights.color = actualColor;
    const facts: InspectFact[] = [];
    if (witness) {
      facts.push(fact("Цвет в объекте", `вершина ${vertex + 1} → цвет ${actualColor + 1}`));
    }
    if (refs.every((ref) => ref.pos)) {
      return {
        title: `Вершина ${vertex + 1} · хотя бы один цвет`,
        semantic: `Вершина ${vertex + 1} должна получить хотя бы один из цветов ${colors.map((c) => c + 1).join(", ")}.`,
        highlights,
        facts,
      };
    }
    if (refs.length === 2 && refs.every((ref) => !ref.pos) && colors.length === 2) {
      return {
        title: `Вершина ${vertex + 1} · не два цвета`,
        semantic: `Вершина ${vertex + 1} не может одновременно иметь цвета ${colors[0] + 1} и ${colors[1] + 1}: выбирается ровно один цвет.`,
        highlights,
        facts,
      };
    }
  }
  return null;
}

function colorVarSpec(ctx: ContextOf<"color">, id: number): VariableSpec | null {
  const ref = parseColorVar(ctx.formula, id);
  if (!ref) return null;
  const facts: InspectFact[] = [];
  if (ctx.witness) {
    const actual = ctx.witness.colors[ref.v];
    facts.push(fact("Цвет в объекте", `вершина ${ref.v + 1} → цвет ${actual + 1}`, actual === ref.c ? "ok" : "muted"));
  }
  return {
    title: `Вершина ${ref.v + 1} · цвет ${ref.c + 1}`,
    semantic: `x(${ref.v + 1},${ref.c + 1}) истинна, если вершина ${ref.v + 1} покрашена в цвет ${ref.c + 1}.`,
    highlights: { vertices: [ref.v], color: ref.c },
    facts,
  };
}

/* -------------------------------------------------------------------------- */
/* Hamiltonian cycle                                                          */
/* -------------------------------------------------------------------------- */

function parseHamiltonVar(formula: Formula, id: number): { v: number; p: number } | null {
  const match = /^v(\d+)p(\d+)$/.exec(formula.vars[id - 1]?.name ?? "");
  if (!match) return null;
  return { v: Number(match[1]) - 1, p: Number(match[2]) };
}

function positionOf(witness: HamiltonWitness, vertex: number): number {
  return witness.order.indexOf(vertex);
}

function hamiltonClauseSpec(ctx: ContextOf<"hamilton">, clause: Clause): ClauseSpec | null {
  const refs: Array<{ v: number; p: number; pos: boolean }> = [];
  for (const lit of clause.lits) {
    const ref = parseHamiltonVar(ctx.formula, Math.abs(lit));
    if (!ref) return null;
    refs.push({ ...ref, pos: lit > 0 });
  }
  if (!refs.length) return null;
  const witness = ctx.witness;
  const n = ctx.input.n;
  if (clause.group === "place") {
    const vertices = [...new Set(refs.map((ref) => ref.v))];
    if (vertices.length !== 1) return null;
    const vertex = vertices[0];
    const facts: InspectFact[] = [];
    const highlights: Highlights = { vertices: [vertex] };
    if (witness) {
      const position = positionOf(witness, vertex);
      highlights.positions = position >= 0 ? [position] : [];
      facts.push(fact("Место в объекте", `вершина ${vertex + 1} стоит на позиции ${position + 1}`));
    }
    if (refs.every((ref) => ref.pos)) {
      return {
        title: `Вершина ${vertex + 1} · есть место`,
        semantic: `Вершина ${vertex + 1} должна занять хотя бы одну из ${n} позиций цикла.`,
        highlights,
        facts,
      };
    }
    if (refs.length === 2 && refs.every((ref) => !ref.pos)) {
      const positions = refs.map((ref) => ref.p + 1).join(" и ");
      return {
        title: `Вершина ${vertex + 1} · не два места`,
        semantic: `Вершина ${vertex + 1} не может стоять сразу на позициях ${positions}: место у неё одно.`,
        highlights,
        facts,
      };
    }
    return null;
  }
  if (clause.group === "position") {
    const positions = [...new Set(refs.map((ref) => ref.p))];
    if (positions.length !== 1) return null;
    const position = positions[0];
    const facts: InspectFact[] = [];
    const highlights: Highlights = { positions: [position] };
    if (witness) {
      const vertex = witness.order[position];
      if (vertex !== undefined) {
        highlights.vertices = [vertex];
        facts.push(fact("Вершина на месте", `позицию ${position + 1} занимает v${vertex + 1}`));
      }
    }
    if (refs.every((ref) => ref.pos)) {
      return {
        title: `Позиция ${position + 1} · есть вершина`,
        semantic: `Позиция ${position + 1} должна быть занята хотя бы одной из ${n} вершин.`,
        highlights,
        facts,
      };
    }
    if (refs.length === 2 && refs.every((ref) => !ref.pos)) {
      return {
        title: `Позиция ${position + 1} · одна вершина`,
        semantic: `На позиции ${position + 1} не могут стоять одновременно вершины ${refs[0].v + 1} и ${refs[1].v + 1}.`,
        highlights,
        facts,
      };
    }
    return null;
  }
  if (clause.group === "adjacent") {
    if (refs.length !== 2 || refs.some((ref) => ref.pos)) return null;
    let from = refs[0];
    let to = refs[1];
    if (to.p !== (from.p + 1) % n) {
      if (from.p === (to.p + 1) % n) [from, to] = [to, from];
      else return null;
    }
    const u = from.v;
    const v = to.v;
    const facts: InspectFact[] = [];
    if (witness) {
      const pu = positionOf(witness, u);
      const pv = positionOf(witness, v);
      const actualFrom = witness.order[from.p];
      const actualTo = witness.order[to.p];
      facts.push(fact("Места в объекте", `v${u + 1} на позиции ${pu + 1}, v${v + 1} на позиции ${pv + 1}`));
      if (actualFrom !== undefined && actualTo !== undefined) {
        facts.push(
          fact(
            "Соседство",
            `на позициях ${from.p + 1} и ${to.p + 1} стоят v${actualFrom + 1} и v${actualTo + 1} — они соединены ребром`,
            "ok",
          ),
        );
      }
    }
    return {
      title: `Несмежные v${u + 1} и v${v + 1} · позиции ${from.p + 1}→${to.p + 1}`,
      semantic: `Если вершина ${u + 1} стоит на позиции ${from.p + 1}, вершина ${v + 1} не может стоять на следующей позиции ${to.p + 1}: в графе нет ребра ${u + 1}–${v + 1}.`,
      highlights: { vertices: [u, v], positions: [from.p, to.p] },
      facts,
    };
  }
  if (clause.group === "anchor") {
    if (refs.length !== 1 || !refs[0].pos || refs[0].v !== 0 || refs[0].p !== 0) return null;
    const facts: InspectFact[] = [];
    if (witness) facts.push(fact("В объекте", `позиция 1 занята v${witness.order[0] + 1}`, "ok"));
    return {
      title: "Якорь цикла",
      semantic: "Вершина 1 закреплена на позиции 1: это поворот цикла, а не потеря общности.",
      highlights: { vertices: [0], positions: [0] },
      facts,
    };
  }
  return null;
}

function hamiltonVarSpec(ctx: ContextOf<"hamilton">, id: number): VariableSpec | null {
  const ref = parseHamiltonVar(ctx.formula, id);
  if (!ref) return null;
  const facts: InspectFact[] = [];
  if (ctx.witness) {
    const actual = positionOf(ctx.witness, ref.v);
    facts.push(
      fact("Место в объекте", `вершина ${ref.v + 1} стоит на позиции ${actual + 1}`, actual === ref.p ? "ok" : "muted"),
    );
  }
  return {
    title: `Вершина ${ref.v + 1} · позиция ${ref.p + 1}`,
    semantic: `p(${ref.v + 1},${ref.p + 1}) истинна, если вершина ${ref.v + 1} стоит на позиции ${ref.p + 1} искомого цикла.`,
    highlights: { vertices: [ref.v], positions: [ref.p] },
    facts,
  };
}

/* -------------------------------------------------------------------------- */
/* DFA synthesis                                                              */
/* -------------------------------------------------------------------------- */

type DfaRef =
  | { type: "transition"; q: number; c: number; p: number }
  | { type: "accept"; q: number }
  | { type: "trace"; w: number; i: number; q: number };

function parseDfaVar(formula: Formula, id: number): DfaRef | null {
  const name = formula.vars[id - 1]?.name ?? "";
  let match = /^t(\d+)([ab])(\d+)$/.exec(name);
  if (match) return { type: "transition", q: Number(match[1]), c: match[2] === "a" ? 0 : 1, p: Number(match[3]) };
  match = /^f(\d+)$/.exec(name);
  if (match) return { type: "accept", q: Number(match[1]) };
  match = /^r(\d+)_(\d+)_(\d+)$/.exec(name);
  if (match) return { type: "trace", w: Number(match[1]), i: Number(match[2]), q: Number(match[3]) };
  return null;
}

function wordText(ctx: ContextOf<"automaton">, w: number): string {
  const text = ctx.input.words[w]?.text ?? "";
  return text === "" ? "ε" : text;
}

function dfaClauseSpec(ctx: ContextOf<"automaton">, clause: Clause): ClauseSpec | null {
  const refs: Array<{ ref: DfaRef; pos: boolean }> = [];
  for (const lit of clause.lits) {
    const ref = parseDfaVar(ctx.formula, Math.abs(lit));
    if (!ref) return null;
    refs.push({ ref, pos: lit > 0 });
  }
  if (!refs.length) return null;
  const witness = ctx.witness;
  const facts: InspectFact[] = [];
  if (clause.group === "transition") {
    if (!refs.every(({ ref }) => ref.type === "transition")) return null;
    const transitions = refs.map(({ ref }) => ref as Extract<DfaRef, { type: "transition" }>);
    const q = transitions[0].q;
    const c = transitions[0].c;
    if (transitions.some((ref) => ref.q !== q || ref.c !== c)) return null;
    const letter = c === 0 ? "a" : "b";
    if (witness) facts.push(fact("Переход в объекте", `q${q} —${letter}→ q${witness.next[q][c]}`));
    if (refs.every(({ pos }) => pos)) {
      return {
        title: `Переход q${q} · буква ${letter}`,
        semantic: `Из состояния q${q} по букве ${letter} должен быть хотя бы один переход.`,
        highlights: { states: [q], transitions: transitions.map(({ q: from, c: via, p }) => ({ q: from, c: via, p })) },
        facts,
      };
    }
    if (refs.length === 2 && refs.every(({ pos }) => !pos) && transitions[0].p !== transitions[1].p) {
      return {
        title: `Переход q${q} · буква ${letter} · один`,
        semantic: `У состояния q${q} по букве ${letter} не может быть одновременно переходов в q${transitions[0].p} и q${transitions[1].p}.`,
        highlights: {
          states: [q, transitions[0].p, transitions[1].p],
          transitions: transitions.map(({ q: from, c: via, p }) => ({ q: from, c: via, p })),
        },
        facts,
      };
    }
    return null;
  }
  if (clause.group === "trace") {
    if (!refs.every(({ ref }) => ref.type === "trace")) return null;
    const traces = refs.map(({ ref }) => ref as Extract<DfaRef, { type: "trace" }>);
    const w = traces[0].w;
    const i = traces[0].i;
    if (traces.some((ref) => ref.w !== w || ref.i !== i)) return null;
    const word = wordText(ctx, w);
    const states = traces.map((ref) => ref.q);
    const trace = witness?.traces[w];
    if (trace) {
      facts.push(fact("Прогон в объекте", trace.states.map((q) => `q${q}`).join(" → ")));
      const at = trace.states[i];
      if (at !== undefined) facts.push(fact(`Шаг ${i + 1}`, `слово ${word} находится в q${at}`));
    }
    if (i === 0 && refs.length === 1) {
      if (refs[0].pos && traces[0].q === 0) {
        return {
          title: `Старт слова ${word}`,
          semantic: `Слово ${word} стартует в выделенном начальном состоянии q0.`,
          highlights: { states: [0], words: [w] },
          facts,
        };
      }
      if (!refs[0].pos && traces[0].q !== 0) {
        return {
          title: `Старт слова ${word} · не q${traces[0].q}`,
          semantic: `Прогон слова ${word} не может стартовать в q${traces[0].q}: стартовое состояние всегда q0.`,
          highlights: { states: [traces[0].q, 0], words: [w] },
          facts,
        };
      }
      return null;
    }
    if (refs.every(({ pos }) => pos) && refs.length > 1) {
      return {
        title: `Слово ${word} · шаг ${i} · какое-то состояние`,
        semantic: `После ${i} букв слово ${word} обязано находиться хотя бы в одном из ${states.length} состояний.`,
        highlights: { states: trace ? [trace.states[i]] : states, words: [w] },
        facts,
      };
    }
    if (refs.length === 2 && refs.every(({ pos }) => !pos) && traces[0].q !== traces[1].q) {
      return {
        title: `Слово ${word} · шаг ${i} · одно состояние`,
        semantic: `После ${i} букв слово ${word} не может находиться одновременно в q${traces[0].q} и q${traces[1].q}.`,
        highlights: { states: [traces[0].q, traces[1].q], words: [w] },
        facts,
      };
    }
    return null;
  }
  if (clause.group === "step") {
    const transitionEntry = refs.find(({ ref }) => ref.type === "transition");
    const traceEntries = refs.filter(({ ref }) => ref.type === "trace");
    if (!transitionEntry) return null;
    if (transitionEntry.ref.type !== "transition" || traceEntries.length !== 2) return null;
    const transition = transitionEntry.ref;
    const from = traceEntries.find(({ ref, pos }) => ref.type === "trace" && !pos);
    const to = traceEntries.find(({ ref, pos }) => ref.type === "trace" && pos);
    if (!from || !to || from.ref.type !== "trace" || to.ref.type !== "trace") return null;
    // Step clauses keep the transition literal negative: ¬r(i,q) ∨ ¬t(q,c,p) ∨ r(i+1,p).
    if (transitionEntry.pos) return null;
    if (from.ref.i + 1 !== to.ref.i) return null;
    if (from.ref.q !== transition.q || to.ref.q !== transition.p) return null;
    const w = from.ref.w;
    const step = from.ref.i;
    const word = wordText(ctx, w);
    const letter = transition.c === 0 ? "a" : "b";
    const trace = witness?.traces[w];
    if (trace) {
      facts.push(fact("Прогон в объекте", `q${trace.states[step]} —${letter}→ q${trace.states[step + 1]}`));
    }
    return {
      title: `Слово ${word} · шаг ${step + 1} · q${transition.q} —${letter}→ q${transition.p}`,
      semantic: `Если слово ${word} после ${step} букв стоит в q${transition.q} и читает ${letter}, то дальше оно обязано попасть в q${transition.p}, куда ведёт переход t(q${transition.q},${letter},q${transition.p}).`,
      highlights: {
        states: [transition.q, transition.p],
        transitions: [{ q: transition.q, c: transition.c, p: transition.p }],
        words: [w],
      },
      facts,
    };
  }
  if (clause.group === "accept") {
    const traceEntry = refs.find(({ ref }) => ref.type === "trace");
    const acceptEntry = refs.find(({ ref }) => ref.type === "accept");
    if (!traceEntry || !acceptEntry || traceEntry.ref.type !== "trace" || acceptEntry.ref.type !== "accept")
      return null;
    const w = traceEntry.ref.w;
    const q = acceptEntry.ref.q;
    if (traceEntry.ref.q !== q) return null;
    const word = wordText(ctx, w);
    const accepted = ctx.input.words[w]?.accept ?? false;
    if (witness) {
      const trace = witness.traces[w];
      facts.push(
        fact(
          "Финал в объекте",
          trace
            ? `${word}: q${trace.states[trace.states.length - 1]}, ${trace.accept ? "принято" : "отвергнуто"}`
            : "прогон не построен",
        ),
      );
    }
    return {
      title: `Слово ${word} · финал q${q}`,
      semantic: `Если прогон слова ${word} заканчивается в q${q}, то состояние q${q} ${accepted ? "должно быть принимающим" : "не должно быть принимающим"}: словарь требует ${accepted ? "принять" : "отвергнуть"} слово.`,
      highlights: { states: [q], words: [w] },
      facts,
    };
  }
  return null;
}

function dfaVarSpec(ctx: ContextOf<"automaton">, id: number): VariableSpec | null {
  const ref = parseDfaVar(ctx.formula, id);
  if (!ref) return null;
  const facts: InspectFact[] = [];
  if (ref.type === "transition") {
    const letter = ref.c === 0 ? "a" : "b";
    if (ctx.witness) {
      const actual = ctx.witness.next[ref.q][ref.c];
      facts.push(fact("Переход в объекте", `q${ref.q} —${letter}→ q${actual}`, actual === ref.p ? "ok" : "muted"));
    }
    return {
      title: `Переход q${ref.q} —${letter}→ q${ref.p}`,
      semantic: `t(q${ref.q},${letter},q${ref.p}) истинна, если из q${ref.q} по букве ${letter} автомат идёт в q${ref.p}.`,
      highlights: { states: [ref.q, ref.p], transitions: [{ q: ref.q, c: ref.c, p: ref.p }] },
      facts,
    };
  }
  if (ref.type === "accept") {
    if (ctx.witness) {
      facts.push(
        fact(
          "Приём в объекте",
          `q${ref.q} ${ctx.witness.accepting[ref.q] ? "принимает" : "не принимает"}`,
          ctx.witness.accepting[ref.q] ? "ok" : "muted",
        ),
      );
    }
    return {
      title: `Состояние q${ref.q} · приём`,
      semantic: `f(q${ref.q}) истинна, если q${ref.q} — принимающее состояние.`,
      highlights: { states: [ref.q] },
      facts,
    };
  }
  const word = wordText(ctx, ref.w);
  if (ctx.witness) {
    const trace = ctx.witness.traces[ref.w];
    const at = trace?.states[ref.i];
    if (at !== undefined) {
      facts.push(
        fact("Состояние в объекте", `после ${ref.i} букв слова ${word}: q${at}`, at === ref.q ? "ok" : "muted"),
      );
    }
  }
  return {
    title: `Слово ${word} · шаг ${ref.i} · q${ref.q}`,
    semantic: `r(${ref.w},${ref.i},${ref.q}) говорит, что после ${ref.i} букв слово ${word} находится в состоянии q${ref.q}.`,
    highlights: { states: [ref.q], words: [ref.w] },
    facts,
  };
}

/* -------------------------------------------------------------------------- */
/* Decision tree                                                              */
/* -------------------------------------------------------------------------- */

type TreeRef =
  | { type: "test"; node: number; variable: number }
  | { type: "label"; leaf: number }
  | { type: "reach"; row: number; node: number };

function parseTreeVar(formula: Formula, id: number): TreeRef | null {
  const name = formula.vars[id - 1]?.name ?? "";
  let match = /^d(\d+)v(\d+)$/.exec(name);
  if (match) return { type: "test", node: Number(match[1]), variable: Number(match[2]) - 1 };
  match = /^l(\d+)$/.exec(name);
  if (match) return { type: "label", leaf: Number(match[1]) };
  match = /^r(\d+)_(\d+)$/.exec(name);
  if (match) return { type: "reach", row: Number(match[1]), node: Number(match[2]) };
  return null;
}

function bitsOfRow(row: number): string {
  return row.toString(2).padStart(3, "0");
}

function bitOfRow(row: number, variable: number): number {
  return (row >> (2 - variable)) & 1;
}

function treePath(witness: TreeWitness, row: number): number[] {
  const nodes = [0];
  let node = 0;
  while (node < witness.leavesFrom) {
    const test = witness.tests[node];
    if (test === undefined || test < 0) break;
    node = bitOfRow(row, test) === 0 ? 2 * node + 1 : 2 * node + 2;
    nodes.push(node);
  }
  return nodes;
}

function treePathFact(ctx: ContextOf<"tree">, row: number): InspectFact | null {
  if (!ctx.witness) return null;
  const path = treePath(ctx.witness, row);
  const leaf = path[path.length - 1];
  return fact(
    "Путь в объекте",
    `${path.map((node) => node + 1).join(" → ")} · метка листа ${ctx.witness.labels[leaf]}, f = ${ctx.input.f[row]}`,
    ctx.witness.labels[leaf] === ctx.input.f[row] ? "ok" : "bad",
  );
}

function treeClauseSpec(ctx: ContextOf<"tree">, clause: Clause): ClauseSpec | null {
  const refs: Array<{ ref: TreeRef; pos: boolean }> = [];
  for (const lit of clause.lits) {
    const ref = parseTreeVar(ctx.formula, Math.abs(lit));
    if (!ref) return null;
    refs.push({ ref, pos: lit > 0 });
  }
  if (!refs.length) return null;
  const witness = ctx.witness;
  const facts: InspectFact[] = [];
  if (clause.group === "test") {
    if (!refs.every(({ ref }) => ref.type === "test")) return null;
    const tests = refs.map(({ ref }) => ref as Extract<TreeRef, { type: "test" }>);
    const node = tests[0].node;
    if (tests.some((ref) => ref.node !== node)) return null;
    if (witness) facts.push(fact("Тест в объекте", `узел ${node + 1} проверяет x${witness.tests[node] + 1}`));
    if (refs.every(({ pos }) => pos)) {
      return {
        title: `Узел ${node + 1} · выбор теста`,
        semantic: `Внутренний узел ${node + 1} должен проверять хотя бы одну из переменных x1, x2, x3.`,
        highlights: { treeNodes: [node] },
        facts,
      };
    }
    if (refs.length === 2 && refs.every(({ pos }) => !pos) && tests[0].variable !== tests[1].variable) {
      return {
        title: `Узел ${node + 1} · один тест`,
        semantic: `Узел ${node + 1} не может проверять одновременно x${tests[0].variable + 1} и x${tests[1].variable + 1}: тест выбирается ровно один.`,
        highlights: { treeNodes: [node] },
        facts,
      };
    }
    return null;
  }
  if (clause.group === "root") {
    if (refs.length !== 1 || !refs[0].pos || refs[0].ref.type !== "reach" || refs[0].ref.node !== 0) return null;
    const row = refs[0].ref.row;
    const pathFact = treePathFact(ctx, row);
    if (pathFact) facts.push(pathFact);
    return {
      title: `Набор ${bitsOfRow(row)} · корень`,
      semantic: `Набор ${bitsOfRow(row)} стартует в корне дерева.`,
      highlights: { treeNodes: [0], rows: [row] },
      facts,
    };
  }
  if (clause.group === "leaf") {
    const reach = refs.find(({ ref }) => ref.type === "reach");
    const label = refs.find(({ ref }) => ref.type === "label");
    if (!reach || !label || reach.ref.type !== "reach" || label.ref.type !== "label") return null;
    const row = reach.ref.row;
    const leaf = label.ref.leaf;
    if (reach.ref.node !== leaf) return null;
    const pathFact = treePathFact(ctx, row);
    if (pathFact) facts.push(pathFact);
    if (witness) facts.push(fact("Метка в объекте", `лист ${leaf + 1} имеет метку ${witness.labels[leaf]}`));
    return {
      title: `Набор ${bitsOfRow(row)} · лист ${leaf + 1}`,
      semantic: `Если набор ${bitsOfRow(row)} дошёл до листа ${leaf + 1}, метка этого листа обязана равняться f = ${ctx.input.f[row]}.`,
      highlights: { treeNodes: [leaf], rows: [row] },
      facts,
    };
  }
  if (clause.group === "path") {
    const testEntry = refs.find(({ ref }) => ref.type === "test");
    if (testEntry && testEntry.ref.type === "test") {
      const reaches = refs.filter(({ ref }) => ref.type === "reach");
      if (reaches.length !== 2) return null;
      const parent = reaches.find(({ pos }) => !pos);
      const child = reaches.find(({ pos }) => pos);
      if (!parent || !child || parent.ref.type !== "reach" || child.ref.type !== "reach") return null;
      if (parent.ref.row !== child.ref.row) return null;
      const row = parent.ref.row;
      const node = parent.ref.node;
      const next = child.ref.node;
      const test = testEntry.ref;
      if (test.node !== node) return null;
      const bit = bitOfRow(row, test.variable);
      const expected = bit === 0 ? 2 * node + 1 : 2 * node + 2;
      if (next !== expected) return null;
      const pathFact = treePathFact(ctx, row);
      if (pathFact) facts.push(pathFact);
      if (witness) facts.push(fact("Тест в объекте", `узел ${node + 1} проверяет x${witness.tests[node] + 1}`));
      return {
        title: `Набор ${bitsOfRow(row)} · узел ${node + 1} → ${next + 1}`,
        semantic: `Если узел ${node + 1} проверяет x${test.variable + 1} и бит набора ${bitsOfRow(row)} равен ${bit}, набор обязан перейти в узел ${next + 1}.`,
        highlights: { treeNodes: [node, next], rows: [row] },
        facts,
      };
    }
    if (!refs.every(({ ref }) => ref.type === "reach")) return null;
    const reaches = refs.map(({ ref }) => ref as Extract<TreeRef, { type: "reach" }>);
    const row = reaches[0].row;
    if (reaches.some((ref) => ref.row !== row)) return null;
    const pathFact = treePathFact(ctx, row);
    if (pathFact) facts.push(pathFact);
    if (refs.length === 2) {
      if (!refs.some(({ pos }) => pos)) {
        const [a, b] = reaches;
        if (a.node === b.node) return null;
        return {
          title: `Набор ${bitsOfRow(row)} · два ребёнка`,
          semantic: `Набор ${bitsOfRow(row)} не может находиться одновременно в двух разных ветвях: через узел ${Math.max(a.node, b.node) + 1} выбирается один путь.`,
          highlights: { treeNodes: [a.node, b.node], rows: [row] },
          facts,
        };
      }
      const parentEntry = refs.find(({ pos }) => pos);
      const childEntry = refs.find(({ pos }) => !pos);
      if (!childEntry || !parentEntry) return null;
      const c = reaches.find((ref) => ref.node === (childEntry.ref as Extract<TreeRef, { type: "reach" }>).node);
      const p = reaches.find((ref) => ref.node === (parentEntry.ref as Extract<TreeRef, { type: "reach" }>).node);
      if (!c || !p) return null;
      if (c.node !== 2 * p.node + 1 && c.node !== 2 * p.node + 2) return null;
      return {
        title: `Набор ${bitsOfRow(row)} · вход в узел ${c.node + 1}`,
        semantic: `Набор ${bitsOfRow(row)} может попасть в узел ${c.node + 1} только через родителя ${p.node + 1}.`,
        highlights: { treeNodes: [p.node, c.node], rows: [row] },
        facts,
      };
    }
    if (refs.length === 3) {
      const negative = refs.find(({ pos }) => !pos);
      const positive = refs.filter(({ pos }) => pos).map(({ ref }) => ref as Extract<TreeRef, { type: "reach" }>);
      if (!negative || positive.length !== 2 || negative.ref.type !== "reach") return null;
      const node = negative.ref.node;
      const children = new Set(positive.map((ref) => ref.node));
      if (!children.has(2 * node + 1) || !children.has(2 * node + 2)) return null;
      return {
        title: `Набор ${bitsOfRow(row)} · развилка узла ${node + 1}`,
        semantic: `Дойдя до узла ${node + 1}, набор ${bitsOfRow(row)} обязан спуститься хотя бы в одного из детей ${2 * node + 2} или ${2 * node + 3}.`,
        highlights: { treeNodes: [node, 2 * node + 1, 2 * node + 2], rows: [row] },
        facts,
      };
    }
  }
  return null;
}

function treeVarSpec(ctx: ContextOf<"tree">, id: number): VariableSpec | null {
  const ref = parseTreeVar(ctx.formula, id);
  if (!ref) return null;
  const facts: InspectFact[] = [];
  if (ref.type === "test") {
    if (ctx.witness) {
      facts.push(
        fact(
          "Тест в объекте",
          `узел ${ref.node + 1} проверяет x${ctx.witness.tests[ref.node] + 1}`,
          ctx.witness.tests[ref.node] === ref.variable ? "ok" : "muted",
        ),
      );
    }
    return {
      title: `Узел ${ref.node + 1} · тест x${ref.variable + 1}`,
      semantic: `d(${ref.node + 1},${ref.variable + 1}) истинна, если узел ${ref.node + 1} проверяет переменную x${ref.variable + 1}.`,
      highlights: { treeNodes: [ref.node] },
      facts,
    };
  }
  if (ref.type === "label") {
    if (ctx.witness) {
      facts.push(fact("Метка в объекте", `лист ${ref.leaf + 1} → ${ctx.witness.labels[ref.leaf]}`));
    }
    return {
      title: `Лист ${ref.leaf + 1} · метка`,
      semantic: `l(${ref.leaf + 1}) истинна, если лист ${ref.leaf + 1} помечен 1, и ложна для метки 0.`,
      highlights: { treeNodes: [ref.leaf] },
      facts,
    };
  }
  if (ctx.witness) {
    const path = treePath(ctx.witness, ref.row);
    facts.push(
      fact("Путь в объекте", path.map((node) => node + 1).join(" → "), path.includes(ref.node) ? "ok" : "muted"),
    );
  }
  return {
    title: `Набор ${bitsOfRow(ref.row)} · узел ${ref.node + 1}`,
    semantic: `r(${ref.row},${ref.node + 1}) истинна, если набор ${bitsOfRow(ref.row)} проходит через узел ${ref.node + 1}.`,
    highlights: { treeNodes: [ref.node], rows: [ref.row] },
    facts,
  };
}

/* -------------------------------------------------------------------------- */
/* Circuit synthesis                                                          */
/* -------------------------------------------------------------------------- */

type CircuitRef =
  | { type: "type"; gate: number; gateType: GateType }
  | { type: "selector"; slot: "a" | "b"; gate: number; wire: number }
  | { type: "gateValue"; slot: "a" | "b"; gate: number; row: number }
  | { type: "value"; gate: number; row: number }
  | { type: "useB"; later: number; gate: number };

function parseCircuitVar(formula: Formula, id: number): CircuitRef | null {
  const name = formula.vars[id - 1]?.name ?? "";
  let match = /^g(\d+)(AND|OR|XOR|NOT)$/.exec(name);
  if (match) return { type: "type", gate: Number(match[1]) - 1, gateType: match[2] as GateType };
  match = /^([ab])(\d+)w(\d+)$/.exec(name);
  if (match)
    return {
      type: "selector",
      slot: match[1] as "a" | "b",
      gate: Number(match[2]) - 1,
      wire: Number(match[3]) - 1,
    };
  match = /^(av|bv)(\d+)r(\d+)$/.exec(name);
  if (match)
    return {
      type: "gateValue",
      slot: match[1] === "av" ? "a" : "b",
      gate: Number(match[2]) - 1,
      row: Number(match[3]),
    };
  match = /^v(\d+)r(\d+)$/.exec(name);
  if (match) return { type: "value", gate: Number(match[1]) - 1, row: Number(match[2]) };
  match = /^u(\d+)g(\d+)$/.exec(name);
  if (match) return { type: "useB", later: Number(match[1]) - 1, gate: Number(match[2]) - 1 };
  return null;
}

function wireName(wire: number): string {
  return wire < 3 ? `x${wire + 1}` : `g${wire - 2}`;
}

function valueName(value: boolean): string {
  return value ? "1" : "0";
}

function wireValue(witness: CircuitWitness, wire: number, row: number): boolean | null {
  const values = witness.values[wire];
  if (!values) return null;
  return values[row] ?? null;
}

function circuitClauseSpec(ctx: GateContext, clause: Clause): ClauseSpec | null {
  const entries: Array<{ ref: CircuitRef; pos: boolean }> = [];
  for (const lit of clause.lits) {
    const ref = parseCircuitVar(ctx.formula, Math.abs(lit));
    if (!ref) return null;
    entries.push({ ref, pos: lit > 0 });
  }
  if (!entries.length) return null;
  const witness = ctx.witness;
  const facts: InspectFact[] = [];
  if (clause.group === "type") {
    if (!entries.every(({ ref }) => ref.type === "type")) return null;
    const types = entries.map(({ ref }) => ref as Extract<CircuitRef, { type: "type" }>);
    const gate = types[0].gate;
    if (types.some((ref) => ref.gate !== gate)) return null;
    if (witness) facts.push(fact("Тип в объекте", `g${gate + 1} = ${witness.gates[gate].type}`));
    if (entries.every(({ pos }) => pos)) {
      return {
        title: `Вентиль g${gate + 1} · хотя бы один тип`,
        semantic: `У вентиля g${gate + 1} должен быть выбран хотя бы один тип из AND, OR, XOR, NOT.`,
        highlights: { gates: [gate] },
        facts,
      };
    }
    if (entries.length === 2 && entries.every(({ pos }) => !pos) && types[0].gateType !== types[1].gateType) {
      return {
        title: `Вентиль g${gate + 1} · один тип`,
        semantic: `Вентиль g${gate + 1} не может быть одновременно ${types[0].gateType} и ${types[1].gateType}: тип выбирается ровно один.`,
        highlights: { gates: [gate] },
        facts,
      };
    }
    return null;
  }
  if (clause.group === "inputs") {
    if (!entries.every(({ ref }) => ref.type === "selector")) return null;
    const selectors = entries.map(({ ref }) => ref as Extract<CircuitRef, { type: "selector" }>);
    const gate = selectors[0].gate;
    const slot = selectors[0].slot;
    if (selectors.some((ref) => ref.gate !== gate || ref.slot !== slot)) return null;
    if (witness) {
      const actual = slot === "a" ? witness.gates[gate].a : witness.gates[gate].b;
      facts.push(fact("Вход в объекте", `g${gate + 1}.${slot} = ${wireName(actual)}`));
    }
    if (entries.every(({ pos }) => pos)) {
      return {
        title: `Вентиль g${gate + 1} · вход ${slot}`,
        semantic: `Вентиль g${gate + 1} обязан выбрать вход ${slot} хотя бы с одного из ${selectors.length} более ранних проводов.`,
        highlights: { gates: [gate] },
        facts,
      };
    }
    if (entries.length === 2 && entries.every(({ pos }) => !pos) && selectors[0].wire !== selectors[1].wire) {
      return {
        title: `Вентиль g${gate + 1} · один провод ${slot}`,
        semantic: `Вентиль g${gate + 1} не может брать вход ${slot} сразу с проводов ${wireName(selectors[0].wire)} и ${wireName(selectors[1].wire)}.`,
        highlights: { gates: [gate] },
        facts,
      };
    }
    return null;
  }
  if (clause.group === "unary") {
    const typeEntry = entries.find(({ ref }) => ref.type === "type");
    if (!typeEntry) return null;
    if (typeEntry.ref.type !== "type" || typeEntry.ref.gateType !== "NOT") return null;
    const gate = typeEntry.ref.gate;
    const selectors = entries.filter(({ ref }) => ref.type === "selector");
    if (selectors.length !== 2) return null;
    const refs = selectors.map(({ ref }) => ref as Extract<CircuitRef, { type: "selector" }>);
    if (refs.some((ref) => ref.gate !== gate) || refs[0].wire !== refs[1].wire) return null;
    const wire = refs[0].wire;
    const subject = ctx.kind === "formula" ? "Операция" : "Вентиль";
    if (witness) {
      const item = witness.gates[gate];
      facts.push(
        fact(
          ctx.kind === "formula" ? "Операция в объекте" : "Вентиль в объекте",
          `g${gate + 1} = ${item.type}, a = ${wireName(item.a)}, b = ${wireName(item.b)}`,
          item.type === "NOT" ? "ok" : "muted",
        ),
      );
    }
    return {
      title: `${subject} g${gate + 1} · NOT: один вход`,
      semantic: `Если ${ctx.kind === "formula" ? "операция" : "вентиль"} g${gate + 1} имеет тип NOT, оба слота указывают на ${wireName(wire)}: у отрицания один вход.`,
      highlights: { gates: [gate] },
      facts,
    };
  }
  if (clause.group === "output") {
    if (entries.length !== 1 || entries[0].ref.type !== "value") return null;
    const { gate, row } = entries[0].ref;
    const required = ctx.input.f[row] === 1;
    if (witness) {
      facts.push(
        fact(
          "Выход в объекте",
          `на наборе ${bitsOfRow(row)} g${gate + 1} = ${valueName(witness.values[witness.output][row])}, f = ${valueName(required)}`,
          witness.values[witness.output][row] === required ? "ok" : "bad",
        ),
      );
    }
    return {
      title: `Выход · набор ${bitsOfRow(row)}`,
      semantic: `На наборе ${bitsOfRow(row)} выход последнего вентиля g${gate + 1} обязан равняться f = ${valueName(required)}.`,
      highlights: { gates: [gate], rows: [row] },
      facts,
    };
  }
  if (clause.group === "eval") {
    const typeEntry = entries.find(({ ref }) => ref.type === "type");
    if (typeEntry && typeEntry.ref.type === "type") {
      const gate = typeEntry.ref.gate;
      const gateType = typeEntry.ref.gateType;
      const av = entries.find(({ ref }) => ref.type === "gateValue" && ref.slot === "a");
      const bv = entries.find(({ ref }) => ref.type === "gateValue" && ref.slot === "b");
      const val = entries.find(({ ref }) => ref.type === "value");
      if (!av || !val || av.ref.type !== "gateValue" || val.ref.type !== "value") return null;
      const row = av.ref.row;
      if (av.ref.gate !== gate || val.ref.gate !== gate || val.ref.row !== row) return null;
      if (bv && bv.ref.type === "gateValue" && (bv.ref.gate !== gate || bv.ref.row !== row)) return null;
      const aBit = av.pos ? 0 : 1;
      const bBit = bv ? (bv.pos ? 0 : 1) : 0;
      const result = val.pos ? 0 : 1;
      if (witness) {
        facts.push(
          fact(
            "Вентиль в объекте",
            `g${gate + 1} = ${witness.gates[gate].type}, выход на наборе = ${valueName(witness.values[3 + gate][row])}`,
          ),
        );
      }
      const inputs = gateType === "NOT" ? `${aBit}` : `${aBit}, ${bBit}`;
      return {
        title: `Вентиль g${gate + 1} · ${gateType} · набор ${bitsOfRow(row)}`,
        semantic: `Если вентиль g${gate + 1} имеет тип ${gateType} и на наборе ${bitsOfRow(row)} его входы равны ${inputs}, то его выход обязан быть ${result}.`,
        highlights: { gates: [gate], rows: [row] },
        facts,
      };
    }
    const selectorEntry = entries.find(({ ref }) => ref.type === "selector");
    if (selectorEntry && selectorEntry.ref.type === "selector") {
      const selector = selectorEntry.ref;
      const target = entries.find(({ ref }) => ref.type === "gateValue");
      if (!target) return null;
      if (target.ref.type !== "gateValue") return null;
      const row = target.ref.row;
      const gate = selector.gate;
      if (target.ref.gate !== gate || target.ref.slot !== selector.slot) return null;
      const gates = new Set([gate]);
      if (selector.wire >= 3) gates.add(selector.wire - 3);
      if (witness) {
        const actual = selector.slot === "a" ? witness.gates[gate].a : witness.gates[gate].b;
        const sourceValue = wireValue(witness, selector.wire, row);
        facts.push(
          fact(
            "В объекте",
            `g${gate + 1}.${selector.slot} = ${wireName(actual)}; ${wireName(selector.wire)}(${bitsOfRow(row)}) = ${sourceValue === null ? "—" : valueName(sourceValue)}`,
          ),
        );
      }
      return {
        title: `Вентиль g${gate + 1} · вход ${selector.slot} ← ${wireName(selector.wire)} · набор ${bitsOfRow(row)}`,
        semantic: `Если вентиль g${gate + 1} берёт провод ${wireName(selector.wire)} как вход ${selector.slot}, то на наборе ${bitsOfRow(row)} значение входа ${selector.slot} равно значению этого провода.`,
        highlights: { gates: [...gates], rows: [row] },
        facts,
      };
    }
    return null;
  }
  if (clause.group === "usage") {
    const useEntries = entries.filter(({ ref }) => ref.type === "useB");
    if (!useEntries.length) return null;
    const useRefs = useEntries.map(({ ref }) => ref as Extract<CircuitRef, { type: "useB" }>);
    const gate = useRefs[0].gate;
    if (useRefs.some((ref) => ref.gate !== gate)) return null;
    if (entries.every(({ pos }) => pos)) {
      const later = new Set<number>(useRefs.map((ref) => ref.later));
      for (const entry of entries) {
        if (entry.ref.type === "selector") later.add(entry.ref.gate);
      }
      if (witness) {
        const readers: string[] = [];
        witness.gates.forEach((item, index) => {
          if (index <= gate) return;
          if (item.a === 3 + gate || item.b === 3 + gate) readers.push(`g${index + 1}`);
        });
        facts.push(
          fact("Читатели в объекте", readers.length ? readers.join(", ") : "нет", readers.length ? "ok" : "bad"),
        );
      }
      return {
        title: `Использование выхода g${gate + 1}`,
        semantic: `Выход вентиля g${gate + 1} обязан читаться хотя бы одним более поздним вентилем: как вход a или через вход b.`,
        highlights: { gates: [gate, ...later] },
        facts,
      };
    }
    if (entries.length === 2) {
      const useEntry = entries.find(({ ref }) => ref.type === "useB");
      if (!useEntry || useEntry.pos) return null;
      const later = (useEntry.ref as Extract<CircuitRef, { type: "useB" }>).later;
      const selectorEntry = entries.find(({ ref }) => ref.type === "selector");
      const typeEntry = entries.find(({ ref }) => ref.type === "type");
      if (selectorEntry && selectorEntry.ref.type === "selector") {
        if (selectorEntry.ref.gate !== later || selectorEntry.ref.slot !== "b" || selectorEntry.ref.wire !== 3 + gate)
          return null;
        if (witness) {
          facts.push(
            fact(
              "Вход b в объекте",
              `g${later + 1}.b = ${wireName(witness.gates[later].b)}`,
              witness.gates[later].b === 3 + gate ? "ok" : "muted",
            ),
          );
        }
        return {
          title: `Использование g${gate + 1} в g${later + 1} · вход b`,
          semantic: `u(${later + 1},${gate + 1}) может быть истинна только тогда, когда вентиль g${later + 1} читает выход g${gate + 1} через вход b.`,
          highlights: { gates: [gate, later] },
          facts,
        };
      }
      if (
        typeEntry &&
        typeEntry.ref.type === "type" &&
        typeEntry.ref.gate === later &&
        typeEntry.ref.gateType === "NOT"
      ) {
        if (witness) facts.push(fact("Тип в объекте", `g${later + 1} = ${witness.gates[later].type}`));
        return {
          title: `u(${later + 1},${gate + 1}) · не для NOT`,
          semantic: `Вентиль g${later + 1} типа NOT использует только вход a, поэтому u(${later + 1},${gate + 1}) обязана быть ложной.`,
          highlights: { gates: [gate, later] },
          facts,
        };
      }
      return null;
    }
    return null;
  }
  return null;
}

function formulaUseGate(ref: CircuitRef): { used: number; reader: number } | null {
  if (ref.type === "selector" && ref.slot === "a" && ref.wire >= 3) {
    return { used: ref.wire - 3, reader: ref.gate };
  }
  if (ref.type === "useB") {
    return { used: ref.gate, reader: ref.later };
  }
  return null;
}

function formulaReaders(witness: FormulaWitness, gate: number): number[] {
  const readers: number[] = [];
  witness.gates.forEach((item, index) => {
    if (index <= gate) return;
    if (item.a === 3 + gate || (item.type !== "NOT" && item.b === 3 + gate)) readers.push(index);
  });
  return readers;
}

function formulaClauseSpec(ctx: ContextOf<"formula">, clause: Clause): ClauseSpec | null {
  const entries: Array<{ ref: CircuitRef; pos: boolean }> = [];
  for (const lit of clause.lits) {
    const ref = parseCircuitVar(ctx.formula, Math.abs(lit));
    if (!ref) return null;
    entries.push({ ref, pos: lit > 0 });
  }
  if (!entries.length) return null;
  const witness = ctx.witness;
  const facts: InspectFact[] = [];
  if (clause.group === "tree") {
    const useEntry = entries.find(({ ref }) => ref.type === "useB");
    const hasSelectorB = entries.some(({ ref }) => ref.type === "selector" && ref.slot === "b");
    const hasNotType = entries.some(({ ref }) => ref.type === "type" && ref.gateType === "NOT");
    if (useEntry && useEntry.ref.type === "useB" && (hasSelectorB || hasNotType)) {
      const use = useEntry.ref;
      const selectorEntry = entries.find(({ ref }) => ref.type === "selector" && ref.slot === "b");
      if (selectorEntry && selectorEntry.ref.type === "selector") {
        const selector = selectorEntry.ref;
        if (selector.gate !== use.later || selector.wire !== 3 + use.gate) return null;
        if (witness) {
          const item = witness.gates[use.later];
          facts.push(
            fact(
              "Вход b в объекте",
              `g${use.later + 1}.b = ${wireName(item.b)}`,
              item.type !== "NOT" && item.b === 3 + use.gate ? "ok" : "muted",
            ),
          );
        }
        return {
          title: `Операция g${use.gate + 1} в g${use.later + 1} · вход b`,
          semantic: `u(${use.later + 1},${use.gate + 1}) истинна, если операция g${use.later + 1} читает результат g${use.gate + 1} через вход b и не является NOT.`,
          highlights: { gates: [use.gate, use.later] },
          facts,
        };
      }
      const typeEntry = entries.find(({ ref }) => ref.type === "type");
      if (
        typeEntry &&
        typeEntry.ref.type === "type" &&
        typeEntry.ref.gate === use.later &&
        typeEntry.ref.gateType === "NOT"
      ) {
        if (witness) facts.push(fact("Операция в объекте", `g${use.later + 1} = ${witness.gates[use.later].type}`));
        return {
          title: `u(${use.later + 1},${use.gate + 1}) · не для NOT`,
          semantic: `У операции g${use.later + 1} типа NOT один аргумент, поэтому u(${use.later + 1},${use.gate + 1}) ложна.`,
          highlights: { gates: [use.gate, use.later] },
          facts,
        };
      }
      return null;
    }
    const parsed = entries.map(({ ref }) => formulaUseGate(ref));
    if (parsed.some((item) => item === null)) return null;
    const uses = parsed as Array<{ used: number; reader: number }>;
    const gate = uses[0].used;
    if (uses.some((item) => item.used !== gate)) return null;
    const readers = [...new Set(uses.map((item) => item.reader))];
    if (entries.every(({ pos }) => pos)) {
      if (witness) {
        const actual = formulaReaders(witness, gate);
        facts.push(
          fact(
            "Читатели в объекте",
            actual.length ? actual.map((index) => `g${index + 1}`).join(", ") : "нет",
            actual.length === 1 ? "ok" : "bad",
          ),
        );
      }
      return {
        title: `Операция g${gate + 1} · используется`,
        semantic: `Результат операции g${gate + 1} обязан войти ровно в одну более позднюю операцию: формула — дерево, а не схема с общими проводами.`,
        highlights: { gates: [gate, ...readers] },
        facts,
      };
    }
    if (entries.length === 2 && entries.every(({ pos }) => !pos)) {
      if (witness) {
        const actual = formulaReaders(witness, gate);
        facts.push(
          fact(
            "Читатели в объекте",
            actual.length ? actual.map((index) => `g${index + 1}`).join(", ") : "нет",
            actual.length <= 1 ? "ok" : "bad",
          ),
        );
      }
      const sameReader = uses[0].reader === uses[1].reader;
      return {
        title: sameReader ? `Операция g${gate + 1} · не на два входа` : `Операция g${gate + 1} · один читатель`,
        semantic: sameReader
          ? `Результат операции g${gate + 1} не может одновременно быть входами a и b операции g${uses[0].reader + 1}: дерево не дублирует аргумент.`
          : `Результат операции g${gate + 1} не может читаться двумя более поздними операциями (${readers.map((index) => `g${index + 1}`).join(", ")}) одновременно.`,
        highlights: { gates: [gate, ...readers] },
        facts,
      };
    }
    return null;
  }
  return null;
}

function circuitVarSpec(ctx: GateContext, id: number): VariableSpec | null {
  const ref = parseCircuitVar(ctx.formula, id);
  if (!ref) return null;
  const facts: InspectFact[] = [];
  const witness = ctx.witness;
  if (ref.type === "type") {
    if (witness) {
      const actual = witness.gates[ref.gate].type;
      facts.push(fact("Тип в объекте", `g${ref.gate + 1} = ${actual}`, actual === ref.gateType ? "ok" : "muted"));
    }
    return {
      title: `Вентиль g${ref.gate + 1} · тип ${ref.gateType}`,
      semantic: `g(${ref.gate + 1},${ref.gateType}) истинна, если вентиль g${ref.gate + 1} имеет тип ${ref.gateType}.`,
      highlights: { gates: [ref.gate] },
      facts,
    };
  }
  if (ref.type === "selector") {
    if (witness) {
      const gate = witness.gates[ref.gate];
      const actual = ref.slot === "a" ? gate.a : gate.b;
      facts.push(
        fact(
          `Вход ${ref.slot} в объекте`,
          `g${ref.gate + 1}.${ref.slot} = ${wireName(actual)}`,
          actual === ref.wire ? "ok" : "muted",
        ),
      );
    }
    return {
      title: `Вентиль g${ref.gate + 1} · ${ref.slot} = ${wireName(ref.wire)}`,
      semantic: `${ref.slot}(${ref.gate + 1},${wireName(ref.wire)}) истинна, если вход ${ref.slot} вентиля g${ref.gate + 1} взят с провода ${wireName(ref.wire)}.`,
      highlights: { gates: [ref.gate] },
      facts,
    };
  }
  if (ref.type === "gateValue") {
    if (witness) {
      const gate = witness.gates[ref.gate];
      const wire = ref.slot === "a" ? gate.a : gate.b;
      const value = wireValue(witness, wire, ref.row);
      facts.push(
        fact(
          "Вход в объекте",
          `g${ref.gate + 1}.${ref.slot} = ${wireName(wire)} = ${value === null ? "—" : valueName(value)}`,
        ),
      );
    }
    return {
      title: `Вентиль g${ref.gate + 1} · вход ${ref.slot} · набор ${bitsOfRow(ref.row)}`,
      semantic: `${ref.slot}v(${ref.gate + 1},${ref.row}) — значение входа ${ref.slot} вентиля g${ref.gate + 1} на наборе ${bitsOfRow(ref.row)}.`,
      highlights: { gates: [ref.gate], rows: [ref.row] },
      facts,
    };
  }
  if (ref.type === "value") {
    if (witness) {
      const value = wireValue(witness, 3 + ref.gate, ref.row);
      facts.push(
        fact(
          "Вентиль в объекте",
          `g${ref.gate + 1} = ${witness.gates[ref.gate].type}, значение ${value === null ? "—" : valueName(value)}`,
        ),
      );
    }
    return {
      title: `Вентиль g${ref.gate + 1} · значение · набор ${bitsOfRow(ref.row)}`,
      semantic: `v(${ref.gate + 1},${ref.row}) — значение выхода вентиля g${ref.gate + 1} на наборе ${bitsOfRow(ref.row)}.`,
      highlights: { gates: [ref.gate], rows: [ref.row] },
      facts,
    };
  }
  if (witness) {
    const gate = witness.gates[ref.later];
    const reads = gate.b === 3 + ref.gate && gate.type !== "NOT";
    facts.push(
      fact(
        "Использование в объекте",
        `g${ref.later + 1} = ${gate.type}, b = ${wireName(gate.b)}`,
        reads ? "ok" : "muted",
      ),
    );
  }
  return {
    title: `u(${ref.later + 1},${ref.gate + 1}) · вход b`,
    semantic: `u(${ref.later + 1},${ref.gate + 1}) истинна, если вентиль g${ref.later + 1} читает выход g${ref.gate + 1} через вход b и не является NOT.`,
    highlights: { gates: [ref.gate, ref.later] },
    facts,
  };
}

/* -------------------------------------------------------------------------- */
/* Miter equivalence                                                          */
/* -------------------------------------------------------------------------- */

type MiterRef =
  | { type: "input"; wire: number }
  | { type: "gate"; side: "left" | "right"; gate: number }
  | { type: "diff"; index: number }
  | { type: "or"; index: number }
  | { type: "miter" };

function parseMiterVar(formula: Formula, id: number): MiterRef | null {
  const name = formula.vars[id - 1]?.name ?? "";
  let match = /^x(\d+)$/.exec(name);
  if (match) return { type: "input", wire: Number(match[1]) - 1 };
  match = /^([ab])(\d+)$/.exec(name);
  if (match) {
    return { type: "gate", side: match[1] === "a" ? "left" : "right", gate: Number(match[2]) - 1 };
  }
  match = /^d(\d+)$/.exec(name);
  if (match) return { type: "diff", index: Number(match[1]) - 1 };
  match = /^o(\d+)$/.exec(name);
  if (match) return { type: "or", index: Number(match[1]) };
  if (name === "m") return { type: "miter" };
  return null;
}

function miterWireName(input: MiterInput, side: "left" | "right", wire: number): string {
  if (wire < input.n) return `x${wire + 1}`;
  return `${side === "left" ? "a" : "b"}${wire - input.n + 1}`;
}

function miterGateName(side: "left" | "right", gate: number): string {
  return `${side === "left" ? "a" : "b"}${gate + 1}`;
}

function miterGateExpr(input: MiterInput, side: "left" | "right", gate: number): string {
  const item = input[side][gate];
  const name = miterGateName(side, gate);
  const a = miterWireName(input, side, item.a);
  if (item.type === "NOT") return `${name} = ¬${a}`;
  const symbol = item.type === "AND" ? "∧" : item.type === "OR" ? "∨" : "⊕";
  return `${name} = ${a} ${symbol} ${miterWireName(input, side, item.b)}`;
}

function miterGateBit(witness: MiterWitness, input: MiterInput, side: "left" | "right", gate: number): boolean {
  const values = side === "left" ? witness.leftValues : witness.rightValues;
  return values[input.n + gate];
}

function miterInputLabel(witness: MiterWitness): string {
  return witness.inputs.map((bit, index) => `x${index + 1} = ${bit}`).join(", ");
}

function miterOutputsLabel(witness: MiterWitness): string {
  const vector = (values: boolean[]) => values.map((value) => (value ? 1 : 0)).join("");
  return `A = ${vector(witness.leftOutputs)}, B = ${vector(witness.rightOutputs)}`;
}

function miterOutputGateIndices(input: MiterInput): { left: number[]; right: number[] } {
  const wires = miterOutputWires(input);
  return {
    left: wires.left.map((wire) => wire - input.n),
    right: wires.right.map((wire) => wire - input.n),
  };
}

function miterRefName(ref: MiterRef): string {
  if (ref.type === "input") return `x${ref.wire + 1}`;
  if (ref.type === "gate") return miterGateName(ref.side, ref.gate);
  if (ref.type === "diff") return `d${ref.index + 1}`;
  if (ref.type === "or") return `o${ref.index}`;
  return "m";
}

function miterClauseSpec(ctx: ContextOf<"miter">, clause: Clause): ClauseSpec | null {
  const entries: Array<{ ref: MiterRef; pos: boolean }> = [];
  for (const lit of clause.lits) {
    const ref = parseMiterVar(ctx.formula, Math.abs(lit));
    if (!ref) return null;
    entries.push({ ref, pos: lit > 0 });
  }
  if (!entries.length) return null;
  const witness = ctx.witness;
  const facts: InspectFact[] = [];
  if (clause.group === "left" || clause.group === "right") {
    const side = clause.group === "left" ? "left" : "right";
    const gateRefs = entries
      .map(({ ref }) => ref)
      .filter((ref): ref is Extract<MiterRef, { type: "gate" }> => ref.type === "gate" && ref.side === side);
    if (!gateRefs.length) return null;
    const gate = Math.max(...gateRefs.map((ref) => ref.gate));
    const item = ctx.input[side][gate];
    if (!item) return null;
    const forbidden = entries.map(({ ref, pos }) => `${miterRefName(ref)} = ${pos ? 0 : 1}`).join(", ");
    const expr = miterGateExpr(ctx.input, side, gate);
    if (witness) {
      facts.push(fact("Различающий вход", miterInputLabel(witness)));
      facts.push(
        fact(
          "Значение вентиля",
          `${miterGateName(side, gate)} = ${miterGateBit(witness, ctx.input, side, gate) ? 1 : 0}`,
          "ok",
        ),
      );
    }
    return {
      title: `Схема ${side === "left" ? "A" : "B"} · вентиль ${miterGateName(side, gate)} (${item.type})`,
      semantic: `Точный дизъюнкт Цейтина для ${expr}: запрещает комбинацию ${forbidden}; вместе с остальными дизъюнктами вентиля он задаёт ${expr}.`,
      highlights: side === "left" ? { leftGates: [gate] } : { rightGates: [gate] },
      facts,
    };
  }
  if (clause.group === "miter") {
    const forbidden = entries.map(({ ref, pos }) => `${miterRefName(ref)} = ${pos ? 0 : 1}`).join(", ");
    const outputs = ctx.input.outputCount ?? 1;
    const gateEntries = entries
      .map(({ ref }) => ref)
      .filter((ref): ref is Extract<MiterRef, { type: "gate" }> => ref.type === "gate");
    const leftEntry = gateEntries.find((ref) => ref.side === "left");
    const rightEntry = gateEntries.find((ref) => ref.side === "right");
    if (leftEntry && rightEntry) {
      const outputGates = miterOutputGateIndices(ctx.input);
      const outputIndex = outputGates.left.indexOf(leftEntry.gate);
      const suffix = outputs === 1 ? "XOR выходов" : `XOR выхода ${outputIndex + 1}`;
      const miterFact = outputs === 1 ? "m = 1" : `d${outputIndex + 1} = 1`;
      if (witness) {
        facts.push(fact("Различающий вход", miterInputLabel(witness)));
        facts.push(fact("Выходы схем", `${miterOutputsLabel(witness)}, ${miterFact}`, "ok"));
      }
      return {
        title: `Митер · ${suffix}`,
        semantic:
          outputs === 1
            ? `Дизъюнкт XOR митера m = A ⊕ B запрещает комбинацию ${forbidden}. Выход m истинен ровно тогда, когда выходы схем A и B различаются.`
            : `Дизъюнкт XOR митера d${outputIndex + 1} = f${outputIndex + 1} ⊕ g${outputIndex + 1} запрещает комбинацию ${forbidden}. Он сравнивает соответствующие выходы схем A и B.`,
        highlights: { miter: true, leftGates: [leftEntry.gate], rightGates: [rightEntry.gate] },
        facts,
      };
    }
    const outputGates = miterOutputGateIndices(ctx.input);
    if (witness) {
      facts.push(fact("Различающий вход", miterInputLabel(witness)));
      facts.push(fact("Выходы схем", `${miterOutputsLabel(witness)}, m = 1`, "ok"));
    }
    return {
      title: "Митер · OR-дерево",
      semantic: `Дизъюнкт OR-дерева митера запрещает комбинацию ${forbidden}. Дерево собирает расхождения d_i в m: m истинна, если различается хотя бы одна пара выходов.`,
      highlights: { miter: true, leftGates: outputGates.left, rightGates: outputGates.right },
      facts,
    };
  }
  if (clause.group === "assert") {
    const outputGates = miterOutputGateIndices(ctx.input);
    if (witness) {
      facts.push(fact("Различающий вход", miterInputLabel(witness), "ok"));
      facts.push(fact("Выходы схем", `${miterOutputsLabel(witness)}, m = 1`, "ok"));
      facts.push(fact("Митер", "m = 1", "ok"));
    }
    return {
      title: "Выход митера равен 1",
      semantic:
        "Единичный дизъюнкт (m) требует m = 1: существует вход, на котором выходы A и B расходятся. Модель даёт различающий вход; невыполнимость означает эквивалентность схем.",
      highlights: {
        miter: true,
        leftGates: outputGates.left,
        rightGates: outputGates.right,
        ...(witness ? { rows: [witness.row] } : {}),
      },
      facts,
    };
  }
  return null;
}

function miterVarSpec(ctx: ContextOf<"miter">, id: number): VariableSpec | null {
  const ref = parseMiterVar(ctx.formula, id);
  if (!ref) return null;
  const witness = ctx.witness;
  const facts: InspectFact[] = [];
  if (ref.type === "input") {
    if (witness) {
      facts.push(fact("На различающем входе", `x${ref.wire + 1} = ${witness.inputs[ref.wire] ?? 0}`, "ok"));
    }
    return {
      title: `Общий вход x${ref.wire + 1}`,
      semantic: `x_${ref.wire + 1} — общий вход обеих схем: одна и та же переменная подаётся на A и B.`,
      highlights: { inputWires: [ref.wire] },
      facts,
    };
  }
  if (ref.type === "gate") {
    const item = ctx.input[ref.side][ref.gate];
    if (!item) return null;
    if (witness) {
      facts.push(
        fact(
          "На различающем входе",
          `${miterGateName(ref.side, ref.gate)} = ${miterGateBit(witness, ctx.input, ref.side, ref.gate) ? 1 : 0}`,
          "ok",
        ),
      );
    }
    return {
      title: `Схема ${ref.side === "left" ? "A" : "B"} · вентиль ${miterGateName(ref.side, ref.gate)} (${item.type})`,
      semantic: `${miterGateExpr(ctx.input, ref.side, ref.gate)} — выход вентиля ${ref.side === "left" ? "A" : "B"}, связанный с входами точными дизъюнктами Цейтина.`,
      highlights: ref.side === "left" ? { leftGates: [ref.gate] } : { rightGates: [ref.gate] },
      facts,
    };
  }
  if (ref.type === "diff") {
    const gates = miterOutputGateIndices(ctx.input);
    const leftGate = gates.left[ref.index];
    const rightGate = gates.right[ref.index];
    const highlights: Highlights = { miter: true };
    if (leftGate !== undefined) highlights.leftGates = [leftGate];
    if (rightGate !== undefined) highlights.rightGates = [rightGate];
    if (witness) {
      facts.push(fact("На различающем входе", miterOutputsLabel(witness), "ok"));
    }
    return {
      title: `Митер · XOR выхода ${ref.index + 1}`,
      semantic: `d${ref.index + 1} = f${ref.index + 1} ⊕ g${ref.index + 1} сравнивает соответствующие выходы схем A и B.`,
      highlights,
      facts,
    };
  }
  if (ref.type === "or") {
    const gates = miterOutputGateIndices(ctx.input);
    if (witness) {
      facts.push(fact("На различающем входе", miterOutputsLabel(witness), "ok"));
    }
    return {
      title: `Митер · OR-дерево o${ref.index}`,
      semantic: `o${ref.index} — промежуточный OR-вентиль дерева расхождений: он истинен, если хотя бы один из его входов d_i равен 1.`,
      highlights: { miter: true, leftGates: gates.left, rightGates: gates.right },
      facts,
    };
  }
  const outputs = ctx.input.outputCount ?? 1;
  const outputGates = miterOutputGateIndices(ctx.input);
  if (witness) {
    facts.push(fact("Различающий вход", miterInputLabel(witness), "ok"));
    facts.push(fact("Выходы схем", `${miterOutputsLabel(witness)}, m = 1`, "ok"));
  }
  return {
    title: "Выход митера m",
    semantic:
      outputs === 1
        ? "m = A ⊕ B истинна ровно тогда, когда выходы схем A и B расходятся; единичный дизъюнкт требует m = 1."
        : "m — выход OR-дерева митера: истинен ровно тогда, когда различается хотя бы одна пара выходов схем A и B; единичный дизъюнкт требует m = 1.",
    highlights: { miter: true, leftGates: outputGates.left, rightGates: outputGates.right },
    facts,
  };
}

/* -------------------------------------------------------------------------- */
/* Graph synthesis                                                            */
/* -------------------------------------------------------------------------- */

function parseGraphVar(ctx: ContextOf<"graph">, id: number): { u: number; v: number } | null {
  const match = /^e(\d)(\d)$/.exec(ctx.formula.vars[id - 1]?.name ?? "");
  if (!match) return null;
  const u = Number(match[1]) - 1;
  const v = Number(match[2]) - 1;
  if (u < 0 || v < 0 || u >= ctx.input.n || v >= ctx.input.n || u === v) return null;
  return u < v ? { u, v } : { u: v, v: u };
}

function edgeLabel(u: number, v: number): string {
  return `${u + 1}–${v + 1}`;
}

function graphClauseSpec(ctx: ContextOf<"graph">, clause: Clause): ClauseSpec | null {
  const entries: Array<{ ref: { u: number; v: number }; pos: boolean }> = [];
  for (const lit of clause.lits) {
    const ref = parseGraphVar(ctx, Math.abs(lit));
    if (!ref) return null;
    entries.push({ ref, pos: lit > 0 });
  }
  const witness = ctx.witness;
  const facts: InspectFact[] = [];
  if (clause.group === "degree") {
    if (!entries.length) {
      if (clause.lits.length === 0) {
        return {
          title: "Степень невозможна",
          semantic:
            "Ограничение степени вырождается в пустой дизъюнкт: графа с такой последовательностью степеней нет.",
          highlights: {},
        };
      }
      return null;
    }
    const allPositive = entries.every(({ pos }) => pos);
    const allNegative = entries.every(({ pos }) => !pos);
    if (!allPositive && !allNegative) return null;
    const n = ctx.input.n;
    const candidates: number[] = [];
    for (let vertex = 0; vertex < n; vertex++) {
      if (!entries.every(({ ref }) => ref.u === vertex || ref.v === vertex)) continue;
      const degree = ctx.input.degrees[vertex] ?? 0;
      if (allPositive && entries.length === n - 1 - degree + 1) candidates.push(vertex);
      if (allNegative && entries.length === degree + 1) candidates.push(vertex);
    }
    if (!candidates.length) return null;
    const names = candidates.map((vertex) => vertex + 1).join(" / ");
    const edges = entries.map(({ ref }) => [ref.u, ref.v] as [number, number]);
    const edgeList = edges.map(([u, v]) => edgeLabel(u, v)).join(", ");
    if (witness) {
      facts.push(
        fact("Степени в объекте", candidates.map((vertex) => `v${vertex + 1} = ${witness.degrees[vertex]}`).join(", ")),
      );
      const present = edges.filter(([u, v]) => witness.adjacency[u][v]).map(([u, v]) => edgeLabel(u, v));
      const absent = edges.filter(([u, v]) => !witness.adjacency[u][v]).map(([u, v]) => edgeLabel(u, v));
      if (allPositive) {
        facts.push(
          fact("В подмножестве есть", present.length ? present.join(", ") : "ни одного", present.length ? "ok" : "bad"),
        );
      } else {
        facts.push(
          fact("В подмножестве нет", absent.length ? absent.join(", ") : "ни одного", absent.length ? "ok" : "bad"),
        );
      }
    }
    const bounds = candidates.map((vertex) => ctx.input.degrees[vertex] ?? 0);
    const boundText = [...new Set(bounds)].join(" / ");
    if (allPositive) {
      return {
        title: `Степень ${candidates.length > 1 ? "вершин" : "вершины"} ${names} · ≥ ${boundText}`,
        semantic: `Чтобы степень вершины ${names} была не меньше ${boundText}, среди рёбер ${edgeList} хотя бы одно обязано присутствовать.`,
        highlights: { vertices: candidates, edges },
        facts,
      };
    }
    return {
      title: `Степень ${candidates.length > 1 ? "вершин" : "вершины"} ${names} · ≤ ${boundText}`,
      semantic: `Чтобы степень вершины ${names} была не больше ${boundText}, рёбра ${edgeList} не могут присутствовать все одновременно.`,
      highlights: { vertices: candidates, edges },
      facts,
    };
  }
  if (clause.group === "triangle") {
    if (entries.length !== 3 || entries.some(({ pos }) => pos)) return null;
    const vertices = [...new Set(entries.flatMap(({ ref }) => [ref.u, ref.v]))].sort((a, b) => a - b);
    if (vertices.length !== 3) return null;
    const [a, b, c] = vertices;
    const edges: Array<[number, number]> = [
      [a, b],
      [a, c],
      [b, c],
    ];
    if (witness) {
      const present = edges.filter(([u, v]) => witness.adjacency[u][v]).map(([u, v]) => edgeLabel(u, v));
      const absent = edges.filter(([u, v]) => !witness.adjacency[u][v]).map(([u, v]) => edgeLabel(u, v));
      facts.push(
        fact(
          "Рёбра в объекте",
          absent.length ? `нет: ${absent.join(", ")}` : "все три ребра присутствуют",
          absent.length ? "ok" : "bad",
        ),
      );
      if (present.length) facts.push(fact("Присутствуют", present.join(", "), "muted"));
    }
    return {
      title: `Треугольник ${a + 1}, ${b + 1}, ${c + 1}`,
      semantic: `Треугольник ${a + 1}–${b + 1}–${c + 1} запрещён: рёбра ${edgeLabel(a, b)}, ${edgeLabel(a, c)}, ${edgeLabel(b, c)} не могут присутствовать все три сразу.`,
      highlights: { vertices: [a, b, c], edges, triangles: [[a, b, c]] },
      facts,
    };
  }
  return null;
}

function graphVarSpec(ctx: ContextOf<"graph">, id: number): VariableSpec | null {
  const ref = parseGraphVar(ctx, id);
  if (!ref) return null;
  const facts: InspectFact[] = [];
  const { u, v } = ref;
  if (ctx.witness) {
    const present = ctx.witness.adjacency[u][v];
    facts.push(
      fact(
        "Ребро в объекте",
        present ? `${edgeLabel(u, v)} присутствует` : `${edgeLabel(u, v)} отсутствует`,
        present ? "ok" : "muted",
      ),
    );
    facts.push(fact("Степени", `v${u + 1} = ${ctx.witness.degrees[u]}, v${v + 1} = ${ctx.witness.degrees[v]}`));
  }
  return {
    title: `Ребро ${edgeLabel(u, v)}`,
    semantic: `e(${u + 1},${v + 1}) истинна, если в синтезированном графе есть ребро ${edgeLabel(u, v)}.`,
    highlights: { vertices: [u, v], edges: [[u, v]] },
    facts,
  };
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

export function describeClause(ctx: InspectionContext, index: number): Inspection | null {
  const clause = ctx.formula.clauses[index];
  if (!clause) return null;
  let spec: ClauseSpec | null = null;
  if (ctx.kind === "color") spec = colorClauseSpec(ctx, clause);
  else if (ctx.kind === "hamilton") spec = hamiltonClauseSpec(ctx, clause);
  else if (ctx.kind === "automaton") spec = dfaClauseSpec(ctx, clause);
  else if (ctx.kind === "tree") spec = treeClauseSpec(ctx, clause);
  else if (ctx.kind === "circuit") spec = circuitClauseSpec(ctx, clause);
  else if (ctx.kind === "formula") {
    spec = clause.group === "tree" ? formulaClauseSpec(ctx, clause) : circuitClauseSpec(ctx, clause);
  } else if (ctx.kind === "miter") spec = miterClauseSpec(ctx, clause);
  else spec = graphClauseSpec(ctx, clause);
  return buildClauseInspection(ctx, index, spec);
}

export function describeVariable(ctx: InspectionContext, id: number): Inspection | null {
  if (!ctx.formula.vars[id - 1]) return null;
  let spec: VariableSpec | null = null;
  if (ctx.kind === "color") spec = colorVarSpec(ctx, id);
  else if (ctx.kind === "hamilton") spec = hamiltonVarSpec(ctx, id);
  else if (ctx.kind === "automaton") spec = dfaVarSpec(ctx, id);
  else if (ctx.kind === "tree") spec = treeVarSpec(ctx, id);
  else if (ctx.kind === "circuit" || ctx.kind === "formula") spec = circuitVarSpec(ctx, id);
  else if (ctx.kind === "miter") spec = miterVarSpec(ctx, id);
  else spec = graphVarSpec(ctx, id);
  return buildVariableInspection(ctx, id, spec);
}

export function hasHighlights(highlights: Highlights): boolean {
  return Object.values(highlights).some((value) => (Array.isArray(value) ? value.length > 0 : value !== undefined));
}
