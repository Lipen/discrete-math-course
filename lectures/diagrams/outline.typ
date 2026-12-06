// Итоговая арка лекции: четыре точки, акценты сверху, пояснения снизу.
#import "@preview/cetz:0.5.2": canvas, draw
#import "style.typ": *

#let lecture-arc(items) = canvas({
  let xs = (0, 4.8, 9.6, 14.4)
  draw.line((0, 0), (14.4, 0), stroke: (paint: ink-soft, thickness: 0.8pt))
  for (i, x) in xs.enumerate() {
    draw.circle((x, 0), radius: 0.09, fill: cool)
    draw.content(
      (x, 0.65),
      text(size: 1.8em, weight: "bold", fill: cool)[#items.at(i).at(0)],
    )
    draw.content(
      (x, -0.7),
      text(size: 1.2em, fill: ink)[#items.at(i).at(1)],
    )
  }
})
