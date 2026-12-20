/* Grid-based orthogonal wire router with obstacle avoidance, crossings and junctions. */

import type { Point } from "./geometry";

export const WIRE_GRID = 8;
export const WIRE_MARGIN = 8;
const STUB = WIRE_GRID * 2;
const BEND_COST = 3.5;
const CROSS_PENALTY = 14;
const OVERLAP_PENALTY = 70;
const CENTER_WEIGHT = 0.04;
const CENTER_RANGE = 16;
const HOP_RADIUS = 5;

export interface RouterWire {
  id: string;
  from: Point;
  to: Point;
  sourceKey: string;
  fromNode?: string;
  toNode?: string;
}

export interface RouterObstacle {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WireHop {
  x: number;
  y: number;
  orientation: "h" | "v";
}

export interface RoutedWire {
  id: string;
  points: Point[];
  hops: WireHop[];
}

export interface WireJunction {
  x: number;
  y: number;
  wireId: string;
  sourceKey: string;
}

export interface RouteOptions {
  width: number;
  height: number;
}

export interface RouteResult {
  wires: Record<string, RoutedWire>;
  junctions: WireJunction[];
}

export function snapToGrid(value: number): number {
  return Math.round(value / WIRE_GRID) * WIRE_GRID;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function num(value: number): string {
  return Number(value.toFixed(2)).toString();
}

function pointKey(point: Point): string {
  return `${Math.round(point.x * 100)}:${Math.round(point.y * 100)}`;
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
}

function simplifyPath(points: Point[]): Point[] {
  const dedup: Point[] = [];
  for (const point of points) {
    if (!dedup.length || !samePoint(dedup[dedup.length - 1], point)) dedup.push(point);
  }
  const out: Point[] = [];
  for (const point of dedup) {
    while (out.length >= 2) {
      const a = out[out.length - 2];
      const b = out[out.length - 1];
      const collinearX = Math.abs(a.x - b.x) < 0.01 && Math.abs(b.x - point.x) < 0.01;
      const collinearY = Math.abs(a.y - b.y) < 0.01 && Math.abs(b.y - point.y) < 0.01;
      if (!collinearX && !collinearY) break;
      out.pop();
    }
    out.push(point);
  }
  return out;
}

function segmentHitsRect(a: Point, b: Point, rect: RouterObstacle): boolean {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxY = Math.max(a.y, b.y);
  const eps = 0.01;
  if (Math.abs(a.y - b.y) < eps) {
    if (a.y <= rect.y + eps || a.y >= rect.y + rect.h - eps) return false;
    return maxX > rect.x + eps && minX < rect.x + rect.w - eps;
  }
  if (Math.abs(a.x - b.x) < eps) {
    if (a.x <= rect.x + eps || a.x >= rect.x + rect.w - eps) return false;
    return maxY > rect.y + eps && minY < rect.y + rect.h - eps;
  }
  return true;
}

function segmentClear(a: Point, b: Point, obstacles: RouterObstacle[]): boolean {
  for (const rect of obstacles) {
    if (segmentHitsRect(a, b, rect)) return false;
  }
  return true;
}

function expandedObstacle(rect: RouterObstacle): RouterObstacle {
  return {
    x: rect.x - WIRE_MARGIN,
    y: rect.y - WIRE_MARGIN,
    w: rect.w + WIRE_MARGIN * 2,
    h: rect.h + WIRE_MARGIN * 2,
  };
}

class MinHeap {
  private items: Array<{ state: number; f: number }> = [];

  get size(): number {
    return this.items.length;
  }

  private static less(a: { state: number; f: number }, b: { state: number; f: number }): boolean {
    return a.f < b.f || (a.f === b.f && a.state < b.state);
  }

  push(state: number, f: number): void {
    const items = this.items;
    items.push({ state, f });
    let index = items.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!MinHeap.less(items[index], items[parent])) break;
      [items[parent], items[index]] = [items[index], items[parent]];
      index = parent;
    }
  }

  pop(): { state: number; f: number } | undefined {
    const items = this.items;
    if (!items.length) return undefined;
    const top = items[0];
    const last = items.pop();
    if (items.length && last) {
      items[0] = last;
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < items.length && MinHeap.less(items[left], items[smallest])) smallest = left;
        if (right < items.length && MinHeap.less(items[right], items[smallest])) smallest = right;
        if (smallest === index) break;
        [items[smallest], items[index]] = [items[index], items[smallest]];
        index = smallest;
      }
    }
    return top;
  }
}

const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

function fallbackRoute(from: Point, to: Point): Point[] {
  if (to.x >= from.x + STUB) {
    const midX = snapToGrid((from.x + to.x) / 2);
    if (Math.abs(from.y - to.y) < 0.5) return simplifyPath([from, to]);
    return simplifyPath([from, { x: midX, y: from.y }, { x: midX, y: to.y }, to]);
  }
  const right = snapToGrid(Math.max(from.x, to.x) + 32);
  const left = snapToGrid(Math.min(from.x, to.x) - 32);
  const laneY = snapToGrid(Math.max(from.y, to.y) + 40);
  return simplifyPath([
    from,
    { x: right, y: from.y },
    { x: right, y: laneY },
    { x: left, y: laneY },
    { x: left, y: to.y },
    to,
  ]);
}

export function routeWires(
  requestWires: RouterWire[],
  rawObstacles: RouterObstacle[],
  options: RouteOptions,
): RouteResult {
  const { width, height } = options;
  const cols = Math.floor(width / WIRE_GRID) + 1;
  const rows = Math.floor(height / WIRE_GRID) + 1;
  const gridSize = cols * rows;
  const gridIndex = (ix: number, iy: number) => iy * cols + ix;
  const expanded = rawObstacles.map(expandedObstacle);
  const blocked = new Uint8Array(gridSize);
  const blockedH = new Uint8Array(gridSize);
  const blockedV = new Uint8Array(gridSize);

  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const x = ix * WIRE_GRID;
      const y = iy * WIRE_GRID;
      let isBlocked = x < WIRE_GRID || x > width - WIRE_GRID || y < WIRE_GRID || y > height - WIRE_GRID;
      if (!isBlocked) {
        for (const rect of expanded) {
          if (x > rect.x && x < rect.x + rect.w && y > rect.y && y < rect.y + rect.h) {
            isBlocked = true;
            break;
          }
        }
      }
      blocked[iy * cols + ix] = isBlocked ? 1 : 0;
    }
  }

  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const index = iy * cols + ix;
      if (ix < cols - 1) {
        const a = { x: ix * WIRE_GRID, y: iy * WIRE_GRID };
        const b = { x: (ix + 1) * WIRE_GRID, y: iy * WIRE_GRID };
        blockedH[index] = blocked[index] || blocked[iy * cols + ix + 1] || !segmentClear(a, b, expanded) ? 1 : 0;
      }
      if (iy < rows - 1) {
        const a = { x: ix * WIRE_GRID, y: iy * WIRE_GRID };
        const b = { x: ix * WIRE_GRID, y: (iy + 1) * WIRE_GRID };
        blockedV[index] = blocked[index] || blocked[(iy + 1) * cols + ix] || !segmentClear(a, b, expanded) ? 1 : 0;
      }
    }
  }

  const usedH = new Int16Array(gridSize).fill(-1);
  const usedV = new Int16Array(gridSize).fill(-1);
  const vertexH = new Int16Array(gridSize).fill(-1);
  const vertexV = new Int16Array(gridSize).fill(-1);
  const netIds = new Map<string, number>();
  let nextNetId = 0;
  const netIdFor = (sourceKey: string): number => {
    const existing = netIds.get(sourceKey);
    if (existing !== undefined) return existing;
    const id = nextNetId++;
    netIds.set(sourceKey, id);
    return id;
  };

  const isGridValue = (value: number) => Math.abs(value / WIRE_GRID - Math.round(value / WIRE_GRID)) < 0.01;

  const segmentInteractionPenalty = (a: Point, b: Point, netIndex: number): number => {
    const horizontal = Math.abs(a.y - b.y) < 0.01;
    const vertical = Math.abs(a.x - b.x) < 0.01;
    if (!horizontal && !vertical) return 0;
    let penalty = 0;
    if (horizontal && isGridValue(a.y)) {
      const iy = Math.round(a.y / WIRE_GRID);
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      const startIx = Math.max(1, Math.ceil(minX / WIRE_GRID - 1e-6));
      const endIx = Math.min(cols - 2, Math.floor(maxX / WIRE_GRID + 1e-6));
      for (let ix = startIx; ix <= endIx; ix++) {
        const gIndex = gridIndex(ix, iy);
        if (vertexV[gIndex] !== -1 && vertexV[gIndex] !== netIndex) penalty += CROSS_PENALTY;
        if (ix < endIx) {
          const edge = iy * cols + ix;
          const owner = usedH[edge];
          if (owner !== -1 && owner !== netIndex) penalty += OVERLAP_PENALTY;
        }
      }
    } else if (vertical && isGridValue(a.x)) {
      const ix = Math.round(a.x / WIRE_GRID);
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      const startIy = Math.max(1, Math.ceil(minY / WIRE_GRID - 1e-6));
      const endIy = Math.min(rows - 2, Math.floor(maxY / WIRE_GRID + 1e-6));
      for (let iy = startIy; iy <= endIy; iy++) {
        const gIndex = gridIndex(ix, iy);
        if (vertexH[gIndex] !== -1 && vertexH[gIndex] !== netIndex) penalty += CROSS_PENALTY;
        if (iy < endIy) {
          const edge = iy * cols + ix;
          const owner = usedV[edge];
          if (owner !== -1 && owner !== netIndex) penalty += OVERLAP_PENALTY;
        }
      }
    }
    return penalty;
  };

  const markSegment = (a: Point, b: Point, netIndex: number): void => {
    const horizontal = Math.abs(a.y - b.y) < 0.01;
    const vertical = Math.abs(a.x - b.x) < 0.01;
    if (!horizontal && !vertical) return;
    if (horizontal && isGridValue(a.y)) {
      const iy = Math.round(a.y / WIRE_GRID);
      if (iy < 1 || iy > rows - 2) return;
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      const startIx = Math.max(1, Math.ceil(minX / WIRE_GRID - 1e-6));
      const endIx = Math.min(cols - 2, Math.floor(maxX / WIRE_GRID + 1e-6));
      for (let ix = startIx; ix <= endIx; ix++) {
        vertexH[gridIndex(ix, iy)] = netIndex;
        if (ix < endIx) {
          const edge = iy * cols + ix;
          if (usedH[edge] === -1 || usedH[edge] === netIndex) usedH[edge] = netIndex;
        }
      }
    } else if (vertical && isGridValue(a.x)) {
      const ix = Math.round(a.x / WIRE_GRID);
      if (ix < 1 || ix > cols - 2) return;
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      const startIy = Math.max(1, Math.ceil(minY / WIRE_GRID - 1e-6));
      const endIy = Math.min(rows - 2, Math.floor(maxY / WIRE_GRID + 1e-6));
      for (let iy = startIy; iy <= endIy; iy++) {
        vertexV[gridIndex(ix, iy)] = netIndex;
        if (iy < endIy) {
          const edge = iy * cols + ix;
          if (usedV[edge] === -1 || usedV[edge] === netIndex) usedV[edge] = netIndex;
        }
      }
    }
  };

  const denseRoutes: Array<{ id: string; sourceKey: string; points: Point[] }> = [];
  const resultWires: Record<string, RoutedWire> = {};

  const orderedWires = [...requestWires].sort((a, b) => {
    const spanA = Math.abs(a.to.x - a.from.x) + Math.abs(a.to.y - a.from.y);
    const spanB = Math.abs(b.to.x - b.from.x) + Math.abs(b.to.y - b.from.y);
    return spanA - spanB;
  });

  for (const wire of orderedWires) {
    const from = wire.from;
    const to = wire.to;
    const netIndex = netIdFor(wire.sourceKey);
    const midX = to.x > from.x ? (from.x + to.x) / 2 : null;
    const centerBias = (x: number): number => {
      if (midX === null) return 0;
      const cells = Math.min(Math.abs(x - midX) / WIRE_GRID, CENTER_RANGE);
      return cells * CENTER_WEIGHT;
    };
    const terminalObstacles = rawObstacles.filter(
      (obstacle) => (!wire.fromNode || obstacle.id !== wire.fromNode) && (!wire.toNode || obstacle.id !== wire.toNode),
    );

    let startIx = clamp(Math.floor(from.x / WIRE_GRID) + 1, 1, cols - 2);
    while (startIx < cols - 2 && startIx * WIRE_GRID < from.x + WIRE_GRID) startIx++;
    const sx = startIx * WIRE_GRID;

    let targetIx = clamp(Math.floor((to.x - 0.01) / WIRE_GRID), 1, cols - 2);
    const targetRow = clamp(Math.round(to.y / WIRE_GRID), 1, rows - 2);
    while (targetIx > 1 && blocked[gridIndex(targetIx, targetRow)]) targetIx--;
    const tx = targetIx * WIRE_GRID;

    const startYs = Array.from(new Set([Math.floor(from.y / WIRE_GRID), Math.ceil(from.y / WIRE_GRID)]))
      .map((iy) => clamp(iy, 1, rows - 2))
      .filter((iy) => !blocked[gridIndex(startIx, iy)])
      .filter((iy) => segmentClear({ x: sx, y: from.y }, { x: sx, y: iy * WIRE_GRID }, terminalObstacles));
    const totalStates = gridSize * 4;
    const gScore = new Float64Array(totalStates).fill(Number.POSITIVE_INFINITY);
    const parent = new Int32Array(totalStates).fill(-1);
    const heap = new MinHeap();
    const floorTargetY = Math.floor(to.y / WIRE_GRID);
    const ceilTargetY = Math.ceil(to.y / WIRE_GRID);

    const heuristic = (ix: number, iy: number) =>
      Math.abs(ix - targetIx) + Math.min(Math.abs(iy - floorTargetY), Math.abs(iy - ceilTargetY));

    for (const iy of startYs) {
      const dir = iy * WIRE_GRID > from.y + 0.01 ? 1 : iy * WIRE_GRID < from.y - 0.01 ? 3 : 0;
      const state = gridIndex(startIx, iy) * 4 + dir;
      const cost =
        Math.abs(sx - from.x) / WIRE_GRID +
        Math.abs(iy * WIRE_GRID - from.y) / WIRE_GRID +
        (Math.abs(iy * WIRE_GRID - from.y) > 0.01 ? BEND_COST + centerBias(sx) : 0) +
        segmentInteractionPenalty(from, { x: sx, y: from.y }, netIndex) +
        segmentInteractionPenalty({ x: sx, y: from.y }, { x: sx, y: iy * WIRE_GRID }, netIndex);
      if (cost < gScore[state]) {
        gScore[state] = cost;
        heap.push(state, cost + heuristic(startIx, iy));
      }
    }

    let bestTotal = Number.POSITIVE_INFINITY;
    let bestState = -1;
    let bestEndY = -1;

    while (heap.size) {
      const entry = heap.pop();
      if (!entry) break;
      if (entry.f >= bestTotal) break;
      const state = entry.state;
      const base = Math.floor(state / 4);
      const dir = state % 4;
      const ix = base % cols;
      const iy = Math.floor(base / cols);
      const current = gScore[state];
      if (!Number.isFinite(current)) continue;
      if (entry.f > current + heuristic(ix, iy) + 1e-6) continue;

      if (ix === targetIx) {
        const gy = iy * WIRE_GRID;
        const rawVerticalOk = segmentClear({ x: tx, y: gy }, { x: tx, y: to.y }, terminalObstacles);
        const rawHorizontalOk = segmentClear({ x: tx, y: to.y }, { x: to.x, y: to.y }, terminalObstacles);
        if (rawVerticalOk && rawHorizontalOk) {
          const verticalDistance = Math.abs(gy - to.y);
          const verticalDelta = verticalDistance / WIRE_GRID;
          let bends = 0;
          let finishBias = 0;
          if (verticalDistance > 0.01) {
            const moveDir = to.y > gy ? 1 : 3;
            bends += dir === moveDir ? 0 : 1;
            bends += 1;
            if (verticalDistance > WIRE_GRID / 2 + 0.01) finishBias = centerBias(tx) * bends;
          } else if (dir !== 0) {
            bends += 1;
            finishBias = centerBias(tx);
          }
          const stubPenalty =
            segmentInteractionPenalty({ x: tx, y: gy }, { x: tx, y: to.y }, netIndex) +
            segmentInteractionPenalty({ x: tx, y: to.y }, { x: to.x, y: to.y }, netIndex);
          const total =
            current + verticalDelta + Math.abs(to.x - tx) / WIRE_GRID + bends * BEND_COST + finishBias + stubPenalty;
          if (total < bestTotal) {
            bestTotal = total;
            bestState = state;
            bestEndY = iy;
          }
        }
      }

      for (let moveDir = 0; moveDir < 4; moveDir++) {
        const [dx, dy] = DIRS[moveDir];
        const nx = ix + dx;
        const ny = iy + dy;
        if (nx < 1 || nx > cols - 2 || ny < 1 || ny > rows - 2) continue;
        const nIndex = gridIndex(nx, ny);
        if (blocked[nIndex]) continue;

        let edgeBlocked = 0;
        let edgeIndex = 0;
        if (moveDir === 0 || moveDir === 2) {
          edgeIndex = iy * cols + Math.min(ix, nx);
          edgeBlocked = blockedH[edgeIndex];
        } else {
          edgeIndex = Math.min(iy, ny) * cols + ix;
          edgeBlocked = blockedV[edgeIndex];
        }
        if (edgeBlocked) continue;

        let stepCost = 1;
        if (moveDir !== dir) stepCost += BEND_COST + centerBias(ix * WIRE_GRID);
        if (moveDir === 0 || moveDir === 2) {
          const owner = usedH[edgeIndex];
          if (owner !== -1 && owner !== netIndex) stepCost += OVERLAP_PENALTY;
          if (vertexV[nIndex] !== -1 && vertexV[nIndex] !== netIndex) stepCost += CROSS_PENALTY;
        } else {
          const owner = usedV[edgeIndex];
          if (owner !== -1 && owner !== netIndex) stepCost += OVERLAP_PENALTY;
          if (vertexH[nIndex] !== -1 && vertexH[nIndex] !== netIndex) stepCost += CROSS_PENALTY;
        }
        const nextState = nIndex * 4 + moveDir;
        const nextScore = current + stepCost;
        if (nextScore + 1e-9 < gScore[nextState]) {
          gScore[nextState] = nextScore;
          parent[nextState] = state;
          heap.push(nextState, nextScore + heuristic(nx, ny));
        }
      }
    }

    let finalPoints: Point[];
    let densePoints: Point[];
    if (bestState >= 0 && bestEndY >= 0) {
      const gridPoints: Point[] = [];
      let cursor = bestState;
      const seen = new Set<number>();
      while (cursor >= 0 && !seen.has(cursor)) {
        seen.add(cursor);
        const base = Math.floor(cursor / 4);
        const ix = base % cols;
        const iy = Math.floor(base / cols);
        gridPoints.push({ x: ix * WIRE_GRID, y: iy * WIRE_GRID });
        cursor = parent[cursor];
      }
      gridPoints.reverse();
      densePoints = [from, { x: sx, y: from.y }, ...gridPoints, { x: tx, y: to.y }, to];
      finalPoints = simplifyPath(densePoints);

      for (let index = 1; index < densePoints.length; index++) {
        markSegment(densePoints[index - 1], densePoints[index], netIndex);
      }
    } else {
      finalPoints = fallbackRoute(from, to);
      densePoints = finalPoints;
    }

    denseRoutes.push({ id: wire.id, sourceKey: wire.sourceKey, points: densePoints });
    resultWires[wire.id] = { id: wire.id, points: finalPoints, hops: [] };
  }

  const analysis = analyzeRoutes(denseRoutes);
  for (const wire of Object.values(resultWires)) {
    wire.hops = analysis.hops[wire.id] ?? [];
  }
  return { wires: resultWires, junctions: analysis.junctions };
}

interface Segment {
  a: Point;
  b: Point;
}

function segmentsOf(points: Point[]): Segment[] {
  const segments: Segment[] = [];
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    if (!samePoint(a, b)) segments.push({ a, b });
  }
  return segments;
}

interface Crossing {
  point: Point;
  horizontalWire: string;
  verticalWire: string;
  canHopHorizontal: boolean;
  canHopVertical: boolean;
  interiorBoth: boolean;
}

function perpendicularCrossing(a: Segment, b: Segment, aId: string, bId: string): Crossing | null {
  const aHoriz = Math.abs(a.a.y - a.b.y) < 0.01;
  const bHoriz = Math.abs(b.a.y - b.b.y) < 0.01;
  if (aHoriz === bHoriz) return null;
  const horizontal = aHoriz ? a : b;
  const vertical = aHoriz ? b : a;
  const y = horizontal.a.y;
  const x = vertical.a.x;
  const minHX = Math.min(horizontal.a.x, horizontal.b.x);
  const maxHX = Math.max(horizontal.a.x, horizontal.b.x);
  const minVY = Math.min(vertical.a.y, vertical.b.y);
  const maxVY = Math.max(vertical.a.y, vertical.b.y);
  const eps = 0.01;
  if (x < minHX - eps || x > maxHX + eps || y < minVY - eps || y > maxVY + eps) {
    return null;
  }
  const xInterior = x > minHX + HOP_RADIUS + 0.5 && x < maxHX - HOP_RADIUS - 0.5;
  const yInterior = y > minVY + HOP_RADIUS + 0.5 && y < maxVY - HOP_RADIUS - 0.5;
  if (!xInterior && !yInterior) return null;
  return {
    point: { x, y },
    horizontalWire: aHoriz ? aId : bId,
    verticalWire: aHoriz ? bId : aId,
    canHopHorizontal: xInterior,
    canHopVertical: yInterior,
    interiorBoth: xInterior && yInterior,
  };
}

export interface DenseRoute {
  id: string;
  sourceKey: string;
  points: Point[];
}

export function analyzeRoutes(routes: DenseRoute[]): {
  hops: Record<string, WireHop[]>;
  junctions: WireJunction[];
} {
  const hops: Record<string, WireHop[]> = {};
  const junctions: WireJunction[] = [];
  const simplified = routes.map((route) => simplifyPath(route.points));
  const segmentList = simplified.map(segmentsOf);

  const addHop = (wireId: string, point: Point, orientation: "h" | "v") => {
    let list = hops[wireId];
    if (!list) {
      list = [];
      hops[wireId] = list;
    }
    if (
      !list.some(
        (hop) => Math.abs(hop.x - point.x) < 0.5 && Math.abs(hop.y - point.y) < 0.5 && hop.orientation === orientation,
      )
    ) {
      list.push({ x: point.x, y: point.y, orientation });
    }
  };

  for (let i = 0; i < routes.length; i++) {
    for (let j = i + 1; j < routes.length; j++) {
      const routeA = routes[i];
      const routeB = routes[j];
      for (const segA of segmentList[i]) {
        for (const segB of segmentList[j]) {
          const crossing = perpendicularCrossing(segA, segB, routeA.id, routeB.id);
          if (!crossing) continue;
          const sameSource = routeA.sourceKey === routeB.sourceKey;
          if (sameSource) {
            if (crossing.interiorBoth) {
              junctions.push({
                x: crossing.point.x,
                y: crossing.point.y,
                wireId: routeA.id,
                sourceKey: routeA.sourceKey,
              });
            }
            continue;
          }
          if (crossing.canHopHorizontal) {
            addHop(crossing.horizontalWire, crossing.point, "h");
          } else if (crossing.canHopVertical) {
            addHop(crossing.verticalWire, crossing.point, "v");
          }
        }
      }
    }
  }

  const groups: Record<string, DenseRoute[]> = {};
  for (const route of routes) {
    const existing = groups[route.sourceKey];
    if (existing) existing.push(route);
    else groups[route.sourceKey] = [route];
  }

  for (const [sourceKey, group] of Object.entries(groups)) {
    if (group.length < 2) continue;
    const adjacency: Record<string, Set<string>> = {};
    const pointsByKey: Record<string, Point> = {};
    const addVertex = (point: Point) => {
      const key = pointKey(point);
      pointsByKey[key] = point;
      adjacency[key] ??= new Set();
      return key;
    };
    for (const route of group) {
      for (let index = 1; index < route.points.length; index++) {
        const a = route.points[index - 1];
        const b = route.points[index];
        if (samePoint(a, b)) continue;
        const ka = addVertex(a);
        const kb = addVertex(b);
        adjacency[ka].add(kb);
        adjacency[kb].add(ka);
      }
    }
    for (const [key, neighbors] of Object.entries(adjacency)) {
      if (neighbors.size < 3) continue;
      const point = pointsByKey[key];
      junctions.push({
        x: point.x,
        y: point.y,
        wireId: group[0].id,
        sourceKey,
      });
    }
  }

  return { hops, junctions };
}

export function wirePathWithHops(points: Point[], hops: WireHop[] = []): string {
  if (!points.length) return "";
  const commands: string[] = [`M ${num(points[0].x)} ${num(points[0].y)}`];
  const lineTo = (point: Point) => {
    commands.push(`L ${num(point.x)} ${num(point.y)}`);
  };
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    if (samePoint(a, b)) continue;
    const horizontal = Math.abs(a.y - b.y) < 0.01;
    const lower = horizontal ? Math.min(a.x, b.x) : Math.min(a.y, b.y);
    const upper = horizontal ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
    const sign = horizontal ? (b.x >= a.x ? 1 : -1) : b.y >= a.y ? 1 : -1;
    const onSegment = hops
      .filter(
        (hop) =>
          hop.orientation === (horizontal ? "h" : "v") &&
          Math.abs((horizontal ? hop.y : hop.x) - (horizontal ? a.y : a.x)) < 0.5 &&
          (horizontal ? hop.x : hop.y) > lower + HOP_RADIUS &&
          (horizontal ? hop.x : hop.y) < upper - HOP_RADIUS,
      )
      .sort((h1, h2) => (horizontal ? (h1.x - h2.x) * sign : (h1.y - h2.y) * sign));
    let cursor = a;
    for (const hop of onSegment) {
      if (horizontal) {
        const before = { x: hop.x - sign * HOP_RADIUS, y: a.y };
        const after = { x: hop.x + sign * HOP_RADIUS, y: a.y };
        if ((before.x - cursor.x) * sign < 0.5) continue;
        lineTo(before);
        commands.push(`Q ${num(hop.x)} ${num(a.y - HOP_RADIUS * 2)} ${num(after.x)} ${num(after.y)}`);
        cursor = after;
      } else {
        const before = { x: a.x, y: hop.y - sign * HOP_RADIUS };
        const after = { x: a.x, y: hop.y + sign * HOP_RADIUS };
        if ((before.y - cursor.y) * sign < 0.5) continue;
        lineTo(before);
        commands.push(`Q ${num(a.x + HOP_RADIUS * 2)} ${num(hop.y)} ${num(after.x)} ${num(after.y)}`);
        cursor = after;
      }
    }
    lineTo(b);
  }
  return commands.join(" ");
}
