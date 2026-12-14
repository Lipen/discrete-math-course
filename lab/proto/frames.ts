/* Region outlines for prime implicants: thick layered frames, wrap-around and term badges. */

import type { Prime } from "./domain";

const NS = "http://www.w3.org/2000/svg";

type SvgAttrs = Record<string, string | number>;

function svgEl(tag: string, attrs: SvgAttrs): SVGElement {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

export function termClass(index: number): string {
  return `term-${index % 12}`;
}

function cyclicSegments(indices: Set<number>, total: number): Array<[number, number]> {
  if (indices.size === total) return [[0, total - 1]];
  let start = -1;
  for (let i = 0; i < total; i++) {
    if (!indices.has(i) && indices.has((i + 1) % total)) {
      start = (i + 1) % total;
      break;
    }
  }
  if (start < 0) return [[0, total - 1]];
  const sequence: number[] = [];
  let cursor = start;
  while (indices.has(cursor)) {
    sequence.push(cursor);
    cursor = (cursor + 1) % total;
    if (sequence.length > total) break;
  }
  const runs: Array<[number, number]> = [];
  let first = sequence[0];
  let previous = sequence[0];
  for (let i = 1; i < sequence.length; i++) {
    if (sequence[i] !== (previous + 1) % total) {
      runs.push([first, previous]);
      first = sequence[i];
    }
    previous = sequence[i];
  }
  runs.push([first, previous]);
  const out: Array<[number, number]> = [];
  for (const [a, b] of runs) {
    if (a <= b) out.push([a, b]);
    else {
      out.push([a, total - 1]);
      out.push([0, b]);
    }
  }
  return out;
}

interface FrameEdges {
  top: boolean;
  bottom: boolean;
  left: boolean;
  right: boolean;
}

interface FrameSpec {
  primeIndex: number;
  selected: boolean;
  active: boolean;
  ordinal: number | null;
  termNumber: number | null;
  left: number;
  top: number;
  right: number;
  bottom: number;
  outer: { left: number; top: number; right: number; bottom: number };
  open: FrameEdges;
}

interface BadgeRequest {
  left: number;
  top: number;
  right: number;
  bottom: number;
  termNumber: number;
  primeIndex: number;
}

function framePath(spec: FrameSpec): { d: string; radius: number } {
  const { left, top, right, bottom, open, outer } = spec;
  const radius = Math.min(7, (right - left) / 2, (bottom - top) / 2);
  const d: string[] = [];
  const segment = (x1: number, y1: number, x2: number, y2: number) =>
    d.push(`M ${x1} ${y1} L ${x2} ${y2}`);
  const arc = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number) =>
    d.push(`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`);
  const horizontalStart = open.left ? outer.left : left + radius;
  const horizontalEnd = open.right ? outer.right : right - radius;
  const verticalStart = open.top ? outer.top : top + radius;
  const verticalEnd = open.bottom ? outer.bottom : bottom - radius;
  if (!open.top) segment(horizontalStart, top, horizontalEnd, top);
  if (!open.bottom) segment(horizontalStart, bottom, horizontalEnd, bottom);
  if (!open.left) segment(left, verticalStart, left, verticalEnd);
  if (!open.right) segment(right, verticalStart, right, verticalEnd);
  if (!open.top && !open.left) arc(left + radius, top, left, top, left, top + radius);
  if (!open.top && !open.right) arc(right - radius, top, right, top, right, top + radius);
  if (!open.bottom && !open.right) arc(right, bottom - radius, right, bottom, right - radius, bottom);
  if (!open.bottom && !open.left) arc(left + radius, bottom, left, bottom, left, bottom - radius);
  return { d: d.join(" "), radius };
}

function addBadge(layer: SVGElement, x: number, y: number, termNumber: number, primeIndex: number): void {
  const group = svgEl("g", { class: `k-badge-group ${termClass(primeIndex)}` });
  group.append(
    svgEl("circle", { cx: x, cy: y, r: 11, class: "k-badge-ring" }),
    svgEl("circle", { cx: x, cy: y, r: 8.5, class: "k-badge" }),
  );
  const text = svgEl("text", { x, y: y + 3.8, class: "k-badge-text" });
  text.textContent = String(termNumber);
  group.append(text);
  layer.append(group);
}

function placeBadges(layer: SVGElement, requests: BadgeRequest[]): void {
  const placed: Array<{ x: number; y: number }> = [];
  for (const request of requests) {
    const { left, top, right, bottom, termNumber, primeIndex } = request;
    const centerX = (left + right) / 2;
    const centerY = (top + bottom) / 2;
    const pad = 13;
    const candidates: Array<[number, number]> = [
      [right - pad, top + pad],
      [right - pad, bottom - pad],
      [centerX, top + pad],
      [centerX, bottom - pad],
      [left + pad, top + pad],
      [left + pad, bottom - pad],
      [right - pad, centerY],
      [left + pad, centerY],
    ];
    for (let x = left + pad; x <= right - pad + 0.01; x += 20) {
      candidates.push([x, top + pad]);
      candidates.push([x, bottom - pad]);
    }
    let best = candidates[0];
    let bestDistance = -1;
    for (const candidate of candidates) {
      let nearest = Infinity;
      for (const point of placed) {
        nearest = Math.min(nearest, Math.hypot(candidate[0] - point.x, candidate[1] - point.y));
      }
      if (nearest >= 24) {
        best = candidate;
        break;
      }
      if (nearest > bestDistance) {
        bestDistance = nearest;
        best = candidate;
      }
    }
    const safeX = Math.min(12, (right - left) / 2);
    const safeY = Math.min(12, (bottom - top) / 2);
    const x = Math.max(left + safeX, Math.min(right - safeX, best[0]));
    const y = Math.max(top + safeY, Math.min(bottom - safeY, best[1]));
    addBadge(layer, x, y, termNumber, primeIndex);
    placed.push({ x, y });
  }
}

export interface FrameRequest {
  grid: HTMLElement;
  rows: number[];
  cols: number[];
  colBits: number;
  layerBits: number;
  layer: number;
  primes: Prime[];
  selected: number[];
  activePrime: number;
}

export function renderFrames(request: FrameRequest): void {
  const { grid, rows, cols, colBits, layerBits, layer, primes, selected, activePrime } = request;
  for (const old of grid.querySelectorAll(".k-map-overlay")) old.remove();
  const width = grid.clientWidth;
  const height = grid.clientHeight;
  if (!width || !height) return;
  const root = svgEl("svg", {
    class: "k-map-overlay",
    viewBox: `0 0 ${width} ${height}`,
    "aria-hidden": "true",
  });
  const fillLayer = svgEl("g", { class: "k-fills" });
  const strokeLayer = svgEl("g", { class: "k-strokes" });
  const badgeLayer = svgEl("g", { class: "k-badges" });
  root.append(fillLayer, strokeLayer, badgeLayer);

  const cells = new Map<number, HTMLElement>();
  for (const cell of grid.querySelectorAll<HTMLElement>(".kmap-cell")) {
    cells.set(Number(cell.dataset.m), cell);
  }
  const rowAt = new Map(rows.map((code, index) => [code, index]));
  const colAt = new Map(cols.map((code, index) => [code, index]));
  const selectedOrdinal = new Map<number, number>(
    selected.map((primeIndex, position) => [primeIndex, position + 1]),
  );
  const layerMask = (1 << layerBits) - 1;

  const selectedIndices = primes
    .map((_, primeIndex) => primeIndex)
    .filter((primeIndex) => selectedOrdinal.has(primeIndex));
  const coverSets = new Map<number, Set<number>>();
  const coverSetOf = (primeIndex: number): Set<number> => {
    const cached = coverSets.get(primeIndex);
    if (cached) return cached;
    const set = new Set(primes[primeIndex].covers);
    coverSets.set(primeIndex, set);
    return set;
  };
  const overlaps = (a: number, b: number): boolean => {
    const left = coverSetOf(a);
    for (const minterm of coverSetOf(b)) if (left.has(minterm)) return true;
    return false;
  };
  const levels = new Map<number, number>();
  for (const primeIndex of selectedIndices) {
    const used = new Set<number>();
    for (const other of selectedIndices) {
      if (other === primeIndex) continue;
      const otherLevel = levels.get(other);
      if (otherLevel !== undefined && overlaps(primeIndex, other)) used.add(otherLevel);
    }
    let level = 0;
    while (used.has(level)) level++;
    levels.set(primeIndex, level);
  }
  if (activePrime >= 0 && !levels.has(activePrime)) {
    const used = new Set<number>();
    for (const other of selectedIndices) {
      const otherLevel = levels.get(other);
      if (otherLevel !== undefined && overlaps(activePrime, other)) used.add(otherLevel);
    }
    let level = 0;
    while (used.has(level)) level++;
    levels.set(activePrime, level);
  }
  const insetOf = (primeIndex: number): number => 4 + Math.min(levels.get(primeIndex) ?? 0, 4) * 5;
  const specs: FrameSpec[] = [];

  for (let primeIndex = 0; primeIndex < primes.length; primeIndex++) {
    const prime = primes[primeIndex];
    const isSelected = selectedOrdinal.has(primeIndex);
    const isActive = activePrime === primeIndex;
    if (!isSelected && !isActive) continue;
    const covers = layerBits ? prime.covers.filter((m) => (m & layerMask) === layer) : prime.covers;
    if (!covers.length) continue;
    const rowSet = new Set<number>();
    const colSet = new Set<number>();
    for (const m of covers) {
      const inner = layerBits ? m >> layerBits : m;
      const rowCode = inner >> colBits;
      const colCode = inner & ((1 << colBits) - 1);
      const rowIndex = rowAt.get(rowCode);
      const colIndex = colAt.get(colCode);
      if (rowIndex !== undefined) rowSet.add(rowIndex);
      if (colIndex !== undefined) colSet.add(colIndex);
    }
    if (!rowSet.size || !colSet.size) continue;
    const rowSegments = cyclicSegments(rowSet, rows.length);
    const colSegments = cyclicSegments(colSet, cols.length);
    const rowWrap = rowSegments.length > 1;
    const colWrap = colSegments.length > 1;
    const ordinal = selectedOrdinal.get(primeIndex) ?? null;
    const inset = insetOf(primeIndex);
    for (const [r0, r1] of rowSegments) {
      for (const [c0, c1] of colSegments) {
        const firstM = (((rows[r0] << colBits) | cols[c0]) << layerBits) | (layerBits ? layer : 0);
        const lastM = (((rows[r1] << colBits) | cols[c1]) << layerBits) | (layerBits ? layer : 0);
        const first = cells.get(firstM);
        const last = cells.get(lastM);
        if (!first || !last) continue;
        const outer = {
          left: first.offsetLeft,
          top: first.offsetTop,
          right: last.offsetLeft + last.offsetWidth,
          bottom: last.offsetTop + last.offsetHeight,
        };
        const left = outer.left + inset;
        const top = outer.top + inset;
        const right = outer.right - inset;
        const bottom = outer.bottom - inset;
        specs.push({
          primeIndex,
          selected: isSelected,
          active: isActive,
          ordinal,
          termNumber: isSelected ? ordinal : null,
          left,
          top,
          right,
          bottom,
          outer,
          open: {
            top: rowWrap && r0 === 0,
            bottom: rowWrap && r1 === rows.length - 1,
            left: colWrap && c0 === 0,
            right: colWrap && c1 === cols.length - 1,
          },
        });
      }
    }
  }

  specs.sort(
    (a, b) =>
      Number(a.active) - Number(b.active) ||
      (a.ordinal ?? 99) - (b.ordinal ?? 99) ||
      a.primeIndex - b.primeIndex,
  );

  for (const spec of specs) {
    if (!spec.active) continue;
    const { radius } = framePath(spec);
    const fillLeft = spec.open.left ? spec.outer.left : spec.left;
    const fillTop = spec.open.top ? spec.outer.top : spec.top;
    const fillRight = spec.open.right ? spec.outer.right : spec.right;
    const fillBottom = spec.open.bottom ? spec.outer.bottom : spec.bottom;
    fillLayer.append(
      svgEl("rect", {
        x: fillLeft,
        y: fillTop,
        width: fillRight - fillLeft,
        height: fillBottom - fillTop,
        rx: radius,
        class: `k-fill ${termClass(spec.primeIndex)}${spec.selected ? "" : " is-free"}`,
      }),
    );
  }

  for (const spec of specs) {
    const { d } = framePath(spec);
    const group = svgEl("g", {
      class: `k-frame ${termClass(spec.primeIndex)}${spec.selected ? "" : " is-free"}${spec.active ? " is-active" : ""}`,
      "data-prime": String(spec.primeIndex),
      "data-selected": spec.selected ? "true" : "false",
      "data-term": spec.ordinal === null ? "" : String(spec.ordinal),
    });
    group.append(
      svgEl("path", { d, class: "k-halo" }),
      svgEl("path", { d, class: "k-stroke" }),
    );
    strokeLayer.append(group);
  }

  const badgeRequests: BadgeRequest[] = specs
    .filter((spec): spec is FrameSpec & { termNumber: number } => spec.termNumber !== null)
    .sort((a, b) => (a.termNumber ?? 0) - (b.termNumber ?? 0) || a.primeIndex - b.primeIndex)
    .map((spec) => ({
      left: spec.left,
      top: spec.top,
      right: spec.right,
      bottom: spec.bottom,
      termNumber: spec.termNumber,
      primeIndex: spec.primeIndex,
    }));
  placeBadges(badgeLayer, badgeRequests);
  grid.appendChild(root);
}
