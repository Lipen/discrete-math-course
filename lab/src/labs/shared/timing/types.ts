/* Shared timing diagram and stimulus sequence types. */

export type TimingBit = 0 | 1 | "X";
export type TimingSignalKind = "input" | "output" | "state";

export interface TimingSignal {
  id: string;
  label: string;
  kind: TimingSignalKind;
  samples: TimingBit[];
}

export interface SequenceInput {
  id: string;
  label: string;
}

export type SequenceStep = Record<string, 0 | 1>;
