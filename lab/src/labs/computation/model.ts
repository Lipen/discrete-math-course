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

export function normalizeWord(word: string): string {
  return word.replace(/[^01]/g, "");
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
    if (step === 0) {
      frames[0] = { ...frames[0], status, action: `лимит ${stepLimit} шагов` };
    } else {
      frames.push({
        state,
        head,
        tape: tape.slice(),
        status,
        step,
        action: `лимит ${stepLimit} шагов`,
        transitionKey: null,
      });
    }
  }
  return { frames, status, steps: step, machine };
}

export type LanguageKind = "decidable" | "recognizable" | "not-recognizable";

export interface LanguageCard {
  id: string;
  title: string;
  description: string;
  answer: LanguageKind;
  why: string;
}

export const LANGUAGE_CARDS: LanguageCard[] = [
  {
    id: "a-tm",
    title: "A_TM",
    description: "{<M, w> | машина M принимает слово w}",
    answer: "recognizable",
    why: "Симулируем M на w и принимаем при остановке с принятием. Неразрешим: из решателя A_TM строится решатель HALT.",
  },
  {
    id: "halt",
    title: "HALT",
    description: "{<M, w> | машина M останавливается на w}",
    answer: "recognizable",
    why: "Симуляция останавливается и принимает, если M остановилась. Неразрешим диагонализацией: HALT ≤ A_TM и A_TM неразрешим.",
  },
  {
    id: "e-tm",
    title: "E_TM",
    description: "{<M> | язык L(M) пуст}",
    answer: "not-recognizable",
    why: "Дополнение распознаваемо: перечисляем слова и ждём принятия хотя бы одного. Сам E_TM не распознаваем - иначе был бы разрешим вместе с дополнением.",
  },
  {
    id: "eq-tm",
    title: "EQ_TM",
    description: "{<M1, M2> | L(M1) = L(M2)}",
    answer: "not-recognizable",
    why: "Даже различие языков не подтверждается конечным наблюдением: нераспознаваем и сам EQ_TM, и его дополнение.",
  },
  {
    id: "accept-eps",
    title: "Принимает ε",
    description: "{<M> | M принимает пустое слово ε}",
    answer: "recognizable",
    why: "Запускаем M на пустой ленте - если приняла, отвечаем да. Неразрешим сведением A_TM к этой задаче.",
  },
  {
    id: "sat",
    title: "SAT",
    description: "{<φ> | булева формула φ выполнима}",
    answer: "decidable",
    why: "Перебираем все 2^n наборов переменных; для формулы с n переменными это конечный алгоритм.",
  },
  {
    id: "prime",
    title: "PRIME",
    description: "{n | число n простое}",
    answer: "decidable",
    why: "Проверяем делители до sqrt(n); конечный перебор всегда завершается.",
  },
  {
    id: "matching",
    title: "Совершенное паросочетание",
    description: "{G | в двудольном графе G есть совершенное паросочетание}",
    answer: "decidable",
    why: "Задача решается потоком или алгоритмом Хопкрофта - Карпа за полиномиальное время.",
  },
];

export const LANGUAGE_KIND_LABELS: Record<LanguageKind, string> = {
  decidable: "разрешимый",
  recognizable: "распознаваемый, но не разрешимый",
  "not-recognizable": "не распознаваемый",
};
