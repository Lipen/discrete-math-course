/* Region outlines for prime implicants: continuous frames, wrap-around and term badges. */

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

function drawFrame(
  root: SVGElement,
  left: number,
  top: number,
  right: number,
  bottom: number,
  open: FrameEdges,
  options: { primeIndex: number; selected: boolean; active: boolean },
): SVGElement {
  const gap = 5;
  const radius = Math.min(8, (right - left) / 2, (bottom - top) / 2);
  const d: string[] = [];
  const segment = (x1: number, y1: number, x2: number, y2: number) =>
    d.push(`M ${x1} ${y1} L ${x2} ${y2}`);
  const arc = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number) =>
    d.push(`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`);
  if (!open.top) segment(left + (open.left ? gap : radius), top, right - (open.right ? gap : radius), top);
  if (!open.bottom) segment(left + (open.left ? gap : radius), bottom, right - (open.right ? gap : radius), bottom);
  if (!open.left) segment(left, top + (open.top ? gap : radius), left, bottom - (open.bottom ? gap : radius));
  if (!open.right) segment(right, top + (open.top ? gap : radius), right, bottom - (open.bottom ? gap : radius));
  if (!open.top && !open.left) arc(left + radius, top, left, top, left, top + radius);
  if (!open.top && !open.right) arc(right - radius, top, right, top, right, top + radius);
  if (!open.bottom && !open.right) arc(right, bottom - radius, right, bottom, right - radius, bottom);
  if (!open.bottom && !open.left) arc(left + radius, bottom, left, bottom, left, bottom - radius);

  const group = svgEl("g", {
    class: `k-frame ${termClass(options.primeIndex)}${options.selected ? "" : " is-free"}${options.active ? " is-active" : ""}`,
    "data-prime": String(options.primeIndex),
    "data-selected": options.selected ? "true" : "false",
  });
  const fill = svgEl("rect", {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
    rx: radius,
    class: "k-fill",
  });
  const path = svgEl("path", { d: d.join(" "), class: "k-stroke" });
  group.append(fill, path);
  root.appendChild(group);
  return group;
}

function addBadge(group: SVGElement, x: number, y: number, termNumber: number): void {
  const badge = svgEl("circle", { cx: x, cy: y, r: 8, class: "k-badge" });
  const text = svgEl("text", { x, y: y + 3.5, class: "k-badge-text" });
  text.textContent = String(termNumber);
  group.append(badge, text);
}

function placeBadges(requests: Array<{ group: SVGElement; left: number; top: number; right: number; bottom: number; termNumber: number }>): void {
  const placed: Array<{ x: number; y: number }> = [];
  const pad = 11;
  for (const request of requests) {
    const { group, left, top, right, bottom, termNumber } = request;
    const centerX = (left + right) / 2;
    const centerY = (top + bottom) / 2;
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
    for (let x = left + pad; x <= right - pad + 0.01; x += 18) {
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
      if (nearest >= 18) {
        best = candidate;
        break;
      }
      if (nearest > bestDistance) {
        bestDistance = nearest;
        best = candidate;
      }
    }
    const x = Math.max(left + 9, Math.min(right - 9, best[0]));
    const y = Math.max(top + 9, Math.min(bottom - 9, best[1]));
    addBadge(group, x, y, termNumber);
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
  const cells = new Map<number, HTMLElement>();
  for (const cell of grid.querySelectorAll<HTMLElement>(".kmap-cell")) {
    cells.set(Number(cell.dataset.m), cell);
  }
  const rowAt = new Map(rows.map((code, index) => [code, index]));
  const colAt = new Map(cols.map((code, index) => [code, index]));
  const selectedOrdinal = new Map<number, number>(selected.map((primeIndex, position) => [primeIndex, position + 1]));
  const layerMask = (1 << layerBits) - 1;
  const inset = 3;
  const badgeRequests: Array<{ group: SVGElement; left: number; top: number; right: number; bottom: number; termNumber: number }> = [];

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
    let firstSegment = true;
    for (const [r0, r1] of rowSegments) {
      for (const [c0, c1] of colSegments) {
        const firstM = (((rows[r0] << colBits) | cols[c0]) << layerBits) | (layerBits ? layer : 0);
        const lastM = (((rows[r1] << colBits) | cols[c1]) << layerBits) | (layerBits ? layer : 0);
        const first = cells.get(firstM);
        const last = cells.get(lastM);
        if (!first || !last) continue;
        const left = first.offsetLeft + inset;
        const top = first.offsetTop + inset;
        const right = last.offsetLeft + last.offsetWidth - inset;
        const bottom = last.offsetTop + last.offsetHeight - inset;
        const group = drawFrame(
          root,
          left,
          top,
          right,
          bottom,
          {
            top: rowWrap && r0 === 0,
            bottom: rowWrap && r1 === rows.length - 1,
            left: colWrap && c0 === 0,
            right: colWrap && c1 === cols.length - 1,
          },
          { primeIndex, selected: isSelected, active: isActive },
        );
        if (isSelected && firstSegment) {
          const ordinal = selectedOrdinal.get(primeIndex);
          if (ordinal !== undefined) badgeRequests.push({ group, left, top, right, bottom, termNumber: ordinal });
        }
        firstSegment = false;
      }
    }
  }
  placeBadges(badgeRequests);
  grid.appendChild(root);
}
