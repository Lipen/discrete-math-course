/* Pure force-directed layout for the reusable graph editor. */

export interface GraphNode {
  id: string;
  x: number;
  y: number;
  label?: string;
  accepting?: boolean;
  [key: string]: unknown;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  curve?: number;
  [key: string]: unknown;
}

export interface LayoutOptions {
  width: number;
  height: number;
  padding?: number;
  iterations?: number;
  minDistance?: number;
}

export interface CircularLayoutOptions {
  width: number;
  height: number;
  padding?: number;
  startAngle?: number;
}

/** Places nodes evenly on a circle, deterministically ordered by their input position. */
export function circularLayout(nodes: GraphNode[], options: CircularLayoutOptions): GraphNode[] {
  const width = Math.max(1, options.width);
  const height = Math.max(1, options.height);
  const padding = Math.max(8, options.padding ?? 36);
  const startAngle = options.startAngle ?? -Math.PI / 2;
  const result = nodes.map((node) => ({ ...node }));
  if (result.length === 0) return result;
  if (result.length === 1) {
    result[0] = { ...result[0], x: width / 2, y: height / 2 };
    return result;
  }
  const radius = Math.max(1, Math.min(width, height) / 2 - padding);
  const cx = width / 2;
  const cy = height / 2;
  const step = (Math.PI * 2) / result.length;
  result.forEach((node, index) => {
    const angle = startAngle + step * index;
    result[index] = {
      ...node,
      x: Math.max(padding, Math.min(width - padding, cx + Math.cos(angle) * radius)),
      y: Math.max(padding, Math.min(height - padding, cy + Math.sin(angle) * radius)),
    };
  });
  return result;
}

/** Fruchterman-Reingold style layout with deterministic tie-breaking, spacing and canvas fitting. */
export function forceLayout(nodes: GraphNode[], edges: GraphEdge[], options: LayoutOptions): GraphNode[] {
  const width = Math.max(1, options.width);
  const height = Math.max(1, options.height);
  const padding = Math.max(8, options.padding ?? 36);
  const iterations = Math.max(1, options.iterations ?? 120);
  const minDistance = Math.max(0, options.minDistance ?? 0);
  const result = nodes.map((node) => ({ ...node }));
  const count = result.length;
  if (count <= 1) {
    if (count === 1) result[0] = { ...result[0], x: width / 2, y: height / 2 };
    return result;
  }
  const index = new Map(result.map((node, position) => [node.id, position]));
  const k = Math.max(Math.sqrt((width * height) / count) * 0.92, (options.minDistance ?? 0) * 0.9);
  let temperature = Math.min(width, height) / 5;

  for (let iteration = 0; iteration < iterations; iteration++) {
    const displacement = Array.from({ length: count }, () => ({ x: 0, y: 0 }));
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        let dx = result[j].x - result[i].x;
        let dy = result[j].y - result[i].y;
        let distance = Math.hypot(dx, dy);
        if (distance < 0.001) {
          const angle = (i * 37 + j * 101) * 0.017;
          dx = Math.cos(angle);
          dy = Math.sin(angle);
          distance = 1;
        }
        const force = (k * k) / distance;
        const fx = (dx / distance) * force;
        const fy = (dy / distance) * force;
        displacement[i].x -= fx;
        displacement[i].y -= fy;
        displacement[j].x += fx;
        displacement[j].y += fy;
      }
    }
    for (const edge of edges) {
      const a = index.get(edge.from);
      const b = index.get(edge.to);
      if (a === undefined || b === undefined || a === b) continue;
      const dx = result[b].x - result[a].x;
      const dy = result[b].y - result[a].y;
      const distance = Math.max(0.001, Math.hypot(dx, dy));
      const force = (distance * distance) / k;
      const fx = (dx / distance) * force;
      const fy = (dy / distance) * force;
      displacement[a].x += fx;
      displacement[a].y += fy;
      displacement[b].x -= fx;
      displacement[b].y -= fy;
    }
    for (let i = 0; i < count; i++) {
      const dx = displacement[i].x;
      const dy = displacement[i].y;
      const length = Math.hypot(dx, dy);
      if (length > 0.001) {
        const step = Math.min(length, temperature);
        result[i].x += (dx / length) * step;
        result[i].y += (dy / length) * step;
      }
      // Mild gravity keeps disconnected components on the canvas.
      result[i].x += (width / 2 - result[i].x) * 0.015;
      result[i].y += (height / 2 - result[i].y) * 0.015;
      result[i].x = Math.max(padding, Math.min(width - padding, result[i].x));
      result[i].y = Math.max(padding, Math.min(height - padding, result[i].y));
    }
    temperature *= 0.935;
  }

  // Fit the settled cloud to the canvas so sparse graphs do not collapse around the center.
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const node of result) {
    minX = Math.min(minX, node.x);
    maxX = Math.max(maxX, node.x);
    minY = Math.min(minY, node.y);
    maxY = Math.max(maxY, node.y);
  }
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const availableX = Math.max(1, width - 2 * padding);
  const availableY = Math.max(1, height - 2 * padding);
  const scaleX = spanX > 0.5 ? availableX / spanX : Infinity;
  const scaleY = spanY > 0.5 ? availableY / spanY : Infinity;
  const fit = Math.min(scaleX, scaleY);
  if (Number.isFinite(fit) && fit > 1.02) {
    const clamped = Math.min(3, fit);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    for (const node of result) {
      node.x = Math.max(padding, Math.min(width - padding, width / 2 + (node.x - centerX) * clamped));
      node.y = Math.max(padding, Math.min(height - padding, height / 2 + (node.y - centerY) * clamped));
    }
  } else if (spanX <= 0.5 && spanY <= 0.5) {
    result.forEach((node, i) => {
      const angle = (i / count) * Math.PI * 2;
      node.x = Math.max(
        padding,
        Math.min(width - padding, width / 2 + Math.cos(angle) * Math.min(availableX, availableY) * 0.4),
      );
      node.y = Math.max(
        padding,
        Math.min(height - padding, height / 2 + Math.sin(angle) * Math.min(availableX, availableY) * 0.4),
      );
    });
  }

  if (minDistance > 0) {
    for (let pass = 0; pass < 40; pass++) {
      let moved = false;
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) {
          let dx = result[j].x - result[i].x;
          let dy = result[j].y - result[i].y;
          let distance = Math.hypot(dx, dy);
          if (distance >= minDistance) continue;
          moved = true;
          if (distance < 0.001) {
            const angle = (i * 37 + j * 101) * 0.017;
            dx = Math.cos(angle);
            dy = Math.sin(angle);
            distance = 1;
          }
          const push = (minDistance - distance) / 2;
          const ux = dx / distance;
          const uy = dy / distance;
          result[i].x = Math.max(padding, Math.min(width - padding, result[i].x - ux * push));
          result[i].y = Math.max(padding, Math.min(height - padding, result[i].y - uy * push));
          result[j].x = Math.max(padding, Math.min(width - padding, result[j].x + ux * push));
          result[j].y = Math.max(padding, Math.min(height - padding, result[j].y + uy * push));
        }
      }
      if (!moved) break;
    }
  }
  return result;
}
