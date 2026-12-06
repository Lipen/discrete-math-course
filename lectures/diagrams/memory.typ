// Память и последовательные схемы: защёлка, триггер, счётчик, код Грея.
#import "@preview/cetz:0.5.2": canvas, draw
#import "style.typ": *

#let signal = (paint: cool, thickness: 1.4pt, cap: "round")

// ── SR-защёлка: две перекрёстные NOR ──
#let sr-latch = canvas({
  let nor(pos, label) = {
    draw.rect(
      (pos.at(0) - 0.7, pos.at(1) + 0.5),
      (pos.at(0) + 0.7, pos.at(1) - 0.5),
      radius: 4pt,
      fill: panel-cool,
      stroke: 1.1pt + cool,
    )
    draw.content(pos, text(fill: ink, weight: "bold")[#label])
  }

  nor((1.7, 1.4), "NOR")
  nor((1.7, -1.4), "NOR")

  draw.line((-0.4, 1.6), (1.0, 1.6), stroke: signal, mark: (end: "stealth", fill: cool))
  draw.line((-0.4, -1.6), (1.0, -1.6), stroke: signal, mark: (end: "stealth", fill: cool))
  draw.content((-0.85, 1.6), anchor: "east", text(fill: ink)[$S$])
  draw.content((-0.85, -1.6), anchor: "east", text(fill: ink)[$R$])

  draw.line((2.4, 1.4), (3.5, 1.4), stroke: signal, mark: (end: "stealth", fill: cool))
  draw.line((2.4, -1.4), (3.5, -1.4), stroke: signal, mark: (end: "stealth", fill: cool))
  draw.content((3.65, 1.4), anchor: "west", text(fill: ink)[$Q$])
  draw.content((3.65, -1.4), anchor: "west", text(fill: ink)[$overline(Q)$])

  draw.circle((2.85, 1.4), radius: 0.05, fill: ink)
  draw.circle((3.0, -1.4), radius: 0.05, fill: ink)

  // Q возвращается на вход нижнего NOR, Qbar --- на вход верхнего.
  draw.line((2.85, 1.4), (2.85, 0.3), stroke: signal)
  draw.line((2.85, 0.3), (0.7, 0.3), stroke: signal)
  draw.line((0.7, 0.3), (0.7, -1.2), stroke: signal)
  draw.line((0.7, -1.2), (1.0, -1.2), stroke: signal, mark: (end: "stealth", fill: cool))

  draw.line((3.0, -1.4), (3.0, -2.2), stroke: signal)
  draw.line((3.0, -2.2), (-0.55, -2.2), stroke: signal)
  draw.line((-0.55, -2.2), (-0.55, 1.2), stroke: signal)
  draw.line((-0.55, 1.2), (1.0, 1.2), stroke: signal, mark: (end: "stealth", fill: cool))
})

// ── Временная диаграмма D-триггера ──
#let dff-timing = canvas({
  let x(t) = 0.8 + t * 1.0
  let clock = (
    (x(0), 3.2), (x(0), 3.6), (x(1), 3.6), (x(1), 3.2),
    (x(2), 3.2), (x(2), 3.6), (x(3), 3.6), (x(3), 3.2),
    (x(4), 3.2), (x(4), 3.6), (x(5), 3.6), (x(5), 3.2),
    (x(6), 3.2), (x(6), 3.6), (x(7), 3.6), (x(7), 3.2),
    (x(8), 3.2),
  )
  let data = (
    (x(0), 2.0), (x(1.4), 2.0), (x(1.4), 2.4), (x(3.0), 2.4),
    (x(3.0), 2.0), (x(5.2), 2.0), (x(5.2), 2.4), (x(6.6), 2.4),
    (x(6.6), 2.0), (x(8), 2.0),
  )
  let out = (
    (x(0), 0.8), (x(2), 0.8), (x(2), 1.2), (x(4), 1.2),
    (x(4), 0.8), (x(6), 0.8), (x(6), 1.2), (x(8), 1.2),
  )

  for t in (2, 4, 6) {
    draw.line((x(t), 0.5), (x(t), 3.9), stroke: edge-soft)
  }

  draw.line(..clock, stroke: (paint: cool, thickness: 1.4pt, cap: "round"))
  draw.line(..data, stroke: (paint: warm, thickness: 1.4pt, cap: "round"))
  draw.line(..out, stroke: (paint: green, thickness: 1.4pt, cap: "round"))

  draw.content((0.55, 3.4), anchor: "east", text(fill: cool)[CLK])
  draw.content((0.55, 2.2), anchor: "east", text(fill: warm)[$D$])
  draw.content((0.55, 1.0), anchor: "east", text(fill: green)[$Q$])
  draw.content((x(2), 4.1), text(fill: ink-soft)[фронт])
})

// ── Счётчик: регистр и сумматор в петле ──
#let counter-loop = canvas({
  let box(from, to, label) = {
    draw.rect(from, to, radius: 4pt, fill: panel-cool, stroke: 1.1pt + cool)
    draw.content(((from.at(0) + to.at(0)) / 2, (from.at(1) + to.at(1)) / 2), text(fill: ink, weight: "bold")[#label])
  }

  box((0, 1.2), (2.4, 0), "регистр")
  box((3.6, 1.2), (6.0, 0), "+1")

  draw.line((2.4, 0.6), (3.6, 0.6), stroke: signal, mark: (end: "stealth", fill: cool))
  draw.line((6.0, 0.6), (6.7, 0.6), stroke: signal)
  draw.line((6.7, 0.6), (6.7, -0.7), stroke: signal)
  draw.line((6.7, -0.7), (-1.0, -0.7), stroke: signal)
  draw.line((-1.0, -0.7), (-1.0, 0.6), stroke: signal)
  draw.line((-1.0, 0.6), (0, 0.6), stroke: signal, mark: (end: "stealth", fill: cool))

  draw.line((4.8, 1.9), (4.8, 1.2), stroke: signal, mark: (end: "stealth", fill: cool))
  draw.content((4.8, 2.1), text(fill: ink)[$1$])

  draw.line((1.2, 1.9), (1.2, 1.2), stroke: signal, mark: (end: "stealth", fill: cool))
  draw.content((1.2, 2.1), text(fill: ink)[CLK])
})

// ── Код Грея: цикл из четырёх вершин ──
#let gray-cycle = canvas({
  let pos = ((0, 0), (2.2, 0), (2.2, 2.2), (0, 2.2))
  let labels = ($00$, $01$, $11$, $10$)
  for (i, p) in pos.enumerate() {
    vertex("g" + str(i), p, size: 0.38, fill: panel-cool)
    mark(p, labels.at(i))
  }
  for (a, b) in (("g0.east", "g1.west"), ("g1.north", "g2.south"), ("g2.west", "g3.east"), ("g3.south", "g0.north")) {
    draw.line(a, b, stroke: signal, mark: (end: "stealth", fill: cool))
  }
})
