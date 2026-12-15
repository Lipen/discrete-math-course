/* Catalog of the discrete-mathematics lab stand. */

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
  tags: string[];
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
    blurb: "Одна функция в разных представлениях, DPLL и цена поиска: таблица, полином, карта Карно, ROBDD.",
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
    blurb: "Сети, потоки и разрезы: остаточная сеть, теорема max-flow = min-cut, паросочетания.",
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
    blurb: "Двенадцатеричный путь: функции, композиции, разбиения множеств и чисел.",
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
    tags: ["матрица", "замыкания", "фактор"],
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
    tags: ["Мирский", "Дилуорс", "антицепь"],
  },
  {
    id: "functions",
    file: "functions.html",
    module: "structures",
    mark: "→",
    topic: "Функции",
    title: "Две потери отображения",
    blurb: "Стрелки-редактор, прообразы значений и два числа: склейки и пропуски. Инъекция, сюръекция, биекция и счёт.",
    tags: ["склейки", "прообраз", "мощность"],
  },
  {
    id: "flow",
    file: "flow.html",
    module: "graphs",
    mark: "s-t",
    topic: "Сетевые потоки",
    title: "Поток и разрез",
    blurb: "Редактируемая сеть, шаги Эдмондса - Карпа, остаточная сеть и минимальный разрез той же ёмкости.",
    tags: ["поток", "разрез", "Эдмондс-Карп"],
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
    tags: ["тождества", "контрпример", "8 регионов"],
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
    tags: ["биекция", "N×N", "диагональ"],
  },
  {
    id: "statements",
    file: "statements.html",
    module: "logic",
    mark: "¬",
    topic: "Высказывания",
    title: "Формула и дерево разбора",
    blurb: "Таблица истинности, дерево разбора и проверка законов: связки в одном окне.",
    tags: ["таблица", "дерево", "закон"],
  },
  {
    id: "fol",
    file: "fol.html",
    module: "logic",
    mark: "∀",
    topic: "Логика первого порядка",
    title: "Модель и кванторы",
    blurb: "Предикаты, свободные переменные и порядок кванторов на конечной модели.",
    tags: ["FOL", "кванторы", "модель"],
  },
  {
    id: "deduction",
    file: "deduction.html",
    module: "logic",
    mark: "⊢",
    topic: "Натуральная дедукция",
    title: "Вывод в стиле Фитча",
    blurb: "Вывод из посылок к цели: правила, ссылки и подвыводы. Проверка каждого шага идёт сразу.",
    tags: ["Фитч", "правила", "подвывод"],
  },
  {
    id: "semantics",
    file: "semantics.html",
    module: "logic",
    mark: "⊨",
    topic: "Семантика",
    title: "Модели и следствие",
    blurb: "Посылки, заключение и контрпример. Таблица перебирает модели и показывает, где следствие ломается.",
    tags: ["⊨", "модель", "контрпример"],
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
    tags: ["таблица", "Жегалкин", "Пост"],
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
    tags: ["Карно", "импликанты", "ДНФ/КНФ", "куб"],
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
    tags: ["ROBDD", "порядок", "каноничность"],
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
    tags: ["ALO", "AMO", "BDD", "DPLL"],
  },
  {
    id: "encodings",
    file: "encodings.html",
    module: "boolean",
    mark: "∃",
    topic: "NP-сведения",
    title: "NP-задачи в CNF",
    blurb:
      "Шесть сведений к CNF: раскраска, гамильтонов цикл, ДКА по словарю, дерево решений, схема и граф по степеням.",
    tags: ["CNF", "Карп", "сведения"],
  },
  {
    id: "hamming",
    file: "hamming.html",
    module: "codes",
    mark: "7,4",
    top: true,
    topic: "Коды Хэмминга",
    title: "Синдром Хэмминга",
    blurb: "Информационные и проверочные биты, синдром. Одна ошибка исправляется, две обнаруживаются.",
    tags: ["синдром", "7,4", "исправление"],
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
    tags: ["RM", "мажоритарное", "Хэмминг"],
  },
  {
    id: "reed-solomon",
    file: "reed-solomon.html",
    module: "codes",
    mark: "RS",
    topic: "Коды Рида — Соломона",
    title: "Код Рида — Соломона",
    blurb: "GF(8), RS(7,k), символьные ошибки и восстановление многочлена: интерполяция и Берлекамп — Уэлч.",
    tags: ["RS", "GF(8)", "интерполяция"],
  },
  {
    id: "huffman",
    file: "huffman.html",
    module: "codes",
    mark: "H",
    topic: "Сжатие",
    title: "Дерево Хаффмана",
    blurb: "Жадные слияния, коды, средняя длина и энтропия. Видно, сколько стоит префиксный код.",
    tags: ["жадность", "префикс", "энтропия"],
  },
  {
    id: "rsa",
    file: "rsa.html",
    module: "number-theory",
    mark: "RSA",
    topic: "Криптография",
    title: "RSA",
    blurb: "Генерация ключей, модульное возведение в степень, подпись и атаки на учебный RSA.",
    tags: ["RSA", "модулярная арифметика", "факторизация"],
  },
  {
    id: "computation",
    file: "computation.html",
    module: "computation",
    mark: "T",
    topic: "Теория вычислений",
    title: "Теория вычислений",
    blurb: "Автоматы, машины Тьюринга и классификация языков: от диаграммы состояний к неразрешимости.",
    tags: ["автоматы", "Тьюринг", "неразрешимость"],
  },
  {
    id: "combinatorics",
    file: "combinatorics.html",
    module: "combinatorics",
    mark: "12",
    topic: "Комбинаторика",
    title: "Двенадцатеричный путь",
    blurb:
      "Шары и ящики, функции, сюръекции, Стирлинг и разбиения: все двенадцать случаев с формулами и конфигурациями.",
    tags: ["12-fold", "Стирлинг", "разбиения"],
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
