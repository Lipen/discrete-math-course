// Память и последовательные схемы: защёлка, триггер, счётчик, код Грея.
#import "@preview/cetz:0.5.2": canvas, draw
#import "style.typ": *
#import "@preview/fletcher:0.5.8": diagram, edge, node
#import "circuits.typ": gate, gate-in, gate-out

#let signal = (paint: cool, thickness: 2pt, cap: "round")
#let head = (end: "stealth", fill: cool)

// ── Тоггл: регистр и XOR в обратной связи ──
#let toggle-loop = canvas({
  gate("xor", (-0.4, 1.0), w: 1.0, h: 0.7)
  draw.rect(
    (1.2, 0.4),
    (3.6, 1.6),
    radius: 4pt,
    fill: panel-cool,
    stroke: 0.8pt + cool,
  )
  draw.content((2.4, 1.0), text(fill: ink, weight: "bold")[$q$])

  draw.line((-2.4, 1.17), (-0.9, 1.17), stroke: signal)
  draw.content((-2.55, 1.17), anchor: "east", plate($t$))
  draw.line((0.1, 1.0), (1.2, 1.0), stroke: signal)
  draw.content((0.65, 1.16), plate($q'$))

  draw.line((3.6, 1.0), (4.5, 1.0), stroke: signal)
  draw.content((4.65, 1.0), anchor: "west", plate($q$))

  draw.line(
    (4.2, 1.0),
    (4.2, -0.4),
    (-1.3, -0.4),
    (-1.3, 0.83),
    (-0.9, 0.83),
    stroke: signal,
    radius: 0.12,
  )
  draw.content((3.2, -0.55), plate($q$))

  draw.line((2.4, -0.9), (2.4, 0.4), stroke: signal, mark: head)
  draw.content((2.25, -0.85), anchor: "east", plate([CLK]))
})

// ── Тоггл: два состояния ──
#let toggle-states = diagram(
  spacing: 2.8em,
  node-stroke: (paint: cool, thickness: 0.8pt),
  node-fill: panel-cool,
  {
    node(
      (0, 0),
      [$0$],
      name: <q0>,
      shape: circle,
      width: 2.4em,
      height: 2.4em,
    )
    node(
      (2.8, 0),
      [$1$],
      name: <q1>,
      shape: circle,
      width: 2.4em,
      height: 2.4em,
    )
    edge(<q0>, <q1>, "-}>", label: plate($t=1$), bend: 30deg)
    edge(<q1>, <q0>, "-}>", label: plate($t=1$), bend: -30deg)
    edge(
      <q0>,
      <q0>,
      "-}>",
      label: plate($t=0$),
      loop-angle: 90deg,
      bend: 120deg,
    )
    edge(
      <q1>,
      <q1>,
      "-}>",
      label: plate($t=0$),
      loop-angle: 90deg,
      bend: 120deg,
    )
  },
)

// ── SR-защёлка: две перекрёстные NOR ──
#let sr-latch = canvas({
  let (w, h) = (1.15, 0.72)
  let top = (1.6, 1.6)
  let bot = (1.6, -1.6)
  let q = gate-out(top, w, negated: true)
  let qb = gate-out(bot, w, negated: true)
  let s-in = gate-in(top, w, h, 0.22)
  let qb-in = gate-in(top, w, h, -0.22)
  let q-in = gate-in(bot, w, h, 0.22)
  let r-in = gate-in(bot, w, h, -0.22)

  // Входы S и R.
  draw.line((-0.7, 1.82), s-in, stroke: signal)
  draw.line((-0.7, -1.82), r-in, stroke: signal)
  draw.content((-0.85, 1.82), anchor: "east", plate($S$))
  draw.content((-0.85, -1.82), anchor: "east", plate($R$))

  // Выходы Q и Qbar.
  draw.line(q, (3.55, q.at(1)), stroke: signal)
  draw.line(qb, (3.65, qb.at(1)), stroke: signal)
  draw.content((3.7, q.at(1)), anchor: "west", plate($Q$))
  draw.content((3.8, qb.at(1)), anchor: "west", plate($overline(Q)$))

  // Q возвращается на вход нижнего NOR, Qbar --- на вход верхнего.
  draw.line(
    (2.75, 1.6),
    (2.75, -1.0),
    (0.55, -1.0),
    (0.55, -1.38),
    q-in,
    stroke: signal,
    radius: 0.12,
  )
  draw.line(
    (3.05, -1.6),
    (3.05, -2.35),
    (-1.25, -2.35),
    (-1.25, 1.38),
    qb-in,
    stroke: signal,
    radius: 0.12,
  )

  draw.circle((2.75, 1.6), radius: 0.05, fill: ink)
  draw.circle((3.05, -1.6), radius: 0.05, fill: ink)

  gate("nor", top, w: w, h: h)
  gate("nor", bot, w: w, h: h)
})

// ── Кольцо Грея: цикл G3 из восьми кодов ──
#let gray-ring-3 = diagram(
  spacing: 2em,
  node-stroke: (paint: cool, thickness: 0.8pt),
  node-fill: panel-cool,
  {
    let labels = ($000$, $001$, $011$, $010$, $110$, $111$, $101$, $100$)
    let names = (<v000>, <v001>, <v011>, <v010>, <v110>, <v111>, <v101>, <v100>)
    for (i, label) in labels.enumerate() {
      let a = -90deg + i * 45deg
      node(
        (1.4 * calc.cos(a), 1.4 * calc.sin(a)),
        text(0.7em, fill: ink)[#label],
        name: names.at(i),
        shape: circle,
        width: 1.4em,
        height: 1.4em,
      )
    }
    for i in range(8) {
      edge(
        names.at(i),
        names.at(calc.rem(i + 1, 8)),
        stroke: (paint: cool, thickness: 1.6pt),
      )
    }
    node((0, 0), $G_3$, stroke: none, fill: none)
  },
)

// ── Схема D-триггера: две защёлки в противофазе ──
#let dff-schematic = canvas({
  let block(pos, label) = {
    draw.rect(
      (pos.at(0) - 1.2, pos.at(1) + 0.55),
      (pos.at(0) + 1.2, pos.at(1) - 0.55),
      radius: 4pt,
      fill: panel-cool,
      stroke: 0.8pt + cool,
    )
    draw.content(pos, text(fill: ink)[#label])
  }

  let first = (0, 1.2)
  let second = (3.6, 1.2)
  block(first, [D-защёлка])
  block(second, [D-защёлка])

  draw.line((-1.9, 1.2), (-1.2, 1.2), stroke: signal)
  draw.content((-2.05, 1.2), anchor: "east", plate($D$))
  draw.line((1.2, 1.2), (2.4, 1.2), stroke: signal)
  draw.line((4.8, 1.2), (5.6, 1.2), stroke: signal)
  draw.content((5.75, 1.2), anchor: "west", plate($Q$))

  draw.line((1.8, -1.05), (1.8, -0.55), stroke: signal)
  draw.content((1.65, -1.2), anchor: "east", plate([CLK]))
  draw.line((0, -0.55), (3.6, -0.55), stroke: signal)
  draw.line((0, -0.55), (0, 0.65), stroke: signal)
  draw.circle((0, 0.65), radius: 0.07, fill: white, stroke: 0.8pt + cool)
  draw.line((3.6, -0.55), (3.6, 0.65), stroke: signal)
  draw.content((-0.35, -1.0), anchor: "east", plate($overline(C)$))
  draw.content((3.95, -1.0), anchor: "west", plate($C$))
})

// ── Временная диаграмма D-триггера ──
#let dff-timing = canvas({
  let x(t) = 0.8 + t * 1.0
  let pd = 0.25
  let clock = (
    (x(0), 3.2),
    (x(0), 3.6),
    (x(1), 3.6),
    (x(1), 3.2),
    (x(2), 3.2),
    (x(2), 3.6),
    (x(3), 3.6),
    (x(3), 3.2),
    (x(4), 3.2),
    (x(4), 3.6),
    (x(5), 3.6),
    (x(5), 3.2),
    (x(6), 3.2),
    (x(6), 3.6),
    (x(7), 3.6),
    (x(7), 3.2),
    (x(8), 3.2),
  )
  let data = (
    (x(0), 2.0),
    (x(1.4), 2.0),
    (x(1.4), 2.4),
    (x(2.4), 2.4),
    (x(2.4), 2.0),
    (x(4.4), 2.0),
    (x(4.4), 2.4),
    (x(6.4), 2.4),
    (x(6.4), 2.0),
    (x(8), 2.0),
  )
  let out = (
    (x(0), 0.8),
    (x(2 + pd), 0.8),
    (x(2 + pd), 1.2),
    (x(4 + pd), 1.2),
    (x(4 + pd), 0.8),
    (x(6 + pd), 0.8),
    (x(6 + pd), 1.2),
    (x(8), 1.2),
  )

  for t in (2, 4, 6) {
    draw.line((x(t), 0.5), (x(t), 3.9), stroke: edge-soft)
  }
  draw.line((x(2), 1.35), (x(2 + pd), 1.35), stroke: edge-thin)
  draw.line((x(2), 1.35), (x(2), 1.25), stroke: edge-thin)
  draw.line((x(2 + pd), 1.35), (x(2 + pd), 1.25), stroke: edge-thin)
  draw.line((x(2 + pd), 1.35), (x(2.45), 1.5), stroke: edge-thin)
  draw.content((x(2.55), 1.5), anchor: "west", text(
    size: 1em,
    fill: ink,
  )[$t_"pd"$])

  draw.line(..clock, stroke: (paint: cool, thickness: 2pt, cap: "round"))
  draw.line(..data, stroke: (paint: warm, thickness: 2pt, cap: "round"))
  draw.line(..out, stroke: (paint: green, thickness: 2pt, cap: "round"))

  draw.content((0.55, 3.4), anchor: "east", text(fill: cool)[CLK])
  draw.content((0.55, 2.2), anchor: "east", text(fill: warm)[$D$])
  draw.content((0.55, 1.0), anchor: "east", text(fill: green)[$Q$])
  draw.content((x(2), 4.1), text(fill: ink-soft)[фронт])
})

// ── Счётчик: регистр и сумматор в петле ──
#let counter-loop = canvas({
  let box(from, to, label) = {
    draw.rect(from, to, radius: 4pt, fill: panel-cool, stroke: 0.8pt + cool)
    draw.content(
      ((from.at(0) + to.at(0)) / 2, (from.at(1) + to.at(1)) / 2),
      text(fill: ink, weight: "bold")[#label],
    )
  }

  box((0, 1.2), (2.4, 0), "регистр")
  box((3.6, 1.2), (6.0, 0), "+1")

  draw.line((2.4, 0.6), (3.6, 0.6), stroke: signal, mark: head)
  draw.content((3.0, 0.78), plate($Q$))
  draw.line(
    (6.0, 0.6),
    (6.7, 0.6),
    (6.7, -0.7),
    (-1.0, -0.7),
    (-1.0, 0.6),
    (0, 0.6),
    stroke: signal,
    radius: 0.15,
    mark: head,
  )
  draw.content((2.9, -0.9), plate($Q + 1$))

  draw.line((4.8, 1.9), (4.8, 1.2), stroke: signal)
  draw.content((4.55, 1.55), anchor: "east", plate($1$))

  draw.line((1.2, 1.9), (1.2, 1.2), stroke: signal)
  draw.content((0.95, 1.55), anchor: "east", plate([CLK]))
})

// ── Код Грея: цикл из четырёх вершин ──
#let gray-cycle = canvas({
  let pos = ((0, 0), (2.2, 0), (2.2, 2.2), (0, 2.2))
  let labels = ($00$, $01$, $11$, $10$)
  for (i, p) in pos.enumerate() {
    vertex("g" + str(i), p, size: 0.38, fill: panel-cool)
    mark(p, labels.at(i), backing: false)
  }
  for (a, b) in (
    ("g0.east", "g1.west"),
    ("g1.north", "g2.south"),
    ("g2.west", "g3.east"),
    ("g3.south", "g0.north"),
  ) {
    draw.line(a, b, stroke: signal, mark: head)
  }
})
