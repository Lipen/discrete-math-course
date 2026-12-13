// Логические схемы: вентили, сумматоры, деревья переноса и префикса.
#import "@preview/cetz:0.5.2": canvas, draw
#import "@preview/fletcher:0.5.8": diagram, edge, node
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
  if dir == "up" {
    (pos.at(0), pos.at(1) + w / 2 + d)
  } else {
    (pos.at(0) + w / 2 + d, pos.at(1))
  }
}

// Узел XOR для сетей чётности: круг с глифом, без геометрии вентиля.
#let xor-node(pos, r: 0.3) = {
  draw.circle(pos, radius: r, fill: panel-cool, stroke: 0.8pt + cool)
  draw.content(pos, text(size: 1em, fill: cool.darken(25%))[$xor$])
}

#let xor-node-in(pos, r, off, dir: "right") = {
  let d = calc.sqrt(r * r - off * off)
  if dir == "up" {
    (pos.at(0) + off, pos.at(1) - d)
  } else {
    (pos.at(0) - d, pos.at(1) + off)
  }
}

#let xor-node-out(pos, r, dir: "right") = if dir == "up" {
  (pos.at(0), pos.at(1) + r)
} else {
  (pos.at(0) + r, pos.at(1))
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
  plate(text(fill: ink)[#body]),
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

// ── Одна функция в двух базисах ──
#let basis-example = canvas({
  let left = (-3.0, 0)
  gate("and", left, w: 1.6, h: 1.6)
  for (i, y) in (0.6, 0.2, -0.2, -0.6).enumerate() {
    let pin = (left.at(0) - 0.8, left.at(1) + y)
    let start = (pin.at(0) - 0.65, pin.at(1))
    wire((start, pin))
    port((start.at(0) - 0.15, pin.at(1)), $x_#(i + 1)$)
  }
  let outl = (left.at(0) + 0.8, left.at(1))
  wire((outl, (outl.at(0) + 0.65, outl.at(1))))
  port((outl.at(0) + 0.8, outl.at(1)), $y$, anchor: "west")
  draw.content((left.at(0), -1.45), text(
    size: 1em,
    fill: ink,
  )[AND на 4 входа])
  draw.content((left.at(0), -1.8), text(
    size: 1em,
    fill: ink,
  )[размер 1, глубина 1])

  let g1 = (0.8, 0.9)
  let g2 = (0.8, -0.9)
  let g3 = (3.0, 0)
  gate("and", g1, w: 0.9, h: 0.6)
  gate("and", g2, w: 0.9, h: 0.6)
  gate("and", g3, w: 0.9, h: 0.6)

  for (gp, labels) in ((g1, ($x_1$, $x_2$)), (g2, ($x_3$, $x_4$))) {
    for (label, y) in (
      (labels.at(0), gp.at(1) + 0.2),
      (labels.at(1), gp.at(1) - 0.2),
    ) {
      let pin = gate-in(gp, 0.9, 0.6, y - gp.at(1))
      let start = (pin.at(0) - 0.65, pin.at(1))
      wire((start, pin))
      port((start.at(0) - 0.15, pin.at(1)), label)
    }
  }

  let a = gate-out(g1, 0.9)
  wire((a, (2.2, a.at(1)), (2.2, 0.2), gate-in(g3, 0.9, 0.6, 0.2)))
  let b = gate-out(g2, 0.9)
  wire((b, (2.2, b.at(1)), (2.2, -0.2), gate-in(g3, 0.9, 0.6, -0.2)))
  let out = gate-out(g3, 0.9)
  wire((out, (out.at(0) + 0.65, out.at(1))))
  port((out.at(0) + 0.8, out.at(1)), $y$, anchor: "west")

  draw.content((2.0, -1.6), text(size: 1em, fill: ink)[AND на 2 входа])
  draw.content((2.0, -1.95), text(
    size: 1em,
    fill: ink,
  )[размер 3, глубина 2])
})

// ── Вентиль с именованными входами и выходом ──
#let named-gate(
  kind,
  pos,
  ins,
  out,
  w: 1.2,
  h: 0.7,
  out-stroke: edge-plain,
) = {
  gate(kind, pos, w: w, h: h)
  for (i, item) in ins.enumerate() {
    let (label, stroke) = item
    let off = if i == 0 { 0.2 } else { -0.2 }
    let pin = gate-in(pos, w, h, off)
    let start = (pin.at(0) - 0.55, pin.at(1))
    wire((start, pin), stroke: stroke)
    draw.content((start.at(0) - 0.12, pin.at(1)), anchor: "east", text(
      fill: ink,
    )[#label])
  }
  let out-pt = gate-out(pos, w)
  let end = (out-pt.at(0) + 0.55, out-pt.at(1))
  wire((out-pt, end), stroke: out-stroke)
  draw.content((end.at(0) + 0.12, out-pt.at(1)), anchor: "west", text(
    fill: ink,
  )[#out])
}

#let half-adder = canvas({
  let (w, h) = (1.45, 0.8)
  named-gate(
    "xor",
    (0, 1.0),
    (($A$, edge-plain), ($B$, edge-plain)),
    $S$,
    w: w,
    h: h,
    out-stroke: edge-cool,
  )
  named-gate(
    "and",
    (0, -0.8),
    (($A$, edge-plain), ($B$, edge-plain)),
    $C$,
    w: w,
    h: h,
    out-stroke: edge-hot,
  )
})

// ── Полный сумматор: сумма и перенос разведены по цветам ──
#let full-adder = canvas({
  let (w, h) = (1.2, 0.7)
  named-gate(
    "xor",
    (0, 2.0),
    (($A$, edge-plain), ($B$, edge-plain)),
    $u$,
    w: w,
    h: h,
    out-stroke: edge-cool,
  )
  named-gate(
    "and",
    (0, 0.25),
    (($A$, edge-plain), ($B$, edge-plain)),
    $c_1$,
    w: w,
    h: h,
    out-stroke: edge-hot,
  )
  named-gate(
    "xor",
    (4.3, 2.0),
    (($u$, edge-cool), ($C_"in"$, edge-plain)),
    $S$,
    w: w,
    h: h,
    out-stroke: edge-cool,
  )
  named-gate(
    "and",
    (4.3, 0.25),
    (($u$, edge-cool), ($C_"in"$, edge-plain)),
    $c_2$,
    w: w,
    h: h,
    out-stroke: edge-hot,
  )
  named-gate(
    "or",
    (8.4, 0.25),
    (($c_1$, edge-hot), ($c_2$, edge-hot)),
    $C_"out"$,
    w: w,
    h: h,
    out-stroke: edge-hot,
  )

  let group(from, to, label) = {
    draw.rect(
      from,
      to,
      radius: 0.12,
      fill: none,
      stroke: (paint: ink-soft, thickness: 0.6pt, dash: "dashed"),
    )
    draw.content(
      ((from.at(0) + to.at(0)) / 2, to.at(1) + 0.16),
      text(size: 0.68em, fill: ink-soft)[#label],
    )
  }

  group((-0.8, -0.15), (0.8, 2.55), [1-й полусумматор])
  group((3.5, -0.15), (5.1, 2.55), [2-й полусумматор])
  group((7.7, -0.15), (9.1, 0.65), [OR])
})

// ── Цепочка чётности: семь XOR подряд ──
#let parity-chain = canvas({
  let n = 7
  let step = 1.25
  let r = 0.28
  let off = 0.13
  let base = 0

  for i in range(n) {
    let pos = (i * step, base)
    xor-node(pos, r: r)
    if i == 0 {
      for (dy, label) in ((0.18, $x_0$), (-0.18, $x_1$)) {
        let pin = xor-node-in(pos, r, dy)
        wire(((pin.at(0) - 0.85, pin.at(1)), pin))
        port((pin.at(0) - 0.98, pin.at(1)), label)
      }
    } else {
      let prev = ((i - 1) * step, base)
      let out = xor-node-out(prev, r)
      let pin = xor-node-in(pos, r, off)
      let corner = (pin.at(0) - 0.26, out.at(1))
      wire((out, (corner.at(0), out.at(1)), corner, pin))
      let pin-low = xor-node-in(pos, r, -off)
      wire(((pin-low.at(0), pin-low.at(1) - 0.52), pin-low))
      port(
        (pin-low.at(0) + 0.08, pin-low.at(1) - 0.66),
        $x_#(i + 1)$,
        anchor: "north",
      )
    }
  }

  let last = ((n - 1) * step, base)
  let out = xor-node-out(last, r)
  wire((out, (out.at(0) + 0.5, out.at(1))))
  port((out.at(0) + 0.64, out.at(1)), $p$, anchor: "west")
})

// ── Дерево чётности: восемь листьев, три уровня ──
#let parity-tree = canvas({
  let r = 0.3
  let off = 0.13
  let dx = 0.58
  let dy = 0.92
  let branch(from, to, bus) = wire((
    from,
    (from.at(0), bus),
    (to.at(0), bus),
    to,
  ))

  for i in range(8) {
    draw.circle((i * dx, 0), radius: 0.05, fill: cool)
    port((i * dx, -0.24), $x_#i$, anchor: "north")
  }

  let l1x = range(4).map(j => (2 * j + 0.5) * dx)
  let l2x = range(2).map(j => (l1x.at(2 * j) + l1x.at(2 * j + 1)) / 2)
  let l3x = (l2x.at(0) + l2x.at(1)) / 2

  for j in range(4) {
    let pos = (l1x.at(j), dy)
    xor-node(pos, r: r)
    branch(
      (2 * j * dx, 0),
      xor-node-in(pos, r, off, dir: "up"),
      pos.at(1) - r - 0.18,
    )
    branch(
      ((2 * j + 1) * dx, 0),
      xor-node-in(pos, r, -off, dir: "up"),
      pos.at(1) - r - 0.18,
    )
  }

  for j in range(2) {
    let pos = (l2x.at(j), 2 * dy)
    xor-node(pos, r: r)
    branch(
      (l1x.at(2 * j), dy + r),
      xor-node-in(pos, r, off, dir: "up"),
      pos.at(1) - r - 0.18,
    )
    branch(
      (l1x.at(2 * j + 1), dy + r),
      xor-node-in(pos, r, -off, dir: "up"),
      pos.at(1) - r - 0.18,
    )
  }

  let root = (l3x, 3 * dy)
  xor-node(root, r: r)
  branch(
    (l2x.at(0), 2 * dy + r),
    xor-node-in(root, r, off, dir: "up"),
    root.at(1) - r - 0.18,
  )
  branch(
    (l2x.at(1), 2 * dy + r),
    xor-node-in(root, r, -off, dir: "up"),
    root.at(1) - r - 0.18,
  )
  let top = xor-node-out(root, r, dir: "up")
  wire((top, (top.at(0), top.at(1) + 0.26)))
  port((top.at(0), top.at(1) + 0.4), $p$, anchor: "south")
})

// ── Дерево префикса: восемь листьев, три уровня слияния ──
#let prefix-tree-8 = diagram(
  node-stroke: (paint: cool, thickness: 0.8pt),
  node-fill: panel-cool,
  spacing: 1.3em,
  {
    let xs = (1, 2, 3, 4, 5, 6, 7, 8)
    let ps = (1, 3, 6, 10, 15, 21, 28, 36)
    let levels = ((0.5, 2.5, 4.5, 6.5), (1.5, 5.5), (3.5,))
    let sums = ((3, 7, 11, 15), (10, 26), (36,))
    let lname(i) = label("leaf-" + str(i))
    let nname(level, i) = label("node-" + str(level) + "-" + str(i))

    for (i, value) in xs.enumerate() {
      node(
        (i, 3),
        text(0.75em, fill: ink)[#value],
        name: lname(i),
        shape: circle,
        width: 1.0em,
        height: 1.0em,
      )
      node(
        (i, 3.7),
        text(0.75em, fill: green)[#ps.at(i)],
        stroke: none,
        fill: none,
      )
    }
    node(
      (-0.8, 3),
      text(0.75em, fill: ink-soft)[$x_i$],
      stroke: none,
      fill: none,
    )
    node(
      (-0.8, 3.7),
      text(0.75em, fill: green)[$q_i$],
      stroke: none,
      fill: none,
    )

    for (level, centers) in levels.enumerate() {
      for (i, x) in centers.enumerate() {
        let y = 2 - level
        node(
          (x, y),
          text(0.75em, fill: ink)[#sums.at(level).at(i)],
          name: nname(level, i),
          shape: circle,
          width: 1.1em,
          height: 1.1em,
        )
      }
    }

    for (i, x) in levels.at(0).enumerate() {
      edge(nname(0, i), lname(2 * i), stroke: edge-plain)
      edge(nname(0, i), lname(2 * i + 1), stroke: edge-plain)
    }
    for (i, x) in levels.at(1).enumerate() {
      edge(nname(1, i), nname(0, 2 * i), stroke: edge-plain)
      edge(nname(1, i), nname(0, 2 * i + 1), stroke: edge-plain)
    }
    edge(nname(2, 0), nname(1, 0), stroke: edge-plain)
    edge(nname(2, 0), nname(1, 1), stroke: edge-plain)
  },
)
// ── Глубина цепочки: длинный путь переноса ──
#let chain-depth = canvas({
  let n = 8
  let step = 1.55

  for i in range(n) {
    let x = i * step
    draw.rect(
      (x - 0.55, 0.35),
      (x + 0.55, -0.35),
      radius: 4pt,
      fill: panel-cool,
      stroke: 0.8pt + cool,
    )
    draw.content((x, 0), text(size: 0.8em, fill: ink)[FA])
  }

  let end = (n - 1) * step
  draw.line((-0.6, 0.55), (end + 0.6, 0.55), stroke: edge-hot, mark: (
    end: "stealth",
    fill: warm,
  ))
  draw.content((-0.75, 0.55), anchor: "east", text(fill: ink)[$c_0$])
  draw.content((end + 0.75, 0.55), anchor: "west", text(fill: ink)[$c_64$])
  draw.content((end / 2, 0.85), text(
    size: 1.2em,
    fill: warm,
    weight: "bold",
  )[129 задержек])

  draw.line((0, -0.7), (end, -0.7), stroke: edge-thin)
  draw.line((0, -0.7), (0, -0.85), stroke: edge-thin)
  draw.line((end, -0.7), (end, -0.85), stroke: edge-thin)
  draw.content((end / 2, -1.05), text(fill: ink)[64 разряда])
})

// ── Разрыв нижней и верхней оценок ──
#let gap-axis = canvas({
  draw.line((0, 0), (10, 0), stroke: edge-plain, mark: (end: "stealth"))
  draw.line((2.5, -0.4), (2.5, 0.4), stroke: edge-hot)
  draw.line((7.5, -0.4), (7.5, 0.4), stroke: edge-cool)
  draw.rect(
    (2.5, -0.3),
    (7.5, 0.3),
    fill: warm.transparentize(88%),
    stroke: none,
  )
  draw.content((2.5, 0.8), text(fill: warm)[$3 n$])
  draw.content((7.5, 0.8), text(fill: cool)[$2^n \/ n$])
  draw.content((5, 0.8), text(fill: ink-soft)[открытая задача])
  draw.content((5, -0.7), text(fill: ink-soft)[не в масштабе])
})

// ── Проекция модели: митер AND и XOR ──
#let projection-circuit = canvas({
  let w = 0.9
  let h = 0.62
  let and-pos = (0, 2.1)
  let xor-pos = (0, -0.3)
  let out-pos = (3.5, 0.9)

  gate("and", and-pos, w: w, h: h)
  gate("xor", xor-pos, w: w, h: h)
  gate("xor", out-pos, w: w, h: h)

  draw.line((-2.4, 2.3), (-1.5, 2.3), stroke: edge-plain)
  draw.line((-1.5, 2.3), (-0.45, 2.3), stroke: edge-plain)
  draw.line((-1.5, 2.3), (-1.5, -0.1), (-0.45, -0.1), stroke: edge-plain)
  draw.line((-2.4, -0.5), (-2.1, -0.5), stroke: edge-plain)
  draw.line((-2.1, -0.5), (-0.45, -0.5), stroke: edge-plain)
  draw.line((-2.1, -0.5), (-2.1, 1.9), (-0.45, 1.9), stroke: edge-plain)

  draw.content((-2.55, 2.3), anchor: "east", plate($x = 1$))
  draw.content((-2.55, -0.5), anchor: "east", plate($y = 1$))

  draw.line(
    (0.45, 2.1),
    (2.2, 2.1),
    (2.2, 1.1),
    (3.05, 1.1),
    stroke: edge-plain,
  )
  draw.line(
    (0.45, -0.3),
    (2.2, -0.3),
    (2.2, 0.7),
    (3.05, 0.7),
    stroke: edge-plain,
  )
  draw.content((1.25, 2.28), plate(text(fill: cool)[$z_1 = 1$]))
  draw.content((1.25, -0.12), plate(text(fill: cool)[$z_2 = 0$]))

  draw.line((3.95, 0.9), (4.8, 0.9), stroke: edge-plain)
  draw.content((4.95, 0.9), anchor: "west", plate(text(fill: warm)[$m = 1$]))
})

// ── Цепочка переноса: четыре полных сумматора ──
#let carry-chain = canvas({
  let step = 2.7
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
      draw.content((x + dx, box-h / 2 + 0.58), plate(text(fill: ink)[#label]))
    }

    // Бит суммы снизу.
    draw.line(
      (x + 0.32, -box-h / 2),
      (x + 0.32, -box-h / 2 - 0.42),
      stroke: edge-plain,
    )
    draw.content((x + 0.32, -box-h / 2 - 0.58), plate(text(fill: ink)[$s_#i$]))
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
      draw.content((x - box-w / 2 - 0.85, y), anchor: "east", plate($c_0$))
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
      draw.content((x + box-w / 2 + 0.85, y), anchor: "west", plate($c_4$))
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
