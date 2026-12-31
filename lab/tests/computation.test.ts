import { describe, expect, test } from "bun:test";
import {
  addNfaState,
  addTmState,
  binaryWordError,
  buildTmFromDraft,
  checkNfaDfaEquivalence,
  clampTmStepLimit,
  DFA_PRESETS,
  dfaPresetById,
  emptyTmDraft,
  formatNfaTargets,
  LANGUAGE_CARDS,
  LANGUAGE_KIND_LABELS,
  NFA_EPSILON_INDEX,
  NFA_PRESETS,
  nfaAdvance,
  nfaClosures,
  nfaDiagnostics,
  nfaEpsilonClosure,
  nfaPresetById,
  parseNfaTargets,
  parseTmTransitionCell,
  removeDfaState,
  removeNfaState,
  removeNfaTransitionPair,
  removeTmState,
  runDfa,
  runNfa,
  runSubsetDfa,
  runTm,
  setNfaAccepting,
  setNfaStart,
  setNfaTransition,
  setTmCell,
  setTmStateRole,
  subsetConstruction,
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

  test("binary word validation rejects non-binary input explicitly", () => {
    expect(binaryWordError("")).toBe("");
    expect(binaryWordError("0101")).toBe("");
    expect(binaryWordError("10x1")).toContain("0 и 1");
    expect(binaryWordError("101 ")).toContain("0 и 1");
  });

  test("removing a DFA state retargets incoming transitions and keeps the automaton complete", () => {
    const dfa = required(dfaPresetById("ends01"));
    const removed = removeDfaState(dfa, 1);
    expect(removed.transitions).toEqual([
      [0, 0],
      [0, 0],
    ]);
    expect(removed.accepting).toEqual([false, true]);
    expect(dfa.transitions[0]).toEqual([1, 0]);

    const lastRemoved = removeDfaState(dfa, 2);
    expect(lastRemoved.transitions).toEqual([
      [1, 0],
      [1, 0],
    ]);
    expect(lastRemoved.accepting).toEqual([false, false]);

    const startRemoved = removeDfaState(dfa, 0);
    expect(startRemoved.transitions).toEqual(dfa.transitions);
    expect(startRemoved.accepting).toEqual(dfa.accepting);

    const single = { ...dfa, transitions: [[0, 0]], accepting: [true] };
    expect(removeDfaState(single, 0).transitions).toEqual([[0, 0]]);
  });
});

describe("nondeterministic automata", () => {
  test("NFA simulation follows sets after each symbol", () => {
    const nfa = required(nfaPresetById("ends01"));
    const run = runNfa(nfa, "1001");
    expect(run.start).toEqual([0]);
    expect(run.steps[0]).toEqual({ symbol: 1, before: [0], moved: [0], after: [0] });
    expect(run.steps[1]).toEqual({ symbol: 0, before: [0], moved: [0, 1], after: [0, 1] });
    expect(run.steps[2]).toEqual({ symbol: 0, before: [0, 1], moved: [0, 1], after: [0, 1] });
    expect(run.steps[3]).toEqual({ symbol: 1, before: [0, 1], moved: [0, 2], after: [0, 2] });
    expect(run.finalSet).toEqual([0, 2]);
    expect(run.accepted).toBe(true);
    expect(runNfa(nfa, "110").accepted).toBe(false);
    expect(runNfa(nfa, "x1y0z1").normalized).toBe("101");
  });

  test("epsilon closure, nullable and trap presets", () => {
    const star = required(nfaPresetById("astar-b"));
    expect(nfaClosures(star)).toEqual([[0, 1, 2], [1, 2], [2]]);
    expect(nfaEpsilonClosure(star, [0])).toEqual([0, 1, 2]);
    const starRun = runNfa(star, "001");
    expect(starRun.steps[0]).toEqual({ symbol: 0, before: [0, 1, 2], moved: [1], after: [1, 2] });
    expect(starRun.steps[2]).toEqual({ symbol: 1, before: [1, 2], moved: [2], after: [2] });
    expect(starRun.accepted).toBe(true);
    expect(runNfa(star, "").accepted).toBe(true);
    expect(runNfa(star, "010").accepted).toBe(false);

    const trap = required(nfaPresetById("eps-trap"));
    expect(runNfa(trap, "").accepted).toBe(true);
    expect(runNfa(trap, "101").accepted).toBe(true);
    const trapDiagnostics = nfaDiagnostics(trap);
    expect(trapDiagnostics.nullable).toBe(true);
    expect(trapDiagnostics.epsilonEdges).toBe(2);
    expect(trapDiagnostics.acceptingInStartClosure).toEqual([3]);

    const ends01 = required(nfaPresetById("ends01"));
    const endsDiagnostics = nfaDiagnostics(ends01);
    expect(endsDiagnostics.nullable).toBe(false);
    expect(endsDiagnostics.epsilonEdges).toBe(0);
    expect(endsDiagnostics.closures).toEqual([[0], [1], [2]]);
    expect(endsDiagnostics.unreachable).toEqual([]);
    expect(NFA_PRESETS.length).toBe(4);
    expect(nfaAdvance(ends01, [0], 1).moved).toEqual([0]);
  });

  test("subset construction builds reachable subset DFA and matches NFA", () => {
    const ends01 = required(nfaPresetById("ends01"));
    const dfa = subsetConstruction(ends01);
    expect(dfa.states.map((state) => state.subset)).toEqual([[0], [0, 1], [0, 2]]);
    expect(dfa.states.map((state) => state.transitions)).toEqual([
      [1, 0],
      [1, 2],
      [1, 0],
    ]);
    expect(dfa.states.map((state) => state.accepting)).toEqual([false, false, true]);
    expect(dfa.totalSubsets).toBe(8);
    const dfaRun = runSubsetDfa(dfa, "101");
    expect(dfaRun.path).toEqual([0, 0, 1, 2]);
    expect(dfaRun.accepted).toBe(true);
    expect(checkNfaDfaEquivalence(ends01, dfa, 4)).toEqual({
      maxLength: 4,
      checked: 31,
      equivalent: true,
      counterexample: null,
    });

    const star = required(nfaPresetById("astar-b"));
    const starDfa = subsetConstruction(star);
    expect(starDfa.states.map((state) => state.subset)).toEqual([[0, 1, 2], [1, 2], [2], []]);
    expect(starDfa.states.map((state) => state.accepting)).toEqual([true, true, true, false]);
    expect(starDfa.states[2].transitions).toEqual([3, 2]);
    expect(starDfa.states[3].transitions).toEqual([3, 3]);
    expect(runSubsetDfa(starDfa, "001").accepted).toBe(true);
    expect(runSubsetDfa(starDfa, "010").accepted).toBe(false);
    expect(checkNfaDfaEquivalence(star, starDfa, 4).equivalent).toBe(true);

    const third = required(nfaPresetById("third-one"));
    const thirdDfa = subsetConstruction(third);
    expect(thirdDfa.states.length).toBe(8);
    expect(thirdDfa.totalSubsets).toBe(16);
    expect(thirdDfa.states.filter((state) => state.accepting).length).toBe(4);
    expect(runSubsetDfa(thirdDfa, "1101").accepted).toBe(true);
    expect(runSubsetDfa(thirdDfa, "1001").accepted).toBe(false);
    expect(checkNfaDfaEquivalence(third, thirdDfa, 4).equivalent).toBe(true);

    const broken = {
      ...dfa,
      states: dfa.states.map((state) => ({ ...state, accepting: false })),
    };
    const mismatch = checkNfaDfaEquivalence(ends01, broken, 4);
    expect(mismatch.equivalent).toBe(false);
    expect(mismatch.counterexample).toBe("01");
  });

  test("editing helpers validate targets, remap states and change metadata", () => {
    const base = required(nfaPresetById("ends01"));
    expect(formatNfaTargets(base.transitions[0][0], base.states)).toBe("s, q1");
    expect(parseNfaTargets("q1, q2; q1", base.states)).toEqual({ targets: [1, 2], error: null });
    expect(parseNfaTargets("—", base.states)).toEqual({ targets: [], error: null });
    expect(parseNfaTargets("{s, q1}", base.states)).toEqual({ targets: [0, 1], error: null });
    const bad = parseNfaTargets("s, ghost", base.states);
    expect(bad.targets).toEqual([]);
    expect(bad.error).toContain("ghost");

    const edited = setNfaTransition(base, 0, 0, [2, 1, 2, 99, -1]);
    expect(edited.transitions[0][0]).toEqual([1, 2]);
    expect(base.transitions[0][0]).toEqual([0, 1]);
    expect(setNfaTransition(edited, 0, NFA_EPSILON_INDEX, [2]).transitions[0][2]).toEqual([2]);
    expect(setNfaAccepting(edited, 0, true).accepting[0]).toBe(true);
    expect(setNfaStart(edited, 2).start).toBe(2);
    const withoutPair = removeNfaTransitionPair(base, 0, 1);
    expect(withoutPair.transitions[0][0]).toEqual([0]);
    expect(withoutPair.transitions[0][1]).toEqual([0]);
    expect(base.transitions[0][0]).toEqual([0, 1]);

    const added = addNfaState(base, "q3");
    expect(added.error).toBeNull();
    expect(added.nfa.states).toEqual(["s", "q1", "q2", "q3"]);
    expect(added.nfa.transitions[3]).toEqual([[], [], []]);
    expect(addNfaState(added.nfa, "q3").error).not.toBeNull();
    expect(addNfaState(base, "bad name").error).not.toBeNull();
    expect(nfaDiagnostics(added.nfa).unreachable).toEqual([3]);

    const removed = removeNfaState(added.nfa, 1);
    expect(removed.error).toBeNull();
    expect(removed.nfa.states).toEqual(["s", "q2", "q3"]);
    expect(removed.nfa.transitions[0][0]).toEqual([0]);
    expect(removed.nfa.accepting).toEqual([false, true, false]);
    const removedStart = removeNfaState(base, 0);
    expect(removedStart.error).toBeNull();
    expect(removedStart.nfa.start).toBe(0);
    expect(removedStart.nfa.states).toEqual(["q1", "q2"]);
    expect(removedStart.nfa.transitions[0][1]).toEqual([1]);
    expect(
      removeNfaState({ ...base, states: ["s"], transitions: [[[], [], []]], accepting: [false] }, 0).error,
    ).not.toBeNull();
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
    const steps = result.frames.map((frame) => frame.step);
    expect(new Set(steps).size).toBe(steps.length);
    expect(result.frames.at(-1)?.status).toBe("limit");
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
    const halt = LANGUAGE_CARDS.find((card) => card.id === "halt");
    expect(halt?.why).toContain("$A_{\\mathrm{TM}} \\le \\mathrm{HALT}$");
    expect(halt?.why).not.toContain("$\\mathrm{HALT} \\le A_{\\mathrm{TM}}$");
    expect(LANGUAGE_CARDS.find((card) => card.id === "a-tm")?.description).toBe(
      "$\\{\\langle M, w\\rangle \\mid M \\text{ принимает } w\\}$",
    );
    expect(Object.keys(LANGUAGE_KIND_LABELS).length).toBe(3);
  });
});
