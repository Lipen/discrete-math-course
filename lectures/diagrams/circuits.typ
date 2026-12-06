// Мажоритарный элемент: три входа, один выход.
#import "@preview/cetz:0.5.2": canvas, draw
#import "style.typ": *

#let majority-gate = canvas({
  let inputs = (($x$, 0.9), ($y$, 0), ($z$, -0.9))
  for (label, y) in inputs {
    draw.line((-1.7, y), (-0.65, y), stroke: edge-plain)
    draw.content((-1.85, y), anchor: "east", text(fill: ink)[#label])
  }
  draw.rect(
    (-0.65, -1.15),
    (0.65, 1.15),
    radius: 4pt,
    fill: cool.lighten(88%),
    stroke: (paint: cool, thickness: 1.1pt),
  )
  draw.content((0, 0), text(fill: ink, weight: "bold")[$M$])
  draw.line(
    (0.65, 0),
    (1.45, 0),
    stroke: edge-hot,
    mark: (end: "stealth", fill: warm),
  )
  draw.content(
    (1.6, 0),
    anchor: "west",
    text(fill: ink)[$M(x, y, z)$],
  )
})
