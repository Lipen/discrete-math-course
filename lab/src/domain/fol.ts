/* First-order formulas over a finite model with P, Q and R. */

export type Term =
  | { type: "const"; value: number }
  | { type: "var"; name: string }
  | { type: "fn"; name: string; args: Term[] };

export type Atom = { type: "atom"; pred: "P" | "Q" | "R"; args: Term[] } | { type: "eq"; a: Term; b: Term };

export type Formula =
  | { type: "const"; value: boolean }
  | Atom
  | { type: "not"; a: Formula }
  | { type: "and"; a: Formula; b: Formula }
  | { type: "or"; a: Formula; b: Formula }
  | { type: "impl"; a: Formula; b: Formula }
  | { type: "iff"; a: Formula; b: Formula }
  | { type: "forall"; variable: string; body: Formula }
  | { type: "exists"; variable: string; body: Formula };

export type Env = Record<string, number>;

export interface Model {
  domain: number[];
  preds: {
    P: Set<number>;
    Q: Set<number>;
    R: Set<string>;
  };
}

export interface QuantifierRow {
  value: number;
  truth: boolean;
}

export type QuantifierNode = Extract<Formula, { type: "forall" | "exists" }>;

export interface QuantifierScope {
  index: number;
  node: QuantifierNode;
  type: "forall" | "exists";
  variable: string;
  body: Formula;
  depth: number;
}

const PREC: Record<Formula["type"], number> = {
  iff: 1,
  impl: 2,
  or: 3,
  and: 4,
  not: 5,
  forall: 6,
  exists: 6,
  atom: 7,
  const: 7,
  eq: 7,
};

/** Quantifiers bind tighter than any connective in the parser, so render them parenthesized there. */
const QUANT_PREC = 0.5;

export function formulaPrecedence(ast: Formula): number {
  if (ast.type === "forall" || ast.type === "exists") return QUANT_PREC;
  return PREC[ast.type] || 0;
}

export function precedenceOfType(type: Formula["type"]): number {
  if (type === "forall" || type === "exists") return QUANT_PREC;
  return PREC[type] || 0;
}

export function quantifierBodyNeedsParens(body: Formula): boolean {
  return body.type === "and" || body.type === "or" || body.type === "impl" || body.type === "iff";
}

function quantifierBody(body: Formula): string {
  const text = toTex(body);
  return quantifierBodyNeedsParens(body) ? "\\left(" + text + "\\right)" : text;
}

/** Lists every quantifier occurrence in reading order together with the exact body in its scope. */
export function quantifierScopes(ast: Formula): QuantifierScope[] {
  const scopes: QuantifierScope[] = [];
  function walk(node: Formula, depth: number): void {
    if (node.type === "forall" || node.type === "exists") {
      scopes.push({
        index: scopes.length,
        node,
        type: node.type,
        variable: node.variable,
        body: node.body,
        depth,
      });
      walk(node.body, depth + 1);
      return;
    }
    if (node.type === "not") {
      walk(node.a, depth);
      return;
    }
    if (node.type === "and" || node.type === "or" || node.type === "impl" || node.type === "iff") {
      walk(node.a, depth);
      walk(node.b, depth);
    }
  }
  walk(ast, 0);
  return scopes;
}

type Token =
  | { type: "(" | ")" | "," | "=" }
  | { type: "not" | "and" | "or" | "impl" | "iff" | "forall" | "exists" | "true" | "false" }
  | { type: "number"; value: number }
  | { type: "name"; value: string };

export function normalize(input: string): string {
  return String(input || "")
    .replace(/∀/g, " forall ")
    .replace(/∃/g, " exists ")
    .replace(/↔/g, "<->")
    .replace(/⇔/g, "<->")
    .replace(/→/g, "->")
    .replace(/⇒/g, "->")
    .replace(/∧/g, "&")
    .replace(/∨/g, "|")
    .replace(/¬/g, "!")
    .replace(/⊤/g, "true")
    .replace(/⊥/g, "false");
}

function tokenize(input: string): Token[] {
  const source = normalize(input);
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "(" || ch === ")" || ch === "," || ch === "=") {
      tokens.push({ type: ch });
      i++;
      continue;
    }
    if (ch === "!") {
      tokens.push({ type: "not" });
      i++;
      continue;
    }
    if (ch === "&") {
      tokens.push({ type: "and" });
      i++;
      continue;
    }
    if (ch === "|") {
      tokens.push({ type: "or" });
      i++;
      continue;
    }
    if (source.startsWith("<->", i)) {
      tokens.push({ type: "iff" });
      i += 3;
      continue;
    }
    if (source.startsWith("->", i)) {
      tokens.push({ type: "impl" });
      i += 2;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < source.length && /[0-9]/.test(source[j])) j++;
      tokens.push({ type: "number", value: Number(source.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < source.length && /[A-Za-z0-9_]/.test(source[j])) j++;
      const name = source.slice(i, j);
      const lower = name.toLowerCase();
      if (lower === "forall" || lower === "exists" || lower === "true" || lower === "false") {
        tokens.push({ type: lower });
      } else {
        tokens.push({ type: "name", value: name });
      }
      i = j;
      continue;
    }
    throw new Error("Неизвестный символ: " + ch);
  }
  return tokens;
}

export function parse(input: string): Formula {
  const tokens = tokenize(input);
  let pos = 0;

  function peek(type: Token["type"]): boolean {
    return Boolean(tokens[pos] && tokens[pos].type === type);
  }
  function take(type: Token["type"]): Token {
    if (!peek(type)) throw new Error("Ожидалось " + type);
    return tokens[pos++];
  }

  function parseIff(): Formula {
    let left = parseImpl();
    while (peek("iff")) {
      pos++;
      left = { type: "iff", a: left, b: parseImpl() };
    }
    return left;
  }

  function parseImpl(): Formula {
    const left = parseOr();
    if (peek("impl")) {
      pos++;
      return { type: "impl", a: left, b: parseImpl() };
    }
    return left;
  }

  function parseOr(): Formula {
    let left = parseAnd();
    while (peek("or")) {
      pos++;
      left = { type: "or", a: left, b: parseAnd() };
    }
    return left;
  }

  function parseAnd(): Formula {
    let left = parseUnary();
    while (peek("and")) {
      pos++;
      left = { type: "and", a: left, b: parseUnary() };
    }
    return left;
  }

  function parseUnary(): Formula {
    if (peek("not")) {
      pos++;
      return { type: "not", a: parseUnary() };
    }
    if (peek("forall") || peek("exists")) {
      const token = tokens[pos++];
      if (token.type !== "forall" && token.type !== "exists") throw new Error("Ожидался квантор.");
      const variable = take("name");
      if (variable.type !== "name") throw new Error("Ожидалась переменная квантора.");
      return { type: token.type, variable: variable.value, body: parseUnary() };
    }
    return parseAtomFormula();
  }

  function parseTerm(): Term {
    if (peek("number")) {
      const token = tokens[pos++];
      if (token.type !== "number") throw new Error("Ожидалось число.");
      return { type: "const", value: token.value };
    }
    if (peek("name")) {
      const token = tokens[pos++];
      if (token.type !== "name") throw new Error("Ожидалось имя переменной.");
      return { type: "var", name: token.value };
    }
    throw new Error("Ожидался терм: переменная или число.");
  }

  function parseAtomFormula(): Formula {
    if (peek("(")) {
      pos++;
      const formula = parseIff();
      take(")");
      return formula;
    }
    if (peek("true") || peek("false")) {
      return { type: "const", value: tokens[pos++].type === "true" };
    }
    if (peek("name")) {
      const head = tokens[pos];
      if (head.type !== "name") throw new Error("Ожидалось имя предиката.");
      const name = head.value;
      if (tokens[pos + 1] && tokens[pos + 1].type === "(") {
        pos += 2;
        const args: Term[] = [];
        if (!peek(")")) {
          args.push(parseTerm());
          while (peek(",")) {
            pos++;
            args.push(parseTerm());
          }
        }
        take(")");
        if (name === "P" || name === "Q") {
          if (args.length !== 1) throw new Error(name + " требует один аргумент.");
          return { type: "atom", pred: name, args };
        }
        if (name === "R") {
          if (args.length !== 2) throw new Error("R требует два аргумента.");
          return { type: "atom", pred: name, args };
        }
        throw new Error("Неизвестный предикат: " + name + ". Доступны P, Q, R.");
      }
      const term = parseTerm();
      if (peek("=")) {
        pos++;
        return { type: "eq", a: term, b: parseTerm() };
      }
      throw new Error("После терма ожидалось =.");
    }
    throw new Error("Ожидалась атомарная формула.");
  }

  if (tokens.length === 0) throw new Error("Пустая формула.");
  const ast = parseIff();
  if (pos !== tokens.length) throw new Error("Лишний фрагмент формулы.");
  return ast;
}

function collectTermFreeVars(term: Term, boundSet: Set<string>, out: Set<string>): void {
  if (term.type === "var") {
    if (!boundSet.has(term.name)) out.add(term.name);
    return;
  }
  if (term.type === "fn") {
    for (const arg of term.args) collectTermFreeVars(arg, boundSet, out);
  }
}

export function freeVars(ast: Formula, bound?: Set<string>): Set<string> {
  const boundSet = bound || new Set<string>();
  const out = new Set<string>();
  if (ast.type === "atom" || ast.type === "eq") {
    const terms: Term[] = ast.type === "atom" ? ast.args : [ast.a, ast.b];
    for (const term of terms) {
      if (term) collectTermFreeVars(term, boundSet, out);
    }
  } else if (ast.type === "not") {
    for (const name of freeVars(ast.a, boundSet)) out.add(name);
  } else if (ast.type === "forall" || ast.type === "exists") {
    const next = new Set(boundSet);
    next.add(ast.variable);
    for (const name of freeVars(ast.body, next)) out.add(name);
  } else if (ast.type === "and" || ast.type === "or" || ast.type === "impl" || ast.type === "iff") {
    for (const name of freeVars(ast.a, boundSet)) out.add(name);
    for (const name of freeVars(ast.b, boundSet)) out.add(name);
  }
  return out;
}

function termValue(term: Term, env: Env): number {
  if (term.type === "const") return term.value;
  if (term.type === "fn") throw new Error("Сколемовский терм не вычисляется в конечной модели.");
  if (!(term.name in env)) throw new Error("Свободная переменная: " + term.name);
  return env[term.name];
}

export function evalFormula(ast: Formula, env: Env, model: Model): boolean {
  switch (ast.type) {
    case "const":
      return ast.value;
    case "atom": {
      if (ast.pred === "P" || ast.pred === "Q") {
        return model.preds[ast.pred].has(termValue(ast.args[0], env));
      }
      const a = termValue(ast.args[0], env);
      const b = termValue(ast.args[1], env);
      return model.preds.R.has(a + "," + b);
    }
    case "eq":
      return termValue(ast.a, env) === termValue(ast.b, env);
    case "not":
      return !evalFormula(ast.a, env, model);
    case "and":
      return evalFormula(ast.a, env, model) && evalFormula(ast.b, env, model);
    case "or":
      return evalFormula(ast.a, env, model) || evalFormula(ast.b, env, model);
    case "impl":
      return !evalFormula(ast.a, env, model) || evalFormula(ast.b, env, model);
    case "iff":
      return evalFormula(ast.a, env, model) === evalFormula(ast.b, env, model);
    case "forall":
      return model.domain.every((value) => evalFormula(ast.body, { ...env, [ast.variable]: value }, model));
    case "exists":
      return model.domain.some((value) => evalFormula(ast.body, { ...env, [ast.variable]: value }, model));
  }
}

function termTex(term: Term): string {
  if (term.type === "const") return String(term.value);
  if (term.type === "var") return term.name;
  return term.name + (term.args.length ? "(" + term.args.map(termTex).join(", ") + ")" : "");
}

export function toTex(ast: Formula, parentPrec?: number): string {
  const prec = formulaPrecedence(ast);
  let body: string;
  switch (ast.type) {
    case "const":
      body = ast.value ? "\\top" : "\\bot";
      break;
    case "eq":
      body = termTex(ast.a) + " = " + termTex(ast.b);
      break;
    case "atom":
      body = ast.pred + "(" + ast.args.map(termTex).join(", ") + ")";
      break;
    case "not":
      body = "\\neg " + toTex(ast.a, PREC.not);
      break;
    case "and":
      body = toTex(ast.a, PREC.and) + " \\land " + toTex(ast.b, PREC.and);
      break;
    case "or":
      body = toTex(ast.a, PREC.or) + " \\lor " + toTex(ast.b, PREC.or);
      break;
    case "impl":
      body = toTex(ast.a, PREC.impl + 1) + " \\to " + toTex(ast.b, PREC.impl);
      break;
    case "iff":
      body = toTex(ast.a, PREC.iff + 1) + " \\leftrightarrow " + toTex(ast.b, PREC.iff);
      break;
    case "forall":
      body = "\\forall " + ast.variable + "\\," + quantifierBody(ast.body);
      break;
    case "exists":
      body = "\\exists " + ast.variable + "\\," + quantifierBody(ast.body);
      break;
  }
  const needParens = parentPrec !== undefined && prec < parentPrec;
  return needParens ? "\\left(" + body + "\\right)" : body;
}

function termPlain(term: Term): string {
  if (term.type === "const") return String(term.value);
  if (term.type === "var") return term.name;
  return term.name + (term.args.length ? "(" + term.args.map(termPlain).join(", ") + ")" : "");
}

export function toPlain(ast: Formula, parentPrec?: number): string {
  const prec = formulaPrecedence(ast);
  let body: string;
  switch (ast.type) {
    case "const":
      body = ast.value ? "⊤" : "⊥";
      break;
    case "eq":
      body = termPlain(ast.a) + " = " + termPlain(ast.b);
      break;
    case "atom":
      body = ast.pred + "(" + ast.args.map(termPlain).join(", ") + ")";
      break;
    case "not":
      body = "¬" + toPlain(ast.a, PREC.not);
      break;
    case "and":
      body = toPlain(ast.a, PREC.and) + " ∧ " + toPlain(ast.b, PREC.and);
      break;
    case "or":
      body = toPlain(ast.a, PREC.or) + " ∨ " + toPlain(ast.b, PREC.or);
      break;
    case "impl":
      body = toPlain(ast.a, PREC.impl + 1) + " → " + toPlain(ast.b, PREC.impl);
      break;
    case "iff":
      body = toPlain(ast.a, PREC.iff + 1) + " ↔ " + toPlain(ast.b, PREC.iff);
      break;
    case "forall":
      body =
        "∀" +
        ast.variable +
        " " +
        (quantifierBodyNeedsParens(ast.body) ? "(" + toPlain(ast.body) + ")" : toPlain(ast.body));
      break;
    case "exists":
      body =
        "∃" +
        ast.variable +
        " " +
        (quantifierBodyNeedsParens(ast.body) ? "(" + toPlain(ast.body) + ")" : toPlain(ast.body));
      break;
  }
  const needParens = parentPrec !== undefined && prec < parentPrec;
  return needParens ? "(" + body + ")" : body;
}

export function initialModel(n: number): Model {
  return {
    domain: Array.from({ length: n }, (_, i) => i + 1),
    preds: {
      P: new Set([1]),
      Q: new Set(n > 1 ? [1, 2] : [1]),
      R: new Set(),
    },
  };
}

export function quantifierRows(ast: Formula, model: Model): QuantifierRow[] | null {
  if (ast.type !== "forall" && ast.type !== "exists") return null;
  return model.domain.map((value) => ({
    value,
    truth: evalFormula(ast.body, { [ast.variable]: value }, model),
  }));
}

/* ---------- Prenex normal form and Skolemization ---------- */

export type PrenexStepKind = "eliminate" | "negate" | "rename" | "pull";

export interface PrenexStep {
  kind: PrenexStepKind;
  title: string;
  detail: string;
  formula: Formula;
}

export interface PrenexPrefixItem {
  type: "forall" | "exists";
  variable: string;
}

export interface PrenexResult {
  formula: Formula;
  steps: PrenexStep[];
  prefix: PrenexPrefixItem[];
  matrix: Formula;
  renamed: boolean;
}

export interface SkolemSymbol {
  variable: string;
  kind: "const" | "function";
  name: string;
  args: string[];
}

export interface SkolemResult {
  formula: Formula;
  prefix: string[];
  matrix: Formula;
  symbols: SkolemSymbol[];
  clauses: Formula[];
}

type BinaryType = "and" | "or" | "impl" | "iff";

function binary(type: BinaryType, a: Formula, b: Formula): Formula {
  switch (type) {
    case "and":
      return { type: "and", a, b };
    case "or":
      return { type: "or", a, b };
    case "impl":
      return { type: "impl", a, b };
    case "iff":
      return { type: "iff", a, b };
  }
}

function quantified(type: "forall" | "exists", variable: string, body: Formula): Formula {
  return type === "forall" ? { type: "forall", variable, body } : { type: "exists", variable, body };
}

function isQuantifier(node: Formula): node is QuantifierNode {
  return node.type === "forall" || node.type === "exists";
}

function quantifierGlyph(type: "forall" | "exists"): string {
  return type === "forall" ? "∀" : "∃";
}

function connectiveGlyph(type: BinaryType): string {
  switch (type) {
    case "and":
      return "∧";
    case "or":
      return "∨";
    case "impl":
      return "→";
    case "iff":
      return "↔";
  }
}

interface EliminateCounts {
  impl: number;
  iff: number;
}

function addEliminateCounts(a: EliminateCounts, b: EliminateCounts, extra?: EliminateCounts): EliminateCounts {
  return {
    impl: a.impl + b.impl + (extra?.impl ?? 0),
    iff: a.iff + b.iff + (extra?.iff ?? 0),
  };
}

function eliminateConnectives(ast: Formula): { formula: Formula; counts: EliminateCounts } {
  switch (ast.type) {
    case "const":
    case "atom":
    case "eq":
      return { formula: ast, counts: { impl: 0, iff: 0 } };
    case "not": {
      const a = eliminateConnectives(ast.a);
      return { formula: { type: "not", a: a.formula }, counts: a.counts };
    }
    case "and":
    case "or": {
      const a = eliminateConnectives(ast.a);
      const b = eliminateConnectives(ast.b);
      return {
        formula: binary(ast.type, a.formula, b.formula),
        counts: addEliminateCounts(a.counts, b.counts),
      };
    }
    case "forall":
    case "exists": {
      const body = eliminateConnectives(ast.body);
      return {
        formula: quantified(ast.type, ast.variable, body.formula),
        counts: body.counts,
      };
    }
    case "impl": {
      const a = eliminateConnectives(ast.a);
      const b = eliminateConnectives(ast.b);
      return {
        formula: binary("or", { type: "not", a: a.formula }, b.formula),
        counts: addEliminateCounts(a.counts, b.counts, { impl: 1, iff: 0 }),
      };
    }
    case "iff": {
      const a = eliminateConnectives(ast.a);
      const b = eliminateConnectives(ast.b);
      return {
        formula: binary(
          "and",
          binary("or", { type: "not", a: a.formula }, b.formula),
          binary("or", { type: "not", a: b.formula }, a.formula),
        ),
        counts: addEliminateCounts(a.counts, b.counts, { impl: 0, iff: 1 }),
      };
    }
  }
}

interface NnfCounts {
  demorgan: number;
  quantifierFlip: number;
  doubleNegation: number;
  constants: number;
}

function emptyNnfCounts(): NnfCounts {
  return { demorgan: 0, quantifierFlip: 0, doubleNegation: 0, constants: 0 };
}

function addNnfCounts(a: NnfCounts, b: NnfCounts): NnfCounts {
  return {
    demorgan: a.demorgan + b.demorgan,
    quantifierFlip: a.quantifierFlip + b.quantifierFlip,
    doubleNegation: a.doubleNegation + b.doubleNegation,
    constants: a.constants + b.constants,
  };
}

function pushNegationToAtoms(ast: Formula, negated = false): { formula: Formula; counts: NnfCounts } {
  switch (ast.type) {
    case "const": {
      if (!negated) return { formula: ast, counts: emptyNnfCounts() };
      return {
        formula: { type: "const", value: !ast.value },
        counts: { ...emptyNnfCounts(), constants: 1 },
      };
    }
    case "atom":
    case "eq": {
      if (!negated) return { formula: ast, counts: emptyNnfCounts() };
      return { formula: { type: "not", a: ast }, counts: emptyNnfCounts() };
    }
    case "not": {
      const inner = pushNegationToAtoms(ast.a, !negated);
      if (!negated) return inner;
      return {
        formula: inner.formula,
        counts: { ...inner.counts, doubleNegation: inner.counts.doubleNegation + 1 },
      };
    }
    case "and":
    case "or": {
      const a = pushNegationToAtoms(ast.a, negated);
      const b = pushNegationToAtoms(ast.b, negated);
      const counts = addNnfCounts(a.counts, b.counts);
      if (!negated) {
        return { formula: binary(ast.type, a.formula, b.formula), counts };
      }
      const flipped = ast.type === "and" ? "or" : "and";
      return {
        formula: binary(flipped, a.formula, b.formula),
        counts: { ...counts, demorgan: counts.demorgan + 1 },
      };
    }
    case "forall":
    case "exists": {
      const body = pushNegationToAtoms(ast.body, negated);
      if (!negated) {
        return {
          formula: quantified(ast.type, ast.variable, body.formula),
          counts: body.counts,
        };
      }
      const flipped = ast.type === "forall" ? "exists" : "forall";
      return {
        formula: quantified(flipped, ast.variable, body.formula),
        counts: { ...body.counts, quantifierFlip: body.counts.quantifierFlip + 1 },
      };
    }
    case "impl": {
      if (!negated) {
        const a = pushNegationToAtoms(ast.a, true);
        const b = pushNegationToAtoms(ast.b, false);
        return {
          formula: binary("or", a.formula, b.formula),
          counts: addNnfCounts(a.counts, b.counts),
        };
      }
      const a = pushNegationToAtoms(ast.a, false);
      const b = pushNegationToAtoms(ast.b, true);
      return {
        formula: binary("and", a.formula, b.formula),
        counts: addNnfCounts(a.counts, b.counts),
      };
    }
    case "iff": {
      const left = pushNegationToAtoms({ type: "impl", a: ast.a, b: ast.b }, negated);
      const right = pushNegationToAtoms({ type: "impl", a: ast.b, b: ast.a }, negated);
      return {
        formula: binary(negated ? "or" : "and", left.formula, right.formula),
        counts: addNnfCounts(left.counts, right.counts),
      };
    }
  }
}

function collectTermVarNames(term: Term, out: Set<string>): void {
  if (term.type === "var") {
    out.add(term.name);
    return;
  }
  if (term.type === "fn") {
    out.add(term.name);
    for (const arg of term.args) collectTermVarNames(arg, out);
  }
}

function collectVarNames(ast: Formula, out = new Set<string>()): Set<string> {
  switch (ast.type) {
    case "const":
      return out;
    case "atom":
      for (const arg of ast.args) collectTermVarNames(arg, out);
      return out;
    case "eq":
      collectTermVarNames(ast.a, out);
      collectTermVarNames(ast.b, out);
      return out;
    case "not":
      return collectVarNames(ast.a, out);
    case "forall":
    case "exists":
      out.add(ast.variable);
      return collectVarNames(ast.body, out);
    case "and":
    case "or":
    case "impl":
    case "iff":
      collectVarNames(ast.a, out);
      return collectVarNames(ast.b, out);
  }
}

function renameBoundVariables(ast: Formula): {
  formula: Formula;
  renames: Array<{ from: string; to: string }>;
} {
  const forbidden = collectVarNames(ast);
  const free = freeVars(ast);
  const usedBinders = new Set<string>();
  const renames: Array<{ from: string; to: string }> = [];

  function fresh(base: string): string {
    let index = 1;
    let candidate = base + index;
    while (forbidden.has(candidate)) {
      index++;
      candidate = base + index;
    }
    forbidden.add(candidate);
    return candidate;
  }

  function renameTerm(term: Term, env: Map<string, string>): Term {
    if (term.type === "const") return term;
    if (term.type === "var") {
      const next = env.get(term.name);
      return next && next !== term.name ? { type: "var", name: next } : term;
    }
    return {
      type: "fn",
      name: term.name,
      args: term.args.map((arg) => renameTerm(arg, env)),
    };
  }

  function walk(node: Formula, env: Map<string, string>): Formula {
    switch (node.type) {
      case "const":
        return node;
      case "atom":
        return { type: "atom", pred: node.pred, args: node.args.map((arg) => renameTerm(arg, env)) };
      case "eq":
        return { type: "eq", a: renameTerm(node.a, env), b: renameTerm(node.b, env) };
      case "not":
        return { type: "not", a: walk(node.a, env) };
      case "and":
      case "or":
      case "impl":
      case "iff":
        return binary(node.type, walk(node.a, env), walk(node.b, env));
      case "forall":
      case "exists": {
        const original = node.variable;
        let nextName = original;
        if (free.has(original) || usedBinders.has(original)) {
          nextName = fresh(original);
        }
        usedBinders.add(nextName);
        if (nextName !== original) renames.push({ from: original, to: nextName });
        const nextEnv = new Map(env);
        nextEnv.set(original, nextName);
        return quantified(node.type, nextName, walk(node.body, nextEnv));
      }
    }
  }

  return { formula: walk(ast, new Map<string, string>()), renames };
}

function pullOneQuantifier(node: Formula): { formula: Formula; changed: boolean; detail: string } {
  if (node.type === "and" || node.type === "or") {
    if (isQuantifier(node.a) && !freeVars(node.b).has(node.a.variable)) {
      const q = node.a;
      return {
        formula: quantified(q.type, q.variable, binary(node.type, q.body, node.b)),
        changed: true,
        detail:
          quantifierGlyph(q.type) +
          q.variable +
          " вынесен через " +
          connectiveGlyph(node.type) +
          ": переменная не входит в другую часть.",
      };
    }
    if (isQuantifier(node.b) && !freeVars(node.a).has(node.b.variable)) {
      const q = node.b;
      return {
        formula: quantified(q.type, q.variable, binary(node.type, node.a, q.body)),
        changed: true,
        detail:
          quantifierGlyph(q.type) +
          q.variable +
          " вынесен через " +
          connectiveGlyph(node.type) +
          ": переменная не входит в другую часть.",
      };
    }
  }
  if (node.type === "and" || node.type === "or" || node.type === "impl" || node.type === "iff") {
    const left = pullOneQuantifier(node.a);
    if (left.changed) {
      return {
        formula: binary(node.type, left.formula, node.b),
        changed: true,
        detail: left.detail,
      };
    }
    const right = pullOneQuantifier(node.b);
    if (right.changed) {
      return {
        formula: binary(node.type, node.a, right.formula),
        changed: true,
        detail: right.detail,
      };
    }
    return { formula: node, changed: false, detail: "" };
  }
  if (node.type === "forall" || node.type === "exists") {
    const body = pullOneQuantifier(node.body);
    if (!body.changed) return { formula: node, changed: false, detail: "" };
    return {
      formula: quantified(node.type, node.variable, body.formula),
      changed: true,
      detail: body.detail,
    };
  }
  if (node.type === "not") {
    const a = pullOneQuantifier(node.a);
    if (!a.changed) return { formula: node, changed: false, detail: "" };
    return { formula: { type: "not", a: a.formula }, changed: true, detail: a.detail };
  }
  return { formula: node, changed: false, detail: "" };
}

function peelPrenex(ast: Formula): { prefix: PrenexPrefixItem[]; matrix: Formula } {
  const prefix: PrenexPrefixItem[] = [];
  let current = ast;
  while (current.type === "forall" || current.type === "exists") {
    prefix.push({ type: current.type, variable: current.variable });
    current = current.body;
  }
  return { prefix, matrix: current };
}

export function prenexNormalForm(ast: Formula): PrenexResult {
  const steps: PrenexStep[] = [];

  const eliminated = eliminateConnectives(ast);
  let current = eliminated.formula;
  if (eliminated.counts.impl > 0 || eliminated.counts.iff > 0) {
    const parts: string[] = [];
    if (eliminated.counts.impl > 0) parts.push("→: " + eliminated.counts.impl);
    if (eliminated.counts.iff > 0) parts.push("↔: " + eliminated.counts.iff);
    steps.push({
      kind: "eliminate",
      title: "Убрать импликации и эквивалентности",
      detail: "Заменено правил: " + parts.join(", ") + ".",
      formula: current,
    });
  }

  const nnf = pushNegationToAtoms(current);
  current = nnf.formula;
  if (
    nnf.counts.demorgan > 0 ||
    nnf.counts.quantifierFlip > 0 ||
    nnf.counts.doubleNegation > 0 ||
    nnf.counts.constants > 0
  ) {
    const parts: string[] = [];
    if (nnf.counts.quantifierFlip > 0) {
      parts.push("¬∀x → ∃x¬, ¬∃x → ∀x¬ (" + nnf.counts.quantifierFlip + ")");
    }
    if (nnf.counts.demorgan > 0) parts.push("законы де Моргана (" + nnf.counts.demorgan + ")");
    if (nnf.counts.doubleNegation > 0) parts.push("двойное отрицание (" + nnf.counts.doubleNegation + ")");
    if (nnf.counts.constants > 0) parts.push("отрицание константы (" + nnf.counts.constants + ")");
    steps.push({
      kind: "negate",
      title: "Пронести отрицание к атомам",
      detail: parts.join("; ") + ".",
      formula: current,
    });
  }

  const renamed = renameBoundVariables(current);
  current = renamed.formula;
  if (renamed.renames.length > 0) {
    steps.push({
      kind: "rename",
      title: "Переименовать связанные переменные",
      detail:
        renamed.renames.map((item) => item.from + " → " + item.to).join(", ") +
        ": у каждого квантора своя переменная и нет захвата свободных.",
      formula: current,
    });
  }

  while (true) {
    const pulled = pullOneQuantifier(current);
    if (!pulled.changed) break;
    current = pulled.formula;
    steps.push({
      kind: "pull",
      title: "Вынести квантор в префикс",
      detail: pulled.detail,
      formula: current,
    });
  }

  const { prefix, matrix } = peelPrenex(current);
  return {
    formula: current,
    steps,
    prefix,
    matrix,
    renamed: renamed.renames.length > 0,
  };
}

function substituteTerm(term: Term, map: Map<string, Term>): Term {
  if (term.type === "const") return term;
  if (term.type === "var") return map.get(term.name) ?? term;
  return {
    type: "fn",
    name: term.name,
    args: term.args.map((arg) => substituteTerm(arg, map)),
  };
}

function substituteSkolemTerms(node: Formula, map: Map<string, Term>): Formula {
  switch (node.type) {
    case "const":
      return node;
    case "atom":
      return {
        type: "atom",
        pred: node.pred,
        args: node.args.map((arg) => substituteTerm(arg, map)),
      };
    case "eq":
      return { type: "eq", a: substituteTerm(node.a, map), b: substituteTerm(node.b, map) };
    case "not":
      return { type: "not", a: substituteSkolemTerms(node.a, map) };
    case "and":
    case "or":
    case "impl":
    case "iff":
      return binary(node.type, substituteSkolemTerms(node.a, map), substituteSkolemTerms(node.b, map));
    case "forall":
    case "exists":
      return quantified(node.type, node.variable, substituteSkolemTerms(node.body, map));
  }
}

function buildClause(literals: Formula[]): Formula {
  if (literals.length === 0) return { type: "const", value: false };
  let result = literals[0];
  for (let i = 1; i < literals.length; i++) {
    result = binary("or", result, literals[i]);
  }
  return result;
}

function cnfClauses(node: Formula): Formula[][] {
  switch (node.type) {
    case "const":
      return node.value ? [] : [[]];
    case "atom":
    case "eq":
      return [[node]];
    case "not":
      if (node.a.type === "atom" || node.a.type === "eq") return [[node]];
      return cnfClauses(pushNegationToAtoms(node).formula);
    case "and":
      return [...cnfClauses(node.a), ...cnfClauses(node.b)];
    case "or": {
      const left = cnfClauses(node.a);
      const right = cnfClauses(node.b);
      const out: Formula[][] = [];
      for (const a of left) {
        for (const b of right) out.push([...a, ...b]);
      }
      return out;
    }
    case "impl":
      return cnfClauses(pushNegationToAtoms(node).formula);
    case "iff":
      return cnfClauses(pushNegationToAtoms(node).formula);
    case "forall":
    case "exists":
      throw new Error("Матрица для дизъюнктов не должна содержать кванторов.");
  }
}

/** Clause form of a quantifier-free matrix: each returned formula is one disjunction of literals. */
export function clausesOf(matrix: Formula): Formula[] {
  const normalized = pushNegationToAtoms(eliminateConnectives(matrix).formula).formula;
  const raw = cnfClauses(normalized);
  const clauses: Formula[] = [];
  const seenClauses = new Set<string>();
  for (const rawClause of raw) {
    const seenLiterals = new Set<string>();
    const literals: Formula[] = [];
    for (const literal of rawClause) {
      const key = toPlain(literal);
      if (seenLiterals.has(key)) continue;
      seenLiterals.add(key);
      literals.push(literal);
    }
    const clause = buildClause(literals);
    const clauseKey = toPlain(clause);
    if (seenClauses.has(clauseKey)) continue;
    seenClauses.add(clauseKey);
    clauses.push(clause);
  }
  return clauses;
}

/** Skolemizes a formula that is already in prenex normal form. */
export function skolemizePrenex(pnf: Formula): SkolemResult {
  const { prefix, matrix } = peelPrenex(pnf);
  const forbidden = collectVarNames(pnf);
  const universal: string[] = [];
  const symbols: SkolemSymbol[] = [];
  const substitution = new Map<string, Term>();

  function freshConstant(): string {
    if (!forbidden.has("c")) {
      forbidden.add("c");
      return "c";
    }
    let index = 1;
    while (forbidden.has("c" + index)) index++;
    const name = "c" + index;
    forbidden.add(name);
    return name;
  }

  function freshFunction(): string {
    const bases = ["f", "g", "h"];
    for (const base of bases) {
      if (!forbidden.has(base)) {
        forbidden.add(base);
        return base;
      }
    }
    let index = 1;
    while (true) {
      for (const base of bases) {
        const candidate = base + index;
        if (!forbidden.has(candidate)) {
          forbidden.add(candidate);
          return candidate;
        }
      }
      index++;
    }
  }

  for (const item of prefix) {
    if (item.type === "forall") {
      universal.push(item.variable);
      continue;
    }
    if (universal.length === 0) {
      const name = freshConstant();
      const term: Term = { type: "fn", name, args: [] };
      substitution.set(item.variable, term);
      symbols.push({ variable: item.variable, kind: "const", name, args: [] });
    } else {
      const name = freshFunction();
      const args = [...universal];
      const term: Term = {
        type: "fn",
        name,
        args: args.map((variable) => ({ type: "var", name: variable })),
      };
      substitution.set(item.variable, term);
      symbols.push({ variable: item.variable, kind: "function", name, args });
    }
  }

  const skolemMatrix = substituteSkolemTerms(matrix, substitution);
  let formula: Formula = skolemMatrix;
  for (let i = universal.length - 1; i >= 0; i--) {
    formula = quantified("forall", universal[i], formula);
  }
  return {
    formula,
    prefix: universal,
    matrix: skolemMatrix,
    symbols,
    clauses: clausesOf(skolemMatrix),
  };
}

/** Converts any formula to PNF and then Skolemizes it. */
export function skolemize(ast: Formula): SkolemResult {
  return skolemizePrenex(prenexNormalForm(ast).formula);
}
