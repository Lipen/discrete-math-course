/* The twelvefold way: functions from balls to boxes, with restrictions, counts and witnesses. */

export type BallKind = "labeled" | "unlabeled";
export type BoxKind = "labeled" | "unlabeled";
export type Restriction = "any" | "surjective" | "injective";

export interface CaseRow {
  balls: BallKind;
  boxes: BoxKind;
  label: string;
}

export interface TwelvefoldCase {
  id: string;
  balls: BallKind;
  boxes: BoxKind;
  restriction: Restriction;
  title: string;
  formula: string;
  why: string;
}

export interface Config {
  boxes: number[][];
  counts: number[];
}

export interface ConfigPage {
  configs: Config[];
  total: number;
  truncated: boolean;
}

export const LIMITS = {
  minN: 1,
  maxN: 9,
  minK: 1,
  maxK: 7,
  configCap: 120,
} as const;

export const CONFIG_CAP = LIMITS.configCap;

export interface WitnessSize {
  n: number;
  k: number;
  label: string;
}

export const WITNESS_SIZES: WitnessSize[] = [
  { n: 9, k: 7, label: "предельные n и k" },
  { n: 8, k: 5, label: "выше прежних границ" },
  { n: 9, k: 2, label: "много шаров, мало ящиков" },
];

export interface SizeValidation {
  ok: boolean;
  errors: string[];
}

export interface LargeWitness {
  n: number;
  k: number;
  total: bigint;
  shown: number;
  capped: boolean;
  impossible: string | null;
}

export const RESTRICTIONS: Array<{ id: Restriction; label: string; short: string }> = [
  { id: "any", label: "без ограничений", short: "любая функция" },
  { id: "surjective", label: "каждый ящик не пуст", short: "сюръекция" },
  { id: "injective", label: "не более одного шара", short: "инъекция" },
];

export const CASE_ROWS: CaseRow[] = [
  { balls: "labeled", boxes: "labeled", label: "Шары различимы · ящики различимы" },
  { balls: "unlabeled", boxes: "labeled", label: "Шары неразличимы · ящики различимы" },
  { balls: "labeled", boxes: "unlabeled", label: "Шары различимы · ящики неразличимы" },
  { balls: "unlabeled", boxes: "unlabeled", label: "Шары неразличимы · ящики неразличимы" },
];

const CASE_META: Record<string, { title: string; formula: string; why: string }> = {
  "labeled-labeled-any": {
    title: "Функции между различимыми множествами",
    formula: "k^n",
    why: "Каждый из n различимых шаров независимо выбирает один из k различимых ящиков.",
  },
  "labeled-labeled-surjective": {
    title: "Сюръекции: каждый ящик занят",
    formula: "k!\\,S(n,k)",
    why: "Разбиваем n различимых шаров на k непустых неупорядоченных блоков (S(n,k)), затем расставляем блоки по k различимым ящикам (k!).",
  },
  "labeled-labeled-injective": {
    title: "Инъекции: не более одного шара в ящике",
    formula: "k^{\\underline{n}} = \\frac{k!}{(k-n)!}",
    why: "Шары назначаются в разные ящики: первый выбирает k ящиков, второй k−1, ...; при n > k мест не хватает.",
  },
  "unlabeled-labeled-any": {
    title: "Слабые композиции n по k ящикам",
    formula: "\\binom{n+k-1}{n}",
    why: "Шары неразличимы, важны только количества в k различимых ящиках: звёзды и перегородки дают C(n+k−1, n).",
  },
  "unlabeled-labeled-surjective": {
    title: "Положительные композиции n на k частей",
    formula: "\\binom{n-1}{k-1}",
    why: "Каждый из k различимых ящиков получает минимум один шар; после вычитания единицы остаётся C(n−1, k−1) слабых композиций.",
  },
  "unlabeled-labeled-injective": {
    title: "Выбор занятых ящиков",
    formula: "\\binom{k}{n}",
    why: "Шары неразличимы, в каждом ящике не больше одного шара: выбираем n ящиков из k.",
  },
  "labeled-unlabeled-any": {
    title: "Разбиения множества на не более чем k блоков",
    formula: "\\sum_{j=0}^{k} S(n,j)",
    why: "Ящики неразличимы и могут пустовать: разбиваем множество шаров на j непустых блоков и суммируем по j ≤ k.",
  },
  "labeled-unlabeled-surjective": {
    title: "Разбиения множества на k блоков",
    formula: "S(n,k)",
    why: "Все k неразличимых ящиков заняты: это разбиение n различимых шаров ровно на k непустых блоков (число Стирлинга второго рода).",
  },
  "labeled-unlabeled-injective": {
    title: "Разбиение на одноэлементные блоки",
    formula: "1\\quad(n\\le k)",
    why: "Если шаров больше, чем ящиков, инъекции нет. Иначе каждый шар лежит в отдельном неразличимом ящике, и разбиение единственно.",
  },
  "unlabeled-unlabeled-any": {
    title: "Разбиения числа n на не более чем k частей",
    formula: "p_{\\le k}(n)",
    why: "Шары и ящики неразличимы: состояние задаётся невозрастающей последовательностью размеров непустых ящиков - разбиением n на ≤ k частей.",
  },
  "unlabeled-unlabeled-surjective": {
    title: "Разбиения числа n на ровно k частей",
    formula: "p_k(n)",
    why: "Все k неразличимых ящиков заняты: это разбиение n ровно на k положительных частей.",
  },
  "unlabeled-unlabeled-injective": {
    title: "Все ящики по одному шару",
    formula: "1\\quad(n\\le k)",
    why: "Не более одного шара в ящике и неразличимые ящики: при n ≤ k есть ровно одно разбиение на n единичных частей; при n > k - ни одного.",
  },
};

export const TWELVE_CASES: TwelvefoldCase[] = CASE_ROWS.flatMap((row) =>
  RESTRICTIONS.map((restriction) => {
    const id = `${row.balls}-${row.boxes}-${restriction.id}`;
    const meta = CASE_META[id];
    return {
      id,
      balls: row.balls,
      boxes: row.boxes,
      restriction: restriction.id,
      title: meta.title,
      formula: meta.formula,
      why: meta.why,
    };
  }),
);

export function caseById(id: string): TwelvefoldCase {
  return TWELVE_CASES.find((item) => item.id === id) ?? TWELVE_CASES[0];
}

export function caseId(balls: BallKind, boxes: BoxKind, restriction: Restriction): string {
  return `${balls}-${boxes}-${restriction}`;
}

export function validateSize(n: number, k: number): SizeValidation {
  const errors: string[] = [];
  if (!Number.isInteger(n) || n < LIMITS.minN || n > LIMITS.maxN) {
    errors.push(`n должно быть целым от ${LIMITS.minN} до ${LIMITS.maxN}`);
  }
  if (!Number.isInteger(k) || k < LIMITS.minK || k > LIMITS.maxK) {
    errors.push(`k должно быть целым от ${LIMITS.minK} до ${LIMITS.maxK}`);
  }
  return { ok: errors.length === 0, errors };
}

export function impossibleReason(restriction: Restriction, n: number, k: number): string | null {
  if (n < 0 || k < 0) return "число шаров и ящиков не может быть отрицательным";
  if (restriction === "surjective" && n < k) {
    return `сюръекция невозможна: шаров меньше, чем ящиков (n = ${n} < k = ${k})`;
  }
  if (restriction === "injective" && n > k) {
    return `инъекция невозможна: шаров больше, чем ящиков (n = ${n} > k = ${k})`;
  }
  return null;
}

export function pluralRu(value: number | bigint, one: string, few: string, many: string): string {
  let mod10: number;
  let mod100: number;
  if (typeof value === "bigint") {
    const magnitude = value < 0n ? -value : value;
    mod10 = Number(magnitude % 10n);
    mod100 = Number(magnitude % 100n);
  } else {
    const magnitude = Number.isFinite(value) ? Math.abs(Math.trunc(value)) : 0;
    mod10 = magnitude % 10;
    mod100 = magnitude % 100;
  }
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

export function formatCount(value: number | bigint): string {
  const negative = typeof value === "bigint" ? value < 0n : value < 0;
  const magnitude =
    typeof value === "bigint" ? (negative ? -value : value).toString() : String(Math.abs(Math.trunc(value)));
  const grouped = magnitude.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return negative ? `−${grouped}` : grouped;
}

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

export function safeNumber(value: bigint): number {
  if (value > MAX_SAFE_BIGINT || value < -MAX_SAFE_BIGINT) return Number.POSITIVE_INFINITY;
  return Number(value);
}

export function factorialBig(n: number): bigint {
  if (!Number.isInteger(n) || n < 0) return 0n;
  let value = 1n;
  for (let i = 2; i <= n; i++) value *= BigInt(i);
  return value;
}

export function factorial(n: number): number {
  return safeNumber(factorialBig(n));
}

export function binomialBig(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) return 0n;
  const pick = Math.min(k, n - k);
  let value = 1n;
  for (let i = 1; i <= pick; i++) value = (value * BigInt(n - pick + i)) / BigInt(i);
  return value;
}

export function binomial(n: number, k: number): number {
  return safeNumber(binomialBig(n, k));
}

const stirlingRows = new Map<number, bigint[]>();

function stirlingRow(n: number): bigint[] {
  const cached = stirlingRows.get(n);
  if (cached) return cached;
  let row: bigint[] = n < 0 ? [] : [1n];
  if (n >= 0) {
    for (let i = 1; i <= n; i++) {
      const next = new Array<bigint>(i + 1).fill(0n);
      for (let j = 1; j <= i; j++) {
        next[j] = BigInt(j) * (row[j] ?? 0n) + (row[j - 1] ?? 0n);
      }
      row = next;
    }
  }
  stirlingRows.set(n, row);
  return row;
}

export function stirlingBig(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0) return 0n;
  return stirlingRow(n)[k] ?? 0n;
}

export function stirling(n: number, k: number): number {
  return safeNumber(stirlingBig(n, k));
}

export function fallingBig(k: number, n: number): bigint {
  if (!Number.isInteger(k) || !Number.isInteger(n) || k < 0 || n < 0 || n > k) return 0n;
  let value = 1n;
  for (let i = 0; i < n; i++) value *= BigInt(k - i);
  return value;
}

export function falling(k: number, n: number): number {
  return safeNumber(fallingBig(k, n));
}

function partitionsAtMostBigUnchecked(n: number, k: number): bigint {
  const dp = new Array<bigint>(n + 1).fill(0n);
  dp[0] = 1n;
  const maxPart = Math.min(k, n);
  for (let part = 1; part <= maxPart; part++) {
    for (let sum = part; sum <= n; sum++) dp[sum] += dp[sum - part];
  }
  return dp[n];
}

export function partitionsAtMostBig(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k)) return 0n;
  if (n === 0) return 1n;
  if (n < 0 || k <= 0) return 0n;
  return partitionsAtMostBigUnchecked(n, k);
}

export function partitionsAtMost(n: number, k: number): number {
  return safeNumber(partitionsAtMostBig(n, k));
}

export function partitionsExactlyBig(n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k)) return 0n;
  if (n === 0 && k === 0) return 1n;
  if (n <= 0 || k <= 0 || n < k) return 0n;
  return partitionsAtMostBigUnchecked(n - k, k);
}

export function partitionsExactly(n: number, k: number): number {
  return safeNumber(partitionsExactlyBig(n, k));
}

export function countCaseBig(balls: BallKind, boxes: BoxKind, restriction: Restriction, n: number, k: number): bigint {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0) return 0n;
  if (balls === "labeled" && boxes === "labeled") {
    if (restriction === "any") return BigInt(k) ** BigInt(n);
    if (restriction === "surjective") return factorialBig(k) * stirlingBig(n, k);
    return fallingBig(k, n);
  }
  if (balls === "unlabeled" && boxes === "labeled") {
    if (restriction === "any") return binomialBig(n + k - 1, n);
    if (restriction === "surjective") return n >= k ? binomialBig(n - 1, k - 1) : 0n;
    return binomialBig(k, n);
  }
  if (balls === "labeled" && boxes === "unlabeled") {
    if (restriction === "any") {
      const row = stirlingRow(n);
      let total = 0n;
      for (let j = 0; j <= Math.min(k, n); j++) total += row[j] ?? 0n;
      return total;
    }
    if (restriction === "surjective") return stirlingBig(n, k);
    return n <= k ? 1n : 0n;
  }
  if (restriction === "any") return partitionsAtMostBig(n, k);
  if (restriction === "surjective") return partitionsExactlyBig(n, k);
  return n <= k ? 1n : 0n;
}

export function countCase(balls: BallKind, boxes: BoxKind, restriction: Restriction, n: number, k: number): number {
  return safeNumber(countCaseBig(balls, boxes, restriction, n, k));
}

export function witnessFor(
  balls: BallKind,
  boxes: BoxKind,
  restriction: Restriction,
  n: number,
  k: number,
  cap: number = CONFIG_CAP,
): LargeWitness {
  const safeCap = Number.isFinite(cap) ? Math.max(0, Math.floor(cap)) : 0;
  const total = countCaseBig(balls, boxes, restriction, n, k);
  const capped = total > BigInt(safeCap);
  return {
    n,
    k,
    total,
    shown: capped ? safeCap : Number(total),
    capped,
    impossible: impossibleReason(restriction, n, k),
  };
}

function genLabeledLabeled(n: number, k: number, restriction: Restriction, limit: number): Config[] {
  const total = countCaseBig("labeled", "labeled", restriction, n, k);
  if (total === 0n) return [];
  if (n === 0) {
    const counts = new Array<number>(k).fill(0);
    if (restriction === "surjective" && counts.some((count) => count === 0)) return [];
    if (restriction === "injective" && counts.some((count) => count > 1)) return [];
    if (limit <= 0) return [];
    return [{ boxes: Array.from({ length: k }, () => []), counts }];
  }
  const out: Config[] = [];
  const assignment = new Array<number>(n).fill(0);
  const counts = new Array<number>(k).fill(0);
  const visit = (ball: number, occupied: number) => {
    if (out.length >= limit) return;
    if (restriction === "surjective" && n - ball < k - occupied) return;
    if (ball === n) {
      if (restriction === "surjective" && occupied < k) return;
      const boxes: number[][] = Array.from({ length: k }, () => []);
      for (let i = 0; i < n; i++) boxes[assignment[i]].push(i + 1);
      out.push({ boxes, counts: counts.slice() });
      return;
    }
    for (let box = 0; box < k; box++) {
      if (restriction === "injective" && counts[box] > 0) continue;
      assignment[ball] = box;
      const wasEmpty = counts[box] === 0;
      counts[box]++;
      visit(ball + 1, occupied + (wasEmpty ? 1 : 0));
      counts[box]--;
      if (out.length >= limit) return;
    }
  };
  visit(0, 0);
  return out;
}

function genUnlabeledLabeled(n: number, k: number, restriction: Restriction, limit: number): Config[] {
  const total = countCaseBig("unlabeled", "labeled", restriction, n, k);
  if (total === 0n) return [];
  if (k === 0) return limit > 0 ? [{ boxes: [], counts: [] }] : [];
  const out: Config[] = [];
  const counts = new Array<number>(k).fill(0);
  const visit = (box: number, remaining: number) => {
    if (out.length >= limit) return;
    const boxesLeft = k - box - 1;
    if (restriction === "surjective" && remaining < boxesLeft + 1) return;
    if (box === k - 1) {
      if (restriction === "surjective" && remaining < 1) return;
      if (restriction === "injective" && remaining > 1) return;
      counts[box] = remaining;
      out.push({ boxes: [], counts: counts.slice() });
      return;
    }
    const min = restriction === "surjective" ? 1 : 0;
    const max =
      restriction === "injective" ? Math.min(1, remaining) : remaining - (restriction === "surjective" ? boxesLeft : 0);
    for (let value = min; value <= max; value++) {
      counts[box] = value;
      visit(box + 1, remaining - value);
      if (out.length >= limit) return;
    }
  };
  visit(0, n);
  return out;
}

function genLabeledUnlabeled(n: number, k: number, restriction: Restriction, limit: number): Config[] {
  const total = countCaseBig("labeled", "unlabeled", restriction, n, k);
  if (total === 0n) return [];
  if (n === 0) return limit > 0 ? [{ boxes: [], counts: [] }] : [];
  if (restriction === "injective") {
    if (n > k || limit <= 0) return [];
    const boxes = Array.from({ length: n }, (_, index) => [index + 1]);
    return [{ boxes, counts: boxes.map((box) => box.length) }];
  }
  const out: Config[] = [];
  const blockOf = new Array<number>(n).fill(0);
  const visit = (ball: number, blocks: number) => {
    if (out.length >= limit) return;
    if (restriction === "surjective") {
      const need = k - blocks;
      if (need < 0 || n - ball < need) return;
    } else if (blocks > k) {
      return;
    }
    if (ball === n) {
      if (restriction === "surjective" && blocks !== k) return;
      if (restriction === "any" && blocks > k) return;
      const boxes: number[][] = Array.from({ length: blocks }, () => []);
      for (let i = 0; i < n; i++) boxes[blockOf[i]].push(i + 1);
      out.push({ boxes, counts: boxes.map((box) => box.length) });
      return;
    }
    const maxBlock = Math.min(blocks, k - 1);
    for (let block = 0; block <= maxBlock; block++) {
      blockOf[ball] = block;
      visit(ball + 1, block === blocks ? blocks + 1 : blocks);
      if (out.length >= limit) return;
    }
  };
  blockOf[0] = 0;
  visit(1, 1);
  return out;
}

function genUnlabeledUnlabeled(n: number, k: number, restriction: Restriction, limit: number): Config[] {
  const total = countCaseBig("unlabeled", "unlabeled", restriction, n, k);
  if (total === 0n) return [];
  if (restriction === "injective") {
    if (limit <= 0) return [];
    return [{ boxes: [], counts: new Array<number>(n).fill(1) }];
  }
  const out: Config[] = [];
  const parts: number[] = [];
  const visit = (remaining: number, maxPart: number) => {
    if (out.length >= limit) return;
    if (remaining === 0) {
      if (restriction === "surjective" && parts.length !== k) return;
      if (restriction === "any" && parts.length > k) return;
      out.push({ boxes: [], counts: parts.slice() });
      return;
    }
    if (parts.length >= k) return;
    for (let part = Math.min(maxPart, remaining); part >= 1; part--) {
      parts.push(part);
      visit(remaining - part, part);
      parts.pop();
      if (out.length >= limit) return;
    }
  };
  visit(n, n);
  return out;
}

export function generateConfigs(
  balls: BallKind,
  boxes: BoxKind,
  restriction: Restriction,
  n: number,
  k: number,
  limit = 12,
): ConfigPage {
  const totalBig = countCaseBig(balls, boxes, restriction, n, k);
  if (totalBig === 0n) return { configs: [], total: 0, truncated: false };
  const total = safeNumber(totalBig);
  const safeLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0;
  const configs =
    balls === "labeled" && boxes === "labeled"
      ? genLabeledLabeled(n, k, restriction, safeLimit)
      : balls === "unlabeled" && boxes === "labeled"
        ? genUnlabeledLabeled(n, k, restriction, safeLimit)
        : balls === "labeled" && boxes === "unlabeled"
          ? genLabeledUnlabeled(n, k, restriction, safeLimit)
          : genUnlabeledUnlabeled(n, k, restriction, safeLimit);
  return { configs, total, truncated: configs.length < total };
}
