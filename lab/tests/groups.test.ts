import { describe, expect, test } from "bun:test";
import {
  allSubgroups,
  closureOf,
  GROUP_DEFAULTS,
  GROUP_LIST,
  getGroup,
  lagrangeInfo,
  leftCosets,
  powersOf,
  subgroupKey,
  subgroupLattice,
} from "../src/labs/groups/model";

describe("groups model", () => {
  for (const group of GROUP_LIST) {
    test(`${group.id}: group axioms, orders and generated subgroups`, () => {
      const size = group.elements.length;
      expect(group.axioms.closure).toBe(true);
      expect(group.axioms.identity).toBe(true);
      expect(group.axioms.inverses).toBe(true);
      expect(group.axioms.associative).toBe(true);
      expect(group.abelian).toBe(group.axioms.commutative);
      expect(group.table.length).toBe(size);
      for (const row of group.table) expect(row.length).toBe(size);

      for (const element of group.elements) {
        const order = group.orders[element.id];
        expect(size % order).toBe(0);
        expect(group.inverseOf[element.id]).toBeGreaterThanOrEqual(0);
        expect(group.table[element.id][group.inverseOf[element.id]]).toBe(group.identity);
        const powers = powersOf(group, element.id);
        expect(powers.length).toBe(order);
        expect(powers[0]).toBe(group.identity);
        expect(new Set(powers).size).toBe(order);
        const cyclic = closureOf(group, [element.id]);
        expect(cyclic.length).toBe(order);
        expect(subgroupKey(cyclic)).toBe(subgroupKey(powers));
      }
    });

    test(`${group.id}: subgroups and Lagrange`, () => {
      const size = group.elements.length;
      const subgroups = allSubgroups(group);
      expect(subgroups.length).toBeGreaterThan(0);
      expect(subgroups.some((subgroup) => subgroup.size === 1)).toBe(true);
      expect(subgroups.some((subgroup) => subgroup.size === size)).toBe(true);
      expect(new Set(subgroups.map((subgroup) => subgroup.key)).size).toBe(subgroups.length);
      for (const subgroup of subgroups) {
        expect(size % subgroup.size).toBe(0);
        expect(closureOf(group, subgroup.elements)).toEqual(subgroup.elements);
        const info = lagrangeInfo(group, subgroup.elements);
        expect(info.divides).toBe(true);
        expect(info.index).toBe(size / subgroup.size);
        expect(info.productOk).toBe(true);
      }
    });

    test(`${group.id}: left cosets partition the group`, () => {
      const subgroups = allSubgroups(group);
      for (const subgroup of subgroups) {
        const cosets = leftCosets(group, subgroup.elements);
        expect(cosets.length).toBe(group.elements.length / subgroup.size);
        const union: number[] = [];
        for (const coset of cosets) {
          expect(coset.elements.length).toBe(subgroup.size);
          expect(coset.elements).toContain(coset.representative);
          const expected = subgroup.elements.map((element) => group.table[coset.representative][element]);
          expect([...coset.elements].sort((a, b) => a - b)).toEqual([...new Set(expected)].sort((a, b) => a - b));
          union.push(...coset.elements);
        }
        expect(union.length).toBe(group.elements.length);
        expect(new Set(union).size).toBe(group.elements.length);
      }
    });
  }

  test("S3 is non-abelian and has the expected subgroup lattice", () => {
    const s3 = getGroup("s3");
    expect(s3.abelian).toBe(false);
    expect(s3.elements.map((element) => element.label)).toEqual(["e", "(12)", "(13)", "(23)", "(123)", "(132)"]);
    expect(s3.orders).toEqual([1, 2, 2, 2, 3, 3]);
    const subgroups = allSubgroups(s3);
    expect(subgroups.map((subgroup) => subgroup.size)).toEqual([1, 2, 2, 2, 3, 6]);
    const a3 = subgroups.find((subgroup) => subgroup.size === 3);
    expect(a3).toBeDefined();
    expect(a3?.elements.map((id) => s3.elements[id].label)).toEqual(["e", "(123)", "(132)"]);
    expect(s3.table.some((row, a) => row.some((value, b) => value !== s3.table[b][a]))).toBe(true);
  });

  test("Z12 has subgroup orders 1, 2, 3, 4, 6 and 12", () => {
    const z12 = getGroup("z12");
    expect(z12.abelian).toBe(true);
    expect(allSubgroups(z12).map((subgroup) => subgroup.size)).toEqual([1, 2, 3, 4, 6, 12]);
    expect(closureOf(z12, [4, 6])).toEqual([0, 2, 4, 6, 8, 10]);
    expect(lagrangeInfo(z12, [0, 4, 8])).toEqual({
      groupSize: 12,
      subgroupSize: 3,
      index: 4,
      divides: true,
      productOk: true,
    });
  });

  test("V4 is the parity-check code group and GF(8)* is cyclic of prime order", () => {
    const v4 = getGroup("v4");
    expect(v4.elements.map((element) => element.label)).toEqual(["000", "011", "101", "110"]);
    expect(v4.orders).toEqual([1, 2, 2, 2]);
    expect(allSubgroups(v4).map((subgroup) => subgroup.size)).toEqual([1, 2, 2, 2, 4]);

    const gf8 = getGroup("gf8");
    expect(gf8.orders).toEqual([1, 7, 7, 7, 7, 7, 7]);
    expect(allSubgroups(gf8).map((subgroup) => subgroup.size)).toEqual([1, 7]);
  });

  test("subgroup lattice draws cover relations in size layers", () => {
    const expected: Record<string, { nodes: number; edges: number }> = {
      s3: { nodes: 6, edges: 8 },
      z12: { nodes: 6, edges: 7 },
      v4: { nodes: 5, edges: 6 },
      gf8: { nodes: 2, edges: 1 },
    };
    for (const group of GROUP_LIST) {
      const subgroups = allSubgroups(group);
      const lattice = subgroupLattice(group);
      expect(lattice.nodes.length).toBe(expected[group.id].nodes);
      expect(lattice.edges.length).toBe(expected[group.id].edges);
      expect(new Set(lattice.nodes.map((node) => node.key))).toEqual(
        new Set(subgroups.map((subgroup) => subgroup.key)),
      );
      const byKey = new Map(subgroups.map((subgroup) => [subgroup.key, subgroup]));
      const nodeByKey = new Map(lattice.nodes.map((node) => [node.key, node]));
      for (const node of lattice.nodes) {
        expect(node.x).toBeGreaterThan(0);
        expect(node.x).toBeLessThan(lattice.width);
        expect(node.y).toBeGreaterThan(0);
        expect(node.y).toBeLessThan(lattice.height);
        const groupNode = nodeByKey.get(node.key);
        expect(groupNode?.size).toBe(byKey.get(node.key)?.size ?? -1);
      }
      for (const edge of lattice.edges) {
        const small = byKey.get(edge.from);
        const big = byKey.get(edge.to);
        expect(small).toBeDefined();
        expect(big).toBeDefined();
        if (!small || !big) continue;
        expect(small.size).toBeLessThan(big.size);
        expect(small.elements.every((element) => big.elements.includes(element))).toBe(true);
        const hasMiddle = subgroups.some(
          (middle) =>
            middle.key !== small.key &&
            middle.key !== big.key &&
            middle.size > small.size &&
            middle.size < big.size &&
            small.elements.every((element) => middle.elements.includes(element)) &&
            middle.elements.every((element) => big.elements.includes(element)),
        );
        expect(hasMiddle).toBe(false);
        expect(edge.y1).toBeGreaterThan(edge.y2);
        const fromNode = nodeByKey.get(edge.from);
        const toNode = nodeByKey.get(edge.to);
        expect(fromNode && toNode ? Math.abs(fromNode.layer - toNode.layer) : -1).toBe(1);
      }
    }
  });

  test("default selectors are valid generators of their subgroups", () => {
    for (const group of GROUP_LIST) {
      const defaults = GROUP_DEFAULTS[group.id];
      expect(defaults.element).toBeGreaterThanOrEqual(0);
      expect(defaults.element).toBeLessThan(group.elements.length);
      const generated = closureOf(group, defaults.generators);
      const info = lagrangeInfo(group, generated);
      expect(info.divides).toBe(true);
      expect(info.productOk).toBe(true);
    }
  });
});
