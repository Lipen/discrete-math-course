#import "../requirements.typ": *
#import "../notation.typ": *
#import "style.typ": *

#import cetz: canvas, draw

#let box-stroke = t-bd + c-bd

#let wire = (paint: c-edge, thickness: t-ed)

#let ctrl-wire = (paint: c-muted, thickness: t-hr, dash: "dashed")

#let arrow = (end: "stealth", fill: c-edge)

#let ctrl-arrow = (end: "stealth", fill: c-muted)

// ── Путь команды через простой процессор ──
#let datapath = canvas({
  let node(pos, size, body, name) = {
    let (x, y) = pos
    let (w, h) = size
    draw.rect(
      (x - w / 2, y - h / 2),
      (x + w / 2, y + h / 2),
      fill: c-fl,
      stroke: box-stroke,
      radius: 3pt,
      name: name,
    )
    draw.content((x, y), text(size: s-node)[#body])
  }

  let label(pos, body, width: 1.0) = {
    let (x, y) = pos
    draw.rect(
      (x - width / 2, y - 0.16),
      (x + width / 2, y + 0.16),
      fill: c-white,
      stroke: none,
    )
    draw.content((x, y), text(size: s-cap, fill: c-muted)[#body])
  }

  node((0.7, 4.6), (1.4, 0.9), [PC], "pc")
  node((3.0, 4.6), (2.2, 0.9), [Память команд], "im")
  node((5.8, 4.6), (1.8, 0.9), [Декодер], "dec")

  node((3.0, 2.4), (2.2, 0.9), [Регистры], "reg")
  node((5.8, 2.4), (1.6, 0.9), [АЛУ], "alu")
  node((8.4, 2.4), (1.8, 0.9), [Память данных], "mem")

  draw.line("pc.east", "im.west", stroke: wire, mark: arrow)
  draw.line("im.east", "dec.west", stroke: wire, mark: arrow)

  draw.line(
    "im.south",
    "reg.north",
    stroke: wire,
    mark: arrow,
  )
  draw.line(
    "dec.south",
    "alu.north",
    stroke: ctrl-wire,
    mark: ctrl-arrow,
  )
  draw.line(
    "dec.south",
    (5.8, 3.55),
    (4.35, 3.55),
    (4.35, 2.4),
    "reg.east",
    stroke: ctrl-wire,
    mark: ctrl-arrow,
  )

  draw.line("reg.east", "alu.west", stroke: wire, mark: arrow)
  draw.line("alu.east", "mem.west", stroke: wire, mark: arrow)

  draw.line(
    "alu.south",
    (5.8, 1.2),
    (3.0, 1.2),
    "reg.south",
    stroke: wire,
    mark: arrow,
  )
  draw.line(
    "mem.south",
    (8.4, 0.6),
    (3.4, 0.6),
    (3.4, 1.95),
    stroke: wire,
    mark: arrow,
  )

  draw.line(
    "dec.north",
    (5.8, 5.6),
    (0.7, 5.6),
    "pc.north",
    stroke: ctrl-wire,
    mark: ctrl-arrow,
  )

  label((1.65, 5.2), [адрес])
  label((4.5, 5.2), [команда], width: 1.1)
  label((4.55, 3.1), [операнды], width: 1.2)
  label((7.05, 3.1), [адрес])
  label((4.4, 1.05), [результат], width: 1.3)
  label((5.7, 0.35), [загруженное слово], width: 2.2)
  label((3.4, 5.75), [следующий PC], width: 1.6)

  draw.content(
    (2.85, 3.45),
    text(size: s-cap, fill: c-muted)[номера регистров],
    anchor: "east",
  )
  draw.content(
    (5.95, 3.45),
    text(size: s-cap, fill: c-muted)[управление],
    anchor: "west",
  )
})

// ── Кадр стека функции ──
#let stack-frame = canvas({
  let w = 5.2
  let h = 0.72
  let top = 4.8
  let row(y, label, fill, addr: none) = {
    draw.rect((0, y), (w, y - h), fill: fill, stroke: 0.6pt + c-bd)
    draw.content((w / 2, y - h / 2), text(size: s-cap)[#label])
    if addr != none {
      draw.content(
        (w + 0.15, y - 0.12),
        text(size: s-tiny, fill: c-muted)[#addr],
        anchor: "west",
      )
    }
  }
  row(top, [Кадр вызывающего], c-fl.lighten(60%))
  row(top - h, [Аргументы], c-fl, addr: [sp+16])
  row(top - 2 * h, [Адрес возврата], c-warn, addr: [sp+12])
  row(top - 3 * h, [Сохранённые регистры], c-conn, addr: [sp+8])
  row(top - 4 * h, [Локальные данные], c-atom, addr: [sp+4])

  draw.line(
    (-0.45, top - 5 * h),
    (0, top - 5 * h),
    stroke: 0.8pt + c-hot,
  )
  draw.content(
    (-0.55, top - 5 * h),
    text(size: s-cap, fill: c-hot)[sp],
    anchor: "east",
  )

  draw.line(
    (w + 2.0, top + 0.2),
    (w + 2.0, top - 4 * h - 0.2),
    stroke: (paint: c-muted, thickness: t-hr),
    mark: (end: "stealth", fill: c-muted),
  )
  draw.content(
    (w + 2.0, top + 0.55),
    text(size: s-tiny, fill: c-muted)[стек растёт],
    anchor: "south",
  )
})

// ── Машина целиком ──
#let machine = canvas({
  let box(pos, size, label, name, fill: c-fl) = {
    let (x, y) = pos
    let (w, h) = size
    draw.rect(
      (x - w / 2, y - h / 2),
      (x + w / 2, y + h / 2),
      fill: fill,
      stroke: 0.6pt + c-bd,
      radius: 3pt,
      name: name,
    )
    draw.content((x, y), text(size: s-cap)[#label])
  }

  box((2.2, 4.3), (2.2, 0.9), [Процессор], "cpu")
  box((6.6, 4.3), (2.2, 0.9), [Память], "mem")

  draw.line((0.4, 2.8), (9.4, 2.8), stroke: 1.2pt + c-accent)
  draw.content(
    (4.9, 3.0),
    text(size: s-cap, fill: c-accent)[шина],
    anchor: "south",
  )

  draw.line("cpu.south", (2.2, 2.8), stroke: wire)
  draw.line("mem.south", (6.6, 2.8), stroke: wire)

  let devices = (
    (1.2, "dev1", [дисплей]),
    (3.1, "dev2", [диск]),
    (5.0, "dev3", [сеть]),
    (6.9, "dev4", [порт]),
  )
  for (x, name, label) in devices {
    box((x, 1.2), (1.6, 0.7), label, name, fill: c-conn)
    draw.line((x, 1.55), (x, 2.8), stroke: wire)
  }
})

// ── Пятиступенчатый конвейер ──
#let pipeline = canvas({
  let stages = ("IF", "ID", "EX", "MEM", "WB")
  let fills = (c-fl, c-conn, c-atom, c-warn, c-muted.lighten(75%))
  let w = 1.2
  let h = 0.6
  for i in range(5) {
    let y = -i * h
    draw.content(
      (-0.2, y - h / 2),
      text(size: s-cap, fill: c-muted)[I#(i + 1)],
      anchor: "east",
    )
    for j in range(5) {
      let x = (i + j) * w
      draw.rect((x, y), (x + w, y - h), fill: fills.at(j), stroke: 0.5pt + c-bd)
      draw.content((x + w / 2, y - h / 2), text(size: s-cap)[#stages.at(j)])
    }
  }
  for c in range(9) {
    draw.content(
      (c * w + w / 2, 0.25),
      text(size: s-tiny, fill: c-muted)[#(c + 1)],
      anchor: "south",
    )
  }
})

// ── Форматы команд RV32I ──
#let riscv-formats = {
  let fields = (
    (
      "R",
      ("funct7", 7, "f7"),
      ("rs2", 5, "rs"),
      ("rs1", 5, "rs"),
      ("f3", 3, "f3"),
      ("rd", 5, "rd"),
      ("opcode", 7, "op"),
    ),
    (
      "I",
      ("imm", 12, "imm"),
      ("rs1", 5, "rs"),
      ("f3", 3, "f3"),
      ("rd", 5, "rd"),
      ("opcode", 7, "op"),
    ),
    (
      "S",
      ("imm", 7, "imm"),
      ("rs2", 5, "rs"),
      ("rs1", 5, "rs"),
      ("f3", 3, "f3"),
      ("imm", 5, "imm"),
      ("opcode", 7, "op"),
    ),
    (
      "B",
      ("imm", 7, "imm"),
      ("rs2", 5, "rs"),
      ("rs1", 5, "rs"),
      ("f3", 3, "f3"),
      ("imm", 5, "imm"),
      ("opcode", 7, "op"),
    ),
    (
      "U",
      ("imm", 20, "imm"),
      ("rd", 5, "rd"),
      ("opcode", 7, "op"),
    ),
    (
      "J",
      ("imm", 20, "imm"),
      ("rd", 5, "rd"),
      ("opcode", 7, "op"),
    ),
  )
  let fills = (
    "op": c-fl,
    "rs": c-conn,
    "rd": c-atom,
    "f3": c-warn,
    "f7": c-warn,
    "imm": c-fl.lighten(55%),
  )
  let unit = 0.45
  let row-h = 0.55
  let gap = 0.3
  let x0 = 0.7
  let top = 0.5
  canvas({
    for (idx, (fmt, ..parts)) in fields.enumerate() {
      let y = top - idx * (row-h + gap)
      draw.content(
        (x0 - 0.2, y - row-h / 2),
        text(size: s-cap, weight: "bold")[#fmt],
        anchor: "east",
      )
      let x = x0
      for (label, width, kind) in parts {
        let w = width * unit
        draw.rect(
          (x, y),
          (x + w, y - row-h),
          fill: fills.at(kind),
          stroke: 0.5pt + c-bd,
        )
        draw.content(
          (x + w / 2, y - row-h / 2),
          text(size: s-cap, fill: c-ink)[#label],
        )
        x += w
      }
    }
    let (_, ..parts) = fields.at(0)
    let remaining = 31
    let x = x0
    for (i, (label, width, kind)) in parts.enumerate() {
      let anchor = if i == 0 { "south-east" } else { "south" }
      draw.content(
        (x, top + row-h + gap / 2),
        text(size: s-cap, fill: c-muted)[#remaining],
        anchor: anchor,
      )
      x += width * unit
      remaining -= width
    }
    draw.content(
      (x, top + row-h + gap / 2),
      text(size: s-cap, fill: c-muted)[0],
      anchor: "south-west",
    )
  })
}
