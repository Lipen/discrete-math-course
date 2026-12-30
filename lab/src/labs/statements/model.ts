/* Step-by-step parse/evaluation trail and precedence diagnostics for propositional formulas. */

import { pluralRu } from "../../domain/counting";
import * as Logic from "../../domain/logic";

export type BinaryConnective = "and" | "or" | "impl" | "iff";

export type TrailTokenType = "lparen" | "rparen" | "not" | BinaryConnective | "const" | "name";

export interface TrailToken {
  type: TrailTokenType;
  display: string;
  role: string;
  start: number;
  end: number;
}

export interface ParseTrailStep {
  number: number;
  title: string;
  detail: string;
  result: string;
}

export interface EvaluationStep {
  expr: string;
  value: 0 | 1;
}

export interface TrailEvaluation {
  vars: string[];
  assignment: string;
  value: 0 | 1;
  steps: EvaluationStep[];
}

export interface PrecedenceWarning {
  kind: "precedence" | "associativity";
  title: string;
  text: string;
  source: string;
  parsed: string;
  alternative: string;
  differs: boolean;
  witness: string | null;
}

export interface FormulaTrail {
  normalized: string;
  tokens: TrailToken[];
  tokenList: string;
  precedence: string;
  precedenceSummary: string;
  grouped: string;
  postfix: string;
  nodeCount: number;
  depth: number;
  evaluation: TrailEvaluation;
  annotated: AnnotatedEvaluation;
  normalForms: NormalFormAnalysis;
  warnings: PrecedenceWarning[];
  steps: ParseTrailStep[];
}

const BINARY_PREC: Record<BinaryConnective, number> = {
  iff: 1,
  impl: 2,
  or: 3,
  and: 4,
};

const OP_SYMBOL: Record<BinaryConnective, string> = {
  and: "∧",
  or: "∨",
  impl: "→",
  iff: "↔",
};

const ROLE: Record<Exclude<TrailTokenType, "name" | "const">, string> = {
  lparen: "скобка",
  rparen: "скобка",
  not: "отрицание",
  and: "конъюнкция",
  or: "дизъюнкция",
  impl: "импликация",
  iff: "эквивалентность",
};

export const PRECEDENCE_CHAIN = "¬ > ∧ > ∨ > → > ↔";

function isBinaryType(type: TrailTokenType): type is BinaryConnective {
  return type === "and" || type === "or" || type === "impl" || type === "iff";
}

function isBinaryAst(ast: Logic.PropAst): boolean {
  return ast.type === "and" || ast.type === "or" || ast.type === "impl" || ast.type === "iff";
}

interface TokenizedFormula {
  source: string;
  tokens: TrailToken[];
}

function tokenizeFormula(input: string): TokenizedFormula {
  const source = Logic.normalize(input);
  const tokens: TrailToken[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const start = i;
    if (ch === "(" || ch === ")") {
      const type = ch === "(" ? "lparen" : "rparen";
      tokens.push({ type, display: ch, role: ROLE[type], start, end: start + 1 });
      i++;
      continue;
    }
    if (ch === "!") {
      tokens.push({ type: "not", display: "¬", role: ROLE.not, start, end: start + 1 });
      i++;
      continue;
    }
    if (ch === "&") {
      tokens.push({ type: "and", display: "∧", role: ROLE.and, start, end: start + 1 });
      i++;
      continue;
    }
    if (ch === "|") {
      tokens.push({ type: "or", display: "∨", role: ROLE.or, start, end: start + 1 });
      i++;
      continue;
    }
    if (source.startsWith("<->", i)) {
      tokens.push({ type: "iff", display: "↔", role: ROLE.iff, start, end: start + 3 });
      i += 3;
      continue;
    }
    if (source.startsWith("->", i)) {
      tokens.push({ type: "impl", display: "→", role: ROLE.impl, start, end: start + 2 });
      i += 2;
      continue;
    }
    if (ch === "=" && source[i + 1] === ">") {
      tokens.push({ type: "impl", display: "→", role: ROLE.impl, start, end: start + 2 });
      i += 2;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < source.length && /[A-Za-z0-9_]/.test(source[j])) j++;
      const raw = source.slice(i, j);
      const lower = raw.toLowerCase();
      if (lower === "true" || lower === "top") {
        tokens.push({ type: "const", display: "⊤", role: "константа", start, end: j });
      } else if (lower === "false" || lower === "bot") {
        tokens.push({ type: "const", display: "⊥", role: "константа", start, end: j });
      } else {
        tokens.push({ type: "name", display: raw, role: "переменная", start, end: j });
      }
      i = j;
      continue;
    }
    if (ch === "0" || ch === "1") {
      tokens.push({
        type: "const",
        display: ch === "1" ? "⊤" : "⊥",
        role: "константа",
        start,
        end: start + 1,
      });
      i++;
      continue;
    }
    throw new Error("Неизвестный символ: " + ch);
  }
  return { source, tokens };
}

function formatTokenRange(tokens: TrailToken[], start: number, end: number): string {
  let out = "";
  for (let i = start; i < end; i++) {
    const token = tokens[i];
    if (token.type === "lparen") out += "(";
    else if (token.type === "rparen") out += ")";
    else if (token.type === "not") out += "¬";
    else if (isBinaryType(token.type)) out += " " + OP_SYMBOL[token.type] + " ";
    else out += token.display;
  }
  return out.trim();
}

export function formatGrouped(ast: Logic.PropAst, rootParens = false): string {
  function wrap(node: Logic.PropAst): string {
    return isBinaryAst(node) ? "(" + render(node) + ")" : render(node);
  }
  function render(node: Logic.PropAst): string {
    switch (node.type) {
      case "const":
        return node.value ? "⊤" : "⊥";
      case "var":
        return node.name;
      case "not":
        return "¬" + wrap(node.a);
      case "and":
      case "or":
      case "impl":
      case "iff":
        return wrap(node.a) + " " + OP_SYMBOL[node.type] + " " + wrap(node.b);
    }
  }
  const body = render(ast);
  return rootParens && isBinaryAst(ast) ? "(" + body + ")" : body;
}

function toPostfix(ast: Logic.PropAst): string {
  if (ast.type === "const") return ast.value ? "⊤" : "⊥";
  if (ast.type === "var") return ast.name;
  if (ast.type === "not") return toPostfix(ast.a) + " ¬";
  return toPostfix(ast.a) + " " + toPostfix(ast.b) + " " + OP_SYMBOL[ast.type];
}

function treeStats(ast: Logic.PropAst): { nodes: number; depth: number; leaves: number } {
  if (ast.type === "const" || ast.type === "var") return { nodes: 1, depth: 0, leaves: 1 };
  if (ast.type === "not") {
    const child = treeStats(ast.a);
    return { nodes: 1 + child.nodes, depth: 1 + child.depth, leaves: child.leaves };
  }
  const left = treeStats(ast.a);
  const right = treeStats(ast.b);
  return {
    nodes: 1 + left.nodes + right.nodes,
    depth: 1 + Math.max(left.depth, right.depth),
    leaves: left.leaves + right.leaves,
  };
}

function sameAst(a: Logic.PropAst, b: Logic.PropAst): boolean {
  if (a.type !== b.type) return false;
  if (a.type === "const") return b.type === "const" && a.value === b.value;
  if (a.type === "var") return b.type === "var" && a.name === b.name;
  if (a.type === "not") return b.type === "not" && sameAst(a.a, b.a);
  return (
    (b.type === "and" || b.type === "or" || b.type === "impl" || b.type === "iff") &&
    sameAst(a.a, b.a) &&
    sameAst(a.b, b.b)
  );
}

function combine(op: BinaryConnective, a: Logic.PropAst, b: Logic.PropAst): Logic.PropAst {
  return { type: op, a, b };
}

interface Atom {
  ast: Logic.PropAst;
  display: string;
}

function foldLeft(atoms: Atom[], ops: BinaryConnective[]): Logic.PropAst {
  let acc = atoms[0].ast;
  for (let i = 0; i < ops.length; i++) acc = combine(ops[i], acc, atoms[i + 1].ast);
  return acc;
}

function foldRight(atoms: Atom[], ops: BinaryConnective[]): Logic.PropAst {
  let acc = atoms[atoms.length - 1].ast;
  for (let i = ops.length - 1; i >= 0; i--) acc = combine(ops[i], atoms[i].ast, acc);
  return acc;
}

type Difference =
  | { kind: "different"; assignment: string; left: string; right: string }
  | { kind: "equal" }
  | { kind: "skipped" };

function compareAsts(leftAst: Logic.PropAst, rightAst: Logic.PropAst): Difference {
  const vars = Array.from(new Set(Logic.allVars(leftAst).concat(Logic.allVars(rightAst)))).sort();
  if (vars.length > 8) return { kind: "skipped" };
  const leftTable = Logic.truthTable(leftAst, vars);
  const rightTable = Logic.truthTable(rightAst, vars);
  for (let i = 0; i < leftTable.rows.length; i++) {
    const left = leftTable.rows[i].value;
    const right = rightTable.rows[i].value;
    if (left !== right) {
      const row = leftTable.rows[i];
      const assignment = vars.length
        ? vars.map((name, index) => name + "=" + row.bits[index]).join(", ")
        : "без переменных";
      return {
        kind: "different",
        assignment,
        left: left ? "1" : "0",
        right: right ? "1" : "0",
      };
    }
  }
  return { kind: "equal" };
}

function semanticSentence(standardText: string, alternativeText: string, difference: Difference): string {
  if (difference.kind === "different") {
    return (
      "Это разные функции: на наборе " +
      difference.assignment +
      " значение " +
      standardText +
      " равно " +
      difference.left +
      ", а " +
      alternativeText +
      " — " +
      difference.right +
      ". Значение формулы не меняется: оно вычисляется по разбору " +
      standardText +
      "; если задумано " +
      alternativeText +
      ", поставьте скобки."
    );
  }
  if (difference.kind === "equal") {
    return (
      "На всех наборах значения совпадают, но деревья разбора разные; значение формулы считается по разбору " +
      standardText +
      ", а скобки сделают группировку явной."
    );
  }
  return (
    "Значение формулы считается по разбору " +
    standardText +
    "; если задумано " +
    alternativeText +
    ", поставьте скобки."
  );
}

function analyzeRange(
  start: number,
  end: number,
  source: string,
  tokens: TrailToken[],
  closeFor: number[],
): PrecedenceWarning[] {
  const atoms: Atom[] = [];
  const ops: BinaryConnective[] = [];
  let nested: PrecedenceWarning[] = [];
  let failed = false;
  let i = start;
  while (i < end) {
    const atomStart = i;
    while (i < end && tokens[i].type === "not") i++;
    if (i >= end) {
      failed = true;
      break;
    }
    const token = tokens[i];
    if (token.type === "name" || token.type === "const") {
      i++;
    } else if (token.type === "lparen") {
      const close = closeFor[i];
      if (close < 0 || close >= end) {
        failed = true;
        break;
      }
      nested = nested.concat(analyzeRange(i + 1, close, source, tokens, closeFor));
      i = close + 1;
    } else {
      failed = true;
      break;
    }
    const atomEnd = i;
    const atomText = source.slice(tokens[atomStart].start, tokens[atomEnd - 1].end);
    atoms.push({
      ast: Logic.parse(atomText),
      display: formatTokenRange(tokens, atomStart, atomEnd),
    });
    if (i < end) {
      const opToken = tokens[i];
      if (isBinaryType(opToken.type)) {
        ops.push(opToken.type);
        i++;
      } else {
        failed = true;
        break;
      }
    }
  }
  if (failed || ops.length < 2) return nested;

  const fragmentText = source.slice(tokens[start].start, tokens[end - 1].end);
  const standard = Logic.parse(fragmentText);
  const left = foldLeft(atoms, ops);
  const right = foldRight(atoms, ops);
  const alternative = !sameAst(standard, left) ? left : !sameAst(standard, right) ? right : null;
  if (!alternative) return nested;

  const sourceDisplay = formatTokenRange(tokens, start, end);
  const parsedText = formatGrouped(standard);
  const alternativeText = formatGrouped(alternative);
  const difference = compareAsts(standard, alternative);
  const witness =
    difference.kind === "different" ? difference.assignment + ": " + difference.left + " ≠ " + difference.right : null;

  const warnings: PrecedenceWarning[] = [];
  const precedences = new Set(ops.map((op) => BINARY_PREC[op]));
  if (precedences.size > 1) {
    const order = Array.from(new Set(ops))
      .sort((a, b) => BINARY_PREC[b] - BINARY_PREC[a])
      .map((op) => OP_SYMBOL[op])
      .join(" > ");
    warnings.push({
      kind: "precedence",
      title: "Приоритет связок",
      text:
        "Приоритет связок в выражении: " +
        order +
        ". Поэтому " +
        sourceDisplay +
        " без скобок разбирается как " +
        parsedText +
        ", а не как " +
        alternativeText +
        ". " +
        semanticSentence(parsedText, alternativeText, difference),
      source: sourceDisplay,
      parsed: parsedText,
      alternative: alternativeText,
      differs: difference.kind === "different",
      witness,
    });
  } else if (ops.every((op) => op === "impl")) {
    warnings.push({
      kind: "associativity",
      title: "Ассоциативность импликации",
      text:
        "Импликация правоассоциативна: " +
        sourceDisplay +
        " разбирается как " +
        parsedText +
        ", а не как " +
        alternativeText +
        ". " +
        semanticSentence(parsedText, alternativeText, difference),
      source: sourceDisplay,
      parsed: parsedText,
      alternative: alternativeText,
      differs: difference.kind === "different",
      witness,
    });
  }
  return warnings.concat(nested);
}

function analyzeWarnings(source: string, tokens: TrailToken[]): PrecedenceWarning[] {
  if (!tokens.length) return [];
  const closeFor = new Array<number>(tokens.length).fill(-1);
  const stack: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type === "lparen") stack.push(i);
    else if (tokens[i].type === "rparen") {
      const open = stack.pop();
      if (open !== undefined) closeFor[open] = i;
    }
  }
  return analyzeRange(0, tokens.length, source, tokens, closeFor);
}

function formatAssignment(vars: string[], bits: number[]): string {
  return vars.length ? vars.map((name, index) => name + "=" + bits[index]).join(", ") : "без переменных";
}

export function defaultEvaluationRow(table: Logic.TruthTable): number {
  const index = table.rows.findIndex((row) => row.value);
  return Math.max(index, 0);
}

function buildEvaluation(ast: Logic.PropAst, table: Logic.TruthTable): TrailEvaluation {
  const row = table.rows[defaultEvaluationRow(table)] ?? table.rows[0];
  const vars = table.vars;
  const assignment = formatAssignment(vars, row.bits);
  const steps: EvaluationStep[] = [];
  function walk(node: Logic.PropAst): boolean {
    if (node.type === "const") {
      steps.push({ expr: formatGrouped(node), value: node.value ? 1 : 0 });
      return node.value;
    }
    if (node.type === "var") {
      const value = Boolean(row.env[node.name]);
      steps.push({ expr: node.name, value: value ? 1 : 0 });
      return value;
    }
    if (node.type === "not") {
      const value = !walk(node.a);
      steps.push({ expr: formatGrouped(node), value: value ? 1 : 0 });
      return value;
    }
    const left = walk(node.a);
    const right = walk(node.b);
    const value =
      node.type === "and"
        ? left && right
        : node.type === "or"
          ? left || right
          : node.type === "impl"
            ? !left || right
            : left === right;
    steps.push({ expr: formatGrouped(node), value: value ? 1 : 0 });
    return value;
  }
  const value = walk(ast);
  return { vars, assignment, value: value ? 1 : 0, steps };
}

export interface NnfStep {
  number: number;
  law: string;
  detail: string;
  formula: string;
  tex: string;
}

export interface NnfDerivation {
  original: string;
  ast: Logic.PropAst;
  display: string;
  tex: string;
  alreadyNnf: boolean;
  truncated: boolean;
  steps: NnfStep[];
}

export function toNnf(ast: Logic.PropAst): Logic.PropAst {
  function push(node: Logic.PropAst, negated: boolean): Logic.PropAst {
    switch (node.type) {
      case "const":
        return { type: "const", value: negated ? !node.value : node.value };
      case "var":
        return negated ? { type: "not", a: { type: "var", name: node.name } } : { type: "var", name: node.name };
      case "not":
        return push(node.a, !negated);
      case "and": {
        const a = push(node.a, negated);
        const b = push(node.b, negated);
        return negated ? { type: "or", a, b } : { type: "and", a, b };
      }
      case "or": {
        const a = push(node.a, negated);
        const b = push(node.b, negated);
        return negated ? { type: "and", a, b } : { type: "or", a, b };
      }
      case "impl":
        if (negated) {
          return {
            type: "and",
            a: push(node.a, false),
            b: push(node.b, true),
          };
        }
        return {
          type: "or",
          a: push(node.a, true),
          b: push(node.b, false),
        };
      case "iff":
        if (negated) {
          return {
            type: "or",
            a: {
              type: "and",
              a: push(node.a, false),
              b: push(node.b, true),
            },
            b: {
              type: "and",
              a: push(node.a, true),
              b: push(node.b, false),
            },
          };
        }
        return {
          type: "and",
          a: {
            type: "or",
            a: push(node.a, true),
            b: push(node.b, false),
          },
          b: {
            type: "or",
            a: push(node.a, false),
            b: push(node.b, true),
          },
        };
    }
  }
  return push(ast, false);
}

interface NnfRewrite {
  ast: Logic.PropAst;
  law: string;
  detail: string;
}

function rewriteNnfStep(node: Logic.PropAst): NnfRewrite | null {
  if (node.type === "impl") {
    return {
      ast: { type: "or", a: { type: "not", a: node.a }, b: node.b },
      law: "Импликация",
      detail: "φ → ψ ≡ ¬φ ∨ ψ",
    };
  }
  if (node.type === "iff") {
    return {
      ast: {
        type: "and",
        a: { type: "or", a: { type: "not", a: node.a }, b: node.b },
        b: { type: "or", a: node.a, b: { type: "not", a: node.b } },
      },
      law: "Эквивалентность",
      detail: "φ ↔ ψ ≡ (¬φ ∨ ψ) ∧ (φ ∨ ¬ψ)",
    };
  }
  if (node.type === "not") {
    const inner = node.a;
    if (inner.type === "not") {
      return { ast: inner.a, law: "Двойное отрицание", detail: "¬¬φ ≡ φ" };
    }
    if (inner.type === "const") {
      return {
        ast: { type: "const", value: !inner.value },
        law: "Отрицание константы",
        detail: "¬⊤ ≡ ⊥, ¬⊥ ≡ ⊤",
      };
    }
    if (inner.type === "and") {
      return {
        ast: { type: "or", a: { type: "not", a: inner.a }, b: { type: "not", a: inner.b } },
        law: "Де Морган",
        detail: "¬(φ ∧ ψ) ≡ ¬φ ∨ ¬ψ",
      };
    }
    if (inner.type === "or") {
      return {
        ast: { type: "and", a: { type: "not", a: inner.a }, b: { type: "not", a: inner.b } },
        law: "Де Морган",
        detail: "¬(φ ∨ ψ) ≡ ¬φ ∧ ¬ψ",
      };
    }
    const child = rewriteNnfStep(inner);
    if (child) {
      return {
        ast: { type: "not", a: child.ast },
        law: child.law,
        detail: child.detail,
      };
    }
    return null;
  }
  if (node.type === "and" || node.type === "or") {
    const left = rewriteNnfStep(node.a);
    if (left) {
      return {
        ast: { type: node.type, a: left.ast, b: node.b },
        law: left.law,
        detail: left.detail,
      };
    }
    const right = rewriteNnfStep(node.b);
    if (right) {
      return {
        ast: { type: node.type, a: node.a, b: right.ast },
        law: right.law,
        detail: right.detail,
      };
    }
    return null;
  }
  return null;
}

const NNF_STEP_LIMIT = 200;

export function nnfTrail(ast: Logic.PropAst): NnfDerivation {
  const original = formatGrouped(ast);
  const target = toNnf(ast);
  let current = ast;
  let truncated = false;
  const steps: NnfStep[] = [];
  let next = rewriteNnfStep(current);
  while (next) {
    if (steps.length >= NNF_STEP_LIMIT) {
      current = target;
      truncated = true;
      steps.push({
        number: steps.length + 1,
        law: "Остальные замены",
        detail: "Оставшиеся подформулы приводятся теми же законами.",
        formula: formatGrouped(current),
        tex: Logic.toTex(current),
      });
      break;
    }
    current = next.ast;
    steps.push({
      number: steps.length + 1,
      law: next.law,
      detail: next.detail,
      formula: formatGrouped(current),
      tex: Logic.toTex(current),
    });
    next = rewriteNnfStep(current);
  }
  return {
    original,
    ast: current,
    display: formatGrouped(current),
    tex: Logic.toTex(current),
    alreadyNnf: steps.length === 0,
    truncated,
    steps,
  };
}

export interface CanonicalLiteral {
  variable: string;
  negated: boolean;
  display: string;
}

export interface CanonicalTerm {
  kind: "minterm" | "maxterm";
  row: number;
  index: number;
  label: string;
  bits: number[];
  assignment: string;
  literals: CanonicalLiteral[];
  display: string;
  tex: string;
  literalCount: number;
}

export interface CanonicalForm {
  kind: "dnf" | "cnf";
  terms: CanonicalTerm[];
  count: number;
  literalCount: number;
  display: string;
  tex: string;
}

export interface CanonicalForms {
  vars: string[];
  rows: number;
  dnf: CanonicalForm;
  cnf: CanonicalForm;
  minterms: number[];
  maxterms: number[];
  totalTerms: number;
  totalLiterals: number;
}

function makeCanonicalTerm(kind: "minterm" | "maxterm", row: number, vars: string[], bits: number[]): CanonicalTerm {
  const literals: CanonicalLiteral[] = vars.map((variable, index) => {
    const bit = bits[index] ?? 0;
    const negated = kind === "minterm" ? bit === 0 : bit === 1;
    return {
      variable,
      negated,
      display: negated ? "¬" + variable : variable,
    };
  });
  const joiner = kind === "minterm" ? " ∧ " : " ∨ ";
  const empty = kind === "minterm" ? "⊤" : "⊥";
  const display = literals.length ? literals.map((literal) => literal.display).join(joiner) : empty;
  const texJoiner = kind === "minterm" ? " \\land " : " \\lor ";
  const tex = literals.length
    ? literals.map((literal) => (literal.negated ? "\\neg " + literal.variable : literal.variable)).join(texJoiner)
    : kind === "minterm"
      ? "\\top"
      : "\\bot";
  return {
    kind,
    row,
    index: row,
    label: (kind === "minterm" ? "m" : "M") + row,
    bits: bits.slice(),
    assignment: formatAssignment(vars, bits),
    literals,
    display,
    tex,
    literalCount: literals.length,
  };
}

export function canonicalTermNote(kind: "minterm" | "maxterm"): string {
  if (kind === "minterm") {
    return "Конъюнкция равна 1 только на этом наборе; на нём f = 1. На остальных строках f может быть и 0, и 1: за это отвечают остальные минтермы СДНФ.";
  }
  return "Дизъюнкция равна 0 только на этом наборе; на нём f = 0. На остальных строках f может быть и 0, и 1: за это отвечают остальные макстермы СКНФ.";
}

function renderCanonicalForm(
  kind: "dnf" | "cnf",
  terms: CanonicalTerm[],
): { display: string; tex: string; literalCount: number } {
  const literalCount = terms.reduce((sum, term) => sum + term.literalCount, 0);
  if (!terms.length) {
    return { display: kind === "dnf" ? "⊥" : "⊤", tex: kind === "dnf" ? "\\bot" : "\\top", literalCount };
  }
  const joiner = kind === "dnf" ? " ∨ " : " ∧ ";
  const texJoiner = kind === "dnf" ? " \\lor " : " \\land ";
  const parts = terms.map((term) =>
    terms.length > 1 && term.literalCount > 1 ? "(" + term.display + ")" : term.display,
  );
  const texParts = terms.map((term) => (terms.length > 1 && term.literalCount > 1 ? "(" + term.tex + ")" : term.tex));
  return { display: parts.join(joiner), tex: texParts.join(texJoiner), literalCount };
}

export function canonicalForms(ast: Logic.PropAst, providedTable?: Logic.TruthTable): CanonicalForms {
  const table = providedTable ?? Logic.truthTable(ast);
  const vars = table.vars.slice();
  const minterms: CanonicalTerm[] = [];
  const maxterms: CanonicalTerm[] = [];
  for (let row = 0; row < table.rows.length; row++) {
    const data = table.rows[row];
    if (data.value) minterms.push(makeCanonicalTerm("minterm", row, vars, data.bits));
    else maxterms.push(makeCanonicalTerm("maxterm", row, vars, data.bits));
  }
  const dnf = renderCanonicalForm("dnf", minterms);
  const cnf = renderCanonicalForm("cnf", maxterms);
  return {
    vars,
    rows: table.rows.length,
    dnf: {
      kind: "dnf",
      terms: minterms,
      count: minterms.length,
      literalCount: dnf.literalCount,
      display: dnf.display,
      tex: dnf.tex,
    },
    cnf: {
      kind: "cnf",
      terms: maxterms,
      count: maxterms.length,
      literalCount: cnf.literalCount,
      display: cnf.display,
      tex: cnf.tex,
    },
    minterms: minterms.map((term) => term.row),
    maxterms: maxterms.map((term) => term.row),
    totalTerms: minterms.length + maxterms.length,
    totalLiterals: dnf.literalCount + cnf.literalCount,
  };
}

export interface NormalFormAnalysis {
  nnf: NnfDerivation;
  canonical: CanonicalForms;
  verified: boolean;
}

export function analyzeNormalForms(ast: Logic.PropAst, providedTable?: Logic.TruthTable): NormalFormAnalysis {
  const table = providedTable ?? Logic.truthTable(ast);
  const nnf = nnfTrail(ast);
  const canonical = canonicalForms(ast, table);
  const nnfTable = Logic.truthTable(nnf.ast, table.vars);
  const verified =
    table.rows.length === nnfTable.rows.length &&
    table.rows.every((row, index) => row.value === nnfTable.rows[index].value);
  return { nnf, canonical, verified };
}

export interface AnnotatedStep {
  expr: string;
  value: 0 | 1;
  rule: string;
}

export interface AnnotatedNode {
  label: string;
  expr: string;
  value: 0 | 1;
  rule: string;
  children: AnnotatedNode[];
}

export interface AnnotatedEvaluation {
  rowIndex: number;
  vars: string[];
  bits: number[];
  assignment: string;
  value: 0 | 1;
  tree: AnnotatedNode;
  steps: AnnotatedStep[];
}

export function evaluateAnnotatedRow(
  ast: Logic.PropAst,
  table: Logic.TruthTable,
  rowIndex?: number,
): AnnotatedEvaluation {
  const fallback = defaultEvaluationRow(table);
  const index = rowIndex !== undefined && rowIndex >= 0 && rowIndex < table.rows.length ? rowIndex : fallback;
  const row = table.rows[index];
  const steps: AnnotatedStep[] = [];
  const bit = (value: boolean): 0 | 1 => (value ? 1 : 0);

  function annotate(node: Logic.PropAst): AnnotatedNode {
    if (node.type === "const") {
      const value = bit(node.value);
      const expr = formatGrouped(node);
      const rule = node.value ? "⊤" : "⊥";
      steps.push({ expr, value, rule });
      return { label: expr, expr, value, rule, children: [] };
    }
    if (node.type === "var") {
      const value = bit(Boolean(row.env[node.name]));
      const rule = node.name + " = " + value;
      steps.push({ expr: node.name, value, rule });
      return { label: node.name, expr: node.name, value, rule, children: [] };
    }
    const expr = formatGrouped(node);
    if (node.type === "not") {
      const child = annotate(node.a);
      const value = bit(child.value === 0);
      const rule = "1 − " + child.value + " = " + value;
      steps.push({ expr, value, rule });
      return { label: "¬", expr, value, rule, children: [child] };
    }
    const left = annotate(node.a);
    const right = annotate(node.b);
    let label: string;
    let value: 0 | 1;
    let rule: string;
    if (node.type === "and") {
      label = "∧";
      value = bit(left.value === 1 && right.value === 1);
      rule = "min(" + left.value + ", " + right.value + ") = " + value;
    } else if (node.type === "or") {
      label = "∨";
      value = bit(left.value === 1 || right.value === 1);
      rule = "max(" + left.value + ", " + right.value + ") = " + value;
    } else if (node.type === "impl") {
      label = "→";
      value = bit(left.value === 0 || right.value === 1);
      rule = "max(1 − " + left.value + ", " + right.value + ") = " + value;
    } else {
      label = "↔";
      value = bit(left.value === right.value);
      rule = "1 − |" + left.value + " − " + right.value + "| = " + value;
    }
    steps.push({ expr, value, rule });
    return { label, expr, value, rule, children: [left, right] };
  }

  const tree = annotate(ast);
  return {
    rowIndex: index,
    vars: table.vars.slice(),
    bits: row.bits.slice(),
    assignment: formatAssignment(table.vars, row.bits),
    value: tree.value,
    tree,
    steps,
  };
}

export function analyzeFormula(
  input: string,
  providedAst?: Logic.PropAst,
  providedTable?: Logic.TruthTable,
): FormulaTrail {
  const ast = providedAst ?? Logic.parse(input);
  const { source, tokens } = tokenizeFormula(input);
  const normalized = source.trim().replace(/\s+/g, " ");
  const tokenList = formatTokenRange(tokens, 0, tokens.length);
  const grouped = formatGrouped(ast);
  const postfix = toPostfix(ast);
  const stats = treeStats(ast);
  const table = providedTable ?? Logic.truthTable(ast);
  const evaluation = buildEvaluation(ast, table);
  const annotated = evaluateAnnotatedRow(ast, table);
  const normalForms = analyzeNormalForms(ast, table);
  const warnings = analyzeWarnings(source, tokens);

  const names = tokens.filter((token) => token.type === "name").length;
  const consts = tokens.filter((token) => token.type === "const").length;
  const connectives = tokens.filter((token) => token.type === "not" || isBinaryType(token.type)).length;
  const parens = tokens.filter((token) => token.type === "lparen" || token.type === "rparen").length;
  const tokenDetail =
    tokens.length +
    " " +
    pluralRu(tokens.length, "токен", "токена", "токенов") +
    ": " +
    names +
    " перем., " +
    consts +
    " конст., " +
    connectives +
    " связок, " +
    parens +
    " скобок.";
  const selectionNote = evaluation.value === 1 ? "первая истинная строка таблицы" : "первая строка таблицы";
  const evalResult = evaluation.steps.map((step) => step.expr + " = " + step.value).join("; ");
  const precedenceSummary =
    "Приоритеты связок: " + PRECEDENCE_CHAIN + ". Группировка по дереву разбора: " + grouped + ".";

  const steps: ParseTrailStep[] = [
    {
      number: 1,
      title: "Нормализация",
      detail: "Юникод-связки и слова-константы приведены к внутренней ASCII-записи парсера.",
      result: normalized || "(пусто)",
    },
    {
      number: 2,
      title: "Токенизация",
      detail: tokenDetail,
      result: tokenList || "(нет токенов)",
    },
    {
      number: 3,
      title: "Приоритеты",
      detail:
        "Порядок: " + PRECEDENCE_CHAIN + "; импликация правоассоциативна. Явные скобки сохраняют заданную группировку.",
      result: grouped,
    },
    {
      number: 4,
      title: "Дерево разбора",
      detail:
        stats.nodes +
        " " +
        pluralRu(stats.nodes, "узел", "узла", "узлов") +
        ", глубина " +
        stats.depth +
        ", листьев " +
        stats.leaves +
        "; постфиксный обход задаёт порядок вычисления.",
      result: postfix,
    },
    {
      number: 5,
      title: "Вычисление",
      detail: "Набор " + evaluation.assignment + " (" + selectionNote + "); подформулы вычисляются снизу вверх.",
      result: evalResult,
    },
  ];

  return {
    normalized,
    tokens,
    tokenList,
    precedence: PRECEDENCE_CHAIN,
    precedenceSummary,
    grouped,
    postfix,
    nodeCount: stats.nodes,
    depth: stats.depth,
    evaluation,
    annotated,
    normalForms,
    warnings,
    steps,
  };
}
