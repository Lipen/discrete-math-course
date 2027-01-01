/* Karnaugh-map domain: 2-6 variables, exact minimum DNF/CNF and all optimal covers. */

export type CellValue = 0 | 1 | "X";
export type Vars = 2 | 3 | 4 | 5 | 6;
export type Form = "dnf" | "cnf";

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
  clause: string;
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

export interface Solution {
  selected: number[];
  terms: Prime[];
  formula: string;
  literals: number;
  steps: MinimizeStep[];
}

export interface MinimizeResult {
  primes: Prime[];
  terms: Prime[];
  selected: number[];
  formula: string;
  literals: number;
  exact: boolean;
  form: Form;
  target: number;
  greedyFormula: string;
  greedyLiterals: number;
  greedySelected: number[];
  greedySteps: MinimizeStep[];
  steps: MinimizeStep[];
  solutions: Solution[];
  solutionIndex: number;
}

export interface QmTerm {
  bits: string;
  mask: number;
  value: number;
  weight: number;
  used: boolean;
  ones: number[];
  primeIndex: number | null;
}

export interface QmGlue {
  a: string;
  b: string;
  result: string;
}

export interface QmGroup {
  weight: number;
  terms: QmTerm[];
}

export interface QmRound {
  index: number;
  groups: QmGroup[];
  glues: QmGlue[];
}

export interface QmCoverageRow {
  index: number;
  label: string;
  bits: string;
  mask: number;
  value: number;
  term: string;
  clause: string;
  literals: number;
  ones: number[];
  essential: boolean;
}

export interface QmCoverageColumn {
  minterm: number;
  coverers: number[];
  essential: boolean;
}

export interface QmDominanceEntry {
  keep: number;
  remove: number;
}

export interface QmDominance {
  rows: QmDominanceEntry[];
  columns: QmDominanceEntry[];
}

export interface QmPetrick {
  expression: string;
  forced: number[];
  truncated: boolean;
  coverCount: number;
  minimal: number[][];
  bestTerms: number | null;
  bestLiterals: number | null;
}

export interface QmGreedy {
  selected: number[];
  steps: MinimizeStep[];
  formula: string;
  literals: number;
  terms: number;
  exactTerms: number;
  exactLiterals: number;
  worse: boolean;
  excessTerms: number;
  excessLiterals: number;
}

export interface QmAnalysis {
  n: Vars;
  form: Form;
  target: number;
  ones: number[];
  included: number[];
  rounds: QmRound[];
  primes: QmCoverageRow[];
  columns: QmCoverageColumn[];
  essentialPrimes: number[];
  essentialColumns: number[];
  dominance: QmDominance;
  petrick: QmPetrick;
  greedy: QmGreedy;
}

export interface ProtoState {
  n: Vars;
  cells: CellValue[];
  remembered: Array<0 | 1 | undefined>;
  preset: string;
  form: Form;
  solution: number;
  view: "map" | "truth" | "cube" | "qm";
  activePrime: number;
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
    id: "and2",
    label: "AND двух",
    description: "Конъюнкция двух переменных: одна единица.",
    n: 2,
    cells: fromBits("0001"),
  },
  {
    id: "impl2",
    label: "импликация 2",
    description: "x₁ → x₂: ложно только на 10.",
    n: 2,
    cells: fromBits("1101"),
  },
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
    cells: fromFn(3, (s, a, b) => ((s ? b : a) ? 1 : 0)),
  },
  {
    id: "xor3",
    label: "чётность 3",
    description: "Сумма по модулю 2 трёх битов.",
    n: 3,
    cells: fromFn(3, (...bits) => (bits.reduce((sum, bit) => sum + bit, 0) % 2 ? 1 : 0)),
  },
  {
    id: "sum3",
    label: "Σm(0,1,2,5,6,7)",
    description: "Сумма шести минтермов: нули на наборах 011 и 100. Два равноценных минимальных покрытия.",
    n: 3,
    cells: fromBits("11100111"),
  },
  {
    id: "consensus",
    label: "консенсус",
    description: "¬x₁·x₂ ∨ x₁·x₃ ∨ x₂·x₃.",
    n: 3,
    cells: fromFn(3, (a, b, c) => ((!a && b) || (a && c) || (b && c) ? 1 : 0)),
  },
  {
    id: "maj4",
    label: "мажоритарность 4",
    description: "Медиана четырёх: 1 при трёх и более единицах.",
    n: 4,
    cells: fromBits("0000000100010111"),
  },
  {
    id: "greedy-trap",
    label: "ловушка жадности",
    description: "Единицы 0, 1, 3, 4: жадный выбор берёт 3 терма, точный минимум — 2.",
    n: 4,
    cells: fromBits("1101100000000000"),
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
  const first = PRESETS.find((preset) => preset.id === "maj3") ?? PRESETS[0];
  return {
    n: first.n,
    cells: [...first.cells],
    remembered: first.cells.map(() => undefined),
    preset: first.id,
    form: "dnf",
    solution: 0,
    view: "map",
    activePrime: -1,
    layer: 0,
  };
}

export function defaultPreset(n: Vars): Preset {
  const ids: Record<Vars, string> = { 2: "and2", 3: "maj3", 4: "maj4", 5: "maj5", 6: "mux4" };
  const preferred = PRESETS.find((preset) => preset.n === n && preset.id === ids[n]);
  if (preferred) return preferred;
  const fallback = PRESETS.find((preset) => preset.n === n);
  if (!fallback) throw new Error(`Нет пресета для ${n} переменных`);
  return fallback;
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
  const rowBits = baseBits <= 3 ? 1 : 2;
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

function clauseOf(mask: number, value: number, n: Vars): string {
  if (mask === 0) return "0";
  const parts: string[] = [];
  for (let bit = n - 1; bit >= 0; bit--) {
    if ((mask & (1 << bit)) === 0) continue;
    const variable = n - bit;
    parts.push(value & (1 << bit) ? `\\neg x_${variable}` : `x_${variable}`);
  }
  const body = parts.join(" \\lor ");
  return parts.length > 1 ? `\\left( ${body} \\right)` : body;
}

function formulaOf(terms: Prime[], form: Form): string {
  if (!terms.length) return form === "dnf" ? "0" : "1";
  return terms.map((term) => (form === "dnf" ? term.term : term.clause)).join(form === "dnf" ? " \\lor " : " \\land ");
}

function workCells(cells: CellValue[], form: Form): CellValue[] {
  return form === "dnf" ? cells : cells.map((cell) => (cell === 1 ? 0 : cell === 0 ? 1 : "X"));
}

function bitsOf(mask: number, value: number, n: Vars): string {
  let bits = "";
  for (let bit = n - 1; bit >= 0; bit--) {
    if ((mask & (1 << bit)) === 0) bits += "-";
    else bits += value & (1 << bit) ? "1" : "0";
  }
  return bits;
}

export function minimize(n: Vars, cells: CellValue[], form: Form = "dnf"): MinimizeResult {
  const target = form === "dnf" ? 1 : 0;
  const work = workCells(cells, form);
  const ones = Array.from({ length: 1 << n }, (_, minterm) => minterm).filter((minterm) => work[minterm] === 1);

  if (ones.length === 0) {
    const formula = form === "dnf" ? "0" : "1";
    const steps: MinimizeStep[] = [
      { kind: "done", term: null, coveredBefore: [], newOnes: [], remaining: [], formula },
    ];
    return {
      primes: [],
      terms: [],
      selected: [],
      formula,
      literals: 0,
      exact: true,
      form,
      target,
      greedyFormula: formula,
      greedyLiterals: 0,
      greedySelected: [],
      greedySteps: steps,
      steps,
      solutions: [{ selected: [], terms: [], formula, literals: 0, steps }],
      solutionIndex: 0,
    };
  }

  const valid = new Map<string, boolean>();
  const isValid = (mask: number, value: number): boolean => {
    const key = `${mask}:${value & mask}`;
    const cached = valid.get(key);
    if (cached !== undefined) return cached;
    let hasOne = false;
    let ok = true;
    for (let minterm = 0; minterm < 1 << n; minterm++) {
      if ((minterm & mask) !== (value & mask)) continue;
      const cell = work[minterm];
      if (cell === 0) {
        ok = false;
        break;
      }
      if (cell === 1) hasOne = true;
    }
    const result = ok && hasOne;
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
      const coveredOnes = covers.filter((minterm) => work[minterm] === 1);
      primes.push({
        mask,
        value: value & mask,
        covers,
        ones: coveredOnes,
        literals: popcount(mask),
        term: termOf(mask, value & mask, n),
        clause: clauseOf(mask, value & mask, n),
        essential: false,
      });
    }
  }
  primes.sort(
    (a, b) => a.literals - b.literals || a.term.localeCompare(b.term) || a.mask - b.mask || a.value - b.value,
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
        (count === bestCovered && bestIndex >= 0 && primes[index].literals < primes[bestIndex].literals)
      ) {
        bestIndex = index;
        bestCovered = count;
      }
    }
    if (bestIndex < 0) break;
    greedyIndices.push(bestIndex);
    greedyUncovered = greedyUncovered.filter((minterm) => !primes[bestIndex].ones.includes(minterm));
  }

  const literalsOf = (indices: number[]): number => indices.reduce((sum, index) => sum + primes[index].literals, 0);
  let bestTerms = greedyIndices.length;
  let bestLiterals = literalsOf(greedyIndices);
  const bestMap = new Map<string, number[]>();
  const record = (chosen: number[]): void => {
    const terms = chosen.length;
    const literals = literalsOf(chosen);
    const key = [...chosen].sort((a, b) => a - b).join(",");
    if (terms < bestTerms || (terms === bestTerms && literals < bestLiterals)) {
      bestTerms = terms;
      bestLiterals = literals;
      bestMap.clear();
      bestMap.set(
        key,
        [...chosen].sort((a, b) => a - b),
      );
    } else if (terms === bestTerms && literals === bestLiterals && !bestMap.has(key) && bestMap.size < 64) {
      bestMap.set(
        key,
        [...chosen].sort((a, b) => a - b),
      );
    }
  };
  record(greedyIndices);

  let exact = true;
  let nodes = 0;
  const nodeLimit = 80_000;
  const essentialIndices = primes.flatMap((prime, index) => (prime.essential ? [index] : []));
  const coveredByEssential = new Set<number>();
  for (const index of essentialIndices) {
    for (const minterm of primes[index].ones) coveredByEssential.add(minterm);
  }
  const remainingOnes = ones.filter((minterm) => !coveredByEssential.has(minterm));

  const coverageOf = (index: number, uncovered: number[]): number =>
    primes[index].ones.filter((minterm) => uncovered.includes(minterm)).length;

  const search = (uncovered: number[], chosen: number[], chosenSet: Set<number>): void => {
    if (!exact) return;
    nodes++;
    if (nodes > nodeLimit) {
      exact = false;
      return;
    }
    if (!uncovered.length) {
      record(chosen);
      return;
    }
    if (chosen.length >= bestTerms) return;

    let candidates: number[] | null = null;
    for (const minterm of uncovered) {
      const options = (coveringByOne.get(minterm) ?? []).filter((index) => !chosenSet.has(index));
      if (!options.length) return;
      if (!candidates || options.length < candidates.length) candidates = options;
    }
    if (!candidates) return;
    candidates.sort(
      (a, b) => coverageOf(b, uncovered) - coverageOf(a, uncovered) || primes[a].literals - primes[b].literals || a - b,
    );
    for (const index of candidates) {
      chosen.push(index);
      chosenSet.add(index);
      const next = uncovered.filter((minterm) => !primes[index].ones.includes(minterm));
      search(next, chosen, chosenSet);
      chosen.pop();
      chosenSet.delete(index);
      if (!exact) return;
    }
  };
  search(remainingOnes, [...essentialIndices], new Set(essentialIndices));

  const comparePrimes = (a: Prime, b: Prime): number =>
    Number(b.essential) - Number(a.essential) ||
    b.ones.length - a.ones.length ||
    a.literals - b.literals ||
    a.term.localeCompare(b.term);

  const makeSteps = (ordered: Prime[]): MinimizeStep[] => {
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
        formula: formulaOf(built, form),
      });
    }
    const formula = formulaOf(ordered, form);
    steps.push({
      kind: "done",
      term: null,
      coveredBefore: [...covered],
      newOnes: [],
      remaining: [],
      formula,
    });
    return steps;
  };

  const makeSolution = (indices: number[]): Solution => {
    const ordered = indices.map((index) => primes[index]).sort(comparePrimes);
    const selected = ordered.map((prime) => primes.indexOf(prime));
    const formula = formulaOf(ordered, form);
    const steps = makeSteps(ordered);
    return {
      selected,
      terms: ordered,
      formula,
      literals: ordered.reduce((sum, prime) => sum + prime.literals, 0),
      steps,
    };
  };

  const makeGreedySteps = (): MinimizeStep[] => {
    const covered = new Set<number>();
    const built: Prime[] = [];
    const trace: MinimizeStep[] = [];
    for (const index of greedyIndices) {
      const prime = primes[index];
      const coveredBefore = [...covered];
      const newOnes = prime.ones.filter((minterm) => !covered.has(minterm));
      for (const minterm of prime.ones) covered.add(minterm);
      built.push(prime);
      trace.push({
        kind: "choice",
        term: prime,
        coveredBefore,
        newOnes,
        remaining: ones.filter((minterm) => !covered.has(minterm)),
        formula: formulaOf(built, form),
      });
    }
    trace.push({
      kind: "done",
      term: null,
      coveredBefore: [...covered],
      newOnes: [],
      remaining: [],
      formula: formulaOf(built, form),
    });
    return trace;
  };

  const solutions = Array.from(bestMap.values()).map(makeSolution);
  const first = solutions[0];
  const greedyTerms = greedyIndices.map((index) => primes[index]);

  return {
    primes,
    terms: first.terms,
    selected: first.selected,
    formula: first.formula,
    literals: first.literals,
    exact,
    form,
    target,
    greedyFormula: formulaOf(greedyTerms, form),
    greedyLiterals: literalsOf(greedyIndices),
    greedySelected: [...greedyIndices],
    greedySteps: makeGreedySteps(),
    steps: first.steps,
    solutions,
    solutionIndex: 0,
  };
}

export function selectSolution(result: MinimizeResult, index: number): MinimizeResult {
  const safe = Math.max(0, Math.min(index, result.solutions.length - 1));
  const solution = result.solutions[safe];
  if (!solution) return result;
  return {
    ...result,
    terms: solution.terms,
    selected: solution.selected,
    formula: solution.formula,
    literals: solution.literals,
    steps: solution.steps,
    solutionIndex: safe,
  };
}

export function quineMcCluskey(n: Vars, cells: CellValue[], form: Form = "dnf"): QmAnalysis {
  const target = form === "dnf" ? 1 : 0;
  const work = workCells(cells, form);
  const ones: number[] = [];
  const included: number[] = [];
  for (let minterm = 0; minterm < 1 << n; minterm++) {
    if (work[minterm] === 1) ones.push(minterm);
    if (work[minterm] !== 0) included.push(minterm);
  }

  const result = minimize(n, cells, form);
  const primeIndexByKey = new Map<string, number>();
  result.primes.forEach((prime, index) => {
    primeIndexByKey.set(`${prime.mask}:${prime.value & prime.mask}`, index);
  });

  interface RawTerm {
    bits: string;
    mask: number;
    value: number;
    weight: number;
    used: boolean;
  }

  const allMask = (1 << n) - 1;
  const initial: RawTerm[] = included.map((minterm) => ({
    bits: bitsOf(allMask, minterm, n),
    mask: allMask,
    value: minterm,
    weight: popcount(minterm),
    used: false,
  }));

  const groupByWeight = (terms: RawTerm[]): Array<{ weight: number; terms: RawTerm[] }> => {
    const buckets = new Map<number, RawTerm[]>();
    for (const term of terms) {
      const bucket = buckets.get(term.weight);
      if (bucket) bucket.push(term);
      else buckets.set(term.weight, [term]);
    }
    return Array.from(buckets.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([weight, list]) => ({
        weight,
        terms: list.sort((a, b) => a.bits.localeCompare(b.bits) || a.mask - b.mask || a.value - b.value),
      }));
  };

  const rawRounds: Array<{ groups: Array<{ weight: number; terms: RawTerm[] }>; glues: QmGlue[] }> = [];
  let current = initial;
  while (current.length) {
    const groups = groupByWeight(current);
    const glues: QmGlue[] = [];
    const next = new Map<string, RawTerm>();
    for (const low of groups) {
      for (const high of groups) {
        if (high.weight !== low.weight + 1) continue;
        for (const a of low.terms) {
          for (const b of high.terms) {
            if (a.mask !== b.mask) continue;
            const diff = a.value ^ b.value;
            if ((diff & a.mask) !== diff || popcount(diff) !== 1) continue;
            a.used = true;
            b.used = true;
            const newMask = a.mask & ~diff;
            const newValue = a.value & newMask;
            const bits = bitsOf(newMask, newValue, n);
            glues.push({ a: a.bits, b: b.bits, result: bits });
            const key = `${newMask}:${newValue}`;
            if (!next.has(key)) {
              next.set(key, {
                bits,
                mask: newMask,
                value: newValue,
                weight: popcount(newValue),
                used: false,
              });
            }
          }
        }
      }
    }
    rawRounds.push({ groups, glues });
    if (!next.size) break;
    current = Array.from(next.values());
  }

  const rounds: QmRound[] = rawRounds.map((round, index) => ({
    index,
    groups: round.groups.map((group) => ({
      weight: group.weight,
      terms: group.terms.map((term) => {
        const covers = cubeCovers(term.mask, term.value, n);
        const termOnes = covers.filter((minterm) => work[minterm] === 1);
        return {
          bits: term.bits,
          mask: term.mask,
          value: term.value,
          weight: term.weight,
          used: term.used,
          ones: termOnes,
          primeIndex:
            term.used || !termOnes.length ? null : (primeIndexByKey.get(`${term.mask}:${term.value}`) ?? null),
        };
      }),
    })),
    glues: round.glues,
  }));

  const rows: QmCoverageRow[] = result.primes.map((prime, index) => ({
    index,
    label: `P${index + 1}`,
    bits: bitsOf(prime.mask, prime.value & prime.mask, n),
    mask: prime.mask,
    value: prime.value & prime.mask,
    term: prime.term,
    clause: prime.clause,
    literals: prime.literals,
    ones: [...prime.ones],
    essential: prime.essential,
  }));

  const columns: QmCoverageColumn[] = ones.map((minterm) => {
    const coverers = rows.filter((row) => row.ones.includes(minterm)).map((row) => row.index);
    return { minterm, coverers, essential: coverers.length === 1 };
  });
  const essentialPrimes = rows.filter((row) => row.essential).map((row) => row.index);
  const essentialColumns = columns.filter((column) => column.essential).map((column) => column.minterm);

  const rowDominance: QmDominanceEntry[] = [];
  for (let i = 0; i < rows.length; i++) {
    const keeper = rows[i];
    for (let j = 0; j < rows.length; j++) {
      if (i === j) continue;
      const removed = rows[j];
      if (!removed.ones.every((minterm) => keeper.ones.includes(minterm))) continue;
      if (keeper.literals > removed.literals) continue;
      const equal = keeper.ones.length === removed.ones.length && keeper.literals === removed.literals;
      if (equal && i > j) continue;
      rowDominance.push({ keep: keeper.index, remove: removed.index });
    }
  }

  const columnDominance: QmDominanceEntry[] = [];
  for (let i = 0; i < columns.length; i++) {
    const removed = columns[i];
    const removedSet = new Set(removed.coverers);
    for (let j = 0; j < columns.length; j++) {
      if (i === j) continue;
      const keeper = columns[j];
      if (!keeper.coverers.every((index) => removedSet.has(index))) continue;
      const equal = keeper.coverers.length === removed.coverers.length;
      if (equal && keeper.minterm > removed.minterm) continue;
      columnDominance.push({ keep: keeper.minterm, remove: removed.minterm });
    }
  }

  const factors = Array.from(
    new Set(
      columns.map((column) => {
        const labels = column.coverers.map((index) => `P${index + 1}`);
        return labels.length === 1 ? labels[0] : `(${labels.join(" ∨ ")})`;
      }),
    ),
  );
  const expression = factors.length ? factors.join(" · ") : "1";

  const forcedSet = new Set<number>();
  for (const column of columns) {
    if (column.coverers.length === 1) forcedSet.add(column.coverers[0]);
  }
  const forced = Array.from(forcedSet).sort((a, b) => a - b);
  const remainingColumns = columns.filter((column) => !column.coverers.some((index) => forcedSet.has(index)));

  const MAX_RAW_COVERS = 32_768;
  const MAX_PETRICK_COVERS = 4096;
  let truncated = false;
  let covers: number[][] = [forced];
  for (const column of remainingColumns) {
    const next = new Map<string, number[]>();
    outer: for (const cover of covers) {
      if (column.coverers.some((index) => cover.includes(index))) {
        next.set(cover.join(","), cover);
        continue;
      }
      for (const index of column.coverers) {
        const candidate = [...cover, index].sort((a, b) => a - b);
        const key = candidate.join(",");
        if (!next.has(key)) next.set(key, candidate);
        if (next.size > MAX_RAW_COVERS) {
          truncated = true;
          break outer;
        }
      }
    }
    if (truncated) break;
    const candidates = Array.from(next.values()).sort(
      (a, b) => a.length - b.length || a.join(",").localeCompare(b.join(",")),
    );
    const absorbed: number[][] = [];
    for (const candidate of candidates) {
      if (absorbed.some((kept) => kept.every((index) => candidate.includes(index)))) continue;
      absorbed.push(candidate);
      if (absorbed.length > MAX_PETRICK_COVERS) {
        truncated = true;
        break;
      }
    }
    if (truncated) break;
    covers = absorbed;
    if (!covers.length) break;
  }

  let bestTerms: number | null = null;
  let bestLiterals: number | null = null;
  let minimal: number[][] = [];
  if (!truncated) {
    for (const cover of covers) {
      const literals = cover.reduce((sum, index) => sum + (rows[index]?.literals ?? 0), 0);
      if (
        bestTerms === null ||
        cover.length < bestTerms ||
        (cover.length === bestTerms && (bestLiterals === null || literals < bestLiterals))
      ) {
        bestTerms = cover.length;
        bestLiterals = literals;
        minimal = [[...cover]];
      } else if (cover.length === bestTerms && literals === bestLiterals) {
        minimal.push([...cover]);
      }
    }
  }

  const greedyTerms = result.greedySelected.length;
  const exactTerms = result.terms.length;
  const worse = greedyTerms > exactTerms || (greedyTerms === exactTerms && result.greedyLiterals > result.literals);

  return {
    n,
    form,
    target,
    ones,
    included,
    rounds,
    primes: rows,
    columns,
    essentialPrimes,
    essentialColumns,
    dominance: { rows: rowDominance, columns: columnDominance },
    petrick: {
      expression,
      forced,
      truncated,
      coverCount: truncated ? -1 : covers.length,
      minimal,
      bestTerms,
      bestLiterals,
    },
    greedy: {
      selected: [...result.greedySelected],
      steps: result.greedySteps,
      formula: result.greedyFormula,
      literals: result.greedyLiterals,
      terms: greedyTerms,
      exactTerms,
      exactLiterals: result.literals,
      worse,
      excessTerms: Math.max(0, greedyTerms - exactTerms),
      excessLiterals: Math.max(0, result.greedyLiterals - result.literals),
    },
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
  solutions: number;
}

const previewCache = new Map<string, PresetPreview>();

export function previewPreset(preset: Preset): PresetPreview {
  const cached = previewCache.get(preset.id);
  if (cached) return cached;
  const dnf = minimize(preset.n, preset.cells, "dnf");
  const cnf = minimize(preset.n, preset.cells, "cnf");
  const preview: PresetPreview = {
    preset,
    dnf: dnf.formula,
    cnf: cnf.formula,
    ones: preset.cells.flatMap((cell, minterm) => (cell === 1 ? [minterm] : [])),
    xs: preset.cells.flatMap((cell, minterm) => (cell === "X" ? [minterm] : [])),
    terms: dnf.terms.length,
    literals: dnf.literals,
    primes: dnf.primes.length,
    solutions: dnf.solutions.length,
  };
  previewCache.set(preset.id, preview);
  return preview;
}
