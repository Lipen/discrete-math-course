// theme.typ --- тема лекционных слайдов (16:9).
// Единый вход: #show: slides.with(title: [...], ...)
// Всё локально: палитра, нотация, блоки, слайды. Без зависимости от книги.

// === Палитра: единый объект цветов ===
#let colors = (
  accent: oklch(50%, 0.17, 250deg), // сине-индиго, основной
  accent-strong: oklch(45%, 0.17, 250deg), // заголовки
  amber: oklch(70%, 0.17, 80deg), // ключевые выводы
  warn: oklch(60%, 0.17, 40deg), // предупреждения
  note: oklch(52%, 0.09, 210deg), // пояснения
  green: oklch(50%, 0.16, 150deg), // определения
  red: oklch(50%, 0.2, 25deg), // ложь в таблицах истинности
  violet: oklch(55%, 0.17, 300deg), // теоремы
  ink: oklch(30%, 0.02, 250deg), // основной текст
  muted: oklch(45%, 0.01, 250deg), // вторичный текст
  line: luma(88%), // тонкие границы
)

// Модульная система: поток объявляет себя сам --- #show: slides.with(module: "automata").
// Оттенки наследуются из course/syllabus.typ (полосы таймлайна), вес нормализован под слайды.
#let module-accents = (
  sets: oklch(50%, 0.14, 262deg),
  relations: oklch(50%, 0.12, 262deg),
  logic: oklch(52%, 0.15, 300deg),
  boolean: oklch(50%, 0.13, 150deg),
  codes: oklch(56%, 0.14, 75deg),
  graphs: oklch(50%, 0.14, 262deg),
  automata: oklch(50%, 0.13, 205deg),
  turing: oklch(52%, 0.15, 320deg),
  combinatorics: oklch(50%, 0.13, 150deg),
)

// Текущий модуль; читают мебельные слайды и note.
#let mod-state = state("theme-module", none)

// === Нотация (скопирована из book/notation.typ) ===
// Лекции не зависят от книги: книга меняется со временем.
#let NN = $NN$
#let ZZ = $ZZ$
#let RR = $RR$

#let imply = sym.arrow.r
#let iff = sym.arrow.l.r
#let models = sym.tack.rr // семантическое следование
#let proves = $scripts(tack.r)$ // синтаксическая выводимость, индекс --- система S
// Подстановка терма: subst(phi, x, t) печатает phi[x := t].
#let subst(M, x, N) = box($#M \[ #x := #N \]$)
#let setminus = sym.without
#let symdiff = $Delta$
#let sim = sym.tilde
// Инфиксное отношение: rel(R) или #rel($<=$). Отрицание: nrel(R).
#let rel(x) = math.class("relation", x)
#let nrel(x) = math.class("relation", x + [̸])
#let meq = $scripts(tilde.eq)$ // отношение неразличимости Майхилла--Нерода
#let Blank = math.class("normal", sym.square.stroked)
#let partialto = sym.arrow.r.hook
#let beta-red = $->^beta$ // одношаговая beta-редукция
#let nand = sym.arrow.t // штрих Шеффера
#let nor = sym.arrow.b // стрелка Пирса
#let EE = math.op("E") // матожидание
#let la = $chevron.l$
#let ra = $chevron.r$

#let Green(x) = text(fill: colors.green.darken(20%), x)
#let Red(x) = text(fill: colors.red.darken(20%), x)
#let True = Green[`true`]
#let False = Red[`false`]
#let T = Green[`T`]
#let F = Red[`F`]
#let YES = box(
  inset: (x: 0.3em, y: 0pt),
  radius: 2pt,
  fill: colors.green.transparentize(85%),
  text(
    size: 0.9em,
    fill: colors.green.darken(20%),
    weight: "bold",
  )[#sym.checkmark],
)
#let NO = box(
  inset: (x: 0.3em, y: 0pt),
  radius: 2pt,
  fill: colors.red.transparentize(85%),
  text(
    size: 0.9em,
    fill: colors.red.darken(20%),
    weight: "bold",
  )[#sym.crossmark],
)

#let power(x) = $cal(P)(#x)$

// === Карточка: прозрачная заливка, левая полоса ===
#let card(bar, tint) = (
  fill: tint,
  stroke: (
    left: 2pt + bar,
    top: 0.4pt + bar.lighten(50%),
    bottom: 0.4pt + bar.lighten(50%),
    right: 0.4pt + bar.lighten(50%),
  ),
  radius: 4pt,
)

// === Счётчики окружений ===
#let definition-counter = counter("definition")
#let theorem-counter = counter("theorem")
#let corollary-counter = counter("corollary")

// === Общий каркас окружения ===
#let env-box(bar, tint, head, body, header: true, gap: 1em) = block(
  ..card(bar, tint),
  width: 100%,
  inset: (x: 1em, y: 0.5em),
)[
  #if header [#head #v(gap, weak: true) #body] else [#head #h(
      0.5em,
      weak: true,
    ) #body]
]

// Разбор аргументов: `[body]` или `[Title][body]`.
#let split-args(args) = {
  let first = args.at(0, default: none)
  let second = args.at(1, default: none)
  if second == none { (none, first) } else { (first, second) }
}

// === Окружения ===
// Нумерованное: шаг счётчика в потоке, номер в context, заголовок отдельной строкой.
#let numbered-env(bar, tint, label, counter, title, body) = {
  let head = text(fill: bar, weight: "bold")[
    #counter.step()
    #label #context counter.display("1")#(if title != none [ (#title)])
  ]
  env-box(bar, tint, head, body)
}

#let definition(..args) = {
  let (title, body) = split-args(args)
  numbered-env(
    colors.green.darken(10%),
    colors.green.transparentize(93%),
    "Определение",
    definition-counter,
    title,
    body,
  )
}
#let theorem(..args) = {
  let (title, body) = split-args(args)
  numbered-env(
    colors.violet.darken(10%),
    colors.violet.transparentize(93%),
    "Теорема",
    theorem-counter,
    title,
    body,
  )
}
#let corollary(..args) = {
  let (title, body) = split-args(args)
  numbered-env(
    colors.violet.darken(10%),
    colors.violet.transparentize(93%),
    "Следствие",
    corollary-counter,
    title,
    body,
  )
}
#let proof(..args) = {
  let (title, body) = split-args(args)
  block(
    fill: luma(96%),
    stroke: (
      left: 2pt + colors.muted,
      top: 0.4pt + colors.line,
      bottom: 0.4pt + colors.line,
      right: 0.4pt + colors.line,
    ),
    radius: 4pt,
    inset: (x: 1em, y: 0.5em),
  )[
    #text(fill: colors.muted, weight: "bold")[
      Доказательство#(if title != none [ (#title)])
    ]
    #v(1em, weak: true)
    #body
  ]
}
#let example(..args) = {
  let (title, body) = split-args(args)
  env-box(
    colors.muted,
    colors.line.lighten(40%),
    text(fill: colors.muted, weight: "bold")[
      Пример#(if title != none [ (#title)])
    ],
    body,
    gap: 0.8em,
  )
}

// === Блок: прозрачная заливка, левая полоса ===
// color --- акцент блока (по умолчанию нейтральный muted; note для пояснений, green для выводов, warn для предупреждений, violet для формальных фактов, amber для ключевых мыслей).
// Формы вызова: `Block[тело]` и `Block[заголовок][тело]` --- как у definition/theorem.
#let Block(color: colors.muted, ..args) = {
  let (title, body) = split-args(args)
  block(
    {
      if title != none [
        #text(weight: "bold", fill: color.darken(15%))[#title]
        #v(0.8em, weak: true)
      ]
      body
    },
    fill: color.transparentize(93%),
    stroke: (
      left: 2pt + color.darken(10%),
      top: 0.4pt + color.lighten(50%),
      bottom: 0.4pt + color.lighten(50%),
      right: 0.4pt + color.lighten(50%),
    ),
    radius: 4pt,
    inset: (x: 1em, y: 0.35em),
    ..args.named(),
  )
}

// === Неформальные блоки: цвет без текстовой метки ===
// important --- важное (amber), note --- пояснение (голубое).
#let important(..args) = Block(..args, color: colors.amber)
// trap --- типичная ошибка или ловушка (красный).
#let trap(..args) = Block(..args, color: colors.red)
// check --- вопросы без ответов (акцент модуля).
#let check(..args) = {
  let (title, body) = split-args(args)
  env-box(
    colors.accent,
    colors.accent.transparentize(95%),
    text(fill: colors.accent.darken(10%), weight: "bold")[
      #(if title != none { title } else { "Вопросы" })
    ],
    body,
    gap: 0.8em,
  )
}
#let note(..args) = Block(..args, color: colors.note)

// === Заголовок текущей секции ===
// focus-slide берёт заголовок из последнего h1 перед собой.
#let current-heading(level: 1) = context {
  let h = query(selector(heading.where(level: level)).before(here()))
  if h.len() > 0 {
    h.last().body
  } else {
    none
  }
}

// === Титульный слайд презентации ===
#let title-slide(content) = {
  set page(header: none, foreground: none, margin: 0pt)
  content
  pagebreak(weak: true)
}

// === Слайд-открыватель секции ===
// title по умолчанию берётся из заголовка h1.
#let focus-slide(
  title: none,
  epigraph: none,
  epigraph-author: none,
  ghost: none,
) = {
  let title = if title == none {
    current-heading()
  } else if type(title) == function {
    title(current-heading())
  } else {
    title
  }

  context {
    let m = mod-state.final()
    let acc = if m != none { module-accents.at(m) } else { colors.accent }
    let strong = acc.darken(8%)

    set page(
      fill: acc.transparentize(95%),
      header: none,
      foreground: none,
      margin: 0pt,
    )

    // Призрак секции: глиф или CeTZ/Fletcher-функция --- она получает цвет призрака
    if ghost != none {
      place(right + top, dx: -1.1cm, dy: 0.8cm)[
        #if type(ghost) == function {
          ghost(acc.transparentize(88%))
        } else {
          text(
            6em,
            weight: "bold",
            fill: acc.transparentize(88%),
            font: "Libertinus Sans",
          )[#ghost]
        }
      ]
    }

    let probe(s) = text(s, weight: "bold", font: "Libertinus Sans")[
      #set par(leading: 0.5em)
      #title
    ]
    let fits(s) = (
      measure(probe(s), width: 13.2cm).height <= 3.05 * 12pt * (s / 1em)
    )
    let pick = if fits(3em) { 3em } else if fits(2.4em) { 2.4em } else if fits(
      1.8em,
    ) { 1.8em } else { 1.4em }
    place(left + horizon, block(width: 100%, inset: (
      left: 2cm,
      right: 1cm,
      y: 1cm,
    ))[
      #block[
        #set text(
          pick,
          weight: "bold",
          font: "Libertinus Sans",
          fill: strong,
        )
        #set par(leading: 0.5em)
        #title
      ]
      #v(1.4em, weak: true)
      #if epigraph != none [
        #block(
          width: 100%,
          stroke: (left: 2pt + acc),
          inset: (x: 1em),
        )[
          #set text(1.4em, style: "italic", fill: colors.ink)
          #if type(epigraph) == function {
            epigraph()
          } else {
            epigraph
          }
          #if epigraph-author != none [
            #v(0.8em, weak: true)
            #align(right)[
              #text(0.8em, weight: "bold", fill: strong)[--- #epigraph-author]
            ]
          ]
        ]
      ]
    ])
  }

  pagebreak(weak: true)
}


// === Слайды: точка входа ===
// lecture --- данные нумерованной лекции: (num: 1, week: [...], teaser: [...]);
// обложка рисуется как полноэкранный постер с гигантским номером.
#let slides(
  content,
  title: none,
  subtitle: none,
  date: none,
  authors: (),
  module: none,
  lecture: none,
) = {
  if module != none {
    mod-state.update(module)
  }
  // === Текст ===
  set text(
    lang: "ru",
    size: 12pt,
    fill: colors.ink,
  )

  // === Страница 16:9 ===
  let height = 10.5cm
  let width = height * 16 / 9
  let space = 1.6cm

  let mod-acc = if module != none { module-accents.at(module) } else {
    colors.accent
  }
  let title-color = if module != none { mod-acc.darken(8%) } else {
    colors.accent-strong
  }
  let title-font = "Libertinus Sans"

  set page(
    width: width,
    height: height,
    margin: (
      x: 0.5 * space,
      top: space,
      bottom: 0.5 * space,
    ),
    header: context {
      let page = here().page()
      let headings = query(selector(heading.where(level: 2)))
      let heading = headings.rev().find(x => x.location().page() <= page)
      if heading != none {
        set align(bottom)
        set text(
          1.4em,
          weight: "bold",
          font: title-font,
          fill: title-color,
        )
        let body = {
          heading.body
          if not heading.location().page() == page {
            numbering(" [1]", page - heading.location().page() + 1)
          }
        }
        block(
          outset: (bottom: 0.4em, x: 0.1em),
          stroke: (bottom: 0.4pt + title-color),
        )[
          #set par(leading: 0.4em)
          #body
        ]
      }
    },
    foreground: context {
      place(
        bottom + right,
        dx: -0.8cm,
        dy: -0.5cm,
        text(0.8em, fill: luma(50%))[
          #counter(page).display("1 / 1", both: true)
        ],
      )
    },
  )
  set document(title: title, author: authors) if (title != none)

  // === Заголовки ===
  // h1 --- открыватель секции (слайд рисует focus-slide)
  show heading.where(level: 1): none
  // h2 --- заголовок слайда (текст живёт в шапке)
  show heading.where(level: 2): pagebreak(weak: true)

  // === Списки, эмфасис, ссылки ===
  set list(marker: (
    text(fill: title-color)[•],
    text(fill: title-color)[‣],
    text(fill: title-color)[-],
  ))
  set enum(numbering: nums => text(fill: title-color)[*#nums.*])
  show emph: set text(fill: mod-acc)
  show link: underline

  // === Блочный код: плашка ===
  show raw.where(block: true): block.with(
    fill: luma(96%),
    inset: 0.8em,
    radius: 4pt,
    width: 100%,
  )

  // === Титульный слайд: цифра --- кикер и титул --- строка авторов, всё потоком ===
  if title != none {
    if (type(authors) != array) {
      authors = (authors,)
    }
    title-slide({
      context {
        set page(
          header: none,
          foreground: none,
          margin: (left: 2cm, right: 1cm, y: 1cm),
        )

        // Цифра-водяной знак --- верхний правый угол
        if lecture != none {
          place(right + top)[
            #text(
              9em,
              weight: "bold",
              fill: mod-acc.transparentize(86%),
            )[#lecture.num]
          ]
        }

        v(1fr)
        stack(
          spacing: 1em,
          if lecture != none [
            #text(
              1.4em,
              weight: "bold",
              fill: title-color,
            )[Лекция]
            #if lecture.week != none [
              #h(1em, weak: true)
              #box(
                inset: (x: 0.8em, y: 0.4em),
                stroke: 1pt + title-color.transparentize(50%),
                radius: 4pt,
              )[
                #text(
                  1.2em,
                  fill: title-color,
                )[#lecture.week]
              ]
            ]
          ],
          if subtitle != none [
            #text(
              1.4em,
              weight: "bold",
              fill: title-color,
            )[#subtitle]
          ],
          block(width: 100%)[
            #set text(
              3em,
              weight: "bold",
              font: title-font,
              fill: title-color,
            )
            #set par(leading: 0.5em)
            #title
          ],
        )
        v(1fr)

        grid(
          columns: (1fr, auto),
          align: (left, right),
          text(fill: luma(45%))[
            #authors.join(", ", last: " и ")
          ],
          text(fill: luma(45%))[
            #if lecture != none [Дискретная математика --- ]#date
          ],
        )
      }
    })
  }

  show sym.emptyset: set text(font: "Libertinus Sans")

  set math.mat(column-gap: 1em)

  // === Контент ===
  content
}
