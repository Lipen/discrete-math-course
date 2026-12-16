/* Finite functions: fibers, information losses and exact counts. */

export type Mapping = Record<number, number>;

/** One codomain value together with the domain elements that map to it. */
export interface Fiber {
  value: number;
  preimage: number[];
}

export interface Facts {
  image: number[];
  fibers: Fiber[];
  /** Domain elements beyond one per image value. */
  collisions: number;
  /** Codomain values without a preimage. */
  gaps: number;
  injective: boolean;
  surjective: boolean;
  bijective: boolean;
}

export interface Counts {
  functions: number;
  injections: number;
  surjections: number;
  bijections: number;
}

/** Two distinct domain elements that share one value. */
export interface CollisionWitness {
  value: number;
  first: number;
  second: number;
}

/** One composition identity checked on every element of its set. */
export interface IdentityCheck {
  holds: boolean;
  checked: number;
  failures: number[];
}

export interface InverseAnalysis {
  bijective: boolean;
  /** Inverse pairs `[y, x]` ordered by value; empty when there is no inverse. */
  pairs: Array<[number, number]>;
  /** First concrete collision, or null when injective. */
  collision: CollisionWitness | null;
  /** Codomain values with an empty preimage. */
  gaps: number[];
  /** `f^{-1} ∘ f = id_A` checked on every domain element; null without inverse. */
  left: IdentityCheck | null;
  /** `f ∘ f^{-1} = id_B` checked on every codomain element; null without inverse. */
  right: IdentityCheck | null;
}

export type SecondMapKind = "identity" | "cycle" | "constant";

export function range(n: number): number[] {
  const out: number[] = [];
  for (let i = 1; i <= n; i++) out.push(i);
  return out;
}

/** Fibers of `mapping` over `codomain`, and the two losses they cause. */
export function facts(mapping: Mapping, domain: number[], codomain: number[]): Facts {
  const values = domain.map((x) => mapping[x]);
  const fibers = codomain.map((value) => ({
    value,
    preimage: domain.filter((x) => mapping[x] === value),
  }));
  const image = fibers.filter((fiber) => fiber.preimage.length > 0).map((fiber) => fiber.value);
  const injective = new Set(values).size === values.length;
  const surjective = codomain.every((value) => values.includes(value));
  return {
    image,
    fibers,
    collisions: domain.length - image.length,
    gaps: codomain.length - image.length,
    injective,
    surjective,
    bijective: injective && surjective,
  };
}

/** Pairs of the inverse map, ordered by value. */
export function inversePairs(mapping: Mapping, domain: number[]): Array<[number, number]> {
  return domain.map((x) => [mapping[x], x] as [number, number]).sort((a, b) => a[0] - b[0]);
}

/** Pairs of the map itself, ordered by argument. */
export function mappingPairs(mapping: Mapping, domain: number[]): Array<[number, number]> {
  return domain.map((x) => [x, mapping[x]] as [number, number]).sort((a, b) => a[0] - b[0]);
}

function identityCheck(inputs: number[], holds: (input: number) => boolean): IdentityCheck {
  const failures = inputs.filter((input) => !holds(input));
  return { holds: failures.length === 0, checked: inputs.length, failures };
}

/**
 * Inverse existence, concrete obstruction witnesses and both composition
 * identities. The identities are verified on every element, not assumed.
 */
export function inverseAnalysis(mapping: Mapping, domain: number[], codomain: number[]): InverseAnalysis {
  const info = facts(mapping, domain, codomain);
  const gaps = info.fibers.filter((fiber) => fiber.preimage.length === 0).map((fiber) => fiber.value);

  const seen = new Map<number, number>();
  let collision: CollisionWitness | null = null;
  for (const x of domain) {
    const value = mapping[x];
    const first = seen.get(value);
    if (first === undefined) seen.set(value, x);
    else if (collision === null) collision = { value, first, second: x };
  }

  if (!info.bijective) {
    return { bijective: false, pairs: [], collision, gaps, left: null, right: null };
  }

  const pairs = info.fibers
    .map((fiber) => [fiber.value, fiber.preimage[0]] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const inverseOf = new Map<number, number>(pairs);
  const left = identityCheck(domain, (x) => inverseOf.get(mapping[x]) === x);
  const right = identityCheck(codomain, (y) => {
    const x = inverseOf.get(y);
    return x !== undefined && mapping[x] === y;
  });
  return { bijective: true, pairs, collision, gaps, left, right };
}

/** A simple map on the current codomain, used as the outer map in a composition. */
export function secondMap(kind: SecondMapKind, codomain: number[]): Mapping {
  const out: Mapping = {};
  if (codomain.length === 0) return out;
  codomain.forEach((value, index) => {
    if (kind === "identity") out[value] = value;
    else if (kind === "cycle") out[value] = codomain[(index + 1) % codomain.length];
    else out[value] = codomain[0];
  });
  return out;
}

/** `after ∘ before` on `domain`, i.e. x ↦ after[before[x]]. */
export function compose(after: Mapping, before: Mapping, domain: number[]): Mapping {
  const out: Mapping = {};
  for (const x of domain) out[x] = after[before[x]];
  return out;
}

/** The starting example: one collision and one gap on 4 to 4. */
export function initial(): Mapping {
  return { 1: 1, 2: 1, 3: 2, 4: 3 };
}

/** Wrap around the codomain: injective when m <= k, surjective when m >= k. */
export function sample(m: number, k: number): Mapping {
  const out: Mapping = {};
  for (let x = 1; x <= m; x++) out[x] = ((x - 1) % k) + 1;
  return out;
}

export function constant(m: number): Mapping {
  const out: Mapping = {};
  for (let x = 1; x <= m; x++) out[x] = 1;
  return out;
}

export function randomMapping(m: number, k: number, random: () => number = Math.random): Mapping {
  const out: Mapping = {};
  for (let x = 1; x <= m; x++) out[x] = Math.min(k, Math.floor(random() * k) + 1);
  return out;
}

export function counts(m: number, k: number): Counts {
  return {
    functions: k ** m,
    injections: m > k ? 0 : falling(k, m),
    surjections: surjectionsOnto(m, k),
    bijections: m === k ? factorial(m) : 0,
  };
}

export function surjectionsOnto(m: number, k: number): number {
  let total = 0;
  for (let i = 0; i <= k; i++) {
    const term = choose(k, i) * (k - i) ** m;
    total += i % 2 === 0 ? term : -term;
  }
  return total;
}

function factorial(n: number): number {
  let out = 1;
  for (let i = 2; i <= n; i++) out *= i;
  return out;
}

function falling(n: number, r: number): number {
  let out = 1;
  for (let i = 0; i < r; i++) out *= n - i;
  return out;
}

function choose(n: number, r: number): number {
  return falling(n, r) / factorial(r);
}

/** Elementwise comparison of two sets, with their symmetric difference split by side. */
export interface SetEqualityCheck {
  holds: boolean;
  left: number[];
  right: number[];
  onlyLeft: number[];
  onlyRight: number[];
}

/** A value in `f(X1) ∩ f(X2)` that has no common preimage in `X1 ∩ X2`. */
export interface ImageIntersectionWitness {
  value: number;
  first: number;
  second: number;
}

export interface ImageIntersectionCheck {
  /** Inclusion `f(X1 ∩ X2) ⊆ f(X1) ∩ f(X2)` (always true for a function). */
  holds: boolean;
  /** The inclusion is proper. */
  strict: boolean;
  left: number[];
  right: number[];
  onlyLeft: number[];
  onlyRight: number[];
  witness: ImageIntersectionWitness | null;
}

/** An element outside `X` that still maps into `f(X)`. */
export interface ExpansionWitness {
  element: number;
  partner: number;
  value: number;
}

export interface ExpansionCheck {
  subset: number[];
  image: number[];
  preimageOfImage: number[];
  holds: boolean;
  strict: boolean;
  extra: number[];
  witness: ExpansionWitness | null;
}

export interface ImageAlgebra {
  fX1: number[];
  fX2: number[];
  unionSet: number[];
  union: SetEqualityCheck;
  intersectionSet: number[];
  intersection: ImageIntersectionCheck;
}

export interface PreimageAlgebra {
  preimage1: number[];
  preimage2: number[];
  unionSet: number[];
  union: SetEqualityCheck;
  intersectionSet: number[];
  intersection: SetEqualityCheck;
  differenceSet: number[];
  difference: SetEqualityCheck;
}

export interface AlgebraAnalysis {
  X1: number[];
  X2: number[];
  Y1: number[];
  Y2: number[];
  image: ImageAlgebra;
  preimage: PreimageAlgebra;
  expansions: [ExpansionCheck, ExpansionCheck];
}

export interface KernelClass {
  value: number;
  elements: number[];
}

export interface KernelAnalysis {
  classes: KernelClass[];
  pairs: Array<[number, number]>;
  /** True when `ker f` consists only of diagonal pairs `(a, a)`. */
  isIdentity: boolean;
  injective: boolean;
  /** First off-diagonal pair and its shared value; null iff injective. */
  collision: CollisionWitness | null;
}

function sortedUnique(values: number[]): number[] {
  return [...new Set(values)].sort((a, b) => a - b);
}

function unionOf(a: number[], b: number[]): number[] {
  return sortedUnique([...a, ...b]);
}

function intersectionOf(a: number[], b: number[]): number[] {
  const inB = new Set(b);
  return sortedUnique(a.filter((value) => inB.has(value)));
}

function differenceOf(a: number[], b: number[]): number[] {
  const inB = new Set(b);
  return sortedUnique(a.filter((value) => !inB.has(value)));
}

function equalityCheck(left: number[], right: number[]): SetEqualityCheck {
  const a = sortedUnique(left);
  const b = sortedUnique(right);
  const onlyLeft = differenceOf(a, b);
  const onlyRight = differenceOf(b, a);
  return {
    holds: onlyLeft.length === 0 && onlyRight.length === 0,
    left: a,
    right: b,
    onlyLeft,
    onlyRight,
  };
}

/** Direct image of a subset: `{f(x) | x ∈ X}`, without repeats. */
export function imageOf(mapping: Mapping, subset: number[]): number[] {
  return sortedUnique(subset.map((x) => mapping[x]));
}

/** Full preimage of a subset: `{a ∈ A | f(a) ∈ Y}`, in increasing order. */
export function preimageOf(mapping: Mapping, domain: number[], subset: number[]): number[] {
  const targets = new Set(subset);
  return sortedUnique(domain.filter((x) => targets.has(mapping[x])));
}

function expansionCheck(mapping: Mapping, domain: number[], subset: number[]): ExpansionCheck {
  const X = sortedUnique(subset);
  const image = imageOf(mapping, X);
  const preimageOfImage = preimageOf(mapping, domain, image);
  const extra = differenceOf(preimageOfImage, X);
  const missing = differenceOf(X, preimageOfImage);
  const holds = missing.length === 0;
  const strict = holds && extra.length > 0;
  let witness: ExpansionWitness | null = null;
  if (strict) {
    const element = extra[0];
    const value = mapping[element];
    const partner = X.find((x) => mapping[x] === value);
    if (partner !== undefined) witness = { element, partner, value };
  }
  return { subset: X, image, preimageOfImage, holds, strict, extra, witness };
}

function imageIntersectionCheck(mapping: Mapping, X1: number[], X2: number[]): ImageIntersectionCheck {
  const left = imageOf(mapping, intersectionOf(X1, X2));
  const right = intersectionOf(imageOf(mapping, X1), imageOf(mapping, X2));
  const onlyLeft = differenceOf(left, right);
  const onlyRight = differenceOf(right, left);
  const holds = onlyLeft.length === 0;
  const strict = holds && onlyRight.length > 0;
  let witness: ImageIntersectionWitness | null = null;
  if (strict) {
    const value = onlyRight[0];
    const first = X1.find((x) => mapping[x] === value);
    const second = X2.find((x) => mapping[x] === value);
    if (first !== undefined && second !== undefined) witness = { value, first, second };
  }
  return { holds, strict, left, right, onlyLeft, onlyRight, witness };
}

/**
 * Image/preimage algebra on subsets X1, X2 ⊆ A and Y1, Y2 ⊆ B.
 * Every identity is computed from both sides, and strict inclusions carry a
 * concrete witness pointing at the elements that produce the gap.
 */
export function algebraAnalysis(
  mapping: Mapping,
  domain: number[],
  codomain: number[],
  X1: number[],
  X2: number[],
  Y1: number[],
  Y2: number[],
): AlgebraAnalysis {
  const dom = sortedUnique(domain);
  const cod = sortedUnique(codomain);
  const domSet = new Set(dom);
  const codSet = new Set(cod);
  const x1 = sortedUnique(X1).filter((x) => domSet.has(x));
  const x2 = sortedUnique(X2).filter((x) => domSet.has(x));
  const y1 = sortedUnique(Y1).filter((y) => codSet.has(y));
  const y2 = sortedUnique(Y2).filter((y) => codSet.has(y));

  const fX1 = imageOf(mapping, x1);
  const fX2 = imageOf(mapping, x2);
  const unionSetX = unionOf(x1, x2);
  const intersectionSetX = intersectionOf(x1, x2);

  const preimage1 = preimageOf(mapping, dom, y1);
  const preimage2 = preimageOf(mapping, dom, y2);
  const unionSetY = unionOf(y1, y2);
  const intersectionSetY = intersectionOf(y1, y2);
  const differenceSetY = differenceOf(y1, y2);

  return {
    X1: x1,
    X2: x2,
    Y1: y1,
    Y2: y2,
    image: {
      fX1,
      fX2,
      unionSet: unionSetX,
      union: equalityCheck(imageOf(mapping, unionSetX), unionOf(fX1, fX2)),
      intersectionSet: intersectionSetX,
      intersection: imageIntersectionCheck(mapping, x1, x2),
    },
    preimage: {
      preimage1,
      preimage2,
      unionSet: unionSetY,
      union: equalityCheck(preimageOf(mapping, dom, unionSetY), unionOf(preimage1, preimage2)),
      intersectionSet: intersectionSetY,
      intersection: equalityCheck(preimageOf(mapping, dom, intersectionSetY), intersectionOf(preimage1, preimage2)),
      differenceSet: differenceSetY,
      difference: equalityCheck(preimageOf(mapping, dom, differenceSetY), differenceOf(preimage1, preimage2)),
    },
    expansions: [expansionCheck(mapping, dom, x1), expansionCheck(mapping, dom, x2)],
  };
}

/** All ordered pairs `(a1, a2)` of domain elements with equal values. */
export function kernelPairs(mapping: Mapping, domain: number[]): Array<[number, number]> {
  const xs = sortedUnique(domain);
  const pairs: Array<[number, number]> = [];
  for (const a of xs) {
    for (const b of xs) {
      if (mapping[a] === mapping[b]) pairs.push([a, b]);
    }
  }
  return pairs;
}

/** Equivalence classes of `ker f`: fibers of the map, ordered by first element. */
export function kernelClasses(mapping: Mapping, domain: number[]): number[][] {
  const xs = sortedUnique(domain);
  const byValue = new Map<number, number[]>();
  for (const x of xs) {
    const value = mapping[x];
    const group = byValue.get(value);
    if (group) group.push(x);
    else byValue.set(value, [x]);
  }
  return Array.from(byValue.values()).sort((a, b) => a[0] - b[0]);
}

/**
 * Kernel pairs, classes and the equivalence
 * `ker f = id_A` ⇔ `f` is injective, with the first off-diagonal witness.
 */
export function kernelAnalysis(mapping: Mapping, domain: number[]): KernelAnalysis {
  const classes: KernelClass[] = kernelClasses(mapping, domain).map((elements) => ({
    value: mapping[elements[0]],
    elements,
  }));
  const pairs = kernelPairs(mapping, domain);
  const isIdentity = pairs.every(([a, b]) => a === b);
  const nonSingleton = classes.find((cls) => cls.elements.length > 1);
  const injective = nonSingleton === undefined;
  const collision: CollisionWitness | null = nonSingleton
    ? {
        value: nonSingleton.value,
        first: nonSingleton.elements[0],
        second: nonSingleton.elements[1],
      }
    : null;
  return { classes, pairs, isIdentity, injective, collision };
}
