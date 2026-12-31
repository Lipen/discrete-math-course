/* Finite groups: Cayley tables, element orders, generated subgroups, Lagrange and cosets. */

export type GroupId = "s3" | "z12" | "v4" | "gf8";

export interface GroupElement {
  id: number;
  label: string;
  tex?: string;
}

export interface GroupAxioms {
  closure: boolean;
  identity: boolean;
  inverses: boolean;
  associative: boolean;
  commutative: boolean;
}

export interface Group {
  id: GroupId;
  label: string;
  name: string;
  symbolTex: string;
  description: string;
  elements: GroupElement[];
  identity: number;
  table: number[][];
  abelian: boolean;
  axioms: GroupAxioms;
  orders: number[];
  inverseOf: number[];
}

export interface Subgroup {
  key: string;
  elements: number[];
  generators: number[];
  size: number;
}

export interface Coset {
  representative: number;
  elements: number[];
}

export interface LagrangeInfo {
  groupSize: number;
  subgroupSize: number;
  index: number;
  divides: boolean;
  productOk: boolean;
}

export interface GroupDefaults {
  element: number;
  generators: number[];
}

interface GroupBuild {
  id: GroupId;
  label: string;
  name: string;
  symbolTex: string;
  description: string;
  elements: GroupElement[];
  identity: number;
  operation: (a: number, b: number) => number;
}

function buildGroup(config: GroupBuild): Group {
  const n = config.elements.length;
  const table = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  let closure = true;
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      const value = config.operation(a, b);
      if (!Number.isInteger(value) || value < 0 || value >= n) {
        closure = false;
        table[a][b] = 0;
      } else {
        table[a][b] = value;
      }
    }
  }
  let identity = true;
  for (let a = 0; a < n; a++) {
    if (table[config.identity][a] !== a || table[a][config.identity] !== a) {
      identity = false;
    }
  }
  const inverseOf = new Array<number>(n).fill(-1);
  let inverses = true;
  for (let a = 0; a < n; a++) {
    const b = Array.from({ length: n }, (_, index) => index).find(
      (index) => table[a][index] === config.identity && table[index][a] === config.identity,
    );
    if (b === undefined) {
      inverses = false;
    } else {
      inverseOf[a] = b;
    }
  }
  let associative = true;
  let commutative = true;
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      if (table[a][b] !== table[b][a]) commutative = false;
      for (let c = 0; c < n; c++) {
        if (table[table[a][b]][c] !== table[a][table[b][c]]) associative = false;
      }
    }
  }
  const orders = config.elements.map((element) => {
    let current = config.identity;
    for (let k = 1; k <= n; k++) {
      current = table[current][element.id];
      if (current === config.identity) return k;
    }
    return n;
  });
  return {
    id: config.id,
    label: config.label,
    name: config.name,
    symbolTex: config.symbolTex,
    description: config.description,
    elements: config.elements,
    identity: config.identity,
    table,
    abelian: commutative,
    axioms: { closure, identity, inverses, associative, commutative },
    orders,
    inverseOf,
  };
}

function permKey(perm: number[]): string {
  return perm.join(",");
}

function composePerm(left: number[], right: number[]): number[] {
  return left.map((_, index) => left[right[index]]);
}

function buildS3(): Group {
  const raw = [
    { perm: [0, 1, 2], label: "e" },
    { perm: [1, 0, 2], label: "(12)" },
    { perm: [2, 1, 0], label: "(13)" },
    { perm: [0, 2, 1], label: "(23)" },
    { perm: [1, 2, 0], label: "(123)" },
    { perm: [2, 0, 1], label: "(132)" },
  ];
  const indexByKey = new Map(raw.map((item, index) => [permKey(item.perm), index]));
  const elements = raw.map((item, index) => ({ id: index, label: item.label }));
  return buildGroup({
    id: "s3",
    label: "S3",
    name: "Симметрическая группа",
    symbolTex: "S_3",
    description: "Перестановки трёх элементов с композицией: неабелева группа порядка 6.",
    elements,
    identity: indexByKey.get(permKey([0, 1, 2])) ?? 0,
    operation: (a, b) => indexByKey.get(permKey(composePerm(raw[a].perm, raw[b].perm))) ?? 0,
  });
}

function buildZ12(): Group {
  const elements = Array.from({ length: 12 }, (_, index) => ({ id: index, label: String(index) }));
  return buildGroup({
    id: "z12",
    label: "Z12",
    name: "Циклическая группа",
    symbolTex: "\\mathbb{Z}_{12}",
    description: "Остатки по модулю 12 со сложением: циклическая абелева группа порядка 12.",
    elements,
    identity: 0,
    operation: (a, b) => (a + b) % 12,
  });
}

function buildV4(): Group {
  const values = [0b000, 0b011, 0b101, 0b110];
  const indexByValue = new Map(values.map((value, index) => [value, index]));
  const elements = values.map((value, index) => ({
    id: index,
    label: value.toString(2).padStart(3, "0"),
  }));
  return buildGroup({
    id: "v4",
    label: "Код C",
    name: "Группа слов чётности",
    symbolTex: "V_4",
    description:
      "Кодовые слова $\\{000, 011, 101, 110\\}$ с операцией поразрядного XOR: каждый ненулевой элемент имеет порядок $2$.",
    elements,
    identity: 0,
    operation: (a, b) => indexByValue.get(values[a] ^ values[b]) ?? 0,
  });
}

function buildGf8(): Group {
  const elements = Array.from({ length: 7 }, (_, exponent) => ({
    id: exponent,
    label: exponent === 0 ? "1" : exponent === 1 ? "α" : `α^${exponent}`,
    tex: exponent === 0 ? "1" : exponent === 1 ? "\\alpha" : `\\alpha^{${exponent}}`,
  }));
  return buildGroup({
    id: "gf8",
    label: "GF(8)*",
    name: "Мультипликативная группа поля",
    symbolTex: "\\mathrm{GF}(8)^*",
    description: "Ненулевые элементы поля $\\mathrm{GF}(8)$ по умножению: циклическая группа порядка $7$.",
    elements,
    identity: 0,
    operation: (a, b) => (a + b) % 7,
  });
}

const GROUPS: Record<GroupId, Group> = {
  s3: buildS3(),
  z12: buildZ12(),
  v4: buildV4(),
  gf8: buildGf8(),
};

export const GROUP_LIST: Group[] = [GROUPS.s3, GROUPS.z12, GROUPS.v4, GROUPS.gf8];

export const GROUP_DEFAULTS: Record<GroupId, GroupDefaults> = {
  s3: { element: 4, generators: [4] },
  z12: { element: 4, generators: [4] },
  v4: { element: 1, generators: [1] },
  gf8: { element: 1, generators: [1] },
};

export function getGroup(id: GroupId): Group {
  return GROUPS[id];
}

export function groupElementText(group: Group, id: number): string {
  return group.elements[id]?.label ?? String(id);
}

export function subgroupKey(elements: number[]): string {
  return [...elements].sort((a, b) => a - b).join(",");
}

export function closureOf(group: Group, generators: number[]): number[] {
  const included = new Set<number>([group.identity, ...generators]);
  let changed = true;
  while (changed) {
    changed = false;
    const current = [...included];
    for (const a of current) {
      for (const b of current) {
        const product = group.table[a][b];
        if (!included.has(product)) {
          included.add(product);
          changed = true;
        }
      }
    }
  }
  return [...included].sort((a, b) => a - b);
}

export function powersOf(group: Group, element: number): number[] {
  const order = group.orders[element];
  const powers: number[] = [group.identity];
  let current = group.identity;
  for (let k = 1; k < order; k++) {
    current = group.table[current][element];
    powers.push(current);
  }
  return powers;
}

const subgroupCache = new Map<GroupId, Subgroup[]>();

export function allSubgroups(group: Group): Subgroup[] {
  const cached = subgroupCache.get(group.id);
  if (cached) return cached;
  const found = new Map<string, { elements: number[]; generators: number[] }>();
  const trivial = { elements: [group.identity], generators: [] as number[] };
  found.set(subgroupKey(trivial.elements), trivial);
  const queue: { elements: number[]; generators: number[] }[] = [trivial];
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    for (const element of group.elements) {
      if (current.elements.includes(element.id)) continue;
      const generators = [...current.generators, element.id];
      const elements = closureOf(group, generators);
      const key = subgroupKey(elements);
      if (found.has(key)) continue;
      const record = { elements, generators };
      found.set(key, record);
      queue.push(record);
    }
  }
  const subgroups = [...found.entries()]
    .map(([key, record]) => ({
      key,
      elements: record.elements,
      generators: record.generators,
      size: record.elements.length,
    }))
    .sort((left, right) => {
      if (left.size !== right.size) return left.size - right.size;
      const count = Math.min(left.elements.length, right.elements.length);
      for (let index = 0; index < count; index++) {
        if (left.elements[index] !== right.elements[index]) return left.elements[index] - right.elements[index];
      }
      return 0;
    });
  subgroupCache.set(group.id, subgroups);
  return subgroups;
}

export function findSubgroup(group: Group, elements: number[]): Subgroup | undefined {
  const key = subgroupKey(elements);
  return allSubgroups(group).find((subgroup) => subgroup.key === key);
}

export function leftCosets(group: Group, subgroup: number[]): Coset[] {
  const remaining = new Set(group.elements.map((element) => element.id));
  const cosets: Coset[] = [];
  const inOrder = [...subgroup].sort((a, b) => a - b);
  while (remaining.size > 0) {
    const representative = Math.min(...remaining);
    const elements = [...new Set(inOrder.map((element) => group.table[representative][element]))].sort((a, b) => a - b);
    for (const element of elements) remaining.delete(element);
    cosets.push({ representative, elements });
  }
  return cosets;
}

export function lagrangeInfo(group: Group, subgroup: number[]): LagrangeInfo {
  const groupSize = group.elements.length;
  const subgroupSize = subgroup.length;
  const divides = subgroupSize > 0 && groupSize % subgroupSize === 0;
  const index = subgroupSize > 0 ? groupSize / subgroupSize : 0;
  return {
    groupSize,
    subgroupSize,
    index,
    divides,
    productOk: divides && subgroupSize * index === groupSize,
  };
}

export function subgroupContains(subgroup: number[], element: number): boolean {
  return subgroup.includes(element);
}

export interface SubgroupLatticeNode {
  key: string;
  size: number;
  layer: number;
  x: number;
  y: number;
}

export interface SubgroupLatticeEdge {
  from: string;
  to: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SubgroupLattice {
  width: number;
  height: number;
  nodes: SubgroupLatticeNode[];
  edges: SubgroupLatticeEdge[];
}

const LATTICE_WIDTH = 720;
const LATTICE_TOP = 44;
const LATTICE_BOTTOM = 44;
const LATTICE_LAYER_GAP = 66;

function subgroupSubset(small: number[], big: number[]): boolean {
  return small.every((element) => big.includes(element));
}

export function subgroupLattice(group: Group): SubgroupLattice {
  const subgroups = allSubgroups(group);
  const covers: Array<[Subgroup, Subgroup]> = [];
  for (const small of subgroups) {
    for (const big of subgroups) {
      if (small.size >= big.size) continue;
      if (!subgroupSubset(small.elements, big.elements)) continue;
      const hasMiddle = subgroups.some(
        (middle) =>
          middle.key !== small.key &&
          middle.key !== big.key &&
          middle.size > small.size &&
          middle.size < big.size &&
          subgroupSubset(small.elements, middle.elements) &&
          subgroupSubset(middle.elements, big.elements),
      );
      if (!hasMiddle) covers.push([small, big]);
    }
  }
  const ranks = new Map<string, number>();
  const bySize = [...subgroups].sort((left, right) => left.size - right.size);
  for (const subgroup of bySize) {
    let rank = 0;
    for (const [small, big] of covers) {
      if (big.key !== subgroup.key) continue;
      rank = Math.max(rank, (ranks.get(small.key) ?? 0) + 1);
    }
    ranks.set(subgroup.key, rank);
  }
  const maxRank = Math.max(0, ...ranks.values());
  const nodes: SubgroupLatticeNode[] = [];
  for (let layer = 0; layer <= maxRank; layer++) {
    const rank = maxRank - layer;
    const row = subgroups.filter((subgroup) => ranks.get(subgroup.key) === rank);
    const step = LATTICE_WIDTH / (row.length + 1);
    row.forEach((subgroup, index) => {
      nodes.push({
        key: subgroup.key,
        size: subgroup.size,
        layer,
        x: Math.round(step * (index + 1)),
        y: LATTICE_TOP + layer * LATTICE_LAYER_GAP,
      });
    });
  }
  const nodeByKey = new Map(nodes.map((node) => [node.key, node]));
  const edges: SubgroupLatticeEdge[] = [];
  for (const [small, big] of covers) {
    const from = nodeByKey.get(small.key);
    const to = nodeByKey.get(big.key);
    if (!from || !to) continue;
    edges.push({ from: small.key, to: big.key, x1: from.x, y1: from.y, x2: to.x, y2: to.y });
  }
  const height = LATTICE_TOP + maxRank * LATTICE_LAYER_GAP + LATTICE_BOTTOM;
  return { width: LATTICE_WIDTH, height, nodes, edges };
}
