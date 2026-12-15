// Коды и сжатие: дерево Хаффмана, шары Хэмминга, группы проверок Хэмминга.
#import "@preview/cetz:0.5.2": canvas, draw
#import "style.typ": *

// ── Дерево Хаффмана: путь от корня к листу даёт кодовое слово ──
#let huffman-tree = canvas({
  let inner(pos, name, weight) = {
    draw.circle(
      pos,
      radius: 0.37,
      fill: cool.lighten(82%),
      stroke: (paint: cool, thickness: 1.1pt),
      name: name,
    )
    mark(pos, weight)
  }
  let leaf(pos, name, letter, weight, tone: cool) = {
    cell(name, pos, tone: tone, size: 0.34, radius: 0.12)
    mark(pos, text(weight: "bold")[#letter])
    mark((pos.at(0), pos.at(1) - 0.6), weight)
  }
  let branch(a, b, stroke: edge-plain) = draw.line(a, b, stroke: stroke)
  let bit(a, b, value, side) = draw.content(
    (a, 55%, b),
    offset: (side * 0.22, 0.09),
    text(fill: ink)[$#value$],
  )

  inner((0, 0), "root", $1.0$)
  leaf((-2.15, -1.1), "A", [$A$], $0.40$, tone: warm)
  inner((0.9, -1.1), "R", $0.60$)
  leaf((-0.35, -2.2), "B", [$B$], $0.25$)
  inner((1.5, -2.2), "R2", $0.35$)
  leaf((0.6, -3.3), "C", [$C$], $0.20$)
  inner((2.1, -3.3), "R3", $0.15$)
  leaf((1.5, -4.4), "D", [$D$], $0.10$)
  leaf((2.7, -4.4), "E", [$E$], $0.05$)

  branch("root", "A", stroke: edge-hot)
  branch("root", "R")
  branch("R", "B")
  branch("R", "R2")
  branch("R2", "C")
  branch("R2", "R3")
  branch("R3", "D")
  branch("R3", "E")

  bit("root", "A", 0, -1)
  bit("root", "R", 1, 1)
  bit("R", "B", 0, -1)
  bit("R", "R2", 1, 1)
  bit("R2", "C", 0, -1)
  bit("R2", "R3", 1, 1)
  bit("R3", "D", 0, -1)
  bit("R3", "E", 1, 1)
})

// ── Деревья кодов: слово в листе против слова во внутренней вершине ──
#let prefix-trees = canvas({
  let leaf(pos, body, tone: cool) = {
    draw.rect(
      (pos.at(0) - 0.6, pos.at(1) + 0.28),
      (pos.at(0) + 0.6, pos.at(1) - 0.28),
      radius: 4pt,
      fill: tone.lighten(88%),
      stroke: 0.8pt + tone,
    )
    draw.content(pos, text(fill: ink)[#body])
  }
  let root(pos) = draw.circle(pos, radius: 0.09, fill: ink)
  let edge(a, b, label, side) = {
    draw.line(a, b, stroke: edge-plain)
    draw.content((a, 50%, b), offset: (side * 0.18, 0), text(
      fill: ink,
    )[$#label$])
  }

  root((0, 0))
  edge((0, 0), (-1.2, -1.1), 0, -1)
  edge((0, 0), (1.2, -1.1), 1, 1)
  leaf((-1.2, -1.1), [$A = 0$], tone: warm)
  edge((-1.2, -1.1), (-1.2, -2.2), 1, 1)
  leaf((-1.2, -2.2), [$B = 01$], tone: warm)
  leaf((1.2, -1.1), [$C = 1$])
  draw.content((0, -2.95), text(fill: warm)[не префиксный])

  root((4.4, 0))
  edge((4.4, 0), (3.0, -1.1), 0, -1)
  edge((4.4, 0), (5.8, -1.1), 1, 1)
  leaf((3.0, -1.1), [$A = 0$])
  edge((5.8, -1.1), (4.9, -2.2), 0, -1)
  edge((5.8, -1.1), (6.7, -2.2), 1, 1)
  leaf((4.9, -2.2), [$B = 10$])
  leaf((6.7, -2.2), [$C = 11$])
  draw.content((4.4, -2.95), text(fill: green)[префиксный])
})

// ── Крафт: длины как доли единичного отрезка ──
#let kraft-intervals = canvas({
  let s = 5.6
  let seg(x, w, y, label, tone: cool) = {
    draw.rect(
      (x * s, y),
      ((x + w) * s, y + 0.55),
      radius: 2pt,
      fill: tone.lighten(88%),
      stroke: 0.8pt + tone,
    )
    draw.content(((x + w / 2) * s, y + 0.275), text(fill: ink)[#label])
  }

  seg(0, 0.5, 1.35, [$A$])
  seg(0.5, 0.25, 1.35, [$B$])
  seg(0.75, 0.125, 1.35, [$C$])
  seg(0.875, 0.125, 1.35, [$D$])

  seg(0, 0.5, 0.3, [$A$])
  seg(0.5, 0.5, 0.3, [$B$])
  seg(1.0, 0.25, 0.3, [$C$], tone: warm)

  draw.line((0, 0.2), (s, 0.2), stroke: edge-plain)
  draw.line((0, 2.0), (s, 2.0), stroke: edge-plain)
  draw.line((s, 0.2), (s, 2.0), stroke: (
    paint: warm,
    thickness: 0.8pt,
    dash: "dashed",
  ))
  draw.content((s, 2.12), text(fill: warm)[$1$])
  draw.content((-0.1, 1.625), anchor: "east", text(
    fill: ink-soft,
  )[$1, 2, 3, 3$])
  draw.content((-0.1, 0.575), anchor: "east", text(fill: ink-soft)[$1, 1, 2$])
})

// ── Шары Хэмминга: радиус t, расстояние d между словами ──
#let hamming-spheres = canvas({
  let r = 1.02
  let c1 = (1.55, 1.55)
  let c2 = (4.2, 1.55)
  let stroke-main = (paint: ink, thickness: 0.7pt)
  let stroke-ball = (paint: cool.lighten(32%), thickness: 0.9pt)
  let stroke-dash = (paint: ink-soft, thickness: 0.8pt, dash: "dashed")

  // Линия d между центрами; внутри шаров она скрыта заливкой.
  draw.line(c1, c2, stroke: stroke-dash)

  draw.circle(c1, radius: r, fill: panel-cool)
  draw.circle(c2, radius: r, fill: panel-cool)

  // Несколько слов внутри каждого шара.
  for center in (c1, c2) {
    for angle in (82deg, 160deg, 235deg, 310deg, 20deg) {
      let p = (
        center.at(0) + 0.58 * calc.cos(angle),
        center.at(1) + 0.58 * calc.sin(angle),
      )
      draw.circle(p, radius: 0.055, fill: cool)
    }
  }

  // Слова вне шаров.
  for p in ((0.28, 0.45), (2.88, 0.62), (2.88, 2.42), (5.48, 2.38)) {
    draw.circle(p, radius: 0.036, fill: ink-soft.lighten(25%))
  }

  draw.circle(c1, radius: r, stroke: stroke-ball)
  draw.circle(c2, radius: r, stroke: stroke-ball)

  // Видимый в зазоре отрезок d и подпись.
  let gap-left = (c1.at(0) + r, c1.at(1))
  let gap-right = (c2.at(0) - r, c1.at(1))
  draw.line(gap-left, gap-right, stroke: stroke-dash)
  mark(((gap-left.at(0) + gap-right.at(0)) / 2, c1.at(1) + 0.22), $d$)

  // Центры — кодовые слова.
  for (center, label) in ((c1, $c_1$), (c2, $c_2$)) {
    draw.circle(center, radius: 0.115, fill: warm)
    mark((center.at(0), center.at(1) - r - 0.28), label)
  }

  // Радиус t под углом к горизонтали.
  let angle = 50deg
  let tip = (
    c1.at(0) + r * calc.cos(angle),
    c1.at(1) + r * calc.sin(angle),
  )
  draw.line(c1, tip, stroke: stroke-main, mark: (end: "stealth", fill: ink))
  mark(
    (
      c1.at(0) + 0.48 * r * calc.cos(angle) + 0.04,
      c1.at(1) + 0.48 * r * calc.sin(angle) - 0.15,
    ),
    $t$,
  )

  // Принятая строка r и её центр.
  let rp = (c1.at(0) - 0.38, c1.at(1) + 0.36)
  draw.line(
    rp,
    c1,
    stroke: (paint: ink-soft, thickness: 0.7pt, dash: "dotted"),
  )
  draw.circle(
    rp,
    radius: 0.075,
    fill: oklch(100%, 0%, 0deg),
    stroke: 0.9pt + ink,
  )
  mark((rp.at(0) - 0.19, rp.at(1) + 0.12), $r$)
})

// ── Проверки чётности Хэмминга: p_i контролируют свои позиции ──
#let hamming-groups = canvas({
  let xs = (0.0, 0.72, 1.44, 2.16, 2.88, 3.6, 4.32)
  let cy = 3.8
  let rows = (2.95, 2.38, 1.81, 1.24)
  let row-names = ($d_1$, $d_2$, $d_3$, $d_4$)

  for (i, y) in rows.enumerate() {
    draw.line((-0.45, y), (4.5, y), stroke: edge-thin)
    mark((-0.85, y), row-names.at(i))
  }

  let parity(name, x, label, num, tone, covers) = {
    vertex(name, (x, cy), tone: tone, size: 0.32)
    mark((x, cy), label)
    mark((x, cy + 0.62), num)
    draw.line((x, cy - 0.32), (x, rows.at(covers.last())), stroke: (
      paint: tone,
      thickness: 1.1pt,
    ))
    for j in covers {
      draw.circle((x, rows.at(j)), radius: 0.09, fill: tone)
    }
  }
  let databit(name, x, label, num, row) = {
    cell(name, (x, cy), tone: ink, size: 0.28, radius: 0.08)
    mark((x, cy), label)
    mark((x, cy + 0.62), num)
    draw.line((x, cy - 0.28), (x, rows.at(row)), stroke: edge-thin)
    draw.circle((x, rows.at(row)), radius: 0.075, fill: ink-soft)
  }

  parity("p1", xs.at(0), $p_1$, [1], cool, (0, 1, 3))
  parity("p2", xs.at(1), $p_2$, [2], green, (0, 2, 3))
  databit("d1", xs.at(2), $d_1$, [3], 0)
  parity("p4", xs.at(3), $p_4$, [4], violet, (1, 2, 3))
  databit("d2", xs.at(4), $d_2$, [5], 1)
  databit("d3", xs.at(5), $d_3$, [6], 2)
  databit("d4", xs.at(6), $d_4$, [7], 3)
})

// ── Круги проверок Хэмминга: пересечения групп и общий бит чётности ──
#let hamming-venn(ext: false) = canvas({
  let r = 1.15
  let a = (-0.75, 0.35)
  let b = (0.75, 0.35)
  let c = (0, -0.65)
  let ball(center, tone) = draw.circle(
    center,
    radius: r,
    fill: tone.transparentize(72%),
    stroke: 1.2pt + tone,
  )
  let mark-pos(pos, body, tone: ink, size: 12pt) = draw.content(
    pos,
    text(size: size, fill: tone, body),
  )

  ball(a, cool)
  ball(b, warm)
  ball(c, green)

  mark-pos((-1.45, 0.55), $p_1$, tone: cool)
  mark-pos((1.45, 0.55), $p_2$, tone: warm)
  mark-pos((0, -1.4), $p_4$, tone: green)

  mark-pos((0, 0.86), $d_1$)
  mark-pos((-0.56, -0.14), $d_2$)
  mark-pos((0.56, -0.14), $d_3$)
  mark-pos((0, 0.18), $d_4$)

  if ext {
    draw.rect(
      (-2.05, 1.55),
      (2.05, -2.05),
      radius: 0.25,
      stroke: (paint: violet, thickness: 1.1pt, dash: "dashed"),
    )
    mark-pos((1.6, -1.78), $p_8$, tone: violet)
  }
})

// ── Пропускная способность двоичного симметричного канала ──
#let capacity-curve = canvas({
  let sx = 8.2
  let sy = 3.0
  let hb(p) = if p <= 0 or p >= 1 {
    0
  } else {
    -p * calc.log(p, base: 2) - (1 - p) * calc.log(1 - p, base: 2)
  }
  let pt(p) = (sx * p, sy * (1 - hb(p)))
  let pts = range(0, 51).map(i => pt(i * 0.01))

  draw.line((0, 0), (sx * 0.5 + 0.35, 0), stroke: edge-plain, mark: (
    end: "stealth",
    fill: ink,
  ))
  draw.line((0, 0), (0, sy + 0.35), stroke: edge-plain, mark: (
    end: "stealth",
    fill: ink,
  ))
  draw.line(..pts, stroke: (paint: cool, thickness: 1.8pt))

  let c10 = 1 - hb(0.1)
  draw.line((sx * 0.1, 0), (sx * 0.1, sy * c10), stroke: edge-soft)
  draw.line((0, sy * c10), (sx * 0.1, sy * c10), stroke: edge-soft)
  draw.circle(pt(0.1), radius: 0.07, fill: cool, stroke: none)
  mark((sx * 0.1 + 0.55, sy * c10 + 0.35), $C(0.1) approx 0.53$)

  for p in (0, 0.25, 0.5) {
    draw.line((sx * p, 0), (sx * p, -0.08), stroke: edge-thin)
    mark((sx * p, -0.27), [#p])
  }
  for c in (0, 0.5, 1) {
    draw.line((0, sy * c), (-0.08, sy * c), stroke: edge-thin)
    mark((-0.32, sy * c), [#c])
  }
  mark((sx * 0.25, -0.64), $p$)
  mark((-0.95, sy * 0.5), $C$)
})

// ── Систематическая форма: блоки порождающей и проверочной матриц ──
#let systematic-blocks = canvas({
  let wk = 2.05
  let wp = 3.35
  let h = 1.0
  let yG = 1.85
  let yH = 0.3
  let x0 = 0.0
  let block(l, r, y, label, tone, fill) = {
    draw.rect(
      (l, y),
      (r, y + h),
      radius: 4pt,
      fill: fill,
      stroke: 1.2pt + tone,
    )
    mark(((l + r) / 2, y + h / 2), label, size: 17pt)
  }

  draw.content((x0 - 0.15, yG + h / 2), anchor: "east", text(size: 17pt, fill: ink)[$G =$])
  block(x0, x0 + wk, yG, [$I_k$], cool, panel-cool)
  block(x0 + wk, x0 + wk + wp, yG, [$P$], warm, panel-warm)

  draw.content((x0 - 0.15, yH + h / 2), anchor: "east", text(size: 17pt, fill: ink)[$H =$])
  block(x0, x0 + wk, yH, [$P^T$], warm, panel-warm)
  block(x0 + wk, x0 + wk + wp, yH, [$I_(n-k)$], cool, panel-cool)

  mark((x0 + wk / 2, yG + h + 0.3), [$k$], tone: ink-soft, size: 12pt)
  mark((x0 + wk + wp / 2, yG + h + 0.3), [$n-k$], tone: ink-soft, size: 12pt)
})

// ── Перемежение: пакет ошибок из четырёх подряд символов попадает в четыре слова ──
#let interleave-grid = canvas({
  let rows = 4
  let cols = 6
  let cw = 0.66
  let ch = 0.5
  let hot = 3

  for r in range(rows) {
    draw.content((-0.18, (r + 0.5) * ch), anchor: "east", text(
      size: 8pt,
      fill: ink,
    )[#("C" + str(r + 1))])
  }
  for c in range(cols) {
    for r in range(rows) {
      draw.rect(
        (c * cw, r * ch),
        ((c + 1) * cw, (r + 1) * ch),
        radius: 2pt,
        fill: if c == hot { warm.lighten(78%) } else { panel-cool },
        stroke: if c == hot { 1.0pt + warm } else { 0.7pt + cool.lighten(55%) },
      )
    }
    draw.content(((c + 0.5) * cw, -0.16), text(size: 7pt, fill: ink-soft)[#(
      c + 1
    )])
  }

  let bx = hot * cw + cw / 2
  draw.line(
    (bx, rows * ch + 0.32),
    (bx, -0.02),
    stroke: (paint: warm, thickness: 1.4pt),
    mark: (end: "stealth", fill: warm),
  )
  draw.content((bx - 0.08, rows * ch + 0.52), anchor: "east", text(
    size: 8pt,
    fill: warm,
  )[пакет])
  draw.content(((cols * cw) / 2, -0.48), text(
    size: 8pt,
    fill: ink-soft,
  )[столбцы идут подряд])
})

// ── Граф Таннера: биты слева, проверки справа ──
#let tanner-graph = canvas({
  let bit-ys = (2.6, 2.1, 1.6, 1.1, 0.6, 0.1)
  let chk-ys = (2.1, 1.2, 0.35)
  let edges = ((0, 0), (1, 0), (2, 1), (3, 1), (4, 2), (5, 2), (0, 1), (3, 2))
  let bit-labels = ($b_1$, $b_2$, $b_3$, $b_4$, $b_5$, $b_6$)
  let chk-labels = ($c_1$, $c_2$, $c_3$)

  for (b, c) in edges {
    draw.line((0.18, bit-ys.at(b)), (2.85, chk-ys.at(c)), stroke: edge-thin)
  }
  for (i, y) in bit-ys.enumerate() {
    draw.circle(
      (0, y),
      radius: 0.16,
      fill: cool.lighten(82%),
      stroke: 1.2pt + cool,
    )
    draw.content((-0.28, y), anchor: "east", text(size: 9pt)[#bit-labels.at(i)])
  }
  for (i, y) in chk-ys.enumerate() {
    draw.rect(
      (3.05, y - 0.16),
      (3.37, y + 0.16),
      radius: 2pt,
      fill: warm.lighten(80%),
      stroke: 1.2pt + warm,
    )
    draw.content((3.57, y), text(size: 9pt)[#chk-labels.at(i)])
  }
})

// ── Решётка Витерби для свёрточного кода (7, 5)_8 ──
#let viterbi-trellis = canvas({
  let xs = (0, 1.7, 3.4, 5.1, 6.8)
  let state-ys = ("00": 3.45, "01": 2.3, "10": 1.15, "11": 0)
  let state-list = ("00", "01", "10", "11")
  let trans = (
    ("00", "00", "00", false),
    ("00", "10", "11", true),
    ("01", "00", "11", false),
    ("01", "10", "00", true),
    ("10", "01", "10", false),
    ("10", "11", "01", true),
    ("11", "01", "01", false),
    ("11", "11", "10", true),
  )
  let active(t, s) = if t == 0 {
    s == "00"
  } else if t == 1 {
    s == "00" or s == "10"
  } else {
    true
  }
  let survivor = (
    ("00", "10", 0),
    ("10", "01", 1),
    ("01", "10", 2),
    ("10", "11", 3),
  )
  let received = ("11", "00", "00", "01")

  for t in range(4) {
    for (from, to, out, dash) in trans {
      if active(t, from) {
        let p0 = (xs.at(t), state-ys.at(from))
        let p1 = (xs.at(t + 1), state-ys.at(to))
        draw.line(
          p0,
          p1,
          stroke: if dash { edge-soft } else { edge-plain },
        )
        let dx = p1.at(0) - p0.at(0)
        let dy = p1.at(1) - p0.at(1)
        let len = calc.sqrt(dx * dx + dy * dy)
        let nx = -dy / len
        let ny = dx / len
        let mid = (
          p0.at(0) + 0.3 * dx + 0.15 * nx,
          p0.at(1) + 0.3 * dy + 0.15 * ny,
        )
        draw.content(mid, text(size: 7pt, fill: ink)[#out])
      }
    }
  }

  for (i, t) in range(5).enumerate() {
    for s in state-list {
      if active(t, s) {
        let p = (xs.at(t), state-ys.at(s))
        let final = t == 4 and s == "11"
        draw.circle(
          p,
          radius: 0.25,
          fill: if final { warm.lighten(70%) } else { panel-cool },
          stroke: if final { 1.5pt + warm } else { 1.0pt + cool },
        )
        draw.content(p, text(size: 8pt, fill: ink)[#s])
      }
    }
    draw.content((xs.at(t), 3.95), text(size: 8pt, fill: ink-soft)[#t])
  }

  for (from, to, t) in survivor {
    let p0 = (xs.at(t), state-ys.at(from))
    let p1 = (xs.at(t + 1), state-ys.at(to))
    draw.line(p0, p1, stroke: (paint: warm, thickness: 2.2pt))
  }

  draw.content((-0.68, -0.75), anchor: "east", text(
    size: 9pt,
    fill: warm,
  )[принято])
  for t in range(4) {
    draw.content(
      ((xs.at(t) + xs.at(t + 1)) / 2, -0.75),
      text(size: 9pt, fill: warm)[#received.at(t)],
    )
  }
})
