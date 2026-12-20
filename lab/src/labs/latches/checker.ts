/* Exhaustive search over short input sequences for latch and flip-flop properties. */

import { applySequenceVector, type Inputs, initialState, type MemoryState, type Mode, type Sample } from "./model";

export interface CheckerProperty {
  id: string;
  title: string;
  statement: string;
  violated: (previous: Sample, current: Sample) => boolean;
  expectViolation?: boolean;
}

export const CHECKER_MAX_DEPTH = 9;

export const CHECKER_PROPERTIES: Record<Mode, CheckerProperty[]> = {
  sr: [
    {
      id: "race",
      title: "Гонка после запрета",
      statement: "После запрещённой комбинации S=R=1 и снятия обоих входов состояние Q остаётся определённым.",
      violated: (_previous, current) => current.q === "X",
    },
    {
      id: "set-holds",
      title: "Установка держится",
      statement: "Если S=1, R=0, то Q=1; при последующем S=R=0 единица сохраняется.",
      violated: (previous, current) =>
        (current.inputs.s && !current.inputs.r && current.q !== 1) ||
        (!current.inputs.s && !current.inputs.r && previous.q === 1 && current.q !== 1),
    },
  ],
  dlatch: [
    {
      id: "opaque",
      title: "C=0: выход заперт",
      statement: "Пока C=0, изменение D не меняет Q.",
      violated: (previous, current) => !current.inputs.c && current.q !== previous.q,
    },
    {
      id: "transparent",
      title: "C=1: Q=D",
      statement: "Пока C=1, выход Q повторяет вход D.",
      violated: (_previous, current) => Boolean(current.inputs.c) && current.q !== (current.inputs.d ? 1 : 0),
    },
  ],
  dff: [
    {
      id: "edge-only",
      title: "Q меняется только по фронту",
      statement: "Если C не переходит 0→1, то Q на этом шаге не меняется.",
      violated: (previous, current) => !(!previous.inputs.c && current.inputs.c) && current.q !== previous.q,
    },
    {
      id: "capture",
      title: "Фронт захватывает D",
      statement: "На фронте C: 0→1 новое значение Q равно D.",
      violated: (previous, current) =>
        !previous.inputs.c && current.inputs.c && current.q !== (current.inputs.d ? 1 : 0),
    },
    {
      id: "transparent-high",
      title: "Миф: C=1, Q=D",
      statement:
        "Утверждение защёлки: будто при C=1 D-триггер прозрачен и Q повторяет D. Для Master-Slave триггера оно должно нарушаться.",
      violated: (_previous, current) => Boolean(current.inputs.c) && current.q !== (current.inputs.d ? 1 : 0),
      expectViolation: true,
    },
  ],
};

export interface CheckerRequest {
  requestId: number;
  mode: Mode;
  propertyId: string;
  maxDepth?: number;
}

export interface CheckerProgress {
  type: "progress";
  requestId: number;
  checked: number;
  total: number;
}

export interface CheckerResult {
  type: "result";
  requestId: number;
  mode: Mode;
  propertyId: string;
  title: string;
  checked: number;
  total: number;
  maxDepth: number;
  elapsedMs: number;
  counterexample: Inputs[] | null;
}

export type CheckerMessage = CheckerProgress | CheckerResult;

export function countSequences(maxDepth: number): number {
  let total = 0;
  let level = 1;
  for (let depth = 1; depth <= maxDepth; depth++) {
    level *= 4;
    total += level;
  }
  return total;
}

function inputVectors(mode: Mode): Inputs[] {
  const out: Inputs[] = [];
  for (let mask = 0; mask < 4; mask++) {
    const low = (mask & 1) === 1;
    const high = (mask & 2) === 2;
    out.push(mode === "sr" ? { s: low, r: high, d: false, c: false } : { s: false, r: false, d: low, c: high });
  }
  return out;
}

function lastSample(state: MemoryState): Sample {
  return state.history[state.history.length - 1];
}

export function runCheck(request: CheckerRequest, onProgress?: (progress: CheckerProgress) => void): CheckerResult {
  const started = performance.now();
  const maxDepth = request.maxDepth ?? CHECKER_MAX_DEPTH;
  const properties = CHECKER_PROPERTIES[request.mode];
  const property = properties.find((item) => item.id === request.propertyId) ?? properties[0];
  const vectors = inputVectors(request.mode);
  const total = countSequences(maxDepth);
  const progressEvery = Math.max(2048, Math.ceil(total / 20));
  let checked = 0;
  let counterexample: Inputs[] | null = null;

  for (let limit = 1; limit <= maxDepth && !counterexample; limit++) {
    const initial = initialState(request.mode);
    const search = (state: MemoryState, path: Inputs[], remaining: number): Inputs[] | null => {
      if (remaining === 0) {
        checked++;
        const current = lastSample(state);
        const previous = state.history.length >= 2 ? state.history[state.history.length - 2] : current;
        if (property.violated(previous, current)) return path;
        if (onProgress && checked % progressEvery === 0) {
          onProgress({ type: "progress", requestId: request.requestId, checked, total });
        }
        return null;
      }
      for (const vector of vectors) {
        const next = applySequenceVector(state, vector);
        const found = search(next, [...path, vector], remaining - 1);
        if (found) return found;
      }
      return null;
    };
    counterexample = search(initial, [], limit);
  }

  return {
    type: "result",
    requestId: request.requestId,
    mode: request.mode,
    propertyId: property.id,
    title: property.title,
    checked,
    total,
    maxDepth,
    elapsedMs: Math.round(performance.now() - started),
    counterexample,
  };
}
