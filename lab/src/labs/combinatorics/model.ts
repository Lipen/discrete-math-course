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

export function factorial(n: number): number {
  let value = 1;
  for (let i = 2; i <= n; i++) value *= i;
  return value;
}

export function binomial(n: number, k: number): number {
  if (k < 0 || k > n || n < 0) return 0;
  const pick = Math.min(k, n - k);
  let value = 1;
  for (let i = 1; i <= pick; i++) value = (value * (n - pick + i)) / i;
  return Math.round(value);
}

const stirlingMemo = new Map<string, number>();
export function stirling(n: number, k: number): number {
  if (n === 0 && k === 0) return 1;
  if (n <= 0 || k <= 0 || k > n) return 0;
  const key = `${n}:${k}`;
  const cached = stirlingMemo.get(key);
  if (cached !== undefined) return cached;
  const value = k * stirling(n - 1, k) + stirling(n - 1, k - 1);
  stirlingMemo.set(key, value);
  return value;
}

export function falling(k: number, n: number): number {
  if (n > k) return 0;
  let value = 1;
  for (let i = 0; i < n; i++) value *= k - i;
  return value;
}

const partitionAtMostMemo = new Map<string, number>();
export function partitionsAtMost(n: number, k: number): number {
  if (n === 0) return 1;
  if (n < 0 || k <= 0) return 0;
  const key = `${n}:${k}`;
  const cached = partitionAtMostMemo.get(key);
  if (cached !== undefined) return cached;
  const value = partitionsAtMost(n, k - 1) + (n >= k ? partitionsAtMost(n - k, k) : 0);
  partitionAtMostMemo.set(key, value);
  return value;
}

const partitionExactMemo = new Map<string, number>();
export function partitionsExactly(n: number, k: number): number {
  if (n === 0 && k === 0) return 1;
  if (n <= 0 || k <= 0 || n < k) return 0;
  const key = `${n}:${k}`;
  const cached = partitionExactMemo.get(key);
  if (cached !== undefined) return cached;
  let value = 0;
  const parts: number[] = [];
  const walk = (remaining: number, maxPart: number, left: number) => {
    if (left === 0) {
      if (remaining === 0) value++;
      return;
    }
    if (remaining < left) return;
    for (let part = Math.min(maxPart, remaining - (left - 1)); part >= 1; part--) {
      parts.push(part);
      walk(remaining - part, part, left - 1);
      parts.pop();
    }
  };
  walk(n, n, k);
  partitionExactMemo.set(key, value);
  return value;
}

export function countCase(balls: BallKind, boxes: BoxKind, restriction: Restriction, n: number, k: number): number {
  if (n < 0 || k < 0) return 0;
  if (balls === "labeled" && boxes === "labeled") {
    if (restriction === "any") return k ** n;
    if (restriction === "surjective") return factorial(k) * stirling(n, k);
    return falling(k, n);
  }
  if (balls === "unlabeled" && boxes === "labeled") {
    if (restriction === "any") return binomial(n + k - 1, n);
    if (restriction === "surjective") return n >= k ? binomial(n - 1, k - 1) : 0;
    return binomial(k, n);
  }
  if (balls === "labeled" && boxes === "unlabeled") {
    if (restriction === "any") {
      let total = 0;
      for (let j = 0; j <= Math.min(k, n); j++) total += stirling(n, j);
      return total;
    }
    if (restriction === "surjective") return stirling(n, k);
    return n <= k ? 1 : 0;
  }
  if (restriction === "any") return partitionsAtMost(n, k);
  if (restriction === "surjective") return partitionsExactly(n, k);
  return n <= k ? 1 : 0;
}

function genLabeledLabeled(n: number, k: number, restriction: Restriction, limit: number): Config[] {
  const total = countCase("labeled", "labeled", restriction, n, k);
  if (total === 0) return [];
  const out: Config[] = [];
  const assignment = new Array<number>(n).fill(0);
  const visit = (ball: number) => {
    if (out.length >= limit) return;
    if (ball === n) {
      const counts = new Array<number>(k).fill(0);
      const boxes: number[][] = Array.from({ length: k }, () => []);
      for (let i = 0; i < n; i++) {
        counts[assignment[i]]++;
        boxes[assignment[i]].push(i + 1);
      }
      if (restriction === "surjective" && counts.some((count) => count === 0)) return;
      if (restriction === "injective" && counts.some((count) => count > 1)) return;
      out.push({ boxes, counts });
      return;
    }
    for (let box = 0; box < k; box++) {
      assignment[ball] = box;
      visit(ball + 1);
      if (out.length >= limit) return;
    }
  };
  visit(0);
  return out;
}

function genUnlabeledLabeled(n: number, k: number, restriction: Restriction, limit: number): Config[] {
  const total = countCase("unlabeled", "labeled", restriction, n, k);
  if (total === 0) return [];
  const out: Config[] = [];
  const counts = new Array<number>(k).fill(0);
  const visit = (box: number, remaining: number) => {
    if (out.length >= limit) return;
    if (box === k - 1) {
      counts[box] = remaining;
      if (restriction === "surjective" && counts.some((count) => count === 0)) return;
      if (restriction === "injective" && counts.some((count) => count > 1)) return;
      out.push({ boxes: [], counts: counts.slice() });
      return;
    }
    for (let value = 0; value <= remaining; value++) {
      counts[box] = value;
      visit(box + 1, remaining - value);
      if (out.length >= limit) return;
    }
  };
  visit(0, n);
  return out;
}

function genLabeledUnlabeled(n: number, k: number, restriction: Restriction, limit: number): Config[] {
  const total = countCase("labeled", "unlabeled", restriction, n, k);
  if (total === 0) return [];
  const out: Config[] = [];
  const blockOf = new Array<number>(n).fill(0);
  const visit = (ball: number, maxBlock: number) => {
    if (out.length >= limit) return;
    if (ball === n) {
      const blocks = maxBlock + 1;
      if (restriction === "surjective" && blocks !== k) return;
      if (restriction === "injective" && blocks !== n) return;
      if (restriction === "any" && blocks > k) return;
      const boxes: number[][] = Array.from({ length: blocks }, () => []);
      for (let i = 0; i < n; i++) boxes[blockOf[i]].push(i + 1);
      out.push({ boxes, counts: boxes.map((box) => box.length) });
      return;
    }
    for (let block = 0; block <= maxBlock + 1; block++) {
      if (block > k - 1) continue;
      blockOf[ball] = block;
      visit(ball + 1, Math.max(maxBlock, block));
      if (out.length >= limit) return;
    }
  };
  blockOf[0] = 0;
  if (n === 0) return [{ boxes: [], counts: [] }];
  visit(1, 0);
  return out;
}

function genUnlabeledUnlabeled(n: number, k: number, restriction: Restriction, limit: number): Config[] {
  const total = countCase("unlabeled", "unlabeled", restriction, n, k);
  if (total === 0) return [];
  if (restriction === "injective") {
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
  const total = countCase(balls, boxes, restriction, n, k);
  if (total === 0) return { configs: [], total, truncated: false };
  const configs =
    balls === "labeled" && boxes === "labeled"
      ? genLabeledLabeled(n, k, restriction, limit)
      : balls === "unlabeled" && boxes === "labeled"
        ? genUnlabeledLabeled(n, k, restriction, limit)
        : balls === "labeled" && boxes === "unlabeled"
          ? genLabeledUnlabeled(n, k, restriction, limit)
          : genUnlabeledUnlabeled(n, k, restriction, limit);
  return { configs, total, truncated: configs.length < total };
}
