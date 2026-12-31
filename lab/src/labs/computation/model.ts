/* Theory of computation: DFA runs, Turing machines and undecidability classification cards. */

export interface DfaDefinition {
  id: string;
  label: string;
  description: string;
  transitions: number[][];
  accepting: boolean[];
}

export interface DfaRun {
  normalized: string;
  path: number[];
  accepted: boolean;
}

export const DFA_PRESETS: DfaDefinition[] = [
  {
    id: "ends01",
    label: "Заканчивается на 01",
    description: "Три состояния: q0 - нет подходящего суффикса, q1 - последний символ 0, q2 - последние два 01.",
    transitions: [
      [1, 0],
      [1, 2],
      [1, 0],
    ],
    accepting: [false, false, true],
  },
  {
    id: "mod3",
    label: "Длина кратна 3",
    description: "Состояние хранит остаток длины слова по модулю 3; принимает q0.",
    transitions: [
      [1, 1],
      [2, 2],
      [0, 0],
    ],
    accepting: [true, false, false],
  },
  {
    id: "one1",
    label: "Ровно одна единица",
    description: "q0 - единиц ещё нет, q1 - одна, q2 - больше одной; принимает q1.",
    transitions: [
      [0, 1],
      [1, 2],
      [2, 2],
    ],
    accepting: [false, true, false],
  },
];

export function dfaPresetById(id: string): DfaDefinition | undefined {
  return DFA_PRESETS.find((preset) => preset.id === id);
}

export function removeDfaState(definition: DfaDefinition, index: number): DfaDefinition {
  const size = definition.transitions.length;
  const clone = {
    ...definition,
    transitions: definition.transitions.map((row) => row.slice()),
    accepting: definition.accepting.slice(),
  };
  if (!Number.isInteger(index) || index <= 0 || index >= size || size <= 1) return clone;
  const remap = (target: number) => (target === index ? 0 : target > index ? target - 1 : target);
  return {
    ...clone,
    transitions: definition.transitions.filter((_, rowIndex) => rowIndex !== index).map((row) => row.map(remap)),
    accepting: definition.accepting.filter((_, rowIndex) => rowIndex !== index),
  };
}

export function normalizeWord(word: string): string {
  return word.replace(/[^01]/g, "");
}

export function binaryWordError(word: string): string {
  return /^[01]*$/.test(word) ? "" : "Слово должно состоять только из символов 0 и 1.";
}

export function runDfa(definition: DfaDefinition, word: string): DfaRun {
  const normalized = normalizeWord(word);
  let state = 0;
  const path = [state];
  for (const char of normalized) {
    const symbol = char === "1" ? 1 : 0;
    const next = definition.transitions[state]?.[symbol];
    state = typeof next === "number" ? next : state;
    path.push(state);
  }
  return { normalized, path, accepted: Boolean(definition.accepting[state]) };
}

export type NfaSymbol = "0" | "1" | "ε";
export const NFA_SYMBOLS: readonly NfaSymbol[] = ["0", "1", "ε"];
export const NFA_EPSILON_INDEX = 2;

/**
 * NFA over {0, 1} with epsilon transitions.
 * transitions[state][symbol] lists targets, where symbol 0 is "0", 1 is "1",
 * and NFA_EPSILON_INDEX is "ε".
 */
export interface NfaDefinition {
  id: string;
  label: string;
  description: string;
  states: string[];
  start: number;
  accepting: boolean[];
  transitions: number[][][];
}

export interface NfaStep {
  symbol: 0 | 1;
  before: number[];
  moved: number[];
  after: number[];
}

export interface NfaRun {
  normalized: string;
  start: number[];
  steps: NfaStep[];
  finalSet: number[];
  accepted: boolean;
}

export interface SubsetDfaState {
  id: string;
  subset: number[];
  accepting: boolean;
  transitions: [number, number];
}

export interface SubsetDfa {
  states: SubsetDfaState[];
  start: number;
  totalSubsets: number;
}

export interface SubsetDfaRun {
  normalized: string;
  path: number[];
  subsets: number[][];
  accepted: boolean;
}

export interface NfaDfaCheck {
  maxLength: number;
  checked: number;
  equivalent: boolean;
  counterexample: string | null;
}

export interface NfaDiagnostics {
  closures: number[][];
  startClosure: number[];
  nullable: boolean;
  acceptingInStartClosure: number[];
  epsilonEdges: number;
  unreachable: number[];
}

export interface NfaTargetsParse {
  targets: number[];
  error: string | null;
}

export const NFA_PRESETS: NfaDefinition[] = [
  {
    id: "ends01",
    label: "Заканчивается на 01",
    description:
      "Три состояния: s ждёт подходящую пару, q1 проверяет ноль, q2 принимает 01. На нуле s раздваивается: остаётся в s или начинает проверку.",
    states: ["s", "q1", "q2"],
    start: 0,
    accepting: [false, false, true],
    transitions: [
      [[0, 1], [0], []],
      [[], [2], []],
      [[], [], []],
    ],
  },
  {
    id: "third-one",
    label: "Третий с конца равен 1",
    description:
      "Четыре состояния угадывают единицу и отсчитывают два символа. ДКА по подмножествам требует восемь состояний: язык различает все суффиксы длины три.",
    states: ["s", "q1", "q2", "q3"],
    start: 0,
    accepting: [false, false, false, true],
    transitions: [
      [[0], [0, 1], []],
      [[2], [2], []],
      [[3], [3], []],
      [[], [], []],
    ],
  },
  {
    id: "astar-b",
    label: "0*1* с ε-переходами",
    description:
      "Замыкание старта сразу даёт {q0, q1, q2}. Петля по 0 в q1 сменяется ε-переходом в q2 и петлёй по 1; пустое слово принимается, ∅ — ловушка.",
    states: ["q0", "q1", "q2"],
    start: 0,
    accepting: [false, false, true],
    transitions: [
      [[], [], [1]],
      [[1], [], [2]],
      [[], [2], []],
    ],
  },
  {
    id: "eps-trap",
    label: "Ловушка ε (Σ*)",
    description:
      "ε-ребро из s в принимающее q2 с петлями по 0 и 1 разрешает дочитать после него что угодно. Пустое слово тоже принято, язык вырастает до Σ*.",
    states: ["s", "q0", "q1", "q2"],
    start: 0,
    accepting: [false, false, false, true],
    transitions: [
      [[], [], [1, 3]],
      [[1, 2], [1], []],
      [[], [3], []],
      [[3], [3], []],
    ],
  },
];

export function nfaPresetById(id: string): NfaDefinition | undefined {
  return NFA_PRESETS.find((preset) => preset.id === id);
}

export function cloneNfa(nfa: NfaDefinition): NfaDefinition {
  return {
    ...nfa,
    states: [...nfa.states],
    accepting: [...nfa.accepting],
    transitions: nfa.transitions.map((row) => row.map((targets) => [...targets])),
  };
}

function uniqueSortedStates(values: Iterable<number>, stateCount: number): number[] {
  const unique = new Set<number>();
  for (const value of values) {
    if (Number.isInteger(value) && value >= 0 && value < stateCount) unique.add(value);
  }
  return [...unique].sort((a, b) => a - b);
}

export function nfaEpsilonClosure(nfa: NfaDefinition, seeds: Iterable<number>): number[] {
  const seen = new Set<number>();
  const stack: number[] = [];
  for (const seed of seeds) {
    if (Number.isInteger(seed) && seed >= 0 && seed < nfa.states.length && !seen.has(seed)) {
      seen.add(seed);
      stack.push(seed);
    }
  }
  while (stack.length > 0) {
    const state = stack.pop() as number;
    const transitions = nfa.transitions[state]?.[NFA_EPSILON_INDEX] ?? [];
    for (const target of transitions) {
      if (target >= 0 && target < nfa.states.length && !seen.has(target)) {
        seen.add(target);
        stack.push(target);
      }
    }
  }
  return [...seen].sort((a, b) => a - b);
}

export function nfaClosures(nfa: NfaDefinition): number[][] {
  return nfa.states.map((_, index) => nfaEpsilonClosure(nfa, [index]));
}

export function nfaMove(nfa: NfaDefinition, states: readonly number[], symbol: 0 | 1): number[] {
  const targets: number[] = [];
  for (const state of states) {
    const row = nfa.transitions[state];
    if (!row) continue;
    for (const target of row[symbol] ?? []) targets.push(target);
  }
  return uniqueSortedStates(targets, nfa.states.length);
}

export function nfaAdvance(nfa: NfaDefinition, current: readonly number[], symbol: 0 | 1): NfaStep {
  const before = uniqueSortedStates(current, nfa.states.length);
  const moved = nfaMove(nfa, before, symbol);
  const after = nfaEpsilonClosure(nfa, moved);
  return { symbol, before, moved, after };
}

export function runNfa(nfa: NfaDefinition, word: string): NfaRun {
  const normalized = normalizeWord(word);
  const start = nfaEpsilonClosure(nfa, [nfa.start]);
  let current = start;
  const steps: NfaStep[] = [];
  for (const char of normalized) {
    const step = nfaAdvance(nfa, current, char === "1" ? 1 : 0);
    steps.push(step);
    current = step.after;
  }
  return {
    normalized,
    start,
    steps,
    finalSet: current,
    accepted: current.some((state) => Boolean(nfa.accepting[state])),
  };
}

function subsetKey(subset: readonly number[]): string {
  return subset.join(",");
}

export function subsetConstruction(nfa: NfaDefinition): SubsetDfa {
  const startSubset = nfaEpsilonClosure(nfa, [nfa.start]);
  const keys: string[] = [subsetKey(startSubset)];
  const indexByKey = new Map<string, number>([[keys[0], 0]]);
  const states: SubsetDfaState[] = [];
  for (let cursor = 0; cursor < keys.length; cursor++) {
    const key = keys[cursor];
    const subset = key === "" ? [] : key.split(",").map(Number);
    const transitions: [number, number] = [0, 0];
    for (const symbol of [0, 1] as const) {
      const moved = nfaMove(nfa, subset, symbol);
      const next = nfaEpsilonClosure(nfa, moved);
      const nextKey = subsetKey(next);
      let id = indexByKey.get(nextKey);
      if (id === undefined) {
        id = keys.length;
        keys.push(nextKey);
        indexByKey.set(nextKey, id);
      }
      transitions[symbol] = id;
    }
    states.push({
      id: `S${cursor}`,
      subset,
      accepting: subset.some((state) => Boolean(nfa.accepting[state])),
      transitions,
    });
  }
  return { states, start: 0, totalSubsets: 2 ** nfa.states.length };
}

export function runSubsetDfa(dfa: SubsetDfa, word: string): SubsetDfaRun {
  const normalized = normalizeWord(word);
  let state = dfa.start;
  const path = [state];
  for (const char of normalized) {
    const symbol = char === "1" ? 1 : 0;
    const next = dfa.states[state]?.transitions[symbol];
    state = typeof next === "number" ? next : state;
    path.push(state);
  }
  const subsets = path.map((id) => dfa.states[id]?.subset.slice() ?? []);
  return {
    normalized,
    path,
    subsets,
    accepted: Boolean(dfa.states[state]?.accepting),
  };
}

export function checkNfaDfaEquivalence(nfa: NfaDefinition, dfa: SubsetDfa, maxLength = 5): NfaDfaCheck {
  const limit = Math.max(0, Math.floor(maxLength));
  let checked = 0;
  let counterexample: string | null = null;
  for (let length = 0; length <= limit && counterexample === null; length++) {
    const count = 1 << length;
    for (let bits = 0; bits < count; bits++) {
      let word = "";
      for (let position = length - 1; position >= 0; position--) {
        word += (bits >> position) & 1 ? "1" : "0";
      }
      checked++;
      if (runNfa(nfa, word).accepted !== runSubsetDfa(dfa, word).accepted) {
        counterexample = word;
        break;
      }
    }
  }
  return { maxLength: limit, checked, equivalent: counterexample === null, counterexample };
}

export function nfaDiagnostics(nfa: NfaDefinition): NfaDiagnostics {
  const closures = nfaClosures(nfa);
  const startClosure = nfaEpsilonClosure(nfa, [nfa.start]);
  const acceptingInStartClosure = startClosure.filter((state) => Boolean(nfa.accepting[state]));
  const epsilonEdges = nfa.transitions.reduce((sum, row) => sum + (row[NFA_EPSILON_INDEX]?.length ?? 0), 0);
  const reachable = new Set<number>();
  const stack: number[] = [];
  for (const state of startClosure) {
    if (!reachable.has(state)) {
      reachable.add(state);
      stack.push(state);
    }
  }
  while (stack.length > 0) {
    const state = stack.pop() as number;
    const row = nfa.transitions[state];
    if (!row) continue;
    for (const bucket of row) {
      for (const target of bucket) {
        if (target >= 0 && target < nfa.states.length && !reachable.has(target)) {
          reachable.add(target);
          stack.push(target);
        }
      }
    }
  }
  const unreachable = nfa.states.map((_, index) => index).filter((index) => !reachable.has(index));
  return {
    closures,
    startClosure,
    nullable: acceptingInStartClosure.length > 0,
    acceptingInStartClosure,
    epsilonEdges,
    unreachable,
  };
}

export function formatNfaTargets(targets: readonly number[], states: readonly string[]): string {
  return targets.map((target) => states[target] ?? `?${target}`).join(", ");
}

export function parseNfaTargets(text: string, states: readonly string[]): NfaTargetsParse {
  const trimmed = text.trim();
  if (
    trimmed === "" ||
    trimmed === "—" ||
    trimmed === "–" ||
    trimmed === "-" ||
    trimmed === "∅" ||
    trimmed === "emptyset" ||
    trimmed.toLowerCase() === "нет"
  ) {
    return { targets: [], error: null };
  }
  const tokens = trimmed
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
  const targets: number[] = [];
  for (const rawToken of tokens) {
    const token = rawToken.replace(/^[{([]+/, "").replace(/[})\]]+$/, "");
    const index = states.indexOf(token);
    if (index < 0) return { targets: [], error: `Неизвестное состояние «${token}».` };
    if (!targets.includes(index)) targets.push(index);
  }
  targets.sort((a, b) => a - b);
  return { targets, error: null };
}

export function setNfaTransition(
  nfa: NfaDefinition,
  state: number,
  symbol: number,
  targets: readonly number[],
): NfaDefinition {
  if (state < 0 || state >= nfa.states.length || symbol < 0 || symbol > NFA_EPSILON_INDEX) {
    return cloneNfa(nfa);
  }
  const next = cloneNfa(nfa);
  next.transitions[state][symbol] = uniqueSortedStates(targets, nfa.states.length);
  return next;
}

export function removeNfaTransitionPair(nfa: NfaDefinition, from: number, to: number): NfaDefinition {
  if (from < 0 || from >= nfa.states.length || to < 0 || to >= nfa.states.length) {
    return cloneNfa(nfa);
  }
  const next = cloneNfa(nfa);
  next.transitions[from] = next.transitions[from].map((bucket) => bucket.filter((target) => target !== to));
  return next;
}

export function setNfaStart(nfa: NfaDefinition, index: number): NfaDefinition {
  if (!Number.isInteger(index) || index < 0 || index >= nfa.states.length) return cloneNfa(nfa);
  return { ...cloneNfa(nfa), start: index };
}

export function setNfaAccepting(nfa: NfaDefinition, index: number, accepting: boolean): NfaDefinition {
  if (!Number.isInteger(index) || index < 0 || index >= nfa.states.length) return cloneNfa(nfa);
  const next = cloneNfa(nfa);
  next.accepting[index] = Boolean(accepting);
  return next;
}

export function addNfaState(nfa: NfaDefinition, rawName: string): { nfa: NfaDefinition; error: string | null } {
  const name = rawName.trim();
  if (name.length === 0) return { nfa, error: "Имя состояния не может быть пустым." };
  if (/[\s,;{}]/.test(name)) {
    return { nfa, error: "Имя состояния не должно содержать пробелы, запятые и скобки." };
  }
  if (nfa.states.includes(name)) return { nfa, error: `Состояние ${name} уже есть.` };
  const next = cloneNfa(nfa);
  next.states.push(name);
  next.accepting.push(false);
  next.transitions.push([[], [], []]);
  return { nfa: next, error: null };
}

export function removeNfaState(nfa: NfaDefinition, index: number): { nfa: NfaDefinition; error: string | null } {
  if (nfa.states.length <= 1) {
    return { nfa, error: "В автомате должно остаться хотя бы одно состояние." };
  }
  if (!Number.isInteger(index) || index < 0 || index >= nfa.states.length) {
    return { nfa, error: "Такого состояния нет." };
  }
  const next = cloneNfa(nfa);
  next.states.splice(index, 1);
  next.accepting.splice(index, 1);
  next.transitions.splice(index, 1);
  const remap = (target: number) => (target === index ? -1 : target > index ? target - 1 : target);
  next.transitions = next.transitions.map((row) =>
    row.map((bucket) => uniqueSortedStates(bucket.map(remap), next.states.length)),
  );
  next.start = next.start === index ? 0 : next.start > index ? next.start - 1 : next.start;
  return { nfa: next, error: null };
}

export type TmMove = "L" | "R" | "N";
export type TmStatus = "running" | "accept" | "reject" | "limit";

export const TM_BLANK_SYMBOL = "_";
export const TM_CUSTOM_SYMBOLS = ["0", "1", TM_BLANK_SYMBOL];
export const TM_DEFAULT_MAX_STEPS = 300;
export const TM_MAX_STEPS = 5000;

export interface TmTransition {
  write: string;
  move: TmMove;
  next: string;
}

export interface TmMachine {
  id: string;
  label: string;
  description: string;
  states: string[];
  symbols: string[];
  start: string;
  accept: string;
  reject: string;
  transitions: Record<string, TmTransition>;
}

export interface TmFrame {
  state: string;
  head: number;
  tape: string[];
  status: TmStatus;
  step: number;
  action: string;
  transitionKey: string | null;
}

export interface TmRun {
  frames: TmFrame[];
  status: TmStatus;
  steps: number;
  machine: TmMachine;
}

export interface TmDraft {
  states: string[];
  start: string;
  accept: string;
  reject: string;
  cells: Record<string, string>;
}

export type TmIssueCode =
  | "no-states"
  | "empty-state"
  | "bad-state-name"
  | "duplicate-state"
  | "missing-start"
  | "missing-accept"
  | "missing-reject"
  | "same-terminals"
  | "syntax"
  | "write"
  | "move"
  | "next"
  | "write-symbol"
  | "next-state";

export interface TmIssue {
  code: TmIssueCode;
  key: string;
  message: string;
}

export interface TmDraftBuild {
  machine: TmMachine;
  issues: TmIssue[];
}

export type TmParseResult =
  | { ok: true; transition: TmTransition | null }
  | { ok: false; code: "syntax" | "write" | "move" | "next"; message: string };

export const TM_PRESETS: TmMachine[] = [
  {
    id: "increment",
    label: "Прибавить 1 к двоичному числу",
    description: "q0 идёт вправо до пустого символа; q1 переносит единицу влево. 101 → 110, 111 → 1000.",
    states: ["q0", "q1", "accept", "reject"],
    symbols: ["0", "1", "_"],
    start: "q0",
    accept: "accept",
    reject: "reject",
    transitions: {
      "q0|0": { write: "0", move: "R", next: "q0" },
      "q0|1": { write: "1", move: "R", next: "q0" },
      "q0|_": { write: "_", move: "L", next: "q1" },
      "q1|0": { write: "1", move: "R", next: "accept" },
      "q1|1": { write: "0", move: "L", next: "q1" },
      "q1|_": { write: "1", move: "R", next: "accept" },
    },
  },
  {
    id: "parity",
    label: "Чётное число единиц",
    description: "q0 - чётная чётность, q1 - нечётная; по пустому символу машина останавливается.",
    states: ["q0", "q1", "accept", "reject"],
    symbols: ["0", "1", "_"],
    start: "q0",
    accept: "accept",
    reject: "reject",
    transitions: {
      "q0|0": { write: "0", move: "R", next: "q0" },
      "q0|1": { write: "1", move: "R", next: "q1" },
      "q1|0": { write: "0", move: "R", next: "q1" },
      "q1|1": { write: "1", move: "R", next: "q0" },
      "q0|_": { write: "_", move: "N", next: "accept" },
      "q1|_": { write: "_", move: "N", next: "reject" },
    },
  },
  {
    id: "flip",
    label: "Инвертировать биты",
    description: "Одно рабочее состояние q0: 0 → 1, 1 → 0, затем остановка на пустом символе.",
    states: ["q0", "accept", "reject"],
    symbols: ["0", "1", "_"],
    start: "q0",
    accept: "accept",
    reject: "reject",
    transitions: {
      "q0|0": { write: "1", move: "R", next: "q0" },
      "q0|1": { write: "0", move: "R", next: "q0" },
      "q0|_": { write: "_", move: "N", next: "accept" },
    },
  },
];

export function tmPresetById(id: string): TmMachine | undefined {
  return TM_PRESETS.find((preset) => preset.id === id);
}

export function tmSymbolsWithBlank(symbols: readonly string[]): string[] {
  return symbols.includes(TM_BLANK_SYMBOL) ? [...symbols] : [...symbols, TM_BLANK_SYMBOL];
}

export function formatTmTransition(transition: TmTransition): string {
  return `${transition.write}, ${transition.move}, ${transition.next}`;
}

export function parseTmTransitionCell(text: string): TmParseResult {
  const trimmed = text.trim();
  if (trimmed === "" || trimmed === "—" || trimmed === "–" || trimmed === "-") {
    return { ok: true, transition: null };
  }
  const parts = trimmed.includes(",") ? trimmed.split(",").map((part) => part.trim()) : trimmed.split(/\s+/);
  if (parts.length !== 3 || parts.some((part) => part.length === 0)) {
    return { ok: false, code: "syntax", message: "нужны три поля: записать, сдвинуть (L/R/N), новое состояние" };
  }
  let write = parts[0];
  if (write === "␣" || write === "·") write = TM_BLANK_SYMBOL;
  if (write.length !== 1) {
    return { ok: false, code: "write", message: "запись - ровно один символ (0, 1 или _)" };
  }
  const rawMove = parts[1].toUpperCase();
  if (rawMove !== "L" && rawMove !== "R" && rawMove !== "N") {
    return { ok: false, code: "move", message: "сдвиг должен быть L, R или N" };
  }
  const move: TmMove = rawMove;
  const next = parts[2];
  if (next.length === 0) {
    return { ok: false, code: "next", message: "укажите новое состояние" };
  }
  return { ok: true, transition: { write, move, next } };
}

export function emptyTmDraft(): TmDraft {
  return {
    states: ["q0", "accept", "reject"],
    start: "q0",
    accept: "accept",
    reject: "reject",
    cells: {},
  };
}

export function tmDraftFromMachine(machine: TmMachine): TmDraft {
  const cells: Record<string, string> = {};
  const symbols = tmSymbolsWithBlank(machine.symbols);
  for (const state of machine.states) {
    for (const symbol of symbols) {
      const transition = machine.transitions[`${state}|${symbol}`];
      cells[`${state}|${symbol}`] = transition ? formatTmTransition(transition) : "";
    }
  }
  return {
    states: [...machine.states],
    start: machine.start,
    accept: machine.accept,
    reject: machine.reject,
    cells,
  };
}

export function setTmCell(draft: TmDraft, state: string, symbol: string, text: string): TmDraft {
  return { ...draft, cells: { ...draft.cells, [`${state}|${symbol}`]: text } };
}

export type TmStateRole = "start" | "accept" | "reject";

export function setTmStateRole(draft: TmDraft, role: TmStateRole, state: string): TmDraft {
  if (role === "start") return { ...draft, start: state };
  if (role === "accept") return { ...draft, accept: state };
  return { ...draft, reject: state };
}

function stateNameProblem(name: string): string | null {
  if (name.length === 0) return "Имя состояния не может быть пустым.";
  if (/[\s,|]/.test(name)) return "Имя состояния не должно содержать пробелы, запятые или |.";
  return null;
}

export function addTmState(draft: TmDraft, rawName: string): { draft: TmDraft; error: string | null } {
  const name = rawName.trim();
  const problem = stateNameProblem(name);
  if (problem) return { draft, error: problem };
  if (draft.states.includes(name)) return { draft, error: `Состояние ${name} уже есть.` };
  return { draft: { ...draft, states: [...draft.states, name] }, error: null };
}

export function removeTmState(draft: TmDraft, name: string): { draft: TmDraft; error: string | null } {
  if (name === draft.start || name === draft.accept || name === draft.reject) {
    return { draft, error: "Нельзя удалить стартовое или терминальное состояние." };
  }
  if (!draft.states.includes(name)) return { draft, error: `Состояния ${name} нет.` };
  const cells: Record<string, string> = {};
  for (const [key, value] of Object.entries(draft.cells)) {
    if (!key.startsWith(`${name}|`)) cells[key] = value;
  }
  return { draft: { ...draft, states: draft.states.filter((state) => state !== name), cells }, error: null };
}

export function buildTmFromDraft(draft: TmDraft): TmDraftBuild {
  const issues: TmIssue[] = [];
  const symbols = tmSymbolsWithBlank(["0", "1"]);
  const states = [...draft.states];
  if (states.length === 0) {
    issues.push({ code: "no-states", key: "states", message: "В машине должно быть хотя бы одно состояние." });
  }
  const seen = new Set<string>();
  for (const state of states) {
    const problem = stateNameProblem(state);
    if (problem) {
      issues.push({
        code: state.length === 0 ? "empty-state" : "bad-state-name",
        key: `state:${state}`,
        message: problem,
      });
    } else if (seen.has(state)) {
      issues.push({
        code: "duplicate-state",
        key: `state:${state}`,
        message: `Состояние ${state} объявлено несколько раз.`,
      });
    }
    if (state.length > 0) seen.add(state);
  }
  if (!states.includes(draft.start)) {
    issues.push({
      code: "missing-start",
      key: "start",
      message: "Стартовое состояние отсутствует в списке состояний.",
    });
  }
  if (!states.includes(draft.accept)) {
    issues.push({
      code: "missing-accept",
      key: "accept",
      message: "Принимающее состояние отсутствует в списке состояний.",
    });
  }
  if (!states.includes(draft.reject)) {
    issues.push({
      code: "missing-reject",
      key: "reject",
      message: "Отвергающее состояние отсутствует в списке состояний.",
    });
  }
  if (draft.accept === draft.reject && states.includes(draft.accept)) {
    issues.push({
      code: "same-terminals",
      key: "accept",
      message: "Принимающее и отвергающее состояния должны различаться.",
    });
  }
  const transitions: Record<string, TmTransition> = {};
  const usableStates = [...new Set(states.filter((state) => stateNameProblem(state) === null))];
  for (const state of usableStates) {
    for (const symbol of symbols) {
      const key = `${state}|${symbol}`;
      const symbolLabel = symbol === TM_BLANK_SYMBOL ? "␣" : symbol;
      const parsed = parseTmTransitionCell(draft.cells[key] ?? "");
      if (!parsed.ok) {
        issues.push({ code: parsed.code, key, message: `${state} по ${symbolLabel}: ${parsed.message}.` });
        continue;
      }
      if (!parsed.transition) continue;
      const transition = parsed.transition;
      let valid = true;
      if (!symbols.includes(transition.write)) {
        issues.push({
          code: "write-symbol",
          key,
          message: `${state} по ${symbolLabel}: символ ${transition.write} не входит в алфавит {0, 1, ␣}.`,
        });
        valid = false;
      }
      if (!states.includes(transition.next)) {
        issues.push({
          code: "next-state",
          key,
          message: `${state} по ${symbolLabel}: состояние ${transition.next} не объявлено.`,
        });
        valid = false;
      }
      if (valid) transitions[key] = transition;
    }
  }
  return {
    machine: {
      id: "custom",
      label: "Своя машина",
      description: "Машина собрана из вашей таблицы переходов.",
      states,
      symbols,
      start: draft.start,
      accept: draft.accept,
      reject: draft.reject,
      transitions,
    },
    issues,
  };
}

export function clampTmStepLimit(value: number | string): number {
  if (typeof value === "string" && value.trim() === "") return TM_DEFAULT_MAX_STEPS;
  const parsed = typeof value === "number" ? value : Number(value.trim());
  if (!Number.isFinite(parsed)) return TM_DEFAULT_MAX_STEPS;
  return Math.min(TM_MAX_STEPS, Math.max(1, Math.floor(parsed)));
}

export function runTm(machine: TmMachine, input: string, maxSteps = TM_DEFAULT_MAX_STEPS): TmRun {
  const stepLimit = Number.isFinite(maxSteps)
    ? Math.min(TM_MAX_STEPS, Math.max(0, Math.floor(maxSteps)))
    : TM_DEFAULT_MAX_STEPS;
  const clean = normalizeWord(input);
  const tape = clean.length > 0 ? clean.split("") : [TM_BLANK_SYMBOL];
  let head = 0;
  let state = machine.start;
  let status: TmStatus = "running";
  if (state === machine.accept) status = "accept";
  if (state === machine.reject) status = "reject";
  const frames: TmFrame[] = [];
  let action = "старт";
  let step = 0;
  frames.push({ state, head, tape: tape.slice(), status, step, action, transitionKey: null });

  while (status === "running" && step < stepLimit) {
    const symbol = tape[head] ?? TM_BLANK_SYMBOL;
    const key = `${state}|${symbol}`;
    const transition = machine.transitions[key];
    if (!transition) {
      status = "reject";
      action = `нет перехода для (${state}, ${symbol})`;
      frames.push({ state, head, tape: tape.slice(), status, step: step + 1, action, transitionKey: null });
      step++;
      break;
    }
    tape[head] = transition.write;
    action = `прочитано ${symbol}, записано ${transition.write}, ${transition.move}, ${transition.next}`;
    if (transition.move === "L") {
      if (head === 0) {
        tape.unshift(TM_BLANK_SYMBOL);
      } else {
        head--;
      }
    } else if (transition.move === "R") {
      head++;
      if (head >= tape.length) tape.push(TM_BLANK_SYMBOL);
    }
    state = transition.next;
    step++;
    if (state === machine.accept) status = "accept";
    else if (state === machine.reject) status = "reject";
    frames.push({ state, head, tape: tape.slice(), status, step, action, transitionKey: key });
  }
  if (status === "running") {
    status = "limit";
    const lastFrame = frames[frames.length - 1];
    if (lastFrame) {
      lastFrame.status = status;
      lastFrame.action = `лимит ${stepLimit} шагов`;
      lastFrame.transitionKey = null;
    }
  }
  return { frames, status, steps: step, machine };
}

export type LanguageKind = "decidable" | "recognizable" | "not-recognizable";

export interface LanguageCard {
  id: string;
  title: string;
  label: string;
  description: string;
  answer: LanguageKind;
  why: string;
}

export const LANGUAGE_CARDS: LanguageCard[] = [
  {
    id: "a-tm",
    title: "$A_{\\mathrm{TM}}$",
    label: "A_TM",
    description: "$\\{\\langle M, w\\rangle \\mid M \\text{ принимает } w\\}$",
    answer: "recognizable",
    why: "Симулируем $M$ на $w$ и принимаем при остановке с принятием. Неразрешим: из решателя $A_{\\mathrm{TM}}$ строится решатель $\\mathrm{HALT}$.",
  },
  {
    id: "halt",
    title: "$\\mathrm{HALT}$",
    label: "HALT",
    description: "$\\{\\langle M, w\\rangle \\mid M \\text{ останавливается на } w\\}$",
    answer: "recognizable",
    why: "Симуляция останавливается и принимает, если $M$ остановилась. Неразрешим сведением $A_{\\mathrm{TM}} \\le \\mathrm{HALT}$: из решателя $\\mathrm{HALT}$ строится решатель $A_{\\mathrm{TM}}$.",
  },
  {
    id: "e-tm",
    title: "$E_{\\mathrm{TM}}$",
    label: "E_TM",
    description: "$\\{\\langle M\\rangle \\mid L(M) = \\varnothing\\}$",
    answer: "not-recognizable",
    why: "Дополнение распознаваемо: перечисляем слова и ждём принятия хотя бы одного. Сам $E_{\\mathrm{TM}}$ не распознаваем - иначе был бы разрешим вместе с дополнением.",
  },
  {
    id: "eq-tm",
    title: "$\\mathrm{EQ}_{\\mathrm{TM}}$",
    label: "EQ_TM",
    description: "$\\{\\langle M_1, M_2\\rangle \\mid L(M_1) = L(M_2)\\}$",
    answer: "not-recognizable",
    why: "Даже различие языков не подтверждается конечным наблюдением: нераспознаваем и сам $\\mathrm{EQ}_{\\mathrm{TM}}$, и его дополнение.",
  },
  {
    id: "accept-eps",
    title: "Принимает $\\varepsilon$",
    label: "Принимает ε",
    description: "$\\{\\langle M\\rangle \\mid \\varepsilon \\in L(M)\\}$",
    answer: "recognizable",
    why: "Запускаем $M$ на пустой ленте - если приняла, отвечаем да. Неразрешим сведением $A_{\\mathrm{TM}}$ к этой задаче.",
  },
  {
    id: "sat",
    title: "$\\mathrm{SAT}$",
    label: "SAT",
    description: "$\\{\\langle \\varphi\\rangle \\mid \\varphi \\text{ выполнима}\\}$",
    answer: "decidable",
    why: "Перебираем все $2^n$ наборов переменных; для формулы с $n$ переменными это конечный алгоритм.",
  },
  {
    id: "prime",
    title: "$\\mathrm{PRIME}$",
    label: "PRIME",
    description: "$\\{n \\mid n \\text{ простое}\\}$",
    answer: "decidable",
    why: "Проверяем делители до $\\sqrt{n}$; конечный перебор всегда завершается.",
  },
  {
    id: "matching",
    title: "Совершенное паросочетание",
    label: "Совершенное паросочетание",
    description:
      "$\\begin{gathered}\\{G \\mid \\text{в двудольном графе } G \\\\ \\text{есть совершенное паросочетание}\\}\\end{gathered}$",
    answer: "decidable",
    why: "Задача решается потоком или алгоритмом Хопкрофта - Карпа за полиномиальное время.",
  },
];

export const LANGUAGE_KIND_LABELS: Record<LanguageKind, string> = {
  decidable: "разрешимый",
  recognizable: "распознаваемый, но не разрешимый",
  "not-recognizable": "не распознаваемый",
};
