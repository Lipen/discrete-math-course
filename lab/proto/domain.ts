/* Throwaway domain for the Karnaugh-map format prototype. 3–6 variables, exact minimum DNF. */

export type CellValue = 0 | 1 | "X";
export type Vars = 3 | 4 | 5 | 6;

export interface Preset {
  id: string;
  label: string;
  description: string;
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
  exact: boolean;
  greedyFormula: string;
  greedyLiterals: number;
  steps: MinimizeStep[];
}

export interface ProtoState {
  n: Vars;
  cells: CellValue[];
  remembered: Array<0 | 1 | undefined>;
  preset: string;
  activePrime: number;
  step: number;
  layer: number;
}

function fromBits(bits: string): CellValue[] {
  return [...bits].map((bit) => (bit === "1" ? 1 : bit === "0" ? 0 : "X"));
}

function fromFn(n: Vars, fn: (...bits: number[]) => CellValue): CellValue[] {
  return Array.from({ length: 1 << n }, (_, minterm) => {
    const bits = Array.from({ length: n }, (_, index) => (minterm >> (n - 1 - index)) & 1);
    return fn(...bits);
  });
}

const SEG_A = [1, 0, 1, 1, 0, 1, 1, 1, 1, 1];

export const PRESETS: Preset[] = [
  {
    id: "maj3",
    label: "мажоритарность 3",
    description: "Медиана трёх: 1, если хотя бы две единицы.",
    n: 3,
    cells: fromBits("00010111"),
  },
  {
    id: "and3",
    label: "AND трёх",
    description: "Конъюнкция трёх переменных: одна единица.",
    n: 3,
    cells: fromBits("00000001"),
  },
  {
    id: "mux2",
    label: "мультиплексор 2→1",
    description: "Выход равен выбранному входу: x1 — адрес, x2/x3 — данные.",
    n: 3,
    cells: fromFn(3, (s, a, b) => (s ? b : a) ? 1 : 0),
  },
  {
    id: "xor3",
    label: "чётность 3",
    description: "Сумма по модулю 2 трёх битов.",
    n: 3,
    cells: fromFn(3, (...bits) => (bits.reduce((sum, bit) => sum + bit, 0) % 2 ? 1 : 0)),
  },
  {
    id: "maj4",
    label: "мажоритарность 4",
    description: "Медиана четырёх: 1 при трёх и более единицах.",
    n: 4,
    cells: fromBits("0000000100010111"),
  },
  {
    id: "segA",
    label: "сегмент A, X на 10–15",
    description: "Семисегментный индикатор, сегмент A; запрещённые BCD-коды — X.",
    n: 4,
    cells: fromBits("1011011111XXXXXX"),
  },
  {
    id: "parity4",
    label: "чётность 4",
    description: "1 при нечётном числе единиц.",
    n: 4,
    cells: fromBits("0110100110010110"),
  },
  {
    id: "even4",
    label: "чётность 4 (чётная)",
    description: "Дополнение нечётной чётности: 1 при чётном числе единиц.",
    n: 4,
    cells: fromFn(4, (...bits) => (bits.reduce((sum, bit) => sum + bit, 0) % 2 === 0 ? 1 : 0)),
  },
  {
    id: "eq2",
    label: "равенство двух 2-битных чисел",
    description: "1, если старшая и младшая двухбитные половины совпадают.",
    n: 4,
    cells: fromFn(4, (a, b, c, d) => (a === c && b === d ? 1 : 0)),
  },
  {
    id: "maj5",
    label: "мажоритарность 5",
    description: "Медиана пяти: 1 при трёх и более единицах.",
    n: 5,
    cells: fromFn(5, (...bits) => (bits.reduce((sum, bit) => sum + bit, 0) >= 3 ? 1 : 0)),
  },
  {
    id: "xor5",
    label: "чётность 5",
    description: "Сумма по модулю 2 пяти битов; слой — x5.",
    n: 5,
    cells: fromFn(5, (...bits) => (bits.reduce((sum, bit) => sum + bit, 0) % 2 ? 1 : 0)),
  },
  {
    id: "segA5",
    label: "сегмент A с разрешением",
    description: "x1–x4 — BCD-цифра, x5 — разрешение; BCD 10–15 при включении — X.",
    n: 5,
    cells: fromFn(5, (a, b, c, d, enable) => {
      if (!enable) return 0;
      const digit = a * 8 + b * 4 + c * 2 + d;
      if (digit > 9) return "X";
      return SEG_A[digit] ? 1 : 0;
    }),
  },
  {
    id: "mux4",
    label: "мультиплексор 4→1",
    description: "x1–x4 — данные, x5x6 — адрес; слой выбирает адрес.",
    n: 6,
    cells: fromFn(6, (d0, d1, d2, d3, s1, s0) => ([d0, d1, d2, d3][s1 * 2 + s0] ? 1 : 0)),
  },
  {
    id: "eq3",
    label: "равенство двух 3-битных чисел",
    description: "1, если три старших бита совпадают с тремя младшими.",
    n: 6,
    cells: fromFn(6, (a0, a1, a2, b0, b1, b2) => (a0 === b0 && a1 === b1 && a2 === b2 ? 1 : 0)),
  },
];

export function createInitialState(): ProtoState {
  const first = PRESETS[0];
  return {
    n: first.n,
    cells: [...first.cells],
    remembered: first.cells.map(() => undefined),
    preset: first.id,
    activePrime: 0,
    step: 0,
    layer: 0,
  };
}

export function defaultPreset(n: Vars): Preset {
  const ids: Record<Vars, string> = { 3: "maj3", 4: "maj4", 5: "maj5", 6: "mux4" };
  return PRESETS.find((preset) => preset.n === n && preset.id === ids[n]) ?? PRESETS.find((preset) => preset.n === n)!;
}

export function mapLayout(n: Vars): {
  baseBits: number;
  rowBits: number;
  colBits: number;
  layerBits: number;
  rows: number[];
  cols: number[];
  layers: number[];
  mintermOf: (row: number, col: number, layer?: number) => number;
} {
  const baseBits = Math.min(n, 4);
  const rowBits = baseBits === 3 ? 1 : 2;
  const colBits = baseBits - rowBits;
  const layerBits = n - baseBits;
  const rows = grayCodes(rowBits);
  const cols = grayCodes(colBits);
  const layers = grayCodes(layerBits);
  return {
    baseBits,
    rowBits,
    colBits,
    layerBits,
    rows,
    cols,
    layers,
    mintermOf: (row, col, layer = 0) => (((row << colBits) | col) << layerBits) | layer,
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
      exact: true,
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

  const greedyIndices: number[] = [];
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
    greedyIndices.push(bestIndex);
    greedyUncovered = greedyUncovered.filter((minterm) => !primes[bestIndex].ones.includes(minterm));
  }

  const literalsOf = (indices: number[]): number =>
    indices.reduce((sum, index) => sum + primes[index].literals, 0);
  let best = { indices: [...greedyIndices], literals: literalsOf(greedyIndices) };
  let exact = true;
  let nodes = 0;
  const nodeLimit = 80_000;
  const essentialIndices = primes.flatMap((prime, index) => (prime.essential ? [index] : []));
  const coveredByEssential = new Set<number>();
  for (const index of essentialIndices) {
    for (const minterm of primes[index].ones) coveredByEssential.add(minterm);
  }
  const remainingOnes = ones.filter((minterm) => !coveredByEssential.has(minterm));

  const search = (uncovered: number[], chosen: number[]): void => {
    if (!exact) return;
    nodes++;
    if (nodes > nodeLimit) {
      exact = false;
      return;
    }
    if (!uncovered.length) {
      const literals = literalsOf(chosen);
      if (chosen.length < best.indices.length || (chosen.length === best.indices.length && literals < best.literals)) {
        best = { indices: [...chosen], literals };
      }
      return;
    }
    if (chosen.length >= best.indices.length) return;

    let target = uncovered[0];
    let candidates = (coveringByOne.get(target) ?? []).filter((index) => !chosen.includes(index));
    for (const minterm of uncovered) {
      const options = (coveringByOne.get(minterm) ?? []).filter((index) => !chosen.includes(index));
      if (options.length < candidates.length) {
        target = minterm;
        candidates = options;
        if (!candidates.length) break;
      }
    }
    if (!candidates.length) return;
    candidates.sort(
      (a, b) =>
        primes[b].ones.filter((minterm) => uncovered.includes(minterm)).length -
          primes[a].ones.filter((minterm) => uncovered.includes(minterm)).length ||
        primes[a].literals - primes[b].literals,
    );
    for (const index of candidates) {
      const next = uncovered.filter((minterm) => !primes[index].ones.includes(minterm));
      chosen.push(index);
      search(next, chosen);
      chosen.pop();
      if (!exact) return;
    }
  };
  search(remainingOnes, [...essentialIndices]);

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

  const greedyTerms = greedyIndices.map((index) => primes[index]);

  return {
    primes,
    terms: ordered,
    formula,
    literals: ordered.reduce((sum, prime) => sum + prime.literals, 0),
    exact,
    greedyFormula: formulaOf(greedyTerms),
    greedyLiterals: greedyTerms.reduce((sum, prime) => sum + prime.literals, 0),
    steps,
  };
}

export interface PresetPreview {
  preset: Preset;
  dnf: string;
  cnf: string;
  ones: number[];
  xs: number[];
  terms: number;
  literals: number;
  primes: number;
}

function clauseOf(mask: number, value: number, n: Vars): string {
  if (mask === 0) return "0";
  const parts: string[] = [];
  for (let bit = n - 1; bit >= 0; bit--) {
    if ((mask & (1 << bit)) === 0) continue;
    const variable = n - bit;
    const positive = (value & (1 << bit)) !== 0;
    parts.push(positive ? `\\neg x_${variable}` : `x_${variable}`);
  }
  return parts.join(" \\lor ");
}

const previewCache = new Map<string, PresetPreview>();

export function previewPreset(preset: Preset): PresetPreview {
  const cached = previewCache.get(preset.id);
  if (cached) return cached;
  const result = minimize(preset.n, preset.cells);
  const complement = preset.cells.map((cell): CellValue => (cell === 1 ? 0 : cell === 0 ? 1 : "X"));
  const cnfResult = minimize(preset.n, complement);
  const cnf = cnfResult.terms.length
    ? cnfResult.terms.map((prime) => clauseOf(prime.mask, prime.value, preset.n)).join(" \\land ")
    : "1";
  const preview: PresetPreview = {
    preset,
    dnf: result.formula,
    cnf,
    ones: preset.cells.flatMap((cell, minterm) => (cell === 1 ? [minterm] : [])),
    xs: preset.cells.flatMap((cell, minterm) => (cell === "X" ? [minterm] : [])),
    terms: result.terms.length,
    literals: result.literals,
    primes: result.primes.length,
  };
  previewCache.set(preset.id, preview);
  return preview;
}
