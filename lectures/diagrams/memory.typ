// Память и последовательные схемы: защёлка, триггер, регистр, счётчик, код Грея.
#import "@preview/cetz:0.5.2": canvas, draw
#import "style.typ": *
#import "@preview/fletcher:0.5.8": diagram, edge, node
#import "circuits.typ": gate, gate-in, gate-out

#let signal = (paint: cool, thickness: 2pt, cap: "round")
#let head = (end: "stealth", fill: cool)
#let feedback = (paint: warm, thickness: 2pt, cap: "round")
#let state-line = (paint: green, thickness: 2pt, cap: "round")

// ── Комбинационная и последовательная схема ──
#let sequential-block = canvas({
  let box(from, to, body, fill: panel-cool, tone: cool) = {
    draw.rect(from, to, radius: 0.12, fill: fill, stroke: 0.8pt + tone)
    draw.content(
      ((from.at(0) + to.at(0)) / 2, (from.at(1) + to.at(1)) / 2),
      body,
    )
  }

  box(
    (0, 0),
    (4.4, 2.0),
    text(size: 0.8em, fill: ink)[комбинационная логика],
  )
  box(
    (1.2, -2.2),
    (3.6, -1.0),
    text(size: 0.8em, fill: ink)[регистр],
    fill: panel-green,
    tone: green,
  )

  draw.line((-1.8, 1.4), (0, 1.4), stroke: signal, mark: head)
  draw.content((-1.95, 1.4), anchor: "east", plate($X$))
  draw.line((4.4, 1.4), (6.2, 1.4), stroke: signal, mark: head)
  draw.content((6.35, 1.4), anchor: "west", plate($Y$))

  draw.line((3.2, 0), (3.2, -1.0), stroke: state-line, mark: head)
  draw.line(
    (1.6, -1.0),
    (1.6, -0.45),
    (0.5, -0.45),
    (0.5, 0),
    stroke: state-line,
    mark: head,
  )
  draw.content(
    (0.3, -0.2),
    anchor: "east",
    text(size: 0.8em, fill: green)[состояние],
  )

  draw.line((2.4, -2.8), (2.4, -2.2), stroke: signal, mark: head)
  draw.content((2.4, -3.0), anchor: "north", plate([CLK]))
})

// ── SR-защёлка: две перекрёстные NOR ──
#let sr-latch = canvas({
  let (w, h) = (1.4, 0.9)
  let top = (1.8, 1.5)
  let bot = (1.8, -1.5)
  let s-in = gate-in(top, w, h, 0.24)
  let qb-in = gate-in(top, w, h, -0.24)
  let q-in = gate-in(bot, w, h, 0.24)
  let r-in = gate-in(bot, w, h, -0.24)
  let q-out = gate-out(top, w, negated: true)
  let qb-out = gate-out(bot, w, negated: true)

  gate("nor", top, w: w, h: h)
  gate("nor", bot, w: w, h: h)

  draw.line((-1.0, s-in.at(1)), s-in, stroke: signal)
  draw.line((-1.0, r-in.at(1)), r-in, stroke: signal)
  draw.content((-1.15, s-in.at(1)), anchor: "east", plate($S$))
  draw.content((-1.15, r-in.at(1)), anchor: "east", plate($R$))

  draw.line(q-out, (3.9, q-out.at(1)), stroke: signal)
  draw.line(qb-out, (4.0, qb-out.at(1)), stroke: signal)
  draw.content((4.05, q-out.at(1)), anchor: "west", plate($Q$))
  draw.content((4.15, qb-out.at(1)), anchor: "west", plate($overline(Q)$))

  // Q возвращается на верхний вход нижнего NOR.
  draw.line(
    (3.1, q-out.at(1)),
    (3.1, 0.45),
    (0.95, 0.45),
    (0.95, q-in.at(1)),
    q-in,
    stroke: feedback,
    radius: 0.12,
  )
  // Qbar возвращается на нижний вход верхнего NOR.
  // Белая подложка показывает, что горизонталь проходит поверх вертикали Q.
  let back = (
    (3.3, qb-out.at(1)),
    (3.3, -0.45),
    (0.5, -0.45),
    (0.5, qb-in.at(1)),
    qb-in,
  )
  draw.line(
    ..back,
    stroke: (paint: white, thickness: 3pt, cap: "round"),
    radius: 0.12,
  )
  draw.line(..back, stroke: feedback, radius: 0.12)

  draw.circle((3.1, q-out.at(1)), radius: 0.05, fill: warm)
  draw.circle((3.3, qb-out.at(1)), radius: 0.05, fill: warm)
})

// ── Временная диаграмма D-защёлки ──
#let d-latch-timing = canvas({
  let x(t) = 0.7 + t * 0.9
  let (yc, yd, yq) = (3.2, 2.1, 1.0)
  let h = 0.45

  for (a, b) in ((1.0, 2.2), (3.4, 4.6), (5.8, 7.0)) {
    draw.rect(
      (x(a), 0.6),
      (x(b), 3.85),
      fill: green.transparentize(88%),
      stroke: none,
    )
  }

  let clock = (
    (x(0), yc), (x(1), yc), (x(1), yc + h), (x(2.2), yc + h), (x(2.2), yc),
    (x(3.4), yc), (x(3.4), yc + h), (x(4.6), yc + h), (x(4.6), yc),
    (x(5.8), yc), (x(5.8), yc + h), (x(7), yc + h), (x(7), yc), (x(8), yc),
  )
  let data = (
    (x(0), yd), (x(0.5), yd), (x(0.5), yd + h), (x(2.8), yd + h), (x(2.8), yd),
    (x(4), yd), (x(4), yd + h), (x(5.2), yd + h), (x(5.2), yd),
    (x(6.4), yd), (x(6.4), yd + h), (x(8), yd + h),
  )
  let out = (
    (x(0), yq), (x(1), yq), (x(1), yq + h), (x(3.4), yq + h), (x(3.4), yq),
    (x(4), yq), (x(4), yq + h), (x(5.8), yq + h), (x(5.8), yq),
    (x(6.4), yq), (x(6.4), yq + h), (x(8), yq + h),
  )

  draw.line(..clock, stroke: (paint: cool, thickness: 2pt, cap: "round"))
  draw.line(..data, stroke: (paint: warm, thickness: 2pt, cap: "round"))
  draw.line(..out, stroke: (paint: green, thickness: 2pt, cap: "round"))

  draw.content((0.3, yc + 0.2), anchor: "east", text(fill: cool)[$C$])
  draw.content((0.3, yd + 0.2), anchor: "east", text(fill: warm)[$D$])
  draw.content((0.3, yq + 0.2), anchor: "east", text(fill: green)[$Q$])
})

// ── Схема D-триггера: две защёлки в противофазе ──
#let dff-schematic = canvas({
  let block(pos, body) = {
    draw.rect(
      (pos.at(0) - 1.5, pos.at(1) + 0.6),
      (pos.at(0) + 1.5, pos.at(1) - 0.6),
      radius: 0.12,
      fill: panel-cool,
      stroke: 0.8pt + cool,
    )
    draw.content(pos, text(size: 0.8em, fill: ink)[#body])
  }

  let first = (0, 0.8)
  let second = (4.2, 0.8)
  block(first, [1-я D-защёлка])
  block(second, [2-я D-защёлка])

  draw.line((-2.2, 0.8), (-1.5, 0.8), stroke: signal, mark: head)
  draw.content((-2.35, 0.8), anchor: "east", plate($D$))
  draw.line((1.5, 0.8), (2.7, 0.8), stroke: signal, mark: head)
  draw.line((5.7, 0.8), (6.5, 0.8), stroke: signal, mark: head)
  draw.content((6.65, 0.8), anchor: "west", plate($Q$))

  draw.line((-1.3, -1.3), (4.2, -1.3), stroke: signal)
  draw.content((-1.45, -1.3), anchor: "east", plate([CLK]))
  draw.line((0, -1.3), (0, 0.06), stroke: signal)
  draw.circle((0, 0.13), radius: 0.07, fill: white, stroke: 0.8pt + cool)
  draw.content((-0.22, -0.1), anchor: "east", plate($overline(C)$))
  draw.line((4.2, -1.3), (4.2, 0.2), stroke: signal)
  draw.content((4.45, -0.1), anchor: "west", plate($C$))
  draw.circle((0, -1.3), radius: 0.05, fill: cool)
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
  draw.content((x(2), 4.1), text(fill: cool)[фронт])
})

// ── Регистр: n D-триггеров с общим тактом ──
#let register-schematic = canvas({
  let flip(y, i, last: false) = {
    draw.rect(
      (-1.5, y + 0.5),
      (1.5, y - 0.5),
      radius: 0.12,
      fill: panel-cool,
      stroke: 0.8pt + cool,
    )
    draw.content((0, y), text(size: 0.8em, fill: ink)[D-триггер])
    let d = if last { $D_(n-1)$ } else { $D_#i$ }
    let q = if last { $Q_(n-1)$ } else { $Q_#i$ }
    draw.line((-2.5, y), (-1.5, y), stroke: signal, mark: head)
    draw.content((-2.65, y), anchor: "east", plate(d))
    draw.line((1.5, y), (2.5, y), stroke: signal, mark: head)
    draw.content((2.65, y), anchor: "west", plate(q))
  }

  flip(3.6, 0)
  flip(1.8, 1)
  flip(0, 2, last: true)

  draw.line((3.8, -0.7), (3.8, 2.9), stroke: signal)
  draw.content((3.8, -0.98), anchor: "north", plate([CLK]))
  for y in (0, 1.8, 3.6) {
    draw.line(
      (3.8, y - 0.7),
      (0.7, y - 0.7),
      (0.7, y - 0.5),
      stroke: signal,
      mark: head,
      radius: 0.1,
    )
    draw.circle((3.8, y - 0.7), radius: 0.05, fill: cool)
  }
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

  draw.line((4.8, 1.9), (4.8, 1.2), stroke: signal, mark: head)
  draw.content((4.55, 1.55), anchor: "east", plate($1$))

  draw.line((1.2, 1.9), (1.2, 1.2), stroke: signal, mark: head)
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
        text(0.8em, fill: ink)[#label],
        name: names.at(i),
        shape: circle,
        width: 1.6em,
        height: 1.6em,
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
