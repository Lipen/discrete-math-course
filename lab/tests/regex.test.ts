import { describe, expect, test } from "bun:test";
import {
  analyzeRegex,
  astToNfa,
  epsilonClosure,
  equivalenceCounterexample,
  MAX_REGEX_LENGTH,
  matchAst,
  minimizeDfa,
  normalizeInputWord,
  parseRegex,
  RegexSyntaxError,
  runDfa,
  runNfa,
  subsetConstruction,
  subsetLabel,
  wordError,
} from "../src/domain/regex";
import { REGEX_PRESETS } from "../src/labs/regex/model";

function wordsUpTo(maxLength: number): string[] {
  const words = [""];
  let layer = [""];
  for (let length = 1; length <= maxLength; length += 1) {
    const next: string[] = [];
    for (const word of layer) {
      next.push(word + "a", word + "b");
    }
    words.push(...next);
    layer = next;
  }
  return words;
}

function accepts(source: string, words: string[]): boolean[] {
  const analysis = analyzeRegex(source);
  return words.map((word) => runDfa(analysis.minDfa, word).accepted);
}

describe("regex parser", () => {
  test("parses precedence, concatenation, alternation and postfix operators", () => {
    const implicit = parseRegex("ab|a");
    expect(implicit.kind).toBe("union");
    const repeat = parseRegex("ab*");
    expect(repeat.kind).toBe("concat");
    if (repeat.kind === "concat") expect(repeat.right.kind).toBe("star");
    const grouped = parseRegex("(a|b)*");
    expect(grouped.kind).toBe("star");
    expect(parseRegex("ε").kind).toBe("empty");
  });

  test("supports plus and optional as combinations", () => {
    expect(accepts("a+", ["", "a", "aa", "b"])).toEqual([false, true, true, false]);
    expect(accepts("a?", ["", "a", "aa", "b"])).toEqual([true, true, false, false]);
    expect(accepts("a*b?", ["", "a", "b", "ab", "ba"])).toEqual([true, true, true, true, false]);
  });

  test("reports syntax errors with positions", () => {
    const cases: Array<[string, RegExp]> = [
      ["", /пустое|пуст/i],
      ["(a", /скобк/i],
      ["a|", /После \|/],
      ["*a", /Оператор \*/],
      ["a)", /закрывающая/],
      ["c", /Неизвестный символ/],
    ];
    for (const [source, pattern] of cases) {
      expect(() => parseRegex(source)).toThrow(RegexSyntaxError);
      expect(() => parseRegex(source)).toThrow(pattern);
    }
    expect(() => parseRegex("a".repeat(MAX_REGEX_LENGTH + 1))).toThrow(/длиннее/);
  });
});

describe("Thompson NFA and subset construction", () => {
  test("epsilon closure follows chains and ignores absent seeds", () => {
    const nfa = astToNfa(parseRegex("ε"));
    expect(epsilonClosure(nfa, [nfa.start])).toContain(nfa.accept);
    expect(epsilonClosure(nfa, [-1, 999])).toEqual([]);
  });

  test("accepts the language of simple regular expressions", () => {
    expect(accepts("(a|b)*abb", ["", "abb", "aabb", "ab", "babb", "abba"])).toEqual([
      false,
      true,
      true,
      false,
      true,
      false,
    ]);
    expect(accepts("a*b*", ["", "a", "aa", "b", "abb", "ba", "aabbb"])).toEqual([
      true,
      true,
      true,
      true,
      true,
      false,
      true,
    ]);
    expect(accepts("(ab|ba)*", ["", "ab", "ba", "abba", "aba", "baba"])).toEqual([true, true, true, true, false, true]);
  });

  test("subset construction gives a complete deterministic automaton", () => {
    const analysis = analyzeRegex("(a|b)*abb");
    for (const state of analysis.dfa.states) {
      for (const symbol of analysis.dfa.alphabet) {
        expect(state.transitions[symbol]).toBeGreaterThanOrEqual(0);
        expect(state.transitions[symbol]).toBeLessThan(analysis.dfa.states.length);
      }
    }
    expect(subsetLabel([])).toBe("∅");
    expect(subsetLabel([0, 2, 5])).toBe("{0,2,5}");
  });

  test("NFA, DFA and minimized DFA agree with the direct AST matcher on every preset and word up to length 6", () => {
    const words = wordsUpTo(6);
    expect(words).toHaveLength(127);
    for (const preset of REGEX_PRESETS) {
      const analysis = analyzeRegex(preset.source);
      expect(analysis.minimizedEquivalent).toBe(true);
      for (const word of words) {
        const expected = matchAst(analysis.ast, word);
        if (runNfa(analysis.nfa, word).accepted !== expected) {
          throw new Error(`${preset.id}: NFA mismatch on "${word}"`);
        }
        if (runDfa(analysis.dfa, word).accepted !== expected) {
          throw new Error(`${preset.id}: DFA mismatch on "${word}"`);
        }
        if (runDfa(analysis.minDfa, word).accepted !== expected) {
          throw new Error(`${preset.id}: minimized DFA mismatch on "${word}"`);
        }
      }
    }
  });

  test("equivalenceCounterexample finds valid witnesses between preset languages", () => {
    const words = wordsUpTo(6);
    const analyses = REGEX_PRESETS.map((preset) => analyzeRegex(preset.source));
    for (let i = 0; i < analyses.length; i += 1) {
      for (let j = i + 1; j < analyses.length; j += 1) {
        const first = analyses[i] as (typeof analyses)[number];
        const second = analyses[j] as (typeof analyses)[number];
        const witness = equivalenceCounterexample(first.minDfa, second.minDfa);
        if (witness === null) {
          for (const word of words) {
            expect(runDfa(first.minDfa, word).accepted).toBe(runDfa(second.minDfa, word).accepted);
          }
        } else {
          expect(runDfa(first.minDfa, witness).accepted).not.toBe(runDfa(second.minDfa, witness).accepted);
        }
      }
    }
  });

  test("matchAst and runNfa handle empty words and invalid input consistently", () => {
    const ast = parseRegex("a?");
    expect(matchAst(ast, "")).toBe(true);
    expect(matchAst(ast, "ε")).toBe(true);
    expect(matchAst(ast, "aa")).toBe(false);
    expect(matchAst(ast, "c")).toBe(false);
    const nfa = astToNfa(parseRegex("ab*"));
    expect(runNfa(nfa, "a").accepted).toBe(true);
    expect(runNfa(nfa, "abbb").accepted).toBe(true);
    expect(runNfa(nfa, "ba").accepted).toBe(false);
    expect(runNfa(nfa, "abc").accepted).toBe(false);
  });
});

describe("DFA minimization and equivalence", () => {
  test("minimizes the pattern DFA while preserving the language", () => {
    const analysis = analyzeRegex("(a|b)*abb");
    expect(analysis.stats.dfaStates).toBe(5);
    expect(analysis.stats.minStates).toBe(4);
    expect(analysis.stats.saved).toBe(1);
    expect(analysis.minimizedEquivalent).toBe(true);
    expect(analysis.counterexample).toBeNull();
    const members = analysis.minDfa.states.flatMap((state) => state.members).sort((a, b) => a - b);
    expect(members).toEqual([0, 1, 2, 3, 4]);
    for (const word of ["", "abb", "aabb", "abababb", "b", "abba"]) {
      expect(runDfa(analysis.minDfa, word).accepted).toBe(runDfa(analysis.dfa, word).accepted);
    }
  });

  test("collapses all unary-language states of (a|b)*", () => {
    const analysis = analyzeRegex("(a|b)*");
    expect(analysis.stats.dfaStates).toBe(3);
    expect(analysis.stats.minStates).toBe(1);
    expect(analysis.minimizedEquivalent).toBe(true);
    expect(runDfa(analysis.minDfa, "ababba").accepted).toBe(true);
  });

  test("minimizeDfa is idempotent on an already minimal DFA", () => {
    const analysis = analyzeRegex("a*b*");
    const twice = minimizeDfa(analysis.minDfa);
    expect(twice.states.length).toBe(analysis.minDfa.states.length);
    expect(equivalenceCounterexample(twice, analysis.minDfa)).toBeNull();
  });

  test("equivalenceCounterexample returns a shortest differing word", () => {
    const plus = analyzeRegex("a+");
    const star = analyzeRegex("a*");
    expect(equivalenceCounterexample(plus.dfa, star.dfa)).toBe("");
    expect(equivalenceCounterexample(plus.minDfa, plus.minDfa)).toBeNull();
    const onlyA = analyzeRegex("a");
    const onlyB = analyzeRegex("b");
    const witness = equivalenceCounterexample(onlyA.minDfa, onlyB.minDfa);
    expect(witness).toBe("a");
    expect(runDfa(onlyA.minDfa, witness ?? "").accepted).toBe(true);
    expect(runDfa(onlyB.minDfa, witness ?? "").accepted).toBe(false);
  });

  test("minimization preserves the start state group", () => {
    const analysis = analyzeRegex("a*b*");
    const startMembers = analysis.minDfa.states[analysis.minDfa.start]?.members ?? [];
    expect(startMembers).toContain(analysis.dfa.start);
  });
});

describe("word input and runDfa", () => {
  test("normalizes epsilon and validates alphabet", () => {
    expect(normalizeInputWord(" ε ")).toBe("");
    expect(wordError("")).toBeNull();
    expect(wordError("abab")).toBeNull();
    expect(wordError("abc")).toContain("вне алфавита");
    expect(wordError("x".repeat(81))).toContain("длиннее");
  });

  test("runDfa reports state trace", () => {
    const run = runDfa(analyzeRegex("(a|b)*abb").minDfa, "babb");
    expect(run.accepted).toBe(true);
    expect(run.steps).toHaveLength(4);
    expect(run.states).toHaveLength(5);
    expect(run.steps.map((step) => step.symbol).join("")).toBe("babb");
    for (let index = 0; index < run.steps.length; index += 1) {
      expect(run.steps[index]?.from).toBe(run.states[index]);
      expect(run.steps[index]?.to).toBe(run.states[index + 1]);
    }
  });

  test("runDfa rejects transitions missing from an incomplete automaton", () => {
    const nfa = astToNfa(parseRegex("a"));
    const dfa = subsetConstruction(nfa);
    const broken = { ...dfa, states: dfa.states.map((state) => ({ ...state, transitions: {} })) };
    expect(() => runDfa(broken, "a")).toThrow(/Нет перехода/);
  });
});
