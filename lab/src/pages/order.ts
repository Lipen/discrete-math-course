/* Order lab: relation matrix, Hasse diagram, bounds and two decompositions. */

import { clear, el, keepFocus, must, setPressed, status, svg } from "../core/dom";
import { math } from "../core/math";
import { type Ribbon, ribbon } from "../core/segmented";
import * as Order from "../domain/order";
import { type LayoutPoint, layoutHasse } from "../domain/order-layout";
import * as Sets from "../domain/sets";

type WitnessMode = "none" | "chain" | "antichain" | "both";

let n = 4;
let R: Sets.Matrix = [];
let focus: number | null = null;
let selected = new Set([2, 3]);
let witness: WitnessMode = "both";

const sizeRibbon: Ribbon = ribbon(
  must<HTMLElement>("#size"),
  [
    { value: "3", label: "3" },
    { value: "4", label: "4" },
    { value: "5", label: "5" },
    { value: "6", label: "6" },
  ],
  "4",
  (value) => {
    n = Number(value);
    focus = null;
    R = divisibility(n);
    selected = new Set([2, 3].filter((x) => x <= n));
    renderAll();
  },
);

ribbon(
  must<HTMLElement>("#witness"),
  [
    { value: "none", label: "нет" },
    { value: "chain", label: "цепь" },
    { value: "antichain", label: "антицепь" },
    { value: "both", label: "обе" },
  ],
  "both",
  (value) => {
    witness = value as WitnessMode;
    renderAll();
  },
);

const matrixNode = must<HTMLElement>("#matrix");
const propertiesNode = must<HTMLElement>("#properties");
const kindNode = must<HTMLElement>("#kind");
const hasseNode = must<HTMLElement>("#hasse");
const subsetNode = must<HTMLElement>("#subset");
const boundsNode = must<HTMLElement>("#bounds");
const boundMetrics = must<HTMLElement>("#bound-metrics");
const extremaNode = must<HTMLElement>("#extrema");
const dualityGrid = must<HTMLTableElement>("#duality-grid");
const witnessLines = must<HTMLElement>("#witness-lines");
const dualityStatus = must<HTMLElement>("#duality-status");
const elementsCount = must<HTMLElement>("#order-elements");
const coversCount = must<HTMLElement>("#order-covers");
const heightCount = must<HTMLElement>("#order-height");
const widthCount = must<HTMLElement>("#order-width");

function divisibility(size: number): Sets.Matrix {
  const matrix: Sets.Matrix = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  for (let i = 1; i <= size; i++) {
    for (let j = 1; j <= size; j++) matrix[i - 1][j - 1] = j % i === 0;
  }
  return matrix;
}

function diagonal(size: number): Sets.Matrix {
  return Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => i === j));
}

function randomPoset(size: number): Sets.Matrix {
  const order = Array.from({ length: size }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
  const matrix = diagonal(size);
  for (let i = 0; i < size; i++) {
    for (let j = i + 1; j < size; j++) {
      if (Math.random() < 0.34) matrix[order[i] - 1][order[j] - 1] = true;
    }
  }
  return Sets.transitiveClosure(matrix);
}

function branchAndIsolate(): Sets.Matrix {
  const matrix = diagonal(4);
  matrix[0][1] = true;
  matrix[0][2] = true;
  return matrix;
}

function chainStyle(index: number): { fill: string; stroke: string } {
  const step = Math.min(Math.max(index, 0), 5);
  return {
    fill: "color-mix(in srgb, var(--accent) " + (8 + step * 3) + "%, var(--card))",
    stroke: "color-mix(in srgb, var(--accent) " + (100 - step * 12) + "%, var(--card))",
  };
}

function renderMatrix(): void {
  clear(matrixNode);
  const table = el("table", { class: "bit-matrix" });
  const head = el("tr");
  head.appendChild(el("th", { text: "" }));
  for (let j = 0; j < n; j++) head.appendChild(el("th", { text: String(j + 1) }));
  const thead = el("thead");
  thead.appendChild(head);
  table.appendChild(thead);
  const body = el("tbody");
  for (let i = 0; i < n; i++) {
    const tr = el("tr");
    tr.appendChild(el("th", { text: String(i + 1) }));
    for (let j = 0; j < n; j++) {
      const td = el("td", { class: i === j ? "diag" : "" });
      const button = el("button", {
        type: "button",
        class: R[i][j] ? "on" : "",
        text: R[i][j] ? "1" : "0",
        "aria-label": "(" + (i + 1) + "," + (j + 1) + ")",
        "data-focus-key": "ord-" + i + "-" + j,
      });
      setPressed(button, R[i][j]);
      button.addEventListener("click", () => {
        R[i][j] = !R[i][j];
        renderAll();
      });
      td.appendChild(button);
      tr.appendChild(td);
    }
    body.appendChild(tr);
  }
  table.appendChild(body);
  matrixNode.appendChild(table);
}

function coverMatrix(): Sets.Matrix {
  return Sets.transitiveReduction(R);
}

function trimEdge(points: LayoutPoint[], radius: number): LayoutPoint[] {
  if (points.length < 2) return points;
  const first = points[0];
  const next = points[1];
  const firstLength = Math.hypot(next.x - first.x, next.y - first.y) || 1;
  const start = {
    x: first.x + ((next.x - first.x) / firstLength) * radius,
    y: first.y + ((next.y - first.y) / firstLength) * radius,
  };
  const last = points[points.length - 1];
  const previous = points[points.length - 2];
  const lastLength = Math.hypot(last.x - previous.x, last.y - previous.y) || 1;
  const end = {
    x: last.x - ((last.x - previous.x) / lastLength) * radius,
    y: last.y - ((last.y - previous.y) / lastLength) * radius,
  };
  return [start, ...points.slice(1, -1), end];
}

function edgePath(points: LayoutPoint[]): string {
  return points.map((point, index) => (index ? "L " : "M ") + point.x.toFixed(2) + " " + point.y.toFixed(2)).join(" ");
}

function renderHasse(dec: Order.Decomposition | null): void {
  clear(hasseNode);
  if (!dec) {
    hasseNode.appendChild(
      el("p", {
        class: "muted",
        text: "Отношение не является частичным порядком. Диаграмма Хассе не строится, пока не исправлены свойства.",
      }),
    );
    return;
  }
  const data = dec;
  const layout = layoutHasse(coverMatrix());
  const root = svg("svg", {
    viewBox: "0 0 " + layout.width + " " + layout.height,
    role: "group",
    "aria-label": "Диаграмма Хассе",
  });
  const levelY = new Map<number, number>();
  for (const node of layout.nodes) {
    if (!levelY.has(node.rank)) levelY.set(node.rank, node.y);
  }
  for (const [rank, y] of levelY) {
    root.appendChild(
      svg("line", {
        x1: 18,
        x2: layout.width - 10,
        y1: y,
        y2: y,
        class: "ord-level-line",
        "aria-hidden": "true",
      }),
    );
    root.appendChild(
      svg("text", { x: 8, y: y - 7, class: "ord-level-label", "aria-hidden": "true" }, "L" + (rank + 1)),
    );
  }
  const edges: Array<{ from: number; to: number; node: SVGElement }> = [];
  for (const edge of layout.edges) {
    const path = svg("path", {
      d: edgePath(trimEdge(edge.points, 23)),
      class: "ord-edge",
      "data-from": edge.from + 1,
      "data-to": edge.to + 1,
      "data-route": edge.points.length,
    });
    root.appendChild(path);
    edges.push({ from: edge.from, to: edge.to, node: path });
  }
  const circles: SVGElement[] = [];
  const texts: SVGElement[] = [];
  const chainSet = new Set(data.longestChain);
  const antiSet = new Set(data.widestAntichain);
  const showChain = witness === "chain" || witness === "both";
  const showAnti = witness === "antichain" || witness === "both";
  const witnessActive = showChain || showAnti;
  const inWitness = (index: number): boolean =>
    (showChain && chainSet.has(index + 1)) || (showAnti && antiSet.has(index + 1));

  function paintFocus(): void {
    const idleStroke = "color-mix(in srgb, var(--ink) 30%, var(--card))";
    const relatedFill = "color-mix(in srgb, var(--accent) 28%, var(--card))";
    const active = focus !== null;
    for (let i = 0; i < n; i++) {
      const comparable = focus === null ? false : R[focus][i] || R[i][focus];
      const isFocus = focus === i;
      const isSelected = selected.has(i + 1);
      const kept = inWitness(i) || isSelected;
      const fadedByWitness = witnessActive && !kept;
      const circle = circles[i];
      const text = texts[i];
      if (!circle || !text) continue;
      const style = chainStyle(data.chainOf[i]);
      circle.style.fill = isFocus ? "var(--ink)" : comparable ? relatedFill : style.fill;
      circle.style.stroke = isFocus || comparable ? "var(--accent)" : style.stroke;
      circle.style.strokeWidth = isFocus ? "3" : comparable ? "2.4" : "1.6";
      const opacity = isFocus ? 1 : fadedByWitness ? 0.3 : active && !comparable ? 0.4 : 1;
      circle.style.opacity = String(opacity);
      text.style.fill = isFocus ? "var(--card)" : "var(--ink)";
      text.style.opacity = String(opacity);
      text.style.fontWeight = isFocus || comparable ? "800" : "700";
    }
    for (const edge of edges) {
      const touches = focus !== null && (edge.from === focus || edge.to === focus);
      const edgeInWitness = inWitness(edge.from) || inWitness(edge.to);
      edge.node.style.stroke = touches ? "var(--accent)" : idleStroke;
      edge.node.style.strokeWidth = touches ? "2.6" : "1.6";
      edge.node.style.opacity = witnessActive && !edgeInWitness ? "0.22" : focus !== null && !touches ? "0.32" : "1";
    }
  }

  for (let i = 0; i < n; i++) {
    const point = layout.nodes[i];
    if (!point) continue;
    const circle = svg("circle", { cx: point.x, cy: point.y, r: 21, style: "cursor:pointer" });
    circles.push(circle);
    root.appendChild(circle);
    const text = svg(
      "text",
      {
        x: point.x,
        y: point.y + 5,
        "text-anchor": "middle",
        "font-family": "var(--mono)",
        "font-size": 13,
        "font-weight": 700,
      },
      String(i + 1),
    );
    texts.push(text);
    root.appendChild(text);
    if (selected.has(i + 1)) {
      root.appendChild(
        svg("rect", {
          x: point.x - 7,
          y: point.y + 12,
          width: 14,
          height: 2.6,
          rx: 1.3,
          class: "selected ord-s-underline",
          "aria-hidden": "true",
        }),
      );
    }
    if (showChain && chainSet.has(i + 1)) {
      root.appendChild(
        svg("circle", {
          cx: point.x,
          cy: point.y,
          r: 23.5,
          class: "ord-witness-ring chain",
          "aria-hidden": "true",
        }),
      );
    }
    if (showAnti && antiSet.has(i + 1)) {
      const both = showChain && chainSet.has(i + 1);
      root.appendChild(
        svg("circle", {
          cx: point.x,
          cy: point.y,
          r: both ? 26.5 : 23.5,
          class: "ord-witness-ring anti",
          "aria-hidden": "true",
        }),
      );
    }
    const comparableList: number[] = [];
    for (let j = 0; j < n; j++) {
      if (j !== i && (R[i][j] || R[j][i])) comparableList.push(j + 1);
    }
    const marks = [
      selected.has(i + 1) ? "выбран" : "",
      showChain && chainSet.has(i + 1) ? "в длинной цепи" : "",
      showAnti && antiSet.has(i + 1) ? "в широкой антицепи" : "",
    ].filter((mark) => mark.length > 0);
    const hit = svg("circle", {
      cx: point.x,
      cy: point.y,
      r: 23,
      fill: "transparent",
      tabindex: "0",
      role: "img",
      style: "cursor:pointer",
      "data-focus-key": "hasse-" + (i + 1),
      "aria-label":
        "Элемент " +
        (i + 1) +
        ", цепь C" +
        (data.chainOf[i] + 1) +
        ", уровень L" +
        (data.levelOf[i] + 1) +
        (marks.length ? ", " + marks.join(", ") : "") +
        (comparableList.length ? ", сравним с " + comparableList.join(", ") : ", не сравним ни с кем"),
    });
    hit.addEventListener("mouseenter", () => {
      focus = i;
      paintFocus();
    });
    hit.addEventListener("mouseleave", () => {
      if (document.activeElement !== hit) {
        focus = null;
        paintFocus();
      }
    });
    hit.addEventListener("focus", () => {
      focus = i;
      paintFocus();
    });
    hit.addEventListener("blur", () => {
      focus = null;
      paintFocus();
    });
    root.appendChild(hit);
  }
  paintFocus();
  hasseNode.appendChild(root);
}

function renderProperties(): boolean {
  const p = Sets.relationProperties(R);
  clear(propertiesNode);
  propertiesNode.appendChild(el("span", { class: "pill " + (p.reflexive ? "ok" : "no"), text: "рефлексивно" }));
  propertiesNode.appendChild(el("span", { class: "pill " + (p.antisymmetric ? "ok" : "no"), text: "антисимметрично" }));
  propertiesNode.appendChild(el("span", { class: "pill " + (p.transitive ? "ok" : "no"), text: "транзитивно" }));
  const isPoset = p.reflexive && p.antisymmetric && p.transitive;
  status(
    kindNode,
    isPoset ? "Частичный порядок. Диаграмма Хассе построена." : "Это не частичный порядок: исправьте свойства.",
    isPoset ? "ok" : "bad",
  );
  return isPoset;
}

function toggleSelected(value: number): void {
  if (selected.has(value)) selected.delete(value);
  else selected.add(value);
  renderAll();
}

function renderSubset(dec: Order.Decomposition | null): void {
  clear(subsetNode);
  for (let i = 0; i < n; i++) {
    const value = i + 1;
    const button = el("button", {
      class: "toggle-chip" + (selected.has(value) ? " on" : ""),
      type: "button",
      text: String(value),
      "aria-label": "Элемент " + value + (selected.has(value) ? ", выбран" : ", не выбран"),
      "data-focus-key": "ord-sub-" + value,
    });
    setPressed(button, selected.has(value));
    button.addEventListener("click", () => toggleSelected(value));
    subsetNode.appendChild(button);
  }
  if (!dec) {
    clear(boundsNode);
    clear(boundMetrics);
    boundsNode.appendChild(el("p", { class: "hint", text: "Границы определены для частичного порядка." }));
    return;
  }
  const chosen = Sets.list(selected);
  if (!chosen.length) {
    clear(boundsNode);
    clear(boundMetrics);
    boundsNode.appendChild(el("p", { class: "hint", text: "Выберите хотя бы один элемент." }));
    return;
  }
  const lower: number[] = [];
  const upper: number[] = [];
  for (let x = 1; x <= n; x++) {
    if (chosen.every((s) => R[x - 1][s - 1])) lower.push(x);
    if (chosen.every((s) => R[s - 1][x - 1])) upper.push(x);
  }
  const glb = lower.find((x) => lower.every((y) => R[x - 1][y - 1]));
  const lub = upper.find((x) => upper.every((y) => R[y - 1][x - 1]));
  clear(boundsNode);
  boundsNode.appendChild(subsetKind(chosen, dec));
  boundsNode.appendChild(el("p", { class: "hint", text: "Подмножество S = {" + chosen.join(", ") + "}" }));
  boundsNode.appendChild(
    el(
      "div",
      { class: "formula-box" },
      math(
        "\\text{нижние} = \\{" + lower.join(",") + "\\},\\quad \\text{верхние} = \\{" + upper.join(",") + "\\}",
        false,
      ),
    ),
  );
  boundsNode.appendChild(
    el("p", {
      class: "hint",
      text: glb ? "Наибольшая нижняя граница: " + glb + "." : "Наибольшей нижней границы нет.",
    }),
  );
  boundsNode.appendChild(
    el("p", {
      class: "hint",
      text: lub ? "Наименьшая верхняя граница: " + lub + "." : "Наименьшей верхней границы нет.",
    }),
  );
  boundMetrics.innerHTML = "";
  boundMetrics.appendChild(
    el("div", { class: "metric" }, [
      el("span", { class: "k", text: "|S|" }),
      el("span", { class: "v", text: String(chosen.length) }),
    ]),
  );
  boundMetrics.appendChild(
    el("div", { class: "metric" }, [
      el("span", { class: "k", text: "нижних" }),
      el("span", { class: "v", text: String(lower.length) }),
    ]),
  );
  boundMetrics.appendChild(
    el("div", { class: "metric" }, [
      el("span", { class: "k", text: "верхних" }),
      el("span", { class: "v", text: String(upper.length) }),
    ]),
  );
}

function subsetKind(chosen: number[], dec: Order.Decomposition): HTMLElement {
  const node = el("div", { class: "ord-subset-kind" });
  if (chosen.length === 1) {
    node.textContent = "Один элемент — и цепь, и антицепь; для оценки нужно два.";
    return node;
  }
  if (Order.isChain(R, chosen)) {
    const tight = chosen.length === dec.height;
    node.textContent =
      "S — цепь длины " +
      chosen.length +
      ". Высота не меньше " +
      chosen.length +
      (tight ? ". Это максимум: высота = " + dec.height : "") +
      ".";
    return node;
  }
  if (Order.isAntichain(R, chosen)) {
    const tight = chosen.length === dec.width;
    node.textContent =
      "S — антицепь размера " +
      chosen.length +
      ". Ширина не меньше " +
      chosen.length +
      (tight ? ". Это максимум: ширина = " + dec.width : "") +
      ".";
    return node;
  }
  node.textContent = "S не цепь и не антицепь: внутри есть и сравнимая, и несравнимая пара.";
  return node;
}

function renderExtrema(isPoset: boolean): void {
  clear(extremaNode);
  if (!isPoset) {
    extremaNode.appendChild(el("p", { class: "hint", text: "Крайние элементы определены для частичного порядка." }));
    return;
  }
  const minimal: number[] = [];
  const maximal: number[] = [];
  for (let i = 1; i <= n; i++) {
    let hasPred = false;
    let hasSucc = false;
    for (let j = 1; j <= n; j++) {
      if (i !== j && R[j - 1][i - 1]) hasPred = true;
      if (i !== j && R[i - 1][j - 1]) hasSucc = true;
    }
    if (!hasPred) minimal.push(i);
    if (!hasSucc) maximal.push(i);
  }
  extremaNode.appendChild(
    el(
      "div",
      { class: "formula-box" },
      math("\\min = \\{" + minimal.join(",") + "\\},\\quad \\max = \\{" + maximal.join(",") + "\\}", false),
    ),
  );
}

function renderDuality(dec: Order.Decomposition | null): void {
  clear(dualityGrid);
  clear(witnessLines);
  if (!dec) {
    dualityStatus.hidden = false;
    status(dualityStatus, "Разложения определены только для частичного порядка.", "warn");
    witnessLines.appendChild(el("p", { class: "hint", text: "Свидетели появятся, когда свойства выполняются." }));
    return;
  }
  const showChain = witness === "chain" || witness === "both";
  const showAnti = witness === "antichain" || witness === "both";
  const chainSet = new Set(dec.longestChain);
  const antiSet = new Set(dec.widestAntichain);

  const thead = el("thead");
  const headRow = el("tr");
  headRow.appendChild(el("th", { scope: "col", class: "ord-corner", text: "C \\ L" }));
  for (let level = 0; level < dec.height; level++) {
    const marked = showChain && dec.levels[level].some((value) => chainSet.has(value));
    const cell = el("th", { scope: "col", class: "ord-level-head" + (marked ? " is-chain-col" : "") });
    cell.appendChild(el("span", { class: "ord-level-name", text: "L" + (level + 1) }));
    cell.appendChild(el("span", { class: "ord-level-size", text: String(dec.levels[level].length) }));
    headRow.appendChild(cell);
  }
  thead.appendChild(headRow);
  dualityGrid.appendChild(thead);

  const body = el("tbody");
  dec.chains.forEach((chain, row) => {
    const tr = el("tr", { class: "ord-chain-row" });
    tr.style.setProperty("--chain", chainStyle(row).stroke);
    const marked = showAnti && chain.some((value) => antiSet.has(value));
    const head = el("th", { scope: "row", class: "ord-chain-head" + (marked ? " is-antichain-row" : "") });
    head.appendChild(el("span", { class: "ord-chain-dot", "aria-hidden": "true" }));
    head.appendChild(el("span", { class: "ord-chain-name", text: "C" + (row + 1) }));
    head.appendChild(el("span", { class: "ord-chain-len", text: "|C|=" + chain.length }));
    tr.appendChild(head);
    for (let level = 0; level < dec.height; level++) {
      const cell = el("td", { class: "ord-rook-cell" });
      const value = chain.find((item) => dec.levelOf[item - 1] === level);
      if (value !== undefined) {
        const classes = ["ord-rook"];
        if (selected.has(value)) classes.push("is-selected");
        if (showChain && chainSet.has(value)) classes.push("is-chain");
        if (showAnti && antiSet.has(value)) classes.push("is-antichain");
        const marks = [
          selected.has(value) ? "выбран" : "",
          showChain && chainSet.has(value) ? "в длинной цепи" : "",
          showAnti && antiSet.has(value) ? "в широкой антицепи" : "",
        ].filter((mark) => mark.length > 0);
        const button = el("button", {
          type: "button",
          class: classes.join(" "),
          text: String(value),
          "aria-pressed": String(selected.has(value)),
          "aria-label":
            "Элемент " +
            value +
            ", цепь C" +
            (row + 1) +
            ", уровень L" +
            (level + 1) +
            (marks.length ? ", " + marks.join(", ") : ""),
          "data-focus-key": "ord-grid-" + value,
        });
        button.addEventListener("click", () => toggleSelected(value));
        cell.appendChild(button);
      }
      tr.appendChild(cell);
    }
    body.appendChild(tr);
  });
  dualityGrid.appendChild(body);

  if (witness === "none") {
    witnessLines.appendChild(el("p", { class: "hint", text: "Свидетели скрыты." }));
  } else {
    if (showChain) {
      const columns = dec.height === 1 ? "в единственном столбце" : "в каждом из " + dec.height + " столбцов";
      const line = el("div", { class: "ord-witness-line" });
      line.appendChild(el("span", { class: "ord-witness-mark chain", "aria-hidden": "true" }));
      const body = el("span");
      body.appendChild(el("b", { text: "Цепь" }));
      body.appendChild(
        document.createTextNode(
          " " + dec.longestChain.join(" < ") + ". Длина " + dec.height + ", по одной клетке " + columns + ".",
        ),
      );
      line.appendChild(body);
      witnessLines.appendChild(line);
    }
    if (showAnti) {
      const rows = dec.chains.length === 1 ? "в единственной строке" : "в каждой из " + dec.chains.length + " строк";
      const line = el("div", { class: "ord-witness-line" });
      line.appendChild(el("span", { class: "ord-witness-mark antichain", "aria-hidden": "true" }));
      const body = el("span");
      body.appendChild(el("b", { text: "Антицепь" }));
      body.appendChild(
        document.createTextNode(
          " " + dec.widestAntichain.join(", ") + ". Размер " + dec.width + ", по одной клетке " + rows + ".",
        ),
      );
      line.appendChild(body);
      witnessLines.appendChild(line);
    }
  }
  dualityStatus.hidden = true;
}

function renderMetrics(dec: Order.Decomposition | null): void {
  elementsCount.textContent = String(n);
  if (!dec) {
    coversCount.textContent = "—";
    heightCount.textContent = "—";
    widthCount.textContent = "—";
    return;
  }
  const cover = coverMatrix();
  let count = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) if (cover[i][j]) count++;
  }
  coversCount.textContent = String(count);
  heightCount.textContent = String(dec.height);
  widthCount.textContent = String(dec.width);
}

function paint(): void {
  renderMatrix();
  const isPoset = renderProperties();
  const dec = isPoset ? Order.decompose(R) : null;
  renderMetrics(dec);
  renderHasse(dec);
  renderSubset(dec);
  renderExtrema(isPoset);
  renderDuality(dec);
}

function renderAll(): void {
  keepFocus(paint);
}

must<HTMLButtonElement>("#divisors").addEventListener("click", () => {
  focus = null;
  R = divisibility(n);
  renderAll();
});
must<HTMLButtonElement>("#identity").addEventListener("click", () => {
  focus = null;
  R = diagonal(n);
  renderAll();
});
must<HTMLButtonElement>("#width-height").addEventListener("click", () => {
  sizeRibbon.set("4");
  n = 4;
  focus = null;
  R = branchAndIsolate();
  selected = new Set([2, 3]);
  renderAll();
});
must<HTMLButtonElement>("#random-order").addEventListener("click", () => {
  focus = null;
  R = randomPoset(n);
  renderAll();
});

R = divisibility(n);
selected = new Set([2, 3].filter((x) => x <= n));
renderAll();
