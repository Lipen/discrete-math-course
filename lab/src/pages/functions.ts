/* Functions lab: editable arrows, fibers, two losses and exact counts. */

import { activate, clear, el, keepFocus, must, status, svg } from "../core/dom";
import { math } from "../core/math";
import { ribbon } from "../core/segmented";
import * as F from "../domain/functions";

const SUB = ["", "₁", "₂", "₃", "₄", "₅"];
const SIZES = F.range(5).map((n) => ({ value: String(n), label: String(n) }));

let m = 4;
let k = 4;
let mapping: F.Mapping = F.initial();
let selected: number | null = null;
let focused: number | null = null;
let squeezed = false;

const mRibbon = ribbon(must<HTMLElement>("#m-size"), SIZES, "4", (value) => setSizes(Number(value), k));
const kRibbon = ribbon(must<HTMLElement>("#k-size"), SIZES, "4", (value) => setSizes(m, Number(value)));

const diagramNode = must<HTMLElement>("#diagram");
const editNode = must<HTMLElement>("#edit-status");
const verdictNode = must<HTMLElement>("#verdict");
const imageNode = must<HTMLElement>("#image-line");
const inverseNode = must<HTMLElement>("#inverse-line");
const fibersNode = must<HTMLElement>("#fibers");
const countsNode = must<HTMLTableElement>("#counts");
const countsCaption = must<HTMLElement>("#counts-caption");
const countsNote = must<HTMLElement>("#counts-note");
const mapNode = must<HTMLElement>("#size-map");
const squeezeButton = must<HTMLButtonElement>("#squeeze");
const collisionsNode = must<HTMLElement>("#loss-collisions");
const gapsNode = must<HTMLElement>("#loss-gaps");

function term(value: number): string {
  return "term-" + ((value - 1) % 12);
}

function tex(prefix: string, value: number): string {
  return prefix + "_{" + value + "}";
}

function setSizes(nextM: number, nextK: number): void {
  if (nextM === m && nextK === k) return;
  m = nextM;
  k = nextK;
  mapping = F.sample(m, k);
  squeezed = false;
  selected = null;
  focused = null;
  renderAll();
}

function preset(next: F.Mapping): void {
  mapping = next;
  squeezed = false;
  selected = null;
  focused = null;
  renderAll();
}

function pickSource(x: number): void {
  if (squeezed) return;
  selected = selected === x ? null : x;
  focused = null;
  renderAll();
}

function pickTarget(value: number): void {
  if (squeezed) return;
  if (selected !== null) {
    mapping[selected] = value;
    focused = null;
    selected = null;
  } else {
    focused = focused === value ? null : value;
  }
  renderAll();
}

function paint(): void {
  const base = F.facts(mapping, F.range(m), F.range(k));
  const values = squeezed ? base.image : F.range(k);
  const facts = F.facts(mapping, F.range(m), values);
  mRibbon.set(String(m));
  kRibbon.set(String(k));
  renderDiagram(facts);
  renderLosses(facts);
  renderFibers(facts);
  renderCounts(facts, values.length);
  renderMap();
  renderSqueeze(base);
  renderVerdict(facts);
  renderImage(facts);
  renderInverse(facts);
  renderEdit();
}

function renderAll(): void {
  keepFocus(paint);
}

function renderDiagram(facts: F.Facts): void {
  clear(diagramNode);
  const W = 480;
  const rows = Math.max(m, facts.fibers.length, 2);
  const H = Math.max(300, rows * 64 + 56);
  const leftX = 88;
  const rightX = 390;
  const top = 46;
  const bottom = H - 42;
  const yAt = (index: number, count: number): number =>
    count <= 1 ? (top + bottom) / 2 : top + (index * (bottom - top)) / (count - 1);
  const root = svg("svg", {
    viewBox: "0 0 " + W + " " + H,
    role: "group",
    "aria-label": describe(facts),
  });

  const defs = svg("defs");
  for (const value of facts.fibers.map((fiber) => fiber.value)) {
    const marker = svg("marker", {
      id: "fun-head-" + value,
      viewBox: "0 0 10 10",
      refX: "10",
      refY: "5",
      markerWidth: "10",
      markerHeight: "10",
      orient: "auto",
      class: term(value),
    });
    marker.appendChild(svg("path", { d: "M0,0 L10,5 L0,10 z", class: "fun-head" }));
    defs.appendChild(marker);
  }
  root.appendChild(defs);

  root.appendChild(svg("text", { x: leftX, y: 22, class: "fun-axis", "aria-hidden": "true" }, "A"));
  root.appendChild(svg("text", { x: rightX, y: 22, class: "fun-axis", "aria-hidden": "true" }, "B"));

  for (const x of F.range(m)) {
    const y = mapping[x];
    const index = facts.fibers.findIndex((fiber) => fiber.value === y);
    if (index < 0) continue;
    const classes = ["fun-arrow", term(y)];
    if (focused !== null) classes.push(focused === y ? "is-hot" : "is-dim");
    root.appendChild(
      svg("line", {
        x1: leftX + 21,
        y1: yAt(x - 1, m),
        x2: rightX - 23,
        y2: yAt(index, facts.fibers.length),
        class: classes.join(" "),
        "marker-end": "url(#fun-head-" + y + ")",
      }),
    );
  }

  for (const x of F.range(m)) {
    const y = mapping[x];
    const classes = ["fun-node", "has-term", term(y)];
    if (selected === x) classes.push("is-selected");
    const group = svg("g", { class: classes.join(" "), "data-focus-key": "a-" + x });
    const cy = yAt(x - 1, m);
    group.appendChild(svg("circle", { cx: leftX, cy, r: 21 }));
    group.appendChild(svg("text", { x: leftX, y: cy + 4, class: "fun-label" }, "a" + SUB[x]));
    activate(group, () => pickSource(x), "Элемент домена a" + x + ", значение b" + y);
    root.appendChild(group);
  }

  facts.fibers.forEach((fiber, index) => {
    const count = fiber.preimage.length;
    const classes = ["fun-node"];
    if (count > 0) classes.push("has-term", term(fiber.value));
    else classes.push("is-empty");
    if (focused === fiber.value) classes.push("is-hot");
    const group = svg("g", { class: classes.join(" "), "data-focus-key": "b-" + fiber.value });
    const cy = yAt(index, facts.fibers.length);
    group.appendChild(svg("circle", { cx: rightX, cy, r: 21 }));
    group.appendChild(svg("text", { x: rightX, y: cy + 4, class: "fun-label" }, "b" + SUB[fiber.value]));
    activate(group, () => pickTarget(fiber.value), "Значение b" + fiber.value + ", прообразов " + count);
    root.appendChild(group);
    root.appendChild(
      svg(
        "text",
        {
          x: rightX + 29,
          y: cy + 4,
          class: "fun-badge " + (count > 0 ? term(fiber.value) : "is-empty"),
          "aria-hidden": "true",
        },
        count > 0 ? "×" + count : "0",
      ),
    );
  });

  diagramNode.appendChild(root);
}

function describe(facts: F.Facts): string {
  const pairs = F.range(m)
    .map((x) => "a" + x + " в b" + mapping[x])
    .join(", ");
  const image = facts.image.map((y) => "b" + y).join(", ");
  return (
    "Отображение: " +
    pairs +
    ". Образ: " +
    (image || "пуст") +
    ". Склеек " +
    facts.collisions +
    ", пропусков " +
    facts.gaps +
    "."
  );
}

function renderLosses(facts: F.Facts): void {
  const collisions = must<HTMLElement>(".v", collisionsNode);
  collisions.textContent = String(facts.collisions);
  collisionsNode.classList.toggle("is-bad", facts.collisions > 0);
  const gaps = must<HTMLElement>(".v", gapsNode);
  gaps.textContent = String(facts.gaps);
  gapsNode.classList.toggle("is-bad", facts.gaps > 0);
  must<HTMLElement>("small", gapsNode).textContent = squeezed ? "кодомен сужен" : "значения без прообраза";
}

function renderFibers(facts: F.Facts): void {
  clear(fibersNode);
  for (const fiber of facts.fibers) {
    const count = fiber.preimage.length;
    const classes = ["fun-fiber"];
    if (count === 0) classes.push("is-empty");
    else classes.push(term(fiber.value));
    if (focused === fiber.value) classes.push("is-active");
    const node = el("div", { class: classes.join(" "), "data-focus-key": "fiber-" + fiber.value });
    node.appendChild(el("span", { class: "fun-fiber-value", text: "b" + SUB[fiber.value] }));
    node.appendChild(el("span", { class: "fun-fiber-count", text: count === 0 ? "0" : "×" + count }));
    node.appendChild(
      el("span", {
        class: "fun-fiber-set",
        text: count === 0 ? "пусто" : fiber.preimage.map((x) => "a" + SUB[x]).join(", "),
      }),
    );
    activate(
      node,
      () => {
        focused = focused === fiber.value ? null : fiber.value;
        renderAll();
      },
      count === 0
        ? "Значение b" + fiber.value + ": прообраз пуст"
        : "Прообраз значения b" + fiber.value + ": " + fiber.preimage.join(", "),
    );
    fibersNode.appendChild(node);
  }
}

function renderCounts(facts: F.Facts, kv: number): void {
  const c = F.counts(m, kv);
  countsCaption.textContent = squeezed
    ? "Отображение A → im f: |A| = " + m + ", |B| = " + kv + "."
    : "Отображение A → B: |A| = " + m + ", |B| = " + kv + ".";
  clear(countsNode);

  const head = el("tr");
  head.appendChild(el("th", { scope: "col", class: "left", text: "множество" }));
  head.appendChild(el("th", { scope: "col", class: "num", text: "сколько" }));
  head.appendChild(el("th", { scope: "col", class: "left", text: "когда возможны" }));
  const thead = el("thead");
  thead.appendChild(head);
  countsNode.appendChild(thead);

  const level = facts.bijective ? 3 : facts.surjective ? 2 : facts.injective ? 1 : 0;
  const rows: Array<[string, number, (td: HTMLTableCellElement) => void]> = [
    ["функции", c.functions, (td) => (td.textContent = "всегда")],
    ["инъекции", c.injections, (td) => td.appendChild(math(String.raw`|A| \le |B|`, false))],
    ["сюръекции", c.surjections, (td) => td.appendChild(math(String.raw`|A| \ge |B|`, false))],
    ["биекции", c.bijections, (td) => td.appendChild(math("|A| = |B|", false))],
  ];
  const body = el("tbody");
  rows.forEach(([label, count, fill], index) => {
    const tr = el("tr");
    if (index === level) tr.classList.add("is-current");
    tr.appendChild(el("td", { text: label }));
    tr.appendChild(el("td", { class: "num", text: count.toLocaleString("ru-RU") }));
    const when = el("td", { class: "when" });
    fill(when);
    tr.appendChild(when);
    body.appendChild(tr);
  });
  countsNode.appendChild(body);

  const notes: string[] = [];
  if (m > kv) notes.push("Инъекций нет: домен больше кодомена, по принципу Дирихле склейки неизбежны.");
  else if (m < kv) notes.push("Сюръекций нет: значений больше, чем аргументов.");
  if (c.bijections > 0) notes.push("Биекций " + c.bijections + " из " + c.functions.toLocaleString("ru-RU") + ".");
  countsNote.textContent = notes.join(" ");
}

function renderMap(): void {
  clear(mapNode);
  const table = el("table", { class: "fun-map" });
  const thead = el("thead");
  const head = el("tr");
  head.appendChild(el("th", { class: "corner", text: "A \\ B" }));
  for (const kv of F.range(5)) head.appendChild(el("th", { scope: "col", text: String(kv) }));
  thead.appendChild(head);
  table.appendChild(thead);

  const body = el("tbody");
  for (const mv of F.range(5)) {
    const tr = el("tr");
    tr.appendChild(el("th", { scope: "row", text: String(mv) }));
    for (const kv of F.range(5)) {
      const current = mv === m && kv === k;
      const marks = mv < kv ? ["и"] : mv === kv ? ["и", "с", "б"] : ["с"];
      const button = el("button", {
        type: "button",
        class: "fun-cell" + (current ? " is-current" : ""),
        "data-focus-key": "map-" + mv + "-" + kv,
        "aria-current": current ? "true" : undefined,
        "aria-label":
          "|A| = " +
          mv +
          ", |B| = " +
          kv +
          ": " +
          (mv < kv ? "возможны инъекции" : mv === kv ? "возможны все три типа" : "возможны сюръекции"),
      });
      for (const mark of marks) button.appendChild(el("span", { class: "fun-mark", text: mark }));
      button.addEventListener("click", () => setSizes(mv, kv));
      const td = el("td");
      td.appendChild(button);
      tr.appendChild(td);
    }
    body.appendChild(tr);
  }
  table.appendChild(body);
  mapNode.appendChild(table);
}

function renderSqueeze(base: F.Facts): void {
  if (squeezed) {
    squeezeButton.textContent = "Вернуть кодомен";
    squeezeButton.disabled = false;
  } else if (base.gaps === 0) {
    squeezeButton.textContent = "Кодомен уже равен образу";
    squeezeButton.disabled = true;
  } else {
    squeezeButton.textContent = "Сузить кодомен до образа";
    squeezeButton.disabled = false;
  }
}

function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function renderVerdict(facts: F.Facts): void {
  const prefix = squeezed ? "Кодомен сужен до образа. " : "";
  if (facts.bijective) {
    status(verdictNode, prefix + "Биекция: потерь нет, есть обратная функция.", "ok");
  } else if (facts.injective) {
    status(
      verdictNode,
      prefix +
        "Инъекция, но не сюръекция: " +
        facts.gaps +
        " " +
        plural(facts.gaps, "значение", "значения", "значений") +
        " без прообраза.",
      "warn",
    );
  } else if (facts.surjective) {
    status(
      verdictNode,
      prefix +
        "Сюръекция, но не инъекция: " +
        facts.collisions +
        " " +
        plural(facts.collisions, "склейка", "склейки", "склеек") +
        ".",
      "warn",
    );
  } else {
    status(
      verdictNode,
      prefix +
        "Ни инъекция, ни сюръекция: " +
        facts.collisions +
        " " +
        plural(facts.collisions, "склейка", "склейки", "склеек") +
        " и " +
        facts.gaps +
        " " +
        plural(facts.gaps, "значение", "значения", "значений") +
        " без прообраза.",
      "bad",
    );
  }
}

function renderImage(facts: F.Facts): void {
  const set = facts.image.length ? facts.image.map((y) => tex("b", y)).join(",\\ ") : "\\varnothing";
  imageNode.replaceChildren(
    math(String.raw`\operatorname{im} f = \{${set}\}, \quad |\operatorname{im} f| = ${facts.image.length}`, false),
  );
}

function renderInverse(facts: F.Facts): void {
  if (!facts.bijective) {
    inverseNode.hidden = true;
    clear(inverseNode);
    return;
  }
  const pairs = F.inversePairs(mapping, F.range(m))
    .map(([value, x]) => tex("b", value) + " \\mapsto " + tex("a", x))
    .join(",\\ ");
  inverseNode.hidden = false;
  inverseNode.replaceChildren(math(String.raw`f^{-1} = \{${pairs}\}`, false));
}

function renderEdit(): void {
  if (squeezed) {
    editNode.textContent = "Кодомен сужен до образа. Верните его, чтобы менять стрелки.";
    return;
  }
  if (selected !== null) {
    editNode.textContent = "Выберите значение для a" + selected + ".";
    return;
  }
  if (focused !== null) {
    editNode.textContent = "Подсвечен прообраз b" + focused + ".";
    return;
  }
  editNode.textContent = "Клик по a выбирает аргумент, клик по b задаёт значение.";
}

must<HTMLButtonElement>("#preset-order").addEventListener("click", () => preset(F.sample(m, k)));
must<HTMLButtonElement>("#preset-constant").addEventListener("click", () => preset(F.constant(m)));
must<HTMLButtonElement>("#preset-random").addEventListener("click", () => preset(F.randomMapping(m, k)));
must<HTMLButtonElement>("#reset").addEventListener("click", () => {
  m = 4;
  k = 4;
  mapping = F.initial();
  squeezed = false;
  selected = null;
  focused = null;
  renderAll();
});
squeezeButton.addEventListener("click", () => {
  if (squeezed) {
    squeezed = false;
  } else {
    squeezed = true;
  }
  selected = null;
  focused = null;
  renderAll();
});

renderAll();
