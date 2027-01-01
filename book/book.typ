// Дискретная математика --- полная книга курса.

#import "common.typ": *
#import "notation.typ": *
#import "title-page.typ": *

#let accent-color = oklch(55%, 0.16, 230deg) // сине-голубой

#set document(
  title: "Дискретная математика",
  author: "Константин Чухарев",
)

#show: notes-template.with(theme: accent-color)

// Симметричные поля: книга читается на экране, без зеркального разворота.
#let page-margin = (x: 2.75cm, top: 3cm, bottom: 2.5cm)

// --- Титульная страница ---
#set page(
  paper: "a4",
  margin: page-margin,
  header: none,
  footer: none,
)

#title-page()

#pagebreak(weak: true)

// --- Содержание: римская пагинация ---
#set page(
  numbering: "i",
  footer: align(center)[
    #set text(size: 8pt, fill: luma(45%))
    #context counter(page).display("i")
  ],
)
#counter(page).update(2)
#heading(
  level: 1,
  numbering: none,
  outlined: false,
  bookmarked: true,
)[Содержание]
#outline(title: none, indent: 1em, depth: 3)

// --- Основной текст: арабская пагинация с единицы ---
#pagebreak(weak: true)
#counter(page).update(1)
#set page(numbering: "1")

#set page(
  paper: "a4",
  margin: page-margin,
  header: context {
    let pg = counter(page).get().first()
    let chapter-start = query(heading.where(level: 1)).any(h => counter(page).at(h.location()).first() == pg)
    if not chapter-start [
    #set text(size: 8.5pt, fill: luma(45%))
    #grid(
      columns: (1fr, 1fr),
      align(left)[#text(tracking: 0.08em)[ДИСКРЕТНАЯ МАТЕМАТИКА]],
      align(right)[
        #context {
          let pg = counter(page).get().first()
          let name = ""
          let num = 0
          let no-num = false
          for h in query(heading.where(level: 1)) {
            let hp = counter(page).at(h.location()).first()
            if hp <= pg {
              name = h.body
              num = counter(heading).at(h.location()).first()
              no-num = h.numbering == none
            }
          }
          if (not no-num) and num > 0 {
            [#num. #name]
          } else {
            name
          }
        }
      ],
    )
    #v(0.25em)
    #line(length: 100%, stroke: 0.3pt + luma(80%))
    ]
  },
  footer: align(center)[
    #set text(size: 8pt, fill: luma(45%))
    #align(center)[
      #line(length: 3cm, stroke: 0.3pt + luma(80%))
      #v(0.15em)
      #context { counter(page).display("1") }
    ]
  ],
)

// --- Главы ---
#include "introduction.typ"

#heading(level: 1, numbering: none)[Часть I. Язык~описания]

Язык описания собирает инструменты, которыми формулируют и проверяют утверждения.
В него входят логика высказываний и предикатов, вывод, множества, отношения, функции, мощность, порядок и графы.
Достаточно школьной алгебры и привычки читать формулы.
Каждое новое понятие вводится с определения и примера.

При первом чтении можно пропустить звёздные разделы, а также главу о мощности множеств (@chap:cardinals), если нужен только рабочий минимум.
К ней стоит вернуться перед вычислимостью: без сравнения бесконечностей не понять, почему языков больше, чем машин.

#include "chapters/m01-logic.typ"
#include "chapters/m02-deduction.typ"
#include "chapters/m03-fol.typ"
#include "chapters/m04-sets.typ"
#include "chapters/m05-relations.typ"
#include "chapters/m06-functions.typ"
#include "chapters/m07-cardinals.typ"
#include "chapters/m08-order-relations.typ"
#include "chapters/m09-graphs.typ"

#heading(level: 1, numbering: none)[Часть II. Алгебра~и~инженерия]

Здесь язык описания встречается с инженерией.
Булевы функции и схемы, алгебраические структуры и коды показывают, как теория работает в задачах.
SAT и SMT, логическое программирование и матроиды продолжают этот ряд.
Нужны множества, отношения, функции и графы из части I.
Дальше основой служат операции, структуры и доказательства.

При первом чтении можно пропустить главы об алгебре (@chap:algebra) и матроидах (@chap:matroids).
Главы о логическом программировании (@chap:logic-programming) и SMT (@chap:smt) тоже можно отложить.
Минимальный маршрут для инженера: булева алгебра, схемы, коды и SAT.

#include "chapters/m10-boolean-algebra.typ"
#include "chapters/m11-circuits.typ"
#include "chapters/m12-algebra.typ"
#include "chapters/m13-codes.typ"
#include "chapters/m14-sat.typ"
#include "chapters/m15-smt.typ"
#include "chapters/m16-logic-programming.typ"
#include "chapters/m17-matroids.typ"

#heading(level: 1, numbering: none)[Часть III. Счёт,~случайность~и~бесконечность]

Счёт, случайность и бесконечность собираются из нескольких тем.
Перестановки и разбиения, теория чисел и криптография, вероятность и производящие функции дают разные техники счёта.
Конструкции чисел показывают, из чего собираются натуральные, целые, рациональные, действительные и комплексные числа.
Достаточно множеств, функций и доказательств из части I.
Для криптографии понадобятся группы из главы об алгебре (@chap:algebra).

При первом чтении можно пропустить главы о криптографии (@chap:crypto) и вероятности (@chap:probability).
Главу о конструкциях чисел (@chap:constructions) тоже можно отложить, если цель --- освоить техники подсчёта.
К ним возвращаются перед анализом алгоритмов, защитой данных и теорией сложности.

#include "chapters/m18-combinatorics.typ"
#include "chapters/m19-number-theory-crypto.typ"
#include "chapters/m20-probability.typ"
#include "chapters/m21-generating-fns.typ"
#include "chapters/m22-constructions.typ"

#heading(level: 1, numbering: none)[Часть IV. Вычисление]

Вычисление и его пределы начинаются с конечных автоматов, грамматик и машин Тьюринга.
Дальше идут неразрешимость, типы, сложность, статический анализ, верификация, логика и теория категорий.
Нужны графы, комбинаторика и производящие функции из предыдущих частей.
Новые вычислительные модели вводятся с нуля.

При первом чтении можно пропустить лямбда-исчисление (@chap:lambda) и теорию типов (@chap:typetheory).
Также можно отложить абстрактную интерпретацию (@chap:abstract-interp) и верификацию (@chap:verification).
Модальную и интуиционистскую логику (@chap:modal, @chap:intuitionism) и нечёткие множества (@chap:fuzzy) читают по интересу к логике.
Систему команд (@chap:machine) и теорию категорий (@chap:categories) можно оставить на конец.
Минимальный маршрут: автоматы, грамматики, машины Тьюринга, неразрешимость и сложность.

#include "chapters/m23-automata.typ"
#include "chapters/m24-context-free.typ"
#include "chapters/m25-turing.typ"
#include "chapters/m26-decidability.typ"
#include "chapters/m27-lambda.typ"
#include "chapters/m28-type-theory.typ"
#include "chapters/m29-beyond-n.typ"
#include "chapters/m30-complexity.typ"
#include "chapters/m31-abstract-interpretation.typ"
#include "chapters/m32-verification.typ"
#include "chapters/m33-modal.typ"
#include "chapters/m34-intuitionism.typ"
#include "chapters/m35-fuzzy-sets.typ"
#include "chapters/m36-isa.typ"
#include "chapters/m37-categories.typ"
#include "conclusion.typ"

// --- Приложение: словарь обозначений ---
#include "appendix-notation.typ"

// --- Указания к упражнениям со звёздочкой ---
#include "hints.typ"

// --- Глоссарий ---
#include "glossary.typ"

// --- Предметный указатель ---
#include "index.typ"

// Страницы глав для ссылок с сайта курса: номер главы и физическая страница PDF.
#context {
  let chapters = query(heading.where(level: 1))
    .filter(h => h.numbering != none)
    .map(h => (
      n: counter(heading).at(h.label).first(),
      page: h.location().page(),
    ))
  metadata((chapter-pages: chapters))
}
