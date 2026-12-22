/* DFA synthesis from a labelled dictionary: transitions and accepting states. */

import { CnfBuilder } from "./cnf";
import type { Built, EncodingPreset } from "./types";

export interface Word {
  text: string;
  accept: boolean;
}

export interface DfaInput {
  k: number;
  words: Word[];
}

export interface DfaWitness {
  next: number[][];
  accepting: boolean[];
  reachable: boolean[];
  traces: Array<{ word: Word; states: number[]; accept: boolean }>;
}

export function normalizeWord(text: string): string | null {
  const value = text.trim().toLowerCase();
  if (value === "" || value === "ε" || value === "eps" || value === "epsilon") return "";
  if (!/^[ab]+$/.test(value)) return null;
  if (value.length > 5) return null;
  return value;
}

function findDistinguishableClique(words: Word[], target: number): string[] | null {
  if (target < 2) return null;
  const label = new Map<string, boolean>();
  for (const word of words) label.set(word.text, word.accept);
  const suffixes = new Set<string>([""]);
  const prefixSet = new Set<string>([""]);
  for (const word of words) {
    for (let start = 0; start < word.text.length; start++) suffixes.add(word.text.slice(start));
    for (let end = 1; end <= word.text.length; end++) prefixSet.add(word.text.slice(0, end));
  }
  const prefixes = [...prefixSet].sort((a, b) => a.length - b.length || a.localeCompare(b)).slice(0, 60);
  if (prefixes.length < target) return null;
  const suffixList = [...suffixes];
  const adjacency = new Map<string, Set<string>>(prefixes.map((prefix) => [prefix, new Set<string>()]));
  for (let i = 0; i < prefixes.length; i++) {
    for (let j = i + 1; j < prefixes.length; j++) {
      const left = prefixes[i];
      const right = prefixes[j];
      let distinguishable = false;
      for (const suffix of suffixList) {
        const leftLabel = label.get(left + suffix);
        const rightLabel = label.get(right + suffix);
        if (leftLabel !== undefined && rightLabel !== undefined && leftLabel !== rightLabel) {
          distinguishable = true;
          break;
        }
      }
      if (distinguishable) {
        adjacency.get(left)?.add(right);
        adjacency.get(right)?.add(left);
      }
    }
  }
  const search = (chosen: string[], candidates: string[]): string[] | null => {
    if (chosen.length === target) return chosen;
    if (chosen.length + candidates.length < target) return null;
    for (let index = 0; index < candidates.length; index++) {
      if (chosen.length + (candidates.length - index) < target) break;
      const vertex = candidates[index];
      const next = candidates.slice(index + 1).filter((item) => adjacency.get(vertex)?.has(item));
      const found = search([...chosen, vertex], next);
      if (found) return found;
    }
    return null;
  };
  return search([], prefixes);
}

export function encodeDfa(input: DfaInput): Built<DfaWitness> {
  const k = input.k;
  const words = input.words;
  const builder = new CnfBuilder();
  builder.group(
    "transition",
    "Переход определён",
    "для каждого состояния q и буквы c ровно одно следующее состояние p",
  );
  builder.group("trace", "Прогон слова идёт по одному состоянию", "на каждом шаге ровно одно состояние; старт — $q_0$");
  builder.group("step", "Шаг следует таблице", "если слово в состоянии $q$ читает $c$, дальше стоит $p$ из $t(q,c,p)$");
  builder.group(
    "accept",
    "Финал согласован со словарём",
    "принятое слово оканчивается в принимающем состоянии, отвергнутое — нет",
  );

  const t: number[][][] = Array.from({ length: k }, () =>
    Array.from({ length: 2 }, () => new Array<number>(k).fill(0)),
  );
  for (let q = 0; q < k; q++) {
    for (let c = 0; c < 2; c++) {
      for (let p = 0; p < k; p++)
        t[q][c][p] = builder.var(
          `t${q}${c === 0 ? "a" : "b"}${p}`,
          "transition",
          `t_{${q},${c === 0 ? "a" : "b"},${p}}`,
        );
      builder.exactlyOne(t[q][c], "transition");
    }
  }
  const f = new Array<number>(k);
  for (let q = 0; q < k; q++) f[q] = builder.var(`f${q}`, "accept", `f_{${q}}`);

  words.forEach((word, wordIndex) => {
    const length = word.text.length;
    const r: number[][] = [];
    for (let i = 0; i <= length; i++) {
      const row = new Array<number>(k);
      for (let q = 0; q < k; q++)
        row[q] = builder.var(`r${wordIndex}_${i}_${q}`, "trace", `r_{${wordIndex},${i},${q}}`);
      r.push(row);
    }
    builder.add([r[0][0]], "trace");
    for (let q = 1; q < k; q++) builder.add([-r[0][q]], "trace");
    for (let i = 1; i <= length; i++) builder.exactlyOne(r[i], "trace");
    for (let i = 0; i < length; i++) {
      const c = word.text[i] === "a" ? 0 : 1;
      for (let q = 0; q < k; q++) {
        for (let p = 0; p < k; p++) builder.add([-r[i][q], -t[q][c][p], r[i + 1][p]], "step");
      }
    }
    for (let q = 0; q < k; q++) builder.add([-r[length][q], word.accept ? f[q] : -f[q]], "accept");
  });

  return {
    formula: builder.finish(),
    decode(model) {
      const next: number[][] = Array.from({ length: k }, () => new Array<number>(2).fill(-1));
      for (let q = 0; q < k; q++) {
        for (let c = 0; c < 2; c++) {
          for (let p = 0; p < k; p++) {
            if (model[t[q][c][p]] === 1) {
              if (next[q][c] !== -1) return null;
              next[q][c] = p;
            }
          }
          if (next[q][c] === -1) return null;
        }
      }
      const accepting = f.map((id) => model[id] === 1);
      const traces = words.map((word) => {
        let state = 0;
        const states = [0];
        for (const letter of word.text) {
          state = next[state][letter === "a" ? 0 : 1];
          states.push(state);
        }
        return { word, states, accept: accepting[state] };
      });
      if (traces.some((trace) => trace.accept !== trace.word.accept)) return null;
      const reachable = new Array<boolean>(k).fill(false);
      reachable[0] = true;
      const queue = [0];
      for (let head = 0; head < queue.length; head++) {
        const q = queue[head];
        for (let c = 0; c < 2; c++) {
          const p = next[q][c];
          if (!reachable[p]) {
            reachable[p] = true;
            queue.push(p);
          }
        }
      }
      return { next, accepting, reachable, traces };
    },
    unsatReason() {
      const seen = new Map<string, boolean>();
      for (const word of words) {
        const previous = seen.get(word.text);
        if (previous !== undefined && previous !== word.accept) {
          const shown = word.text === "" ? "ε" : word.text;
          return `Слово ${shown} помечено и как принятое, и как отвергнутое: один автомат не может дать два ответа.`;
        }
        seen.set(word.text, word.accept);
      }
      if (k < 2) {
        const hasPositive = words.some((word) => word.accept);
        const hasNegative = words.some((word) => !word.accept);
        if (hasPositive && hasNegative)
          return "Одно состояние либо принимающее, либо нет, поэтому оно не различает принятые и отвергнутые слова.";
      }
      const clique = findDistinguishableClique(words, k + 1);
      if (clique) {
        const shown = clique.map((prefix) => (prefix === "" ? "ε" : prefix)).join(", ");
        return `Префиксы ${shown} попарно различимы по словарю: для каждой пары найдётся продолжение с разными метками. Нужно не меньше ${clique.length} состояний, а задано k = ${k}.`;
      }
      return `Автомат с k = ${k} не согласуется со словарём: любая таблица переходов нарушает хотя бы одну метку.`;
    },
  };
}

function labeled(words: string[], rule: (text: string) => boolean): Word[] {
  return words.map((text) => ({ text, accept: rule(text) }));
}

const evenA = (text: string): boolean => (text.match(/a/g)?.length ?? 0) % 2 === 0;
const endsAb = (text: string): boolean => text.endsWith("ab");
const endsAab = (text: string): boolean => text.endsWith("aab");
const containsAb = (text: string): boolean => text.includes("ab");

const evenAWords = labeled(
  ["", "a", "b", "aa", "ab", "ba", "bb", "aaa", "aab", "aba", "abb", "baa", "bab", "bba", "aaaa", "abab"],
  evenA,
);
const endsAbWords = labeled(
  ["", "a", "b", "ab", "ba", "aa", "bb", "aab", "bab", "aba", "abb", "bba", "abab", "aaab", "baba"],
  endsAb,
);
const endsAabWords = labeled(
  ["", "a", "b", "ab", "ba", "aa", "bb", "aab", "baa", "aba", "abb", "bab", "bba", "aaab", "baab", "abab"],
  endsAab,
);
const containsAbWords = labeled(
  ["", "a", "b", "ab", "ba", "aa", "bb", "aab", "aba", "abb", "bab", "baa", "bba", "abab", "baba", "aabb"],
  containsAb,
);

export const dfaPresets: EncodingPreset<DfaInput>[] = [
  { id: "even-a", label: "Чётное число a", input: { k: 2, words: evenAWords }, expect: "sat" },
  { id: "ends-ab", label: "Оканчивается на ab", input: { k: 3, words: endsAbWords }, expect: "sat" },
  {
    id: "ends-ab-small",
    label: "Оканчивается на ab: мало состояний",
    input: { k: 2, words: endsAbWords },
    expect: "unsat",
  },
  { id: "ends-aab", label: "Оканчивается на aab", input: { k: 4, words: endsAabWords }, expect: "sat" },
  { id: "contains-ab", label: "Содержит ab", input: { k: 3, words: containsAbWords }, expect: "sat" },
  {
    id: "contradiction",
    label: "Противоречивый словарь",
    input: {
      k: 2,
      words: [
        { text: "a", accept: true },
        { text: "a", accept: false },
      ],
    },
    expect: "unsat",
  },
];
