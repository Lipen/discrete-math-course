<script>
  import {
    codeword,
    codewordDistances,
    corrected,
    decodeExtended,
    errorCount,
    extendedCodeword,
    findColumn,
    generatorFor,
    gf2MatVec,
    hammingPacking,
    isOrthogonal,
    locateInStandardArray,
    minimumDistance,
    nearestCodewords,
    parityCheckFor,
    permuteVector,
    received,
    standardArray,
    systematicGenerator,
    systematicOrder,
    systematicP,
    systematicParityCheck,
    syndrome,
    weightDistribution,
  } from "./code";
  import BitRow from "../shared/BitRow.svelte";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import Tabs from "../shared/Tabs.svelte";
  import { initialTab } from "../shared/tabs";

  let data = $state([1, 0, 1, 1]);
  let errorMask = $state(0);
  let extended = $state(false);
  let matrixOrder = $state("natural");
  let selectedPos = $state(null);
  let hoverPos = $state(null);

  const modes = [
    { id: "hamming", label: "(7,4)" },
    { id: "extended", label: "(8,4,4)" },
  ];
  const orderOptions = [
    { id: "natural", label: "Позиции кода" },
    { id: "systematic", label: "Данные сначала" },
  ];
  const labTabs = [
    { id: "word", label: "Код и синдром", panelId: "panel-hamming-word" },
    { id: "matrices", label: "Матрицы H и G", panelId: "panel-hamming-matrices" },
    { id: "codebook", label: "Кодовые слова", panelId: "panel-hamming-codebook" },
    { id: "array", label: "Стандартное расположение", panelId: "panel-hamming-array" },
  ];
  let activeTab = $state(initialTab(labTabs.map((tab) => tab.id), "word"));

  const presetSpecs = [
    {
      group: "Показательные",
      id: "1011",
      label: "1011 · классический",
      description: "Классический пример: три единицы, кодовое слово (7,4) веса 4.",
    },
    {
      group: "Показательные",
      id: "1000",
      label: "1000 · минимальный вес",
      description: "Одна единица в d₁: слово (7,4) равно 1110000 веса 3 — граница d = 3.",
    },
    {
      group: "Показательные",
      id: "0110",
      label: "0110 · две единицы",
      description: "Единицы в d₂ и d₃: слово (7,4) равно 1100110 веса 4.",
    },
    {
      group: "Показательные",
      id: "0101",
      label: "0101 · диагональ",
      description: "Единицы в d₂ и d₄: слово (7,4) равно 0100101 веса 3.",
    },
    {
      group: "Крайние",
      id: "1111",
      label: "1111 · все единицы",
      description: "Все информационные биты равны 1: слово (7,4) равно 1111111, дополнение нулевого.",
    },
    {
      group: "Крайние",
      id: "0000",
      label: "0000 · нулевое",
      description: "Нулевое сообщение: кодовое слово и синдром нулевые, удобная отправная точка.",
    },
  ];
  const presetGroups = ["Показательные", "Крайние"].map((title) => ({
    title,
    items: presetSpecs
      .filter((preset) => preset.group === title)
      .map((preset) => ({
        id: preset.id,
        label: preset.label,
        description: preset.description,
        meta: [`${[...preset.id].filter((bit) => bit === "1").length} из 4 единиц`],
      })),
  }));
  const presetNote = $derived(
    presetSpecs.find((preset) => preset.id === data.join(""))?.description ??
      "Своё сообщение: биты d₁…d₄ заданы вручную; выбор примера заменит их.",
  );

  const controlsHelp = {
    title: "Код, сообщение и ошибки",
    summary: "Выберите вариант кода и сообщение, затем внесите ошибки: все вкладки пересчитаются синхронно.",
    details: [
      "Код (7,4) — классический код Хэмминга с исправлением одной ошибки; (8,4,4) добавляет общий бит чётности и работает как SECDED.",
      "Биты d₁…d₄ — сообщение. Кнопки данных и примеры меняют его и сбрасывают внесённые ошибки.",
      "«Случайная ошибка» добавляет одну ошибку в случайную незатронутую позицию, «Две ошибки» ставит ровно две, «Сбросить ошибки» очищает маску.",
      "Ошибки также переключаются кликом по битам в строке r на вкладке «Код и синдром».",
    ],
  };
  const wordHelp = {
    title: "Кодовое слово и синдром",
    summary: "Четыре бита сообщения дополняются проверочными битами; синдром показывает, какой бит принятого слова сломан.",
    details: [
      "Проверочные p₁, p₂, p₄ вычисляются по контрольным группам: p₁ = d₁ ⊕ d₂ ⊕ d₄, p₂ = d₁ ⊕ d₃ ⊕ d₄, p₄ = d₂ ⊕ d₃ ⊕ d₄.",
      "Бит p₀ расширенного кода — общая чётность: он делает вес каждого слова чётным и превращает (7,4,3) в SECDED-код (8,4,4).",
      "В строке r нажмите на любую клетку, чтобы перевернуть принятый бит. Синдром s = H rᵀ — двоичная запись позиции одиночной ошибки.",
      "Клик по номеру или клетке позиции фиксирует столбец: подсвечиваются его вклад в синдром, столбец H и строка векторной диаграммы.",
    ],
  };
  const matrixHelp = {
    title: "Матрицы H и G",
    summary: "H задаёт проверки (ядро H — код), G кодирует сообщение; перестановка столбцов приводит код к систематическому виду.",
    details: [
      "В естественном порядке столбцы H — двоичные записи номеров позиций 1…7 (младший бит в строке s₁); поэтому синдром одиночной ошибки совпадает с её столбцом.",
      "G Hᵀ = 0: каждая строка G лежит в ядре H. Строки G — кодовые слова единичных сообщений e₁…e₄.",
      "Систематический порядок ставит данные первыми: G′ = (I₄ | P), H′ = (Pᵀ | I₃), а для расширенного кода H′ = (Pᵀ | I₄).",
      "Нажмите заголовок столбца, чтобы выбрать позицию; строки ниже показывают m, c, r, s и исправленное слово в выбранном порядке координат.",
    ],
  };
  const codebookHelp = {
    title: "Кодовые слова, веса и расстояние",
    summary: "Линейный код — 16 слов; минимальное расстояние d равно минимальному весу ненулевого слова.",
    details: [
      "Расстояние Хэмминга — число различающихся позиций; для двоичных слов это вес XOR.",
      "Спектр весов (7,4,3): 1 + 7z³ + 7z⁴ + z⁷, откуда d = 3; у расширенного (8,4,4): 1 + 14z⁴ + z⁸, d = 4.",
      "Шар радиуса 1 в (7,4,3) содержит 8 строк, а 16 слов покрывают 16·8 = 128 = 2⁷ строк — код совершенный.",
      "Таблица выделяет переданное слово c и ближайшие к принятому r слова; при двух ошибках ближайших слов несколько и коррекция невозможна.",
    ],
  };
  const arrayHelp = {
    title: "Стандартное расположение",
    summary: "Строки — смежные классы кода, столбцы — кодовые слова, ячейки — все принятые слова e ⊕ c.",
    details: [
      "Синдром H rᵀ задаёт строку, а первая колонка содержит лидеров минимального веса; первая строка — все 16 кодовых слов.",
      "В ячейке строки лидера e и столбца сообщения m стоит слово e ⊕ c, где c = mG. Клик по ячейке подставляет это слово как принятое r.",
      "Для (7,4) восемь строк возглавляют 0 и семь слов веса 1: код совершенный, лидер единственен, декодирование даёт ближайшее слово.",
      "Для (8,4,4) строк 16: семь строк имеют по четыре лидера веса 2. Таблица выбирает один из них и даёт одно из ближайших слов, а SECDED-декодер двойные ошибки не исправляет.",
    ],
  };

  const positionChecks = {
    1: "проверяет d₁, d₂, d₄ (строка s₁)",
    2: "проверяет d₁, d₃, d₄ (строка s₂)",
    3: "входит в проверки s₁ и s₂",
    4: "проверяет d₂, d₃, d₄ (строка s₄)",
    5: "входит в проверки s₁ и s₄",
    6: "входит в проверки s₂ и s₄",
    7: "входит в проверки s₁, s₂ и s₄",
    8: "общая чётность всего слова (строка p₀)",
  };
  const dataIndexByPosition = { 3: 0, 5: 1, 6: 2, 7: 3 };

  function positionHelp(pos) {
    return positionChecks[pos] ?? "";
  }

  const positions = $derived(extended ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3, 4, 5, 6, 7]);
  const systematicIndices = $derived(systematicOrder(extended));
  const dataFirstPositions = $derived(systematicIndices.map((index) => index + 1));
  const displayPositions = $derived(
    matrixOrder === "systematic" ? dataFirstPositions : positions,
  );
  const displayH = $derived(
    matrixOrder === "systematic" ? systematicParityCheck(extended) : parityCheckFor(extended),
  );
  const displayG = $derived(
    matrixOrder === "systematic" ? systematicGenerator(extended) : generatorFor(extended),
  );
  const P = $derived(systematicP(extended));

  function roleOf(pos) {
    if (pos === 1 || pos === 2 || pos === 4) {
      return { cls: "parity", label: "p" + pos, tex: "p_" + pos };
    }
    if (extended && pos === 8) return { cls: "parity", label: "p0", tex: "p_0" };
    if (pos === 3) return { cls: "data", label: "d1", tex: "d_1" };
    if (pos === 5) return { cls: "data", label: "d2", tex: "d_2" };
    if (pos === 6) return { cls: "data", label: "d3", tex: "d_3" };
    return { cls: "data", label: "d4", tex: "d_4" };
  }

  const code = $derived(extended ? extendedCodeword(data) : codeword(data));
  const row = $derived(received(code, errorMask));
  const syn = $derived(syndrome(row));
  const ext = $derived(extended ? decodeExtended(row) : null);
  const fixed = $derived(ext ? ext.word : corrected(row, syn.value));
  const actualErrors = $derived(errorCount(errorMask));
  const decodedMessage = $derived([fixed[2], fixed[4], fixed[5], fixed[6]].join(""));
  const decodedMatches = $derived(decodedMessage === data.join(""));
  const correctedPos = $derived.by(() => {
    if (actualErrors !== 1) return null;
    return extended ? (ext?.position ?? null) : syn.value;
  });
  const check = $derived.by(() => {
    if (extended) {
      const synValue = ext?.syndrome.value ?? syn.value;
      const parity = ext?.parity ?? 0;
      if (actualErrors === 0) {
        return { kind: "ok", text: "Ошибки нет: синдром 0, общая чётность 0." };
      }
      if (actualErrors === 1) {
        const position = ext?.position ?? null;
        const where =
          position === 8 ? "бит общей чётности p0 (позиция 8)" : `позицию ${position}`;
        return {
          kind: "ok",
          text: `Одна ошибка. Общая чётность 1, синдром ${synValue}. Декодер исправляет ${where}.`,
        };
      }
      if (actualErrors === 2) {
        return {
          kind: "warn",
          text: `Две ошибки. Синдром ${synValue}, общая чётность ${parity}: расширенный код обнаруживает двойную ошибку, но декодер НЕ исправляет её — слово оставлено как принято.`,
        };
      }
      return {
        kind: "warn",
        text: `Перевёрнутых битов: ${actualErrors}. SECDED гарантирует исправление одной ошибки и обнаружение двух; при трёх и более коррекция может быть неверной.`,
      };
    }
    if (actualErrors === 0 && syn.value === 0) return { kind: "ok", text: "Ошибки нет: синдром 0." };
    if (actualErrors === 1) {
      return {
        kind: "ok",
        text: `Одна ошибка. Синдром указывает на позицию ${syn.value}. Декодер переворачивает этот бит.`,
      };
    }
    if (actualErrors >= 2) {
      const action =
        syn.value === 0
          ? "Синдром 0: декодер ошибку не видит и ничего не исправляет."
          : `Декодер переворачивает позицию ${syn.value} и может получить другое кодовое слово.`;
      return {
        kind: "warn",
        text: `Перевёрнутых битов: ${actualErrors}. В коде (7,4,3) две ошибки маскируются под одну: декодер не обнаруживает их надёжно. ${action}`,
      };
    }
    return { kind: "warn", text: `Синдром ${syn.value}, ошибок не внесено. Проверьте слово.` };
  });
  const formulas = $derived.by(() => {
    const [d1, d2, d3, d4] = data;
    const lines = [
      `p_1 &= d_1 \\oplus d_2 \\oplus d_4 = ${d1 ^ d2 ^ d4}`,
      `p_2 &= d_1 \\oplus d_3 \\oplus d_4 = ${d1 ^ d3 ^ d4}`,
      `p_4 &= d_2 \\oplus d_3 \\oplus d_4 = ${d2 ^ d3 ^ d4}`,
    ];
    if (extended) {
      lines.push(`p_0 &= c_1 \\oplus c_2 \\oplus \\dots \\oplus c_7 = ${code[7]}`);
    }
    return `\\begin{aligned} ${lines.join(" \\\\ ")} \\end{aligned}`;
  });

  /* ---------- linked matrix workspace ---------- */
  const displayRow = $derived(
    matrixOrder === "systematic" ? permuteVector(row, systematicIndices) : row,
  );
  const displayCode = $derived(
    matrixOrder === "systematic" ? permuteVector(code, systematicIndices) : code,
  );
  const displayFixed = $derived(
    matrixOrder === "systematic" ? permuteVector(fixed, systematicIndices) : fixed,
  );
  const displaySyndrome = $derived(gf2MatVec(displayH, displayRow));
  const matchColumn = $derived(findColumn(displayH, displaySyndrome));
  const matchPosition = $derived(matchColumn ? displayPositions[matchColumn - 1] : null);
  const focusPos = $derived(
    hoverPos ?? selectedPos ?? (actualErrors === 1 ? correctedPos : null),
  );
  const focusColumn = $derived(
    focusPos ? parityCheckFor(extended).map((matrixRow) => matrixRow[focusPos - 1] & 1) : null,
  );
  const displayFocusColumn = $derived(
    focusPos
      ? displayH.map((matrixRow) => matrixRow[displayPositions.indexOf(focusPos)] & 1)
      : null,
  );

  const syndromeChips = $derived.by(() => {
    const items = [
      { tex: `s_1 = ${syn.s1}`, on: syn.s1 === 1, contrib: focusColumn?.[0] === 1 },
      { tex: `s_2 = ${syn.s2}`, on: syn.s2 === 1, contrib: focusColumn?.[1] === 1 },
      { tex: `s_4 = ${syn.s4}`, on: syn.s4 === 1, contrib: focusColumn?.[2] === 1 },
    ];
    if (extended) {
      const parity = ext?.parity ?? 0;
      items.push({
        tex: `p_0 = r_1 \\oplus \\dots \\oplus r_8 = ${parity}`,
        on: parity === 1,
        contrib: focusColumn?.[3] === 1,
      });
    }
    return items;
  });

  const matrixViews = $derived.by(() => {
    const hLabels =
      matrixOrder === "systematic" && extended
        ? ["h_1", "h_2", "h_3", "h_4"]
        : extended
          ? ["s_1", "s_2", "s_4", "p_0"]
          : ["s_1", "s_2", "s_4"];
    return [
      {
        id: "H",
        title: matrixOrder === "systematic" ? "H'" : "H",
        caption: matrixOrder === "systematic" ? "" : "строки — проверки, столбцы — позиции",
        captionTex:
          matrixOrder === "systematic"
            ? extended
              ? "H' = (P^T \\mid I_4)"
              : "H' = (P^T \\mid I_3)"
            : null,
        matrix: displayH,
        kind: "H",
        rowLabels: hLabels,
      },
      {
        id: "G",
        title: matrixOrder === "systematic" ? "G'" : "G",
        caption: matrixOrder === "systematic" ? "" : "строки — образы единичных сообщений",
        captionTex: matrixOrder === "systematic" ? "G' = (I_4 \\mid P)" : null,
        matrix: displayG,
        kind: "G",
        rowLabels: ["e_1", "e_2", "e_3", "e_4"],
      },
    ];
  });

  const syndromeLabels = $derived(
    extended ? ["s_1", "s_2", "s_4", "p_0"] : ["s_1", "s_2", "s_4"],
  );
  const vectorRows = $derived.by(() => {
    const orderedMask = displayPositions.map((pos) => Boolean(errorMask & (1 << (pos - 1))));
    const cName = matrixOrder === "systematic" ? "c' = mG'" : "c = mG";
    const sName = matrixOrder === "systematic" ? "s' = H' r'^T" : "s = H r^T";
    return [
      {
        id: "m",
        labelTex: "m",
        cls: "message",
        cells: displayPositions.map((pos) => {
          const index = dataIndexByPosition[pos];
          if (index === undefined) {
            return { empty: true, bit: 0, labelTex: "", pos: null, error: false };
          }
          return { empty: false, bit: data[index], labelTex: roleOf(pos).tex, pos, error: false };
        }),
      },
      {
        id: "c",
        labelTex: cName,
        cls: "code",
        cells: displayPositions.map((pos, index) => ({
          empty: false,
          bit: displayCode[index],
          labelTex: String(pos),
          pos,
          error: false,
        })),
      },
      {
        id: "r",
        labelTex: "r = c + e",
        cls: "recv",
        cells: displayPositions.map((pos, index) => ({
          empty: false,
          bit: displayRow[index],
          labelTex: String(pos),
          pos,
          error: orderedMask[index],
        })),
      },
      {
        id: "s",
        labelTex: sName,
        cls: "syndrome",
        cells: displaySyndrome.map((bit, index) => ({
          empty: false,
          bit,
          labelTex: syndromeLabels[index],
          pos: null,
          error: false,
        })),
      },
      {
        id: "fixed",
        labelTex: "\\hat c",
        cls: "fixed",
        cells: displayPositions.map((pos, index) => ({
          empty: false,
          bit: displayFixed[index],
          labelTex: String(pos),
          pos,
          error: false,
        })),
      },
    ];
  });

  const displayOrthogonal = $derived(isOrthogonal(displayG, displayH));
  const displayCodeValid = $derived(
    gf2MatVec(displayH, displayCode).every((bit) => bit === 0),
  );
  const displayFixedValid = $derived(
    gf2MatVec(displayH, displayFixed).every((bit) => bit === 0),
  );
  const naturalRoleTex = $derived(positions.map((pos) => roleOf(pos).tex));
  const dataFirstRoleTex = $derived(dataFirstPositions.map((pos) => roleOf(pos).tex));

  /* ---------- codebook, distance and packing ---------- */
  const codeEntries = $derived(codewordDistances(row, extended));
  const nearest = $derived(nearestCodewords(row, extended));
  const nearestMin = $derived(nearest[0]?.distance ?? 0);
  const weights = $derived(weightDistribution(extended));
  const minDistance = $derived(minimumDistance(extended));
  const packing = $derived(hammingPacking(extended));
  const rate = $derived(4 / (extended ? 8 : 7));
  const weightPolynomial = $derived.by(() => {
    const terms = weights.map(({ weight, count }) => {
      if (weight === 0) return count === 1 ? "1" : `${count}`;
      return `${count === 1 ? "" : count}z^{${weight}}`;
    });
    return `W_C(z) = ${terms.join(" + ")}`;
  });
  const packingTex = $derived(
    packing.perfect
      ? `${packing.codewords} \\cdot (1 + ${packing.n}) = ${packing.covered} = 2^{${packing.n}}`
      : `${packing.codewords} \\cdot (1 + ${packing.n}) = ${packing.covered} < ${packing.space} = 2^{${packing.n}}`,
  );
  const nearestInfo = $derived.by(() => {
    const containsSent = nearest.some((entry) => entry.message.join("") === data.join(""));
    if (actualErrors === 0 && nearestMin === 0) {
      return {
        kind: "ok",
        text: "Ошибок нет: r совпадает с переданным c, расстояние 0. Ближайшее кодовое слово — само c.",
      };
    }
    if (nearest.length > 1) {
      return {
        kind: "warn",
        text: `Ближайших кодовых слов несколько (${nearest.length}) на расстоянии ${nearestMin}: r лежит на границе шаров. Однозначно выбрать слово нельзя${extended ? " — SECDED обнаруживает две ошибки и не исправляет их." : "."}`,
      };
    }
    if (containsSent) {
      return {
        kind: "ok",
        text: `Единственное ближайшее слово — переданное c, расстояние ${nearestMin}. При d = ${minDistance} и t = 1 такая ошибка исправляется однозначно.`,
      };
    }
    return {
      kind: "warn",
      text: `Ближайшее слово — не переданное c, а другое кодовое слово на расстоянии ${nearestMin} (до c — ${actualErrors}). Декодер исправляет не туда: за границей t = floor((d − 1)/2) гарантий нет.`,
    };
  });

  /* ---------- standard array, cosets and coset leaders ---------- */
  const standard = $derived(standardArray(extended));
  const standardCell = $derived(locateInStandardArray(standard, row));
  const standardRow = $derived(standardCell ? standard.rows[standardCell.row] : null);
  const standardTieRows = $derived(standard.rows.filter((entry) => entry.ties > 1).length);
  const standardInfo = $derived.by(() => {
    if (!standardCell || !standardRow) {
      return { kind: "warn", text: "Текущее слово не найдено в таблице." };
    }
    const decodedTransmitted = standardCell.codeword.join("") === code.join("");
    if (standardRow.ties > 1) {
      const extra = extended
        ? " У расширенного кода (8,4,4) такие строки соответствуют минимуму веса 2; SECDED-декодер на вкладке «Код и синдром» двойные ошибки не исправляет."
        : "";
      return {
        kind: "warn",
        text: `В строке ${standardRow.ties} лидера минимального веса ${standardRow.weight}. Таблица выбрала одного из них, поэтому возвращает одно из ближайших кодовых слов${decodedTransmitted ? " — в данном случае переданное c" : ""}.${extra}`,
      };
    }
    if (decodedTransmitted) {
      return {
        kind: "ok",
        text: `В строке единственный лидер веса ${standardRow.weight}; таблица возвращает переданное слово c на расстоянии ${standardRow.weight}.`,
      };
    }
    return {
      kind: "warn",
      text: `Таблица возвращает ближайшее слово ${standardCell.codeword.join("")} на расстоянии ${standardRow.weight}; оно не совпадает с переданным c.`,
    };
  });

  function matrixCellTitle(view, rowIndex, columnIndex, value) {
    const pos = displayPositions[columnIndex];
    const rowLabel = String(view.rowLabels[rowIndex]).replaceAll("_", "");
    const role = roleOf(pos);
    if (view.kind === "H") {
      return `Строка ${rowLabel}, столбец ${columnIndex + 1} (позиция ${pos}, ${role.label}): H = ${value}. ${positionHelp(pos)}`;
    }
    return `Строка ${rowLabel}, столбец ${columnIndex + 1} (позиция ${pos}, ${role.label}): G = ${value}`;
  }

  function toggleBit(position) {
    errorMask ^= 1 << (position - 1);
  }
  function pickStandardCell(word) {
    let mask = 0;
    for (let index = 0; index < word.length; index++) {
      if ((word[index] ^ (code[index] ?? 0)) & 1) mask |= 1 << index;
    }
    errorMask = mask;
    selectedPos = null;
    hoverPos = null;
  }

  function selectPosition(position) {
    selectedPos = position;
    hoverPos = null;
  }
  function toggleReceived(position) {
    selectPosition(position);
    toggleBit(position);
  }
  function hoverPosition(position) {
    hoverPos = position;
  }
  function clearHover(position) {
    if (hoverPos === position) hoverPos = null;
  }
  function toggleData(index) {
    data[index] ^= 1;
    errorMask = 0;
    selectedPos = null;
  }
  function randomError() {
    const length = extended ? 8 : 7;
    const available = Array.from({ length }, (_, index) => index).filter(
      (index) => (errorMask & (1 << index)) === 0,
    );
    if (!available.length) return;
    const index = available[Math.floor(Math.random() * available.length)];
    errorMask |= 1 << index;
    selectedPos = index + 1;
  }
  function randomTwoErrors() {
    const length = extended ? 8 : 7;
    const first = Math.floor(Math.random() * length);
    let second = Math.floor(Math.random() * (length - 1));
    if (second >= first) second += 1;
    errorMask = (1 << first) | (1 << second);
    selectedPos = null;
  }
  function setPreset(id) {
    data = id.split("").map(Number);
    errorMask = 0;
    selectedPos = null;
    hoverPos = null;
  }
  function resetExample() {
    setPreset("1011");
  }
  function setMode(id) {
    const next = id === "extended";
    if (next === extended) return;
    extended = next;
    errorMask = 0;
    selectedPos = null;
    hoverPos = null;
  }
  function applyChallengeScenario() {
    extended = false;
    data = [1, 0, 1, 1];
    errorMask = 1 << 5;
    selectedPos = 6;
    hoverPos = null;
    activeTab = "word";
    if (typeof document !== "undefined") {
      const panel = document.getElementById("panel-hamming-word");
      panel?.scrollIntoView({ block: "start" });
    }
  }
  function setMatrixOrder(id) {
    matrixOrder = id;
    hoverPos = null;
  }
</script>

<div class="hamming-app">
  <Panel class="hamming-panel hamming-controls-panel" help={controlsHelp}>
    <div class="hamming-toolbar">
      <div class="control-group">
        <span class="control-label">Код</span>
        <Segmented
          options={modes}
          value={extended ? "extended" : "hamming"}
          onChange={setMode}
          label="Код Хэмминга"
        />
      </div>
      <div class="control-group">
        <span class="control-label">Сообщение</span>
        <BitRow
          bits={data}
          labels={data.map((_, index) => `d_${index + 1}`)}
          editable
          class="bit-row"
          cellClass="bit"
          oneClass="on"
          ariaLabelFor={(index, bit) => `d${index + 1} = ${bit}, переключить`}
          titleFor={(index) => `d${index + 1}: нажмите, чтобы переключить бит`}
          onToggle={toggleData}
        />
      </div>
      <PresetPicker
        mode="cards"
        label="Пример"
        className="control-group hamming-preset-control"
        value={data.join("")}
        groups={presetGroups}
        customLabel="Свои данные"
        resetLabel="Сброс"
        resetTitle="Вернуть пример 1011 и сбросить ошибки"
        modalEyebrow="примеры"
        modalTitle="Выбрать сообщение"
        modalDescription="Готовые четырёхбитные сообщения: крайние случаи и сообщения с разным весом."
        footerNote="Выбор примера заменит сообщение и сбросит ошибки."
        customFooterNote="Сейчас заданы свои биты; выбор примера заменит их."
        onChoose={setPreset}
        onReset={resetExample}
      >
        {#snippet preview(item)}
          <span class="hamming-preset-bits" aria-hidden="true">
            {#each [...item.id] as bit}
              <span class:one={bit === "1"}>{bit}</span>
            {/each}
          </span>
        {/snippet}
      </PresetPicker>
    </div>
    <div class="hamming-action-row">
      <div class="btn-row hamming-error-actions">
        <button
          type="button"
          onclick={randomError}
          title="Перевернуть случайный ещё не испорченный бит"
        >Случайная ошибка</button>
        <button type="button" onclick={randomTwoErrors} title="Перевернуть ровно два бита">
          Две ошибки
        </button>
        <button
          type="button"
          onclick={() => {
            errorMask = 0;
          }}
          title="Вернуть принятое слово к переданному"
        >Сбросить ошибки</button>
      </div>
      <p class="hamming-preset-note">{presetNote}</p>
    </div>
  </Panel>

  <Tabs
    options={labTabs}
    value={activeTab}
    onChange={(id) => (activeTab = id)}
    label="Разделы лаборатории"
    group="hamming"
  />

  {#if activeTab === "word"}
    <div class="tab-panel" role="tabpanel" id="panel-hamming-word" aria-labelledby="tab-hamming-word">
      <Panel class="hamming-panel" help={wordHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Кодер и декодер</div>
            <h2>Кодовое слово, ошибка и синдром</h2>
          </div>
        </div>

        <div class="hamming-word-layout">
          <div class="hamming-word-col">
            <div class="hamming-formula-box">
              <Formula tex={formulas} display />
            </div>
            <div class="hamming-legend">
              <span class="hamming-legend-item">
                <i class="hamming-swatch parity"></i> проверочные p
              </span>
              <span class="hamming-legend-item">
                <i class="hamming-swatch data"></i> данные d
              </span>
              <span class="hamming-legend-item">
                <i class="hamming-swatch received"></i> принято: клик переворачивает бит
              </span>
            </div>

            <div class="word-table">
              <div class="word-row head">
                <span class="word-label"></span>
                <div class="word-cells">
                  {#each positions as pos}
                    {@const role = roleOf(pos)}
                    <div
                      class={`pos head ${role.cls}`}
                      class:active={focusPos === pos}
                      role="button"
                      tabindex="0"
                      aria-label={`Позиция ${pos}, ${role.label}: ${positionHelp(pos)}. Выбрать столбец`}
                      title={`Позиция ${pos} · ${role.label}: ${positionHelp(pos)}`}
                      onclick={() => selectPosition(pos)}
                      onmouseenter={() => hoverPosition(pos)}
                      onmouseleave={() => clearHover(pos)}
                      onkeydown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          selectPosition(pos);
                        }
                      }}
                    >
                      <span class="pnum">{pos}</span>
                      <span class="prole"><Formula tex={role.tex} /></span>
                    </div>
                  {/each}
                </div>
              </div>

              <div class="word-row">
                <span class="word-label"><Formula tex="c" /><small>передано</small></span>
                <div class="word-cells">
                  {#each code as bit, index}
                    {@const pos = index + 1}
                    {@const role = roleOf(pos)}
                    <div
                      class={`pos ${role.cls}`}
                      class:active={focusPos === pos}
                      role="button"
                      tabindex="0"
                      aria-label={`Позиция ${pos}, ${role.label}, передано ${bit}: ${positionHelp(pos)}`}
                      title={`Позиция ${pos} · ${role.label}: ${positionHelp(pos)}`}
                      onclick={() => selectPosition(pos)}
                      onmouseenter={() => hoverPosition(pos)}
                      onmouseleave={() => clearHover(pos)}
                      onkeydown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          selectPosition(pos);
                        }
                      }}
                    ><div class="pbit">{bit}</div></div>
                  {/each}
                </div>
              </div>

              <div class="word-row received">
                <span class="word-label"><Formula tex="r" /><small>принято · нажмите</small></span>
                <div class="word-cells">
                  {#each row as bit, index}
                    {@const pos = index + 1}
                    {@const role = roleOf(pos)}
                    {@const hasError = Boolean(errorMask & (1 << index))}
                    <div
                      class={`pos ${role.cls}${hasError ? " error" : ""}`}
                      class:active={focusPos === pos}
                      role="button"
                      tabindex="0"
                      aria-pressed={hasError}
                      aria-label={`Позиция ${pos}, ${role.label}, принятый бит ${bit}${hasError ? ", ошибка" : ", без ошибки"}. Нажмите, чтобы ${hasError ? "убрать ошибку" : "перевернуть бит"}. ${positionHelp(pos)}`}
                      title={`Позиция ${pos} · ${role.label}: нажмите, чтобы ${hasError ? "убрать ошибку" : "перевернуть бит"}`}
                      onclick={() => toggleReceived(pos)}
                      onmouseenter={() => hoverPosition(pos)}
                      onmouseleave={() => clearHover(pos)}
                      onkeydown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          toggleReceived(pos);
                        }
                      }}
                    ><div class="pbit">{bit}</div></div>
                  {/each}
                </div>
              </div>

              <div class="word-row">
                <span class="word-label"><Formula tex={"\\hat c"} /><small>после декодера</small></span>
                <div class="word-cells">
                  {#each fixed as bit, index}
                    {@const pos = index + 1}
                    {@const role = roleOf(pos)}
                    <div
                      class={`pos ${role.cls}${correctedPos === pos ? " corrected" : ""}`}
                      class:active={focusPos === pos}
                      role="button"
                      tabindex="0"
                      aria-label={`Позиция ${pos}, ${role.label}, после декодера ${bit}: ${positionHelp(pos)}`}
                      title={`Позиция ${pos} · ${role.label}${correctedPos === pos ? " — исправлена декодером" : ""}`}
                      onclick={() => selectPosition(pos)}
                      onmouseenter={() => hoverPosition(pos)}
                      onmouseleave={() => clearHover(pos)}
                      onkeydown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          selectPosition(pos);
                        }
                      }}
                    ><div class="pbit">{bit}</div></div>
                  {/each}
                </div>
              </div>
            </div>

            <p class="hint hamming-word-hint">
              Клик по клетке в строке r переворачивает бит. Выбранная позиция подсвечивается во всех
              строках и связывает слово с матрицей H и вектором синдрома.
            </p>
            {#if extended}
              <p class="hint">
                Расширенный код <Formula tex="(8,4,4)" /> добавляет бит общей чётности
                <Formula tex={"p_0 = c_1 \\oplus \\dots \\oplus c_7"} />: вес каждого слова чётен,
                одна ошибка исправляется, две обнаруживаются, но <strong>не исправляются</strong>.
              </p>
            {/if}
          </div>

          <div class="hamming-syndrome-col">
            <h3>Синдром</h3>
            <div class="syndrome-bits">
              {#each syndromeChips as chip}
                <span class="sbit" class:on={chip.on} class:contrib={chip.contrib}>
                  <Formula tex={chip.tex} />
                </span>
              {/each}
            </div>
            <div class={`status ${check.kind}`} role="status">{check.text}</div>

            <div class="hamming-decoded">
              <div class="hamming-decoded-head">
                <span class="control-label">Сообщение</span>
                <span class={`hm-state ${decodedMatches ? "ok" : "warn"}`}>
                  {decodedMatches ? "совпало" : "искажено"}
                </span>
              </div>
              <div class="hamming-decoded-row">
                <span class="hamming-decoded-cell">
                  <small>передано</small>
                  <b>{data.join("")}</b>
                </span>
                <span class="hamming-decoded-arrow" aria-hidden="true">→</span>
                <span class="hamming-decoded-cell">
                  <small>после декодера</small>
                  <b>{decodedMessage}</b>
                </span>
              </div>
            </div>

            <div class="hamming-position-card">
              <span class="control-label">{focusPos ? `Позиция ${focusPos}` : "Позиция"}</span>
              {#if focusPos}
                {@const role = roleOf(focusPos)}
                <div class="hamming-position-line">
                  <b><Formula tex={role.tex} /></b>
                  <span>{positionHelp(focusPos)}</span>
                </div>
                {#if displayFocusColumn}
                  <div class="hamming-position-column">
                    Столбец <Formula tex={matrixOrder === "systematic" ? "H'" : "H"} />:
                    <span class="mono">({displayFocusColumn.join(" ")})₂</span>
                  </div>
                {/if}
              {:else}
                <span class="hint">
                  Наведите или выберите позицию — здесь появятся её роль и проверки.
                </span>
              {/if}
            </div>
            <button type="button" class="hm-array-link" onclick={() => (activeTab = "array")}>
              Показать строку в стандартном расположении
            </button>
          </div>
        </div>
      </Panel>

      <ChallengeCard
        title="Найдите испорченную позицию"
        prompt="Принято слово из записи ниже. Оно получено из кодового слова Хэмминга (7,4) ровно с одной ошибкой. Какой позиции соответствует ошибка? Введите номер от 1 до 7 или 0, если ошибки нет."
        formulas={["r = 0110001", "s = H r^T"]}
        inputLabel="Номер позиции"
        placeholder="например, 5"
        accepted={["6", "позиция 6", "поз. 6"]}
        hint={"Соберите синдром $(s_1, s_2, s_4)$ и прочитайте его как двоичное число $s_1 + 2s_2 + 4s_4$. Ненулевой синдром равен номеру испорченной позиции."}
        explanation={"Синдром слова 0110001 равен $(s_1, s_2, s_4) = (0, 1, 1)$, то есть $0 + 2 + 4 = 6$. Столбец 6 матрицы $H$ совпадает с синдромом, поэтому ошибка стоит в позиции 6. После исправления получается кодовое слово 0110011 и сообщение $d_1d_2d_3d_4 = 1011$."}
        applyLabel="Показать этот случай на стенде"
        onApply={applyChallengeScenario}
        help={{
          title: "Как устроен мини-вызов",
          summary: "Сначала решите задачу на бумаге, затем проверьте ответ и откройте тот же случай на стенде.",
          details: [
            "Слово r имеет длину 7 и принадлежит коду Хэмминга (7,4) в порядке (p₁, p₂, d₁, p₄, d₂, d₃, d₄).",
            "Синдром — три проверочных XOR; его двоичное значение указывает номер ошибочного столбца матрицы H.",
            "Кнопка «Показать этот случай на стенде» подставит сообщение 1011 и ошибку в позиции 6, чтобы сверить синдром и исправление.",
          ],
        }}
      />
    </div>
  {/if}

  {#if activeTab === "matrices"}
    <div
      class="tab-panel"
      role="tabpanel"
      id="panel-hamming-matrices"
      aria-labelledby="tab-hamming-matrices"
    >
      <Panel class="hamming-panel" help={matrixHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow"><Formula tex={"\\mathrm{GF}(2)"} /> · матрицы кода</div>
            <h2>Матрицы H и G, синдром и перестановка координат</h2>
          </div>
          <div class="control-group">
            <span class="control-label">Порядок столбцов матриц</span>
            <Segmented
              options={orderOptions}
              value={matrixOrder}
              onChange={setMatrixOrder}
              label="Порядок координат"
            />
          </div>
        </div>

        <div class="hm-badges">
          <span class="hm-badge" class:ok={displayCodeValid} class:bad={!displayCodeValid}>
            <Formula tex={"H c^T = 0"} /> {displayCodeValid ? "✓" : "≠ 0"}
          </span>
          <span class="hm-badge" class:ok={displayOrthogonal} class:bad={!displayOrthogonal}>
            <Formula tex={"G H^T = 0"} /> {displayOrthogonal ? "✓" : "≠ 0"}
          </span>
          <span class="hm-badge" class:ok={displayFixedValid} class:warn={!displayFixedValid}>
            <Formula tex={"H \\hat c^T = 0"} /> {displayFixedValid ? "✓" : "≠ 0"}
          </span>
          <span class="hm-badge neutral">
            <Formula tex={`s = H r^T = (${displaySyndrome.join(" ")})_2`} />
          </span>
        </div>

        <p class="hint hm-matrix-intro">
          Код — ядро проверочной матрицы: <Formula tex={"H c^T = 0"} />, а строки
          <Formula tex="G" /> — образы единичных сообщений. Синдром
          <Formula tex={"s = H r^T = H e^T"} /> зависит только от ошибки. Нажимайте позиции и
          столбцы, чтобы связать слово, матрицы и вектор синдрома.
        </p>

        <div class="hm-matrix-layout">
          {#each matrixViews as view (view.id)}
            <div class="hm-matrix-card">
              <div class="hm-matrix-head">
                <span class="hm-matrix-title"><Formula tex={view.title} /></span>
                <span class="hm-matrix-dims">{view.matrix.length} × {view.matrix[0].length}</span>
                <span class="hm-matrix-caption">
                  {#if view.captionTex}
                    <Formula tex={view.captionTex} />
                  {:else}
                    {view.caption}
                  {/if}
                </span>
              </div>
              <div class="hm-matrix-scroll">
                <table class="hm-matrix">
                  <thead>
                    <tr>
                      <th class="hm-corner"></th>
                      {#each displayPositions as pos, columnIndex}
                        {@const role = roleOf(pos)}
                        <th
                          class:col-active={focusPos === pos}
                          class:col-match={view.kind === "H" && matchColumn === columnIndex + 1}
                        >
                          <button
                            type="button"
                            class="hm-col-btn"
                            aria-label={`Столбец ${columnIndex + 1}, позиция ${pos}, ${role.label}: ${positionHelp(pos)}. Выбрать позицию`}
                            aria-pressed={selectedPos === pos}
                            title={`Позиция ${pos} · ${role.label}: ${positionHelp(pos)}`}
                            onclick={() => selectPosition(pos)}
                            onmouseenter={() => hoverPosition(pos)}
                            onmouseleave={() => clearHover(pos)}
                          >
                            <span class="hm-pnum">{pos}</span>
                            <span class="hm-prole"><Formula tex={role.tex} /></span>
                          </button>
                        </th>
                      {/each}
                    </tr>
                  </thead>
                  <tbody>
                    {#each view.matrix as matrixRow, rowIndex}
                      {@const syndromeOn = view.kind === "H" && displaySyndrome[rowIndex] === 1}
                      <tr>
                        <th class="hm-row-head" class:syndrome-on={syndromeOn}>
                          <Formula tex={view.rowLabels[rowIndex]} />
                        </th>
                        {#each matrixRow as value, columnIndex}
                          {@const pos = displayPositions[columnIndex]}
                          {@const inP =
                            matrixOrder === "systematic" &&
                            ((view.kind === "G" && columnIndex >= 4) ||
                              (view.kind === "H" && columnIndex < 4))}
                          {@const inI =
                            matrixOrder === "systematic" &&
                            ((view.kind === "G" && columnIndex < 4) ||
                              (view.kind === "H" && columnIndex >= 4))}
                          <td
                            class="hm-cell"
                            class:one={value === 1}
                            class:zero={value === 0}
                            class:col-active={focusPos === pos}
                            class:col-match={view.kind === "H" && matchColumn === columnIndex + 1}
                            class:block-p={inP}
                            class:block-i={inI}
                            title={matrixCellTitle(view, rowIndex, columnIndex, value)}
                            onclick={() => selectPosition(pos)}
                            onmouseenter={() => hoverPosition(pos)}
                            onmouseleave={() => clearHover(pos)}
                          >{value}</td>
                        {/each}
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            </div>
          {/each}
        </div>

        {#if matrixOrder === "systematic"}
          <div class="hm-systematic-box">
            <div class="hm-systematic-info">
              <h3>Систематическая форма</h3>
              <p class="hint">
                Перестановка координат ставит данные первыми:
                <Formula tex={`(${naturalRoleTex.join(", ")}) \\to (${dataFirstRoleTex.join(", ")})`} />,
                то есть позиции
                <Formula tex={`(${positions.join(", ")}) \\to (${dataFirstPositions.join(", ")})`} />.
                После неё <Formula tex={"G' = (I_4 \\mid P)"} /> и
                <Formula tex={extended ? "H' = (P^T \\mid I_4)" : "H' = (P^T \\mid I_3)"} />.
                {#if extended}
                  Строки <Formula tex={"H'"} /> — другая система тех же проверок; синдром
                  пересчитан в новых координатах.
                {/if}
              </p>
              <p class="hint">
                Кодовое слово в новых координатах: <span class="mono">{displayCode.join("")}</span>,
                первые четыре бита совпадают с сообщением <span class="mono">{data.join("")}</span>.
                При декодировании сообщение читается прямо из информационных позиций.
              </p>
            </div>
            <div class="hm-p-card">
              <div class="hm-matrix-head">
                <span class="hm-matrix-title"><Formula tex="P" /></span>
                <span class="hm-matrix-dims">{P.length} × {P[0].length}</span>
                <span class="hm-matrix-caption">блок проверочных столбцов</span>
              </div>
              <div class="hm-matrix-scroll">
                <table class="hm-matrix hm-p-matrix">
                  <thead>
                    <tr>
                      <th class="hm-corner"></th>
                      {#each displayPositions.slice(4) as pos, columnIndex}
                        {@const role = roleOf(pos)}
                        <th class:col-active={focusPos === pos}>
                          <span class="hm-col-label">
                            <span class="hm-pnum">{pos}</span>
                            <span class="hm-prole"><Formula tex={role.tex} /></span>
                          </span>
                        </th>
                      {/each}
                    </tr>
                  </thead>
                  <tbody>
                    {#each P as pRow, rowIndex}
                      <tr>
                        <th class="hm-row-head"><Formula tex={`e_${rowIndex + 1}`} /></th>
                        {#each pRow as value, columnIndex}
                          {@const pos = displayPositions[columnIndex + 4]}
                          <td
                            class="hm-cell"
                            class:one={value === 1}
                            class:zero={value === 0}
                            class:col-active={focusPos === pos}
                            title={`Блок P, строка e${rowIndex + 1}, позиция ${pos} (${roleOf(pos).label}): ${value}`}
                            onclick={() => selectPosition(pos)}
                            onmouseenter={() => hoverPosition(pos)}
                            onmouseleave={() => clearHover(pos)}
                          >{value}</td>
                        {/each}
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        {/if}

        <div class="hm-vector-block">
          <div class="hm-vector-head">
            <h3>Векторы в выбранном порядке координат</h3>
            <span class="hint">Строки стоят по позициям: выбранный столбец подсвечен во всех сразу.</span>
          </div>
          <div class="hm-vectors">
            {#each vectorRows as vector (vector.id)}
              <div class={`hm-vector-row ${vector.cls}`}>
                <span class="hm-vector-label"><Formula tex={vector.labelTex} /></span>
                <div
                  class="hm-vector-bits"
                  style={`--cols:${displayPositions.length}`}
                >
                  {#each vector.cells as cell, index (index)}
                    {#if cell.empty}
                      <span class="hm-vec-gap" aria-hidden="true"></span>
                    {:else}
                      <span
                        class="hm-vec-bit"
                        class:active={cell.pos !== null && focusPos === cell.pos}
                        class:error={cell.error}
                        title={cell.pos !== null
                          ? `Позиция ${cell.pos} · ${roleOf(cell.pos).label}: ${positionHelp(cell.pos)}`
                          : undefined}
                      >
                        <small>
                          {#if /^\d+$/.test(cell.labelTex)}
                            {cell.labelTex}
                          {:else}
                            <Formula tex={cell.labelTex} />
                          {/if}
                        </small>
                        <b>{cell.bit}</b>
                      </span>
                    {/if}
                  {/each}
                </div>
              </div>
            {/each}
          </div>
          <div class="hm-lookup">
            <span class="hm-lookup-title">Поиск по столбцу <Formula tex="H" /></span>
            {#if matchColumn === null}
              {#if displaySyndrome.every((bit) => bit === 0)}
                <span>синдром нулевой — ошибок не обнаружено</span>
              {:else}
                <span>
                  синдром <Formula tex={`(${displaySyndrome.join(" ")})_2`} /> не совпадает ни с
                  одним столбцом <Formula tex="H" /> — это не одиночная ошибка
                </span>
              {/if}
            {:else}
              <span>
                столбец <b>{matchColumn}</b>
                {#if matrixOrder === "systematic"}в упорядоченной <Formula tex="H" />{/if}
                → позиция <b>{matchPosition}</b>
                (<Formula tex={roleOf(matchPosition).tex} />)
              </span>
            {/if}
          </div>
          <p class="hint hm-vector-hint">
            {#if matrixOrder === "natural"}
              В естественном порядке столбцы H — двоичные записи номеров позиций 1…7 (младший бит в
              строке <Formula tex="s_1" />): синдром одиночной ошибки совпадает с её столбцом.
            {:else}
              Столбцы перенумерованы в порядке данных; <Formula tex={"P"} /> и
              <Formula tex={"P^T"} /> — взаимно транспонированные блоки проверочных столбцов.
            {/if}
            {#if extended}
              Четвёртая строка <Formula tex="H" /> отвечает за общую чётность; её столбец ненулевой
              только в позиции 8. Двойная ошибка даёт ненулевой синдром без подходящего столбца
              исходной <Formula tex="H" />, поэтому обнаруживается, но не исправляется.
            {/if}
          </p>
        </div>
      </Panel>
    </div>
  {/if}

  {#if activeTab === "codebook"}
    <div
      class="tab-panel"
      role="tabpanel"
      id="panel-hamming-codebook"
      aria-labelledby="tab-hamming-codebook"
    >
      <Panel class="hamming-panel" help={codebookHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Код как множество · расстояние Хэмминга</div>
            <h2>Все 16 кодовых слов, веса и ближайшее слово</h2>
          </div>
        </div>

        <div class="hm-metrics">
          <div class="hm-metric">
            <span>параметры <Formula tex="(n, k, d)" /></span>
            <b><Formula tex={`(${packing.n}, ${packing.k}, ${minDistance})`} /></b>
            <small>{extended ? "расширенный, SECDED" : "код Хэмминга"}</small>
          </div>
          <div class="hm-metric">
            <span>кодовых слов</span>
            <b>16</b>
            <small><Formula tex="2^4" /></small>
          </div>
          <div class="hm-metric">
            <span>минимум веса</span>
            <b><Formula tex={`d = ${minDistance}`} /></b>
            <small><Formula tex={"\\operatorname{wt}"} /> ненулевого слова</small>
          </div>
          <div class="hm-metric">
            <span>скорость</span>
            <b>{rate.toFixed(2)}</b>
            <small><Formula tex={`R = 4/${packing.n}`} /></small>
          </div>
        </div>

        <div class="hm-distance-grid">
          <div>
            <h3>Спектр весов и расстояние</h3>
            <div class="hm-formula">
              <Formula tex={"d = \\min\\{ \\operatorname{wt}(c) \\mid c \\in C,\\ c \\ne 0 \\}"} display />
            </div>
            <div class="hm-formula hm-formula-soft">
              <Formula tex={weightPolynomial} display />
            </div>
            <div class="hm-weight-chips">
              {#each weights as bucket}
                <span class="hm-chip">
                  <b><Formula tex={`\\operatorname{wt} = ${bucket.weight}`} /></b> · {bucket.count}
                </span>
              {/each}
            </div>
            <p class="hint">
              Расстояние Хэмминга <Formula tex="d(x, y)" /> — число позиций, где слова различаются:
              <Formula tex={"d(x, y) = \\operatorname{wt}(x \\oplus y)"} />. Код линеен, поэтому
              <Formula tex={"x \\oplus y"} /> двух кодовых слов снова лежит в коде, а минимальное
              расстояние равно минимальному весу ненулевого слова.
              {#if extended}
                Здесь <Formula tex={`d = ${minDistance}`} />: код исправляет одну ошибку и
                обнаруживает две (SECDED), шары радиуса 1 не пересекаются, но не покрывают всё
                пространство.
              {:else}
                Здесь <Formula tex={`d = ${minDistance}`} />: код исправляет одну ошибку
                (<Formula tex={"2 \\cdot 1 + 1 \\le 3"} />), а две маскирует под одну. Шары
                радиуса 1 вокруг 16 слов покрывают всё пространство <Formula tex="2^7" /> без
                остатка.
              {/if}
            </p>
          </div>
          <div class="hm-packing-box">
            <h3>Граница Хэмминга</h3>
            <div class="hm-formula"><Formula tex={packingTex} display /></div>
            <p class="hint">
              В шаре радиуса 1 вокруг слова длины <Formula tex="n" /> лежит
              <Formula tex="1 + n" /> строк; всего слов <Formula tex="2^4 = 16" />.
            </p>
            {#if extended}
              <p class="hint">
                Базовый код <Formula tex="(7,4,3)" /> совершенен:
                <Formula tex={"16 \\cdot (1 + 7) = 128 = 2^7"} />. Бит <Formula tex="p_0" />
                увеличивает расстояние до 4, но совершенность теряется.
              </p>
              <table class="hm-outcomes">
                <thead>
                  <tr><th>синдром</th><th>чётность</th><th>решение декодера</th></tr>
                </thead>
                <tbody>
                  <tr><td><Formula tex="s = 0" /></td><td>сошлась</td><td>ошибок нет</td></tr>
                  <tr>
                    <td><Formula tex="s = 0" /></td><td>не сошлась</td>
                    <td>испорчен <Formula tex="p_0" />, позиция 8</td>
                  </tr>
                  <tr>
                    <td><Formula tex={"s \\neq 0"} /></td><td>не сошлась</td>
                    <td>одна ошибка, позиция <Formula tex="s" /></td>
                  </tr>
                  <tr>
                    <td><Formula tex={"s \\neq 0"} /></td><td>сошлась</td>
                    <td>две ошибки — не исправлять</td>
                  </tr>
                </tbody>
              </table>
            {:else}
              <div class="hm-lesson ok">
                Равенство выполняется: код совершенный. Каждая двоичная строка длины 7 лежит ровно
                в одном шаре радиуса 1, поэтому ближайшее кодовое слово всегда единственно.
              </div>
            {/if}
          </div>
        </div>

        <div class="hm-codebook-layout">
          <div>
            <h3>Таблица кодовых слов</h3>
            <p class="hint">
              Строки отсортированы по сообщению <Formula tex="m" />. Красным отмечены позиции, где
              слово отличается от принятого <Formula tex="r" />; число таких позиций — столбец
              <Formula tex={"d(r, \\cdot)"} />.
            </p>
            <div class="hm-codebook-wrap">
              <table class="hm-codebook">
                <thead>
                  <tr>
                    <th><Formula tex="m" /></th>
                    <th>кодовое слово</th>
                    <th><Formula tex={"\\operatorname{wt}"} /></th>
                    <th><Formula tex={"d(r, \\cdot)"} /></th>
                  </tr>
                </thead>
                <tbody>
                  {#each codeEntries as entry}
                    {@const isTransmitted = entry.message.join("") === data.join("")}
                    {@const isNearest = entry.distance === nearestMin}
                    <tr class:transmitted={isTransmitted} class:nearest={isNearest}>
                      <td class="mono">{entry.message.join("")}</td>
                      <td class="hm-word-bits">
                        {#each entry.word as bit, bitIndex}
                          <span class:one={bit === 1} class:diff={bit !== row[bitIndex]}>{bit}</span>
                        {/each}
                      </td>
                      <td class="mono">{entry.weight}</td>
                      <td class="mono">{entry.distance}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
            <p class="hint hm-codebook-legend">
              Янтарная подсветка — ближайшее к <Formula tex="r" /> слово (минимум
              <Formula tex={`d(r, \\cdot) = ${nearestMin}`} />); зелёная — переданное
              <Formula tex="c" />.
            </p>
          </div>
          <div class="hm-nearest-box">
            <h3>Ближайшее кодовое слово</h3>
            <div class="hm-nearest-word">
              <div><small><Formula tex="m" /></small><b class="mono">{data.join("")}</b></div>
              <div><small><Formula tex="c" /></small><b class="mono">{code.join("")}</b></div>
              <div><small><Formula tex="r" /></small><b class="mono">{row.join("")}</b></div>
              <div><small><Formula tex={"\\hat c"} /></small><b class="mono">{fixed.join("")}</b></div>
            </div>
            <div class={`hm-lesson ${nearestInfo.kind}`}>{nearestInfo.text}</div>
            <div class="hm-nearest-list">
              <span class="control-label">Минимум на расстоянии {nearestMin}</span>
              {#each nearest as entry}
                <div class="hm-nearest-item">
                  <span class="mono">{entry.message.join("")}</span>
                  <span class="mono">{entry.word.join("")}</span>
                  <span><Formula tex={`\\operatorname{wt} = ${entry.weight}`} /></span>
                </div>
              {/each}
            </div>
            <p class="hint">
              Декодер ищет ближайшее кодовое слово в метрике Хэмминга. При
              <Formula tex={`d = ${minDistance}`} /> шары радиуса <Formula tex="t = 1" /> не
              пересекаются, поэтому одна ошибка исправляется однозначно.
              {#if extended}
                Две ошибки дают одинаковое расстояние до нескольких слов — SECDED только
                обнаруживает их и оставляет <Formula tex="r" /> без исправления.
              {:else}
                Две ошибки для <Formula tex="(7,4)" /> замаскированы под одну: ближайшее слово — не
                переданное <Formula tex="c" />.
              {/if}
            </p>
            <button type="button" class="hm-array-link" onclick={() => (activeTab = "array")}>
              Сравнить со стандартным расположением
            </button>
          </div>
        </div>
      </Panel>
    </div>
  {/if}

  {#if activeTab === "array"}
    <div
      class="tab-panel"
      role="tabpanel"
      id="panel-hamming-array"
      aria-labelledby="tab-hamming-array"
    >
      <Panel class="hamming-panel" help={arrayHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Смежные классы · лидеры · декодирование</div>
            <h2>Стандартное расположение {extended ? "(8,4,4)" : "(7,4)"}</h2>
          </div>
        </div>

        <div class="hm-metrics">
          <div class="hm-metric">
            <span>строк</span>
            <b>{standard.rows.length}</b>
            <small><Formula tex={`2^{${packing.n - 4}}`} /> смежных классов</small>
          </div>
          <div class="hm-metric">
            <span>столбцов</span>
            <b>{standard.columns.length}</b>
            <small><Formula tex="2^4" /> кодовых слов</small>
          </div>
          <div class="hm-metric">
            <span>слов в таблице</span>
            <b>{packing.space}</b>
            <small><Formula tex={`2^{${packing.n}}`} /> всего принятых слов</small>
          </div>
          <div class="hm-metric">
            <span>строк с равными лидерами</span>
            <b>{standardTieRows}</b>
            <small>{extended ? "по четыре лидера веса 2" : "все лидеры единственны"}</small>
          </div>
        </div>

        <p class="hint">
          Строка задаётся синдромом <Formula tex={"s = H r^T"} />, первая колонка — лидеры
          минимального веса <Formula tex="e" />, первая строка — все 16 кодовых слов
          <Formula tex="c = mG" />. Столбцы подписаны сообщением <Formula tex="m" />, а в ячейке
          стоит слово <Formula tex={"e \\oplus c"} />. Клик по ячейке подставляет это слово как
          принятое <Formula tex="r" />.
        </p>
        <p class="hint hm-array-scroll-hint">На узком экране таблицу можно прокручивать вправо.</p>

        <div class="hm-array-wrap">
          <table class="hm-array-table">
            <thead>
              <tr>
                <th scope="col" class="hm-array-corner">
                  <span>лидер</span>
                  <small>s · wt</small>
                </th>
                {#each standard.columns as entry, columnIndex}
                  <th
                    scope="col"
                    class:decoded-col={standardCell?.column === columnIndex}
                    title={`m = ${entry.message.join("")}, c = ${entry.word.join("")}`}
                  >
                    <span class="hm-array-col-m">m</span>
                    <span class="mono">{entry.message.join("")}</span>
                  </th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each standard.rows as stdRow, rowIndex}
                {@const activeRow = standardCell?.row === rowIndex}
                <tr class:current-row={activeRow}>
                  <th scope="row" class="hm-array-leader">
                    <span class="mono">{stdRow.leader.join("")}</span>
                    <small>
                      s={stdRow.syndrome.join("")} · wt={stdRow.weight}
                      {#if stdRow.ties > 1}
                        <span class="hm-array-ties">×{stdRow.ties}</span>
                      {/if}
                    </small>
                  </th>
                  {#each stdRow.words as cellWord, columnIndex}
                    {@const current =
                      standardCell?.row === rowIndex && standardCell?.column === columnIndex}
                    <td class:current-cell={current}>
                      <button
                        type="button"
                        class="hm-array-cell"
                        aria-pressed={current}
                        aria-label={`Лидер ${stdRow.leader.join("")}, сообщение ${standard.columns[columnIndex].message.join("")}, слово ${cellWord.join("")}. Подставить как принятое r`}
                        title={`${stdRow.leader.join("")} ⊕ ${standard.columns[columnIndex].word.join("")} = ${cellWord.join("")}`}
                        onclick={() => pickStandardCell(cellWord)}
                      >{cellWord.join("")}</button>
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>

        <div class="hm-array-summary">
          <div class="hm-nearest-box">
            <h3>Текущее принятое слово</h3>
            <div class="hm-nearest-word">
              <div><small><Formula tex="r" /></small><b class="mono">{row.join("")}</b></div>
              <div>
                <small><Formula tex="e" /></small>
                <b class="mono">{standardCell ? standardCell.leader.join("") : "—"}</b>
              </div>
              <div>
                <small><Formula tex={"\\hat c"} /></small>
                <b class="mono">{standardCell ? standardCell.codeword.join("") : "—"}</b>
              </div>
              <div>
                <small><Formula tex="m" /></small>
                <b class="mono">{standardCell ? standardCell.message.join("") : "—"}</b>
              </div>
            </div>
            <div class={`hm-lesson ${standardInfo.kind}`}>{standardInfo.text}</div>
          </div>

          <div class="hm-nearest-box">
            <h3>Как читать таблицу</h3>
            <p class="hint">
              Строка — смежный класс <Formula tex="e + C" />, поэтому синдром
              <Formula tex={"H r^T"} /> задаёт её однозначно. Первая колонка — выбранные лидеры
              минимального веса, а первая строка — кодовые слова.
            </p>
            {#if extended}
              <p class="hint">
                У <Formula tex="(8,4,4)" /> шестнадцать строк: семь из них имеют минимальный вес 2
                и по четыре равноправных лидера. Выбранный лидер даёт одно из ближайших кодовых
                слов; SECDED-декодер на вкладке «Код и синдром» двойные ошибки не исправляет.
              </p>
            {:else}
              <p class="hint">
                У <Formula tex="(7,4)" /> восемь строк, возглавляемых нулём и семью словами веса 1.
                Код совершенный: лидер в каждой строке единственен, поэтому таблица всегда
                возвращает ближайшее кодовое слово.
              </p>
            {/if}
            <p class="hint">
              В ячейке стоит <Formula tex={"e \\oplus c"} />; если кликнуть по ней, это слово
              становится принятым <Formula tex="r" />, а остальные вкладки пересчитываются.
            </p>
          </div>
        </div>
      </Panel>
    </div>
  {/if}
</div>
