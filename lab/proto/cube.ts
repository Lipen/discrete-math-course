/* Boolean cube view: minterms as vertices, selected implicants as subcubes. */

import type { CellValue, Prime, Vars } from "./domain";

export interface CubeTermColor {
  color: string;
  soft: string;
  ink: string;
}

export interface CubeNodeColor {
  fill: string;
  border: string;
  text: string;
}

export interface CubePalette {
  terms: CubeTermColor[];
  free: CubeTermColor;
  paper: string;
  ink: string;
  muted: string;
  line: string;
  value0: CubeNodeColor;
  value1: CubeNodeColor;
  valueX: CubeNodeColor;
}

export interface CubeNode {
  base: number;
  minterm: number;
  bits: string;
  value: CellValue;
  x: number;
  y: number;
  depth: number;
  pips: number[];
  active: boolean;
}

export interface CubeEdge {
  a: number;
  b: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface CubeTermEdge {
  a: number;
  b: number;
  position: number;
  colorIndex: number;
  free: boolean;
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface CubeScene {
  width: number;
  height: number;
  baseDim: number;
  layerBits: number;
  layerText: string;
  nodes: CubeNode[];
  edges: CubeEdge[];
  termEdges: CubeTermEdge[];
  activeOrdinal: number;
  activeColorIndex: number;
  activeFree: boolean;
}

export interface CubeSceneInput {
  n: Vars;
  cells: CellValue[];
  layer: number;
  primes: Prime[];
  selected: number[];
  activePrime: number;
  yaw: number;
  pitch: number;
  twist: number;
  width: number;
  height: number;
}

interface ProjectedPoint {
  x: number;
  y: number;
  depth: number;
}

function projectBase(
  base: number,
  baseDim: number,
  yaw: number,
  pitch: number,
  twist: number,
): ProjectedPoint {
  const coords = [0, 0, 0, 0];
  for (let index = 0; index < baseDim; index++) {
    const bit = (base >> (baseDim - 1 - index)) & 1;
    coords[index] = bit ? 1 : -1;
  }

  let x3 = coords[0];
  let y3 = coords[1];
  let z3 = baseDim >= 3 ? coords[2] : 0;

  if (baseDim === 4) {
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);
    const x4 = coords[0] * cosT - coords[3] * sinT;
    const w4 = coords[0] * sinT + coords[3] * cosT;
    const f4 = 1 / (2.0 - 0.85 * w4);
    x3 = x4 * f4;
    y3 = coords[1] * f4;
    z3 = coords[2] * f4;
  }

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const xr = x3 * cosY - z3 * sinY;
  const zr = x3 * sinY + z3 * cosY;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const yr = y3 * cosP - zr * sinP;
  const z2 = y3 * sinP + zr * cosP;
  const f3 = baseDim === 4 ? 1 : 2.6 / (4.2 - z2);

  return {
    x: xr * f3,
    y: yr * f3,
    depth: z2,
  };
}

export function buildCubeScene(input: CubeSceneInput): CubeScene {
  const baseDim = Math.min(input.n, 4);
  const layerBits = input.n - baseDim;
  const layerMask = layerBits > 0 ? (1 << layerBits) - 1 : 0;
  const layer = layerBits > 0 ? input.layer & layerMask : 0;
  const layerText = layerBits > 0 ? layer.toString(2).padStart(layerBits, "0") : "";
  const count = 1 << baseDim;
  const raw: ProjectedPoint[] = [];
  for (let base = 0; base < count; base++) {
    raw.push(projectBase(base, baseDim, input.yaw, input.pitch, input.twist));
  }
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
  const pad = input.width < 480 ? 26 : 36;
  const scale = Math.min(
    Math.max(1, input.width - pad * 2) / spanX,
    Math.max(1, input.height - pad * 2) / spanY,
  );
  const originX = (input.width - (minX + maxX) * scale) / 2;
  const originY = (input.height + (minY + maxY) * scale) / 2;
  const projected: ProjectedPoint[] = raw.map((point) => ({
    x: originX + point.x * scale,
    y: originY - point.y * scale,
    depth: point.depth,
  }));

  const layerMinterm = (base: number): number => (layerBits > 0 ? (base << layerBits) | layer : base);

  const pipsByBase = new Map<number, number[]>();
  input.selected.forEach((primeIndex, position) => {
    const prime = input.primes[primeIndex];
    if (!prime) return;
    for (const minterm of prime.covers) {
      if (layerBits > 0 && (minterm & layerMask) !== layer) continue;
      const base = layerBits > 0 ? minterm >> layerBits : minterm;
      if (base < 0 || base >= count) continue;
      const list = pipsByBase.get(base);
      if (list) {
        if (!list.includes(position)) list.push(position);
      } else {
        pipsByBase.set(base, [position]);
      }
    }
  });
  for (const list of pipsByBase.values()) list.sort((a, b) => a - b);

  const activeOrdinal = input.activePrime >= 0 ? input.selected.indexOf(input.activePrime) : -1;
  const activeFree = input.activePrime >= 0 && activeOrdinal < 0;
  const activeColorIndex = activeOrdinal >= 0 ? activeOrdinal % 12 : -1;
  const activeBases = new Set<number>();
  if (input.activePrime >= 0) {
    const active = input.primes[input.activePrime];
    if (active) {
      for (const minterm of active.covers) {
        if (layerBits > 0 && (minterm & layerMask) !== layer) continue;
        const base = layerBits > 0 ? minterm >> layerBits : minterm;
        if (base >= 0 && base < count) activeBases.add(base);
      }
    }
  }

  const edges: CubeEdge[] = [];
  for (let base = 0; base < count; base++) {
    for (let bit = 0; bit < baseDim; bit++) {
      const neighbor = base ^ (1 << bit);
      if (neighbor <= base) continue;
      const p1 = projected[base];
      const p2 = projected[neighbor];
      edges.push({ a: base, b: neighbor, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
    }
  }

  const termEdges: CubeTermEdge[] = [];
  const selectedEntries = input.selected.map((primeIndex, position) => ({ primeIndex, position }));
  if (input.activePrime >= 0 && activeOrdinal < 0 && input.primes[input.activePrime]) {
    selectedEntries.push({ primeIndex: input.activePrime, position: -1 });
  }
  for (const { primeIndex, position } of selectedEntries) {
    const prime = input.primes[primeIndex];
    if (!prime) continue;
    const bases = new Set<number>();
    for (const minterm of prime.covers) {
      if (layerBits > 0 && (minterm & layerMask) !== layer) continue;
      const base = layerBits > 0 ? minterm >> layerBits : minterm;
      if (base >= 0 && base < count) bases.add(base);
    }
    if (bases.size < 2) continue;
    const free = position < 0;
    const colorIndex = free ? -1 : position % 12;
    const active = primeIndex === input.activePrime;
    const sorted = [...bases].sort((a, b) => a - b);
    for (const base of sorted) {
      for (let bit = 0; bit < baseDim; bit++) {
        const neighbor = base ^ (1 << bit);
        if (neighbor <= base || !bases.has(neighbor)) continue;
        const p1 = projected[base];
        const p2 = projected[neighbor];
        termEdges.push({
          a: base,
          b: neighbor,
          position,
          colorIndex,
          free,
          active,
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
        });
      }
    }
  }
  termEdges.sort((a, b) => Number(a.active) - Number(b.active) || a.position - b.position || a.a - b.a);

  const nodes: CubeNode[] = [];
  for (let base = 0; base < count; base++) {
    const minterm = layerMinterm(base);
    const point = projected[base];
    nodes.push({
      base,
      minterm,
      bits: base.toString(2).padStart(baseDim, "0"),
      value: input.cells[minterm] ?? 0,
      x: point.x,
      y: point.y,
      depth: point.depth,
      pips: pipsByBase.get(base) ?? [],
      active: activeBases.has(base),
    });
  }
  nodes.sort((a, b) => a.depth - b.depth || a.base - b.base);

  return {
    width: input.width,
    height: input.height,
    baseDim,
    layerBits,
    layerText,
    nodes,
    edges,
    termEdges,
    activeOrdinal,
    activeColorIndex,
    activeFree,
  };
}

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function drawCube(canvas: HTMLCanvasElement, scene: CubeScene, palette: CubePalette): void {
  const { width, height } = scene;
  if (width < 1 || height < 1) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pixelWidth = Math.max(1, Math.round(width * dpr));
  const pixelHeight = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1.25;
  ctx.globalAlpha = 0.78;
  for (const edge of scene.edges) line(ctx, edge.x1, edge.y1, edge.x2, edge.y2);

  for (const edge of scene.termEdges) {
    const color = edge.free ? palette.free : palette.terms[edge.colorIndex] ?? palette.free;
    ctx.setLineDash(edge.free ? [5, 4] : []);
    if (edge.active) {
      ctx.strokeStyle = color.color;
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = 10;
      line(ctx, edge.x1, edge.y1, edge.x2, edge.y2);
    }
    ctx.strokeStyle = palette.paper;
    ctx.globalAlpha = 0.96;
    ctx.lineWidth = edge.active ? 6.6 : 4.6;
    line(ctx, edge.x1, edge.y1, edge.x2, edge.y2);
    ctx.strokeStyle = color.color;
    ctx.globalAlpha = edge.active ? 1 : 0.92;
    ctx.lineWidth = edge.active ? 4.4 : 2.6;
    line(ctx, edge.x1, edge.y1, edge.x2, edge.y2);
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const minSide = Math.min(width, height);
  const compact = width < 480;
  const dense = scene.baseDim === 4;
  const nodeRadius = dense
    ? compact
      ? Math.max(8, Math.min(9, minSide * 0.028))
      : Math.max(10, Math.min(12, minSide * 0.032))
    : compact
      ? Math.max(8, Math.min(11, minSide * 0.03))
      : Math.max(10, Math.min(16, minSide * 0.036));
  const bitsFont = dense
    ? compact
      ? 7.2
      : 9.5
    : compact
      ? 8
      : Math.max(8.5, Math.min(11, nodeRadius * 0.78));
  const mintermFont = Math.max(6.5, bitsFont * 0.78);
  const pipRadius = compact ? 2 : dense ? 2.2 : 2.5;
  const activeColor =
    scene.activeColorIndex >= 0
      ? palette.terms[scene.activeColorIndex] ?? palette.free
      : palette.free;

  for (const node of scene.nodes) {
    const valueColor =
      node.value === 1 ? palette.value1 : node.value === "X" ? palette.valueX : palette.value0;
    const fill = node.active ? activeColor.soft : valueColor.fill;
    const border = node.active ? activeColor.color : valueColor.border;
    const text = node.active ? activeColor.ink : valueColor.text;

    ctx.beginPath();
    ctx.arc(node.x, node.y, nodeRadius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = node.active ? 2.6 : 1.25;
    ctx.stroke();

    if (node.pips.length > 0) {
      const gap = compact ? 5 : 7;
      const start = node.x - ((node.pips.length - 1) * gap) / 2;
      const pipY = node.y + nodeRadius + (compact ? 4.5 : 6.5);
      for (let index = 0; index < node.pips.length; index++) {
        const position = node.pips[index];
        const termColor = palette.terms[position % 12] ?? palette.free;
        const px = start + index * gap;
        ctx.beginPath();
        ctx.arc(px, pipY, pipRadius + 1.2, 0, Math.PI * 2);
        ctx.fillStyle = palette.paper;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, pipY, pipRadius, 0, Math.PI * 2);
        ctx.fillStyle = termColor.color;
        ctx.fill();
        if (position === scene.activeOrdinal) {
          ctx.beginPath();
          ctx.arc(px, pipY, pipRadius + 2.3, 0, Math.PI * 2);
          ctx.strokeStyle = termColor.color;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = text;
    ctx.font = `700 ${bitsFont}px "JetBrains Mono", monospace`;
    ctx.fillText(node.bits, node.x, compact ? node.y : node.y - bitsFont * 0.22);
    if (!compact && scene.baseDim < 4) {
      ctx.globalAlpha = node.active ? 0.86 : 0.72;
      ctx.font = `600 ${mintermFont}px "JetBrains Mono", monospace`;
      ctx.fillText(`m${node.minterm}`, node.x, node.y + bitsFont * 0.58);
      ctx.globalAlpha = 1;
    }
  }
}
