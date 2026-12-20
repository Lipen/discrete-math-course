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
    minimumDistance,
    nearestCodewords,
    parityCheckFor,
    permuteVector,
    received,
    systematicGenerator,
    systematicOrder,
    systematicP,
    systematicParityCheck,
    syndrome,
    weightDistribution,
  } from "./code";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";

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
  const presets = [
    { id: "1011", label: "1011" },
    { id: "0000", label: "0000" },
  ];
  const orderOptions = [
    { id: "natural", label: "Позиции кода" },
    { id: "systematic", label: "Данные сначала" },
  ];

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
        bits: data,
        labels: ["d_1", "d_2", "d_3", "d_4"],
        positions: null,
        errors: null,
        cls: "message",
      },
      {
        id: "c",
        labelTex: cName,
        bits: displayCode,
        labels: displayPositions.map(String),
        positions: displayPositions,
        errors: null,
        cls: "code",
      },
      {
        id: "r",
        labelTex: "r = c + e",
        bits: displayRow,
        labels: displayPositions.map(String),
        positions: displayPositions,
        errors: orderedMask,
        cls: "received",
      },
      {
        id: "s",
        labelTex: sName,
        bits: displaySyndrome,
        labels: syndromeLabels,
        positions: null,
        errors: null,
        cls: "syndrome",
      },
      {
        id: "fixed",
        labelTex: "\\hat c",
        bits: displayFixed,
        labels: displayPositions.map(String),
        positions: displayPositions,
        errors: null,
        cls: "fixed",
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

  function toggleBit(position) {
    errorMask ^= 1 << (position - 1);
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
    selectedPos = index;
  }
  function randomTwoErrors() {
    const length = extended ? 8 : 7;
    const first = Math.floor(Math.random() * length);
    let second = Math.floor(Math.random() * (length - 1));
    if (second >= first) second += 1;
    errorMask = (1 << first) | (1 << second);
  }
  function setPreset(id) {
    data = id.split("").map(Number);
    errorMask = 0;
    selectedPos = null;
  }
  function setMode(id) {
    const next = id === "extended";
    if (next === extended) return;
    extended = next;
    errorMask = 0;
    selectedPos = null;
    hoverPos = null;
  }
  function setMatrixOrder(id) {
    matrixOrder = id;
    hoverPos = null;
  }
</script>

<Panel class="hamming-panel">
  <div class="controls">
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
      <span class="control-label">Данные</span>
      <div class="bit-row">
        {#each data as bit, index}
          <button
            type="button"
            class="bit"
            class:on={bit === 1}
            aria-label={`d${index + 1} = ${bit}, переключить`}
            aria-pressed={bit === 1}
            title={`d${index + 1}`}
            onclick={() => toggleData(index)}
          >{bit}</button>
          <span class="small muted"><Formula tex={`d_${index + 1}`} /></span>
        {/each}
      </div>
    </div>
    <PresetPicker
      mode="select"
      label="Пресет"
      className="control-group hamming-preset-control"
      value={data.join("")}
      groups={[{ items: presets }]}
      customLabel="своя"
      onChoose={setPreset}
    />
    <div class="btn-row">
      <button type="button" onclick={randomError}>Случайная ошибка</button>
      <button type="button" onclick={randomTwoErrors}>Две ошибки</button>
      <button type="button" onclick={() => { errorMask = 0; }}>Сбросить ошибки</button>
    </div>
  </div>

  <div class="split-wide-left">
    <div>
      <h3>Кодовое слово</h3>
      <div class="anf"><Formula tex={formulas} display /></div>
      {#if extended}
        <p class="hint">
          Расширенный код <Formula tex="(8,4,4)" /> добавляет к слову <Formula tex="(7,4)" /> бит общей чётности
          <Formula tex={"p_0 = c_1 \\oplus \\dots \\oplus c_7"} />, поэтому всё слово содержит
          чётное число единиц. Это SECDED (single-error correction, double-error detection):
          одну ошибку код исправляет, две обнаруживает, но <strong>не исправляет</strong>.
        </p>
      {/if}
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
                aria-label={`Позиция ${pos}, ${role.label}, выбрать столбец`}
                title={`Позиция ${pos}, ${role.label}`}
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
              {@const role = roleOf(index + 1)}
              <div
                class={`pos ${role.cls}`}
                class:active={focusPos === index + 1}
                role="button"
                tabindex="0"
                aria-label={`Позиция ${index + 1}, ${role.label}, передано ${bit}, выбрать столбец`}
                title="Передано, нажмите, чтобы выбрать позицию"
                onclick={() => selectPosition(index + 1)}
                onmouseenter={() => hoverPosition(index + 1)}
                onmouseleave={() => clearHover(index + 1)}
                onkeydown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    selectPosition(index + 1);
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
                aria-label={`Позиция ${pos}, ${role.label}, принятый бит ${bit}${hasError ? ", ошибка" : ", без ошибки"}, переключить`}
                title="Принято, нажатие переворачивает"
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
                aria-label={`Позиция ${pos}, ${role.label}, после декодера ${bit}, выбрать столбец`}
                title="После декодера, нажмите, чтобы выбрать позицию"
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
    </div>
    <div>
      <h3>Синдром</h3>
      <div class="syndrome-bits">
        {#each syndromeChips as chip}
          <span class="sbit" class:on={chip.on} class:contrib={chip.contrib}>
            <Formula tex={chip.tex} />
          </span>
        {/each}
      </div>
      <div class={`status ${check.kind}`} role="status">{check.text}</div>
      <div class="anf" style="margin-top:10px">
        Информационные биты: {data.join("")} → после декодера {[fixed[2], fixed[4], fixed[5], fixed[6]].join("")}
      </div>
    </div>
  </div>
</Panel>

<Panel class="hamming-panel">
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
    Двоичные строки длины {extended ? 8 : 7} образуют пространство <Formula tex={extended ? "\\mathrm{GF}(2)^8" : "\\mathrm{GF}(2)^7"} />.
    Код — его линейное подпространство: уравнение <Formula tex={"H c^T = 0"} /> задаёт ядро
    <Formula tex={"\\ker H"} />, а четыре строки <Formula tex={"G"} /> образуют базис из образов единичных сообщений.
    Так как <Formula tex={"r = c + e"} /> и <Formula tex={"H c^T = 0"} />, синдром
    <Formula tex={"s = H r^T = H e^T"} /> зависит только от ошибки. Нажимайте позиции и столбцы,
    чтобы связать таблицу слова, матрицы и синдром.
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
                      aria-label={`Столбец ${columnIndex + 1}, позиция ${pos}, ${role.label}`}
                      aria-pressed={selectedPos === pos}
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
                {@const syndromeOn =
                  view.kind === "H" && displaySyndrome[rowIndex] === 1}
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
          то есть позиции <Formula tex={`(${positions.join(", ")}) \\to (${dataFirstPositions.join(", ")})`} />.
          После неё <Formula tex={"G' = (I_4 \\mid P)"} /> и
          <Formula tex={extended ? "H' = (P^T \\mid I_4)" : "H' = (P^T \\mid I_3)"} />.
          {#if extended}
            Строки матрицы <Formula tex={"H'"} /> — другая система тех же проверок; синдром пересчитан в новых координатах.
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
                  <th
                    class:col-active={focusPos === pos}
                  >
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
    <h3>Векторы в выбранном порядке координат</h3>
    <div class="hm-vectors">
      {#each vectorRows as vector (vector.id)}
        <div class={`hm-vector-row ${vector.cls}`}>
          <span class="hm-vector-label"><Formula tex={vector.labelTex} /></span>
          <div class="hm-vector-bits">
            {#each vector.bits as bit, index}
              {@const pos = vector.positions ? vector.positions[index] : null}
              <span
                class="hm-vec-bit"
                class:active={pos !== null && focusPos === pos}
                class:error={Boolean(vector.errors?.[index])}
              >
                <small>
                  {#if /^\d+$/.test(vector.labels[index])}
                    {vector.labels[index]}
                  {:else}
                    <Formula tex={vector.labels[index]} />
                  {/if}
                </small>
                <b>{bit}</b>
              </span>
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
            синдром <Formula tex={`(${displaySyndrome.join(" ")})_2`} /> не совпадает ни с одним столбцом
            <Formula tex="H" /> — это не одиночная ошибка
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
    <p class="hint">
      {#if matrixOrder === "natural"}
        В естественном порядке столбцы H — двоичные записи номеров позиций 1…7
        (младший бит в строке <Formula tex="s_1" />). Поэтому синдром одиночной ошибки
        совпадает со столбцом её позиции.
      {:else}
        Столбцы перенумерованы в порядке данных; нажмите столбец или позицию в таблице
        кодового слова, чтобы увидеть соответствие. <Formula tex={"P"} /> и <Formula tex={"P^T"} /> — взаимно транспонированные
        блоки проверочных столбцов.
      {/if}
      {#if extended}
        В расширенном коде четвёртая строка исходной матрицы <Formula tex={"H"} /> — общая чётность; её столбец
        ненулевой только в позиции 8. Двойная ошибка даёт ненулевой синдром без
        подходящего столбца исходной <Formula tex={"H"} />, поэтому она обнаруживается, но не исправляется.
      {/if}
    </p>
  </div>
</Panel>

<Panel class="hamming-panel">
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
      <div class="anf"><Formula tex={weightPolynomial} display /></div>
      <div class="hm-weight-chips">
        {#each weights as bucket}
          <span class="hm-chip"><b><Formula tex={`\\operatorname{wt} = ${bucket.weight}`} /></b> · {bucket.count}</span>
        {/each}
      </div>
      <p class="hint">
        Расстояние Хэмминга <Formula tex="d(x, y)" /> — число позиций, где слова различаются.
        В каждой позиции бит <Formula tex={"x_i \\oplus y_i"} /> равен 1 ровно при различии битов, поэтому
        <Formula tex={"d(x, y) = \\operatorname{wt}(x \\oplus y)"} />.
        Это не равенство <Formula tex={"\\operatorname{wt}(x \\oplus y) = \\operatorname{wt}(x) + \\operatorname{wt}(y)"} />:
        общие единицы при XOR взаимно уничтожаются.
        Код линеен, поэтому <Formula tex={"x \\oplus y"} /> двух кодовых слов снова лежит в коде, и минимальное
        расстояние равно минимальному весу ненулевого кодового слова. Здесь <Formula tex={`d = ${minDistance}`} />:
        {#if extended}
          код исправляет одну ошибку и обнаруживает две (SECDED); шары радиуса 1
          не пересекаются, но и не покрывают всё пространство.
        {:else}
          код исправляет одну ошибку (<Formula tex={"2 \\cdot 1 + 1 \\le 3"} />), а две ошибки маскирует под одну:
          при <Formula tex="d = 3" /> они не обнаруживаются надёжно. Шары радиуса 1 вокруг 16 слов покрывают
          всё пространство <Formula tex="2^7" /> без остатка.
        {/if}
      </p>
    </div>
    <div class="hm-packing-box">
      <h3>Граница Хэмминга</h3>
      <div class="hm-formula"><Formula tex={packingTex} display /></div>
      <p class="hint">
        В шаре радиуса 1 вокруг слова длины <Formula tex="n" /> лежит <Formula tex="1 + n" /> строк. Всего слов <Formula tex="2^4 = 16" />.
      </p>
      {#if extended}
        <p class="hint">
          Базовый код <Formula tex="(7,4,3)" /> совершенен: <Formula tex={"16 \\cdot (1 + 7) = 128 = 2^7"} />.
          Добавление <Formula tex="p_0" /> увеличивает расстояние до 4, но совершенность теряется.
        </p>
        <table class="hm-outcomes">
          <thead>
            <tr><th>синдром</th><th>чётность</th><th>решение декодера</th></tr>
          </thead>
          <tbody>
            <tr><td><Formula tex="s = 0" /></td><td>сошлась</td><td>ошибок нет</td></tr>
            <tr><td><Formula tex="s = 0" /></td><td>не сошлась</td><td>испорчен <Formula tex="p_0" />, позиция 8</td></tr>
            <tr><td><Formula tex={"s \\neq 0"} /></td><td>не сошлась</td><td>одна ошибка, позиция <Formula tex="s" /></td></tr>
            <tr><td><Formula tex={"s \\neq 0"} /></td><td>сошлась</td><td>две ошибки — не исправлять</td></tr>
          </tbody>
        </table>
      {:else}
        <div class="hm-lesson ok">
          Равенство выполняется: код совершенный. Каждая двоичная строка длины 7 лежит
          ровно в одном шаре радиуса 1, поэтому ближайшее кодовое слово всегда единственно.
        </div>
      {/if}
    </div>
  </div>

  <div class="split-wide-left hm-codebook-layout">
    <div>
      <h3>Таблица кодовых слов</h3>
      <p class="hint">
        Строки отсортированы по сообщению <Formula tex="m" />. Красным отмечены позиции, где слово отличается
        от текущего принятого <Formula tex="r" />; число таких позиций — столбец <Formula tex={"d(r, \\cdot)"} />.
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
        Рамка — ближайшее к <Formula tex="r" /> слово (минимум <Formula tex={`d(r, \\cdot) = ${nearestMin}`} />); зелёная метка — переданное <Formula tex="c" />.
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
        Декодер ищет ближайшее кодовое слово в метрике Хэмминга. При <Formula tex={`d = ${minDistance}`} />
        шары радиуса <Formula tex="t = 1" /> не пересекаются, поэтому одна ошибка исправляется однозначно.
        {#if extended}
          Две ошибки дают одинаковое расстояние до нескольких слов — SECDED только
          обнаруживает их и оставляет <Formula tex="r" /> без исправления.
        {:else}
          Две ошибки для <Formula tex="(7,4)" /> замаскированы под одну: ближайшее слово — не переданное <Formula tex="c" />.
        {/if}
      </p>
    </div>
  </div>
</Panel>
