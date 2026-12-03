// Карты Карно: единый сеточный примитив и готовые примеры для лекции 13.
#import "@preview/cetz:0.5.2": canvas, draw
#import "style.typ": *

#let k-grid = (paint: ink-soft, thickness: 0.4pt)

#let kmap-badge(n, tone, ghost: false, size: 0.4cm, baseline: 0cm) = box(
  width: size,
  height: size,
  radius: 50%,
  fill: if ghost { white } else { tone },
  stroke: if ghost {
    (paint: tone, thickness: 0.8pt)
  } else {
    none
  },
  inset: 0pt,
  baseline: baseline,
  align(
    center + horizon,
    text(
      size: 0.8em,
      fill: if ghost { tone } else { white },
      weight: "bold",
    )[#n],
  ),
)

#let kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("0", "1"),
  values: (),
  cell-labels: (),
  groups: (),
  legend: (),
  row-name: [],
  col-name: [],
  s: 0.8,
  value-size: 1.2em,
  cell-label-size: 0.8em,
) = canvas({
  let nr = rows.len()
  let nc = cols.len()

  let value(i, j) = {
    let row = if i < values.len() { values.at(i) } else { () }
    if j < row.len() { row.at(j) } else { "" }
  }
  let cell-label(i, j) = {
    let row = if i < cell-labels.len() { cell-labels.at(i) } else { () }
    if j < row.len() { row.at(j) } else { "" }
  }

  let badges = ()
  for (gi, group) in groups.enumerate() {
    let do-fill = if "fill" in group { group.fill } else { true }
    let do-badge = if "badge" in group { group.badge } else { true }
    let is-ghost = if "ghost" in group { group.ghost } else { false }
    let badge-pos = if "badge-pos" in group { group.badge-pos } else {
      "top-right"
    }
    let wrap = if "wrap" in group { group.wrap } else { none }
    let frame-stroke = if is-ghost {
      (paint: group.tone, thickness: 2pt, dash: "dashed")
    } else {
      (paint: group.tone, thickness: 2pt)
    }
    for (ri, r) in group.rects.enumerate() {
      let (r1, c1, r2, c2) = r
      let lo = (c1 * s + 0.1, -r1 * s - 0.1)
      let hi = ((c2 + 1) * s - 0.1, -(r2 + 1) * s + 0.1)
      let (lx, ly) = lo
      let (hx, hy) = hi
      let fill-tone = if do-fill and not is-ghost {
        group.tone.transparentize(90%)
      } else {
        none
      }
      let open-left = wrap == "horizontal" and c1 == 0
      let open-right = wrap == "horizontal" and c2 == nc - 1
      if open-left or open-right {
        draw.rect(lo, hi, radius: 4pt, fill: fill-tone, stroke: none)
        if not open-left {
          draw.line((lx, hy), (lx, ly), stroke: frame-stroke)
        }
        if not open-right {
          draw.line((hx, hy), (hx, ly), stroke: frame-stroke)
        }
        draw.line((lx, hy), (hx, hy), stroke: frame-stroke)
        draw.line((lx, ly), (hx, ly), stroke: frame-stroke)
      } else {
        draw.rect(lo, hi, radius: 4pt, fill: fill-tone, stroke: frame-stroke)
      }
      if ri == 0 and do-badge {
        let bx = if badge-pos in ("left", "top-left", "bottom-left") {
          c1 * s + 0.2
        } else {
          (c2 + 1) * s - 0.2
        }
        let by = if badge-pos in ("bottom-left", "bottom-right") {
          -(r2 + 1) * s + 0.2
        } else if badge-pos in ("left", "right") {
          -(r1 + (r2 - r1 + 1) / 2) * s
        } else {
          -r1 * s - 0.2
        }
        badges.push((
          bx,
          by,
          gi + 1,
          group.tone,
          is-ghost,
        ))
      }
    }
  }

  for i in range(nr + 1) {
    draw.line((0, -i * s), (nc * s, -i * s), stroke: k-grid)
  }
  for j in range(nc + 1) {
    draw.line((j * s, 0), (j * s, -nr * s), stroke: k-grid)
  }
  draw.line((0, 0), (nc * s, 0), stroke: 0.8pt + ink-soft)
  draw.line((0, 0), (0, -nr * s), stroke: 0.8pt + ink-soft)

  for i in range(nr) {
    for j in range(nc) {
      let pos = (j * s + s / 2, -(i + 0.5) * s)
      let val = value(i, j)
      if val != "" {
        let is-one = val == "1"
        let is-dc = val == "×" or val == "X"
        draw.content(
          pos,
          text(
            size: value-size,
            weight: if is-one or is-dc { "bold" } else { "regular" },
            fill: if is-dc { amber } else { ink },
          )[#val],
        )
      }
      let lab = cell-label(i, j)
      if lab != "" {
        draw.content(
          (j * s + 0.1, -i * s - 0.1),
          anchor: "north-west",
          text(size: cell-label-size, fill: ink-soft)[#lab],
        )
      }
    }
  }

  for (x, y, n, tone, ghost) in badges {
    draw.content((x, y), anchor: "center", kmap-badge(n, tone, ghost: ghost))
  }

  for (i, lab) in rows.enumerate() {
    draw.content(
      (-0.2, -(i + 0.5) * s),
      anchor: "east",
      text(size: 0.8em, fill: ink)[#lab],
    )
  }
  for (j, lab) in cols.enumerate() {
    draw.content(
      (j * s + s / 2, 0.2),
      anchor: "south",
      text(size: 0.8em, fill: ink)[#lab],
    )
  }

  if col-name != [] {
    draw.content((nc * s / 2, 0.5), text(size: 0.8em, fill: ink)[#col-name])
  }
  if row-name != [] {
    draw.content((-1, -nr * s / 2), text(size: 0.8em, fill: ink)[#row-name])
  }

  for (k, entry) in legend.enumerate() {
    let x = nc * s + 0.5
    let y = -0.5 - k * 0.8
    let tone = entry.at(1)
    draw.content((x, y), anchor: "west", [
      #grid(
        columns: (0.5cm, 0.8cm, auto),
        column-gutter: 0.1cm,
        align: (left, left, left),
        if k == 0 { [$f$] } else { [] },
        if k == 0 { [$=$] } else { [$or$] },
        [
          #kmap-badge(k + 1, tone, size: 0.4cm)
          #h(0.1cm)
          #text(size: 1em, fill: tone)[#entry.at(0)]
        ],
      )
    ])
  }
})

// Пустая карта трёх переменных: в клетках — битовые строки.
#let kmap-3var-empty = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("0", "1"),
  cell-labels: (
    ("000", "100"),
    ("001", "101"),
    ("011", "111"),
    ("010", "110"),
  ),
  groups: ((rects: ((2, 1, 3, 1),), tone: cool, badge: false),),
  row-name: $y z$,
  col-name: $x$,
  s: 0.9,
  cell-label-size: 0.8em,
)

// Пустая карта четырёх переменных: в клетках — номера минтермов.
#let kmap-4var-empty = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("00", "01", "11", "10"),
  cell-labels: (
    ("0", "4", "12", "8"),
    ("1", "5", "13", "9"),
    ("3", "7", "15", "11"),
    ("2", "6", "14", "10"),
  ),
  row-name: $y z$,
  col-name: $w x$,
  s: 0.9,
  cell-label-size: 0.8em,
)

// f = x y: две соседние единицы в правой колонке.
#let kmap-3var-and = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("0", "1"),
  values: (("0", "0"), ("0", "0"), ("0", "1"), ("0", "1")),
  groups: ((rects: ((2, 1, 3, 1),), tone: cool),),
  legend: (($x y$, cool),),
  row-name: $y z$,
  col-name: $x$,
  s: 0.9,
  cell-label-size: 0.8em,
)

// Группа через край: единицы на левом и правом краях, две верхние строки.
#let kmap-4var-wrap = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("00", "01", "11", "10"),
  values: (
    ("1", "0", "0", "1"),
    ("1", "0", "0", "1"),
    ("0", "0", "0", "0"),
    ("0", "0", "0", "0"),
  ),
  groups: (
    (rects: ((0, 0, 1, 0), (0, 3, 1, 3)), tone: cool, wrap: "horizontal"),
  ),
  legend: (($overline(x) overline(y)$, cool),),
  row-name: $y z$,
  col-name: $w x$,
  s: 0.8,
  value-size: 1.2em,
  cell-label-size: 0.8em,
)

// f = \bar w \bar x or y z: столбец и строка, обе группы существенны.
#let kmap-4var-example = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("00", "01", "11", "10"),
  values: (
    ("1", "0", "0", "0"),
    ("1", "0", "0", "0"),
    ("1", "1", "1", "1"),
    ("1", "0", "0", "0"),
  ),
  groups: (
    (rects: ((0, 0, 3, 0),), tone: cool),
    (rects: ((2, 0, 2, 3),), tone: green),
  ),
  legend: (($overline(w) overline(x)$, cool), ($y z$, green)),
  row-name: $y z$,
  col-name: $w x$,
  s: 0.8,
  value-size: 1.2em,
  cell-label-size: 0.8em,
)

// Пустая карта трёх переменных без выделенной группы.
#let kmap-3var-plain = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("0", "1"),
  cell-labels: (
    ("000", "100"),
    ("001", "101"),
    ("011", "111"),
    ("010", "110"),
  ),
  row-name: $y z$,
  col-name: $x$,
  s: 0.8,
  cell-label-size: 0.7em,
)

// Пять переменных: два слоя по четыре переменные.
#let kmap-5var-layers = {
  let values = (
    ("0", "0", "0", "0"),
    ("0", "0", "0", "0"),
    ("0", "1", "1", "0"),
    ("0", "1", "1", "0"),
  )
  let layer(level) = [
    #text(0.82em, fill: ink)[$v = #level$]
    #v(0.2em, weak: true)
    #kmap(
      rows: ("00", "01", "11", "10"),
      cols: ("00", "01", "11", "10"),
      values: values,
      groups: ((rects: ((2, 1, 3, 2),), tone: cool, badge: false),),
      row-name: $y z$,
      col-name: $w x$,
      s: 0.72,
      value-size: 1em,
      cell-label-size: 0.6em,
    )
  ]
  grid(
    columns: (auto, auto),
    column-gutter: 1.2em,
    align: center,
    layer(0), layer(1),
  )
}

// f = x: вся правая колонка.
#let kmap-3var-x = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("0", "1"),
  values: (("0", "1"), ("0", "1"), ("0", "1"), ("0", "1")),
  groups: ((rects: ((0, 1, 3, 1),), tone: green),),
  legend: (($x$, green),),
  row-name: $y z$,
  col-name: $x$,
  s: 0.8,
  value-size: 1.2em,
  cell-label-size: 0.8em,
)


// f = z or x y: пример входа и выхода Espresso.
#let kmap-3var-espresso = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("0", "1"),
  values: (("0", "0"), ("1", "1"), ("1", "1"), ("0", "1")),
  groups: (
    (rects: ((1, 0, 2, 1),), tone: cool),
    (rects: ((2, 1, 3, 1),), tone: green),
  ),
  legend: (($z$, cool), ($x y$, green)),
  row-name: $y z$,
  col-name: $x$,
  value-size: 1em,
  cell-label-size: 0.8em,
)

// Функция большинства: три пересекающиеся пары.
#let kmap-3var-majority = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("0", "1"),
  values: (("0", "0"), ("0", "1"), ("1", "1"), ("0", "1")),
  groups: (
    (rects: ((1, 1, 2, 1),), tone: cool),
    (rects: ((2, 0, 2, 1),), tone: green, badge-pos: "bottom-left"),
    (rects: ((2, 1, 3, 1),), tone: warm, badge-pos: "bottom-right"),
  ),
  legend: (($x z$, cool), ($y z$, green), ($x y$, warm)),
  row-name: $y z$,
  col-name: $x$,
  s: 0.9,
  value-size: 1.2em,
)

// Частичная функция: 1 в 001, безразличие в 011.
#let kmap-3var-dontcare = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("0", "1"),
  values: (("0", "0"), ("1", "0"), ("×", "0"), ("0", "0")),
  groups: ((rects: ((1, 0, 2, 0),), tone: cool),),
  legend: (($overline(x) z$, cool),),
  row-name: $y z$,
  col-name: $x$,
  s: 0.8,
  value-size: 1.2em,
)

// f = x y or overline(x) z: две обязательные пары и консенсус y z.
#let kmap-3var-consensus = kmap(
  rows: ("00", "01", "11", "10"),
  cols: ("0", "1"),
  values: (("0", "0"), ("1", "0"), ("1", "1"), ("0", "1")),
  groups: (
    (rects: ((2, 1, 3, 1),), tone: cool),
    (rects: ((1, 0, 2, 0),), tone: green),
    (rects: ((2, 0, 2, 1),), tone: warm, ghost: true),
  ),
  legend: (($x y$, cool), ($overline(x) z$, green)),
  row-name: $y z$,
  col-name: $x$,
  s: 1.0,
  value-size: 1.2em,
)

// f = x or y: две пересекающиеся группы по две клетки.
#let kmap-2var-or = kmap(
  rows: ("0", "1"),
  cols: ("0", "1"),
  values: (("0", "1"), ("1", "1")),
  cell-labels: (
    ("00", "10"),
    ("01", "11"),
  ),
  groups: (
    (rects: ((0, 1, 1, 1),), tone: cool),
    (rects: ((1, 0, 1, 1),), tone: green),
  ),
  legend: (($x$, cool), ($y$, green)),
  row-name: $y$,
  col-name: $x$,
  s: 1.2,
  value-size: 1.2em,
  cell-label-size: 0.8em,
)
