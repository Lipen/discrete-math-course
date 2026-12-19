#import "../requirements.typ": *
#import "../notation.typ": *
#import "style.typ": *
#import "circuits.typ": gate, ir, lj

// cetz 0.3.4 --- та же версия, что внутри circuiteria 0.2.1: draw рисует в её canvas.
#import "@preview/cetz:0.3.4" as ccetz
#import ccetz: draw
#import circuiteria: circuit, element, wire

// ── Полусумматор ──
#let half-adder = circuit({
  gate(element.gate-xor, 0, 1, "xor")
  gate(element.gate-and, 0, -0.5, "and")

  let aj = lj(-0.5, "xor-port-in0")
  wire.wire("a-in", (lj(-2.0, "xor-port-in0"), aj), color: c-edge)
  wire.wire("a-xor", (aj, "xor-port-in0"), color: c-edge)
  wire.wire(
    "a-and-v",
    (aj, "and-port-in0"),
    color: c-edge,
    style: "zigzag",
    zigzag-ratio: 0,
  )
  wire.intersection("a-and-v.zig", radius: ir, fill: c-edge)

  let bj = lj(-0.9, "and-port-in1")
  wire.wire("b-in", (lj(-2.0, "and-port-in1"), bj), color: c-edge)
  wire.wire("b-and", (bj, "and-port-in1"), color: c-edge)
  wire.wire(
    "b-xor-v",
    (bj, "xor-port-in1"),
    color: c-edge,
    style: "zigzag",
    zigzag-ratio: 0,
  )
  wire.intersection(bj, radius: ir, fill: c-edge)

  wire.wire("s-out", ("xor-port-out", lj(2.0, "xor-port-out")), color: c-edge)
  wire.wire("c-out", ("and-port-out", lj(2.0, "and-port-out")), color: c-edge)

  draw.content(lj(-2.1, "xor-port-in0"), anchor: "east", text(
    size: s-node,
    fill: c-ink,
  )[$A$])
  draw.content(lj(-2.1, "and-port-in1"), anchor: "east", text(
    size: s-node,
    fill: c-ink,
  )[$B$])
  draw.content(lj(2.1, "xor-port-out"), anchor: "west", text(
    size: s-node,
    fill: c-ink,
  )[$S$])
  draw.content(lj(2.1, "and-port-out"), anchor: "west", text(
    size: s-node,
    fill: c-ink,
  )[$C$])
})

// ── Полный сумматор ──
#let full-adder = circuit({
  gate(element.gate-xor, 0, 0.9, "xor1")
  gate(element.gate-and, 0, -0.9, "and1")

  gate(element.gate-xor, (rel: 1.5, to: "xor1.east"), 0.9, "xor2")
  gate(element.gate-and, (rel: 2.5, to: "and1.east"), -0.5, "and2")
  gate(element.gate-or, (rel: 1.5, to: "and2.east"), -0.9, "or1")

  let a1j = lj(-0.5, "xor1-port-in0")
  wire.wire("a-in", (lj(-2.0, "xor1-port-in0"), a1j), color: c-edge)
  wire.wire("a-xor1", (a1j, "xor1-port-in0"), color: c-edge)
  wire.wire(
    "a-and1",
    (a1j, "and1-port-in0"),
    color: c-edge,
    style: "zigzag",
    zigzag-ratio: 0,
  )
  wire.intersection("a-and1.zig", radius: ir, fill: c-edge)

  let b1j = lj(-0.9, "and1-port-in1")
  wire.wire("b-in", (lj(-2.0, "and1-port-in1"), b1j), color: c-edge)
  wire.wire("b-and1", (b1j, "and1-port-in1"), color: c-edge)
  wire.wire(
    "b-xor1",
    (b1j, "xor1-port-in1"),
    color: c-edge,
    style: "zigzag",
    zigzag-ratio: 0,
  )
  wire.intersection("b-xor1.zig", radius: ir, fill: c-edge)

  let j1 = lj(2.1, "xor1-port-out")
  wire.wire("x1-out", ("xor1-port-out", j1), color: c-edge)
  wire.wire("x1-xor2", (j1, "xor2-port-in0"), color: c-edge)
  wire.wire(
    "x1-and2",
    (j1, "and2-port-in0"),
    color: c-edge,
    style: "zigzag",
    zigzag-ratio: 0,
  )
  wire.intersection("x1-and2.zig", radius: ir, fill: c-edge)

  let j2 = lj(2.1, "and2-port-in1")
  let cin-pt = (-2.3, -1.25)
  let cin-join = (2.1, cin-pt.at(1))
  wire.wire("cin-in", (cin-pt, cin-join), color: c-edge)
  wire.wire("cin-up", (cin-join, j2), color: c-edge)
  wire.wire("cin-and2", (j2, "and2-port-in1"), color: c-edge)
  wire.wire(
    "cin-xor2",
    (j2, "xor2-port-in1"),
    color: c-edge,
    style: "zigzag",
    zigzag-ratio: 0,
  )
  wire.intersection("cin-xor2.zig", radius: ir, fill: c-edge)

  wire.wire(
    "and1-or",
    ("and1-port-out", "or1-port-in0"),
    color: c-edge,
    style: "dodge",
  )

  let j3 = lj(5.0, "and2-port-out")
  wire.wire("and2-out", ("and2-port-out", j3), color: c-edge)
  wire.wire(
    "and2-or",
    (j3, "or1-port-in1"),
    color: c-edge,
    style: "zigzag",
    zigzag-ratio: 0,
  )
  wire.intersection("and2-or.zig", radius: ir, fill: c-edge)

  wire.wire("s-out", ("xor2-port-out", lj(5.3, "xor2-port-out")), color: c-edge)
  wire.wire(
    "cout-out",
    ("or1-port-out", lj(7.8, "or1-port-out")),
    color: c-edge,
  )

  draw.content(lj(-2.1, "xor1-port-in0"), anchor: "east", text(
    size: s-node,
    fill: c-ink,
  )[$A$])
  draw.content(lj(-2.1, "and1-port-in1"), anchor: "east", text(
    size: s-node,
    fill: c-ink,
  )[$B$])
  draw.content((cin-pt.at(0) - 0.12, cin-pt.at(1)), anchor: "east", text(
    size: s-node,
    fill: c-ink,
  )[$C_"in"$])
  draw.content(lj(5.42, "xor2-port-out"), anchor: "west", text(
    size: s-node,
    fill: c-ink,
  )[$S$])
  draw.content(lj(7.92, "or1-port-out"), anchor: "west", text(
    size: s-node,
    fill: c-ink,
  )[$C_"out"$])
})

// ── SR-защёлка ──
// Обратная связь тёплым цветом: петля --- и есть смысл рисунка.
#let sr-latch = circuit({
  gate(element.gate-nor, 0, 1, "nor-top")
  gate(element.gate-nor, 0, -1, "nor-bot")

  wire.wire(
    "r-in",
    (lj(-2.0, "nor-top-port-in0"), "nor-top-port-in0"),
    color: c-edge,
  )
  wire.wire(
    "s-in",
    (lj(-2.0, "nor-bot-port-in1"), "nor-bot-port-in1"),
    color: c-edge,
  )

  wire.wire(
    "q-out",
    ("nor-top-port-out", lj(2.6, "nor-top-port-out")),
    color: c-edge,
  )
  wire.wire(
    "nq-out",
    ("nor-bot-port-out", lj(2.6, "nor-bot-port-out")),
    color: c-edge,
  )

  let fb-top-from = (1.9, 1.5)
  let fb-top-bend = (-0.3, -0.25)
  let fb-bot-from = (1.9, -0.5)
  let fb-bot-bend = (-0.3, 1.25)
  wire.wire("fb-top", (fb-top-from, fb-top-bend), color: c-hot)
  wire.wire("fb-top-in", (fb-top-bend, "nor-bot-port-in0"), color: c-hot)
  wire.wire("fb-bot", (fb-bot-from, fb-bot-bend), color: c-hot)
  wire.wire("fb-bot-in", (fb-bot-bend, "nor-top-port-in1"), color: c-hot)
  wire.intersection(fb-top-from, radius: ir, fill: c-hot)
  wire.intersection(fb-bot-from, radius: ir, fill: c-hot)

  draw.content(lj(-2.1, "nor-top-port-in0"), anchor: "east", text(
    size: s-node,
    fill: c-ink,
  )[$R$])
  draw.content(lj(-2.1, "nor-bot-port-in1"), anchor: "east", text(
    size: s-node,
    fill: c-ink,
  )[$S$])
  draw.content(lj(2.82, "nor-top-port-out"), anchor: "west", text(
    size: s-node,
    fill: c-ink,
  )[$Q$])
  draw.content(lj(2.82, "nor-bot-port-out"), anchor: "west", text(
    size: s-node,
    fill: c-ink,
  )[$overline(Q)$])
})

// ── Временная диаграмма D-защёлки ──
#let d-latch-timing = ccetz.canvas({
  let x(t) = t * 0.85
  let (yc, yd, yq) = (3.25, 2.15, 1.05)
  let h = 0.42
  let clock-stroke = (paint: c-accent, thickness: t-hi, cap: "round")
  let data-stroke = (paint: c-edge, thickness: t-hi, cap: "round")
  let out-stroke = (paint: c-hot, thickness: t-hi, cap: "round")
  let wave(points, stroke) = draw.line(..points, stroke: stroke)
  let level(y, hi) = if hi { y + h } else { y }

  for (a, b) in ((1.0, 2.2), (3.4, 4.6), (5.8, 7.0)) {
    draw.rect(
      (x(a), yq - 0.25),
      (x(b), yc + h + 0.25),
      fill: c-accent.transparentize(90%),
      stroke: none,
    )
  }

  let clock = (
    (x(0), level(yc, false)),
    (x(1.0), level(yc, false)),
    (x(1.0), level(yc, true)),
    (x(2.2), level(yc, true)),
    (x(2.2), level(yc, false)),
    (x(3.4), level(yc, false)),
    (x(3.4), level(yc, true)),
    (x(4.6), level(yc, true)),
    (x(4.6), level(yc, false)),
    (x(5.8), level(yc, false)),
    (x(5.8), level(yc, true)),
    (x(7.0), level(yc, true)),
    (x(7.0), level(yc, false)),
    (x(8.0), level(yc, false)),
  )
  let data = (
    (x(0), level(yd, false)),
    (x(0.5), level(yd, false)),
    (x(0.5), level(yd, true)),
    (x(2.8), level(yd, true)),
    (x(2.8), level(yd, false)),
    (x(4.0), level(yd, false)),
    (x(4.0), level(yd, true)),
    (x(5.2), level(yd, true)),
    (x(5.2), level(yd, false)),
    (x(6.4), level(yd, false)),
    (x(6.4), level(yd, true)),
    (x(8.0), level(yd, true)),
  )
  let out = (
    (x(0), level(yq, false)),
    (x(1.0), level(yq, false)),
    (x(1.0), level(yq, true)),
    (x(3.4), level(yq, true)),
    (x(3.4), level(yq, false)),
    (x(4.0), level(yq, false)),
    (x(4.0), level(yq, true)),
    (x(5.8), level(yq, true)),
    (x(5.8), level(yq, false)),
    (x(6.4), level(yq, false)),
    (x(6.4), level(yq, true)),
    (x(8.0), level(yq, true)),
  )

  wave(clock, clock-stroke)
  wave(data, data-stroke)
  wave(out, out-stroke)

  draw.content((x(0) - 0.15, yc + h / 2), anchor: "east", text(size: s-node, fill: c-accent)[$C$])
  draw.content((x(0) - 0.15, yd + h / 2), anchor: "east", text(size: s-node, fill: c-edge)[$D$])
  draw.content((x(0) - 0.15, yq + h / 2), anchor: "east", text(size: s-node, fill: c-hot)[$Q$])
})

// ── Схема D-триггера: две D-защёлки в противофазе ──
#let dff-schematic = ccetz.canvas({
  let data-stroke = (paint: c-edge, thickness: t-hi)
  let clock-stroke = (paint: c-accent, thickness: t-hi)
  let data-arrow = (end: "stealth", fill: c-edge)
  let latch(cx, title) = {
    draw.rect(
      (cx - 1.45, 0.55),
      (cx + 1.45, 1.85),
      radius: 4pt,
      fill: c-fl,
      stroke: c-bd + t-bd,
    )
    draw.content((cx, 1.2), text(size: s-cap, fill: c-ink)[#title])
  }

  latch(0, [1-я D-защёлка])
  latch(4.2, [2-я D-защёлка])

  draw.line((-2.4, 1.2), (-1.45, 1.2), stroke: data-stroke)
  draw.content((-2.55, 1.2), anchor: "east", text(size: s-node, fill: c-ink)[$D$])
  draw.line((1.45, 1.2), (2.75, 1.2), stroke: data-stroke, mark: data-arrow)
  draw.line((5.65, 1.2), (6.55, 1.2), stroke: data-stroke, mark: data-arrow)
  draw.content((6.7, 1.2), anchor: "west", text(size: s-node, fill: c-ink)[$Q$])

  // Такт проходит снизу; первая защёлка получает инверсию, вторая --- прямой сигнал.
  draw.line((-1.7, -1.05), (4.2, -1.05), stroke: clock-stroke)
  draw.content((-1.85, -1.05), anchor: "east", text(size: s-node, fill: c-accent)[$C$])

  draw.line((0, -1.05), (0, 0.7), stroke: clock-stroke)
  draw.circle((0, 0.625), radius: 0.075, fill: c-white, stroke: c-accent + t-bd)
  draw.circle((0, -1.05), radius: 0.055, fill: c-accent)
  draw.content((-0.18, 0.2), anchor: "east", text(size: s-cap, fill: c-accent)[$overline(C)$])

  draw.line((4.2, -1.05), (4.2, 0.55), stroke: clock-stroke)
  draw.circle((4.2, -1.05), radius: 0.055, fill: c-accent)
  draw.content((4.4, 0.2), anchor: "west", text(size: s-cap, fill: c-accent)[$C$])
})

// ── Временная диаграмма D-триггера ──
#let dff-timing = ccetz.canvas({
  let x(t) = t * 0.95
  let (yc, yd, yq) = (3.35, 2.3, 1.05)
  let h = 0.42
  let pd = 0.28
  let clock-stroke = (paint: c-accent, thickness: t-hi, cap: "round")
  let data-stroke = (paint: c-edge, thickness: t-hi, cap: "round")
  let out-stroke = (paint: c-hot, thickness: t-hi, cap: "round")
  let wave(points, stroke) = draw.line(..points, stroke: stroke)
  let level(y, hi) = if hi { y + h } else { y }

  for t in (1.0, 3.0, 5.0) {
    draw.line(
      (x(t), yq - 0.22),
      (x(t), yc + h + 0.25),
      stroke: (paint: c-muted, thickness: t-hr, dash: "dashed"),
    )
  }

  let clock = (
    (x(0), level(yc, false)),
    (x(1.0), level(yc, false)),
    (x(1.0), level(yc, true)),
    (x(2.0), level(yc, true)),
    (x(2.0), level(yc, false)),
    (x(3.0), level(yc, false)),
    (x(3.0), level(yc, true)),
    (x(4.0), level(yc, true)),
    (x(4.0), level(yc, false)),
    (x(5.0), level(yc, false)),
    (x(5.0), level(yc, true)),
    (x(6.0), level(yc, true)),
    (x(6.0), level(yc, false)),
    (x(7.0), level(yc, false)),
  )
  let data = (
    (x(0), level(yd, false)),
    (x(0.4), level(yd, false)),
    (x(0.4), level(yd, true)),
    (x(1.8), level(yd, true)),
    (x(1.8), level(yd, false)),
    (x(2.6), level(yd, false)),
    (x(2.6), level(yd, true)),
    (x(4.2), level(yd, true)),
    (x(4.2), level(yd, false)),
    (x(5.8), level(yd, false)),
    (x(5.8), level(yd, true)),
    (x(7.0), level(yd, true)),
  )
  let out = (
    (x(0), level(yq, false)),
    (x(1 + pd), level(yq, false)),
    (x(1 + pd), level(yq, true)),
    (x(5 + pd), level(yq, true)),
    (x(5 + pd), level(yq, false)),
    (x(7.0), level(yq, false)),
  )

  wave(clock, clock-stroke)
  wave(data, data-stroke)
  wave(out, out-stroke)

  let mark-y = yq + h + 0.25
  let tick = 0.06
  let guide-stroke = (paint: c-muted, thickness: t-hr)
  draw.line((x(1), mark-y), (x(1 + pd), mark-y), stroke: guide-stroke)
  draw.line((x(1), mark-y - tick), (x(1), mark-y + tick), stroke: guide-stroke)
  draw.line((x(1 + pd), mark-y - tick), (x(1 + pd), mark-y + tick), stroke: guide-stroke)
  draw.content(
    (x(1 + pd) + 0.06, mark-y + 0.12),
    anchor: "west",
    text(size: s-cap, fill: c-muted)[$t_"pd"$],
  )

  draw.content((x(0) - 0.15, yc + h / 2), anchor: "east", text(size: s-node, fill: c-accent)[$C$])
  draw.content((x(0) - 0.15, yd + h / 2), anchor: "east", text(size: s-node, fill: c-edge)[$D$])
  draw.content((x(0) - 0.15, yq + h / 2), anchor: "east", text(size: s-node, fill: c-hot)[$Q$])
})

// ── Счётчик: регистр и сумматор в петле ──
#let counter-loop = ccetz.canvas({
  let signal = (paint: c-edge, thickness: t-hi)
  let clock-stroke = (paint: c-accent, thickness: t-hi)
  let arrow = (end: "stealth", fill: c-edge)
  let clock-arrow = (end: "stealth", fill: c-accent)
  let block(from, to, title, sub: none, fill: c-fl) = {
    draw.rect(from, to, radius: 4pt, fill: fill, stroke: c-bd + t-bd)
    let cx = (from.at(0) + to.at(0)) / 2
    let cy = (from.at(1) + to.at(1)) / 2
    if sub == none {
      draw.content((cx, cy), text(size: s-node, fill: c-ink)[#title])
    } else {
      draw.content((cx, cy + 0.16), text(size: s-node, fill: c-ink)[#title])
      draw.content((cx, cy - 0.22), text(size: s-cap, fill: c-muted)[#sub])
    }
  }

  block((0, 0.8), (2.6, 2.0), [регистр], sub: [$n$ D-триггеров])
  block((3.8, 0.8), (6.4, 2.0), [сумматор], sub: [$+1$], fill: c-conn)

  draw.line((2.6, 1.4), (3.8, 1.4), stroke: signal, mark: arrow)
  draw.content((3.2, 1.62), text(size: s-node, fill: c-ink)[$Q$])

  draw.line((5.1, 2.85), (5.1, 2.0), stroke: signal, mark: arrow)
  draw.content((4.9, 2.45), anchor: "east", text(size: s-node, fill: c-ink)[$1$])

  draw.line((1.3, 2.85), (1.3, 2.0), stroke: clock-stroke, mark: clock-arrow)
  draw.content((1.1, 2.45), anchor: "east", text(size: s-node, fill: c-accent)[$C$])

  draw.line(
    (6.4, 1.4),
    (7.2, 1.4),
    (7.2, -0.35),
    (-1.0, -0.35),
    (-1.0, 1.4),
    (0, 1.4),
    stroke: signal,
    mark: arrow,
  )
  draw.content((3.2, -0.12), text(size: s-node, fill: c-ink)[$Q + 1$])
})

// ── Мультиплексор 4 -> 1 ──
#let multiplexer-4to1 = circuit({
  let bw = 1.2
  let bh = 1.2
  let ys = (4.5, 3.0, 1.5, 0.0)
  let terms = (
    ($overline(S_1)$, $overline(S_0)$),
    ($overline(S_1)$, $S_0$),
    ($S_1$, $overline(S_0)$),
    ($S_1$, $S_0$),
  )
  let stub(port, label) = {
    wire.wire("stub-" + port, (lj(2.95, port), port), color: c-edge)
    draw.content(lj(2.85, port), anchor: "east", text(
      size: s-cap,
      fill: c-ink,
    )[#label])
  }

  for (i, y) in ys.enumerate() {
    gate(element.gate-and, 4.0, y, "and" + str(i), w: bw, h: bh, inputs: 3)
    stub("and" + str(i) + "-port-in0", $D_#i$)
    let (a, b) = terms.at(i)
    stub("and" + str(i) + "-port-in1", a)
    stub("and" + str(i) + "-port-in2", b)
  }

  gate(element.gate-or, 6.4, 0.6, "or", w: bw, h: 3.0, inputs: 4)

  for i in range(4) {
    let and-port = "and" + str(i) + "-port-out"
    let or-port = "or-port-in" + str(i)
    let mid = if i in (0, 2) { 5.75 } else { 5.65 }
    wire.wire("w" + str(i) + "a", (and-port, lj(mid, and-port)), color: c-edge)
    wire.wire("w" + str(i) + "b", (lj(mid, and-port), lj(mid, or-port)), color: c-edge)
    wire.wire("w" + str(i) + "c", (lj(mid, or-port), or-port), color: c-edge)
  }

  wire.wire("y-out", ("or-port-out", lj(8.55, "or-port-out")), color: c-edge)
  draw.content(lj(8.65, "or-port-out"), anchor: "west", text(
    size: s-node,
    fill: c-ink,
  )[$Y$])
})

// ── Раскладка binary64 ──
#let ieee754-layout = ccetz.canvas({
  let total = 11.0
  let h = 1.1
  let sign-w = 1.1
  let exp-w = 2.8
  let x1 = sign-w
  let x2 = sign-w + exp-w

  draw.rect((0, h), (x1, 0), fill: c-conn, stroke: none)
  draw.rect((x1, h), (x2, 0), fill: c-fl, stroke: none)
  draw.rect((x2, h), (total, 0), fill: c-atom, stroke: none)
  draw.rect((0, h), (total, 0), fill: none, stroke: c-bd + t-bd)
  draw.line((x1, 0), (x1, h), stroke: c-bd + t-bd)
  draw.line((x2, 0), (x2, h), stroke: c-bd + t-bd)

  let cx1 = x1 / 2
  let cx2 = (x1 + x2) / 2
  let cx3 = (x2 + total) / 2
  for (cx, sym, name, bits, range) in (
    (cx1, $s$, [знак], [1 бит], [бит 63]),
    (cx2, $E$, [порядок], [11 бит], [биты 62--52]),
    (cx3, $f$, [дробная часть], [52 бита], [биты 51--0]),
  ) {
    draw.content((cx, 0.72), text(size: s-node, fill: c-ink)[#sym])
    draw.content((cx, 0.24), text(size: s-tiny, fill: c-muted)[#name])
    draw.content((cx, h + 0.12), anchor: "south", text(size: s-tiny, fill: c-muted)[#bits])
    draw.content((cx, -0.12), anchor: "north", text(size: s-tiny, fill: c-muted)[#range])
  }
})

// ── Шаг представимых чисел binary64 ──
#let ieee754-scale = ccetz.canvas({
  let ay = 1.15
  let tick-h = 0.25
  let edge = (paint: c-edge, thickness: t-ed)
  let gap-stroke = (paint: c-muted, thickness: t-hr, dash: "dashed")

  let segment(x0, x1, count) = {
    draw.line((x0, ay), (x1, ay), stroke: edge)
    for i in range(count + 1) {
      let x = x0 + (x1 - x0) * i / count
      draw.line((x, ay), (x, ay + tick-h), stroke: edge)
    }
  }

  segment(0.3, 2.3, 10)
  draw.line((2.3, ay), (2.9, ay), stroke: gap-stroke)
  segment(2.9, 4.9, 10)
  segment(4.9, 6.9, 5)
  segment(6.9, 9.3, 3)
  draw.line((9.3, ay), (9.9, ay), stroke: gap-stroke)

  let label(x, y, anchor, size, fill, body) = draw.content(
    (x, y),
    anchor: anchor,
    text(size: size, fill: fill)[#body],
  )

  label(1.3, 1.65, "south", s-tiny, c-ink, [$[0, 2^(-1022))$])
  label(1.3, 2.25, "south", s-cap, c-ink, [субнормальные])
  label(1.3, 0.72, "north", s-tiny, c-muted, [шаг $2^(-1074)$])

  label(3.9, 1.65, "south", s-tiny, c-ink, [$[1, 2)$])
  label(5.9, 1.65, "south", s-tiny, c-ink, [$[2, 4)$])
  label(8.1, 1.65, "south", s-tiny, c-ink, [$[4, 8)$])
  label(6.1, 2.25, "south", s-cap, c-ink, [нормализованные])
  label(3.9, 0.72, "north", s-tiny, c-muted, [шаг $2^(-52)$])
  label(5.9, 0.72, "north", s-tiny, c-muted, [шаг $2^(-51)$])
  label(8.1, 0.72, "north", s-tiny, c-muted, [шаг $2^(-50)$])

  label(2.6, 1.5, "south", s-tiny, c-muted, [$dots.c$])
  label(9.6, 1.5, "south", s-tiny, c-muted, [$dots.c$])

  draw.rect((9.9, 1.95), (12.9, 0.35), fill: c-conn, stroke: c-bd + t-bd, radius: 4pt)
  label(11.4, 1.65, "south", s-cap, c-ink, [особые значения])
  label(11.4, 1.22, "south", s-tiny, c-ink, [$plus.minus infinity$: переполнение])
  label(11.4, 0.88, "south", s-tiny, c-ink, [`NaN`: недопустимая])
  label(11.4, 0.62, "south", s-tiny, c-ink, [операция])
})

// ── Функции vs схемы ──
#let functions-vs-circuits = ccetz.canvas({
  let w = 7.0
  let h = 4.2
  draw.rect(
    (-w / 2, -h / 2),
    (w / 2, h / 2),
    fill: c-fl,
    stroke: c-bd + t-bd,
    name: "all",
  )
  draw.content((0, 1.0), text(size: s-cap, fill: c-ink)[все функции])
  draw.content((0, 0.25), text(size: s-node, fill: c-ink)[$2^(2^n)$])

  let sw = 2.8
  let sh = 1.4
  let sx = w / 2 - sw / 2 - 0.5
  let sy = -h / 2 + sh / 2 + 0.6
  draw.rect(
    (sx - sw / 2, sy - sh / 2),
    (sx + sw / 2, sy + sh / 2),
    fill: c-conn,
    stroke: c-bd + t-bd,
    name: "small",
  )
  draw.content((sx, sy + 0.25), text(size: s-tiny, fill: c-ink)[малые схемы])
  draw.content((sx, sy - 0.3), text(
    size: s-cap,
    fill: c-ink,
  )[$(t (n + s)^2)^s$])
})

// ── Сумматор с последовательным переносом ──
#let ripple-carry = ccetz.canvas({
  let signal = (paint: c-edge, thickness: t-hi)
  let signal-arrow = (end: "stealth", fill: c-edge)
  let carry = (paint: c-hot, thickness: t-hi)
  let carry-arrow = (end: "stealth", fill: c-hot)
  let step = 2.55
  let bw = 1.5
  let bh = 1.3
  let cy = -0.18

  for i in range(4) {
    let x = i * step
    draw.rect(
      (x - bw / 2, bh / 2),
      (x + bw / 2, -bh / 2),
      radius: 4pt,
      fill: c-fl,
      stroke: c-bd + t-bd,
    )
    draw.content((x, 0.25), text(size: s-node, fill: c-ink)[$F_#i$])

    for (dx, name) in ((-0.32, $a_#i$), (0.32, $b_#i$)) {
      draw.line(
        (x + dx, bh / 2 + 0.48),
        (x + dx, bh / 2),
        stroke: signal,
        mark: signal-arrow,
      )
      draw.content(
        (x + dx, bh / 2 + 0.62),
        anchor: "south",
        text(size: s-cap, fill: c-ink)[#name],
      )
    }

    draw.line((x, -bh / 2), (x, -bh / 2 - 0.48), stroke: signal, mark: signal-arrow)
    draw.content(
      (x, -bh / 2 - 0.62),
      anchor: "north",
      text(size: s-cap, fill: c-ink)[$s_#i$],
    )

    if i == 0 {
      draw.line(
        (x - bw / 2 - 0.55, cy),
        (x - bw / 2, cy),
        stroke: carry,
        mark: carry-arrow,
      )
      draw.content(
        (x - bw / 2 - 0.7, cy),
        anchor: "east",
        text(size: s-cap, fill: c-hot)[$c_0$],
      )
    } else {
      draw.line(
        (x - step + bw / 2, cy),
        (x - bw / 2, cy),
        stroke: carry,
        mark: carry-arrow,
      )
      draw.content(
        (x - step / 2, cy + 0.17),
        text(size: s-cap, fill: c-hot)[$c_#i$],
      )
    }
    if i == 3 {
      draw.line(
        (x + bw / 2, cy),
        (x + bw / 2 + 0.55, cy),
        stroke: carry,
        mark: carry-arrow,
      )
      draw.content(
        (x + bw / 2 + 0.7, cy),
        anchor: "west",
        text(size: s-cap, fill: c-hot)[$c_4$],
      )
    }
  }
})

// ── Сумматор с опережающим переносом ──
#let carry-lookahead = ccetz.canvas({
  let signal = (paint: c-edge, thickness: t-hi)
  let signal-arrow = (end: "stealth", fill: c-edge)
  let carry = (paint: c-hot, thickness: t-hi)
  let carry-arrow = (end: "stealth", fill: c-hot)
  let centers = (0.0, 2.5, 5.0, 7.5)
  let bw = 1.9
  let bh = 1.3
  let by = 2.4
  let cla-top = 0.15
  let cla-bot = -1.35

  draw.rect(
    (-1.05, cla-top),
    (8.6, cla-bot),
    radius: 4pt,
    fill: c-conn,
    stroke: c-bd + t-bd,
  )
  draw.content(
    (3.78, -0.42),
    text(size: s-node, fill: c-ink)[блок опережающего переноса],
  )
  draw.content(
    (3.78, -0.82),
    text(size: s-cap, fill: c-muted)[AND/OR-формулы для $c_1, dots.c, c_4$],
  )

  for (i, x) in centers.enumerate() {
    draw.rect(
      (x - bw / 2, by + bh / 2),
      (x + bw / 2, by - bh / 2),
      radius: 4pt,
      fill: c-fl,
      stroke: c-bd + t-bd,
    )
    draw.content((x, by), text(size: s-cap, fill: c-ink)[разряд #i])

    for (dx, name) in ((-0.36, $a_#i$), (0.36, $b_#i$)) {
      draw.line(
        (x + dx, by + bh / 2 + 0.5),
        (x + dx, by + bh / 2),
        stroke: signal,
        mark: signal-arrow,
      )
      draw.content(
        (x + dx, by + bh / 2 + 0.62),
        anchor: "south",
        text(size: s-cap, fill: c-ink)[#name],
      )
    }

    draw.line((x, by - bh / 2), (x, 1.14), stroke: signal, mark: signal-arrow)
    draw.content((x, 1.03), anchor: "north", text(size: s-cap, fill: c-ink)[$s_#i$])

    draw.line(
      (x + 0.72, by - bh / 2),
      (x + 0.72, cla-top),
      stroke: signal,
      mark: signal-arrow,
    )
    draw.content(
      (x + 0.84, 0.72),
      anchor: "west",
      text(size: s-cap, fill: c-ink)[$g_#i, p_#i$],
    )

    if i > 0 {
      draw.line(
        (x - 0.72, cla-top),
        (x - 0.72, by - bh / 2),
        stroke: carry,
        mark: carry-arrow,
      )
      draw.content(
        (x - 0.84, 1.32),
        anchor: "east",
        text(size: s-cap, fill: c-hot)[$c_#i$],
      )
    }
  }

  draw.line((-1.85, 0.95), (-0.72, 0.95), stroke: carry)
  draw.circle((-0.72, 0.95), radius: 0.05, fill: c-hot)
  draw.line(
    (-0.72, 0.95),
    (-0.72, by - bh / 2),
    stroke: carry,
    mark: carry-arrow,
  )
  draw.line(
    (-0.72, 0.95),
    (-0.72, cla-top),
    stroke: carry,
    mark: carry-arrow,
  )
  draw.content(
    (-2.0, 0.95),
    anchor: "east",
    text(size: s-cap, fill: c-hot)[$c_0$],
  )

  draw.line((8.6, -0.6), (9.45, -0.6), stroke: carry, mark: carry-arrow)
  draw.content(
    (9.6, -0.6),
    anchor: "west",
    text(size: s-cap, fill: c-hot)[$c_4$],
  )
})

// ── Дерево объединения блоков опережающего переноса ──
#let carry-tree = ccetz.canvas({
  let step = 1.8
  let bh = 0.95
  let leaf-w = 1.75
  let bw = 1.6

  let box(name, cx, cy, w, fill) = {
    draw.rect(
      (cx - w / 2, cy - bh / 2),
      (cx + w / 2, cy + bh / 2),
      radius: 4pt,
      fill: fill,
      stroke: c-bd + t-bd,
      name: name,
    )
  }

  let label(cx, cy, body) = draw.content((cx, cy), text(
    size: s-node,
    fill: c-ink,
  )[#body])

  // Каждый внутренний узел --- середина своих двух детей.
  let leaf-x = range(8).map(i => i * step)
  let l1-x = range(4).map(i => (leaf-x.at(2 * i) + leaf-x.at(2 * i + 1)) / 2)
  let l2-x = range(2).map(i => (l1-x.at(2 * i) + l1-x.at(2 * i + 1)) / 2)
  let root-x = (l2-x.at(0) + l2-x.at(1)) / 2
  let y = (0.0, 1.8, 3.6, 5.4)

  // ── Листья: биты 0..7 с их g_i, p_i ──
  for i in range(8) {
    box("leaf-" + str(i), leaf-x.at(i), y.at(0), leaf-w, c-atom)
    label(leaf-x.at(i), y.at(0) + 0.18, [$g_#i$, $p_#i$])
    label(leaf-x.at(i), y.at(0) - 0.25, [$#i$])
  }

  // ── Уровень 1: блоки по 2 бита ──
  for i in range(4) {
    let lo = 2 * i
    box("l1-" + str(i), l1-x.at(i), y.at(1), bw, c-conn)
    label(l1-x.at(i), y.at(1) + 0.18, [$G$, $P$])
    label(l1-x.at(i), y.at(1) - 0.25, [#lo:#(lo + 1)])
  }

  // ── Уровень 2: блоки по 4 бита ──
  for i in range(2) {
    let lo = 4 * i
    box("l2-" + str(i), l2-x.at(i), y.at(2), bw, c-conn)
    label(l2-x.at(i), y.at(2) + 0.18, [$G$, $P$])
    label(l2-x.at(i), y.at(2) - 0.25, [#lo:#(lo + 3)])
  }

  // ── Корень: весь байт [0:7] ──
  box("root", root-x, y.at(3), bw, c-conn)
  label(root-x, y.at(3) + 0.18, [$G$, $P$])
  label(root-x, y.at(3) - 0.25, [0:7])

  // ── Рёбра ──
  for i in range(4) {
    draw.line("leaf-" + str(2 * i), "l1-" + str(i), stroke: c-edge + t-ed)
    draw.line("leaf-" + str(2 * i + 1), "l1-" + str(i), stroke: c-edge + t-ed)
  }
  for i in range(2) {
    draw.line("l1-" + str(2 * i), "l2-" + str(i), stroke: c-edge + t-ed)
    draw.line("l1-" + str(2 * i + 1), "l2-" + str(i), stroke: c-edge + t-ed)
  }
  draw.line("l2-0", "root", stroke: c-edge + t-ed)
  draw.line("l2-1", "root", stroke: c-edge + t-ed)

  // Формула объединения одна на все внутренние узлы.
  draw.content(
    (root-x, y.at(3) + 0.95),
    text(size: s-cap, fill: c-muted)[
      на каждом объединении: $G = G_"hi" or (P_"hi" and G_"lo")$, $P = P_"hi" and P_"lo"$
    ],
  )

  // Номер уровня слева от каждого ряда: уровни дерева = глубина схемы.
  for lvl in range(4) {
    draw.content((-0.35, y.at(lvl)), anchor: "east", text(
      size: s-tiny,
      fill: c-muted,
    )[#lvl])
  }
})

// ── Включение классов ──
#let class-inclusion = ccetz.canvas({
  let all-w = 7.8
  let all-h = 5.0
  draw.rect(
    (-all-w / 2, -all-h / 2),
    (all-w / 2, all-h / 2),
    fill: c-fl,
    stroke: c-bd + t-bd,
    name: "all",
  )
  draw.content((0, 2.1), text(size: s-cap, fill: c-muted)[все языки])

  draw.rect(
    (-2.4, -1.8),
    (3.0, 1.9),
    radius: 12pt,
    fill: c-conn,
    stroke: c-bd + t-bd,
    name: "ppoly",
  )
  draw.content((0.3, 1.45), text(size: s-cap, fill: c-ink)[$"P/poly"$])

  draw.rect(
    (-1.55, -1.05),
    (0.75, 0.65),
    radius: 8pt,
    fill: c-white,
    stroke: c-bd + t-bd,
    name: "p",
  )
  draw.content((-0.4, -0.2), text(size: s-cap, fill: c-ink)[$P$])

  draw.content((1.8, 0.15), text(size: s-tiny, fill: c-muted)[неразрешимые])
  draw.content((1.8, -0.3), text(size: s-tiny, fill: c-muted)[языки])
})

// ── Митер ──
#let miter = ccetz.canvas({
  let signal = (paint: c-edge, thickness: t-hi)
  let signal-arrow = (end: "stealth", fill: c-edge)
  let out-stroke = (paint: c-hot, thickness: t-hi)
  let out-arrow = (end: "stealth", fill: c-hot)
  let block(from, to, title, sub: none, fill: c-fl) = {
    draw.rect(from, to, radius: 4pt, fill: fill, stroke: c-bd + t-bd)
    let cx = (from.at(0) + to.at(0)) / 2
    let cy = (from.at(1) + to.at(1)) / 2
    if sub == none {
      draw.content((cx, cy), text(size: s-node, fill: c-ink)[#title])
    } else {
      draw.content((cx, cy + 0.14), text(size: s-node, fill: c-ink)[#title])
      draw.content((cx, cy - 0.21), text(size: s-cap, fill: c-muted)[#sub])
    }
  }

  draw.line((-2.0, 0), (-1.0, 0), stroke: signal)
  draw.circle((-1.0, 0), radius: 0.055, fill: c-edge)
  draw.line((-1.0, 1.27), (-1.0, -1.27), stroke: signal)
  draw.line((-1.0, 1.27), (0, 1.27), stroke: signal, mark: signal-arrow)
  draw.line((-1.0, -1.27), (0, -1.27), stroke: signal, mark: signal-arrow)
  draw.content(
    (-2.15, 0),
    anchor: "east",
    text(size: s-node, fill: c-ink)[$x_1, dots.c, x_n$],
  )

  block((0, 0.62), (2.5, 1.92), [$C_1$])
  block((0, -1.92), (2.5, -0.62), [$C_2$])

  draw.line(
    (2.5, 1.27),
    (3.15, 1.27),
    (3.15, 0.3),
    (3.55, 0.3),
    stroke: signal,
    mark: signal-arrow,
  )
  draw.line(
    (2.5, -1.27),
    (3.15, -1.27),
    (3.15, -0.3),
    (3.55, -0.3),
    stroke: signal,
    mark: signal-arrow,
  )
  draw.content((2.98, 1.53), text(size: s-cap, fill: c-ink)[$f_1, dots.c, f_k$])
  draw.content((2.98, -1.53), text(size: s-cap, fill: c-ink)[$g_1, dots.c, g_k$])

  block(
    (3.55, -0.55),
    (5.25, 0.55),
    [XOR],
    sub: [$k$ вентилей],
    fill: c-conn,
  )
  draw.line((5.25, 0), (6.4, 0), stroke: signal, mark: signal-arrow)
  draw.content((5.82, 0.28), text(size: s-cap, fill: c-ink)[$d_1, dots.c, d_k$])

  block(
    (6.4, -0.55),
    (8.0, 0.55),
    [OR],
    sub: [дерево],
    fill: c-conn,
  )
  draw.line((8.0, 0), (9.0, 0), stroke: out-stroke, mark: out-arrow)
  draw.content((9.15, 0), anchor: "west", text(size: s-node, fill: c-hot)[$m$])
})
