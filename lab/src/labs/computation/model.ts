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
}

export interface TmRun {
  frames: TmFrame[];
  status: TmStatus;
  steps: number;
  machine: TmMachine;
}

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

export function runTm(machine: TmMachine, input: string, maxSteps = 300): TmRun {
  const clean = normalizeWord(input);
  const tape = clean.length > 0 ? clean.split("") : ["_"];
  if (tape[0] === undefined) tape.push("_");
  let head = 0;
  let state = machine.start;
  let status: TmStatus = "running";
  if (state === machine.accept) status = "accept";
  if (state === machine.reject) status = "reject";
  const frames: TmFrame[] = [];
  let action = "старт";
  let step = 0;
  frames.push({ state, head, tape: tape.slice(), status, step, action });

  while (status === "running" && step < maxSteps) {
    const symbol = tape[head] ?? "_";
    const transition = machine.transitions[`${state}|${symbol}`];
    if (!transition) {
      status = "reject";
      action = `нет перехода для (${state}, ${symbol})`;
      frames.push({ state, head, tape: tape.slice(), status, step: step + 1, action });
      step++;
      break;
    }
    tape[head] = transition.write;
    action = `прочитано ${symbol}, записано ${transition.write}, ${transition.move}, ${transition.next}`;
    if (transition.move === "L") {
      if (head === 0) {
        tape.unshift("_");
      } else {
        head--;
      }
    } else if (transition.move === "R") {
      head++;
      if (head >= tape.length) tape.push("_");
    }
    state = transition.next;
    step++;
    if (state === machine.accept) status = "accept";
    else if (state === machine.reject) status = "reject";
    frames.push({ state, head, tape: tape.slice(), status, step, action });
  }
  if (status === "running") {
    status = "limit";
    frames.push({ state, head, tape: tape.slice(), status, step, action: `лимит ${maxSteps} шагов` });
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
