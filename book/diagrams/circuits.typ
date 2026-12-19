// Общие примитивы для схем из вентилей.

#import "style.typ": *

#let gw = 1
#let gh = 1
#let ir = 0.07

#let lj(x, port) = (horizontal: (x, 0), vertical: port)

// Логический вентиль в токенах дизайн-системы.
#let gate(kind, x, y, id, w: gw, h: gh, ..args) = kind(
  x: x,
  y: y,
  w: w,
  h: h,
  id: id,
  fill: c-conn,
  stroke: c-bd + t-bd,
  ..args,
)
