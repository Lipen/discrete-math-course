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
    blurb: "Код Хэмминга исправляет ошибку, код Хаффмана сжимает: синдром, дерево, энтропия.",
  },
];

const labs: LabEntry[] = [
  {
    id: "relations",
    file: "relations.html",
    module: "structures",
    mark: "R",
    topic: "Отношения",
    title: "Бинарные отношения",
    blurb: "Матрица, граф и фактор-множество одного отношения. Замыкания, свойства и классы эквивалентности.",
    tags: ["матрица", "замыкания", "фактор"],
  },
  {
    id: "order",
    file: "order.html",
    module: "structures",
    mark: "⇅",
    topic: "Порядок",
    title: "Отношения порядка",
    blurb: "Высота и ширина конечного порядка. Разложения на цепи и антицепи, теоремы Мирского и Дилуорса.",
    tags: ["Мирский", "Дилуорс", "антицепь"],
  },
  {
    id: "functions",
    file: "functions.html",
    module: "structures",
    mark: "→",
    topic: "Функции",
    title: "Функции и отображения",
    blurb: "Инъекции, сюръекции и биекции. Слои, прообразы и счёт склеек и пропусков.",
    tags: ["склейки", "прообраз", "мощность"],
  },
  {
    id: "sets",
    file: "sets.html",
    module: "infinity",
    mark: "=",
    top: true,
    topic: "Множества",
    title: "Множества и тождества",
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
    title: "Мощность множеств",
    blurb: "Счётные множества и диагональ Кантора. Отель Гильберта, нумерация целых, несчётность.",
    tags: ["биекция", "N×N", "диагональ"],
  },
  {
    id: "statements",
    file: "statements.html",
    module: "logic",
    mark: "¬",
    topic: "Высказывания",
    title: "Логика высказываний",
    blurb: "Формулы, таблицы истинности и деревья разбора. Проверка законов и эквивалентностей.",
    tags: ["таблица", "дерево", "закон"],
  },
  {
    id: "fol",
    file: "fol.html",
    module: "logic",
    mark: "∀",
    topic: "Логика первого порядка",
    title: "Логика предикатов",
    blurb: "Кванторы, свободные переменные и модели. Свидетели, контрпримеры и порядок кванторов.",
    tags: ["FOL", "кванторы", "модель"],
  },
  {
    id: "deduction",
    file: "deduction.html",
    module: "logic",
    mark: "⊢",
    topic: "Натуральная дедукция",
    title: "Натуральный вывод",
    blurb: "Натуральный вывод в стиле Фитча. Правила, ссылки, подвыводы и проверка шага.",
    tags: ["Фитч", "правила", "подвывод"],
  },
  {
    id: "semantics",
    file: "semantics.html",
    module: "logic",
    mark: "⊨",
    topic: "Семантика",
    title: "Семантика логики высказываний",
    blurb: "Модели посылок и заключение. Таблица моделей и минимальный контрпример.",
    tags: ["⊨", "модель", "контрпример"],
  },
  {
    id: "boolean-functions",
    file: "boolean-functions.html",
    module: "boolean",
    mark: "f",
    top: true,
    topic: "Булевы функции",
    title: "Булевы функции",
    blurb: "Таблица истинности, полином Жегалкина, карта Карно и классы Поста одной функции.",
    tags: ["таблица", "Жегалкин", "Пост"],
  },
  {
    id: "minimization",
    file: "minimization.html",
    module: "boolean",
    mark: "K",
    top: true,
    topic: "Минимизация",
    title: "Минимизация булевых функций",
    blurb: "Карта Карно, простые импликанты и точный минимум ДНФ или КНФ; безразличные наборы.",
    tags: ["Карно", "импликанты", "минимум"],
  },
  {
    id: "bdd",
    file: "bdd.html",
    module: "boolean",
    mark: "BDD",
    top: true,
    topic: "Диаграммы решений",
    title: "Диаграммы решений",
    blurb: "ROBDD при разных порядках переменных. Каноничность, размер и выбор порядка.",
    tags: ["ROBDD", "порядок", "каноничность"],
  },
  {
    id: "sat",
    file: "sat.html",
    module: "boolean",
    mark: "SAT",
    top: true,
    topic: "SAT",
    title: "SAT и DPLL",
    blurb: "CNF и DPLL: юнит-пропагация, конфликты, откат и цена поиска.",
    tags: ["CNF", "DPLL", "откат"],
  },
  {
    id: "encodings",
    file: "encodings.html",
    module: "boolean",
    mark: "∃",
    topic: "Кодировки",
    title: "SAT-кодировки",
    blurb:
      "Шесть сведений к CNF: раскраска, гамильтонов цикл, ДФА по словарю, дерево решений, схема и граф по степеням.",
    tags: ["CNF", "Карп", "синтез"],
  },
  {
    id: "hamming",
    file: "hamming.html",
    module: "codes",
    mark: "7,4",
    top: true,
    topic: "Коды Хэмминга",
    title: "Код Хэмминга",
    blurb: "Код Хэмминга (7,4): проверочные биты, синдром, исправление одной ошибки.",
    tags: ["синдром", "7,4", "исправление"],
  },
  {
    id: "huffman",
    file: "huffman.html",
    module: "codes",
    mark: "H",
    topic: "Сжатие",
    title: "Код Хаффмана",
    blurb: "Префиксный код Хаффмана: слияния, средняя длина, энтропия и граница Крафта.",
    tags: ["жадность", "префикс", "энтропия"],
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
