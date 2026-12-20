/* Sequential memory: SR latch, D latch and master-slave D flip-flop. */

export type Mode = "sr" | "dlatch" | "dff";
export type Bit = 0 | 1 | "X";
export type InputKey = "s" | "r" | "d" | "c";

export interface Inputs {
  s: boolean;
  r: boolean;
  d: boolean;
  c: boolean;
}

export type EventKind =
  | "init"
  | "set"
  | "reset"
  | "hold"
  | "transparent"
  | "closed"
  | "rise"
  | "fall"
  | "opaque"
  | "invalid"
  | "race";

export interface Sample {
  t: number;
  inputs: Inputs;
  q: Bit;
  qbar: Bit;
  master: Bit;
  masterbar: Bit;
  sGate: boolean;
  rGate: boolean;
  invalid: boolean;
  event: EventKind;
  message: string;
}

export interface MemoryState {
  mode: Mode;
  inputs: Inputs;
  q: Bit;
  master: Bit;
  invalid: boolean;
  time: number;
  history: Sample[];
}

export const HISTORY_LIMIT = 24;

export const MODE_INFO: Record<Mode, { label: string; title: string; formula: string; hint: string }> = {
  sr: {
    label: "SR-защёлка",
    title: "SR-защёлка",
    formula: "Q_{t+1} = S \\lor (\\overline{R} \\land Q_t)",
    hint: "Попробуйте: S=1, затем S=0 — бит останется 1. R=1 сбрасывает. Комбинация S=R=1 запрещена.",
  },
  dlatch: {
    label: "D-защёлка",
    title: "D-защёлка",
    formula: "Q_{t+1} = \\begin{cases} D & C = 1 \\\\ Q_t & C = 0 \\end{cases}",
    hint: "При C=1 меняйте D — Q следует за ним. При C=0 меняйте D — Q держится.",
  },
  dff: {
    label: "D-триггер",
    title: "D-триггер (master-slave)",
    formula: "Q_{t+1} = D \\quad (C: 0 \\to 1)",
    hint: "Меняйте D при C=1 — Q не изменится. «Импульс такта» захватит D по фронту 0→1.",
  },
};

const EMPTY_INPUTS: Inputs = { s: false, r: false, d: false, c: false };

function cloneInputs(inputs: Inputs): Inputs {
  return { s: inputs.s, r: inputs.r, d: inputs.d, c: inputs.c };
}

function invert(bit: Bit): Bit {
  if (bit === "X") return "X";
  return bit === 1 ? 0 : 1;
}

function bitNumber(value: boolean): Bit {
  return value ? 1 : 0;
}

function bitText(bit: Bit): string {
  return bit === "X" ? "X" : String(bit);
}

function sampleOf(
  state: Pick<MemoryState, "mode" | "inputs" | "q" | "master" | "invalid">,
  t: number,
  event: EventKind,
  message: string,
  sGate = false,
  rGate = false,
): Sample {
  const qbar = state.invalid ? 0 : invert(state.q);
  const master = state.mode === "dff" ? state.master : 0;
  const masterbar = invert(master);
  return {
    t,
    inputs: cloneInputs(state.inputs),
    q: state.q,
    qbar,
    master,
    masterbar,
    sGate,
    rGate,
    invalid: state.invalid,
    event,
    message,
  };
}

function appendSample(
  state: MemoryState,
  event: EventKind,
  message: string,
  sGate = false,
  rGate = false,
): MemoryState {
  const sample = sampleOf(state, state.time, event, message, sGate, rGate);
  const history = [...state.history, sample];
  return {
    ...state,
    time: state.time + 1,
    history: history.slice(-HISTORY_LIMIT),
  };
}

export function initialState(mode: Mode): MemoryState {
  const inputs = cloneInputs(EMPTY_INPUTS);
  const base: MemoryState = {
    mode,
    inputs,
    q: 0,
    master: 0,
    invalid: false,
    time: 0,
    history: [],
  };
  const message =
    mode === "sr"
      ? "S=0, R=0: защёлка хранит Q=0."
      : mode === "dlatch"
        ? "C=0: защёлка заперта, Q=0."
        : "C=0: master прозрачен, D=0; Q=0.";
  return appendSample(base, "init", message);
}

interface TransitionResult {
  next: MemoryState;
  event: EventKind;
  message: string;
  sGate: boolean;
  rGate: boolean;
}

function transition(state: MemoryState, inputs: Inputs): TransitionResult {
  let q = state.q;
  let master = state.master;
  let invalid = false;
  let event: EventKind = "hold";
  let message = "";
  let sGate = false;
  let rGate = false;

  if (state.mode === "sr") {
    if (inputs.s && inputs.r) {
      q = 0;
      invalid = true;
      event = "invalid";
      message = "S=1, R=1: оба NOR выдают 0 — запрещённая комбинация. Если снять оба входа сразу, будет гонка.";
    } else if ((state.invalid || q === "X") && !inputs.s && !inputs.r) {
      q = "X";
      event = "race";
      message = "S=R=0 после запрета: гонка вентилей, состояние Q не определено (X).";
    } else if (inputs.s) {
      q = 1;
      event = "set";
      message = "S=1, R=0: установка Q=1.";
    } else if (inputs.r) {
      q = 0;
      event = "reset";
      message = "S=0, R=1: сброс Q=0.";
    } else {
      event = "hold";
      message = `S=0, R=0: хранение, Q=${bitText(q)}.`;
    }
  } else if (state.mode === "dlatch") {
    sGate = inputs.c && inputs.d;
    rGate = inputs.c && !inputs.d;
    if (inputs.c) {
      q = bitNumber(inputs.d);
      event = "transparent";
      message = `C=1, D=${inputs.d ? 1 : 0}: защёлка прозрачна, Q=D=${bitText(q)}.`;
    } else if (state.inputs.c) {
      event = "closed";
      message = `C: 1→0 — защёлка заперта, Q=${bitText(q)}.`;
    } else {
      event = "hold";
      message = `C=0: защёлка держит Q=${bitText(q)}; D=${inputs.d ? 1 : 0} не проходит.`;
    }
  } else {
    const cPrev = state.inputs.c;
    const c = inputs.c;
    if (!cPrev && c) {
      master = bitNumber(inputs.d);
      q = master;
      event = "rise";
      message = `Фронт C: 0→1. Master зафиксировал D=${bitText(master)}; Q=${bitText(q)}.`;
    } else if (cPrev && !c) {
      master = bitNumber(inputs.d);
      q = state.q;
      event = "fall";
      message = `Спад C: 1→0. Slave держит Q=${bitText(q)}; master открыт: D=${bitText(master)}.`;
    } else if (c) {
      master = state.master;
      q = state.q;
      event = "opaque";
      message = `C=1: master заперт, D=${inputs.d ? 1 : 0} не проходит; Q=${bitText(q)} держится.`;
    } else {
      master = bitNumber(inputs.d);
      q = state.q;
      event = "hold";
      message = `C=0: master следит за D=${bitText(master)}; Q=${bitText(q)} держится.`;
    }
  }

  return {
    next: { ...state, inputs: cloneInputs(inputs), q, master, invalid },
    event,
    message,
    sGate,
    rGate,
  };
}

export function applySequenceVector(state: MemoryState, inputs: Inputs): MemoryState {
  const result = transition(state, inputs);
  return appendSample(result.next, result.event, result.message, result.sGate, result.rGate);
}

export function patchInput(state: MemoryState, patch: Partial<Inputs>): MemoryState {
  const inputs = { ...state.inputs, ...patch };
  const changed = (Object.keys(inputs) as Array<keyof Inputs>).some((key) => inputs[key] !== state.inputs[key]);
  if (!changed) return state;
  return applySequenceVector(state, inputs);
}

function vector(partial: Partial<Inputs> = {}): Inputs {
  return { ...EMPTY_INPUTS, ...partial };
}

export const DEFAULT_SEQUENCES: Record<Mode, Inputs[]> = {
  sr: [
    vector(),
    vector({ s: true }),
    vector(),
    vector({ r: true }),
    vector(),
    vector({ s: true }),
    vector(),
    vector({ r: true }),
  ],
  dlatch: [
    vector(),
    vector({ d: true }),
    vector({ d: true, c: true }),
    vector({ c: true }),
    vector({ d: true, c: true }),
    vector(),
    vector({ d: true }),
    vector({ c: true }),
  ],
  dff: [
    vector(),
    vector({ d: true }),
    vector({ d: true, c: true }),
    vector({ d: true }),
    vector(),
    vector({ c: true }),
    vector(),
    vector({ d: true }),
    vector({ d: true, c: true }),
    vector({ d: true }),
  ],
};

export function defaultSequence(mode: Mode): Inputs[] {
  return DEFAULT_SEQUENCES[mode].map(cloneInputs);
}

export function cloneSequence(sequence: Inputs[]): Inputs[] {
  return sequence.map(cloneInputs);
}

export function simulateSequence(mode: Mode, sequence: Inputs[]): MemoryState {
  let state = initialState(mode);
  state = { ...state, history: [], time: 0 };
  for (const inputs of sequence) state = applySequenceVector(state, cloneInputs(inputs));
  return state;
}

export function toggleInput(state: MemoryState, key: InputKey): MemoryState {
  return patchInput(state, { [key]: !state.inputs[key] });
}

export function pulseClock(state: MemoryState): MemoryState {
  if (state.mode === "sr") return state;
  let next = state;
  if (next.inputs.c) next = patchInput(next, { c: false });
  next = patchInput(next, { c: true });
  next = patchInput(next, { c: false });
  return next;
}

const TRANSIENT_SLOTS = 4;

export function transientSlots(samples: Bit[], delay: number, slots = TRANSIENT_SLOTS): Bit[][] {
  const shift = Math.max(0, Math.min(slots, Math.round(delay)));
  return samples.map((sample, index) => {
    const previous = index === 0 ? sample : samples[index - 1];
    return Array.from({ length: slots }, (_, slot) => (slot < shift ? previous : sample));
  });
}
