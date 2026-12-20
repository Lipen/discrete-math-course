/* Shared timing diagram and stimulus sequence types. */

export type TimingBit = 0 | 1 | "X";
export type TimingSignalKind = "input" | "output" | "state";

export interface TimingSignal {
  id: string;
  label: string;
  kind: TimingSignalKind;
  samples: TimingBit[];
  /**
   * Промежуточные уровни внутри шага для режима переходного процесса:
   * transients[i] — значения по под-слотам шага i, последний равен samples[i].
   */
  transients?: TimingBit[][];
}

export interface SequenceInput {
  id: string;
  label: string;
}

export type SequenceStep = Record<string, 0 | 1>;
