/* The twelvefold way: functions from balls to boxes, with restrictions, counts and witnesses. */

import {
  binomialBig,
  factorialBig,
  fallingBig,
  partitionsAtMostBig,
  partitionsExactlyBig,
  safeNumber,
  stirlingBig,
  stirlingRow,
} from "../../domain/counting";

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

export interface SizeValidation {
  ok: boolean;
  errors: string[];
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
    why: "Каждый из $n$ различимых шаров независимо выбирает один из $k$ различимых ящиков. Получается $k^n$ функций.",
  },
  "labeled-labeled-surjective": {
    title: "Сюръекции: каждый ящик занят",
    formula: "k!\\,S(n,k)",
    why: "Разбиваем $n$ различимых шаров на $k$ непустых неупорядоченных блоков ($S(n,k)$), затем расставляем блоки по $k$ различимым ящикам ($k!$).",
  },
  "labeled-labeled-injective": {
    title: "Инъекции: не более одного шара в ящике",
    formula: "k^{\\underline{n}} = \\frac{k!}{(k-n)!}",
    why: "Шары назначаются в разные ящики: первый выбирает $k$ ящиков, второй $k-1$, и так далее; при $n > k$ мест не хватает.",
  },
  "unlabeled-labeled-any": {
    title: "Слабые композиции $n$ по $k$ ящикам",
    formula: "\\binom{n+k-1}{n}",
    why: "Шары неразличимы, важны только количества в $k$ различимых ящиках: звёзды и перегородки дают $\\binom{n+k-1}{n}$.",
  },
  "unlabeled-labeled-surjective": {
    title: "Положительные композиции $n$ на $k$ частей",
    formula: "\\binom{n-1}{k-1}",
    why: "Каждый из $k$ различимых ящиков получает минимум один шар; после вычитания единицы остаётся $\\binom{n-1}{k-1}$ слабых композиций.",
  },
  "unlabeled-labeled-injective": {
    title: "Выбор занятых ящиков",
    formula: "\\binom{k}{n}",
    why: "Шары неразличимы, в каждом ящике не больше одного шара: выбираем $n$ ящиков из $k$.",
  },
  "labeled-unlabeled-any": {
    title: "Разбиения множества на не более чем $k$ блоков",
    formula: "\\sum_{j=0}^{k} S(n,j)",
    why: "Ящики неразличимы и могут пустовать: разбиваем множество шаров на $j$ непустых блоков и суммируем по $j \\le k$.",
  },
  "labeled-unlabeled-surjective": {
    title: "Разбиения множества на $k$ блоков",
    formula: "S(n,k)",
    why: "Все $k$ неразличимых ящиков заняты: это разбиение $n$ различимых шаров ровно на $k$ непустых блоков — число Стирлинга второго рода $S(n,k)$.",
  },
  "labeled-unlabeled-injective": {
    title: "Разбиение на одноэлементные блоки",
    formula: "1\\quad(n\\le k)",
    why: "Если шаров больше, чем ящиков, инъекции нет. Иначе каждый шар лежит в отдельном неразличимом ящике, и разбиение единственно.",
  },
  "unlabeled-unlabeled-any": {
    title: "Разбиения числа $n$ на не более чем $k$ частей",
    formula: "p_{\\le k}(n)",
    why: "Шары и ящики неразличимы: состояние задаётся невозрастающей последовательностью размеров непустых ящиков — разбиением $n$ на не более чем $k$ частей.",
  },
  "unlabeled-unlabeled-surjective": {
    title: "Разбиения числа $n$ на ровно $k$ частей",
    formula: "p_k(n)",
    why: "Все $k$ неразличимых ящиков заняты: это разбиение $n$ ровно на $k$ положительных частей.",
  },
  "unlabeled-unlabeled-injective": {
    title: "Все ящики по одному шару",
    formula: "1\\quad(n\\le k)",
    why: "Не более одного шара в ящике и неразличимые ящики: при $n \\le k$ есть ровно одно разбиение на $n$ единичных частей; при $n > k$ — ни одного.",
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

export function orbitSizeBig(balls: BallKind, boxes: BoxKind, n: number, k: number, config: Config): bigint {
  if (balls === "labeled" && boxes === "labeled") return 1n;
  if (balls === "unlabeled" && boxes === "labeled") {
    let denominator = 1n;
    for (const count of config.counts) denominator *= factorialBig(count);
    return denominator === 0n ? 0n : factorialBig(n) / denominator;
  }
  if (balls === "labeled" && boxes === "unlabeled") {
    return fallingBig(k, config.boxes.length);
  }
  const parts = config.counts.filter((count) => count > 0);
  const blocks = parts.length;
  let factorialParts = 1n;
  const multiplicities = new Map<number, number>();
  for (const part of parts) {
    factorialParts *= factorialBig(part);
    multiplicities.set(part, (multiplicities.get(part) ?? 0) + 1);
  }
  let symmetry = 1n;
  for (const multiplicity of multiplicities.values()) symmetry *= factorialBig(multiplicity);
  if (factorialParts === 0n || symmetry === 0n) return 0n;
  return (factorialBig(n) / factorialParts) * (fallingBig(k, blocks) / symmetry);
}
