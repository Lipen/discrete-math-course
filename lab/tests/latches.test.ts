import { describe, expect, test } from "bun:test";
import {
  defaultSequence,
  HISTORY_LIMIT,
  initialState,
  MODE_INFO,
  patchInput,
  pulseClock,
  simulateSequence,
  toggleInput,
  transientSlots,
} from "../src/labs/latches/model";

describe("SR latch", () => {
  test("set, reset, hold and forbidden input", () => {
    let state = initialState("sr");
    expect(state.history).toHaveLength(1);
    expect(state.history[0].t).toBe(0);
    expect(state.q).toBe(0);

    state = toggleInput(state, "s");
    expect(state.q).toBe(1);
    expect(state.history.at(-1)?.event).toBe("set");

    state = toggleInput(state, "s");
    expect(state.inputs.s).toBe(false);
    expect(state.q).toBe(1);
    expect(state.history.at(-1)?.event).toBe("hold");

    state = toggleInput(state, "r");
    expect(state.q).toBe(0);
    expect(state.history.at(-1)?.event).toBe("reset");

    state = toggleInput(state, "r");
    expect(state.q).toBe(0);
    expect(state.history.at(-1)?.event).toBe("hold");
  });

  test("S=R=1 gives Q=0 and Qbar=0; simultaneous release gives race X", () => {
    let state = toggleInput(initialState("sr"), "s");
    state = toggleInput(state, "r");
    expect(state.inputs.s).toBe(true);
    expect(state.inputs.r).toBe(true);
    expect(state.invalid).toBe(true);
    expect(state.q).toBe(0);
    expect(state.history.at(-1)?.qbar).toBe(0);
    expect(state.history.at(-1)?.event).toBe("invalid");

    state = patchInput(state, { s: false, r: false });
    expect(state.invalid).toBe(false);
    expect(state.q).toBe("X");
    expect(state.history.at(-1)?.qbar).toBe("X");
    expect(state.history.at(-1)?.event).toBe("race");

    state = toggleInput(state, "s");
    expect(state.q).toBe(1);
  });
});

describe("D latch", () => {
  test("transparent while C=1 and holding while C=0", () => {
    let state = initialState("dlatch");
    state = toggleInput(state, "c");
    expect(state.history.at(-1)?.event).toBe("transparent");
    expect(state.q).toBe(0);

    state = toggleInput(state, "d");
    expect(state.q).toBe(1);
    expect(state.history.at(-1)?.sGate).toBe(true);
    expect(state.history.at(-1)?.rGate).toBe(false);
    expect(state.history.at(-1)?.message).toContain("прозрачна");

    state = toggleInput(state, "d");
    expect(state.q).toBe(0);
    expect(state.history.at(-1)?.sGate).toBe(false);
    expect(state.history.at(-1)?.rGate).toBe(true);

    state = toggleInput(state, "d");
    expect(state.q).toBe(1);
    state = toggleInput(state, "c");
    expect(state.inputs.c).toBe(false);
    expect(state.q).toBe(1);
    expect(state.history.at(-1)?.event).toBe("closed");

    state = toggleInput(state, "d");
    expect(state.inputs.d).toBe(false);
    expect(state.q).toBe(1);
    expect(state.history.at(-1)?.event).toBe("hold");
  });

  test("gated inputs S'=C&D and R'=C&!D are never both 1", () => {
    for (const c of [false, true]) {
      for (const d of [false, true]) {
        let state = initialState("dlatch");
        if (c) state = toggleInput(state, "c");
        if (d) state = toggleInput(state, "d");
        const sample = state.history.at(-1);
        expect(sample?.sGate && sample?.rGate).toBe(false);
      }
    }
  });
});

describe("D flip-flop (master-slave)", () => {
  test("captures D only on rising edge", () => {
    let state = initialState("dff");
    state = toggleInput(state, "d");
    expect(state.master).toBe(1);
    expect(state.q).toBe(0);
    expect(state.history.at(-1)?.event).toBe("hold");

    const beforePulse = state;
    state = pulseClock(state);
    const rising = state.history.find((sample) => sample.event === "rise");
    expect(rising?.q).toBe(1);
    expect(rising?.master).toBe(1);
    expect(state.inputs.c).toBe(false);
    expect(state.master).toBe(1);
    expect(state.q).toBe(1);
    expect(state.history.at(-1)?.event).toBe("fall");

    state = toggleInput(state, "d");
    expect(state.master).toBe(0);
    expect(state.q).toBe(1);

    state = toggleInput(state, "c");
    expect(state.history.at(-1)?.event).toBe("rise");
    expect(state.q).toBe(0);
    expect(state.master).toBe(0);
    expect(beforePulse.q).toBe(0);
  });

  test("D changes while C=1 are opaque; falling edge keeps Q", () => {
    let state = initialState("dff");
    state = toggleInput(state, "d");
    state = toggleInput(state, "c");
    expect(state.q).toBe(1);
    state = toggleInput(state, "d");
    expect(state.inputs.d).toBe(false);
    expect(state.master).toBe(1);
    expect(state.q).toBe(1);
    expect(state.history.at(-1)?.event).toBe("opaque");
    state = toggleInput(state, "c");
    expect(state.history.at(-1)?.event).toBe("fall");
    expect(state.master).toBe(0);
    expect(state.q).toBe(1);
  });

  test("history is capped and pulse needs two edges", () => {
    let state = initialState("dff");
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) state = toggleInput(state, "d");
    expect(state.history).toHaveLength(HISTORY_LIMIT);
    expect(state.time).toBeGreaterThan(HISTORY_LIMIT);

    const sr = initialState("sr");
    expect(pulseClock(sr)).toBe(sr);
  });

  test("mode info exposes labels and formulas", () => {
    expect(MODE_INFO.sr.label).toBe("SR-защёлка");
    expect(MODE_INFO.dlatch.formula).toContain("C = 1");
    expect(MODE_INFO.dff.formula).toContain("0 \\to 1");
  });
});

describe("SR book table exhaustive and DFF invariants", () => {
  test("every SR table row matches the book for Q_t in {0, 1}", () => {
    for (const qPrev of [0, 1] as const) {
      for (const s of [false, true]) {
        for (const r of [false, true]) {
          const state = {
            mode: "sr" as const,
            inputs: { s: !s, r: !r, d: false, c: false },
            q: qPrev,
            master: 0 as const,
            invalid: false,
            time: 0,
            history: [],
          };
          const next = patchInput(state, { s, r });
          const sample = next.history.at(-1);
          if (s && r) {
            expect(next.q).toBe(0);
            expect(next.invalid).toBe(true);
            expect(sample?.qbar).toBe(0);
            expect(sample?.event).toBe("invalid");
          } else if (s) {
            expect(next.q).toBe(1);
            expect(next.invalid).toBe(false);
            expect(sample?.event).toBe("set");
          } else if (r) {
            expect(next.q).toBe(0);
            expect(next.invalid).toBe(false);
            expect(sample?.event).toBe("reset");
          } else {
            expect(next.q).toBe(qPrev);
            expect(next.invalid).toBe(false);
            expect(sample?.event).toBe("hold");
          }
        }
      }
    }
  });

  test("random DFF sequence: Q equals D captured on the last rising edge", () => {
    let state = initialState("dff");
    let expectedQ: 0 | 1 = 0;
    let lastRisingD: 0 | 1 = 0;
    let seed = 0x5eed1234;
    for (let step = 0; step < 600; step++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const key = (seed & 1) === 0 ? "d" : "c";
      const oldC = state.inputs.c;
      state = toggleInput(state, key);
      if (!oldC && state.inputs.c) {
        lastRisingD = state.inputs.d ? 1 : 0;
        expectedQ = lastRisingD;
      }
      expect(state.q).toBe(expectedQ);
      if (!state.inputs.c) {
        expect(state.master).toBe(state.inputs.d ? 1 : 0);
      } else {
        expect(state.master).toBe(lastRisingD);
      }
    }
  });

  test("pulseClock is exactly two C transitions through patchInput", () => {
    let state = initialState("dff");
    state = toggleInput(state, "d");
    const expected = patchInput(patchInput(state, { c: true }), { c: false });
    const actual = pulseClock(state);
    expect(actual.q).toBe(expected.q);
    expect(actual.master).toBe(expected.master);
    expect(actual.inputs).toEqual(expected.inputs);
    expect(actual.history.length).toBe(expected.history.length);
    expect(actual.history.at(-1)?.event).toBe(expected.history.at(-1)?.event);
  });
});

describe("default stimulus sequences", () => {
  test("every mode starts with a ready waveform sequence", () => {
    for (const mode of ["sr", "dlatch", "dff"] as const) {
      const sequence = defaultSequence(mode);
      expect(sequence.length).toBeGreaterThanOrEqual(8);
      const state = simulateSequence(mode, sequence);
      expect(state.history).toHaveLength(sequence.length);
      expect(state.history[0].t).toBe(0);
      expect(state.history.at(-1)?.t).toBe(sequence.length - 1);
    }
  });

  test("SR example visits set, hold and reset", () => {
    const state = simulateSequence("sr", defaultSequence("sr"));
    const qValues = new Set(state.history.map((sample) => sample.q));
    expect(qValues.has(1)).toBe(true);
    expect(qValues.has(0)).toBe(true);
    expect(state.history.some((sample) => sample.event === "set")).toBe(true);
    expect(state.history.some((sample) => sample.event === "reset")).toBe(true);
  });

  test("D-flip-flop example captures D on clock edges", () => {
    const state = simulateSequence("dff", defaultSequence("dff"));
    const rises = state.history.filter((sample) => sample.event === "rise");
    expect(rises.length).toBeGreaterThanOrEqual(2);
    expect(rises.some((sample) => sample.q === 1)).toBe(true);
    expect(rises.some((sample) => sample.q === 0)).toBe(true);
  });

  test("D-latch example shows transparency and holding", () => {
    const state = simulateSequence("dlatch", defaultSequence("dlatch"));
    expect(state.history.some((sample) => sample.event === "transparent")).toBe(true);
    expect(state.history.some((sample) => sample.event === "closed")).toBe(true);
  });

  test("a sequence step can change D and C together", () => {
    const state = simulateSequence("dff", [{ s: false, r: false, d: true, c: true }]);
    expect(state.history).toHaveLength(1);
    expect(state.q).toBe(1);
    expect(state.history[0].event).toBe("rise");
  });
});

describe("transient slots", () => {
  test("delay holds the previous level for the requested slots", () => {
    expect(transientSlots([0, 1, 0, "X"], 2, 4)).toEqual([
      [0, 0, 0, 0],
      [0, 0, 1, 1],
      [1, 1, 0, 0],
      [0, 0, "X", "X"],
    ]);
    expect(transientSlots([0, 1], 0, 3)).toEqual([
      [0, 0, 0],
      [1, 1, 1],
    ]);
  });
});
