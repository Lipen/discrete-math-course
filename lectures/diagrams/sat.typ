// SAT: граф импликаций 2-SAT, митер, резолюция, потоки, кодировки.
#import "@preview/cetz:0.5.2": canvas, draw
#import "@preview/curryst:0.6.0": prooftree, rule
#import "@preview/fletcher:0.5.8": diagram, edge, node, shapes
#import "style.typ": *

#let muted = oklch(45%, 0.02, 265deg)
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
    (-2.45, -0.65),
    (-3.0, 0.3),
    (-3.0, -0.3),
    stroke: b-edge,
    mark: b-head,
  )
  draw.bezier(
    (-1.95, -0.65),
    (-1.95, 0.65),
    (-1.45, -0.3),
    (-1.45, 0.3),
    stroke: b-edge,
    mark: b-head,
  )
  // Цикл A: z <-> x.
  draw.bezier(
    (2.45, 0.65),
    (2.45, -0.65),
    (3.0, 0.3),
    (3.0, -0.3),
    stroke: a-edge,
    mark: a-head,
  )
  draw.bezier(
    (1.95, -0.65),
    (1.95, 0.65),
    (1.45, -0.3),
    (1.45, 0.3),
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
#let condensation-2sat = diagram(
  spacing: 2.2em,
  {
    let comp(order, label, sub, tone) = {
      let sub-body = if sub != none {
        text(size: 0.78em, fill: ink)[#sub]
      } else {
        text(size: 0.78em, fill: ink)[ ]
      }
      stack(
        dir: ttb,
        spacing: 0pt,
        align(center, text(size: 0.82em, weight: "bold", fill: tone)[#order]),
        text(weight: "bold", fill: ink, size: 1.15em)[#label],
        sub-body,
      )
    }

    let edge-style = (paint: ink, thickness: 1.2pt)
    node(
      (0, -1.0),
      comp(1, $B$, $overline(x), overline(z)$, cool),
      name: <b>,
      shape: shapes.rect,
      width: 4.8em,
      height: 2.9em,
      fill: cool.lighten(90%),
      stroke: 1.1pt + cool,
      corner-radius: 4pt,
    )
    node(
      (1.35, 0),
      comp(3, $y$, none, violet),
      name: <y>,
      shape: shapes.rect,
      width: 4.8em,
      height: 2.9em,
      fill: violet.lighten(90%),
      stroke: 1.1pt + violet,
      corner-radius: 4pt,
    )
    node(
      (-1.35, 0),
      comp(2, $overline(y)$, none, violet),
      name: <ny>,
      shape: shapes.rect,
      width: 4.8em,
      height: 2.9em,
      fill: violet.lighten(90%),
      stroke: 1.1pt + violet,
      corner-radius: 4pt,
    )
    node(
      (0, 1.0),
      comp(4, $A$, $x, z$, warm),
      name: <a>,
      shape: shapes.rect,
      width: 4.8em,
      height: 2.9em,
      fill: warm.lighten(90%),
      stroke: 1.1pt + warm,
      corner-radius: 4pt,
    )

    edge(<b.south-west>, <ny.north>, "-}>", stroke: edge-style)
    edge(<b.south-east>, <y.north>, "-}>", stroke: edge-style)
    edge(<ny.south>, <a.north-west>, "-}>", stroke: edge-style)
    edge(<y.south>, <a.north-east>, "-}>", stroke: edge-style)
  },
)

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

  edge-label((3.62, 1.1), $f_1$, anchor: "south", padding: 0.12)
  edge-label((3.62, -1.1), $f_2$, anchor: "north", padding: 0.12)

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
      size: 0.8em,
      fill: ink-soft,
    )[$1,2$])
    draw.content((3.95, 1.34), text(size: 0.8em, fill: ink-soft)[$3$])
    draw.content((3.95, -1.34), text(size: 0.8em, fill: ink-soft)[$4$])
    draw.content((6.55, 0), anchor: "west", text(
      size: 0.8em,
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
    draw.line((x, -0.37), (x, -0.7), (side, -0.7), stroke: signal, radius: 0.12)
  }
  draw.line((1.1, -0.7), (1.1, -1.12), stroke: signal, mark: head)
  draw.line((5.5, -0.7), (5.5, -1.12), stroke: signal, mark: head)

  // Средние узлы сходятся к пустому дизъюнкту.
  draw.line(
    (1.1, -1.87),
    (1.1, -2.2),
    (3.3, -2.2),
    stroke: signal,
    radius: 0.12,
  )
  draw.line(
    (5.5, -1.87),
    (5.5, -2.2),
    (3.3, -2.2),
    stroke: signal,
    radius: 0.12,
  )
  draw.line((3.3, -2.2), (3.3, -2.52), stroke: signal, mark: head)
})

// ── CDCL: дерево резолюций для выученного дизъюнкта ──
#let proof-rule-stroke = 0.8pt + ink
#let proof-rule-name(body) = text(
  size: 0.8em,
  weight: "semibold",
  fill: ink,
)[#body]
#let proof-leaf-label(body, tone: muted) = text(
  size: 0.78em,
  weight: "semibold",
  fill: tone,
)[#body]
#let proof-leaf(label, body, tone: muted) = stack(
  dir: ttb,
  spacing: 7pt,
  align(center, proof-leaf-label(label, tone: tone)),
  body,
)

#let cdcl-resolution-tree = prooftree(
  rule(
    name: proof-rule-name[по $f$],
    rule(
      name: proof-rule-name[по $e$],
      proof-leaf(
        [конфликт],
        $(overline(e) or overline(f) or overline(a))$,
        tone: warm,
      ),
      proof-leaf([причина $e$], $(overline(d) or e)$, tone: cool),
      $(overline(d) or overline(f) or overline(a))$,
    ),
    proof-leaf([причина $f$], $(overline(d) or f)$, tone: cool),
    box(
      fill: green.lighten(90%),
      stroke: 0.8pt + green,
      inset: (x: 4pt, y: 2pt),
      radius: 2pt,
      $overline(a) or overline(d)$,
    ),
  ),
  stroke: proof-rule-stroke,
)

// ── Поток шагов: рамки со стрелками ──
#let flow(steps, w: 3.25, gap: 0.9) = canvas({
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
      text(size: 1em, fill: ink, weight: "bold")[#s.at(0)],
    )
    if s.len() > 1 {
      draw.content(
        (x + w / 2, -0.32),
        text(size: 0.8em, fill: muted)[#s.at(1)],
      )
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
  draw.line((-0.7, 0.35), (-0.06, 0.35), stroke: signal, mark: head)
  draw.line((-0.7, -0.35), (-0.06, -0.35), stroke: signal, mark: head)
  draw.content((-0.85, 0.35), anchor: "east", text(fill: ink)[$p$])
  draw.content((-0.85, -0.35), anchor: "east", text(fill: ink)[$q$])
  draw.line((2.06, 0), (2.7, 0), stroke: signal, mark: head)
  draw.content((2.85, 0), anchor: "west", text(fill: ink)[$N = 15$])
})

// ── Дерево DPLL: ветвь x=0 упирается в конфликт, x=1 даёт модель ──
#let dpll-tree = canvas({
  let node(pos, body, tone: cool, fill: panel-cool, w: 1.05, h: 0.30) = {
    draw.rect(
      (pos.at(0) - w, pos.at(1) + h),
      (pos.at(0) + w, pos.at(1) - h),
      radius: 4pt,
      fill: fill,
      stroke: 1.1pt + tone,
    )
    draw.content(pos, text(fill: tone)[#body])
  }

  let tree-head = (end: "stealth", fill: cool, scale: 1.0)

  // Откат: из конфликта обратно к корню.
  draw.bezier(
    (-3.78, -3.0),
    (-0.62, 0),
    (-4.85, -3.0),
    (-4.85, 0),
    stroke: (paint: warm, thickness: 1.2pt, dash: "dashed", cap: "round"),
    mark: (end: "stealth", fill: warm, scale: 0.9),
    name: "rollback",
  )
  edge-label("rollback.50%", [откат], anchor: "east", padding: 0.2, tone: warm)

  // Корень -> развилка -> выборы ветвления.
  draw.line((0, -0.24), (0, -0.55), stroke: signal)
  draw.line((0, -0.55), (-2.7, -0.55), stroke: signal)
  draw.line((0, -0.55), (2.7, -0.55), stroke: signal)
  draw.line((-2.7, -0.55), (-2.7, -1.07), stroke: signal, mark: tree-head)
  draw.line((2.7, -0.55), (2.7, -1.07), stroke: signal, mark: tree-head)

  // Ветви ветвления.
  draw.line((-2.7, -1.75), (-2.7, -2.50), stroke: signal, mark: tree-head)
  draw.line((2.7, -1.75), (2.7, -2.37), stroke: signal, mark: tree-head)
  draw.line((2.7, -3.05), (2.7, -3.62), stroke: signal, mark: tree-head)

  node((0, 0), $F$, tone: ink, fill: white, w: 0.55, h: 0.24)
  node((-2.7, -1.45), $x = 0$)
  node((2.7, -1.45), $x = 1$)

  draw.rect(
    (-3.75, -2.58),
    (-1.65, -3.42),
    radius: 4pt,
    fill: panel-warm,
    stroke: 1.1pt + warm,
  )
  draw.content((-2.7, -2.86), text(fill: warm)[$y = 1$])
  draw.content((-2.7, -3.2), text(fill: warm)[$overline(y) = 1$])
  draw.content((-2.7, -3.72), text(size: 0.8em, fill: warm)[конфликт])

  node((2.7, -2.75), $z = 1$)
  node((2.7, -4.0), $y = 1$, tone: green, fill: panel-green)
  draw.content((2.7, -4.68), text(size: 0.8em, fill: green)[модель])
})

// ── Потоки DPLL и CDCL ──
#let flow-node(
  pos,
  body,
  name,
  tone: cool,
  shape: shapes.rect,
  size: 0.8em,
  inset: 6pt,
) = node(
  pos,
  text(size: size, fill: ink)[#body],
  name: name,
  shape: shape,
  fill: tone.lighten(88%),
  stroke: 1pt + tone,
  inset: inset,
)

#let flow-diamond = shapes.diamond.with(fit: 0.65)
#let flow-choice = (
  tone: amber,
  shape: flow-diamond,
  inset: 6pt,
)

#let sat-flow(prop, action, action-tone: warm) = diagram(
  spacing: (6em, 1.8em),
  node-corner-radius: 4pt,
  edge-stroke: (paint: ink-soft, thickness: 1pt),
  mark-scale: 80%,
  flow-node((0, 0), [Старт ($L = 0$)], <start>, tone: violet),
  flow-node((0, 1), prop, <prop>),
  flow-node((0, 2), [Конфликт?], <conflict>, ..flow-choice),
  flow-node((-1, 2), [Все переменные \ назначены?], <all>, ..flow-choice),
  flow-node((-1, 3), [SAT], <sat>, tone: green, shape: shapes.parallelogram),
  flow-node((-1, 1), [Ветвление, $L <- L + 1$], <decide>),
  flow-node((1, 2), [$L = 0$?], <level>, ..flow-choice),
  flow-node((1, 3), [UNSAT], <unsat>, tone: warm, shape: shapes.parallelogram),
  flow-node((1, 1), action, <action>, tone: action-tone),
  edge(<start>, <prop>, "-|>"),
  edge(<prop>, <conflict>, "-|>"),
  edge(<conflict>, <all>, "-|>", label: [нет]),
  edge(<all>, <sat>, "-|>", label: [да]),
  edge(<all>, <decide>, "-|>", label: [нет]),
  edge(<decide>, <prop>, "-|>"),
  edge(<conflict>, <level>, "-|>", label: [да]),
  edge(<level>, <unsat>, "-|>", label: [да]),
  edge(<level>, <action>, "-|>", label: [нет]),
  edge(<action>, <prop>, "-|>"),
)

#let dpll-flow = sat-flow([Упростить], [Откат])
#let cdcl-flow = sat-flow([UP], [Анализ, обучение \ и backjump])

// ── CDCL: граф импликаций конфликта и 1-UIP ──
#let cdcl-implication = canvas({
  let edge = (paint: ink-soft, thickness: 1.1pt, cap: "round")
  let head = (end: "stealth", fill: ink-soft, scale: 0.78)
  let node(pos, body, tone: cool, fill: panel-cool) = {
    draw.circle(pos, radius: 0.26, fill: fill, stroke: 1.2pt + tone)
    draw.content(pos, text(fill: ink)[#body])
  }
  let near(p, q, r: 0.26, gap: 0.08) = {
    let dx = q.at(0) - p.at(0)
    let dy = q.at(1) - p.at(1)
    let len = calc.sqrt(dx * dx + dy * dy)
    let s = (r + gap) / len
    (p.at(0) + dx * s, p.at(1) + dy * s)
  }
  let lane(x0, x1, tone, fill, title) = {
    draw.rect(
      (x0, 2.0),
      (x1, -2.12),
      radius: 0.14,
      fill: fill,
      stroke: (
        paint: tone.transparentize(55%),
        thickness: 0.8pt,
        dash: "dashed",
      ),
    )
    draw.content(
      ((x0 + x1) / 2, 2.32),
      text(size: 0.8em, weight: "bold", fill: ink)[#title],
    )
  }

  lane(-2.9, -1.9, violet, violet.transparentize(94%), [Ур. 1])
  lane(-1.8, -0.4, muted, muted.transparentize(95%), [Ур. 2])
  lane(-0.3, 2.7, cool, cool.transparentize(94%), [Ур. 3])

  let a = (-2.4, -1.15)
  let b = (-1.1, 0.4)
  let c = (0.3, 1.15)
  let d = (0.3, 0.15)
  let e = (1.35, 0.85)
  let f = (1.35, -0.2)
  let bot = (2.05, -1.15)

  for (p, q) in ((c, d), (d, e), (d, f), (e, bot), (f, bot)) {
    draw.line(near(p, q), near(q, p), stroke: edge, mark: head)
  }
  draw.line(
    near(a, bot),
    near(bot, a),
    stroke: (paint: violet, thickness: 1.2pt),
    mark: (end: "stealth", fill: violet, scale: 0.8),
  )

  node(a, $a$, tone: violet, fill: violet.lighten(88%))
  draw.content((a.at(0), a.at(1) - 0.58), text(
    size: 0.74em,
    fill: muted,
  )[decision])

  draw.circle(
    b,
    radius: 0.26,
    fill: white,
    stroke: (paint: muted, thickness: 0.8pt, dash: "dashed"),
  )
  draw.content(b, text(fill: muted)[$b$])
  draw.content((b.at(0), b.at(1) - 0.58), text(
    size: 0.74em,
    fill: muted,
  )[decision])
  draw.content((b.at(0), b.at(1) + 0.94), text(
    size: 0.68em,
    fill: muted,
  )[вне])
  draw.content((b.at(0), b.at(1) + 0.68), text(
    size: 0.68em,
    fill: muted,
  )[конфликта])

  node(c, $c$)
  draw.content((c.at(0), c.at(1) + 0.58), text(
    size: 0.74em,
    fill: muted,
  )[decision])
  node(d, $d$, tone: amber, fill: amber.lighten(86%))
  draw.content((d.at(0), d.at(1) - 0.58), text(
    size: 0.74em,
    fill: amber,
    weight: "bold",
  )[1-UIP])
  node(e, $e$)
  node(f, $f$)

  draw.rect(
    (bot.at(0) - 0.26, bot.at(1) + 0.26),
    (bot.at(0) + 0.26, bot.at(1) - 0.26),
    radius: 0.08,
    fill: panel-warm,
    stroke: 1.2pt + warm,
  )
  draw.content(bot, text(fill: warm)[$square$])
  draw.content((bot.at(0), bot.at(1) - 0.58), text(
    size: 0.74em,
    fill: warm,
  )[конфликт])
})

// ── Totalizer: дерево слияний унарных сумм ──
#let totalizer-tree = canvas({
  let edge = (paint: ink-soft, thickness: 1.2pt, cap: "round")
  let leaf(x, body) = {
    draw.circle((x, 0), radius: 0.27, fill: panel-cool, stroke: 1.1pt + cool)
    draw.content((x, 0), text(fill: ink)[#body])
  }
  let node(pos, w, h, title, vars, tone: cool, fill: panel-cool) = {
    draw.rect(
      (pos.at(0) - w / 2, pos.at(1) + h / 2),
      (pos.at(0) + w / 2, pos.at(1) - h / 2),
      radius: 0.14,
      fill: fill,
      stroke: 1.1pt + tone,
    )
    draw.content(
      (pos.at(0), pos.at(1) + 0.18),
      text(size: 0.8em, fill: tone, weight: "bold")[#title],
    )
    draw.content(
      (pos.at(0), pos.at(1) - 0.18),
      text(size: 1em, fill: ink)[#vars],
    )
  }
  let a = (-1.5, 1.35)
  let b = (1.5, 1.35)
  let c = (0, 2.7)

  draw.line((-2.2, 0.32), (-1.5, 0.88), stroke: edge)
  draw.line((-0.8, 0.32), (-1.5, 0.88), stroke: edge)
  draw.line((0.8, 0.32), (1.5, 0.88), stroke: edge)
  draw.line((2.2, 0.32), (1.5, 0.88), stroke: edge)
  draw.line((-1.5, 1.82), (0, 2.19), stroke: edge)
  draw.line((1.5, 1.82), (0, 2.19), stroke: edge)

  leaf(-2.2, $x_1$)
  leaf(-0.8, $x_2$)
  leaf(0.8, $x_3$)
  leaf(2.2, $x_4$)
  node(a, 1.45, 0.82, [A], $a_1, a_2$)
  node(b, 1.45, 0.82, [B], $b_1, b_2$)
  node(c, 2.6, 0.9, [C], $c_1, c_2, c_3, c_4$, tone: green, fill: panel-green)
})

// ── BDD-счётчик: слои состояний при n = 4, k = 2 ──
#let bdd-counter = canvas({
  let counts = (1, 2, 3, 3, 3)
  let dx = 1.55
  let dy = 0.95
  let radius = 0.29
  let pos(i, j) = (i * dx, j * dy)
  let on-path(i, j) = {
    let hit = false
    for (pi, pj) in ((0, 0), (1, 1), (2, 1), (3, 2), (4, 2)) {
      if pi == i and pj == j {
        hit = true
      }
    }
    hit
  }
  let seg(p, q) = {
    let ex = q.at(0) - p.at(0)
    let ey = q.at(1) - p.at(1)
    let len = calc.sqrt(ex * ex + ey * ey)
    let ux = ex / len
    let uy = ey / len
    (
      (p.at(0) + ux * (radius + 0.05), p.at(1) + uy * (radius + 0.05)),
      (q.at(0) - ux * (radius + 0.05), q.at(1) - uy * (radius + 0.05)),
    )
  }
  let base = (paint: ink-soft, thickness: 0.9pt, cap: "round")
  let base-head = (end: "stealth", fill: ink-soft, scale: 0.75)
  let glow = (paint: amber, thickness: 1.8pt, cap: "round")
  let glow-head = (end: "stealth", fill: amber, scale: 0.85)

  // Базовые переходы: вправо при x = 0, вверх-вправо при x = 1.
  for i in range(4) {
    for j in range(counts.at(i)) {
      let s = seg(pos(i, j), pos(i + 1, j))
      draw.line(s.at(0), s.at(1), stroke: base, mark: base-head)
      if j + 1 < counts.at(i + 1) {
        let d = seg(pos(i, j), pos(i + 1, j + 1))
        draw.line(d.at(0), d.at(1), stroke: base, mark: base-head)
      }
    }
  }

  // Яркий путь набора (1, 0, 1, 0).
  let path = ((0, 0), (1, 1), (2, 1), (3, 2), (4, 2))
  for t in range(4) {
    let p = pos(path.at(t).at(0), path.at(t).at(1))
    let q = pos(path.at(t + 1).at(0), path.at(t + 1).at(1))
    let s = seg(p, q)
    draw.line(s.at(0), s.at(1), stroke: glow, mark: glow-head)
  }

  // Узлы слоёв.
  for i in range(5) {
    for j in range(counts.at(i)) {
      let p = pos(i, j)
      let hot = on-path(i, j)
      draw.circle(
        p,
        radius: radius,
        fill: if hot { amber.lighten(86%) } else { panel-cool },
        stroke: 1.1pt + if hot { amber } else { cool },
      )
      draw.content(
        p,
        text(size: 0.8em, fill: ink)[$q_(#i, #j)$],
      )
    }
    draw.content(
      (i * dx, -0.58),
      text(size: 0.8em, fill: muted)[$i = #i$],
    )
  }
})
