/* Throwaway domain for the Karnaugh-map format prototype. 4 variables, exact minimum DNF. */

export type CellValue = 0 | 1 | "X";
export type Vars = 3 | 4;

export interface Preset {
  id: string;
  label: string;
  n: Vars;
  cells: CellValue[];
}

export interface Prime {
  mask: number;
  value: number;
  covers: number[];
  ones: number[];
  literals: number;
  term: string;
  essential: boolean;
}

export interface MinimizeStep {
  kind: "essential" | "choice" | "done";
  term: Prime | null;
  coveredBefore: number[];
  newOnes: number[];
  remaining: number[];
  formula: string;
}

export interface MinimizeResult {
  primes: Prime[];
  terms: Prime[];
  formula: string;
  literals: number;
  greedyFormula: string;
  greedyLiterals: number;
  steps: MinimizeStep[];
}

export interface ProtoState {
  n: Vars;
  cells: CellValue[];
  preset: string;
  activePrime: number;
  step: number;
}

function fromBits(bits: string): CellValue[] {
  return [...bits].map((bit) => (bit === "1" ? 1 : bit === "0" ? 0 : "X"));
}

export const PRESETS: Preset[] = [
  { id: "maj3", label: "мажоритарность 3", n: 3, cells: fromBits("00010111") },
  { id: "and3", label: "AND трёх", n: 3, cells: fromBits("00000001") },
  { id: "maj4", label: "мажоритарность 4", n: 4, cells: fromBits("0000000100010111") },
  { id: "segA", label: "сегмент A, X на 10–15", n: 4, cells: fromBits("1011011111XXXXXX") },
  { id: "parity4", label: "чётность 4", n: 4, cells: fromBits("0110100110010110") },
];

export function createInitialState(): ProtoState {
  const first = PRESETS[0];
  return { n: first.n, cells: [...first.cells], preset: first.id, activePrime: 0, step: 0 };
}

export function defaultPreset(n: Vars): Preset {
  return PRESETS.find((preset) => preset.n === n && preset.id === (n === 3 ? "maj3" : "maj4")) ?? PRESETS.find((preset) => preset.n === n)!;
}

export function mapLayout(n: Vars): {
  rowBits: number;
  colBits: number;
  rows: number[];
  cols: number[];
  mintermOf: (row: number, col: number) => number;
} {
  const rowBits = n === 3 ? 1 : 2;
  const colBits = n - rowBits;
  const rows = grayCodes(rowBits);
  const cols = grayCodes(colBits);
  return {
    rowBits,
    colBits,
    rows,
    cols,
    mintermOf: (row, col) => (row << colBits) | col,
  };
}

export function grayCodes(bits: number): number[] {
  return Array.from({ length: 1 << bits }, (_, index) => index ^ (index >> 1));
}

function popcount(value: number): number {
  let count = 0;
  for (let v = value; v; v &= v - 1) count++;
  return count;
}

function cubeCovers(mask: number, value: number, n: Vars): number[] {
  const covers: number[] = [];
  for (let minterm = 0; minterm < 1 << n; minterm++) {
    if ((minterm & mask) === (value & mask)) covers.push(minterm);
  }
  return covers;
}

function termOf(mask: number, value: number, n: Vars): string {
  if (mask === 0) return "1";
  const parts: string[] = [];
  for (let bit = n - 1; bit >= 0; bit--) {
    if ((mask & (1 << bit)) === 0) continue;
    const variable = n - bit;
    parts.push(value & (1 << bit) ? `x_${variable}` : `\\neg x_${variable}`);
  }
  return parts.join(" \\cdot ");
}

function formulaOf(terms: Prime[]): string {
  if (!terms.length) return "0";
  return terms.map((term) => term.term).join(" \\lor ");
}

function validCube(mask: number, value: number, n: Vars, cells: CellValue[]): boolean {
  let hasOne = false;
  for (let minterm = 0; minterm < 1 << n; minterm++) {
    if ((minterm & mask) !== (value & mask)) continue;
    const cell = cells[minterm];
    if (cell === 0) return false;
    if (cell === 1) hasOne = true;
  }
  return hasOne;
}

export function minimize(n: Vars, cells: CellValue[]): MinimizeResult {
  const ones = Array.from({ length: 1 << n }, (_, minterm) => minterm).filter((minterm) => cells[minterm] === 1);
  if (ones.length === 0) {
    const formula = "0";
    return {
      primes: [],
      terms: [],
      formula,
      literals: 0,
      greedyFormula: formula,
      greedyLiterals: 0,
      steps: [{ kind: "done", term: null, coveredBefore: [], newOnes: [], remaining: [], formula }],
    };
  }

  const valid = new Map<string, boolean>();
  const isValid = (mask: number, value: number): boolean => {
    const key = `${mask}:${value & mask}`;
    const cached = valid.get(key);
    if (cached !== undefined) return cached;
    const result = validCube(mask, value, n, cells);
    valid.set(key, result);
    return result;
  };

  const primes: Prime[] = [];
  for (let mask = 0; mask < 1 << n; mask++) {
    for (let value = 0; value < 1 << n; value++) {
      if ((value & ~mask) !== 0 || !isValid(mask, value)) continue;
      let prime = true;
      for (let bit = 0; bit < n; bit++) {
        if ((mask & (1 << bit)) === 0) continue;
        if (isValid(mask & ~(1 << bit), value & ~(1 << bit))) {
          prime = false;
          break;
        }
      }
      if (!prime) continue;
      const covers = cubeCovers(mask, value, n);
      const coveredOnes = covers.filter((minterm) => cells[minterm] === 1);
      primes.push({
        mask,
        value: value & mask,
        covers,
        ones: coveredOnes,
        literals: popcount(mask),
        term: termOf(mask, value & mask, n),
        essential: false,
      });
    }
  }
  primes.sort(
    (a, b) =>
      a.literals - b.literals || a.term.localeCompare(b.term) || a.mask - b.mask || a.value - b.value,
  );

  const coveringByOne = new Map<number, number[]>();
  for (const minterm of ones) {
    const indices: number[] = [];
    primes.forEach((prime, index) => {
      if (prime.ones.includes(minterm)) indices.push(index);
    });
    coveringByOne.set(minterm, indices);
    if (indices.length === 1) primes[indices[0]].essential = true;
  }

  let best: { indices: number[]; literals: number } | null = null;
  const search = (uncovered: number[], chosen: number[]): void => {
    if (!uncovered.length) {
      const literals = chosen.reduce((sum, index) => sum + primes[index].literals, 0);
      if (
        !best ||
        chosen.length < best.indices.length ||
        (chosen.length === best.indices.length && literals < best.literals)
      ) {
        best = { indices: [...chosen], literals };
      }
      return;
    }
    if (best && chosen.length >= best.indices.length) return;
    const first = uncovered[0];
    for (const index of coveringByOne.get(first) ?? []) {
      if (chosen.includes(index)) continue;
      const next = uncovered.filter((minterm) => !primes[index].ones.includes(minterm));
      chosen.push(index);
      search(next, chosen);
      chosen.pop();
    }
  };
  search(ones, []);

  const selected = (best?.indices ?? []).map((index) => primes[index]);
  const ordered = [...selected].sort(
    (a, b) =>
      Number(b.essential) - Number(a.essential) ||
      b.ones.length - a.ones.length ||
      a.literals - b.literals ||
      a.term.localeCompare(b.term),
  );

  const covered = new Set<number>();
  const steps: MinimizeStep[] = [];
  const built: Prime[] = [];
  for (const prime of ordered) {
    const coveredBefore = [...covered];
    const newOnes = prime.ones.filter((minterm) => !covered.has(minterm));
    for (const minterm of prime.ones) covered.add(minterm);
    built.push(prime);
    steps.push({
      kind: prime.essential ? "essential" : "choice",
      term: prime,
      coveredBefore,
      newOnes,
      remaining: ones.filter((minterm) => !covered.has(minterm)),
      formula: formulaOf(built),
    });
  }
  const formula = formulaOf(ordered);
  steps.push({
    kind: "done",
    term: null,
    coveredBefore: [...covered],
    newOnes: [],
    remaining: [],
    formula,
  });

  const greedyTerms: Prime[] = [];
  let greedyUncovered = [...ones];
  while (greedyUncovered.length) {
    let bestIndex = -1;
    let bestCovered = -1;
    for (let index = 0; index < primes.length; index++) {
      const count = primes[index].ones.filter((minterm) => greedyUncovered.includes(minterm)).length;
      if (
        count > bestCovered ||
        (count === bestCovered &&
          bestIndex >= 0 &&
          primes[index].literals < primes[bestIndex].literals)
      ) {
        bestIndex = index;
        bestCovered = count;
      }
    }
    if (bestIndex < 0) break;
    greedyTerms.push(primes[bestIndex]);
    greedyUncovered = greedyUncovered.filter((minterm) => !primes[bestIndex].ones.includes(minterm));
  }

  return {
    primes,
    terms: ordered,
    formula,
    literals: ordered.reduce((sum, prime) => sum + prime.literals, 0),
    greedyFormula: formulaOf(greedyTerms),
    greedyLiterals: greedyTerms.reduce((sum, prime) => sum + prime.literals, 0),
    steps,
  };
}
