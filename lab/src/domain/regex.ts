/* Regular expressions: parser, Thompson ε-NFA, subset DFA, minimization and equivalence. */

export const REGEX_ALPHABET = ["a", "b"] as const;
export type RegexSymbol = (typeof REGEX_ALPHABET)[number];

export const MAX_REGEX_LENGTH = 120;
export const MAX_NFA_STATES = 200;
export const MAX_DFA_STATES = 64;
export const MAX_WORD_LENGTH = 80;

export type RegexAst =
  | { kind: "empty" }
  | { kind: "symbol"; symbol: RegexSymbol }
  | { kind: "concat"; left: RegexAst; right: RegexAst }
  | { kind: "union"; left: RegexAst; right: RegexAst }
  | { kind: "star"; child: RegexAst };

export class RegexSyntaxError extends Error {
  readonly position: number;

  constructor(message: string, position: number) {
    super(`${message} (позиция ${position + 1})`);
    this.name = "RegexSyntaxError";
    this.position = position;
  }
}

class Parser {
  private index = 0;

  constructor(private readonly source: string) {}

  parse(): RegexAst {
    const ast = this.parseUnion();
    this.skipSpace();
    if (this.index < this.source.length) {
      if (this.source[this.index] === ")") this.error("Лишняя закрывающая скобка");
      this.error(`Лишний символ «${this.source[this.index]}»`);
    }
    return ast;
  }

  private parseUnion(): RegexAst {
    let left = this.parseConcat();
    while (this.peek() === "|") {
      this.index += 1;
      if (this.peek() === "" || this.peek() === ")") {
        this.error("После | ожидается выражение");
      }
      const right = this.parseConcat();
      left = { kind: "union", left, right };
    }
    return left;
  }

  private parseConcat(): RegexAst {
    const items: RegexAst[] = [];
    while (true) {
      const next = this.peek();
      if (next === "" || next === ")" || next === "|") break;
      items.push(this.parseRepeat());
    }
    if (items.length === 0) {
      this.error("Ожидается литерал a, b, ε или '('");
    }
    let result = items[0] as RegexAst;
    for (let i = 1; i < items.length; i += 1) {
      result = { kind: "concat", left: result, right: items[i] as RegexAst };
    }
    return result;
  }

  private parseRepeat(): RegexAst {
    let node = this.parseAtom();
    while (true) {
      const op = this.peek();
      if (op !== "*" && op !== "+" && op !== "?") break;
      this.index += 1;
      if (op === "*") {
        node = { kind: "star", child: node };
      } else if (op === "+") {
        node = { kind: "concat", left: node, right: { kind: "star", child: node } };
      } else {
        node = { kind: "union", left: node, right: { kind: "empty" } };
      }
    }
    return node;
  }

  private parseAtom(): RegexAst {
    const ch = this.peek();
    if (ch === "a" || ch === "b") {
      this.index += 1;
      return { kind: "symbol", symbol: ch };
    }
    if (ch === "ε") {
      this.index += 1;
      return { kind: "empty" };
    }
    if (ch === "(") {
      const open = this.index;
      this.index += 1;
      const inner = this.parseUnion();
      if (this.peek() !== ")") {
        this.error("Не закрыта скобка", open);
      }
      this.index += 1;
      return inner;
    }
    if (ch === "") {
      this.error("Выражение оборвалось: ожидается литерал a, b, ε или '('");
    }
    if (ch === "*" || ch === "+" || ch === "?") {
      this.error(`Оператор ${ch} должен следовать за выражением`);
    }
    if (ch === ")") {
      this.error("Лишняя закрывающая скобка");
    }
    if (ch === "|") {
      this.error("Лишний оператор |");
    }
    this.error(`Неизвестный символ «${ch}». Алфавит: a, b; пустое слово: ε`);
  }

  private peek(): string {
    this.skipSpace();
    return this.source[this.index] ?? "";
  }

  private skipSpace(): void {
    while (this.index < this.source.length && /\s/.test(this.source[this.index] ?? "")) {
      this.index += 1;
    }
  }

  private error(message: string, position = this.index): never {
    throw new RegexSyntaxError(message, position);
  }
}

export function parseRegex(source: string): RegexAst {
  const text = String(source);
  if (text.trim() === "") {
    throw new RegexSyntaxError("Выражение пустое; используйте ε для пустого слова", 0);
  }
  if (text.length > MAX_REGEX_LENGTH) {
    throw new RegexSyntaxError(`Выражение длиннее ${MAX_REGEX_LENGTH} символов`, MAX_REGEX_LENGTH);
  }
  return new Parser(text).parse();
}

export interface NfaTransition {
  symbol: RegexSymbol;
  to: number;
}

export interface NfaState {
  id: number;
  epsilon: number[];
  transitions: NfaTransition[];
  accepting: boolean;
}

export interface Nfa {
  states: NfaState[];
  start: number;
  accept: number;
  alphabet: readonly RegexSymbol[];
}

interface Fragment {
  start: number;
  accept: number;
}

class NfaBuilder {
  readonly states: NfaState[] = [];

  create(): number {
    if (this.states.length >= MAX_NFA_STATES) {
      throw new Error(`Слишком большое выражение: больше ${MAX_NFA_STATES} состояний ε-NFA.`);
    }
    const id = this.states.length;
    this.states.push({ id, epsilon: [], transitions: [], accepting: false });
    return id;
  }

  addEpsilon(from: number, to: number): void {
    const list = this.states[from]?.epsilon;
    if (list && !list.includes(to)) list.push(to);
  }

  addTransition(from: number, symbol: RegexSymbol, to: number): void {
    this.states[from]?.transitions.push({ symbol, to });
  }
}

function compileAst(builder: NfaBuilder, ast: RegexAst): Fragment {
  if (ast.kind === "empty") {
    const start = builder.create();
    const accept = builder.create();
    builder.addEpsilon(start, accept);
    return { start, accept };
  }
  if (ast.kind === "symbol") {
    const start = builder.create();
    const accept = builder.create();
    builder.addTransition(start, ast.symbol, accept);
    return { start, accept };
  }
  if (ast.kind === "concat") {
    const left = compileAst(builder, ast.left);
    const right = compileAst(builder, ast.right);
    builder.addEpsilon(left.accept, right.start);
    return { start: left.start, accept: right.accept };
  }
  if (ast.kind === "union") {
    const start = builder.create();
    const accept = builder.create();
    const left = compileAst(builder, ast.left);
    const right = compileAst(builder, ast.right);
    builder.addEpsilon(start, left.start);
    builder.addEpsilon(start, right.start);
    builder.addEpsilon(left.accept, accept);
    builder.addEpsilon(right.accept, accept);
    return { start, accept };
  }
  const start = builder.create();
  const accept = builder.create();
  const child = compileAst(builder, ast.child);
  builder.addEpsilon(start, child.start);
  builder.addEpsilon(start, accept);
  builder.addEpsilon(child.accept, child.start);
  builder.addEpsilon(child.accept, accept);
  return { start, accept };
}

export function astToNfa(ast: RegexAst, alphabet: readonly RegexSymbol[] = REGEX_ALPHABET): Nfa {
  const builder = new NfaBuilder();
  const fragment = compileAst(builder, ast);
  const acceptState = builder.states[fragment.accept];
  if (acceptState) acceptState.accepting = true;
  return {
    states: builder.states,
    start: fragment.start,
    accept: fragment.accept,
    alphabet: [...alphabet],
  };
}

export function epsilonClosure(nfa: Nfa, seeds: Iterable<number>): number[] {
  const seen = new Set<number>();
  const stack = [...seeds];
  while (stack.length > 0) {
    const id = stack.pop() as number;
    if (seen.has(id)) continue;
    const state = nfa.states[id];
    if (!state) continue;
    seen.add(id);
    for (const next of state.epsilon) stack.push(next);
  }
  return [...seen].sort((a, b) => a - b);
}

function moveOnSymbol(nfa: Nfa, members: readonly number[], symbol: RegexSymbol): number[] {
  const targets = new Set<number>();
  for (const member of members) {
    for (const transition of nfa.states[member]?.transitions ?? []) {
      if (transition.symbol === symbol) targets.add(transition.to);
    }
  }
  return [...targets].sort((a, b) => a - b);
}

export interface DfaState {
  id: number;
  members: number[];
  accepting: boolean;
  transitions: Record<string, number>;
}

export interface Dfa {
  states: DfaState[];
  start: number;
  alphabet: readonly RegexSymbol[];
}

export function subsetConstruction(nfa: Nfa, maxStates = MAX_DFA_STATES): Dfa {
  const alphabet = [...nfa.alphabet];
  const keys = new Map<string, number>();
  const subsets: number[][] = [];
  const transitions: Array<Record<string, number>> = [];

  function enqueue(members: number[]): number {
    const key = members.join(",");
    const existing = keys.get(key);
    if (existing !== undefined) return existing;
    if (subsets.length >= maxStates) {
      throw new Error(`Слишком много состояний ДКА ( больше ${maxStates}); упростите выражение.`);
    }
    const id = subsets.length;
    keys.set(key, id);
    subsets.push(members);
    transitions.push({});
    return id;
  }

  enqueue(epsilonClosure(nfa, [nfa.start]));
  for (let id = 0; id < subsets.length; id += 1) {
    const members = subsets[id] as number[];
    for (const symbol of alphabet) {
      const closure = epsilonClosure(nfa, moveOnSymbol(nfa, members, symbol));
      const to = enqueue(closure);
      (transitions[id] as Record<string, number>)[symbol] = to;
    }
  }

  const states: DfaState[] = subsets.map((members, id) => ({
    id,
    members,
    accepting: members.some((member) => nfa.states[member]?.accepting === true),
    transitions: transitions[id] as Record<string, number>,
  }));

  return { states, start: 0, alphabet };
}

export function subsetLabel(members: readonly number[]): string {
  return members.length === 0 ? "∅" : `{${members.join(",")}}`;
}

function astEnds(ast: RegexAst, word: string, start: number): Set<number> {
  if (ast.kind === "empty") return new Set([start]);
  if (ast.kind === "symbol") return word[start] === ast.symbol ? new Set([start + 1]) : new Set();
  if (ast.kind === "union") {
    return new Set([...astEnds(ast.left, word, start), ...astEnds(ast.right, word, start)]);
  }
  if (ast.kind === "concat") {
    const ends = new Set<number>();
    for (const middle of astEnds(ast.left, word, start)) {
      for (const end of astEnds(ast.right, word, middle)) ends.add(end);
    }
    return ends;
  }
  const ends = new Set<number>([start]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const position = queue[head] as number;
    for (const next of astEnds(ast.child, word, position)) {
      if (!ends.has(next)) {
        ends.add(next);
        queue.push(next);
      }
    }
  }
  return ends;
}

/** Reference matcher on the AST: independent of Thompson, subset construction and minimization. */
export function matchAst(ast: RegexAst, word: string): boolean {
  const input = normalizeInputWord(word);
  return astEnds(ast, input, 0).has(input.length);
}

export interface NfaRun {
  word: string;
  accepted: boolean;
  states: number[][];
}

export function runNfa(nfa: Nfa, word: string): NfaRun {
  const input = normalizeInputWord(word);
  let current = epsilonClosure(nfa, [nfa.start]);
  const states: number[][] = [current];
  for (const char of input) {
    current = epsilonClosure(nfa, moveOnSymbol(nfa, current, char as RegexSymbol));
    states.push(current);
  }
  return {
    word: input,
    accepted: current.some((id) => nfa.states[id]?.accepting === true),
    states,
  };
}

export function wordError(word: string, alphabet: readonly string[] = REGEX_ALPHABET): string | null {
  const value = word.trim();
  if (value === "" || value === "ε") return null;
  if (value.length > MAX_WORD_LENGTH) {
    return `Слово длиннее ${MAX_WORD_LENGTH} символов.`;
  }
  for (const char of value) {
    if (!alphabet.includes(char)) {
      return `Слово содержит «${char}» вне алфавита ${alphabet.join(", ")}.`;
    }
  }
  return null;
}

export function normalizeInputWord(word: string): string {
  const value = word.trim();
  return value === "ε" ? "" : value;
}

export interface DfaStep {
  from: number;
  symbol: string;
  to: number;
}

export interface DfaRun {
  word: string;
  accepted: boolean;
  states: number[];
  steps: DfaStep[];
}

export function runDfa(dfa: Dfa, word: string): DfaRun {
  const input = normalizeInputWord(word);
  let state = dfa.start;
  const states = [state];
  const steps: DfaStep[] = [];
  for (const symbol of input) {
    const next = dfa.states[state]?.transitions[symbol];
    if (next === undefined) {
      throw new Error(`Нет перехода из состояния ${state} по символу «${symbol}».`);
    }
    steps.push({ from: state, symbol, to: next });
    state = next;
    states.push(state);
  }
  return { word: input, accepted: dfa.states[state]?.accepting === true, states, steps };
}

export function equivalenceCounterexample(
  first: Dfa,
  second: Dfa,
  alphabet: readonly string[] = first.alphabet,
): string | null {
  const symbols = [...alphabet];
  const accepting = (dfa: Dfa, state: number): boolean => state >= 0 && dfa.states[state]?.accepting === true;
  const step = (dfa: Dfa, state: number, symbol: string): number =>
    state < 0 ? -1 : (dfa.states[state]?.transitions[symbol] ?? -1);

  const visited = new Set<string>([`${first.start},${second.start}`]);
  const queue: Array<{ a: number; b: number; word: string }> = [{ a: first.start, b: second.start, word: "" }];
  for (let head = 0; head < queue.length; head += 1) {
    const item = queue[head] as { a: number; b: number; word: string };
    if (accepting(first, item.a) !== accepting(second, item.b)) return item.word;
    for (const symbol of symbols) {
      const a = step(first, item.a, symbol);
      const b = step(second, item.b, symbol);
      const key = `${a},${b}`;
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ a, b, word: item.word + symbol });
      }
    }
  }
  return null;
}

export function minimizeDfa(dfa: Dfa): Dfa {
  const count = dfa.states.length;
  if (count === 0) return { states: [], start: dfa.start, alphabet: [...dfa.alphabet] };
  const alphabet = [...dfa.alphabet];
  const accepting: number[] = [];
  const other: number[] = [];
  for (let state = 0; state < count; state += 1) {
    if (dfa.states[state]?.accepting) accepting.push(state);
    else other.push(state);
  }
  let groups: number[][] = [];
  if (other.length > 0) groups.push(other);
  if (accepting.length > 0) groups.push(accepting);
  groups.sort((a, b) => Math.min(...a) - Math.min(...b));

  let changed = true;
  while (changed) {
    changed = false;
    const groupOf = new Array<number>(count).fill(0);
    groups.forEach((group, index) => {
      for (const state of group) groupOf[state] = index;
    });
    const nextGroups: number[][] = [];
    for (const group of groups) {
      const buckets = new Map<string, number[]>();
      for (const state of group) {
        const row = dfa.states[state];
        const signature = alphabet
          .map((symbol) => {
            const target = row?.transitions[symbol];
            return target === undefined || groupOf[target] === undefined ? "?" : String(groupOf[target]);
          })
          .join("|");
        const bucket = buckets.get(signature);
        if (bucket) bucket.push(state);
        else buckets.set(signature, [state]);
      }
      if (buckets.size === 1) {
        nextGroups.push(group);
      } else {
        changed = true;
        const sortedBuckets = [...buckets.values()].sort((a, b) => Math.min(...a) - Math.min(...b));
        nextGroups.push(...sortedBuckets);
      }
    }
    groups = nextGroups;
  }

  const groupOf = new Array<number>(count).fill(0);
  groups.forEach((group, index) => {
    for (const state of group) groupOf[state] = index;
  });

  const startGroup = groupOf[dfa.start] ?? 0;
  const order: number[] = [];
  const seen = new Set<number>([startGroup]);
  const queue = [startGroup];
  while (queue.length > 0) {
    const groupIndex = queue.shift() as number;
    order.push(groupIndex);
    const members = groups[groupIndex] ?? [];
    const representative = members[0];
    if (representative === undefined) continue;
    for (const symbol of alphabet) {
      const target = dfa.states[representative]?.transitions[symbol];
      if (target === undefined) continue;
      const targetGroup = groupOf[target];
      if (targetGroup !== undefined && !seen.has(targetGroup)) {
        seen.add(targetGroup);
        queue.push(targetGroup);
      }
    }
  }
  for (let index = 0; index < groups.length; index += 1) {
    if (!seen.has(index)) {
      seen.add(index);
      order.push(index);
    }
  }

  const nextId = new Map<number, number>();
  for (let newIndex = 0; newIndex < order.length; newIndex += 1) {
    nextId.set(order[newIndex] as number, newIndex);
  }

  const states: DfaState[] = order.map((oldGroupIndex, newIndex) => {
    const members = (groups[oldGroupIndex] ?? []).slice().sort((a, b) => a - b);
    const representative = members[0] as number;
    const old = dfa.states[representative];
    const transitions: Record<string, number> = {};
    for (const symbol of alphabet) {
      const target = old?.transitions[symbol];
      const targetGroup = target === undefined ? undefined : groupOf[target];
      transitions[symbol] = targetGroup === undefined ? -1 : (nextId.get(targetGroup) ?? -1);
    }
    return {
      id: newIndex,
      members,
      accepting: old?.accepting === true,
      transitions,
    };
  });

  return {
    states,
    start: nextId.get(startGroup) ?? 0,
    alphabet,
  };
}

export interface RegexStats {
  nfaStates: number;
  dfaStates: number;
  minStates: number;
  saved: number;
}

export interface RegexAnalysis {
  source: string;
  ast: RegexAst;
  alphabet: readonly RegexSymbol[];
  nfa: Nfa;
  dfa: Dfa;
  minDfa: Dfa;
  minimizedEquivalent: boolean;
  counterexample: string | null;
  stats: RegexStats;
}

export function analyzeRegex(source: string): RegexAnalysis {
  const ast = parseRegex(source);
  const nfa = astToNfa(ast, REGEX_ALPHABET);
  const dfa = subsetConstruction(nfa);
  const minDfa = minimizeDfa(dfa);
  const counterexample = equivalenceCounterexample(dfa, minDfa);
  return {
    source,
    ast,
    alphabet: [...REGEX_ALPHABET],
    nfa,
    dfa,
    minDfa,
    minimizedEquivalent: counterexample === null,
    counterexample,
    stats: {
      nfaStates: nfa.states.length,
      dfaStates: dfa.states.length,
      minStates: minDfa.states.length,
      saved: dfa.states.length - minDfa.states.length,
    },
  };
}
