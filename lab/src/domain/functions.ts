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
