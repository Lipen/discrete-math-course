/* 2-SAT: parser, implication graph, SCC (Kosaraju), model extraction and conflict witness. */

export interface TwoSatClause {
  index: number;
  /** Signed variable ids: +i means x_i, -i means ¬x_i (1-based variable numbering). */
  lits: number[];
}

export interface TwoSatFormula {
  variables: string[];
  clauses: TwoSatClause[];
}

export type TwoSatParseResult =
  | { ok: true; formula: TwoSatFormula }
  | { ok: false; error: string; position: number | null };

export interface TwoSatPreset {
  id: string;
  label: string;
  note: string;
  input: string;
}

export interface ImplicationEdge {
  id: string;
  from: number;
  to: number;
  /** Clauses that generate this implication (at least one). */
  clauses: number[];
}

export interface ImplicationGraph {
  nodeCount: number;
  edges: ImplicationEdge[];
  adjacency: number[][];
  reverse: number[][];
}

export interface SccResult {
  /** Component id per literal node; ids follow topological order from sources to sinks. */
  componentOf: number[];
  /** Nodes of each component, sorted ascending; array order is topological. */
  components: number[][];
  componentCount: number;
}

export interface CondensationEdge {
  from: number;
  to: number;
}

export interface TwoSatPath {
  nodes: number[];
  edgeIds: string[];
  clauses: number[];
}

export interface TwoSatConflict {
  variableIndex: number;
  variableName: string;
  positiveNode: number;
  negativeNode: number;
  component: number;
  /** Path x -> ... -> ¬x. */
  forward: TwoSatPath;
  /** Path ¬x -> ... -> x. */
  backward: TwoSatPath;
}

export interface TwoSatVariableStatus {
  index: number;
  name: string;
  positiveNode: number;
  negativeNode: number;
  positiveComponent: number;
  negativeComponent: number;
  sameComponent: boolean;
  value: boolean | null;
}

export interface TwoSatSolution {
  formula: TwoSatFormula;
  graph: ImplicationGraph;
  scc: SccResult;
  condensation: CondensationEdge[];
  satisfiable: boolean;
  assignment: boolean[] | null;
  model: Record<string, boolean> | null;
  statuses: TwoSatVariableStatus[];
  conflict: TwoSatConflict | null;
}

export const TWO_SAT_PRESETS: TwoSatPreset[] = [
  {
    id: "components-model",
    label: "Модель из компонент",
    note: "F = (x ∨ y) ∧ (¬x ∨ z) ∧ (¬y ∨ z) ∧ (¬z ∨ x). КСС {x, z} и {¬x, ¬z} разделены, решатель выбирает модель (1, 1, 1).",
    input: "(x ∨ y) ∧ (¬x ∨ z) ∧ (¬y ∨ z) ∧ (¬z ∨ x)",
  },
  {
    id: "two-models",
    label: "Две модели",
    note: "F = (x ∨ y) ∧ (¬x ∨ z) ∧ (¬y ∨ ¬z). Подходят (1, 0, 1) и (0, 1, 0).",
    input: "(x ∨ y) ∧ (¬x ∨ z) ∧ (¬y ∨ ¬z)",
  },
  {
    id: "implication-chain",
    label: "Цепочка импликаций",
    note: "x → y → z. Модели (0, 0, 0), (0, 0, 1), (0, 1, 1) и (1, 1, 1).",
    input: "(¬x ∨ y) ∧ (¬y ∨ z)",
  },
  {
    id: "implication-cycle",
    label: "Цикл импликаций",
    note: "x → y → z → x. Все три переменные в одной КСС, модели (0, 0, 0) и (1, 1, 1).",
    input: "(¬x ∨ y) ∧ (¬y ∨ z) ∧ (¬z ∨ x)",
  },
  {
    id: "contradiction",
    label: "Противоречие",
    note: "Все четыре дизъюнкта на x и y: литерал и его отрицание попадают в одну КСС.",
    input: "(x ∨ y) ∧ (¬x ∨ y) ∧ (x ∨ ¬y) ∧ (¬x ∨ ¬y)",
  },
];

export function twoSatPreset(id: string): TwoSatPreset {
  return TWO_SAT_PRESETS.find((preset) => preset.id === id) ?? TWO_SAT_PRESETS[0];
}

type TokenKind = "ident" | "not" | "or" | "and" | "lparen" | "rparen" | "eof";

interface Token {
  kind: TokenKind;
  text: string;
  pos: number;
}

class ParseError extends Error {
  readonly pos: number;

  constructor(message: string, pos: number) {
    super(message);
    this.pos = pos;
  }
}

function isLetter(ch: string): boolean {
  return /\p{L}/u.test(ch);
}

function isNamePart(ch: string): boolean {
  return /[\p{L}\p{N}_']/u.test(ch);
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let depth = 0;
  let index = 0;
  while (index < source.length) {
    const cp = source.codePointAt(index);
    if (cp === undefined) break;
    const ch = String.fromCodePoint(cp);
    const pos = index;
    index += ch.length;

    if (ch === " " || ch === "\t" || ch === "\u00a0") continue;
    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && source[index] === "\n") index++;
      if (depth === 0) tokens.push({ kind: "and", text: "\n", pos });
      continue;
    }
    if (ch === "(") {
      depth++;
      tokens.push({ kind: "lparen", text: ch, pos });
      continue;
    }
    if (ch === ")") {
      depth = Math.max(0, depth - 1);
      tokens.push({ kind: "rparen", text: ch, pos });
      continue;
    }
    if (ch === "¬" || ch === "~" || ch === "!" || ch === "-") {
      if (ch === "-" && source[index] === ">") {
        throw new ParseError("Импликация → не входит в 2-КНФ: запишите дизъюнкт литералов", pos);
      }
      tokens.push({ kind: "not", text: ch, pos });
      continue;
    }
    if (ch === "∨" || ch === "|") {
      if (ch === "|" && source[index] === "|") index++;
      tokens.push({ kind: "or", text: ch, pos });
      continue;
    }
    if (ch === "∧" || ch === "&" || ch === ";" || ch === ",") {
      if (ch === "&" && source[index] === "&") index++;
      tokens.push({ kind: "and", text: ch, pos });
      continue;
    }
    if (isLetter(ch) || ch === "_") {
      let end = index;
      while (end < source.length) {
        const nextCp = source.codePointAt(end);
        if (nextCp === undefined) break;
        const part = String.fromCodePoint(nextCp);
        if (!isNamePart(part)) break;
        end += part.length;
      }
      const word = ch + source.slice(index, end);
      index = end;
      const lower = word.toLowerCase();
      if (lower === "and") tokens.push({ kind: "and", text: word, pos });
      else if (lower === "or") tokens.push({ kind: "or", text: word, pos });
      else if (lower === "not") tokens.push({ kind: "not", text: word, pos });
      else tokens.push({ kind: "ident", text: word, pos });
      continue;
    }
    throw new ParseError(`Неподдерживаемый символ «${ch}»`, pos);
  }
  tokens.push({ kind: "eof", text: "", pos: source.length });
  return tokens;
}

type Expr =
  | { kind: "lit"; lit: number; pos: number }
  | { kind: "or"; items: Expr[]; pos: number }
  | { kind: "and"; items: Expr[]; pos: number };

function startsAtom(token: Token): boolean {
  return token.kind === "ident" || token.kind === "not" || token.kind === "lparen";
}

class Parser {
  private readonly tokens: Token[];
  private readonly variableIndex = new Map<string, number>();
  readonly variables: string[] = [];
  private cursor = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token {
    return this.tokens[this.cursor];
  }

  private advance(): Token {
    const token = this.tokens[this.cursor];
    if (token.kind !== "eof") this.cursor++;
    return token;
  }

  private fail(message: string, token: Token = this.peek()): never {
    throw new ParseError(message, token.pos);
  }

  private intern(name: string): number {
    const existing = this.variableIndex.get(name);
    if (existing !== undefined) return existing;
    const index = this.variables.length;
    this.variables.push(name);
    this.variableIndex.set(name, index);
    return index;
  }

  private skipAnd(): void {
    while (this.peek().kind === "and") this.advance();
  }

  parse(): Expr | null {
    this.skipAnd();
    if (this.peek().kind === "eof") return null;
    const expression = this.parseAnd();
    this.skipAnd();
    if (this.peek().kind !== "eof") this.fail("Лишний символ после формулы");
    return expression;
  }

  private parseAnd(): Expr {
    const items: Expr[] = [this.parseOr()];
    for (;;) {
      const token = this.peek();
      if (token.kind === "and") {
        this.skipAnd();
        if (this.peek().kind === "eof" || this.peek().kind === "rparen") break;
        items.push(this.parseOr());
        continue;
      }
      if (startsAtom(token)) {
        items.push(this.parseOr());
        continue;
      }
      break;
    }
    if (items.length === 1) return items[0];
    return { kind: "and", items, pos: items[0].pos };
  }

  private parseOr(): Expr {
    const items: Expr[] = [this.parseAtom()];
    while (this.peek().kind === "or") {
      this.advance();
      items.push(this.parseAtom());
    }
    if (items.length === 1) return items[0];
    return { kind: "or", items, pos: items[0].pos };
  }

  private parseAtom(): Expr {
    const token = this.peek();
    if (token.kind === "not") {
      let negated = false;
      const pos = token.pos;
      while (this.peek().kind === "not") {
        this.advance();
        negated = !negated;
      }
      const nameToken = this.peek();
      if (nameToken.kind !== "ident") this.fail("Отрицание применимо только к переменной", nameToken);
      this.advance();
      const index = this.intern(nameToken.text);
      return { kind: "lit", lit: negated ? -(index + 1) : index + 1, pos };
    }
    if (token.kind === "ident") {
      this.advance();
      const index = this.intern(token.text);
      return { kind: "lit", lit: index + 1, pos: token.pos };
    }
    if (token.kind === "lparen") {
      this.advance();
      if (this.peek().kind === "rparen") this.fail("Пустые скобки: нужен хотя бы один литерал", token);
      const inner = this.parseAnd();
      if (this.peek().kind !== "rparen") this.fail("Не хватает закрывающей скобки");
      this.advance();
      return inner;
    }
    this.fail("Ожидался литерал", token);
  }
}

function collectOrLiterals(expr: Expr, out: number[]): void {
  if (expr.kind === "lit") {
    out.push(expr.lit);
    return;
  }
  if (expr.kind === "or") {
    for (const item of expr.items) collectOrLiterals(item, out);
    return;
  }
  throw new ParseError("Конъюнкция внутри дизъюнкта: это не 2-КНФ", expr.pos);
}

function flattenClauses(expression: Expr | null): TwoSatClause[] {
  const clauses: TwoSatClause[] = [];
  if (!expression) return clauses;
  const visit = (expr: Expr): void => {
    if (expr.kind === "and") {
      for (const item of expr.items) visit(item);
      return;
    }
    const lits: number[] = [];
    collectOrLiterals(expr, lits);
    if (lits.length === 0) throw new ParseError("Пустой дизъюнкт", expr.pos);
    if (lits.length > 2) {
      throw new ParseError(
        `Дизъюнкт из ${lits.length} литералов не является 2-КНФ: допустимо не больше двух`,
        expr.pos,
      );
    }
    clauses.push({ index: clauses.length, lits });
  };
  visit(expression);
  return clauses;
}

export function parseTwoSat(source: string): TwoSatParseResult {
  try {
    const tokens = tokenize(source);
    const parser = new Parser(tokens);
    const expression = parser.parse();
    const clauses = flattenClauses(expression);
    return { ok: true, formula: { variables: [...parser.variables], clauses } };
  } catch (error) {
    if (error instanceof ParseError) return { ok: false, error: error.message, position: error.pos };
    if (error instanceof Error) return { ok: false, error: error.message, position: null };
    return { ok: false, error: String(error), position: null };
  }
}

export function literalNode(lit: number): number {
  const variableIndex = Math.abs(lit) - 1;
  return variableIndex * 2 + (lit < 0 ? 1 : 0);
}

export function nodeVarIndex(node: number): number {
  return node >> 1;
}

export function nodeNegated(node: number): boolean {
  return (node & 1) === 1;
}

export function nodeLiteral(node: number): number {
  const variable = (node >> 1) + 1;
  return (node & 1) === 1 ? -variable : variable;
}

export function nodeLabel(formula: TwoSatFormula, node: number): string {
  const name = formula.variables[nodeVarIndex(node)] ?? `x${nodeVarIndex(node) + 1}`;
  return (nodeNegated(node) ? "¬" : "") + name;
}

export function literalText(formula: TwoSatFormula, lit: number): string {
  const name = formula.variables[Math.abs(lit) - 1] ?? `x${Math.abs(lit)}`;
  return (lit < 0 ? "¬" : "") + name;
}

export function clauseText(formula: TwoSatFormula, clause: TwoSatClause): string {
  return clause.lits.map((lit) => literalText(formula, lit)).join(" ∨ ");
}

export function formulaText(formula: TwoSatFormula): string {
  if (formula.clauses.length === 0) return "⊤";
  return formula.clauses.map((clause) => `(${clauseText(formula, clause)})`).join(" ∧ ");
}

export function implicationEdgeText(formula: TwoSatFormula, edge: ImplicationEdge): string {
  return `${nodeLabel(formula, edge.from)} → ${nodeLabel(formula, edge.to)}`;
}

export function clauseImplicationsText(formula: TwoSatFormula, clause: TwoSatClause): string {
  if (clause.lits.length === 1) {
    const lit = clause.lits[0];
    return `${literalText(formula, -lit)} → ${literalText(formula, lit)}`;
  }
  const [first, second] = clause.lits;
  return `${literalText(formula, -first)} → ${literalText(formula, second)}, ${literalText(
    formula,
    -second,
  )} → ${literalText(formula, first)}`;
}

export function buildImplicationGraph(formula: TwoSatFormula): ImplicationGraph {
  const nodeCount = formula.variables.length * 2;
  const adjacency: number[][] = Array.from({ length: nodeCount }, () => []);
  const reverse: number[][] = Array.from({ length: nodeCount }, () => []);
  const edges: ImplicationEdge[] = [];
  const known = new Map<string, ImplicationEdge>();

  const addEdge = (from: number, to: number, clauseIndex: number): void => {
    const id = `${from}->${to}`;
    let edge = known.get(id);
    if (!edge) {
      edge = { id, from, to, clauses: [] };
      known.set(id, edge);
      edges.push(edge);
      adjacency[from].push(to);
      reverse[to].push(from);
    }
    if (!edge.clauses.includes(clauseIndex)) edge.clauses.push(clauseIndex);
  };

  for (const clause of formula.clauses) {
    const clauseIndex = clause.index;
    if (clause.lits.length === 1) {
      const node = literalNode(clause.lits[0]);
      addEdge(node ^ 1, node, clauseIndex);
      continue;
    }
    const first = literalNode(clause.lits[0]);
    const second = literalNode(clause.lits[1]);
    addEdge(first ^ 1, second, clauseIndex);
    addEdge(second ^ 1, first, clauseIndex);
  }

  return { nodeCount, edges, adjacency, reverse };
}

export function computeScc(graph: ImplicationGraph): SccResult {
  const nodeCount = graph.nodeCount;
  const visited = new Uint8Array(nodeCount);
  const order: number[] = [];

  for (let start = 0; start < nodeCount; start++) {
    if (visited[start]) continue;
    visited[start] = 1;
    const stack: Array<[number, number]> = [[start, 0]];
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const node = top[0];
      const neighborIndex = top[1];
      const neighbors = graph.adjacency[node];
      if (neighborIndex < neighbors.length) {
        top[1] = neighborIndex + 1;
        const next = neighbors[neighborIndex];
        if (!visited[next]) {
          visited[next] = 1;
          stack.push([next, 0]);
        }
      } else {
        order.push(node);
        stack.pop();
      }
    }
  }

  const componentOf = new Array<number>(nodeCount).fill(-1);
  const components: number[][] = [];
  for (let index = order.length - 1; index >= 0; index--) {
    const start = order[index];
    if (componentOf[start] !== -1) continue;
    const id = components.length;
    const members: number[] = [];
    const stack = [start];
    componentOf[start] = id;
    while (stack.length > 0) {
      const node = stack.pop();
      if (node === undefined) continue;
      members.push(node);
      for (const previous of graph.reverse[node]) {
        if (componentOf[previous] === -1) {
          componentOf[previous] = id;
          stack.push(previous);
        }
      }
    }
    members.sort((a, b) => a - b);
    components.push(members);
  }

  return { componentOf, components, componentCount: components.length };
}

export function computeCondensation(graph: ImplicationGraph, scc: SccResult): CondensationEdge[] {
  const seen = new Set<string>();
  const edges: CondensationEdge[] = [];
  for (const edge of graph.edges) {
    const from = scc.componentOf[edge.from];
    const to = scc.componentOf[edge.to];
    if (from === to) continue;
    const key = `${from}->${to}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ from, to });
  }
  return edges;
}

export function findImplicationPath(graph: ImplicationGraph, from: number, to: number): TwoSatPath | null {
  if (from < 0 || from >= graph.nodeCount || to < 0 || to >= graph.nodeCount) return null;
  if (from === to) return { nodes: [from], edgeIds: [], clauses: [] };

  const edgeByPair = new Map<string, ImplicationEdge>();
  for (const edge of graph.edges) edgeByPair.set(edge.id, edge);

  const parent = new Array<number>(graph.nodeCount).fill(-1);
  parent[from] = from;
  const queue = [from];
  let found = false;
  for (let head = 0; head < queue.length && !found; head++) {
    const node = queue[head];
    for (const next of graph.adjacency[node]) {
      if (parent[next] !== -1) continue;
      parent[next] = node;
      queue.push(next);
      if (next === to) {
        found = true;
        break;
      }
    }
  }
  if (!found) return null;

  const nodes: number[] = [];
  let cursor = to;
  while (cursor !== from) {
    nodes.push(cursor);
    cursor = parent[cursor];
  }
  nodes.push(from);
  nodes.reverse();

  const edgeIds: string[] = [];
  const clauses = new Set<number>();
  for (let i = 0; i + 1 < nodes.length; i++) {
    const id = `${nodes[i]}->${nodes[i + 1]}`;
    edgeIds.push(id);
    const edge = edgeByPair.get(id);
    if (edge) for (const clause of edge.clauses) clauses.add(clause);
  }
  return { nodes, edgeIds, clauses: [...clauses].sort((a, b) => a - b) };
}

export function satisfiesTwoSat(formula: TwoSatFormula, assignment: boolean[]): boolean {
  return formula.clauses.every((clause) =>
    clause.lits.some((lit) => {
      const value = assignment[Math.abs(lit) - 1];
      if (value === undefined) return false;
      return lit > 0 ? value : !value;
    }),
  );
}

function findConflict(formula: TwoSatFormula, graph: ImplicationGraph, scc: SccResult): TwoSatConflict | null {
  for (let variableIndex = 0; variableIndex < formula.variables.length; variableIndex++) {
    const positiveNode = variableIndex * 2;
    const negativeNode = positiveNode + 1;
    if (scc.componentOf[positiveNode] !== scc.componentOf[negativeNode]) continue;
    const forward = findImplicationPath(graph, positiveNode, negativeNode);
    const backward = findImplicationPath(graph, negativeNode, positiveNode);
    if (!forward || !backward) continue;
    return {
      variableIndex,
      variableName: formula.variables[variableIndex],
      positiveNode,
      negativeNode,
      component: scc.componentOf[positiveNode],
      forward,
      backward,
    };
  }
  return null;
}

export function solveTwoSat(formula: TwoSatFormula): TwoSatSolution {
  const graph = buildImplicationGraph(formula);
  const scc = computeScc(graph);
  const condensation = computeCondensation(graph, scc);

  const statuses: TwoSatVariableStatus[] = formula.variables.map((name, index) => {
    const positiveNode = index * 2;
    const negativeNode = positiveNode + 1;
    const positiveComponent = scc.componentOf[positiveNode];
    const negativeComponent = scc.componentOf[negativeNode];
    return {
      index,
      name,
      positiveNode,
      negativeNode,
      positiveComponent,
      negativeComponent,
      sameComponent: positiveComponent === negativeComponent,
      value: null,
    };
  });

  const satisfiable = statuses.every((status) => !status.sameComponent);
  if (!satisfiable) {
    return {
      formula,
      graph,
      scc,
      condensation,
      satisfiable: false,
      assignment: null,
      model: null,
      statuses,
      conflict: findConflict(formula, graph, scc),
    };
  }

  const assignment: boolean[] = [];
  const model: Record<string, boolean> = {};
  for (const status of statuses) {
    // Component ids grow from sources to sinks in the condensation, so the
    // later component in topological order receives the true literal.
    const value = status.positiveComponent > status.negativeComponent;
    status.value = value;
    assignment.push(value);
    model[status.name] = value;
  }

  return {
    formula,
    graph,
    scc,
    condensation,
    satisfiable: true,
    assignment,
    model,
    statuses,
    conflict: null,
  };
}
