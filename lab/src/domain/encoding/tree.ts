/* Decision-tree synthesis: choose a test at every internal node, label the leaves. */

import { CnfBuilder } from "./cnf";
import type { Built, EncodingPreset } from "./types";

export interface TreeInput {
  /** Значения функции на восьми наборах: 0, 1 или -1 («не важно»). */
  f: number[];
  depth: number;
}

export interface TreeWitness {
  depth: number;
  tests: number[];
  labels: number[];
  leavesFrom: number;
}

export interface TreeReference {
  tests: number[];
  labels: number[];
}

/** Компактная запись дерева решений как вложенного условия. */
export function decisionTreeText(tests: number[], labels: number[], depth: number): string {
  function walk(node: number, level: number): string {
    if (level === depth) return String(labels[node]);
    const zero = walk(2 * node + 1, level + 1);
    const one = walk(2 * node + 2, level + 1);
    if (zero === one) return zero;
    return `(x${tests[node] + 1} ? ${one} : ${zero})`;
  }
  const text = walk(0, 0);
  return text.startsWith("(") && text.endsWith(")") ? text.slice(1, -1) : text;
}

const N = 3;

function bitAt(row: number, variable: number): number {
  return (row >> (N - 1 - variable)) & 1;
}

export function encodeTree(input: TreeInput): Built<TreeWitness> {
  const f = input.f;
  const depth = input.depth;
  const leavesFrom = 2 ** depth - 1;
  const nodeCount = 2 ** (depth + 1) - 1;
  const builder = new CnfBuilder();
  builder.group(
    "test",
    "Внутренний узел выбирает переменную",
    "для каждого узла $i$: ровно одна переменная $x_1, x_2$ или $x_3$",
  );
  builder.group("path", "Набор идёт по одному пути", "достижимость спускается от корня к ровно одному ребёнку");
  builder.group("leaf", "Лист даёт значение функции", "если набор дошёл до листа, его метка равна f(набор)");
  builder.group("root", "Корень достижим", "каждый набор стартует в корне дерева");

  const sel: number[][] = [];
  for (let node = 0; node < leavesFrom; node++) {
    const row = new Array<number>(N);
    for (let variable = 0; variable < N; variable++)
      row[variable] = builder.var(`d${node}v${variable + 1}`, "test", `d_{${node},${variable + 1}}`);
    builder.exactlyOne(row, "test");
    sel.push(row);
  }
  const label = new Array<number>(nodeCount).fill(0);
  for (let leaf = leavesFrom; leaf < nodeCount; leaf++) label[leaf] = builder.var(`l${leaf}`, "leaf", `l_{${leaf}}`);
  const reach: number[][] = [];
  for (let row = 0; row < 1 << N; row++) {
    const nodes = new Array<number>(nodeCount);
    for (let node = 0; node < nodeCount; node++)
      nodes[node] = builder.var(`r${row}_${node}`, "path", `r_{${row},${node}}`);
    reach.push(nodes);
    builder.add([nodes[0]], "root");
  }

  for (let node = 0; node < leavesFrom; node++) {
    const left = 2 * node + 1;
    const right = 2 * node + 2;
    for (let row = 0; row < 1 << N; row++) {
      const nodes = reach[row];
      builder.add([-nodes[left], nodes[node]], "path");
      builder.add([-nodes[right], nodes[node]], "path");
      builder.add([-nodes[node], nodes[left], nodes[right]], "path");
      builder.add([-nodes[left], -nodes[right]], "path");
      for (let variable = 0; variable < N; variable++) {
        const child = bitAt(row, variable) === 0 ? left : right;
        builder.add([-nodes[node], -sel[node][variable], nodes[child]], "path");
      }
    }
  }

  for (let row = 0; row < 1 << N; row++) {
    if (f[row] === -1) continue;
    for (let leaf = leavesFrom; leaf < nodeCount; leaf++) {
      builder.add([-reach[row][leaf], f[row] === 1 ? label[leaf] : -label[leaf]], "leaf");
    }
  }

  return {
    formula: builder.finish(),
    decode(model) {
      const tests = new Array<number>(leavesFrom).fill(-1);
      for (let node = 0; node < leavesFrom; node++) {
        for (let variable = 0; variable < N; variable++) {
          if (model[sel[node][variable]] === 1) {
            if (tests[node] !== -1) return null;
            tests[node] = variable;
          }
        }
        if (tests[node] === -1) return null;
      }
      const labels = label.map((id) => (model[id] === 1 ? 1 : 0));
      for (let row = 0; row < 1 << N; row++) {
        let node = 0;
        while (node < leavesFrom) node = bitAt(row, tests[node]) === 0 ? 2 * node + 1 : 2 * node + 2;
        if (f[row] !== -1 && labels[node] !== f[row]) return null;
      }
      return { depth, tests, labels, leavesFrom };
    },
    unsatReason() {
      return subcubeWitness(f, depth);
    },
  };
}

interface TreeConflict {
  kind: "conflict";
  fixed: number[];
  rowA: number;
  rowB: number;
}

interface TreeBranchChild {
  variable: number;
  value: 0 | 1;
  certificate: TreeCertificate;
}

interface TreeBranch {
  kind: "branch";
  depth: number;
  children: TreeBranchChild[];
}

type TreeCertificate = TreeConflict | TreeBranch;

function rowsFor(fixed: number[]): number[] {
  const rows: number[] = [];
  for (let row = 0; row < 1 << N; row++) {
    let matches = true;
    for (let variable = 0; variable < N; variable++) {
      if (fixed[variable] !== -1 && bitAt(row, variable) !== fixed[variable]) {
        matches = false;
        break;
      }
    }
    if (matches) rows.push(row);
  }
  return rows;
}

function impossibilityCertificate(f: number[], depth: number): TreeCertificate | null {
  const cache = new Map<string, TreeCertificate | null>();

  function solve(fixed: number[], remaining: number): TreeCertificate | null {
    const key = `${fixed.map((value) => (value === -1 ? "*" : String(value))).join("")}:${remaining}`;
    if (cache.has(key)) return cache.get(key) ?? null;
    const rows = rowsFor(fixed).filter((row) => f[row] !== -1);
    if (rows.length === 0) {
      cache.set(key, null);
      return null;
    }
    const firstValue = f[rows[0]];
    const differing = rows.find((row) => f[row] !== firstValue);
    if (differing === undefined) {
      cache.set(key, null);
      return null;
    }
    if (remaining === 0) {
      const conflict: TreeConflict = {
        kind: "conflict",
        fixed: fixed.slice(),
        rowA: rows[0],
        rowB: differing,
      };
      cache.set(key, conflict);
      return conflict;
    }
    const children: TreeBranchChild[] = [];
    for (let variable = 0; variable < N; variable++) {
      if (fixed[variable] !== -1) continue;
      const branch0 = fixed.slice();
      branch0[variable] = 0;
      const cert0 = solve(branch0, remaining - 1);
      const branch1 = fixed.slice();
      branch1[variable] = 1;
      const cert1 = solve(branch1, remaining - 1);
      let value: 0 | 1;
      let certificate: TreeCertificate;
      if (cert0 !== null) {
        value = 0;
        certificate = cert0;
      } else if (cert1 !== null) {
        value = 1;
        certificate = cert1;
      } else {
        cache.set(key, null);
        return null;
      }
      children.push({ variable, value, certificate });
    }
    const branch: TreeBranch = { kind: "branch", depth: remaining, children };
    cache.set(key, branch);
    return branch;
  }

  return solve(new Array<number>(N).fill(-1), depth);
}

function hasConstantSubcubeAtDepth(f: number[], depth: number): boolean {
  const codimension = Math.min(depth, N);
  for (let mask = 0; mask < 1 << N; mask++) {
    const fixedVariables: number[] = [];
    for (let variable = 0; variable < N; variable++) if (mask & (1 << variable)) fixedVariables.push(variable);
    if (fixedVariables.length !== codimension) continue;
    for (let assignment = 0; assignment < 1 << fixedVariables.length; assignment++) {
      const fixed = new Array<number>(N).fill(-1);
      for (let index = 0; index < fixedVariables.length; index++) {
        fixed[fixedVariables[index]] = (assignment >> (fixedVariables.length - 1 - index)) & 1;
      }
      const rows = rowsFor(fixed).filter((row) => f[row] !== -1);
      if (rows.length === 0) continue;
      const firstValue = f[rows[0]];
      if (rows.every((row) => f[row] === firstValue)) return true;
    }
  }
  return false;
}

function fixedText(fixed: number[]): string {
  const parts: string[] = [];
  for (let variable = 0; variable < N; variable++) {
    if (fixed[variable] !== -1) parts.push(`x${variable + 1}=${fixed[variable]}`);
  }
  return parts.length === 0 ? "весь куб" : parts.join(", ");
}

function describeCertificate(certificate: TreeCertificate, f: number[], top = false): string {
  if (certificate.kind === "conflict") {
    return `подкуб ${fixedText(certificate.fixed)} непостоянен: набор ${binary(certificate.rowA)} даёт ${f[certificate.rowA]}, а ${binary(certificate.rowB)} даёт ${f[certificate.rowB]}`;
  }
  const branches = certificate.children
    .map((child) => {
      const name = `x${child.variable + 1}`;
      return `при тесте ${name} ветка ${name}=${child.value} оставляет глубину ${certificate.depth - 1}, где ${describeCertificate(child.certificate, f)}`;
    })
    .join("; ");
  return top
    ? `Дерево глубины ${certificate.depth} невозможно: для любого первого теста остаётся неразрешимая ветка (${branches})`
    : `ни один из оставшихся тестов не спасает (${branches})`;
}

function subcubeWitness(f: number[], depth: number): string | null {
  const certificate = impossibilityCertificate(f, depth);
  if (!certificate) return null;
  const description =
    certificate.kind === "conflict"
      ? `Дерево глубины 0 невозможно: ${describeCertificate(certificate, f)}`
      : describeCertificate(certificate, f, true);
  const noConstantSubcubes = hasConstantSubcubeAtDepth(f, depth) ? "" : " Постоянных подкубов нет.";
  return `${description}.${noConstantSubcubes}`;
}

function binary(row: number): string {
  return row.toString(2).padStart(N, "0");
}

export const treePresets: Array<EncodingPreset<TreeInput> & { reference?: TreeReference }> = [
  {
    id: "majority",
    label: "Медиана трёх",
    input: { f: [0, 0, 0, 1, 0, 1, 1, 1], depth: 3 },
    expect: "sat",
    reference: {
      tests: [0, 1, 1, 2, 2, 2, 2],
      labels: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1],
    },
  },
  {
    id: "parity",
    label: "Чётность трёх",
    input: { f: [0, 1, 1, 0, 1, 0, 0, 1], depth: 3 },
    expect: "sat",
    reference: {
      tests: [0, 1, 1, 2, 2, 2, 2],
      labels: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0, 1],
    },
  },
  {
    id: "parity-shallow",
    label: "Чётность трёх: не хватает глубины",
    input: { f: [0, 1, 1, 0, 1, 0, 0, 1], depth: 2 },
    expect: "unsat",
  },
  {
    id: "and3",
    label: "Конъюнкция трёх",
    input: { f: [0, 0, 0, 0, 0, 0, 0, 1], depth: 3 },
    expect: "sat",
    reference: {
      tests: [0, 1, 1, 2, 2, 2, 2],
      labels: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    },
  },
  {
    id: "mux",
    label: "Мультиплексор",
    input: { f: [0, 1, 0, 1, 0, 0, 1, 1], depth: 2 },
    expect: "sat",
    reference: {
      tests: [0, 2, 1],
      labels: [0, 0, 0, 0, 1, 0, 1],
    },
  },
];
