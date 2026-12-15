import { describe, expect, test } from "bun:test";
import {
  addTmState,
  buildTmFromDraft,
  clampTmStepLimit,
  DFA_PRESETS,
  dfaPresetById,
  emptyTmDraft,
  LANGUAGE_CARDS,
  LANGUAGE_KIND_LABELS,
  parseTmTransitionCell,
  removeTmState,
  runDfa,
  runTm,
  setTmCell,
  setTmStateRole,
  TM_DEFAULT_MAX_STEPS,
  TM_MAX_STEPS,
  TM_PRESETS,
  type TmDraft,
  type TmMachine,
  tmDraftFromMachine,
  tmPresetById,
} from "../src/labs/computation/model";

function makeLoopMachine(): TmMachine {
  return {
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
}

function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("ожидаемое значение отсутствует");
  return value;
}

function last<T>(items: T[]): T {
  const item = items.at(-1);
  if (item === undefined) throw new Error("ожидаемый список пуст");
  return item;
}

describe("automata", () => {
  test("ends with 01 recognizes 101 but not 110", () => {
    const dfa = required(dfaPresetById("ends01"));
    const accepted = runDfa(dfa, "101");
    expect(accepted.accepted).toBe(true);
    expect(accepted.path).toEqual([0, 0, 1, 2]);
    expect(runDfa(dfa, "110").accepted).toBe(false);
    expect(runDfa(dfa, "").accepted).toBe(false);
  });

  test("length modulo 3 and exactly one 1", () => {
    const mod3 = required(dfaPresetById("mod3"));
    expect(runDfa(mod3, "101").accepted).toBe(true);
    expect(runDfa(mod3, "11").accepted).toBe(false);
    const one1 = required(dfaPresetById("one1"));
    expect(runDfa(one1, "00100").accepted).toBe(true);
    expect(runDfa(one1, "00101").accepted).toBe(false);
    expect(DFA_PRESETS.length).toBe(3);
  });
});

describe("Turing machines", () => {
  test("binary increment handles carry and overflow", () => {
    const machine = required(tmPresetById("increment"));
    const first = runTm(machine, "101");
    expect(first.status).toBe("accept");
    expect(last(first.frames).tape.join("").replace(/_/g, "")).toBe("110");
    const second = runTm(machine, "111");
    expect(second.status).toBe("accept");
    expect(last(second.frames).tape.join("").replace(/_/g, "")).toBe("1000");
    const empty = runTm(machine, "");
    expect(empty.status).toBe("accept");
    expect(last(empty.frames).tape.join("").replace(/_/g, "")).toBe("1");
  });

  test("parity and flip machines", () => {
    const parity = required(tmPresetById("parity"));
    expect(runTm(parity, "101").status).toBe("accept");
    expect(runTm(parity, "111").status).toBe("reject");
    const flip = required(tmPresetById("flip"));
    const result = runTm(flip, "101");
    expect(result.status).toBe("accept");
    expect(last(result.frames).tape.join("").replace(/_/g, "")).toBe("010");
    expect(TM_PRESETS.length).toBe(3);
  });

  test("a looping machine hits the step limit", () => {
    const result = runTm(makeLoopMachine(), "000", 8);
    expect(result.status).toBe("limit");
    expect(result.steps).toBe(8);
  });
});

describe("custom Turing machines", () => {
  test("draft edits build a validated machine with added states and blank writes", () => {
    const draftBase = emptyTmDraft();
    const added = addTmState(draftBase, "copy");
    expect(added.error).toBeNull();
    expect(added.draft.states).toContain("copy");
    expect(addTmState(added.draft, "copy").error).not.toBeNull();
    expect(removeTmState(added.draft, "accept").error).not.toBeNull();

    let draft = setTmStateRole(added.draft, "start", "copy");
    draft = setTmCell(draft, "copy", "0", "1, R, q0");
    draft = setTmCell(draft, "q0", "_", "␣, N, accept");
    const built = buildTmFromDraft(draft);
    expect(built.issues).toEqual([]);
    const run = runTm(built.machine, "0");
    expect(run.status).toBe("accept");
    const finalFrame = run.frames[run.frames.length - 1];
    expect(finalFrame.tape).toEqual(["1", "_"]);
    expect(finalFrame.transitionKey).toBe("q0|_");

    let eraseDraft = emptyTmDraft();
    eraseDraft = setTmCell(eraseDraft, "q0", "0", "_, R, q0");
    eraseDraft = setTmCell(eraseDraft, "q0", "1", "_, R, q0");
    eraseDraft = setTmCell(eraseDraft, "q0", "_", "_, N, accept");
    const erased = buildTmFromDraft(eraseDraft);
    expect(erased.issues).toEqual([]);
    const erasedRun = runTm(erased.machine, "101");
    expect(erasedRun.status).toBe("accept");
    expect(erasedRun.frames[erasedRun.frames.length - 1].tape).toEqual(["_", "_", "_", "_"]);
  });

  test("preset round-trips through the draft editor and reports dangling references", () => {
    const increment = tmPresetById("increment") ?? TM_PRESETS[0];
    const built = buildTmFromDraft(tmDraftFromMachine(increment));
    expect(built.issues).toEqual([]);
    expect(built.machine.states).toEqual(increment.states);
    const run = runTm(built.machine, "101");
    expect(run.status).toBe("accept");
    expect(run.frames[run.frames.length - 1].tape.join("").replace(/_/g, "")).toBe("110");

    const removed = removeTmState(tmDraftFromMachine(increment), "q1");
    expect(removed.error).toBeNull();
    const broken = buildTmFromDraft(removed.draft);
    expect(broken.issues.some((issue) => issue.code === "next-state" && issue.key === "q0|_")).toBe(true);
  });

  test("malformed transition cells are rejected with useful validation issues", () => {
    expect(parseTmTransitionCell("")).toEqual({ ok: true, transition: null });
    expect(parseTmTransitionCell("—")).toEqual({ ok: true, transition: null });
    const ok = parseTmTransitionCell("1, r, q1");
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.transition).toEqual({ write: "1", move: "R", next: "q1" });
    const badMove = parseTmTransitionCell("1, X, q1");
    expect(badMove.ok).toBe(false);
    if (!badMove.ok) expect(badMove.code).toBe("move");
    const syntax = parseTmTransitionCell("1, R");
    expect(syntax.ok).toBe(false);
    if (!syntax.ok) expect(syntax.code).toBe("syntax");
    const write = parseTmTransitionCell("12, R, q1");
    expect(write.ok).toBe(false);
    if (!write.ok) expect(write.code).toBe("write");

    let draft: TmDraft = emptyTmDraft();
    draft = setTmCell(draft, "q0", "0", "0, R, ghost");
    draft = setTmCell(draft, "q0", "1", "2, R, accept");
    draft = setTmCell(draft, "q0", "_", "1, R");
    const built = buildTmFromDraft(draft);
    expect(built.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(["next-state", "write-symbol", "syntax"]),
    );
    expect(Object.keys(built.machine.transitions)).toEqual([]);
    expect(built.machine.transitions["q0|0"]).toBeUndefined();

    const missingStart = buildTmFromDraft({ ...emptyTmDraft(), start: "q9" });
    expect(missingStart.issues.some((issue) => issue.code === "missing-start")).toBe(true);
  });

  test("step budget clamps to the safe bound and caps looping runs", () => {
    expect(TM_DEFAULT_MAX_STEPS).toBe(300);
    expect(TM_MAX_STEPS).toBe(5000);
    expect(clampTmStepLimit(300)).toBe(300);
    expect(clampTmStepLimit("9000")).toBe(5000);
    expect(clampTmStepLimit(0)).toBe(1);
    expect(clampTmStepLimit("-4")).toBe(1);
    expect(clampTmStepLimit("abc")).toBe(300);
    expect(clampTmStepLimit("")).toBe(300);
    const loop = makeLoopMachine();
    const short = runTm(loop, "0", 12);
    expect(short.status).toBe("limit");
    expect(short.steps).toBe(12);
    const capped = runTm(loop, "0", 999999);
    expect(capped.status).toBe("limit");
    expect(capped.steps).toBe(TM_MAX_STEPS);
    expect(capped.frames[capped.frames.length - 1].action).toContain("5000");
  });

  test("custom machines terminate at start, via transitions and at missing ones", () => {
    const acceptDraft: TmDraft = {
      states: ["accept", "reject"],
      start: "accept",
      accept: "accept",
      reject: "reject",
      cells: {},
    };
    const accepted = buildTmFromDraft(acceptDraft);
    expect(accepted.issues).toEqual([]);
    const immediateAccept = runTm(accepted.machine, "101");
    expect(immediateAccept.status).toBe("accept");
    expect(immediateAccept.steps).toBe(0);
    expect(immediateAccept.frames).toHaveLength(1);

    const immediateReject = runTm(buildTmFromDraft({ ...acceptDraft, start: "reject" }).machine, "101");
    expect(immediateReject.status).toBe("reject");
    expect(immediateReject.steps).toBe(0);

    const empty = buildTmFromDraft(emptyTmDraft());
    const missing = runTm(empty.machine, "1");
    expect(missing.status).toBe("reject");
    expect(missing.steps).toBe(1);
    expect(missing.frames[missing.frames.length - 1].action).toContain("нет перехода");

    const toReject = buildTmFromDraft(setTmCell(emptyTmDraft(), "q0", "_", "_, N, reject"));
    const explicitReject = runTm(toReject.machine, "");
    expect(explicitReject.status).toBe("reject");
    expect(explicitReject.steps).toBe(1);

    const sameTerminals = buildTmFromDraft({ ...emptyTmDraft(), accept: "reject" });
    expect(sameTerminals.issues.some((issue) => issue.code === "same-terminals")).toBe(true);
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
