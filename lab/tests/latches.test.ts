import { describe, expect, test } from "bun:test";
import { HISTORY_LIMIT, initialState, MODE_INFO, patchInput, pulseClock, toggleInput } from "../src/labs/latches/model";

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
