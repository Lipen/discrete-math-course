/* Four-dimensional hypercube projection: vertices are 4-bit minterms, edges differ in one bit. */

import { bitsOf } from "../../core/bits";

export interface Hypercube4Options {
  width: number;
  height: number;
  yaw: number;
  pitch: number;
  twist: number;
}

export interface Hypercube4Vertex {
  m: number;
  bits: string;
  x: number;
  y: number;
  depth: number;
}

export interface Hypercube4Edge {
  key: string;
  a: number;
  b: number;
  kind: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  depth: number;
}

export interface Hypercube4Scene {
  width: number;
  height: number;
  vertices: Hypercube4Vertex[];
  edges: Hypercube4Edge[];
}

interface Projected4 {
  x: number;
  y: number;
  depth: number;
}

export function project4D(m: number, yaw: number, pitch: number, twist: number): Projected4 {
  const bits = bitsOf(m, 4);
  const c0 = bits[0] ? 1 : -1;
  const c1 = bits[1] ? 1 : -1;
  const c2 = bits[2] ? 1 : -1;
  const c3 = bits[3] ? 1 : -1;

  const cosT = Math.cos(twist);
  const sinT = Math.sin(twist);
  const x4 = c0 * cosT - c3 * sinT;
  const w4 = c0 * sinT + c3 * cosT;
  const f4 = 1 / (2.0 - 0.6 * w4);

  const x3 = x4 * f4;
  const y3 = c1 * f4;
  const z3 = c2 * f4;

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const xr = x3 * cosY - z3 * sinY;
  const zr = x3 * sinY + z3 * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const yr = y3 * cosP - zr * sinP;
  const depth = y3 * sinP + zr * cosP;

  return { x: xr, y: yr, depth };
}

export function buildHypercube4Scene(options: Hypercube4Options): Hypercube4Scene {
  const { width, height, yaw, pitch, twist } = options;
  const count = 16;
  const raw: Projected4[] = [];
  for (let m = 0; m < count; m++) raw.push(project4D(m, yaw, pitch, twist));

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of raw) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(1e-6, maxY - minY);
  const padX = width < 460 ? 30 : 42;
  const padY = height < 360 ? 26 : 34;
  const scale = Math.min((width - padX * 2) / spanX, (height - padY * 2) / spanY);
  const originX = (width - (minX + maxX) * scale) / 2;
  const originY = (height + (minY + maxY) * scale) / 2;

  const positions = raw.map((point) => ({
    x: originX + point.x * scale,
    y: originY - point.y * scale,
    depth: point.depth,
  }));

  const vertices: Hypercube4Vertex[] = [];
  for (let m = 0; m < count; m++) {
    const position = positions[m];
    vertices.push({
      m,
      bits: bitsOf(m, 4).join(""),
      x: position.x,
      y: position.y,
      depth: position.depth,
    });
  }
  vertices.sort((a, b) => a.depth - b.depth || a.m - b.m);

  const edges: Hypercube4Edge[] = [];
  for (let m = 0; m < count; m++) {
    for (let bit = 0; bit < 4; bit++) {
      const other = m ^ (1 << bit);
      if (other <= m) continue;
      const p1 = positions[m];
      const p2 = positions[other];
      edges.push({
        key: `${m}-${other}`,
        a: m,
        b: other,
        kind: bit,
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        depth: (p1.depth + p2.depth) / 2,
      });
    }
  }
  edges.sort((a, b) => a.depth - b.depth || a.a - b.a || a.b - b.b);

  return { width, height, vertices, edges };
}
