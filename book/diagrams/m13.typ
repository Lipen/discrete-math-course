#import "../requirements.typ": *
#import "../notation.typ": *
#import "style.typ": *

#import cetz: canvas, draw
#import fletcher: diagram, edge, node

// ── Дерево Хаффмана ──
#let huffman-tree = {
  let hf-node(pos, name, body, ..args) = node(
    pos,
    text(size: s-node, fill: c-ink)[#body],
    name: name,
    shape: circle,
    stroke: c-bd + t-bd,
    width: 4em,
    height: 4em,
    inset: 0pt,
    ..args,
  )
  let hf-edge(fr, to, label) = edge(
    fr,
    to,
    "-",
    stroke: (paint: c-edge, thickness: t-ed),
    label: text(size: s-tiny, fill: c-ink)[#label],
    label-side: center,
    label-fill: c-white,
  )

  diagram(
    spacing: 5em,
    hf-node((0, 0), <root>, $1.0$),
    hf-node((0.85, 1), <r1>, $0.60$),
    hf-node((1.4, 2), <r2>, $0.35$),
    hf-node((1.95, 3), <r3>, $0.15$),
    hf-node((-1.95, 1), <a>, $A: 0.40$, fill: c-fl),
    hf-node((-0.3, 2), <b>, $B: 0.25$, fill: c-fl),
    hf-node((0.55, 3), <c>, $C: 0.20$, fill: c-fl),
    hf-node((1.4, 4), <d>, $D: 0.10$, fill: c-fl),
    hf-node((2.5, 4), <e>, $E: 0.05$, fill: c-fl),

    hf-edge(<root>, <a>, [_0_]),
    hf-edge(<root>, <r1>, [_1_]),
    hf-edge(<r1>, <b>, [_0_]),
    hf-edge(<r1>, <r2>, [_1_]),
    hf-edge(<r2>, <c>, [_0_]),
    hf-edge(<r2>, <r3>, [_1_]),
    hf-edge(<r3>, <d>, [_0_]),
    hf-edge(<r3>, <e>, [_1_]),
  )
}

// ── Сферы Хэмминга ──
#let hs-sphere-stroke = (paint: c-edge, thickness: t-ed, dash: "dashed")

#let hs-point-fill = c-ink

#let hs-codeword-fill = c-accent

#let hs-dim = c-accent

#let hs-draw-sphere(center, radius, noise) = {
  let (cx, cy) = center
  draw.circle(
    center,
    radius: radius,
    stroke: hs-sphere-stroke,
    fill: c-fl,
  )
  for p in noise {
    draw.circle((cx + p.at(0), cy + p.at(1)), radius: 0.07, fill: hs-point-fill)
  }
  draw.circle(center, radius: 0.17, fill: hs-codeword-fill)
}

#let hamming-spheres = canvas({
  let r = 1.25
  let cw1 = (1.8, 3.0)
  let cw2 = (6.2, 3.0)
  let cw3 = (4.0, -0.3)

  let n1 = (
    (-0.10, 0.25),
    (-0.50, -0.35),
    (0.10, -0.65),
    (0.60, -0.20),
    (-0.40, 0.40),
    (-0.05, 0.80),
    (-0.20, -0.70),
    (-0.55, 0.10),
    (0.70, -0.40),
  )
  let n2 = (
    (-0.60, 0.10),
    (0.45, 0.25),
    (-0.45, -0.20),
    (-0.05, -0.45),
    (0.25, -0.40),
    (-0.35, 0.20),
    (0.60, 0.05),
    (0.70, 0.35),
    (-0.50, -0.50),
  )
  let n3 = (
    (0.35, 0.35),
    (-0.25, 0.45),
    (0.05, -0.30),
    (-0.45, -0.25),
    (0.60, 0.00),
    (-0.10, -0.50),
    (0.40, -0.30),
    (-0.40, 0.25),
    (-0.50, 0.10),
  )

  hs-draw-sphere(cw1, r, n1)
  hs-draw-sphere(cw2, r, n2)
  hs-draw-sphere(cw3, r, n3)

  let dim-start = cw1
  let dim-end = (cw1.at(0) + r, cw1.at(1))
  let dim-stroke = (paint: hs-dim, thickness: t-hr)
  draw.line(dim-start, dim-end, stroke: dim-stroke)
  draw.line(
    (dim-start.at(0), dim-start.at(1) - 0.12),
    (dim-start.at(0), dim-start.at(1) + 0.12),
    stroke: dim-stroke,
  )
  draw.line(
    (dim-end.at(0), dim-end.at(1) - 0.12),
    (dim-end.at(0), dim-end.at(1) + 0.12),
    stroke: dim-stroke,
  )
  draw.content(
    (cw1.at(0) + r / 2, cw1.at(1) + 0.28),
    anchor: "south",
    text(size: s-cap, fill: c-muted)[радиус $t$],
  )

  draw.content(
    (cw2.at(0), cw2.at(1) + 0.6),
    anchor: "south",
    text(size: s-cap, fill: c-muted)[кодовое слово],
  )
  draw.line(
    (cw2.at(0), cw2.at(1) + 0.54),
    (cw2.at(0), cw2.at(1) + 0.19),
    stroke: dim-stroke,
  )
})

// ── Решётка кода ──
#let cl-n-fill = c-fl

#let cl-n-str = c-bd + t-bd

#let cl-e-str = (paint: c-edge, thickness: t-ed)

#let cl-n-size = 4em
#let cl-n-height = 1.2em

#let cl-node(pos, body, ..args) = node(
  pos,
  text(size: s-node, fill: c-ink)[#body],
  fill: cl-n-fill,
  stroke: cl-n-str,
  width: cl-n-size,
  height: cl-n-height,
  ..args,
)

#let cl-edge(from, to) = edge(from, to, "-", stroke: cl-e-str)

#let code-lattice = diagram(
  node-shape: "rect",
  node-stroke: cl-n-str,
  node-inset: 4pt,
  node-outset: 4pt,
  spacing: 2.5em,
  cl-node((0, 0), $"GF"(2)^3$, name: <full>),
  cl-node((-1.3, 1), $<x, y>$, name: <xy>),
  cl-node((0, 1), $<x, z>$, name: <xz>),
  cl-node((1.3, 1), $<y, z>$, name: <yz>),
  cl-node((-1.3, 2), $<x>$, name: <x>),
  cl-node((0, 2), $<y>$, name: <y>),
  cl-node((1.3, 2), $<z>$, name: <z>),
  cl-node((0, 3), ${0}$, name: <zero>),
  cl-edge(<zero>, <x>),
  cl-edge(<zero>, <y>),
  cl-edge(<zero>, <z>),
  cl-edge(<x>, <xy>),
  cl-edge(<x>, <xz>),
  cl-edge(<y>, <xy>),
  cl-edge(<y>, <yz>),
  cl-edge(<z>, <xz>),
  cl-edge(<z>, <yz>),
  cl-edge(<xy>, <full>),
  cl-edge(<xz>, <full>),
  cl-edge(<yz>, <full>),
)

// ── Группы Хэмминга ──
// Палитра групп паритета (локальная семантика кода). Данные и структура --- на токенах.
#let hg-p1 = oklch(52%, 0.15, 260deg)   // p₁
#let hg-p2 = oklch(48%, 0.12, 150deg)   // p₂
#let hg-p4 = oklch(48%, 0.14, 315deg)   // p₄

#let hg-bit-fill = c-fl

#let hg-data-text = c-ink

#let hg-pos-text = c-muted

#let hg-data-line = (paint: c-edge, thickness: t-ed)

#let hg-conn-thick = t-hi

#let hamming-groups = canvas({
  let x = (0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0)
  let cy = 7.0
  let r = 0.42
  let y-top = cy - r

  let data-y = (5.4, 4.5, 3.6, 2.7)
  let data-name = (($d_1$), ($d_2$), ($d_3$), ($d_4$))
  for (i, y) in data-y.enumerate() {
    draw.line((-0.6, y), (6.6, y), stroke: hg-data-line)
    draw.content((-1.7, y), text(size: s-cap, fill: hg-data-text)[#data-name.at(
      i,
    )])
  }

  let hg-bit(bx, label, num, color) = {
    draw.circle((bx, cy), radius: r, fill: hg-bit-fill, stroke: (
      paint: color,
      thickness: t-bd,
    ))
    draw.content((bx, cy), text(size: s-node, fill: hg-data-text)[#label])
    draw.content((bx, cy + 0.8), text(size: s-tiny, fill: hg-pos-text)[#num])
  }
  hg-bit(x.at(0), $p_1$, 1, hg-p1)
  hg-bit(x.at(1), $p_2$, 2, hg-p2)
  hg-bit(x.at(2), $d_1$, 3, hg-data-text)
  hg-bit(x.at(3), $p_4$, 4, hg-p4)
  hg-bit(x.at(4), $d_2$, 5, hg-data-text)
  hg-bit(x.at(5), $d_3$, 6, hg-data-text)
  hg-bit(x.at(6), $d_4$, 7, hg-data-text)

  let hg-edge(bx, bottom, color, dots) = {
    draw.line((bx, y-top), (bx, bottom), stroke: (
      paint: color,
      thickness: hg-conn-thick,
    ))
    for d in dots {
      draw.circle((bx, d), radius: 0.13, fill: color)
    }
  }
  hg-edge(x.at(0), data-y.at(3), hg-p1, (
    data-y.at(0),
    data-y.at(1),
    data-y.at(3),
  ))
  hg-edge(x.at(1), data-y.at(3), hg-p2, (
    data-y.at(0),
    data-y.at(2),
    data-y.at(3),
  ))
  hg-edge(x.at(3), data-y.at(3), hg-p4, (
    data-y.at(1),
    data-y.at(2),
    data-y.at(3),
  ))
  hg-edge(x.at(2), data-y.at(0), hg-data-text, (data-y.at(0),))
  hg-edge(x.at(4), data-y.at(1), hg-data-text, (data-y.at(1),))
  hg-edge(x.at(5), data-y.at(2), hg-data-text, (data-y.at(2),))
  hg-edge(x.at(6), data-y.at(3), hg-data-text, (data-y.at(3),))
})

// ── Границы кодирования: карта (δ, R) ──
// Заливки локальны для этой карты: тёплая полупрозрачная --- запрет, голубая --- гарантия существования.
#let cb-forbidden = oklch(88%, 0.06, 22deg, 55%)

#let cb-gv = oklch(48%, 0.12, 155deg)

#let cb-h2(p) = if p <= 0 or p >= 1 { 0 } else {
  -p * calc.log(p, base: 2) - (1 - p) * calc.log(1 - p, base: 2)
}

#let codes-bounds = canvas({
  let s = 6
  let pt(d, r) = (d * s, r * s)
  let hamming-pt(d) = pt(d, 1 - cb-h2(d / 2))
  let gv-pt(d) = pt(d, calc.max(0, 1 - cb-h2(d)))
  let samples(f, from, to, n) = range(0, n + 1).map(i => f(
    from + (to - from) * i / n,
  ))

  draw.rect(pt(0.5, 0), pt(1, 1), fill: cb-forbidden, stroke: none)
  draw.line(
    pt(0, 1),
    ..samples(hamming-pt, 0, 1, 60),
    pt(1, 0),
    pt(1, 1),
    close: true,
    fill: cb-forbidden,
    stroke: none,
  )
  draw.line(
    pt(0, 0),
    pt(0, 1),
    ..samples(gv-pt, 0, 0.5, 40),
    close: true,
    fill: c-fl,
    stroke: none,
  )
  draw.rect((0, 0), (s, s), stroke: (paint: c-muted, thickness: t-hr))

  draw.line(..samples(gv-pt, 0, 0.5, 40), stroke: (
    paint: cb-gv,
    thickness: t-hi,
  ))
  draw.line(..samples(hamming-pt, 0, 1, 60), stroke: (
    paint: c-accent,
    thickness: t-hi,
  ))
  draw.line((0, s), (s, 0), stroke: (
    paint: c-edge,
    thickness: t-ed,
    dash: "dashed",
  ))
  draw.line(pt(0.5, 0), pt(0.5, 1), stroke: (
    paint: c-hot,
    thickness: t-ed,
    dash: "dashed",
  ))

  let axis-stroke = (paint: c-ink, thickness: t-ed)
  draw.line((0, 0), (s + 0.45, 0), stroke: axis-stroke, mark: (
    symbol: "triangle",
    fill: c-ink,
    scale: 0.5,
  ))
  draw.line((0, 0), (0, s + 0.45), stroke: axis-stroke, mark: (
    symbol: "triangle",
    fill: c-ink,
    scale: 0.5,
  ))
  draw.line((0.5 * s, -0.07), (0.5 * s, 0.07), stroke: axis-stroke)
  draw.line((s, -0.07), (s, 0.07), stroke: axis-stroke)
  draw.line((-0.07, 0.5 * s), (0.07, 0.5 * s), stroke: axis-stroke)
  draw.line((-0.07, s), (0.07, s), stroke: axis-stroke)
  draw.content((0.5 * s, -0.25), text(size: s-cap, fill: c-muted)[$0.5$])
  draw.content((s, -0.25), text(size: s-cap, fill: c-muted)[$1$])
  draw.content((-0.28, 0.5 * s), text(size: s-cap, fill: c-muted)[$0.5$])
  draw.content((-0.28, s), text(size: s-cap, fill: c-muted)[$1$])
  draw.content((s / 2, -0.95), text(
    size: s-cap,
    fill: c-ink,
  )[относительное расстояние $delta = d \/ n$])
  draw.content((-1.05, s / 2), angle: 90deg, text(
    size: s-cap,
    fill: c-ink,
  )[скорость $R = k \/ n$])

  draw.content((1.2, 1.15), frame: "rect", fill: c-white, text(
    size: s-cap,
    fill: c-ink,
  )[Варшамов--Гилберт: \ коды существуют])
  draw.content((4.4, 4.6), text(size: s-cap, fill: c-ink)[запрещено])
  draw.content((2.0, 2.1), frame: "rect", fill: c-white, text(
    size: s-cap,
    fill: c-accent,
  )[Хэмминг])
  draw.content((1.05, 4.95), angle: -45deg, frame: "rect", fill: c-white, text(
    size: s-cap,
    fill: c-edge,
  )[Синглтон])
  draw.content((2.82, 5.15), angle: 90deg, frame: "rect", fill: c-white, text(
    size: s-cap,
    fill: c-hot,
  )[Плоткин])

  let family-stroke = (paint: c-accent, thickness: t-ed)
  draw.line((2.45, 3.55), (1.65, 4.35), stroke: family-stroke, mark: (
    symbol: "triangle",
    fill: c-accent,
    scale: 0.45,
  ))
  draw.line((4.15, 1.85), (5.15, 0.85), stroke: family-stroke, mark: (
    symbol: "triangle",
    fill: c-accent,
    scale: 0.45,
  ))

  let marks = (
    (3 / 7, 4 / 7, [Хэмминг $(7, 4)$], (0.22, 0.12), "west"),
    (3 / 7, 3 / 7, [RS $(7, 3)$], (0.22, 0.0), "west"),
    (2 / 3, 1 / 3, [повторение $(3, 1)$], (0.85, -1.5), "south"),
  )
  for (d, r, label, off, anc) in marks {
    draw.circle(pt(d, r), radius: 0.09, fill: c-accent)
    draw.content(
      (d * s + off.at(0), r * s + off.at(1)),
      anchor: anc,
      frame: "rect",
      fill: c-white,
      text(size: s-cap, fill: c-ink)[#label],
    )
  }
})

// ── Решётка свёрточного кода и путь Витерби ──
#let vt-rows = ("00", "01", "10", "11")

#let viterbi-trellis = {
  let row-of = ("00": 0, "01": 1, "10": 2, "11": 3)
  let nm = (
    "00": (<a0>, <a1>, <a2>, <a3>, <a4>),
    "01": (<b0>, <b1>, <b2>, <b3>, <b4>),
    "10": (<c0>, <c1>, <c2>, <c3>, <c4>),
    "11": (<d0>, <d1>, <d2>, <d3>, <d4>),
  )
  let trans = (
    ("00", "00", [00], false),
    ("00", "10", [11], true),
    ("01", "00", [11], false),
    ("01", "10", [00], true),
    ("10", "01", [10], false),
    ("10", "11", [01], true),
    ("11", "01", [01], false),
    ("11", "11", [10], true),
  )
  let survivor = ((0, "00"), (1, "10"), (2, "01"), (3, "10"), (4, "11"))

  let edge-stroke = (paint: c-edge, thickness: t-ed)
  let vt-edge(fr-nm, to-nm, out, dash, pos) = edge(
    fr-nm,
    to-nm,
    "-",
    stroke: if dash { (..edge-stroke, dash: "dashed") } else { edge-stroke },
    label: text(size: s-tiny, fill: c-ink)[#out],
    label-fill: c-white,
    label-side: center,
    label-pos: pos,
  )
  let surv-stroke = (paint: c-accent, thickness: 1.5pt)
  let surv-edge(t, fr, to, dash) = edge(
    nm.at(fr).at(t),
    nm.at(to).at(t + 1),
    "-",
    stroke: if dash { (..surv-stroke, dash: "dashed") } else { surv-stroke },
  )
  let vt-node(t, st) = {
    let final = (t == 4 and st == "11")
    node(
      (t, row-of.at(st)),
      text(size: s-node, fill: if final { c-white } else { c-ink })[#st],
      name: nm.at(st).at(t),
      shape: circle,
      width: 2.7em,
      height: 2.7em,
      inset: 0pt,
      fill: if final { c-accent } else { c-fl },
      stroke: if (t, st) in survivor {
        (paint: c-accent, thickness: t-hi)
      } else { c-bd + t-bd },
    )
  }

  let elems = ()
  for t in range(5) {
    for st in vt-rows {
      elems.push(vt-node(t, st))
    }
  }
  for t in range(4) {
    let active = if t == 0 { ("00",) } else if t == 1 { ("00", "10") } else {
      vt-rows
    }
    for (fr, to, out, dash) in trans {
      if fr in active {
        let pos = if (fr, to) == ("01", "10") {
          0.25
        } else if (fr, to) == ("10", "01") {
          0.75
        } else {
          0.5
        }
        elems.push(vt-edge(
          nm.at(fr).at(t),
          nm.at(to).at(t + 1),
          out,
          dash,
          pos,
        ))
      }
    }
  }
  elems.push(surv-edge(0, "00", "10", true))
  elems.push(surv-edge(1, "10", "01", false))
  elems.push(surv-edge(2, "01", "10", true))
  elems.push(surv-edge(3, "10", "11", true))

  let received = ([11], [00], [00], [01])
  elems.push(node((-0.7, -0.65), text(size: s-cap, fill: c-muted)[принято]))
  for t in range(4) {
    elems.push(node((t + 0.5, -0.65), text(
      size: s-cap,
      fill: c-muted,
    )[#received.at(t)]))
  }
  for st in vt-rows {
    elems.push(node((-0.6, row-of.at(st)), text(
      size: s-tiny,
      fill: c-muted,
    )[$#st$]))
  }
  let metrics = (3, 2, 3, 1)
  elems.push(node((4.62, -0.65), text(size: s-cap, fill: c-muted)[метрика]))
  for i in range(4) {
    elems.push(node((4.6, i), text(
      size: s-tiny,
      fill: c-muted,
    )[$#metrics.at(i)$]))
  }

  diagram(spacing: 2.4em, ..elems)
}

// ── Систематическая форма: блоки порождающей и проверочной матриц ──
#let systematic-blocks = canvas({
  let wk = 1.75
  let wp = 2.9
  let h = 0.95
  let yG = 1.8
  let yH = 0.25
  let x0 = 0.0
  let block(l, r, y, label, tone, fill) = {
    draw.rect(
      (l, y),
      (r, y + h),
      radius: 2pt,
      fill: fill,
      stroke: tone + t-bd,
    )
    draw.content(((l + r) / 2, y + h / 2), text(size: s-node, fill: c-ink)[#label])
  }

  draw.content(
    (x0 - 0.15, yG + h / 2),
    anchor: "east",
    text(size: s-node, fill: c-ink)[$G =$],
  )
  block(x0, x0 + wk, yG, [$I_k$], c-bd, c-fl)
  block(x0 + wk, x0 + wk + wp, yG, [$P$], c-hot, c-conn)

  draw.content(
    (x0 - 0.15, yH + h / 2),
    anchor: "east",
    text(size: s-node, fill: c-ink)[$H =$],
  )
  block(x0, x0 + wk, yH, [$P^T$], c-hot, c-conn)
  block(x0 + wk, x0 + wk + wp, yH, [$I_(n-k)$], c-bd, c-fl)

  draw.content(
    (x0 + wk / 2, yG + h + 0.28),
    text(size: s-cap, fill: c-muted)[$k$],
  )
  draw.content(
    (x0 + wk + wp / 2, yG + h + 0.28),
    text(size: s-cap, fill: c-muted)[$n-k$],
  )
})

// ── Перемежение: пакет ошибок из четырёх подряд символов попадает в четыре слова ──
#let interleave-grid = canvas({
  let rows = 4
  let cols = 6
  let cw = 0.78
  let ch = 0.5
  let hot = 3

  for r in range(rows) {
    draw.content(
      (-0.3, (r + 0.5) * ch),
      anchor: "east",
      text(size: s-cap, fill: c-ink)[#("C" + str(r + 1))],
    )
  }
  for c in range(cols) {
    for r in range(rows) {
      draw.rect(
        (c * cw, r * ch),
        ((c + 1) * cw, (r + 1) * ch),
        radius: 2pt,
        fill: if c == hot { c-warn } else { c-fl },
        stroke: if c == hot { t-hi + c-hot } else { t-ed + c-bd },
      )
    }
    draw.content(
      ((c + 0.5) * cw, -0.2),
      text(size: s-tiny, fill: c-muted)[#(c + 1)],
    )
  }

  let bx = hot * cw + cw / 2
  draw.line(
    (bx, rows * ch + 0.32),
    (bx, -0.05),
    stroke: (paint: c-hot, thickness: t-hi),
    mark: (end: "stealth", fill: c-hot),
  )
  draw.content(
    (bx, rows * ch + 0.58),
    text(size: s-cap, fill: c-hot)[пакет],
  )
  draw.content(
    ((cols * cw) / 2, -0.52),
    text(size: s-cap, fill: c-muted)[столбцы передаются подряд],
  )
})

// ── Карта классификации кодов ──
#let code-taxonomy-map = canvas({
  let map-stroke = c-bd + t-bd
  let map-edge = (paint: c-edge, thickness: t-ed)
  let card-title = 0.74em
  let card-body = 0.55em
  let lane-title = 0.88em

  let card(
    x0,
    y0,
    x1,
    y1,
    title,
    body,
    fill,
    title-dy: 0.18,
    body-dy: -0.25,
    body-size: card-body,
  ) = {
    draw.rect(
      (x0, y0),
      (x1, y1),
      radius: 3pt,
      fill: fill,
      stroke: map-stroke,
    )
    let cx = (x0 + x1) / 2
    let cy = (y0 + y1) / 2
    draw.content(
      (cx, cy + title-dy),
      block(
        width: 3.85cm,
        {
          set text(hyphenate: false)
          set par(justify: false)
          align(center, text(size: card-title, fill: c-ink, weight: "semibold")[#title])
        },
      ),
    )
    draw.content(
      (cx, cy + body-dy),
      block(
        width: 3.85cm,
        {
          set text(hyphenate: false)
          set par(justify: false)
          align(center, text(size: body-size, fill: c-muted)[#body])
        },
      ),
    )
  }

  let lane(x0, x1, y0, y1, title, fill) = {
    draw.rect(
      (x0, y0),
      (x1, y1),
      radius: 3pt,
      fill: fill,
      stroke: map-stroke,
    )
    draw.content(
      ((x0 + x1) / 2, (y0 + y1) / 2),
      text(size: lane-title, fill: c-ink, weight: "bold")[#title],
    )
  }

  let proc(x0, x1, label) = {
    draw.rect(
      (x0, 8.35),
      (x1, 9.20),
      radius: 4pt,
      fill: c-fl,
      stroke: map-stroke,
    )
    draw.content(
      ((x0 + x1) / 2, 8.775),
      text(size: 0.82em, fill: c-ink, weight: "semibold")[#label],
    )
  }

  let proc-arrow(x0, x1) = draw.line(
    (x0, 8.775),
    (x1, 8.775),
    stroke: map-edge,
    mark: (end: "stealth", fill: c-edge),
  )

  let col-a = (-7.2, -2.6)
  let col-b = (-2.4, 2.2)
  let col-c = (2.4, 7.0)
  let top = 6.55
  let h = 1.28
  let gap = 0.15
  let step = h + gap

  proc(-6.6, -4.4, [Сообщение])
  proc(-3.85, -1.65, [Кодер])
  proc(-1.1, 1.1, [Канал])
  proc(1.65, 3.85, [Декодер])
  proc(4.4, 6.6, [Сообщение])
  proc-arrow(-4.35, -3.90)
  proc-arrow(-1.60, -1.15)
  proc-arrow(1.15, 1.60)
  proc-arrow(3.90, 4.35)

  draw.content(
    (0, 9.55),
    text(size: 0.65em, fill: c-muted)[шум],
  )
  draw.line(
    (0, 9.45),
    (0, 9.23),
    stroke: map-edge,
    mark: (end: "stealth", fill: c-edge),
  )

  lane(col-a.at(0), col-a.at(1), 7.45, 6.75, [1. Признаки кода], c-atom)
  lane(col-b.at(0), col-b.at(1), 7.45, 6.75, [2. Как строится слово], c-fl)
  lane(col-c.at(0), col-c.at(1), 7.45, 6.75, [3. Как декодируется], c-conn)

  let a = (
    ([Алфавит и устройство], [двоичный/$q$-ичный, блочный/свёрточный]),
    ([Линейность], [замкнут по сложению и скаляру]),
    ([Систематичность], [сообщение в фиксированных позициях]),
    ([Расстояние], [$d$ --- обнаружение и исправление]),
    ([Совершенные и MDS], [шар накрывает всё \ MDS: $d = n - k + 1$]),
    ([Назначение], [обнаружение, исправление, сжатие]),
  )
  for (i, (title, body)) in a.enumerate() {
    let y = top - i * step
    card(col-a.at(0), y, col-a.at(1), y - h, title, body, c-atom)
  }

  let b = (
    ([Табличный], [готовая таблица слов \ короткие коды]),
    ([Матричный], [$c = m G$ \ линейные коды]),
    ([Многочленный], [$m(x) g(x)$ или $m(alpha^i)$ \ CRC, БЧХ, RS]),
    ([Автоматный], [поток через регистр состояний \ свёрточные коды]),
    ([Проверочный], [$H c^T = 0$ или разреженный граф \ LDPC]),
    ([Поляризующий], [преобразование Арикана \ полярные коды]),
    ([Словарный], [дерево префиксов или ссылки \ Хаффман, LZ77, LZ78]),
  )
  for (i, (title, body)) in b.enumerate() {
    let y = top - i * step
    card(col-b.at(0), y, col-b.at(1), y - h, title, body, c-fl)
  }

  let c = (
    ([По ближайшему слову], [$min d(r, c)$ \ короткие коды]),
    ([Синдромное], [$s = H r^T$ \ Хэмминг, линейные]),
    ([Непосредственное], [чтение данных \ систематический код]),
    ([Мажоритарное], [голосование по парам \ $"RM"(1, m)$]),
    ([Алгебраическое], [локатор и интерполяция \ RS, БЧХ]),
    ([Решётчатое], [путь по решётке \ свёрточные, Витерби]),
    ([Последовательное], [исключение по позициям \ полярные коды]),
    ([Итеративное], [мягкие оценки по графу \ LDPC, турбо]),
  )
  for (i, (title, body)) in c.enumerate() {
    let y = top - i * step
    card(col-c.at(0), y, col-c.at(1), y - h, title, body, c-conn)
  }

  draw.rect(
    (col-a.at(0), -2.10),
    (col-a.at(1), -3.60),
    radius: 3pt,
    fill: none,
    stroke: (paint: c-muted, thickness: t-hr, dash: "dashed"),
  )
  draw.content(
    ((col-a.at(0) + col-a.at(1)) / 2, -2.85),
    block(
      width: 4.1cm,
      {
        set par(justify: false)
        align(center, text(size: 0.56em, fill: c-muted)[
          Признаки независимы: один код получает несколько характеристик сразу.
          Классификация помогает выбрать подходящий декодер.
        ])
      },
    ),
  )

  lane(-7.2, 7.0, -5.30, -5.82, [4. Семейства и где встречаются], c-fl)

  let families = (
    (-7.2, -5.98, [Линейные], [Хэмминг, SECDED, Голей \ коррекция ошибок в памяти]),
    (-2.4, -5.98, [Циклические], [CRC, БЧХ, RS \ Ethernet, CD/DVD, QR, RAID]),
    (2.4, -5.98, [Мажоритарные], [$"RM"(1, m)$ \ голосование по парам]),
    (-7.2, -7.74, [Потоковые], [свёрточные, Витерби \ GSM, WiFi]),
    (-2.4, -7.74, [Современные], [LDPC, турбо, полярные \ стандарты связи]),
    (2.4, -7.74, [Сжатие], [Хаффман, Шеннона --- Фано, арифметическое, LZ \ сжатие без потерь]),
  )
  for (x0, y, title, body) in families {
    card(
      x0,
      y,
      x0 + 4.6,
      y - 1.56,
      title,
      body,
      c-fl,
      title-dy: 0.32,
      body-dy: -0.32,
      body-size: 0.52em,
    )
  }

  draw.rect(
    (-7.2, -9.50),
    (7.0, -9.95),
    radius: 2pt,
    fill: c-fl,
    stroke: map-stroke,
  )
  draw.content(
    (-0.1, -9.725),
    block(
      width: 13.8cm,
      {
        set par(justify: false)
        align(center, text(size: 0.60em, fill: c-ink)[
          Жёсткое декодирование --- готовые биты и расстояние Хэмминга.
          Мягкое --- оценки надёжности и итеративное уточнение.
        ])
      },
    ),
  )
})
