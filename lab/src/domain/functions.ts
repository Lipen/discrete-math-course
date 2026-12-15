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
