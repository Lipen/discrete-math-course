/* Catalog of the discrete-mathematics lab stand. */

import type { LabTags } from "./core/tags";

export interface ModuleEntry {
  id: string;
  name: string;
  short: string;
  accent: string;
  soft: string;
  blurb: string;
}

export interface LabEntry {
  id: string;
  file: string;
  module: string;
  mark: string;
  topic: string;
  title: string;
  blurb: string;
  tags: LabTags;
  top?: boolean;
}

export interface Catalog {
  modules: ModuleEntry[];
  labs: LabEntry[];
  byId: Map<string, LabEntry>;
  moduleOf(id: string): ModuleEntry;
  labsOf(moduleId: string): LabEntry[];
}

const modules: ModuleEntry[] = [
  {
    id: "structures",
    name: "Отношения и структуры",
    short: "Структуры",
    accent: "#6a4c93",
    soft: "#efe9f7",
    blurb: "Матрица, граф, замыкания и классы: одно отношение в нескольких представлениях.",
  },
  {
    id: "infinity",
    name: "Множества и бесконечность",
    short: "Бесконечность",
    accent: "#2d5fa8",
    soft: "#e8f0fb",
    blurb: "Отель Гильберта, нумерация целых и диагональ Кантора: от счётного к несчётному.",
  },
  {
    id: "logic",
    name: "Логика и вывод",
    short: "Логика",
    accent: "#2b7355",
    soft: "#e6f2ec",
    blurb: "Логика высказываний и предикатов: таблицы истинности, вывод, модели и контрпримеры.",
  },
  {
    id: "boolean",
    name: "Булевы функции",
    short: "Булевы",
    accent: "#b45309",
    soft: "#fbf0dc",
    blurb: "Булевы функции и схемы: таблицы, карта Карно, ROBDD, SAT-поиск, редактор схем, защёлки и триггеры.",
  },
  {
    id: "codes",
    name: "Коды и сжатие",
    short: "Коды",
    accent: "#0f766e",
    soft: "#e3f4f1",
    blurb:
      "Код Хэмминга исправляет ошибку, коды Рида — Маллера голосуют за биты, Хаффман сжимает: синдром, дерево, энтропия.",
  },
  {
    id: "number-theory",
    name: "Теория чисел и криптография",
    short: "Числа",
    accent: "#9d174d",
    soft: "#f8e7ef",
    blurb: "Модулярная арифметика, RSA, подпись и атаки: открытый ключ, общий модуль, факторизация.",
  },
  {
    id: "graphs",
    name: "Графы и потоки",
    short: "Графы",
    accent: "#0369a1",
    soft: "#e0f2fe",
    blurb:
      "Обходы, мосты и точки сочленения, сети и потоки: BFS/DFS, low-link, остаточная сеть, max-flow = min-cut и паросочетания.",
  },
  {
    id: "computation",
    name: "Теория вычислений",
    short: "Вычисления",
    accent: "#6d28d9",
    soft: "#ede9fe",
    blurb: "Автоматы, машины Тьюринга и границы разрешимости: регулярные языки, остановка и сокращения.",
  },
  {
    id: "combinatorics",
    name: "Комбинаторика",
    short: "Счёт",
    accent: "#4d7c0f",
    soft: "#ecfccb",
    blurb: "Двенадцатеричный путь и формула включений-исключений: орбиты распределений, беспорядки и сюръекции.",
  },
];

const labs: LabEntry[] = [
  {
    id: "relations",
    file: "relations.html",
    module: "structures",
    mark: "R",
    topic: "Отношения",
    title: "Замыкания отношения",
    blurb: "Матрица и граф одного отношения. Замыкания, свойства, классы эквивалентности и фактор-множество.",
    tags: { object: "отношение", lever: "матрица ↔ граф", check: "замыкания и фактор" },
  },
  {
    id: "order",
    file: "order.html",
    module: "structures",
    mark: "⇅",
    topic: "Порядок",
    title: "Высота и ширина порядка",
    blurb:
      "Уровни Мирского и цепи Дилуорса на одной сетке: длинная цепь занимает каждый столбец, широкая антицепь — каждую строку.",
    tags: { object: "порядок", lever: "цепи и антицепи", check: "Мирский + Дилуорс" },
  },
  {
    id: "functions",
    file: "functions.html",
    module: "structures",
    mark: "→",
    topic: "Функции",
    title: "Две потери отображения",
    blurb: "Стрелки-редактор, прообразы значений и два числа: склейки и пропуски. Инъекция, сюръекция, биекция и счёт.",
    tags: { object: "отображение", lever: "стрелки и прообразы", check: "склейки и пропуски" },
  },
  {
    id: "flow",
    file: "flow.html",
    module: "graphs",
    mark: "s-t",
    topic: "Сетевые потоки",
    title: "Поток и разрез",
    blurb: "Редактируемая сеть, шаги Эдмондса - Карпа, остаточная сеть и минимальный разрез той же ёмкости.",
    tags: { object: "сеть", lever: "пропускные способности", check: "max-flow = min-cut" },
  },
  {
    id: "graph-traversal",
    file: "graph-traversal.html",
    module: "graphs",
    mark: "BFS",
    topic: "Графы",
    title: "Обходы графа",
    blurb:
      "BFS и DFS на одном редактируемом графе: слои, дерево, времена входа и выхода, классификация рёбер и топологический порядок.",
    tags: { object: "граф", lever: "BFS и DFS", check: "слои и циклы" },
  },
  {
    id: "bridges",
    file: "bridges.html",
    module: "graphs",
    mark: "low",
    topic: "Графы",
    title: "Мосты и сочленения",
    blurb: "DFS с low-link находит мосты и точки сочленения; выемка показывает, на какие компоненты распадается сеть.",
    tags: { object: "сеть", lever: "мосты и сочленения", check: "компоненты после выемки" },
  },
  {
    id: "sets",
    file: "sets.html",
    module: "infinity",
    mark: "=",
    top: true,
    topic: "Множества",
    title: "Тождества и контрпримеры",
    blurb: "Два выражения над A, B и C. Восемь типов элементов, полный перебор и конкретный контрпример.",
    tags: { object: "множества", lever: "8 регионов", check: "тождество или контрпример" },
  },
  {
    id: "cardinality",
    file: "cardinality.html",
    module: "infinity",
    mark: "ℵ₀",
    top: true,
    topic: "Мощность",
    title: "Отель Гильберта",
    blurb: "Один гость, конечная группа, бесконечный автобус и диагональ Кантора. На каждом шаге видна биекция.",
    tags: { object: "мощность", lever: "биекции", check: "счётное ↔ несчётное" },
  },
  {
    id: "statements",
    file: "statements.html",
    module: "logic",
    mark: "¬",
    topic: "Высказывания",
    title: "Формула и дерево разбора",
    blurb: "Таблица истинности, дерево разбора и проверка законов: связки в одном окне.",
    tags: { object: "формула", lever: "связки и дерево", check: "таблица и законы" },
  },
  {
    id: "fol",
    file: "fol.html",
    module: "logic",
    mark: "∀",
    topic: "Логика первого порядка",
    title: "Модель и кванторы",
    blurb: "Предикаты, свободные переменные и порядок кванторов на конечной модели.",
    tags: { object: "предикаты", lever: "кванторы и модель", check: "истина или контрпример" },
  },
  {
    id: "deduction",
    file: "deduction.html",
    module: "logic",
    mark: "⊢",
    topic: "Натуральная дедукция",
    title: "Вывод в стиле Фитча",
    blurb: "Вывод из посылок к цели: правила, ссылки и подвыводы. Проверка каждого шага идёт сразу.",
    tags: { object: "вывод", lever: "правила и подвыводы", check: "корректность шагов" },
  },
  {
    id: "semantics",
    file: "semantics.html",
    module: "logic",
    mark: "⊨",
    topic: "Семантика",
    title: "Модели и следствие",
    blurb: "Посылки, заключение и контрпример. Таблица перебирает модели и показывает, где следствие ломается.",
    tags: { object: "следствие", lever: "модели и посылки", check: "минимальный контрпример" },
  },
  {
    id: "boolean-functions",
    file: "boolean-functions.html",
    module: "boolean",
    mark: "f",
    top: true,
    topic: "Булевы функции",
    title: "Представления булевой функции",
    blurb: "Таблица, вектор, полином Жегалкина и классы Поста для одной функции.",
    tags: { object: "булева функция", lever: "таблица значений", check: "представления и Пост" },
  },
  {
    id: "minimization",
    file: "minimization.html",
    module: "boolean",
    mark: "K",
    top: true,
    topic: "Минимизация",
    title: "Карта Карно",
    blurb:
      "2-6 переменных, безразличные наборы, ДНФ и КНФ, все минимальные покрытия, простые импликанты и 3D-куб состояний.",
    tags: { object: "карта Карно", lever: "единицы и безразличные", check: "минимальное покрытие" },
  },
  {
    id: "bdd",
    file: "bdd.html",
    module: "boolean",
    mark: "BDD",
    top: true,
    topic: "Диаграммы решений",
    title: "Порядок переменных в ROBDD",
    blurb: "Одна функция при разных порядках переменных. Число узлов меняется, каноничность остаётся.",
    tags: { object: "ROBDD", lever: "порядок переменных", check: "число узлов и канон" },
  },
  {
    id: "sat",
    file: "sat.html",
    module: "boolean",
    mark: "SAT",
    top: true,
    topic: "SAT",
    title: "SAT-плейграунд",
    blurb:
      "ALO, AMO, at-most-k, pairwise, sequential, totalizer и BDD. DPLL и WalkSAT решают типовые задачи, модель проверяется по клаузам.",
    tags: { object: "CNF", lever: "кодировки и солверы", check: "выполнимость и цена" },
  },
  {
    id: "encodings",
    file: "encodings.html",
    module: "boolean",
    mark: "∃",
    topic: "NP-сведения",
    title: "NP-задачи в CNF",
    blurb:
      "Шесть сведений к CNF — раскраска, гамильтонов цикл, ДКА по словарю, дерево решений, схема и граф по степеням — и митер для эквивалентности схем.",
    tags: { object: "NP-задача", lever: "сведение в CNF", check: "свидетель модели" },
  },
  {
    id: "latches",
    file: "latches.html",
    module: "boolean",
    mark: "Q",
    topic: "Схемы и память",
    title: "Защёлки и триггеры",
    blurb:
      "SR-защёлка, D-защёлка и D-триггер: обратная связь, прозрачность и захват по фронту на живой схеме и временной диаграмме.",
    tags: { object: "бит памяти", lever: "входы и такт", check: "удержание и фронт" },
  },
  {
    id: "circuit",
    file: "circuit.html",
    module: "boolean",
    mark: "CIR",
    topic: "Схемы и память",
    title: "Редактор схем",
    blurb:
      "Комбинационные и последовательные схемы из вентилей и блоков: редактор, симулятор, таблица истинности и временная диаграмма.",
    tags: { object: "логическая схема", lever: "вентили и блоки", check: "таблица и волна" },
  },
  {
    id: "hamming",
    file: "hamming.html",
    module: "codes",
    mark: "7,4",
    top: true,
    topic: "Коды Хэмминга",
    title: "Синдром Хэмминга",
    blurb:
      "Информационные и проверочные биты, синдром. В базовом (7,4,3) одна ошибка исправляется, две маскируются под одну; расширенный (8,4,4) обнаруживает две.",
    tags: { object: "код Хэмминга", lever: "биты и ошибка", check: "синдром и дистанция" },
  },
  {
    id: "reed-muller",
    file: "reed-muller.html",
    module: "codes",
    mark: "RM",
    top: true,
    topic: "Коды Рида — Маллера",
    title: "Код Рида — Маллера",
    blurb: "Аффинные таблицы истинности, голосование за коэффициенты и Mariner 9: от RM(1,m) к RM(r,m).",
    tags: { object: "RM(r,m)", lever: "коэффициенты", check: "голосование и дистанция" },
  },
  {
    id: "reed-solomon",
    file: "reed-solomon.html",
    module: "codes",
    mark: "RS",
    topic: "Коды Рида — Соломона",
    title: "Код Рида — Соломона",
    blurb: "GF(8), RS(7,k), символьные ошибки и восстановление многочлена: интерполяция и Берлекамп — Уэлч.",
    tags: { object: "RS(n,k)", lever: "GF(8) и ошибки", check: "интерполяция и синдром" },
  },
  {
    id: "huffman",
    file: "huffman.html",
    module: "codes",
    mark: "H",
    topic: "Сжатие",
    title: "Дерево Хаффмана",
    blurb: "Жадные слияния, коды, средняя длина и энтропия. Видно, сколько стоит префиксный код.",
    tags: { object: "префиксный код", lever: "слияния и частоты", check: "энтропия и длина" },
  },
  {
    id: "rsa",
    file: "rsa.html",
    module: "number-theory",
    mark: "RSA",
    topic: "Криптография",
    title: "RSA",
    blurb: "Генерация ключей, модульное возведение в степень, подпись и атаки на учебный RSA.",
    tags: { object: "RSA", lever: "ключи и шифр", check: "факторизация и атака" },
  },
  {
    id: "computation",
    file: "computation.html",
    module: "computation",
    mark: "T",
    topic: "Теория вычислений",
    title: "Теория вычислений",
    blurb: "Автоматы, машины Тьюринга и классификация языков: от диаграммы состояний к неразрешимости.",
    tags: { object: "автоматы и МТ", lever: "состояния и ленты", check: "язык и разрешимость" },
  },
  {
    id: "regular-expressions",
    file: "regular-expressions.html",
    module: "computation",
    mark: ".*",
    topic: "Регулярные языки",
    title: "Регулярные выражения и автомат",
    blurb:
      "Регулярное выражение, ε-NFA Томпсона, ДКА по подмножествам и минимальный ДКА: классы Майхилла — Нерода и трасса слова.",
    tags: { object: "регулярное выражение", lever: "синтаксис и слово", check: "Томпсон, ДКА, минимизация" },
  },
  {
    id: "combinatorics",
    file: "combinatorics.html",
    module: "combinatorics",
    mark: "12",
    topic: "Комбинаторика",
    title: "Двенадцатеричный путь",
    blurb: "Орбиты функций из n шаров в k ящиков: двенадцать случаев, формулы и размер склеенной орбиты.",
    tags: { object: "орбиты функций n → k", lever: "шары и ящики", check: "Стирлинг и разбиения" },
  },
  {
    id: "inclusion-exclusion",
    file: "inclusion-exclusion.html",
    module: "combinatorics",
    mark: "∪",
    topic: "Комбинаторика",
    title: "Включения-исключения",
    blurb:
      "Беспорядки и сюръекции через формулу включений-исключений: развёрнутая сумма, свидетели и независимый перебор.",
    tags: { object: "объединение событий", lever: "плохие свойства", check: "переучёт и перебор" },
  },
  {
    id: "generating-functions",
    file: "generating-functions.html",
    module: "combinatorics",
    mark: "Σ",
    topic: "Производящие функции",
    title: "Производящие функции и рекуррентности",
    blurb:
      "Линейная рекуррентность, рациональная функция P(x)/Q(x), развёртка в ряд и комбинаторные семейства: Фибоначчи, центральные биномиальные коэффициенты и разбиения монетами.",
    tags: { object: "производящая функция", lever: "рекуррентность и ряд", check: "P/Q и комбинаторный счёт" },
  },
];

const byId = new Map(labs.map((lab) => [lab.id, lab]));

export const catalog: Catalog = {
  modules,
  labs,
  byId,
  moduleOf(id) {
    return modules.find((module) => module.id === id) || modules[0];
  },
  labsOf(moduleId) {
    return labs.filter((lab) => lab.module === moduleId);
  },
};
