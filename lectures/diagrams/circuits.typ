// Логические схемы: вентили, сумматоры, деревья переноса и префикса.
#import "@preview/cetz:0.5.2": canvas, draw
#import "style.typ": *

// ── Геометрия вентиля ──
#let cubic(p0, p1, p2, p3, n: 18) = {
  let at(t) = {
    let u = 1 - t
    let x = (
      u * u * u * p0.at(0)
        + 3 * u * u * t * p1.at(0)
        + 3 * u * t * t * p2.at(0)
        + t * t * t * p3.at(0)
    )
    let y = (
      u * u * u * p0.at(1)
        + 3 * u * u * t * p1.at(1)
        + 3 * u * t * t * p2.at(1)
        + t * t * t * p3.at(1)
    )
    (x, y)
  }
  range(n + 1).map(i => at(i / n))
}

#let rotate-pts(pts, angle) = {
  let c = calc.cos(angle)
  let s = calc.sin(angle)
  pts.map(p => (p.at(0) * c - p.at(1) * s, p.at(0) * s + p.at(1) * c))
}

#let move-pts(pts, pos) = pts.map(p => (
  p.at(0) + pos.at(0),
  p.at(1) + pos.at(1),
))

// Контур вентиля: D для И, щит для ИЛИ, щит с дугой для исключающего ИЛИ.
#let gate-outline(kind, w, h) = {
  let r = h / 2
  let left = -w / 2
  if kind == "not" {
    ((left, -r), (w / 2, 0), (left, r))
  } else if kind in ("and", "nand") {
    let body = left + 0.44 * w
    let arc = range(1, 13).map(i => {
      let t = calc.pi * i / 12
      (body + (w / 2 - body) * calc.sin(t * 1rad), -r * calc.cos(t * 1rad))
    })
    ((left, -r), (body, -r)) + arc + ((left, r),)
  } else {
    let tip = (w / 2, 0)
    let top = cubic((left, r), (left + 0.2 * w, r), (0.16 * w, 0.48 * r), tip)
    let bot = cubic(
      tip,
      (0.16 * w, -0.48 * r),
      (left + 0.2 * w, -r),
      (left, -r),
    )
    let back = cubic(
      (left, -r),
      (left + 0.26 * w, -0.52 * r),
      (left + 0.26 * w, 0.52 * r),
      (left, r),
    )
    top + bot.slice(1) + back.slice(1)
  }
}

#let xor-arc(w, h) = {
  let r = h / 2
  let x = -w / 2 - 0.08
  cubic((x, r), (x + 0.16, 0.55 * r), (x + 0.16, -0.55 * r), (x, -r), n: 12)
}

#let gate-glyph = (
  "and": $and$,
  "or": $or$,
  "xor": $xor$,
)

// Вентиль: pos --- центр, dir: "right" или "up".
#let gate(kind, pos, w: 1, h: 0.66, dir: "right", glyph: true) = {
  let angle = if dir == "up" { 90deg } else { 0deg }
  let outline = move-pts(rotate-pts(gate-outline(kind, w, h), angle), pos)
  draw.line(..outline, close: true, fill: panel-cool, stroke: 0.8pt + cool)

  if kind == "xor" {
    let extra = move-pts(rotate-pts(xor-arc(w, h), angle), pos)
    draw.line(..extra, stroke: 0.8pt + cool)
  }

  let bubble = kind in ("not", "nand", "nor")
  if bubble {
    let b = rotate-pts(((w / 2 + 0.06, 0),), angle).at(0)
    draw.circle(
      (pos.at(0) + b.at(0), pos.at(1) + b.at(1)),
      radius: 0.06,
      fill: panel-cool,
      stroke: 0.8pt + cool,
    )
  }

  if glyph and kind in ("and", "or", "xor") {
    draw.content(pos, text(size: 0.8em, fill: cool.darken(25%))[#gate-glyph.at(
      kind,
    )])
  }
}

#let gate-in(pos, w, h, off, dir: "right") = {
  let p = if dir == "up" { (-off, -w / 2) } else { (-w / 2, off) }
  (pos.at(0) + p.at(0), pos.at(1) + p.at(1))
}

#let gate-out(pos, w, dir: "right", negated: false) = {
  let d = if negated { 0.12 } else { 0 }
  if dir == "up" { (pos.at(0), pos.at(1) + w / 2 + d) } else {
    (pos.at(0) + w / 2 + d, pos.at(1))
  }
}

// Вход исключающего ИЛИ садится на вторую дугу, ИЛИ --- внутрь щита.
#let xor-in(pos, w, h, off, dir: "right") = {
  let p = if dir == "up" { (-off, -w / 2 - 0.08) } else { (-w / 2 - 0.08, off) }
  (pos.at(0) + p.at(0), pos.at(1) + p.at(1))
}

#let wire(pts, stroke: edge-plain, mark: none) = if mark == none {
  draw.line(..pts, stroke: stroke)
} else {
  draw.line(..pts, stroke: stroke, mark: mark)
}

#let arrow(stroke) = (end: "stealth", fill: cool)

#let jdot(pos) = draw.circle(pos, radius: 0.045, fill: ink)

#let port(pos, body, anchor: "east") = draw.content(
  pos,
  anchor: anchor,
  text(fill: ink)[#body],
)

// ── Обозначения вентилей ──
#let gate-gallery = canvas({
  let items = (
    ("and", $a and b$),
    ("or", $a or b$),
    ("xor", $a xor b$),
    ("not", $not a$),
  )
  for (i, (kind, formula)) in items.enumerate() {
    let pos = (i * 3.2, 0.5)
    gate(kind, pos, w: 1.2, h: 0.8)
    let out = gate-out(pos, 1.2, negated: kind == "not")
    let end = (out.at(0) + 0.42, out.at(1))
    wire((out, end))
    if kind == "not" {
      let pin = gate-in(pos, 1.2, 0.8, 0)
      wire(((pin.at(0) - 0.42, pin.at(1)), pin))
    } else {
      for off in (-0.2, 0.2) {
        let pin = gate-in(pos, 1.2, 0.8, off)
        wire(((pin.at(0) - 0.42, pin.at(1)), pin))
      }
    }
    draw.content((i * 3.2, -0.8), text(size: 1em, fill: ink)[#formula])
  }
})

// ── SLP: два XOR, значение u используется второй строкой ──
#let slp-example = canvas({
  let (w, h) = (0.95, 0.6)
  let off = 0.18
  let g1 = (0, 1.2)
  let g2 = (2.8, 1.2)
  gate("xor", g1, w: w, h: h)
  gate("xor", g2, w: w, h: h)

  for (label, y) in (($x_0$, g1.at(1) + off), ($x_1$, g1.at(1) - off)) {
    let pin = gate-in(g1, w, h, y - g1.at(1))
    let start = (pin.at(0) - 0.65, y)
    wire((start, pin))
    port((start.at(0) - 0.15, y), label)
  }

  let out1 = gate-out(g1, w)
  let ux = 1.2
  let uy = g2.at(1) + off
  wire((out1, (ux, out1.at(1)), (ux, uy), gate-in(g2, w, h, off)))
  port((0.75, 1.28), $u$, anchor: "south")

  let pin2 = gate-in(g2, w, h, -off)
  let x2 = (2.0, 0.55)
  wire((x2, (pin2.at(0), x2.at(1)), pin2))
  port((1.85, x2.at(1)), $x_2$)

  let out2 = gate-out(g2, w)
  wire((out2, (out2.at(0) + 0.65, out2.at(1))))
  port((out2.at(0) + 0.8, out2.at(1)), $v$, anchor: "west")
})

// ── Полусумматор: S = A xor B, C = A and B ──
#let half-adder = canvas({
  let (w, h) = (1.6, 0.8)
  let off = 0.24
  let xor-pos = (0, 1.05)
  let and-pos = (0, -0.35)
  let ya = xor-pos.at(1) + off
  let yb = xor-pos.at(1) - off
  let yat = and-pos.at(1) + off
  let yab = and-pos.at(1) - off

  gate("xor", xor-pos, w: w, h: h)
  gate("and", and-pos, w: w, h: h)

  // Вход A идёт в верхний вентиль и вниз к И; B --- с шунтом поверх вертикали A.
  wire(((-2.7, ya), (xor-in(xor-pos, w, h, off).at(0), ya)))
  wire(((-1.6, ya), (-1.6, yat), (gate-in(and-pos, w, h, off).at(0), yat)))
  draw.circle((-1.6, ya), radius: 0.045, fill: ink)

  wire(((-2.7, yb), (-1.69, yb)))
  draw.arc(
    (-1.6, yb),
    start: 0deg,
    stop: 180deg,
    radius: 0.09,
    stroke: edge-plain,
  )
  wire(((-1.51, yb), (xor-in(xor-pos, w, h, -off).at(0), yb)))
  wire(((-0.95, yb), (-0.95, yab), (gate-in(and-pos, w, h, -off).at(0), yab)))
  draw.circle((-0.95, yb), radius: 0.045, fill: ink)

  let out-x = gate-out(xor-pos, w)
  wire((out-x, (1.7, xor-pos.at(1))))
  let out-a = gate-out(and-pos, w)
  wire((out-a, (1.7, and-pos.at(1))))

  port((-2.85, ya), $A$)
  port((-2.85, yb), $B$)
  port((1.85, xor-pos.at(1)), $S$, anchor: "west")
  port((1.85, and-pos.at(1)), $C$, anchor: "west")
})

// ── Полный сумматор: сумма и перенос разведены по цветам ──
#let full-adder = canvas({
  let (w, h) = (1.2, 0.7)
  let off = 0.21
  let xor1 = (0, 1.6)
  let and1 = (0, 0.4)
  let xor2 = (2.4, 1.6)
  let and2 = (2.4, 0.4)
  let or-pos = (4.4, 0.4)

  let hline(y, x1, x2, stroke: edge-plain) = draw.line(
    (x1, y),
    (x2, y),
    stroke: stroke,
  )
  let vline(x, y1, y2, stroke: edge-plain) = draw.line(
    (x, y1),
    (x, y2),
    stroke: stroke,
  )

  // A и B расходятся к первому ярусу.
  hline(2.6, -2.7, -0.9)
  vline(-0.9, 2.6, 0.61)
  hline(1.81, -0.9, -0.6)
  hline(0.61, -0.9, -0.6)
  jdot((-0.9, 1.81))
  jdot((-0.9, 0.61))

  hline(1.2, -2.7, -1.3)
  vline(-1.3, 1.39, 0.19)
  hline(1.39, -1.3, -0.6)
  hline(0.19, -1.3, -0.6)

  // C_in идёт между ярусами; разрыв в вертикали отмечает пересечение с s1.
  vline(1.5, -0.9, 0.54)
  vline(1.5, 0.7, 1.39)
  hline(0.19, 1.5, 1.8)
  hline(1.39, 1.5, 1.8)
  jdot((1.5, 0.19))

  // Сумма: s1 = A xor B, затем S = s1 xor C_in.
  hline(1.6, 0.6, 1.4, stroke: edge-cool)
  vline(1.4, 0.61, 1.81, stroke: edge-cool)
  hline(1.81, 1.4, 1.8, stroke: edge-cool)
  hline(0.61, 1.4, 1.8, stroke: edge-cool)
  jdot((1.4, 1.6))

  // Перенос: c1 = A and B, c2 = s1 and C_in, C_out = c1 or c2.
  hline(0.4, 0.6, 0.9, stroke: edge-hot)
  vline(0.9, 0.4, -1.2, stroke: edge-hot)
  hline(-1.2, 0.9, 3.3, stroke: edge-hot)
  vline(3.3, -1.2, 0.19, stroke: edge-hot)
  hline(0.19, 3.3, 4.2, stroke: edge-hot)

  hline(0.4, 3.0, 3.5, stroke: edge-hot)
  vline(3.5, 0.4, 0.61, stroke: edge-hot)
  hline(0.61, 3.5, 4.2, stroke: edge-hot)

  hline(1.6, 3.0, 3.55, stroke: edge-cool)
  hline(0.4, 5.0, 5.55, stroke: edge-hot)

  gate("xor", xor1, w: w, h: h)
  gate("and", and1, w: w, h: h)
  gate("xor", xor2, w: w, h: h)
  gate("and", and2, w: w, h: h)
  gate("or", or-pos, w: w, h: h)

  port((-2.85, 2.6), $A$)
  port((-2.85, 1.2), $B$)
  port((1.62, -1.02), $C_"in"$, anchor: "west")
  port((3.7, 1.6), $S$, anchor: "west")
  port((5.68, 0.4), $C_"out"$, anchor: "west")
})

// ── Цепочка чётности: семь XOR подряд ──
#let parity-chain = canvas({
  let n = 7
  let step = 1.3
  let (w, h) = (0.8, 0.56)
  let off = 0.15
  let base = 0

  for i in range(n) {
    let pos = (i * step, base)
    gate("xor", pos, w: w, h: h)
    if i == 0 {
      for (off-y, label) in ((off, $x_0$), (-off, $x_1$)) {
        let pin = xor-in(pos, w, h, off-y)
        wire(((pin.at(0) - 0.85, pin.at(1)), pin))
        port((pin.at(0) - 0.98, pin.at(1)), label)
      }
    } else {
      let prev = ((i - 1) * step, base)
      let out = gate-out(prev, w)
      let pin = xor-in(pos, w, h, off)
      let corner = (pin.at(0) - 0.24, pin.at(1))
      wire((out, (corner.at(0), out.at(1)), corner, pin))
      let pin-low = xor-in(pos, w, h, -off)
      wire(((pin-low.at(0), pin-low.at(1) - 0.52), pin-low))
      port(
        (pin-low.at(0) + 0.08, pin-low.at(1) - 0.66),
        $x_#(i + 1)$,
        anchor: "north",
      )
    }
  }

  let last = ((n - 1) * step, base)
  let out = gate-out(last, w)
  wire((out, (out.at(0) + 0.5, out.at(1))))
  port((out.at(0) + 0.64, out.at(1)), $p$, anchor: "west")
})

// ── Дерево чётности: восемь листьев, три уровня ──
#let parity-tree = canvas({
  let (w, h) = (0.66, 0.46)
  let off = 0.12
  let dx = 0.52
  let dy = 0.8

  for i in range(8) {
    draw.circle((i * dx, 0), radius: 0.05, fill: cool)
    port((i * dx, -0.2), $x_#i$, anchor: "north")
  }

  let l1x = range(4).map(j => (2 * j + 0.5) * dx)
  let l2x = range(2).map(j => (l1x.at(2 * j) + l1x.at(2 * j + 1)) / 2)
  let l3x = (l2x.at(0) + l2x.at(1)) / 2

  for j in range(4) {
    let pos = (l1x.at(j), dy)
    gate("xor", pos, w: w, h: h, dir: "up")
    wire(((2 * j * dx, 0), xor-in(pos, w, h, off, dir: "up")))
    wire((((2 * j + 1) * dx, 0), xor-in(pos, w, h, -off, dir: "up")))
  }

  for j in range(2) {
    let pos = (l2x.at(j), 2 * dy)
    gate("xor", pos, w: w, h: h, dir: "up")
    wire(((l1x.at(2 * j), dy + w / 2), xor-in(pos, w, h, off, dir: "up")))
    wire(((l1x.at(2 * j + 1), dy + w / 2), xor-in(pos, w, h, -off, dir: "up")))
  }

  let root = (l3x, 3 * dy)
  gate("xor", root, w: w, h: h, dir: "up")
  wire(((l2x.at(0), 2 * dy + w / 2), xor-in(root, w, h, off, dir: "up")))
  wire(((l2x.at(1), 2 * dy + w / 2), xor-in(root, w, h, -off, dir: "up")))
  let top = gate-out(root, w, dir: "up")
  wire((top, (top.at(0), top.at(1) + 0.26)))
  port((top.at(0), top.at(1) + 0.38), $p$, anchor: "south")
})

// ── Дерево префикса: восемь листьев, три уровня слияния ──
#let prefix-tree-8 = canvas({
  let u = 1.15
  let xs = (1, 2, 3, 4, 5, 6, 7, 8)
  let ps = (1, 3, 6, 10, 15, 21, 28, 36)
  let levels = ((0.5, 2.5, 4.5, 6.5), (1.5, 5.5), (3.5,))
  let sums = ((3, 7, 11, 15), (10, 26), (36,))

  let node(x, y, value) = {
    draw.circle((x, y), radius: 0.3, fill: panel-cool, stroke: 0.8pt + cool)
    draw.content((x, y), text(size: 0.9em, fill: ink)[#value])
  }

  for (i, value) in xs.enumerate() {
    draw.circle(
      (i * u, 0),
      radius: 0.28,
      fill: panel-cool,
      stroke: 0.8pt + cool,
    )
    draw.content((i * u, 0), text(size: 0.9em, fill: ink)[#value])
    draw.content((i * u, -0.62), text(size: 0.9em, fill: green)[#ps.at(i)])
  }
  draw.content((-0.75, 0), anchor: "east", text(
    size: 0.9em,
    fill: ink-soft,
  )[$x_i$])
  draw.content((-0.75, -0.62), anchor: "east", text(
    size: 0.9em,
    fill: green,
  )[$p_i$])

  for (i, centers) in levels.enumerate() {
    let kids = if i == 0 { range(8) } else { levels.at(i - 1) }
    for (j, x) in centers.enumerate() {
      let y = (i + 1) * u
      draw.line(((kids.at(2 * j)) * u, i * u), (x * u, y), stroke: edge-plain)
      draw.line(
        ((kids.at(2 * j + 1)) * u, i * u),
        (x * u, y),
        stroke: edge-plain,
      )
      node(x * u, y, sums.at(i).at(j))
    }
  }
})

// ── Цепочка переноса: четыре полных сумматора ──
#let carry-chain = canvas({
  let step = 1.95
  let box-w = 1.5
  let box-h = 1.5

  for i in range(4) {
    let x = i * step
    draw.rect(
      (x - box-w / 2, box-h / 2),
      (x + box-w / 2, -box-h / 2),
      radius: 4pt,
      fill: panel-cool,
      stroke: 0.8pt + cool,
    )
    draw.content((x, 0), text(fill: cool.darken(20%), weight: "bold")[$"FA"$])

    // Биты разряда сверху.
    for (dx, label) in ((-0.32, $a_#i$), (0.32, $b_#i$)) {
      draw.line(
        (x + dx, box-h / 2 + 0.42),
        (x + dx, box-h / 2),
        stroke: edge-plain,
      )
      draw.content((x + dx, box-h / 2 + 0.58), text(fill: ink)[#label])
    }

    // Бит суммы снизу.
    draw.line(
      (x + 0.32, -box-h / 2),
      (x + 0.32, -box-h / 2 - 0.42),
      stroke: edge-plain,
    )
    draw.content((x + 0.32, -box-h / 2 - 0.58), text(fill: ink)[$s_#i$])
  }

  // Переносы между разрядами.
  for i in range(4) {
    let x = i * step
    let y = 0.32
    if i == 0 {
      draw.line(
        (x - box-w / 2 - 0.7, y),
        (x - box-w / 2, y),
        stroke: edge-hot,
        mark: arrow(edge-hot),
      )
      draw.content((x - box-w / 2 - 0.85, y), anchor: "east", text(
        fill: ink,
      )[$c_0$])
    }
    if i < 3 {
      draw.line(
        (x + box-w / 2, y),
        ((i + 1) * step - box-w / 2, y),
        stroke: edge-hot,
        mark: arrow(edge-hot),
      )
    } else {
      draw.line(
        (x + box-w / 2, y),
        (x + box-w / 2 + 0.7, y),
        stroke: edge-hot,
        mark: arrow(edge-hot),
      )
      draw.content((x + box-w / 2 + 0.85, y), anchor: "west", text(
        fill: ink,
      )[$c_4$])
    }
  }
})

// ── Мажоритарный элемент: три входа, один выход ──
#let majority-gate = canvas({
  let (w, h) = (1.5, 2)
  draw.rect(
    (-w / 2, h / 2),
    (w / 2, -h / 2),
    radius: 0.12,
    fill: panel-cool,
    stroke: 0.8pt + cool,
  )
  draw.content((0, 0), text(fill: cool.darken(20%))[$M$])

  for (label, y) in (($x$, 0.7), ($y$, 0), ($z$, -0.7)) {
    draw.line((-2.0, y), (-w / 2, y), stroke: edge-plain)
    draw.content((-2.15, y), anchor: "east", text(fill: ink)[#label])
  }

  draw.line(
    (w / 2, 0),
    (w / 2 + 0.7, 0),
    stroke: 2pt + cool,
  )
  draw.content((w / 2 + 0.85, 0), anchor: "west", text(fill: ink)[$M(x, y, z)$])
})
