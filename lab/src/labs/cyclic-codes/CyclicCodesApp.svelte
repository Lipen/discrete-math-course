<script lang="ts">
  import BitRow from "../shared/BitRow.svelte";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import Tabs from "../shared/Tabs.svelte";
  import { initialTab } from "../shared/tabs";
  import {
    buildCode,
    CYCLIC_PRESETS,
    decodeSyndrome,
    decodedMessage,
    defaultMessage,
    encode,
    factorProduct,
    getRing,
    polyBits,
    polyDivMod,
    polyGcd,
    polyMul,
    polyTex,
    polyWeight,
    RINGS,
    shiftXMod,
    singleErrorSyndromes,
    sortFactors,
    spectralFormula,
    togglePolynomialBit,
    type CodeMode,
    type RingN,
  } from "./model";

  const tabs = [
    { id: "code", label: "Циклический код" },
    { id: "poly", label: "Многочлены" },
    { id: "coder", label: "Кодер и синдром" },
  ];

  const nOptions = [
    { id: "7", label: "n = 7" },
    { id: "15", label: "n = 15" },
  ];

  const modeOptions = [
    { id: "systematic", label: "Систематический" },
    { id: "direct", label: "Через g(x)" },
  ];

  const polyDegrees = [7, 6, 5, 4, 3, 2, 1, 0];

  const presetGroups = [
    {
      id: "n7",
      title: "Длина n = 7",
      items: CYCLIC_PRESETS.filter((preset) => preset.n === 7).map((preset) => ({
        id: preset.id,
        label: preset.label,
        description: preset.description,
      })),
    },
    {
      id: "n15",
      title: "Длина n = 15",
      items: CYCLIC_PRESETS.filter((preset) => preset.n === 15).map((preset) => ({
        id: preset.id,
        label: preset.label,
        description: preset.description,
      })),
    },
  ];

  const controlsHelp = {
    title: "Выбор циклического кода",
    summary: "Код задаётся делителем g(x) многочлена x^n + 1.",
    details: [
      "Длина n выбирает кольцо GF(2)[x]/(x^n + 1): для n = 7 и n = 15 приведены полные разложения на неприводимые множители.",
      "Отмеченные множители перемножаются в порождающий многочлен g(x). Размерность кода равна k = n − deg g.",
      "Готовые примеры подставляют делитель и показывают параметры (n, k, d). Свой набор множителей можно собрать вручную.",
    ],
  };

  const codeHelp = {
    title: "Циклический код из g(x)",
    summary: "Кодовые слова — кратные порождающего многочлена g(x).",
    details: [
      "Код C = {m(x) g(x) | deg m < k} имеет 2^k слов; deg g = n − k, а проверочный многочлен h(x) = (x^n + 1) / g(x).",
      "Спектр весов W_C(z) показывает число слов каждого веса; минимальный ненулевой вес — расстояние d.",
      "Умножение слова на x по модулю x^n + 1 — циклический сдвиг. Он сохраняет делимость на g(x), поэтому слово остаётся в коде.",
    ],
  };

  const polyHelp = {
    title: "Многочлены над GF(2)",
    summary: "Сложение — XOR коэффициентов, деление — столбиком с остатком.",
    details: [
      "Многочлен a(x) = a_0 + a_1 x + ... + a_d x^d кодируется битами коэффициентов; коэффициент 1 означает наличие степени.",
      "Теорема деления: a(x) = q(x)b(x) + r(x), где deg r < deg b. В GF(2) вычитание совпадает со сложением.",
      "Наибольший общий делитель ищется алгоритмом Евклида: он равен 1, когда многочлены взаимно просты. Это пригодится для построения полей и порождающих многочленов.",
    ],
  };

  const coderHelp = {
    title: "Кодер и синдром",
    summary: "Кодовое слово кодирует сообщение, а остаток от деления ловит ошибку.",
    details: [
      "Систематическое кодирование: c(x) = x^{n-k} m(x) + r(x), где r(x) = x^{n-k} m(x) mod g(x); старшие k битов слова — сообщение.",
      "Прямое кодирование: c(x) = m(x) g(x). Оба способа дают один и тот же код, но по-разному располагают биты.",
      "Синдром s(x) = r(x) mod g(x) зависит только от ошибки e(x). Для одиночной ошибки в позиции i он равен x^i mod g(x); если такие остатки различны, позиция восстанавливается однозначно.",
    ],
  };

  let activeTab = $state(initialTab(tabs.map((tab) => tab.id), "code"));
  let n = $state<RingN>(7);
  let selectedFactors = $state<number[]>([1]);
  let polyA = $state(0b101001);
  let polyB = $state(0b1011);
  let message = $state(defaultMessage(4));
  let mode = $state<CodeMode>("systematic");
  let errorMask = $state(0);
  let errorCursor = $state(0);

  const ring = $derived(getRing(n));
  const code = $derived(buildCode(n, selectedFactors));
  const encoded = $derived(encode(message, code.k, code.g, n, mode));
  const received = $derived(encoded.codeword ^ errorMask);
  const syndrome = $derived(decodeSyndrome(received, code.g, n));
  const syndromeRemainders = $derived(singleErrorSyndromes(code.g, n));
  const messageDegrees = $derived(Array.from({ length: code.k }, (_, index) => code.k - 1 - index));
  const messageBits = $derived(polyBits(message, code.k));
  const messageLabels = $derived(messageDegrees.map((degree) => `m_${degree}`));
  const wordLabels = $derived(Array.from({ length: n }, (_, index) => `x^{${n - 1 - index}}`));
  const codewordBits = $derived(polyBits(encoded.codeword, n));
  const receivedBits = $derived(polyBits(received, n));
  const errorFlags = $derived(receivedBits.map((_, index) => ((errorMask >>> (n - 1 - index)) & 1) === 1));
  const errorCount = $derived(polyWeight(errorMask));
  const correctedWord = $derived(
    syndrome.status === "single" ? syndrome.corrected : syndrome.status === "ok" ? received : null,
  );
  const decoded = $derived(
    correctedWord === null ? null : decodedMessage(correctedWord, code.k, code.g, n, mode),
  );
  const decodedBits = $derived(decoded === null ? [] : polyBits(decoded, code.k));
  const availableShifts = $derived.by(() => {
    if (code.k === 0) return [];
    const shifts: number[] = [];
    let word = code.g;
    for (let index = 0; index < Math.min(4, n); index++) {
      shifts.push(word);
      word = shiftXMod(word, n);
    }
    return shifts;
  });
  const polyDivision = $derived(polyDivMod(polyA, polyB));
  const polyProduct = $derived(polyMul(polyA, polyB));
  const polyGcdValue = $derived(polyB === 0 ? polyA : polyGcd(polyA, polyB));
  const factorization = $derived.by(() => {
    const current = RINGS[n];
    return `${current.modulusTex} = ${current.factors.map((factor) => `(${factor.tex})`).join("")}`;
  });
  const decodeStatus = $derived.by(() => {
    if (code.degree === 0) {
      return {
        kind: "info",
        text: "g(x) = 1: проверочных битов нет, синдром всегда нулевой и ошибки не обнаруживаются.",
      };
    }
    if (syndrome.status === "ok") {
      return { kind: "ok", text: "Синдром нулевой: принятое слово принадлежит коду." };
    }
    if (syndrome.status === "single") {
      const exponent = syndrome.positions[0];
      return {
        kind: "ok",
        text: `Синдром совпал с x^${exponent} mod g(x): исправлена одиночная ошибка в позиции x^${exponent}.`,
      };
    }
    if (syndrome.status === "ambiguous") {
      return {
        kind: "warn",
        text: `Синдром совпадает с несколькими одиночными ошибками (${syndrome.positions
          .map((exponent) => `x^${exponent}`)
          .join(", ")}): код не различает эти позиции.`,
      };
    }
    return {
      kind: "warn",
      text: "Синдром не совпал ни с одной одиночной ошибкой: искажение сильнее, чем гарантирует код.",
    };
  });

  function applyCode(nextN: RingN, nextFactors: number[]): void {
    const normalized = sortFactors(nextFactors, nextN);
    n = nextN;
    selectedFactors = normalized;
    const nextCode = buildCode(nextN, normalized);
    message = defaultMessage(nextCode.k);
    errorMask = 0;
    errorCursor = 0;
  }

  function chooseN(value: string): void {
    const nextN: RingN = value === "15" ? 15 : 7;
    const presetId = nextN === 7 ? "hamming7" : "hamming15";
    const preset = CYCLIC_PRESETS.find((item) => item.id === presetId);
    if (preset) applyCode(preset.n, preset.factors);
  }

  function choosePreset(id: string): void {
    const preset = CYCLIC_PRESETS.find((item) => item.id === id);
    if (preset) applyCode(preset.n, preset.factors);
  }

  function resetCode(): void {
    choosePreset("hamming7");
  }

  function applyChallengeScenario(): void {
    applyCode(7, [1]);
    message = 0b1101;
    mode = "systematic";
    errorMask = 0;
    errorCursor = 0;
    activeTab = "coder";
    if (typeof document !== "undefined") {
      document.getElementById("panel-cyclic-coder")?.scrollIntoView({ block: "start" });
    }
  }

  function toggleFactor(index: number): void {
    const next = selectedFactors.includes(index)
      ? selectedFactors.filter((item) => item !== index)
      : [...selectedFactors, index];
    applyCode(n, next);
  }

  function presetTex(id: string): string {
    const preset = CYCLIC_PRESETS.find((item) => item.id === id);
    if (!preset) return "";
    const g = factorProduct(preset.n, preset.factors);
    return `g(x) = ${polyTex(g)}`;
  }

  function toggleMessageBit(degree: number): void {
    if (code.k <= 0) return;
    message = togglePolynomialBit(message, degree);
    errorMask = 0;
  }

  function setMode(nextMode: string): void {
    mode = nextMode as CodeMode;
    errorMask = 0;
  }

  function toggleErrorDegree(degree: number): void {
    errorMask ^= 1 << degree;
  }

  function errorAt(bitIndex: number): boolean {
    const degree = n - 1 - bitIndex;
    return ((errorMask >>> degree) & 1) === 1;
  }

  function addOneError(): void {
    errorMask = 1 << (errorCursor % n);
    errorCursor = (errorCursor + 1) % n;
  }

  function addTwoErrors(): void {
    const first = errorCursor % n;
    const second = (first + 1) % n;
    errorMask = (1 << first) | (1 << second);
    errorCursor = (errorCursor + 1) % n;
  }

  function clearErrors(): void {
    errorMask = 0;
    errorCursor = 0;
  }

  function togglePolyA(degree: number): void {
    polyA = togglePolynomialBit(polyA, degree);
  }

  function togglePolyB(degree: number): void {
    polyB = togglePolynomialBit(polyB, degree);
  }

  function resetPolynomialExample(): void {
    polyA = 0b101001;
    polyB = 0b1011;
  }
</script>

<div class="cyc-app">
  <Tabs
    options={tabs}
    value={activeTab}
    onChange={(id) => (activeTab = id)}
    label="Разделы лаборатории циклических кодов"
    group="cyclic"
  />

  {#if activeTab === "code"}
    <div class="cyc-tab-panel" role="tabpanel" id="panel-cyclic-code" aria-labelledby="tab-cyclic-code">
      <Panel class="cyc-controls-panel" help={controlsHelp}>
        <div class="cyc-toolbar">
          <div class="control-group">
            <span class="control-label">Длина слова</span>
            <Segmented options={nOptions} value={String(n)} onChange={chooseN} label="Длина слова" />
          </div>
          <PresetPicker
            mode="cards"
            label="Пример кода"
            className="cyc-preset-control"
            value={code.presetId ?? ""}
            groups={presetGroups}
            customLabel="Свой делитель"
            resetLabel="Сброс"
            resetTitle="Вернуть пример по умолчанию — Хэмминг (7,4,3)"
            modalEyebrow="примеры"
            modalTitle="Выбрать циклический код"
            modalDescription="Готовые делители x^n + 1 для длин 7 и 15: Хэмминг, симплекс, БЧХ и крайние случаи."
            footerNote="Выбор примера заменит делитель и сбросит сообщение и ошибки."
            customFooterNote="Сейчас выбран свой набор множителей; пример заменит его."
            onChoose={choosePreset}
            onReset={resetCode}
          >
            {#snippet preview(item)}
              <Formula tex={presetTex(item.id)} />
            {/snippet}
          </PresetPicker>
        </div>
      </Panel>

      <Panel class="cyc-code-panel" help={codeHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Циклический код из порождающего многочлена</div>
            <h2>{code.name}</h2>
          </div>
          <span class="cyc-badge">n = {n} · k = {code.k} · d = {code.d ?? "—"}</span>
        </div>

        <div class="cyc-metrics" aria-label="Параметры кода">
          <span class="cyc-metric"><b>{n}</b><small>длина n</small></span>
          <span class="cyc-metric"><b>{code.k}</b><small>размерность k</small></span>
          <span class="cyc-metric"><b>{code.d ?? "—"}</b><small>расстояние d</small></span>
          <span class="cyc-metric"><b>{Math.round((code.k / n) * 100)}%</b><small>скорость k/n</small></span>
          <span class="cyc-metric"><b>{code.wordCount}</b><small>слов 2^k</small></span>
        </div>

        <div class="cyc-code-grid">
          <div class="cyc-col">
            <div class="cyc-formula-box">
              <span class="control-label">Разложение модуля</span>
              <div class="cyc-formula-scroll">
                <Formula tex={factorization} display />
              </div>
              <p class="cyc-note">Каждый делитель x^{n} + 1 задаёт циклический код; выберите множители для g(x).</p>
            </div>

            <div class="cyc-factor-box">
              <div class="cyc-box-head">
                <h3>Множители g(x)</h3>
                <span class="cyc-hint">нажмите, чтобы включить или исключить</span>
              </div>
              <div class="cyc-factor-grid">
                {#each ring.factors as factor, index (factor.mask)}
                  <button
                    type="button"
                    class="cyc-factor-chip"
                    class:is-selected={selectedFactors.includes(index)}
                    aria-pressed={selectedFactors.includes(index)}
                    aria-label={`Множитель ${factor.label}`}
                    onclick={() => toggleFactor(index)}
                  >
                    <Formula tex={factor.tex} />
                    <small>степень {factor.degree}</small>
                  </button>
                {/each}
              </div>
            </div>

            <div class="cyc-formula-box">
              <div class="cyc-formula-line">
                <span class="control-label">Порождающий</span>
                <Formula tex={`g(x) = ${polyTex(code.g)}`} />
              </div>
              <div class="cyc-formula-line">
                <span class="control-label">Проверочный</span>
                <Formula tex={`h(x) = ${polyTex(code.h)}`} />
              </div>
              <p class="cyc-note">
                g(x) делит x^{n} + 1, deg g = {code.degree}, k = n − deg g = {code.k}. Каждое слово кода имеет вид c(x) = m(x)g(x).
              </p>
            </div>
          </div>

          <div class="cyc-col">
            <div class="cyc-formula-box">
              <span class="control-label">Спектр весов</span>
              <div class="cyc-formula-scroll">
                <Formula tex={`W_C(z) = ${spectralFormula(code.spectrum)}`} display />
              </div>
              <p class="cyc-note">Минимальный ненулевой вес d = {code.d ?? "—"}; всего слов {code.wordCount}.</p>
              <div class="cyc-spectrum-chips">
                {#each code.spectrum as count, weight (weight)}
                  {#if count > 0}
                    <span class="cyc-weight-chip"><b>{weight}</b><small>вес · {count} слов</small></span>
                  {/if}
                {/each}
              </div>
            </div>

            <div class="cyc-words-box">
              <h3>Слова кода</h3>
              {#if code.words}
                <div class="cyc-word-list">
                  {#each code.words as word, index (index)}
                    <div class="cyc-word-item">
                      <span class="cyc-word-index">{index}</span>
                      <BitRow bits={polyBits(word, n)} size="mini" />
                      <small>вес {polyWeight(word)}</small>
                    </div>
                  {/each}
                </div>
              {:else}
                <p class="cyc-note">
                  Слов {code.wordCount}; полный список не помещается, поэтому ниже показаны сдвиги g(x), а распределение весов — выше.
                </p>
              {/if}
            </div>
          </div>
        </div>

        {#if code.k > 0}
          <div class="cyc-shift-box">
            <div class="cyc-box-head">
              <h3>Циклический сдвиг</h3>
              <span class="cyc-hint">умножение на x по модулю x^{n} + 1</span>
            </div>
            <div class="cyc-shift-row">
              {#each availableShifts as word, index (index)}
                <div class="cyc-shift-item">
                  <small><Formula tex={index === 0 ? "g(x)" : `x^{${index}} g(x)`} /></small>
                  <BitRow bits={polyBits(word, n)} size="mini" />
                </div>
                {#if index < availableShifts.length - 1}<span class="cyc-arrow">→</span>{/if}
              {/each}
            </div>
            <p class="cyc-note">Каждый сдвиг по-прежнему делится на g(x), поэтому остаётся кодовым словом.</p>
          </div>
        {:else}
          <p class="cyc-note">Нулевой код: при g(x) = x^{n} + 1 единственное кодовое слово — нулевое.</p>
        {/if}
      </Panel>
    </div>
  {:else if activeTab === "poly"}
    <div class="cyc-tab-panel" role="tabpanel" id="panel-cyclic-poly" aria-labelledby="tab-cyclic-poly">
      <Panel class="cyc-poly-controls-panel" help={polyHelp}>
        <div class="cyc-box-head">
          <div>
            <div class="eyebrow">Кольцо многочленов</div>
            <h2>GF(2)[x]: умножение и деление</h2>
          </div>
          <button type="button" class="cyc-reset-btn" onclick={resetPolynomialExample}>Пример по умолчанию</button>
        </div>
        <p class="cyc-note">
          Коэффициенты многочлена — биты 0 и 1. Сложение коэффициентов идёт по XOR; при делении вычитаемое совпадает со слагаемым.
        </p>
        <div class="cyc-coeff-control">
          <div class="cyc-coeff-head">
            <span class="control-label">Многочлен <Formula tex="a(x)" /></span>
            <span class="cyc-poly-value"><Formula tex={`a(x) = ${polyTex(polyA)}`} /></span>
          </div>
          <div class="cyc-coeff-row">
            {#each polyDegrees as degree (degree)}
              <span class="cyc-coeff-cell">
                <button
                  type="button"
                  class="cyc-coeff-btn"
                  class:is-on={((polyA >>> degree) & 1) === 1}
                  aria-pressed={((polyA >>> degree) & 1) === 1}
                  aria-label={`Коэффициент при x^${degree} в a(x)`}
                  onclick={() => togglePolyA(degree)}
                >{((polyA >>> degree) & 1) === 1 ? 1 : 0}</button>
                <small><Formula tex={degree === 0 ? "1" : degree === 1 ? "x" : `x^${degree}`} /></small>
              </span>
            {/each}
          </div>
        </div>
        <div class="cyc-coeff-control">
          <div class="cyc-coeff-head">
            <span class="control-label">Многочлен <Formula tex="b(x)" /></span>
            <span class="cyc-poly-value"><Formula tex={`b(x) = ${polyTex(polyB)}`} /></span>
          </div>
          <div class="cyc-coeff-row">
            {#each polyDegrees as degree (degree)}
              <span class="cyc-coeff-cell">
                <button
                  type="button"
                  class="cyc-coeff-btn"
                  class:is-on={((polyB >>> degree) & 1) === 1}
                  aria-pressed={((polyB >>> degree) & 1) === 1}
                  aria-label={`Коэффициент при x^${degree} в b(x)`}
                  onclick={() => togglePolyB(degree)}
                >{((polyB >>> degree) & 1) === 1 ? 1 : 0}</button>
                <small><Formula tex={degree === 0 ? "1" : degree === 1 ? "x" : `x^${degree}`} /></small>
              </span>
            {/each}
          </div>
        </div>
      </Panel>

      <div class="cyc-poly-grid">
        <Panel class="cyc-poly-result-panel">
          <h3>Результаты в GF(2)[x]</h3>
          <div class="cyc-formula-box">
            <div class="cyc-formula-line">
              <span class="control-label">Произведение</span>
              <div class="cyc-formula-scroll"><Formula tex={`a(x) \\cdot b(x) = ${polyTex(polyProduct)}`} /></div>
            </div>
            <div class="cyc-formula-line">
              <span class="control-label">НОД</span>
              <Formula tex={`\\gcd(a, b) = ${polyTex(polyGcdValue)}`} />
            </div>
          </div>
          <div class="cyc-formula-box">
            {#if polyDivision}
              <div class="cyc-formula-line">
                <span class="control-label">Деление с остатком</span>
                <Formula tex={`q(x) = ${polyTex(polyDivision.quotient)}, \\quad r(x) = ${polyTex(polyDivision.remainder)}`} />
              </div>
              <div class="cyc-formula-scroll">
                <Formula
                  tex={`a(x) = (${polyTex(polyDivision.quotient)}) \\cdot (${polyTex(polyB)}) + (${polyTex(polyDivision.remainder)})`}
                  display
                />
              </div>
            {:else}
              <p class="cyc-warning">b(x) = 0: деление на нулевой многочлен не определено.</p>
            {/if}
          </div>
        </Panel>

        <Panel class="cyc-division-panel">
          <h3>Деление столбиком</h3>
          {#if polyDivision}
            {#if polyDivision.steps.length === 0}
              <p class="cyc-note">
                Степень a(x) меньше степени b(x): частное равно 0, остаток равен a(x).
              </p>
            {:else}
              <ol class="cyc-division-steps">
                {#each polyDivision.steps as step, index (index)}
                  <li>
                    <div class="cyc-step-head">
                      <b>Шаг {index + 1}</b>
                      <span><Formula tex={`x^{${step.shift}} \\cdot b(x) = ${polyTex(step.product)}`} /></span>
                    </div>
                    <div class="cyc-step-formula">
                      <Formula tex={`${polyTex(step.before)} + ${polyTex(step.product)} = ${polyTex(step.after)}`} />
                    </div>
                  </li>
                {/each}
              </ol>
            {/if}
          {:else}
            <p class="cyc-warning">Выберите ненулевой делитель b(x), чтобы увидеть шаги деления.</p>
          {/if}
        </Panel>
      </div>
    </div>
  {:else}
    <div class="cyc-tab-panel" role="tabpanel" id="panel-cyclic-coder" aria-labelledby="tab-cyclic-coder">
      <div class="cyc-context-strip">
        <div class="cyc-context-main">
          <span class="eyebrow">Текущий код</span>
          <b>{code.name}</b>
          <span class="cyc-context-formula"><Formula tex={`g(x) = ${polyTex(code.g)}`} /></span>
        </div>
        <span class="cyc-context-metric">n = {n} · k = {code.k} · d = {code.d ?? "—"}</span>
        <button type="button" class="cyc-reset-btn" onclick={() => (activeTab = "code")}>Изменить код</button>
      </div>

      <Panel class="cyc-encode-panel" help={coderHelp}>
        <div class="cyc-encode-grid">
          <div class="cyc-encode-col">
            <div class="cyc-box-head">
              <h3>Сообщение</h3>
              <Segmented options={modeOptions} value={mode} onChange={setMode} label="Способ кодирования" />
            </div>
            {#if code.k > 0}
              <div class="cyc-bit-control">
                <span class="control-label">m(x), от старшей степени к младшей</span>
                <BitRow
                  bits={messageBits}
                  labels={messageLabels}
                  editable
                  wrap
                  ariaLabel="Коэффициенты сообщения m(x)"
                  ariaLabelFor={(index, bit) =>
                    `Коэффициент m_${messageDegrees[index]} равен ${bit}, переключить`}
                  onToggle={(index) => toggleMessageBit(messageDegrees[index])}
                />
              </div>
            {:else}
              <p class="cyc-note">k = 0: в нулевом коде только нулевое сообщение.</p>
            {/if}

            <div class="cyc-formula-box">
              <div class="cyc-formula-line">
                <span class="control-label">Сообщение</span>
                <Formula tex={`m(x) = ${polyTex(message)}`} />
              </div>
              {#if mode === "systematic"}
                <div class="cyc-formula-line">
                  <span class="control-label">Сдвиг</span>
                  <Formula tex={`x^{${n - code.k}} m(x) = ${polyTex(encoded.shifted)}`} />
                </div>
                <div class="cyc-formula-line">
                  <span class="control-label">Остаток</span>
                  <Formula tex={`r(x) = ${polyTex(encoded.remainder)}`} />
                </div>
                <div class="cyc-formula-scroll">
                  <Formula tex={`c(x) = x^{${n - code.k}} m(x) + r(x) = ${polyTex(encoded.codeword)}`} display />
                </div>
              {:else}
                <div class="cyc-formula-scroll">
                  <Formula tex={`c(x) = m(x) g(x) = ${polyTex(encoded.codeword)}`} display />
                </div>
              {/if}
            </div>

            <div class="cyc-word-display">
              <span class="control-label">Кодовое слово c(x)</span>
              <BitRow bits={codewordBits} labels={wordLabels} />
            </div>
          </div>

          <div class="cyc-encode-col">
            <div class="cyc-box-head">
              <h3>Канал и ошибки</h3>
              <div class="cyc-error-actions">
                <button type="button" class="cyc-small-btn" onclick={addOneError}>Одна ошибка</button>
                <button type="button" class="cyc-small-btn" onclick={addTwoErrors}>Две ошибки</button>
                <button type="button" class="cyc-small-btn" onclick={clearErrors} disabled={errorCount === 0}>Сбросить</button>
              </div>
            </div>
            <p class="cyc-note">Нажмите на бит принятого слова или добавьте ошибки кнопками. Красные клетки — испорченные позиции.</p>
            <BitRow
              bits={receivedBits}
              labels={wordLabels}
              editable
              errors={errorFlags}
              pressedMode="error"
              cellClass="cyc-received-bit"
              ariaLabel="Принятое слово с ошибками"
              ariaLabelFor={(index, bit) => {
                const degree = n - 1 - index;
                return `x^${degree}: принятый бит ${bit}; ${errorFlags[index] ? "ошибка включена" : "без ошибки"}`;
              }}
              onToggle={(index) => toggleErrorDegree(n - 1 - index)}
            />

            <div class={`cyc-syndrome-card is-${decodeStatus.kind}`}>
              <div class="cyc-syndrome-head">
                <span class="control-label">Синдром</span>
                <Formula tex={`s(x) = r(x) \\bmod g(x) = ${polyTex(syndrome.syndrome)}`} />
              </div>
              <p class="cyc-status-line">{decodeStatus.text}</p>
              {#if correctedWord !== null}
                <div class="cyc-decoded-box">
                  <div class="cyc-decoded-line">
                    <span class="control-label">{syndrome.status === "single" ? "Исправленное слово" : "Принятое слово"}</span>
                    <BitRow bits={polyBits(correctedWord, n)} size="mini" />
                  </div>
                  {#if decoded !== null}
                    <div class="cyc-decoded-line">
                      <span class="control-label">Сообщение</span>
                      <Formula tex={`m'(x) = ${polyTex(decoded)}`} />
                      <BitRow bits={decodedBits} size="mini" />
                    </div>
                  {/if}
                </div>
              {/if}
            </div>

            {#if code.degree > 0}
              <div class="cyc-syndrome-table-box">
                <div class="cyc-box-head">
                  <h4>Одиночные ошибки: <Formula tex={"x^i \\bmod g(x)"} /></h4>
                  <span class="cyc-hint">{errorCount} ошиб.</span>
                </div>
                <div class="cyc-syndrome-grid">
                  {#each syndromeRemainders as remainder, exponent (exponent)}
                    <span
                      class="cyc-syndrome-chip"
                      class:is-match={syndrome.positions.includes(exponent)}
                    >
                      <small><Formula tex={`x^{${exponent}}`} /></small>
                      <Formula tex={polyTex(remainder)} />
                    </span>
                  {/each}
                </div>
                <p class="cyc-note">Если синдром совпал ровно с одной строкой, позиция одиночной ошибки найдена.</p>
              </div>
            {:else}
              <p class="cyc-note">Проверочных битов нет: при g(x) = 1 синдром всегда нулевой.</p>
            {/if}
          </div>
        </div>
      </Panel>
    </div>
  {/if}

  <ChallengeCard
    title="Закодируйте сообщение циклически"
    prompt="В циклическом коде Хэмминга (7,4) систематически кодируют сообщение из записи ниже. Введите семибитное кодовое слово без пробелов."
    formulas={["g(x) = x^3 + x + 1", "m(x) = x^3 + x^2 + 1"]}
    inputLabel="Кодовое слово"
    placeholder="7 бит"
    accepted={["1101001"]}
    hint={"Сдвиньте сообщение на $n - k = 3$ разряда: $x^3m(x) = x^6 + x^5 + x^3$. Разделите на $g(x)$ и прибавьте остаток $r(x)$ по $\\mathrm{GF}(2)$."}
    explanation={"$x^3m(x) = x^6 + x^5 + x^3$; деление на $g(x) = x^3 + x + 1$ даёт остаток $r(x) = 1$. Тогда $c(x) = x^3m(x) + r(x) = x^6 + x^5 + x^3 + 1$, то есть $c = 1101001$. Хвост $001$ — три проверочных бита."}
    applyLabel="Показать кодирование на стенде"
    onApply={applyChallengeScenario}
    help={{
      title: "Как получить систематическое слово",
      summary: "Сообщение ставят в старшие коэффициенты, а остаток от деления на g(x) — в младшие.",
      details: [
        "При n = 7 и k = 4 сдвиг равен n − k = 3: m(x) умножают на x^3.",
        "Остаток r(x) ищется делением x^3m(x) на g(x) по модулю 2; вычитание совпадает со сложением.",
        "Кодовое слово c(x) = x^3m(x) + r(x) делится на g(x), а первые четыре бита c_6c_5c_4c_3 совпадают с сообщением.",
      ],
    }}
  />
</div>
