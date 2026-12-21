// Коды и сжатие: деревья, шары Хэмминга, интерливинг, решётка Витерби и родственные схемы.
#import "@preview/cetz:0.5.2": canvas, draw
#import "style.typ": *

// Типографика диаграмм: кегль не ниже 11pt, геометрия на простых долях.
#let d-label = 11pt
#let d-node = 12pt
#let d-title = 14pt

#let d-stroke(tone: ink, width: 1pt, dash: none) = if dash == none {
  (paint: tone, thickness: width, cap: "round")
} else {
  (paint: tone, thickness: width, cap: "round", dash: dash)
}

#let d-text(
  pos,
  body,
  size: d-label,
  tone: ink,
  anchor: none,
  weight: "regular",
) = {
  let content = text(size: size, fill: tone, weight: weight)[#body]
  if anchor == none {
    draw.content(pos, content)
  } else {
    draw.content(pos, content, anchor: anchor)
  }
}

#let d-circle(
  center,
  radius,
  body: none,
  tone: cool,
  fill: panel-cool,
  size: d-node,
  stroke-width: 1.2pt,
) = {
  draw.circle(center, radius: radius, fill: fill, stroke: stroke-width + tone)
  if body != none {
    draw.content(center, text(size: size, fill: ink)[#body])
  }
}

#let d-pill(
  center,
  w,
  h,
  body: none,
  tone: cool,
  fill: panel-cool,
  radius: 0.15,
  size: d-node,
  stroke-width: 1.2pt,
) = {
  let (x, y) = center
  draw.rect(
    (x - w / 2, y - h / 2),
    (x + w / 2, y + h / 2),
    radius: radius,
    fill: fill,
    stroke: stroke-width + tone,
  )
  if body != none {
    draw.content(center, text(size: size, fill: ink)[#body])
  }
}

#let d-line(a, b, tone: ink, width: 1pt, dash: none) = draw.line(
  a,
  b,
  stroke: d-stroke(tone: tone, width: width, dash: dash),
)

#let d-arrow(a, b, tone: ink, width: 1.2pt, dash: none) = draw.line(
  a,
  b,
  stroke: d-stroke(tone: tone, width: width, dash: dash),
  mark: (end: "stealth", fill: tone),
)

// ── Дерево Хаффмана ──
#let huffman-tree = canvas({
  let root = (0, 0)
  let a = (-2, -1)
  let r1 = (1, -1)
  let b = (-0.5, -2)
  let r2 = (1.5, -2)
  let c = (0.5, -3)
  let r3 = (2, -3)
  let d = (1.5, -4)
  let e = (2.5, -4)

  let edges = (
    (root, a, $0$, -1, true),
    (root, r1, $1$, 1, false),
    (r1, b, $0$, -1, false),
    (r1, r2, $1$, 1, false),
    (r2, c, $0$, -1, false),
    (r2, r3, $1$, 1, false),
    (r3, d, $0$, -1, false),
    (r3, e, $1$, 1, false),
  )
  for (from, to, bit, side, hot) in edges {
    d-line(
      from,
      to,
      tone: if hot { warm } else { ink-soft },
      width: if hot { 2.4pt } else { 1pt },
    )
    let mx = (from.at(0) + to.at(0)) / 2
    let my = (from.at(1) + to.at(1)) / 2
    d-text(
      (mx + side * 0.2, my + 0.15),
      bit,
      size: d-node,
      tone: if hot { warm } else { ink },
    )
  }

  let inner = (
    (root, $1.0$),
    (r1, $0.60$),
    (r2, $0.35$),
    (r3, $0.15$),
  )
  for (pos, weight) in inner {
    d-pill(
      pos,
      1.0,
      0.5,
      body: weight,
      tone: cool,
      fill: panel-cool,
      size: d-node,
    )
  }

  let leaves = (
    (a, $A$, $0.40$, true),
    (b, $B$, $0.25$, false),
    (c, $C$, $0.20$, false),
    (d, $D$, $0.10$, false),
    (e, $E$, $0.05$, false),
  )
  for (pos, letter, weight, hot) in leaves {
    d-pill(
      pos,
      0.8,
      0.5,
      body: letter,
      tone: if hot { warm } else { cool },
      fill: if hot { panel-warm } else { panel-cool },
      size: d-node,
    )
    d-text((pos.at(0), pos.at(1) - 0.55), weight, size: d-node, tone: ink-soft)
  }
})

// ── Деревья кодов: слово в листе против слова во внутренней вершине ──
#let prefix-trees = canvas({
  let box(pos, body, tone: cool) = d-pill(
    pos,
    1.2,
    0.5,
    body: body,
    tone: tone,
    fill: panel-cool,
    radius: 0.15,
    size: d-label,
  )
  let root(pos) = draw.circle(pos, radius: 0.1, fill: ink)
  let edge(from, to, bit, offset) = {
    d-line(from, to, tone: edge-plain.paint, width: 1pt)
    let mx = (from.at(0) + to.at(0)) / 2 + offset.at(0)
    let my = (from.at(1) + to.at(1)) / 2 + offset.at(1)
    d-text((mx, my), bit, size: d-node, tone: ink)
  }

  let root1 = (0, 0)
  let a1 = (-1.25, -1)
  let c1 = (1.25, -1)
  let b1 = (-1.25, -2)
  edge(root1, a1, $0$, (-0.15, 0.2))
  edge(root1, c1, $1$, (0.15, 0.2))
  edge(a1, b1, $1$, (0.2, 0))
  root(root1)
  box(a1, $A = 0$, tone: warm)
  box(b1, $B = 01$, tone: warm)
  box(c1, $C = 1$, tone: warm)
  d-text((0, -2.8), "не префиксный", size: d-label, tone: warm, weight: "bold")

  let root2 = (4.5, 0)
  let a2 = (3.25, -1)
  let inr = (5.75, -1)
  let b2 = (5, -2)
  let c2 = (6.5, -2)
  edge(root2, a2, $0$, (-0.15, 0.2))
  edge(root2, inr, $1$, (0.15, 0.2))
  edge(inr, b2, $0$, (-0.15, 0.2))
  edge(inr, c2, $1$, (0.15, 0.2))
  root(root2)
  box(a2, $A = 0$)
  box(b2, $B = 10$)
  box(c2, $C = 11$)
  d-text((4.5, -2.8), "префиксный", size: d-label, tone: green, weight: "bold")
})

// ── Крафт: длины как доли единичного отрезка ──
#let kraft-intervals = canvas({
  let w = 8
  let bh = 0.5
  let y1 = 1.0
  let y2 = 0.0
  let seg(y, from, to, label, tone: cool, fill: panel-cool) = {
    let x0 = from * w
    let x1 = to * w
    draw.rect(
      (x0, y),
      (x1, y + bh),
      radius: 0.1,
      fill: fill,
      stroke: 1pt + tone,
    )
    d-text(((x0 + x1) / 2, y + bh / 2), label, size: d-node, tone: ink)
  }

  seg(y1, 0, 0.5, $A$)
  seg(y1, 0.5, 0.75, $B$)
  seg(y1, 0.75, 0.875, $C$)
  seg(y1, 0.875, 1, $D$)

  seg(y2, 0, 0.5, $A$)
  seg(y2, 0.5, 1, $B$)
  seg(y2, 1, 1.25, $C$, tone: warm, fill: panel-warm)

  d-text(
    (-0.25, y1 + bh / 2),
    [1, 2, 3, 3],
    size: d-label,
    tone: ink-soft,
    anchor: "east",
  )
  d-text(
    (-0.25, y2 + bh / 2),
    [1, 1, 2],
    size: d-label,
    tone: ink-soft,
    anchor: "east",
  )

  d-line((w, -0.25), (w, 1.75), tone: ink-soft, width: 1pt, dash: "dashed")
  d-text((w, 1.95), $1$, size: d-label, tone: ink-soft)
  d-line((0, -0.25), (w, -0.25), tone: ink-soft, width: 0.5pt)
  d-line((w / 2, -0.25), (w / 2, -0.35), tone: ink-soft, width: 0.5pt)
  d-line((w, -0.25), (w, -0.35), tone: ink-soft, width: 0.5pt)
  d-text((0, -0.55), $0$, size: d-label, tone: ink-soft)
  d-text((w / 2, -0.55), $1\/2$, size: d-label, tone: ink-soft)
  d-text((w, -0.55), $1$, size: d-label, tone: ink-soft)
  d-text((1.25 * w, -0.55), $1.25$, size: d-label, tone: warm)
})

// ── Шары Хэмминга ──
#let hamming-spheres = canvas({
  let r = 1
  let c1 = (1.5, 1.5)
  let c2 = (4.5, 1.5)
  let centers = ((c1, $c_1$), (c2, $c_2$))
  let dots = ((-0.5, 0.5), (0.5, 0.5), (-0.5, -0.5), (0.5, -0.5))

  for (center, label) in centers {
    draw.circle(center, radius: r, fill: panel-cool, stroke: 1.2pt + cool)
    for off in dots {
      draw.circle(
        (center.at(0) + off.at(0), center.at(1) + off.at(1)),
        radius: 0.1,
        fill: cool,
      )
    }
    draw.circle(center, radius: 0.15, fill: warm)
    d-text(
      (center.at(0), center.at(1) - r - 0.35),
      label,
      size: d-label,
      tone: ink,
    )
  }

  for p in ((-0.5, 2.5), (5.5, 2.5), (3, 2.75), (3, 0.25)) {
    draw.circle(p, radius: 0.1, fill: ink-soft)
  }

  d-line(c1, c2, tone: ink-soft, width: 1pt, dash: "dashed")
  d-text((3, 1.75), $d$, size: d-node, tone: ink)

  d-arrow(c1, (1.5, 2.5), tone: ink, width: 1pt)
  d-text((1.75, 2.25), $t$, size: d-node, tone: ink)

  let rp = (0.75, 1.5)
  d-line(rp, c1, tone: ink-soft, width: 1pt, dash: "dotted")
  draw.circle(rp, radius: 0.1, fill: none, stroke: 1.2pt + ink)
  d-text((0.5, 1.75), $r$, size: d-node, tone: ink)
})

// ── Проверки чётности Хэмминга ──
#let hamming-groups = canvas({
  let xs = (0, 1, 2, 3, 4, 5, 6)
  let py = 3.5
  let rows = (3, 2.5, 2, 1.5)
  let row-names = ($d_1$, $d_2$, $d_3$, $d_4$)

  for (i, y) in rows.enumerate() {
    d-line((-0.5, y), (6.5, y), tone: ink-soft, width: 0.5pt)
    d-text((-0.75, y), row-names.at(i), size: d-node, tone: ink, anchor: "east")
  }

  let parity(x, label, num, tone, covers) = {
    d-pill(
      (x, py),
      0.7,
      0.5,
      body: label,
      tone: tone,
      fill: panel-cool,
      size: d-node,
    )
    d-text((x, py + 0.55), num, size: d-label, tone: ink-soft)
    d-line(
      (x, py - 0.25),
      (x, rows.at(covers.last())),
      tone: tone,
      width: 1.5pt,
    )
    for j in covers {
      draw.circle((x, rows.at(j)), radius: 0.1, fill: tone)
    }
  }
  let databit(x, label, num, row) = {
    d-pill(
      (x, py),
      0.7,
      0.5,
      body: label,
      tone: ink,
      fill: panel-cool,
      size: d-node,
    )
    d-text((x, py + 0.55), num, size: d-label, tone: ink-soft)
    d-line((x, py - 0.25), (x, rows.at(row)), tone: ink-soft, width: 0.5pt)
    draw.circle((x, rows.at(row)), radius: 0.1, fill: ink-soft)
  }

  parity(xs.at(0), $p_1$, [1], cool, (0, 1, 3))
  parity(xs.at(1), $p_2$, [2], green, (0, 2, 3))
  databit(xs.at(2), $d_1$, [3], 0)
  parity(xs.at(3), $p_4$, [4], violet, (1, 2, 3))
  databit(xs.at(4), $d_2$, [5], 1)
  databit(xs.at(5), $d_3$, [6], 2)
  databit(xs.at(6), $d_4$, [7], 3)
})

// ── Круги проверок Хэмминга ──
#let hamming-venn(ext: false) = canvas({
  let r = 1.25
  let a = (-0.75, 0.5)
  let b = (0.75, 0.5)
  let c = (0, -0.75)

  for (center, tone) in ((a, cool), (b, warm), (c, green)) {
    draw.circle(
      center,
      radius: r,
      fill: tone.transparentize(78%),
      stroke: 1.2pt + tone,
    )
  }

  d-text((-1.5, 0.5), $p_1$, size: d-node, tone: cool, weight: "bold")
  d-text((1.5, 0.5), $p_2$, size: d-node, tone: warm, weight: "bold")
  d-text((0, -1.5), $p_4$, size: d-node, tone: green, weight: "bold")
  d-text((0, 1), $d_1$, size: d-label, tone: ink)
  d-text((-0.7, -0.4), $d_2$, size: d-label, tone: ink)
  d-text((0.7, -0.4), $d_3$, size: d-label, tone: ink)
  d-text((0, 0.1), $d_4$, size: d-label, tone: ink)

  if ext {
    draw.rect(
      (-2.25, 2),
      (2.25, -2.25),
      radius: 0.25,
      stroke: d-stroke(tone: violet, width: 1.2pt, dash: "dashed"),
    )
    d-text((1.75, -1.9), $p_8$, size: d-label, tone: violet)
  }
})

// ── Пропускная способность двоичного симметричного канала ──
#let capacity-curve = canvas({
  let sx = 8
  let sy = 3
  let hb(p) = if p <= 0 or p >= 1 {
    0
  } else {
    -p * calc.log(p, base: 2) - (1 - p) * calc.log(1 - p, base: 2)
  }
  let pt(p) = (sx * p, sy * (1 - hb(p)))
  let pts = range(0, 51).map(i => pt(i * 0.01))

  d-arrow((0, 0), (sx * 0.5 + 0.5, 0), tone: ink, width: 1pt)
  d-arrow((0, 0), (0, sy + 0.5), tone: ink, width: 1pt)
  draw.line(..pts, stroke: (paint: cool, thickness: 2pt, cap: "round"))

  for p in (0, 0.25, 0.5) {
    d-line((sx * p, 0), (sx * p, -0.15), tone: ink-soft, width: 0.5pt)
    d-text((sx * p, -0.4), [#p], size: d-label, tone: ink-soft)
  }
  for c in (0, 0.5, 1) {
    d-line((0, sy * c), (-0.15, sy * c), tone: ink-soft, width: 0.5pt)
    d-text((-0.4, sy * c), [#c], size: d-label, tone: ink-soft, anchor: "east")
  }
  d-text((sx * 0.25, -0.85), $p$, size: d-node, tone: ink)
  d-text((-0.9, sy * 0.5), $C$, size: d-node, tone: ink, anchor: "east")

  let p0 = 0.1
  let c0 = 1 - hb(p0)
  d-line(
    (sx * p0, 0),
    (sx * p0, sy * c0),
    tone: ink-soft,
    width: 1pt,
    dash: "dashed",
  )
  d-line(
    (0, sy * c0),
    (sx * p0, sy * c0),
    tone: ink-soft,
    width: 1pt,
    dash: "dashed",
  )
  draw.circle((sx * p0, sy * c0), radius: 0.1, fill: warm)
  d-text(
    (sx * p0 + 1.25, sy * c0 + 0.5),
    $C(0.1) approx 0.53$,
    size: d-label,
    tone: ink,
  )
})

// ── Систематическая форма: блоки порождающей и проверочной матриц ──
#let systematic-blocks = canvas({
  let wk = 2
  let wp = 3
  let h = 1
  let yG = 1.5
  let yH = 0
  let x0 = 0
  let block(l, r, y, label, tone, fill) = {
    draw.rect(
      (l, y),
      (r, y + h),
      radius: 0.2,
      fill: fill,
      stroke: 1.2pt + tone,
    )
    d-text(((l + r) / 2, y + h / 2), label, size: 18pt, tone: ink)
  }

  d-text(
    (x0 - 0.25, yG + h / 2),
    [$G =$],
    size: 18pt,
    tone: ink,
    anchor: "east",
  )
  block(x0, x0 + wk, yG, [$I_k$], cool, panel-cool)
  block(x0 + wk, x0 + wk + wp, yG, [$P$], warm, panel-warm)

  d-text(
    (x0 - 0.25, yH + h / 2),
    [$H =$],
    size: 18pt,
    tone: ink,
    anchor: "east",
  )
  block(x0, x0 + wk, yH, [$P^T$], warm, panel-warm)
  block(x0 + wk, x0 + wk + wp, yH, [$I_(n-k)$], cool, panel-cool)

  d-text((x0 + wk / 2, yG + h + 0.3), [$k$], size: d-title, tone: ink-soft)
  d-text(
    (x0 + wk + wp / 2, yG + h + 0.3),
    [$n-k$],
    size: d-title,
    tone: ink-soft,
  )
})

// ── Перемежение: пакет из четырёх символов расходуется по четырём словам ──
#let interleave-grid = canvas({
  let s = 0.5
  let gap = 0.1
  let pitch = s + gap
  let rows = 4
  let cols = 6
  let gw = (cols - 1) * pitch + s
  let gh = (rows - 1) * pitch + s
  let y0 = 0.75
  let left-x = 0.75
  let right-x = left-x + gw + 4

  let draw-grid(x0, is-hot) = {
    for r in range(rows) {
      let y = y0 + (rows - 1 - r) * pitch
      for c in range(cols) {
        let x = x0 + c * pitch
        let hot = is-hot(c, r)
        draw.rect(
          (x, y),
          (x + s, y + s),
          radius: 0.1,
          fill: if hot { panel-warm } else { panel-cool },
          stroke: if hot { 1.2pt + warm } else { 0.8pt + cool.lighten(55%) },
        )
        if hot {
          d-line(
            (x + 0.1, y + 0.1),
            (x + s - 0.1, y + s - 0.1),
            tone: warm,
            width: 1.2pt,
          )
          d-line(
            (x + 0.1, y + s - 0.1),
            (x + s - 0.1, y + 0.1),
            tone: warm,
            width: 1.2pt,
          )
        }
      }
      d-text(
        (x0 - 0.25, y + s / 2),
        [#("C" + str(r + 1))],
        size: d-label,
        tone: ink,
        anchor: "east",
      )
    }
    for c in range(cols) {
      d-text(
        (x0 + c * pitch + s / 2, y0 + gh + 0.3),
        [#(c + 1)],
        size: d-label,
        tone: ink-soft,
      )
    }
  }

  draw-grid(left-x, (c, r) => r == 1 and c >= 1 and c <= 4)
  draw-grid(right-x, (c, r) => c == 1)

  d-text(
    (left-x + gw / 2, y0 + gh + 0.9),
    "до перемежения",
    size: d-title,
    tone: ink,
    weight: "bold",
  )
  d-text(
    (right-x + gw / 2, y0 + gh + 0.9),
    "после перемежения",
    size: d-title,
    tone: ink,
    weight: "bold",
  )
  d-text(
    (left-x + gw / 2, y0 - 0.35),
    "пакет в одном слове",
    size: d-label,
    tone: warm,
  )
  d-text(
    (right-x + gw / 2, y0 - 0.35),
    "по одной на слово",
    size: d-label,
    tone: green,
  )

  let ay = y0 + gh / 2
  d-arrow((left-x + gw + 0.2, ay), (right-x - 0.2, ay), tone: ink, width: 1.2pt)
  d-text(
    ((left-x + gw + right-x) / 2, ay + 0.45),
    "перемежение",
    size: d-label,
    tone: ink,
  )
})

// ── Граф Таннера: биты слева, проверки справа ──
#let tanner-graph = canvas({
  let bit-ys = (3.75, 3, 2.25, 1.5, 0.75, 0)
  let chk-ys = (3, 2, 1)
  let edges = ((0, 0), (1, 0), (2, 1), (3, 1), (4, 2), (5, 2), (0, 1), (3, 2))
  let bit-labels = ($b_1$, $b_2$, $b_3$, $b_4$, $b_5$, $b_6$)
  let chk-labels = ($c_1$, $c_2$, $c_3$)

  for (bi, ci) in edges {
    d-line(
      (0.25, bit-ys.at(bi)),
      (3.25, chk-ys.at(ci)),
      tone: ink-soft,
      width: 1pt,
    )
  }
  for (i, y) in bit-ys.enumerate() {
    draw.circle((0, y), radius: 0.25, fill: panel-cool, stroke: 1.5pt + cool)
    d-text(
      (-0.45, y),
      bit-labels.at(i),
      size: d-node,
      tone: ink,
      anchor: "east",
    )
  }
  for (i, y) in chk-ys.enumerate() {
    draw.rect(
      (3.25, y - 0.25),
      (3.75, y + 0.25),
      radius: 0.1,
      fill: panel-warm,
      stroke: 1.5pt + warm,
    )
    d-text((4, y), chk-labels.at(i), size: d-node, tone: ink, anchor: "west")
  }
})

// ── Решётка Витерби для свёрточного кода (7, 5)_8 ──
#let viterbi-trellis = canvas({
  let xs = (0, 2, 4, 6, 8)
  let state-ys = ("00": 3, "01": 2, "10": 1, "11": 0)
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
    ("00", "10", 0, "11", true),
    ("10", "01", 1, "10", false),
    ("01", "10", 2, "00", true),
    ("10", "11", 3, "01", true),
  )
  let path-states = ("00", "10", "01", "10", "11")
  let received = ("11", "00", "00", "01")

  for t in range(4) {
    for (from, to, out, dash) in trans {
      if active(t, from) {
        let p0 = (xs.at(t), state-ys.at(from))
        let p1 = (xs.at(t + 1), state-ys.at(to))
        d-line(
          p0,
          p1,
          tone: ink-soft,
          width: 1pt,
          dash: if dash { "dashed" } else { none },
        )
      }
    }
  }

  for (from, to, t, out, dash) in survivor {
    let p0 = (xs.at(t), state-ys.at(from))
    let p1 = (xs.at(t + 1), state-ys.at(to))
    draw.line(
      p0,
      p1,
      stroke: d-stroke(
        tone: warm,
        width: 2.4pt,
        dash: if dash { "dashed" } else { none },
      ),
    )
    let dx = p1.at(0) - p0.at(0)
    let dy = p1.at(1) - p0.at(1)
    let len = calc.sqrt(dx * dx + dy * dy)
    let nx = -dy / len
    let ny = dx / len
    d-text(
      (p0.at(0) + 0.5 * dx + 0.35 * nx, p0.at(1) + 0.5 * dy + 0.35 * ny),
      out,
      size: d-node,
      tone: warm,
    )
  }

  for t in range(5) {
    d-text((xs.at(t), 3.6), [#t], size: d-label, tone: ink-soft)
    for s in state-list {
      if active(t, s) {
        let p = (xs.at(t), state-ys.at(s))
        let on-path = path-states.at(t) == s
        draw.circle(
          p,
          radius: 0.3,
          fill: if on-path { panel-warm } else { panel-cool },
          stroke: if on-path { 1.8pt + warm } else { 1.2pt + cool },
        )
        d-text(p, s, size: d-label, tone: ink)
      }
    }
  }

  d-text((-0.5, -0.75), "принято", size: d-node, tone: warm, anchor: "east")
  for t in range(4) {
    d-text(
      ((xs.at(t) + xs.at(t + 1)) / 2, -0.75),
      received.at(t),
      size: d-node,
      tone: warm,
    )
  }
})
