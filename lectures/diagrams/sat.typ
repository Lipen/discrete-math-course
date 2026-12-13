// SAT: граф импликаций 2-SAT, митер, резолюция, потоки, кодировки.
#import "@preview/cetz:0.5.2": canvas, draw
#import "style.typ": *

#let signal = (paint: cool, thickness: 1.4pt, cap: "round")
#let head = (end: "stealth", fill: cool, scale: 0.9)
#let graph-edge = (
  paint: oklch(45%, 0.03, 265deg),
  thickness: 1.2pt,
  cap: "round",
)

// ── Граф импликаций 2-SAT: формула, два цикла и четыре перехода ──
#let implication-graph-2sat-full = canvas({
  let node(pos, body, tone: cool) = {
    draw.circle(pos, radius: 0.3, fill: panel-cool, stroke: 1.1pt + tone)
    draw.content(pos, text(fill: ink)[#body])
  }
  let b-edge = (paint: cool, thickness: 1.6pt, cap: "round")
  let a-edge = (paint: warm, thickness: 1.6pt, cap: "round")
  let cross = (paint: ink-soft, thickness: 1.2pt, cap: "round")
  let b-head = (end: "stealth", fill: cool)
  let a-head = (end: "stealth", fill: warm)
  let ink-head = (end: "stealth", fill: ink-soft)

  let nx = (-2.2, 0.8)
  let nz = (-2.2, -0.8)
  let y = (0, 1.45)
  let ny = (0, -1.45)
  let z = (2.2, 0.8)
  let x = (2.2, -0.8)

  draw.rect(
    (-3.15, 1.25),
    (-1.25, -1.25),
    radius: 0.35,
    fill: cool.transparentize(90%),
    stroke: (paint: cool, thickness: 0.9pt, dash: "dashed"),
  )
  draw.rect(
    (1.25, 1.25),
    (3.15, -1.25),
    radius: 0.35,
    fill: warm.transparentize(90%),
    stroke: (paint: warm, thickness: 0.9pt, dash: "dashed"),
  )

  // Цикл B: not x <-> not z.
  draw.bezier(
    (-2.45, 0.65),
    (-3.0, 0.3),
    (-3.0, -0.3),
    (-2.45, -0.65),
    stroke: b-edge,
    mark: b-head,
  )
  draw.bezier(
    (-1.95, -0.65),
    (-1.45, -0.3),
    (-1.45, 0.3),
    (-1.95, 0.65),
    stroke: b-edge,
    mark: b-head,
  )
  // Цикл A: z <-> x.
  draw.bezier(
    (2.45, 0.65),
    (3.0, 0.3),
    (3.0, -0.3),
    (2.45, -0.65),
    stroke: a-edge,
    mark: a-head,
  )
  draw.bezier(
    (1.95, -0.65),
    (1.45, -0.3),
    (1.45, 0.3),
    (1.95, 0.65),
    stroke: a-edge,
    mark: a-head,
  )

  // not x -> y -> z, not z -> not y -> x.
  draw.line((-1.9, 0.85), (-0.3, 1.3), stroke: cross, mark: ink-head)
  draw.line((0.3, 1.3), (1.9, 0.85), stroke: cross, mark: ink-head)
  draw.line((-1.9, -0.85), (-0.3, -1.3), stroke: cross, mark: ink-head)
  draw.line((0.3, -1.3), (1.9, -0.85), stroke: cross, mark: ink-head)

  node(nx, $overline(x)$)
  node(nz, $overline(z)$)
  node(y, $y$, tone: ink)
  node(ny, $overline(y)$, tone: ink)
  node(z, $z$, tone: warm)
  node(x, $x$, tone: warm)

  draw.content((-2.2, 1.55), text(fill: cool, weight: "bold")[$B$])
  draw.content((2.2, 1.55), text(fill: warm, weight: "bold")[$A$])
})

// ── Конденсация: B -> not y / y -> A ──
#let condensation-2sat = canvas({
  let box(pos, label, order, tone: cool, sub: none) = {
    draw.rect(
      (pos.at(0) - 1.0, pos.at(1) + 0.5),
      (pos.at(0) + 1.0, pos.at(1) - 0.5),
      radius: 0.15,
      fill: panel-cool,
      stroke: 1.1pt + tone,
    )
    draw.content((pos.at(0), pos.at(1) + 0.1), text(fill: ink)[#label])
    if sub != none {
      draw.content((pos.at(0), pos.at(1) - 0.24), text(
        size: 0.7em,
        fill: ink-soft,
      )[#sub])
    }
    draw.circle((pos.at(0) - 0.75, pos.at(1) + 0.3), radius: 0.12, fill: tone)
    draw.content(
      (pos.at(0) - 0.75, pos.at(1) + 0.3),
      text(size: 0.7em, fill: white)[#order],
    )
  }

  let b = (-2.1, 0)
  let ny = (0, -1.35)
  let y = (0, 1.35)
  let a = (2.1, 0)

  let edge = (paint: ink-soft, thickness: 1.4pt, cap: "round")
  let edge-head = (end: "stealth", fill: ink-soft)
  draw.line((-1.0, 0.25), (-0.25, 0.95), stroke: edge, mark: edge-head)
  draw.line((-1.0, -0.25), (-0.25, -0.95), stroke: edge, mark: edge-head)
  draw.line((0.25, 0.95), (1.0, 0.25), stroke: edge, mark: edge-head)
  draw.line((0.25, -0.95), (1.0, -0.25), stroke: edge, mark: edge-head)

  box(b, $B$, 1, sub: $overline(x), overline(z)$)
  box(ny, $overline(y)$, 2, tone: ink)
  box(y, $y$, 3, tone: ink)
  box(a, $A$, 4, tone: warm, sub: $x, z$)
})

// ── Митер: общие входы, XOR выходов ──
#let miter(numbers: false) = canvas({
  let block(y, label) = {
    draw.rect(
      (1.3, y + 0.9),
      (3.4, y - 0.9),
      radius: 5pt,
      fill: panel-cool,
      stroke: 1.1pt + cool,
    )
    draw.content((2.35, y), text(fill: ink, weight: "bold")[#label])
  }

  draw.line((-0.45, 1.55), (0.45, 1.55), stroke: signal)
  draw.line((0.45, 1.55), (0.45, -1.55), stroke: signal)
  draw.line((0.45, 1.2), (1.3, 1.2), stroke: signal, mark: head)
  draw.line((0.45, -1.2), (1.3, -1.2), stroke: signal, mark: head)
  draw.circle((0.45, 1.55), radius: 0.06, fill: ink)
  draw.content((-0.7, 1.55), anchor: "east", plate($x, y$))

  block(1.1, $C_1$)
  block(-1.1, $C_2$)

  draw.line(
    (3.4, 1.1),
    (3.9, 1.1),
    (3.9, 0.2),
    (4.35, 0.2),
    stroke: signal,
    radius: 0.12,
    mark: head,
  )
  draw.line(
    (3.4, -1.1),
    (3.9, -1.1),
    (3.9, -0.2),
    (4.35, -0.2),
    stroke: signal,
    radius: 0.12,
    mark: head,
  )

  draw.content((3.62, 1.34), plate($f_1$))
  draw.content((3.62, -1.34), plate($f_2$))

  draw.rect(
    (4.35, 0.4),
    (5.45, -0.4),
    radius: 4pt,
    fill: panel-cool,
    stroke: 1.1pt + cool,
  )
  draw.content((4.9, 0), text(fill: ink, size: 1.4em)[$xor$])

  draw.line((5.45, 0), (6.05, 0), stroke: signal, mark: head)
  draw.content((6.2, 0), anchor: "west", plate($m$))

  if numbers {
    draw.content((-0.85, 1.8), anchor: "east", text(
      size: 0.7em,
      fill: ink-soft,
    )[$1,2$])
    draw.content((3.95, 1.34), text(size: 0.7em, fill: ink-soft)[$3$])
    draw.content((3.95, -1.34), text(size: 0.7em, fill: ink-soft)[$4$])
    draw.content((6.55, 0), anchor: "west", text(
      size: 0.7em,
      fill: ink-soft,
    )[$5$])
  }
})

// ── Резолюционное опровержение ──
#let resolution-dag = canvas({
  let node(pos, body, tone: ink, fill: white, w: 1.0) = {
    draw.rect(
      (pos.at(0) - w, pos.at(1) + 0.32),
      (pos.at(0) + w, pos.at(1) - 0.32),
      radius: 4pt,
      fill: fill,
      stroke: 1.1pt + tone,
    )
    draw.content(pos, text(fill: tone)[#body])
  }

  node((0, 0), $(x or y)$)
  node((2.2, 0), $(overline(x) or y)$)
  node((4.4, 0), $(x or overline(y))$)
  node((6.6, 0), $(overline(x) or overline(y))$)
  node((1.1, -1.5), $(y)$, tone: cool, fill: panel-cool)
  node((5.5, -1.5), $(overline(y))$, tone: cool, fill: panel-cool)
  node((3.3, -2.9), text(size: 1.4em)[$square$], tone: warm, fill: panel-warm)

  // Верхний ряд спускается к средним узлам лесенкой, без диагоналей.
  for (x, side) in ((0, 1.1), (2.2, 1.1), (4.4, 5.5), (6.6, 5.5)) {
    draw.line((x, -0.32), (x, -0.7), (side, -0.7), stroke: signal, radius: 0.12)
  }
  draw.line((1.1, -0.7), (1.1, -1.18), stroke: signal, mark: head)
  draw.line((5.5, -0.7), (5.5, -1.18), stroke: signal, mark: head)

  // Средние узлы сходятся к пустому дизъюнкту.
  draw.line(
    (1.1, -1.82),
    (1.1, -2.2),
    (3.3, -2.2),
    stroke: signal,
    radius: 0.12,
  )
  draw.line(
    (5.5, -1.82),
    (5.5, -2.2),
    (3.3, -2.2),
    stroke: signal,
    radius: 0.12,
  )
  draw.line((3.3, -2.2), (3.3, -2.58), stroke: signal, mark: head)
})

// ── Поток шагов: рамки со стрелками ──
#let flow(steps, w: 2.9, gap: 1.1) = canvas({
  for (i, s) in steps.enumerate() {
    let x = i * (w + gap)
    draw.rect(
      (x, 0.75),
      (x + w, -0.75),
      radius: 4pt,
      fill: panel-cool,
      stroke: 1.1pt + cool,
    )
    let ty = if s.len() > 1 { 0.22 } else { 0 }
    draw.content(
      (x + w / 2, ty),
      text(fill: ink, weight: "bold")[#s.at(0)],
    )
    if s.len() > 1 {
      draw.content((x + w / 2, -0.3), text(fill: ink-soft)[#s.at(1)])
    }
    if i < steps.len() - 1 {
      draw.line(
        (x + w + 0.12, 0),
        (x + w + gap - 0.12, 0),
        stroke: signal,
        mark: head,
      )
    }
  }
})

// ── Клика: треугольник внутри большего графа ──
#let clique-graph = canvas({
  let pos = (
    (0, 1.4),
    (-1.05, 0.35),
    (1.05, 0.35),
    (-1.9, -0.9),
    (0, -1.5),
    (1.9, -0.9),
  )
  for (a, b) in ((0, 1), (1, 2), (2, 0), (1, 3), (3, 4), (4, 5), (5, 2)) {
    draw.line(pos.at(a), pos.at(b), stroke: graph-edge)
  }
  for (i, p) in pos.enumerate() {
    let chosen = i < 3
    draw.circle(
      p,
      radius: 0.34,
      fill: if chosen { green.lighten(80%) } else { white },
      stroke: 1.4pt + (if chosen { green } else { ink-soft }),
    )
    draw.content(p, text(fill: ink, weight: "bold")[#(i + 1)])
  }
})

// ── Судоку: сетка с подсказками, одна клетка подсвечена ──
#let sudoku-grid = canvas({
  let s = 0.5
  draw.rect(
    (2 * s, 9 * s),
    (3 * s, 8 * s),
    fill: warm.lighten(85%),
    stroke: none,
  )
  for i in range(10) {
    let th = if calc.rem(i, 3) == 0 { 0.8pt } else { 0.4pt }
    draw.line(
      (i * s, 0),
      (i * s, 9 * s),
      stroke: (paint: ink-soft, thickness: th),
    )
    draw.line(
      (0, i * s),
      (9 * s, i * s),
      stroke: (paint: ink-soft, thickness: th),
    )
  }
  let clues = (
    "53..7....",
    "6..195...",
    ".98....6.",
    "8...6...3",
    "4..8.3..1",
    "7...2...6",
    ".6....28.",
    "...419..5",
    "....8..79",
  )
  for (r, row) in clues.enumerate() {
    for (c, ch) in row.clusters().enumerate() {
      if ch != "." {
        draw.content(((c + 0.5) * s, (8.5 - r) * s), text(fill: ink)[#ch])
      }
    }
  }
})

// ── Умножитель: свободные p, q и зафиксированный выход N ──
#let multiplier = canvas({
  draw.rect(
    (0, 0.7),
    (2.0, -0.7),
    radius: 5pt,
    fill: panel-cool,
    stroke: 1.1pt + cool,
  )
  draw.content((1.0, 0), text(fill: ink, weight: "bold", size: 1.2em)[$times$])
  draw.line((-0.7, 0.35), (0, 0.35), stroke: signal, mark: head)
  draw.line((-0.7, -0.35), (0, -0.35), stroke: signal, mark: head)
  draw.content((-0.85, 0.35), anchor: "east", text(fill: ink)[$p$])
  draw.content((-0.85, -0.35), anchor: "east", text(fill: ink)[$q$])
  draw.line((2.0, 0), (2.7, 0), stroke: signal, mark: head)
  draw.content((2.85, 0), anchor: "west", text(fill: ink)[$N = 15$])
})

// ── Дерево DPLL: ветвь x=0 упирается в конфликт, x=1 даёт модель ──
#let dpll-tree = canvas({
  let node(pos, body, tone: cool, fill: panel-cool, w: 1.2, h: 0.45) = {
    draw.rect(
      (pos.at(0) - w, pos.at(1) + h),
      (pos.at(0) + w, pos.at(1) - h),
      radius: 4pt,
      fill: fill,
      stroke: 1.1pt + tone,
    )
    draw.content(pos, text(fill: tone)[#body])
  }

  // Откат: из конфликта обратно к корню.
  draw.bezier(
    (-3.7, -3.2),
    (-4.7, -1.7),
    (-1.6, -0.25),
    (-0.4, 0.0),
    stroke: (paint: warm, thickness: 1.2pt, dash: "dashed", cap: "round"),
    mark: (end: "stealth", fill: warm),
  )
  draw.content((-4.45, -1.75), text(size: 0.75em, fill: warm)[откат])

  draw.line((0, -0.35), (0, -0.8), stroke: signal)
  draw.line((0, -0.8), (-2.7, -0.8), (-2.7, -1.05), stroke: signal, mark: head)
  draw.line((0, -0.8), (2.7, -0.8), (2.7, -1.05), stroke: signal, mark: head)

  draw.line((-2.7, -1.95), (-2.7, -2.75), stroke: signal, mark: head)
  draw.line((2.7, -1.95), (2.7, -2.35), stroke: signal, mark: head)
  draw.line((2.7, -3.25), (2.7, -3.65), stroke: signal, mark: head)

  node((0, 0), $F$, tone: ink, fill: white, w: 0.55, h: 0.35)
  node((-2.7, -1.5), $x = 0$)
  node((2.7, -1.5), $x = 1$)

  draw.rect(
    (-3.75, -2.75),
    (-1.65, -3.75),
    radius: 4pt,
    fill: panel-warm,
    stroke: 1.1pt + warm,
  )
  draw.content((-2.7, -3.05), text(fill: warm)[$y = 1$])
  draw.content((-2.7, -3.45), text(fill: warm)[$overline(y) = 1$])
  draw.content((-2.7, -4.05), text(size: 0.78em, fill: warm)[конфликт])

  node((2.7, -2.8), $z = 1$)
  node((2.7, -4.1), $y = 1$, tone: green, fill: panel-green)
  draw.content((2.7, -4.72), text(size: 0.8em, fill: green)[модель])
})

// ── CDCL: два конфликта, два выученных дизъюнкта ──
#let cdcl-conflicts = canvas({
  let node(
    pos,
    body,
    tone: cool,
    fill: panel-cool,
    w: 0.9,
    h: 0.35,
    size: 1em,
  ) = {
    draw.rect(
      (pos.at(0) - w, pos.at(1) + h),
      (pos.at(0) + w, pos.at(1) - h),
      radius: 4pt,
      fill: fill,
      stroke: 1.1pt + tone,
    )
    draw.content(pos, text(size: size, fill: tone)[#body])
  }

  let literal(pos, body) = {
    draw.circle(pos, radius: 0.26, fill: panel-cool, stroke: 1.1pt + cool)
    draw.content(pos, text(fill: cool)[#body])
  }

  node((0, 0), $x$, w: 0.5, h: 0.33)
  node((-2.3, -1.9), $x = 1$, w: 0.95)
  node((2.3, -1.9), $x = 0$, w: 0.95)

  literal((-3.1, -3.3), $y$)
  literal((-1.5, -3.3), $overline(y)$)
  literal((1.5, -3.3), $y$)
  literal((3.1, -3.3), $overline(y)$)

  node(
    (-2.3, -4.6),
    [конфликт],
    tone: warm,
    fill: panel-warm,
    w: 0.9,
    size: 0.8em,
  )
  node(
    (2.3, -4.6),
    [конфликт],
    tone: warm,
    fill: panel-warm,
    w: 0.9,
    size: 0.8em,
  )

  node((-2.3, -5.9), $overline(x)$, tone: green, fill: panel-green, w: 0.6)
  node((2.3, -5.9), $x$, tone: green, fill: panel-green, w: 0.6)

  node((0, -7.5), $square$, tone: warm, fill: panel-warm, w: 0.32, h: 0.32)

  draw.line((0, -0.33), (0, -1.0), stroke: signal)
  draw.line((-2.3, -1.0), (2.3, -1.0), stroke: signal)
  draw.line((-2.3, -1.0), (-2.3, -1.55), stroke: signal, mark: head)
  draw.line((2.3, -1.0), (2.3, -1.55), stroke: signal, mark: head)

  draw.line((-2.3, -2.25), (-3.1, -3.04), stroke: signal, mark: head)
  draw.line((-2.3, -2.25), (-1.5, -3.04), stroke: signal, mark: head)
  draw.line((2.3, -2.25), (1.5, -3.04), stroke: signal, mark: head)
  draw.line((2.3, -2.25), (3.1, -3.04), stroke: signal, mark: head)

  draw.line((-3.1, -3.56), (-2.65, -4.25), stroke: signal, mark: head)
  draw.line((-1.5, -3.56), (-1.95, -4.25), stroke: signal, mark: head)
  draw.line((1.5, -3.56), (1.95, -4.25), stroke: signal, mark: head)
  draw.line((3.1, -3.56), (2.65, -4.25), stroke: signal, mark: head)

  draw.line((-2.3, -4.95), (-2.3, -5.55), stroke: signal, mark: head)
  draw.line((2.3, -4.95), (2.3, -5.55), stroke: signal, mark: head)

  draw.line(
    (-2.3, -6.25),
    (-2.3, -6.9),
    (0, -6.9),
    stroke: signal,
    radius: 0.12,
  )
  draw.line(
    (2.3, -6.25),
    (2.3, -6.9),
    (0, -6.9),
    stroke: signal,
    radius: 0.12,
  )
  draw.line((0, -6.9), (0, -7.18), stroke: signal, mark: head)
})
