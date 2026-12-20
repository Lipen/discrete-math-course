/* Natural deduction domain: Fitch proof data, rule validation and analysis. */

import * as Logic from "../../domain/logic";

export interface Exercise {
  title: string;
  premises: string[];
  goal: string;
}

export interface Rule {
  id: string;
  label: string;
}

export interface Line {
  ast: Logic.PropAst | null;
  formula: string;
  rule: string;
  refs: number[];
  refsRaw?: string;
  refsError?: string;
  depth: number;
  lemmaTitle?: string;
}

export interface Candidate {
  ast?: Logic.PropAst | null;
  formula: string;
  rule: string;
  refs?: number[];
  depth: number;
}

export interface Source {
  line: Line;
  ast: Logic.PropAst;
}

export type StepStatus = "ok" | "warning" | "error";

export interface Validity {
  status: StepStatus;
  ok: boolean;
  warning?: string;
  error?: string;
  ast: Logic.PropAst | null;
}

export interface CountermodelEntry {
  number: number;
  formula: string;
  ast: Logic.PropAst;
  value: boolean;
}

export interface Countermodel {
  vars: string[];
  env: Logic.PropEnv;
  citations: CountermodelEntry[];
  conclusion: { formula: string; ast: Logic.PropAst; value: boolean };
}

export interface SemanticCheck {
  kind: "countermodels" | "entails" | "unavailable";
  vars: string[];
  checked: number;
  totalCountermodels: number;
  countermodels: Countermodel[];
  reason?: string;
}

export interface ScopeContext {
  premises: number[];
  assumptions: number[];
}

export interface RefRange {
  start: number;
  end: number;
}

export interface Draft {
  ast: Logic.PropAst | null;
  formula: string;
  rule: string;
  refs: number[];
  refsRaw?: string;
  refsError?: string;
  depth: number;
  title: string;
}

export type ComposerMode = "add" | "edit" | "subproof" | "close";

export interface ComposerOptions {
  at: number;
  depth: number;
  formula?: string;
  rule?: string;
  refsText?: string;
  title?: string;
  index?: number;
}

export interface ComposerState extends ComposerOptions {
  mode: ComposerMode;
  key: number;
  formula: string;
  rule: string;
  refsText: string;
}

export const exercises: Exercise[] = [
  { title: "modus ponens", premises: ["A → B", "A"], goal: "B" },
  { title: "конъюнкция", premises: ["A ∧ B"], goal: "B ∧ A" },
  { title: "тождество", premises: [], goal: "A → A" },
  { title: "modus tollens", premises: ["A → B", "¬B"], goal: "¬A" },
  { title: "дизъюнкция", premises: ["A"], goal: "A ∨ B" },
  { title: "цепочка", premises: ["A → B", "B → C"], goal: "A → C" },
  { title: "RAA", premises: ["¬A → B", "¬A → ¬B"], goal: "A" },
  { title: "эквивалентность", premises: ["A ↔ B", "A"], goal: "B" },
  { title: "взрыв", premises: ["A", "¬A"], goal: "B" },
  { title: "контрапозиция", premises: ["A → B"], goal: "¬B → ¬A" },
  { title: "закон непротиворечия", premises: [], goal: "¬(A ∧ ¬A)" },
  { title: "разбор случаев", premises: ["P ∨ Q"], goal: "Q ∨ P" },
  { title: "введение эквивалентности", premises: ["A → B", "B → A"], goal: "A ↔ B" },
];

export const rules: Rule[] = [
  { id: "assumption", label: "допущение" },
  { id: "reiterate", label: "повтор" },
  { id: "andi", label: "∧I" },
  { id: "ande", label: "∧E" },
  { id: "ori", label: "∨I" },
  { id: "orE", label: "∨E" },
  { id: "implE", label: "→E" },
  { id: "implI", label: "→I" },
  { id: "notE", label: "¬E" },
  { id: "notI", label: "¬I" },
  { id: "botE", label: "⊥E" },
  { id: "iffI", label: "↔I" },
  { id: "iffE", label: "↔E" },
  // The course calls this classical rule IP (indirect proof / косвенное доказательство);
  // RAA is ambiguous across textbooks, so the old id is kept without the RAA label.
  { id: "raa", label: "IP" },
];

export const ruleById = new Map(rules.map((rule): [string, Rule] => [rule.id, rule]));

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function refsLabel(refs: number[]): string {
  if (!refs.length) return "·";
  const parts: string[] = [];
  let start = refs[0];
  let prev = refs[0];
  for (let i = 1; i < refs.length; i++) {
    const value = refs[i];
    if (value === prev + 1) {
      prev = value;
      continue;
    }
    parts.push(start === prev ? String(start) : start + "-" + prev);
    start = prev = value;
  }
  parts.push(start === prev ? String(start) : start + "-" + prev);
  return parts.join(", ");
}

export function parseRefs(text: string): number[] {
  const out: number[] = [];
  for (const token of String(text || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)) {
    if (token.includes("-")) {
      const [a, b] = token.split("-").map(Number);
      if (!Number.isInteger(a) || !Number.isInteger(b) || a > b || a < 1)
        throw new Error("Плохой диапазон ссылок: " + token);
      for (let i = a; i <= b; i++) out.push(i);
    } else {
      const value = Number(token);
      if (!Number.isInteger(value) || value < 1) throw new Error("Плохая ссылка: " + token);
      out.push(value);
    }
  }
  return out;
}

function contiguous(refs: number[]): boolean {
  for (let i = 1; i < refs.length; i++) if (refs[i] !== refs[i - 1] + 1) return false;
  return true;
}

export class StepError extends Error {
  readonly kind: "warning";

  constructor(kind: "warning", message: string) {
    super(message);
    this.kind = kind;
  }
}

function stepWarn(message: string): never {
  throw new StepError("warning", message);
}

function activeBefore(lines: Line[], end: number): { line: Line; number: number }[] {
  let active: { line: Line; number: number }[] = [];
  for (let i = 0; i < end; i++) {
    const line = lines[i];
    const number = i + 1;
    if (line.rule === "assumption") {
      active = active.filter((item) => item.line.depth < line.depth);
    } else {
      active = active.filter((item) => item.line.depth <= line.depth);
    }
    active.push({ line, number });
  }
  return active;
}

export function validate(candidate: Candidate, previous: Line[]): { ast: Logic.PropAst } {
  const ast = candidate.ast || Logic.parse(candidate.formula);
  const depth = Number(candidate.depth);
  const refs = candidate.refs || [];
  const ruleName = ruleById.get(candidate.rule)?.label || candidate.rule;
  function source(number: number): Source {
    if (!Number.isInteger(number) || number < 1 || number > previous.length)
      throw new Error("Ссылка на несуществующую строку" + (Number.isInteger(number) ? " " + number : "") + ".");
    const line = previous[number - 1];
    if (!line.ast) stepWarn("Ссылка на строку " + number + " без разобранной формулы.");
    return { line, ast: line.ast };
  }
  const active = activeBefore(previous, previous.length);
  const scope = new Set(active.filter((item) => item.line.depth <= depth).map((item) => item.number));
  function inaccessibleError(number: number, sourceLine: Source): never {
    const lineDepth = sourceLine.line.depth;
    let closed = false;
    for (let i = number; i < previous.length; i++) {
      if (previous[i].depth < lineDepth) {
        closed = true;
        break;
      }
    }
    if (closed) throw new Error("Ссылка на строку " + number + ": подвывод, содержащий эту строку, уже закрыт.");
    if (depth < lineDepth)
      throw new Error(
        "Ссылка на строку " +
          number +
          ": строка находится в подвыводе глубины " +
          lineDepth +
          ", а текущая строка на глубине " +
          depth +
          " — на неё можно ссылаться только изнутри этого подвывода.",
      );
    throw new Error(
      "Ссылка на строку " + number + " вне области видимости: строка не входит в открытый подвывод текущей строки.",
    );
  }
  function accessible(number: number): Source {
    const sourceLine = source(number);
    if (!scope.has(number)) inaccessibleError(number, sourceLine);
    return sourceLine;
  }
  function needAccessible(count: number): Source[] {
    if (refs.length === 0) stepWarn("Ссылки не указаны: нужно " + count + ".");
    if (refs.length !== count) stepWarn("Нужно ссылок: " + count + ", указано " + refs.length + ".");
    return refs.map((number) => accessible(number));
  }
  function hasOpenAssumption(targetDepth: number): boolean {
    for (let i = previous.length - 1; i >= 0; i--) {
      if (previous[i].depth < targetDepth) return false;
      if (previous[i].depth === targetDepth && previous[i].rule === "assumption") return true;
    }
    return false;
  }
  if (depth > 0) {
    if (candidate.rule === "assumption") {
      // A new assumption at the same depth starts a sibling subproof (used by ∨E and ↔I).
      if (depth > 1 && !hasOpenAssumption(depth - 1)) throw new Error("Сначала откройте внешний подвывод.");
    } else if (!hasOpenAssumption(depth)) {
      throw new Error("На глубине " + depth + " нет открытого допущения.");
    }
  }
  if (candidate.rule === "assumption") {
    if (refs.length) throw new Error("У допущения не бывает ссылок.");
    if (depth < 1) throw new Error("Допущение должно быть в подвыводе, глубина хотя бы 1.");
    return { ast };
  }
  if (candidate.rule === "reiterate") {
    const [one] = needAccessible(1);
    if (!same(one.ast, ast)) throw new Error("Повтор должен совпадать с указанной формулой.");
    return { ast };
  }
  if (candidate.rule === "andi") {
    const [left, right] = needAccessible(2);
    if (!same(ast, { type: "and", a: left.ast, b: right.ast }))
      throw new Error("Заключение должно быть конъюнкцией указанных формул.");
    return { ast };
  }
  if (candidate.rule === "ande") {
    const [sourceLine] = needAccessible(1);
    if (sourceLine.ast.type !== "and") throw new Error("Нужна ссылка на конъюнкцию.");
    if (!same(ast, sourceLine.ast.a) && !same(ast, sourceLine.ast.b))
      throw new Error("Из конъюнкции выводится только её часть.");
    return { ast };
  }
  if (candidate.rule === "ori") {
    const [sourceLine] = needAccessible(1);
    const ok = ast.type === "or" && (same(sourceLine.ast, ast.a) || same(sourceLine.ast, ast.b));
    if (!ok) throw new Error("Заключение должно быть дизъюнкцией с указанной формулой.");
    return { ast };
  }
  if (candidate.rule === "implE") {
    const [one, two] = needAccessible(2);
    let impl: Extract<Logic.PropAst, { type: "impl" }> | null = null;
    if (one.ast.type === "impl" && same(two.ast, one.ast.a)) impl = one.ast;
    if (two.ast.type === "impl" && same(one.ast, two.ast.a)) impl = two.ast;
    if (!impl) throw new Error("Нужны импликация и её посылка.");
    if (!same(ast, impl.b)) throw new Error("Заключение должно быть следствием импликации.");
    return { ast };
  }
  if (candidate.rule === "notE") {
    const [one, two] = needAccessible(2);
    if (!(ast.type === "const" && ast.value === false)) throw new Error("¬E даёт ⊥.");
    const neg = one.ast.type === "not" ? one.ast : two.ast.type === "not" ? two.ast : null;
    const other = neg === one.ast ? two.ast : one.ast;
    if (!neg || !same(neg.a, other)) throw new Error("Нужны формула и её отрицание.");
    return { ast };
  }
  if (candidate.rule === "botE") {
    const [sourceLine] = needAccessible(1);
    if (sourceLine.ast.type !== "const" || sourceLine.ast.value !== false) throw new Error("⊥E требует ⊥.");
    return { ast };
  }
  if (candidate.rule === "iffE") {
    const [sourceLine] = needAccessible(1);
    if (sourceLine.ast.type !== "iff") throw new Error("↔E требует ссылку на эквивалентность.");
    const ok =
      ast.type === "impl" &&
      ((same(ast.a, sourceLine.ast.a) && same(ast.b, sourceLine.ast.b)) ||
        (same(ast.a, sourceLine.ast.b) && same(ast.b, sourceLine.ast.a)));
    if (!ok) throw new Error("Из φ↔ψ выводится φ→ψ или ψ→φ.");
    return { ast };
  }
  function checkSubproof(
    subject: string,
    range: number[],
    opts: { endAtPrevious: boolean; allowSibling: boolean },
  ): { firstNumber: number; lastNumber: number; start: Source; end: Source } {
    const rangeWord = subject === "подвывод" ? "диапазон подвывода" : "диапазон " + subject;
    if (!contiguous(range)) throw new Error(ruleName + ": " + rangeWord + " должен идти подряд по возрастанию.");
    const refSources = range.map((number) => ({ number, source: source(number) }));
    const first = refSources[0];
    const last = refSources[refSources.length - 1];
    const start = first.source;
    const end = last.source;
    if (opts.endAtPrevious && end.line !== previous[previous.length - 1])
      throw new Error(
        ruleName +
          ": " +
          subject +
          " должен заканчиваться прямо перед этой строкой — последняя ссылка " +
          last.number +
          ", а предыдущая строка " +
          previous.length +
          ".",
      );
    if (start.line.rule !== "assumption")
      throw new Error(
        ruleName + ": " + subject + " должен начинаться с допущения, но строка " + first.number + " — не допущение.",
      );
    const expectedDepth = depth + 1;
    if (start.line.depth !== expectedDepth || end.line.depth !== expectedDepth) {
      const actual = start.line.depth !== expectedDepth ? first : last;
      throw new Error(
        ruleName +
          ": глубина " +
          subject +
          " не совпадает — строка " +
          actual.number +
          " на глубине " +
          actual.source.line.depth +
          ", ожидалась глубина " +
          expectedDepth +
          ".",
      );
    }
    const beforeRange = activeBefore(previous, first.number - 1);
    if (depth > 0 && !beforeRange.some((item) => item.line.depth === depth && item.line.rule === "assumption"))
      throw new Error(ruleName + ": перед " + subject + " нет открытого внешнего допущения на глубине " + depth + ".");
    const nestedOpen = opts.allowSibling
      ? beforeRange.some((item) => item.line.depth > expectedDepth)
      : beforeRange.some((item) => item.line.depth >= expectedDepth);
    if (nestedOpen)
      throw new Error(ruleName + ": перед допущением строки " + first.number + " уже открыт вложенный подвывод.");
    for (let i = 0; i < refSources.length; i++) {
      const entry = refSources[i];
      if (entry.source.line.depth < expectedDepth)
        throw new Error(
          ruleName +
            ": " +
            subject +
            " выходит за свою глубину — строка " +
            entry.number +
            " на глубине " +
            entry.source.line.depth +
            ", нужна глубина не меньше " +
            expectedDepth +
            ".",
        );
      if (i > 0 && entry.source.line.rule === "assumption" && entry.source.line.depth === expectedDepth)
        throw new Error(
          ruleName +
            ": внутри диапазона допущение строки " +
            entry.number +
            " открывает второй подвывод на той же глубине " +
            expectedDepth +
            ".",
        );
    }
    return { firstNumber: first.number, lastNumber: last.number, start, end };
  }

  if (candidate.rule === "implI" || candidate.rule === "notI" || candidate.rule === "raa") {
    if (!refs.length) stepWarn("Укажите диапазон подвывода, например 3-5.");
    const range = checkSubproof("подвывод", refs, { endAtPrevious: true, allowSibling: false });
    if (candidate.rule === "implI") {
      if (ast.type !== "impl" || !same(ast.a, range.start.ast) || !same(ast.b, range.end.ast))
        throw new Error("→I: из допущения φ и вывода ψ получается φ → ψ.");
    } else if (candidate.rule === "notI") {
      if (ast.type !== "not" || !same(ast.a, range.start.ast)) throw new Error("¬I: из допущения φ и ⊥ получается ¬φ.");
      if (range.end.ast.type !== "const" || range.end.ast.value !== false)
        throw new Error("¬I требует ⊥ в конце подвывода.");
    } else {
      if (range.start.ast.type !== "not" || !same(range.start.ast.a, ast))
        throw new Error(ruleName + ": из допущения ¬φ и ⊥ получается φ.");
      if (range.end.ast.type !== "const" || range.end.ast.value !== false)
        throw new Error(ruleName + " требует ⊥ в конце подвывода.");
    }
    return { ast };
  }

  if (candidate.rule === "orE" || candidate.rule === "iffI") {
    if (!refs.length) {
      stepWarn(
        candidate.rule === "orE"
          ? "∨E: укажите дизъюнкцию и два диапазона подвыводов, например 1, 2-3, 4-5."
          : "↔I: укажите два диапазона подвыводов, например 2-3, 4-5.",
      );
    }
    const expectedDepth = depth + 1;
    let disjunction: Extract<Logic.PropAst, { type: "or" }> | null = null;
    let branchRefs: number[];
    if (candidate.rule === "orE") {
      const head = accessible(refs[0]);
      if (head.ast.type !== "or") throw new Error(ruleName + ": первая ссылка должна указывать на дизъюнкцию φ ∨ ψ.");
      disjunction = head.ast;
      branchRefs = refs.slice(1);
      if (!branchRefs.length) throw new Error(ruleName + ": нужны два подвывода — по одному для каждого дизъюнкта.");
    } else {
      branchRefs = refs.slice();
    }
    if (!contiguous(branchRefs))
      throw new Error(ruleName + ": диапазоны подвыводов должны идти подряд по возрастанию.");
    const branchStarts: number[] = [];
    for (let i = 0; i < branchRefs.length; i++) {
      const entry = source(branchRefs[i]);
      if (entry.line.rule === "assumption" && entry.line.depth === expectedDepth) branchStarts.push(i);
    }
    if (!branchStarts.length || branchStarts[0] !== 0)
      throw new Error(
        ruleName +
          ": подвывод 1 должен начинаться с допущения на глубине " +
          expectedDepth +
          ", но строка " +
          branchRefs[0] +
          " — не допущение.",
      );
    if (branchStarts.length < 2)
      throw new Error(
        ruleName + ": нужно два подвывода — второй должен начинаться с допущения на глубине " + expectedDepth + ".",
      );
    const split = branchStarts[1];
    const firstRange = branchRefs.slice(0, split);
    const secondRange = branchRefs.slice(split);
    const first = checkSubproof("подвывод 1", firstRange, { endAtPrevious: false, allowSibling: false });
    const second = checkSubproof("подвывод 2", secondRange, { endAtPrevious: true, allowSibling: true });
    if (candidate.rule === "orE") {
      if (!disjunction) throw new Error(ruleName + ": первая ссылка должна указывать на дизъюнкцию φ ∨ ψ.");
      const forward = same(first.start.ast, disjunction.a) && same(second.start.ast, disjunction.b);
      const backward = same(first.start.ast, disjunction.b) && same(second.start.ast, disjunction.a);
      if (!forward && !backward)
        throw new Error(ruleName + ": ветви должны начинаться с дизъюнктов указанной дизъюнкции.");
      if (!same(ast, first.end.ast) || !same(ast, second.end.ast))
        throw new Error(ruleName + ": обе ветви должны заканчиваться заключением.");
    } else {
      if (ast.type !== "iff") throw new Error(ruleName + ": заключение должно быть эквивалентностью φ ↔ ψ.");
      if (!same(first.end.ast, second.start.ast) || !same(second.end.ast, first.start.ast))
        throw new Error(
          ruleName + ": подвыводы должны быть взаимными — из допущения первого выводится допущение второго и наоборот.",
        );
      const direct = same(ast.a, first.start.ast) && same(ast.b, first.end.ast);
      const reverse = same(ast.a, first.end.ast) && same(ast.b, first.start.ast);
      if (!direct && !reverse)
        throw new Error(ruleName + ": заключение должно быть эквивалентностью формул из двух взаимных подвыводов.");
    }
    return { ast };
  }
  throw new Error("Неизвестное правило.");
}

export function analyzeLines(lines: Line[]): Validity[] {
  return lines.map((line, index): Validity => {
    if (line.rule === "premise") {
      return line.ast
        ? { status: "ok", ok: true, ast: line.ast }
        : { status: "warning", ok: false, warning: "Посылка не разобрана.", ast: null };
    }
    const formula = String(line.formula || "").trim();
    if (!formula) return { status: "warning", ok: false, warning: "Формула не задана.", ast: line.ast };
    let ast = line.ast;
    if (!ast) {
      try {
        ast = Logic.parse(formula);
      } catch (error) {
        return { status: "warning", ok: false, warning: "Формула не разобрана: " + errorText(error), ast: null };
      }
    }
    if (!line.rule)
      return {
        status: "warning",
        ok: false,
        warning: "Шаг не обоснован." + (line.refsError ? " Ссылки не разобраны: " + line.refsError : ""),
        ast,
      };
    if (line.refsError) return { status: "warning", ok: false, warning: "Ссылки не разобраны: " + line.refsError, ast };
    try {
      validate({ formula, ast, rule: line.rule, refs: line.refs, depth: line.depth }, lines.slice(0, index));
      return { status: "ok", ok: true, ast };
    } catch (error) {
      if (error instanceof StepError && error.kind === "warning") {
        return { status: "warning", ok: false, warning: error.message, ast };
      }
      return { status: "error", ok: false, error: errorText(error), ast };
    }
  });
}

export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function ruleLabel(line: Line): string {
  if (line.rule === "premise") return "посылка";
  return line.rule ? ruleById.get(line.rule)?.label || line.rule : "не указано";
}

export function subproofEnd(lines: Line[], index: number): number {
  const depth = lines[index].depth;
  let end = index;
  for (let i = index + 1; i < lines.length; i++) {
    if (lines[i].depth < depth) break;
    if (lines[i].depth === depth && lines[i].rule === "assumption") break;
    end = i;
  }
  return end;
}

export function isRangeRule(rule: string): boolean {
  return rule === "implI" || rule === "notI" || rule === "raa" || rule === "orE" || rule === "iffI";
}

export function lineRefRanges(line: Line, lines: Line[]): RefRange[] {
  const ranges: RefRange[] = [];
  if (!line.refs.length || !isRangeRule(line.rule)) return ranges;
  const addGroup = (group: number[]) => {
    if (!group.length) return;
    let start = group[0];
    let prev = group[0];
    for (let i = 1; i < group.length; i++) {
      const value = group[i];
      if (value === prev + 1) {
        prev = value;
        continue;
      }
      ranges.push({ start, end: prev });
      start = prev = value;
    }
    ranges.push({ start, end: prev });
  };
  if (line.rule === "implI" || line.rule === "notI" || line.rule === "raa") {
    addGroup(line.refs);
    return ranges;
  }
  const branchRefs = line.rule === "orE" ? line.refs.slice(1) : line.refs.slice();
  if (!branchRefs.length) return ranges;
  const expectedDepth = line.depth + 1;
  let current: number[] = [];
  for (let i = 0; i < branchRefs.length; i++) {
    const number = branchRefs[i];
    const sourceLine = lines[number - 1];
    const startsSibling =
      i > 0 && sourceLine !== undefined && sourceLine.rule === "assumption" && sourceLine.depth === expectedDepth;
    if (startsSibling) {
      addGroup(current);
      current = [];
    }
    current.push(number);
  }
  addGroup(current);
  return ranges;
}

export function insertLineAt(lines: Line[], at: number, inserted: Line): void {
  const position = Math.max(0, Math.min(at, lines.length));
  for (const line of lines) {
    const insideRange =
      inserted.depth >= line.depth + 1 &&
      lineRefRanges(line, lines).some((range) => position >= range.start && position <= range.end);
    line.refs = line.refs.map((ref) => (ref > position ? ref + 1 : ref));
    if (insideRange) line.refs.push(position + 1);
    line.refs.sort((a, b) => a - b);
  }
  inserted.refs = inserted.refs.map((ref) => (ref > position ? ref + 1 : ref));
  lines.splice(position, 0, inserted);
}

export function lineRefsLabel(line: Line, lines: Line[]): string {
  if (!line.refs.length) return line.refsRaw || "·";
  if (line.rule === "orE" || line.rule === "iffI") {
    const ranges = lineRefRanges(line, lines);
    if (ranges.length === 2) {
      const format = (range: RefRange) =>
        range.start === range.end ? String(range.start) : range.start + "-" + range.end;
      const body = ranges.map(format).join(", ");
      if (line.rule === "iffI") return body;
      if (line.refs.length > 1) return String(line.refs[0]) + ", " + body;
    }
  }
  return refsLabel(line.refs);
}

export function enclosingAssumption(lines: Line[], index: number): number {
  const depth = lines[index].depth;
  if (depth <= 0) return -1;
  for (let i = index; i >= 0; i--) {
    if (lines[i].depth < depth) return -1;
    if (lines[i].depth === depth && lines[i].rule === "assumption") return i;
  }
  return -1;
}

export function goalTex(exercise: Exercise): string {
  const premises = exercise.premises.map((text) => Logic.toTex(Logic.parse(text)));
  return (
    (premises.length ? premises.join(",\\; ") + "\\;\\vdash\\; " : "\\vdash\\; ") +
    Logic.toTex(Logic.parse(exercise.goal))
  );
}

export function exerciseLines(exercise: Exercise): Line[] {
  return exercise.premises.map((text) => ({
    ast: Logic.parse(text),
    formula: text,
    rule: "premise",
    refs: [],
    depth: 0,
  }));
}

const MAX_COUNTERMODEL_VARS = 10;
const MAX_COUNTERMODELS = 8;

function unavailable(vars: string[], reason: string): SemanticCheck {
  return { kind: "unavailable", vars, checked: 0, totalCountermodels: 0, countermodels: [], reason };
}

/* Checks the local semantic sequent: do the cited lines entail the conclusion?
   A countermodel assigns truth values that make every citable line true and the conclusion false. */
export function semanticCheck(
  candidate: { formula?: string; ast?: Logic.PropAst | null; refs?: number[] },
  previous: Line[],
): SemanticCheck {
  let conclusionAst: Logic.PropAst;
  if (candidate.ast) {
    conclusionAst = candidate.ast;
  } else {
    const text = String(candidate.formula || "").trim();
    if (!text) return unavailable([], "Формула не задана.");
    try {
      conclusionAst = Logic.parse(text);
    } catch (error) {
      return unavailable([], "Формула не разобрана: " + errorText(error));
    }
  }
  const refs = Array.from(new Set(candidate.refs || []));
  if (!refs.length) return unavailable([], "У шага нет ссылок — локальному переходу не из чего следовать.");
  const citations: Array<{ number: number; line: Line; ast: Logic.PropAst }> = [];
  for (const number of refs) {
    if (!Number.isInteger(number) || number < 1 || number > previous.length)
      return unavailable([], "Ссылка на несуществующую строку" + (Number.isInteger(number) ? " " + number : "") + ".");
    const line = previous[number - 1];
    if (!line.ast) return unavailable([], "Строка " + number + " без разобранной формулы.");
    citations.push({ number, line, ast: line.ast });
  }
  const varSet = new Set<string>();
  for (const citation of citations) Logic.varsOf(citation.ast, varSet);
  Logic.varsOf(conclusionAst, varSet);
  const vars = Array.from(varSet).sort();
  if (vars.length > MAX_COUNTERMODEL_VARS)
    return unavailable(
      vars,
      "Перебор оценок ограничен " + MAX_COUNTERMODEL_VARS + " переменными, а в шаге их " + vars.length + ".",
    );
  const checked = 1 << vars.length;
  const countermodels: Countermodel[] = [];
  let totalCountermodels = 0;
  for (let mask = 0; mask < checked; mask++) {
    const env: Logic.PropEnv = {};
    for (let i = 0; i < vars.length; i++) env[vars[i]] = Boolean(mask & (1 << (vars.length - 1 - i)));
    const evaluated = citations.map((citation) => ({
      number: citation.number,
      formula: citation.line.formula,
      ast: citation.ast,
      value: Logic.evaluate(citation.ast, env),
    }));
    if (!evaluated.every((entry) => entry.value)) continue;
    if (Logic.evaluate(conclusionAst, env)) continue;
    totalCountermodels++;
    if (countermodels.length < MAX_COUNTERMODELS) {
      countermodels.push({
        vars: vars.slice(),
        env: { ...env },
        citations: evaluated,
        conclusion: { formula: String(candidate.formula || ""), ast: conclusionAst, value: false },
      });
    }
  }
  if (totalCountermodels > 0) return { kind: "countermodels", vars, checked, totalCountermodels, countermodels };
  return { kind: "entails", vars, checked, totalCountermodels: 0, countermodels: [] };
}

/* Open premises and assumptions at a line, mirroring Fitch subproof scope. */
export function scopeContext(lines: Line[], index: number): ScopeContext {
  const premises: number[] = [];
  let open: Array<{ number: number; depth: number }> = [];
  const end = Math.min(index, lines.length - 1);
  for (let i = 0; i <= end; i++) {
    const line = lines[i];
    if (line.rule === "premise") {
      premises.push(i + 1);
      continue;
    }
    if (line.rule === "assumption") {
      open = open.filter((item) => item.depth < line.depth);
      open.push({ number: i + 1, depth: line.depth });
    } else {
      open = open.filter((item) => item.depth <= line.depth);
    }
  }
  return { premises, assumptions: open.map((item) => item.number) };
}
