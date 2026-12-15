import { describe, expect, test } from "bun:test";
import {
  DFA_PRESETS,
  dfaPresetById,
  LANGUAGE_CARDS,
  LANGUAGE_KIND_LABELS,
  runDfa,
  runTm,
  TM_PRESETS,
  type TmMachine,
  tmPresetById,
} from "../src/labs/computation/model";

describe("automata", () => {
  test("ends with 01 recognizes 101 but not 110", () => {
    const dfa = dfaPresetById("ends01")!;
    const accepted = runDfa(dfa, "101");
    expect(accepted.accepted).toBe(true);
    expect(accepted.path).toEqual([0, 0, 1, 2]);
    expect(runDfa(dfa, "110").accepted).toBe(false);
    expect(runDfa(dfa, "").accepted).toBe(false);
  });

  test("length modulo 3 and exactly one 1", () => {
    const mod3 = dfaPresetById("mod3")!;
    expect(runDfa(mod3, "101").accepted).toBe(true);
    expect(runDfa(mod3, "11").accepted).toBe(false);
    const one1 = dfaPresetById("one1")!;
    expect(runDfa(one1, "00100").accepted).toBe(true);
    expect(runDfa(one1, "00101").accepted).toBe(false);
    expect(DFA_PRESETS.length).toBe(3);
  });
});

describe("Turing machines", () => {
  test("binary increment handles carry and overflow", () => {
    const machine = tmPresetById("increment")!;
    const first = runTm(machine, "101");
    expect(first.status).toBe("accept");
    expect(first.frames.at(-1)!.tape.join("").replace(/_/g, "")).toBe("110");
    const second = runTm(machine, "111");
    expect(second.status).toBe("accept");
    expect(second.frames.at(-1)!.tape.join("").replace(/_/g, "")).toBe("1000");
    const empty = runTm(machine, "");
    expect(empty.status).toBe("accept");
    expect(empty.frames.at(-1)!.tape.join("").replace(/_/g, "")).toBe("1");
  });

  test("parity and flip machines", () => {
    const parity = tmPresetById("parity")!;
    expect(runTm(parity, "101").status).toBe("accept");
    expect(runTm(parity, "111").status).toBe("reject");
    const flip = tmPresetById("flip")!;
    const result = runTm(flip, "101");
    expect(result.status).toBe("accept");
    expect(result.frames.at(-1)!.tape.join("").replace(/_/g, "")).toBe("010");
    expect(TM_PRESETS.length).toBe(3);
  });

  test("a looping machine hits the step limit", () => {
    const loop: TmMachine = {
      id: "loop",
      label: "loop",
      description: "",
      states: ["q0", "accept", "reject"],
      symbols: ["0", "1", "_"],
      start: "q0",
      accept: "accept",
      reject: "reject",
      transitions: {
        "q0|0": { write: "0", move: "R", next: "q0" },
        "q0|1": { write: "1", move: "R", next: "q0" },
        "q0|_": { write: "_", move: "L", next: "q0" },
      },
    };
    const result = runTm(loop, "000", 8);
    expect(result.status).toBe("limit");
    expect(result.steps).toBe(8);
  });
});

describe("undecidability cards", () => {
  test("classification has decidable, recognizable and non-recognizable entries", () => {
    expect(LANGUAGE_CARDS.length).toBe(8);
    const kinds = new Set(LANGUAGE_CARDS.map((card) => card.answer));
    expect(kinds).toEqual(new Set(["decidable", "recognizable", "not-recognizable"]));
    expect(LANGUAGE_CARDS.find((card) => card.id === "a-tm")?.answer).toBe("recognizable");
    expect(LANGUAGE_CARDS.find((card) => card.id === "e-tm")?.answer).toBe("not-recognizable");
    expect(LANGUAGE_CARDS.find((card) => card.id === "sat")?.answer).toBe("decidable");
    expect(Object.keys(LANGUAGE_KIND_LABELS).length).toBe(3);
  });
});
