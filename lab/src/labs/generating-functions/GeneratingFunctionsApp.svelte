<script lang="ts">
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import Tabs from "../shared/Tabs.svelte";
  import { initialTab } from "../shared/tabs";
  import { formatCount } from "../../domain/counting";
  import {
    analyzeCentralBinomial,
    analyzeCoins,
    analyzeRecurrenceText,
    COIN_TERM_COUNT,
    COIN_WEIGHT_OPTIONS,
    coinsFactoredTex,
    GF_MAX_ORDER,
    GF_TERM_COUNT,
    initialTex,
    polynomialTex,
    RATIONAL_PRESETS,
    rationalPresetById,
    presetState,
    recurrenceTex,
  } from "../../domain/generating-functions";
  import CoefficientBars from "./CoefficientBars.svelte";

  interface Bar {
    label: string;
    value: string;
    height: number;
    tone: "pos" | "neg" | "zero";
  }

  const TABS = [
    { id: "rational", label: "Рациональная функция", panelId: "panel-gf-rational" },
    { id: "families", label: "Комбинаторные семейства", panelId: "panel-gf-families" },
  ];
  const orderOptions = Array.from({ length: GF_MAX_ORDER }, (_, index) => ({
    id: String(index + 1),
    label: String(index + 1),
  }));
  const presetGroups = [
    {
      id: "rational",
      items: RATIONAL_PRESETS.map((preset) => ({ id: preset.id, label: preset.label })),
    },
  ];
  const initialPreset = rationalPresetById("fibonacci") ?? RATIONAL_PRESETS[0];
  const initialPresetState = presetState(initialPreset);

  const rationalHelp = {
    title: "Рекуррентность и P(x)/Q(x)",
    summary:
      "Порядок k и коэффициенты c_1..c_k задают рекуррентность a_n = c_1a_{n-1}+...+c_ka_{n-k}; Q(x)=1-c_1x-...-c_kx^k, а числитель P собирает начальные значения.",
    details: [
      "Числитель P(x) = (Q(x)A(x)) mod x^k: коэффициент P_n равен a_n минус свёртка известных предыдущих членов с коэффициентами Q.",
      "Развёртка P/Q считается делением степенных рядов: b_n = P_n - Q_1b_{n-1} - ... - Q_nb_0 при Q_0=1.",
      "Если коэффициенты рекуррентности и начальные значения менять, P и Q пересчитываются автоматически; зелёная плашка означает, что оба независимых способа дали одни и те же первые члены.",
      "Порядок 1..4 ограничивает таблицу, но пропорции и знаки сохраняют смысл: например, c_k=0 понижает фактическую степень знаменателя, а P может иметь степень выше Q из-за начального хвоста.",
    ],
  };

  const centralHelp = {
    title: "Центральные биномиальные коэффициенты",
    summary:
      "Производящая функция (1-4x)^(-1/2) не рациональна: отношение a_n/a_{n-1}=(4n-2)/n меняется с n.",
    details: [
      "Коэффициент при x^n равен C(2n,n): это число способов выбрать n элементов из 2n.",
      "Одна запись коэффициента строится произведением a_n = a_{n-1}(4n-2)/n, независимая — биномиальным коэффициентом C(2n,n).",
      "Рост примерно 4^n/sqrt(pi n) виден в таблице; столбцы профиля используют логарифмический масштаб, чтобы различить первые и последние члены.",
    ],
  };

  const coinsHelp = {
    title: "Разбиения монетами",
    summary: "Каждая монета номинала w добавляет множитель 1/(1-x^w), а коэффициент a_n считает число способов набрать сумму n.",
    details: [
      "Знаменатель Q(x) равен произведению (1-x^w) по выбранным номиналам; свободный член равен 1, поэтому развёртка 1/Q однозначна.",
      "Независимая проверка — динамика по суммам: для каждого номинала обновляются ways[s] += ways[s-w], это считает неупорядоченные наборы монет.",
      "Уберите или добавьте номиналы: знаменатель, коэффициенты, частичные суммы и зелёная проверка пересчитываются сразу.",
    ],
  };

  let activeTab = $state(initialTab(TABS.map((item) => item.id), "rational"));
  let presetId = $state(initialPreset.id);
  let order = $state(initialPreset.coeffs.length);
  let coeffTexts = $state<string[]>([...initialPresetState.coeffTexts]);
  let initialTexts = $state<string[]>([...initialPresetState.initialTexts]);
  let coinWeights = $state<number[]>([1, 2, 5]);

  const rationalResult = $derived(analyzeRecurrenceText(coeffTexts, initialTexts));
  const analysis = $derived(rationalResult.ok ? rationalResult.analysis : null);
  const rationalError = $derived(rationalResult.ok ? "" : rationalResult.error);
  const presetDescription = $derived(
    rationalPresetById(presetId)?.description ??
      "Своя рекуррентность: коэффициенты и начальные значения заданы вручную.",
  );
  const rationalGfTex = $derived(
    analysis
      ? `A(x) = \\dfrac{${polynomialTex(analysis.numerator, "x", true)}}{${polynomialTex(analysis.denominator, "x", true)}}`
      : "",
  );
  const rationalRecurrenceTex = $derived(
    analysis ? `${recurrenceTex(analysis.coeffs)},\\qquad ${initialTex(analysis.initial)}` : "",
  );
  const rationalStatus = $derived(
    analysis
      ? analysis.consistent
        ? `P/Q развёрнута в ряд: все ${GF_TERM_COUNT} коэффициентов совпали с рекуррентностью.`
        : `Расхождение в развёртке P/Q на коэффициенте n = ${analysis.firstMismatch ?? "?"}.`
      : "",
  );
  const sequenceRows = $derived(
    (analysis?.terms ?? []).map((value, index) => ({
      n: index,
      value,
      partial: analysis?.partialSums[index] ?? 0n,
    })),
  );
  const rationalBars = $derived(barsFor(analysis?.terms ?? [], "a"));

  const centralAnalysis = $derived(analyzeCentralBinomial(12));
  const centralRows = $derived(
    centralAnalysis.terms.map((value, index) => ({
      n: index,
      value,
      sum: centralAnalysis.partialSums[index] ?? 0n,
      ratio: index === 0 ? "-" : reducedRatio(4 * index - 2, index),
    })),
  );
  const centralBars = $derived(barsFor(centralAnalysis.terms, "a"));

  const coinAnalysis = $derived(analyzeCoins(coinWeights, COIN_TERM_COUNT));
  const coinRows = $derived(
    coinAnalysis.ways.map((value, index) => ({
      n: index,
      value,
      sum: coinAnalysis.partialSums[index] ?? 0n,
    })),
  );
  const coinGfTex = $derived(
    coinWeights.length
      ? `A(x) = \\dfrac{1}{${coinsFactoredTex(coinWeights)}}`
      : "A(x) = 1",
  );
  const coinBars = $derived(barsFor(coinAnalysis.ways, "a"));
  const coinStatus = $derived(
    coinAnalysis.consistent
      ? `Развёртка 1/Q совпала с независимым счётом DP на ${COIN_TERM_COUNT} суммах.`
      : `Расхождение со счётом DP на сумме n = ${coinAnalysis.firstMismatch ?? "?"}.`,
  );

  function barsFor(values: readonly bigint[], prefix: string): Bar[] {
    if (values.length === 0) return [];
    const logs = values.map((value) => {
      const abs = value < 0n ? -value : value;
      const magnitude = Number(abs);
      return Number.isFinite(magnitude) ? Math.log1p(magnitude) : 700;
    });
    const max = Math.max(1, ...logs);
    return values.map((value, index) => {
      const log = logs[index] ?? 0;
      const height = log <= 0 ? 3 : Math.max(8, Math.round((log / max) * 100));
      const tone: Bar["tone"] = value < 0n ? "neg" : value === 0n ? "zero" : "pos";
      return {
        label: `${prefix}_${index}`,
        value: formatCount(value),
        height,
        tone,
      };
    });
  }

  function readInput(event: Event): string {
    return (event.currentTarget as HTMLInputElement).value;
  }

  function reducedRatio(numerator: number, denominator: number): string {
    let left = numerator;
    let right = denominator;
    while (right !== 0) {
      const rest = left % right;
      left = right;
      right = rest;
    }
    const divisor = left || 1;
    const top = numerator / divisor;
    const bottom = denominator / divisor;
    return bottom === 1 ? String(top) : `${top}/${bottom}`;
  }

  function choosePreset(id: string): void {
    const preset = rationalPresetById(id);
    if (!preset) return;
    const state = presetState(preset);
    presetId = id;
    order = preset.coeffs.length;
    coeffTexts = [...state.coeffTexts];
    initialTexts = [...state.initialTexts];
  }

  function applyChallengeScenario(): void {
    activeTab = "rational";
    choosePreset("binomial");
  }

  function setOrder(id: string): void {
    const next = Number(id);
    if (!Number.isInteger(next) || next < 1 || next > GF_MAX_ORDER || next === order) return;
    const nextCoeffs = coeffTexts.slice(0, next);
    const nextInitials = initialTexts.slice(0, next);
    if (next > order) {
      while (nextCoeffs.length < next) nextCoeffs.push("0");
      while (nextInitials.length < next) {
        const index = nextInitials.length;
        const term = analysis?.terms[index];
        nextInitials.push(term !== undefined ? term.toString() : "0");
      }
    }
    coeffTexts = nextCoeffs;
    initialTexts = nextInitials;
    order = next;
    presetId = "custom";
  }

  function markCustom(): void {
    presetId = "custom";
  }

  function updateCoefficient(index: number, value: string): void {
    coeffTexts = coeffTexts.map((item, itemIndex) => (itemIndex === index ? value : item));
    markCustom();
  }

  function updateInitial(index: number, value: string): void {
    initialTexts = initialTexts.map((item, itemIndex) => (itemIndex === index ? value : item));
    markCustom();
  }

  function toggleCoin(weight: number): void {
    coinWeights = coinWeights.includes(weight)
      ? coinWeights.filter((item) => item !== weight)
      : [...coinWeights, weight].sort((a, b) => a - b);
  }
</script>

<div class="gf-app">
  <div class="gf-tabs">
    <Tabs
      options={TABS}
      value={activeTab}
      onChange={(id) => (activeTab = id)}
      label="Разделы лаборатории"
      group="gf-mode"
    />
  </div>

  {#if activeTab === "rational"}
    <div
      class="gf-layout"
      role="tabpanel"
      id="panel-gf-rational"
      aria-labelledby="tab-gf-mode-rational"
    >
      <Panel class="gf-panel gf-controls-panel" help={rationalHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Рациональная функция</div>
            <h2>Рекуррентность и P(x)/Q(x)</h2>
          </div>
        </div>

        <div class="gf-toolbar">
          <PresetPicker
            mode="select"
            label="Пример"
            selectId="gf-preset"
            selectAriaLabel="Пример рекуррентности"
            value={presetId}
            groups={presetGroups}
            customLabel="Своя рекуррентность"
            onChoose={choosePreset}
          />
          <div class="gf-order">
            <span class="control-label">Порядок k</span>
            <Segmented
              options={orderOptions}
              value={String(order)}
              onChange={setOrder}
              label="Порядок рекуррентности"
            />
          </div>
        </div>
        <p class="gf-note">{presetDescription}</p>

        {#if analysis}
          <div class="gf-formula-stack">
            <div class="gf-formula-box">
              <Formula tex={rationalGfTex} display />
            </div>
            <div class="gf-formula-box">
              <Formula tex={rationalRecurrenceTex} display />
            </div>
          </div>
          <div class={`status ${analysis.consistent ? "ok" : "bad"} gf-status`} id="gf-status" role="status" aria-live="polite">
            {rationalStatus}
          </div>
        {:else}
          <div class="status bad gf-status" id="gf-status" role="status" aria-live="polite">
            Ошибка: {rationalError}
          </div>
        {/if}

        <div class="gf-editor">
          <div class="gf-editor-group">
            <h3>Коэффициенты рекуррентности</h3>
            <p class="hint">a<sub>n</sub> = c<sub>1</sub>a<sub>n−1</sub> + … + c<sub>k</sub>a<sub>n−k</sub></p>
            <div class="gf-fields">
              {#each coeffTexts as text, index (index)}
                <label class="gf-field" for={`gf-coeff-${index}`}>
                  <span>c<sub>{index + 1}</sub></span>
                  <input
                    id={`gf-coeff-${index}`}
                    type="text"
                    inputmode="numeric"
                    autocomplete="off"
                    spellcheck="false"
                    value={text}
                    aria-label={`Коэффициент c_${index + 1}`}
                    aria-invalid={!rationalResult.ok && rationalError.includes(`Коэффициент c_${index + 1}`)}
                    oninput={(event) => updateCoefficient(index, readInput(event))}
                  />
                </label>
              {/each}
            </div>
          </div>
          <div class="gf-editor-group">
            <h3>Начальные значения</h3>
            <p class="hint">a<sub>0</sub>, …, a<sub>k−1</sub> до запуска рекуррентности</p>
            <div class="gf-fields">
              {#each initialTexts as text, index (index)}
                <label class="gf-field" for={`gf-initial-${index}`}>
                  <span>a<sub>{index}</sub></span>
                  <input
                    id={`gf-initial-${index}`}
                    type="text"
                    inputmode="numeric"
                    autocomplete="off"
                    spellcheck="false"
                    value={text}
                    aria-label={`Начальное значение a_${index}`}
                    aria-invalid={!rationalResult.ok && rationalError.includes(`Начальное значение a_${index}`)}
                    oninput={(event) => updateInitial(index, readInput(event))}
                  />
                </label>
              {/each}
            </div>
          </div>
        </div>

        <div class="metric-row gf-metrics">
          <div class="metric">
            <span class="k">Порядок</span>
            <span class="v">{analysis?.order ?? "-"}</span>
          </div>
          <div class="metric">
            <span class="k">deg Q</span>
            <span class="v">{analysis?.denominatorDegree ?? "-"}</span>
          </div>
          <div class="metric">
            <span class="k">Членов в таблице</span>
            <span class="v">{GF_TERM_COUNT}</span>
          </div>
          <div class="metric">
            <span class="k">Проверка</span>
            <span class="v">{analysis?.consistent ? "совпало" : analysis ? "расхождение" : "ошибка"}</span>
          </div>
        </div>
      </Panel>

      <Panel class="gf-panel gf-sequence-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Коэффициенты</div>
            <h2>Первые {GF_TERM_COUNT} членов</h2>
          </div>
          <span class="gf-pill">a<sub>n</sub> из P/Q</span>
        </div>
        <p class="hint">
          Слева направо — коэффициенты a<sub>n</sub>, ниже — таблица с частичными суммами S<sub>n</sub>.
          Высота столбиков логарифмическая: она сравнивает порядки величин, а не точные значения.
        </p>
        <CoefficientBars
          bars={rationalBars}
          label={`Профиль коэффициентов a_0...a_${GF_TERM_COUNT - 1}`}
        />
        <div class="gf-table-wrap">
          <table class="gf-table" id="gf-sequence-table">
            <thead>
              <tr>
                <th scope="col">n</th>
                <th scope="col">a<sub>n</sub></th>
                <th scope="col">S<sub>n</sub> = Σa<sub>j</sub></th>
              </tr>
            </thead>
            <tbody>
              {#each sequenceRows as row (row.n)}
                <tr>
                  <th scope="row">{row.n}</th>
                  <td class={row.value < 0n ? "is-neg" : ""}>{formatCount(row.value)}</td>
                  <td>{formatCount(row.partial)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  {:else}
    <div
      class="gf-layout gf-families"
      role="tabpanel"
      id="panel-gf-families"
      aria-labelledby="tab-gf-mode-families"
    >
      <Panel class="gf-panel gf-family-panel" help={centralHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Нерациональный пример</div>
            <h2>Центральные биномиальные коэффициенты</h2>
          </div>
        </div>
        <div class="gf-formula-box">
          <Formula tex={String.raw`A(x) = \sum_{n \ge 0} \binom{2n}{n} x^n = \dfrac{1}{\sqrt{1 - 4x}}`} display />
        </div>
        <p class="gf-note">
          Производящая функция алгебраическая, а не рациональная: отношение a<sub>n</sub>/a<sub>n−1</sub> = (4n−2)/n
          не постоянно. Коэффициенты считаются двумя способами: произведением и формулой C(2n, n).
        </p>
        <div class={`status ${centralAnalysis.consistent ? "ok" : "bad"} gf-status`} id="gf-central-status" role="status" aria-live="polite">
          {centralAnalysis.consistent
            ? "Оба способа дали одинаковые 12 коэффициентов: a_n = C(2n, n)."
            : `Расхождение на n = ${centralAnalysis.firstMismatch ?? "?"}.`}
        </div>
        <CoefficientBars bars={centralBars} label="Профиль центральных биномиальных коэффициентов" />
        <div class="gf-table-wrap">
          <table class="gf-table" id="gf-central-table">
            <thead>
              <tr>
                <th scope="col">n</th>
                <th scope="col">a<sub>n</sub> = C(2n,n)</th>
                <th scope="col">S<sub>n</sub></th>
                <th scope="col">a<sub>n</sub>/a<sub>n−1</sub></th>
              </tr>
            </thead>
            <tbody>
              {#each centralRows as row (row.n)}
                <tr>
                  <th scope="row">{row.n}</th>
                  <td>{formatCount(row.value)}</td>
                  <td>{formatCount(row.sum)}</td>
                  <td>{row.ratio}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel class="gf-panel gf-family-panel" help={coinsHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Комбинаторный счёт</div>
            <h2>Разбиения монетами</h2>
          </div>
        </div>
        <div class="gf-formula-box">
          <Formula tex={coinGfTex} display />
        </div>
        <p class="gf-note">
          Монета номинала w даёт множитель 1/(1 − x<sup>w</sup>); коэффициент a<sub>n</sub> — число неупорядоченных
          способов набрать сумму n. Кнопки ниже включают и выключают номиналы.
        </p>
        <div class="gf-coin-row" role="group" aria-label="Номиналы монет">
          {#each COIN_WEIGHT_OPTIONS as weight (weight)}
            <button
              type="button"
              class={`gf-coin${coinWeights.includes(weight) ? " is-on" : ""}`}
              aria-pressed={coinWeights.includes(weight)}
              aria-label={`Монета ${weight}`}
              onclick={() => toggleCoin(weight)}
            >
              {weight}
            </button>
          {/each}
        </div>
        <p class="gf-note">
          {coinWeights.length
            ? `Выбраны номиналы: ${coinWeights.join(", ")}.`
            : "Номиналы не выбраны: остаётся только пустой набор, A(x) = 1."}
        </p>
        <div class={`status ${coinAnalysis.consistent ? "ok" : "bad"} gf-status`} id="gf-coins-status" role="status" aria-live="polite">
          {coinStatus}
        </div>
        <CoefficientBars bars={coinBars} label={`Профиль числа разбиений сумм 0...${COIN_TERM_COUNT - 1}`} />
        <div class="gf-table-wrap">
          <table class="gf-table" id="gf-coins-table">
            <thead>
              <tr>
                <th scope="col">n</th>
                <th scope="col">a<sub>n</sub></th>
                <th scope="col">S<sub>n</sub></th>
              </tr>
            </thead>
            <tbody>
              {#each coinRows as row (row.n)}
                <tr>
                  <th scope="row">{row.n}</th>
                  <td>{formatCount(row.value)}</td>
                  <td>{formatCount(row.sum)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  {/if}
</div>

<ChallengeCard
  title="Коэффициент производящей функции"
  prompt={String.raw`Разложите функцию $\dfrac{1}{(1-x)^3}$ в степенной ряд. Чему равен коэффициент при $x^5$?`}
  formulas={[String.raw`A(x) = \dfrac{1}{(1-x)^3}`, String.raw`[x^5]\,A(x) = ?`]}
  inputLabel="Коэффициент при $x^5$"
  placeholder="число"
  accepted={["21", "двадцать один"]}
  hint={String.raw`$\frac{1}{(1-x)^3} = \sum_{n\ge 0} \binom{n+2}{2} x^n$. Подставьте $n = 5$.`}
  explanation={String.raw`Из разложения $(1-x)^{-3} = \sum_{n\ge 0} \binom{n+2}{2} x^n$ при $n=5$ получаем $\binom{7}{2} = 21$.`}
  applyLabel="Показать разложение на стенде"
  onApply={applyChallengeScenario}
/>

<style>
  .gf-app {
    display: grid;
    gap: 16px;
  }

  .gf-tabs {
    display: flex;
    min-width: 0;
  }

  .gf-layout {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
    gap: 16px;
    align-items: start;
    min-width: 0;
  }

  .gf-layout > :global(.panel) {
    min-width: 0;
  }

  .gf-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 12px 20px;
  }

  .gf-toolbar :global(.preset-picker) {
    min-width: 220px;
  }

  .gf-order {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .gf-note {
    margin: 10px 0;
    color: var(--muted);
    font-size: 13px;
    line-height: 1.45;
  }

  .gf-formula-stack {
    display: grid;
    gap: 8px;
    margin-top: 12px;
  }

  .gf-formula-box {
    min-width: 0;
    padding: 11px 13px;
    border: 1px solid var(--line);
    border-radius: 2px;
    background: var(--surface);
    overflow-x: auto;
  }

  .gf-status {
    margin-top: 10px;
  }

  .gf-editor {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    margin-top: 14px;
  }

  .gf-editor-group {
    min-width: 0;
  }

  .gf-editor h3 {
    margin: 0 0 3px;
    font-size: 15px;
  }

  .gf-editor .hint {
    margin: 0 0 8px;
  }

  .gf-fields {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .gf-field {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: var(--muted);
    font-family: var(--mono);
    font-size: 12.5px;
  }

  .gf-field input {
    width: 60px;
    min-height: 32px;
    padding: 4px 6px;
    border: 1px solid var(--line);
    border-radius: 2px;
    background: var(--surface);
    color: var(--ink);
    font-family: var(--mono);
    font-size: 13px;
    font-weight: 650;
    text-align: right;
  }

  .gf-field input:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
    box-shadow: 0 0 0 4px var(--acid);
  }

  .gf-field input[aria-invalid="true"] {
    border-color: var(--red);
  }

  .gf-metrics {
    margin-top: 14px;
  }

  .gf-pill {
    padding: 4px 8px;
    border: 1px solid var(--line);
    border-radius: 2px;
    background: var(--surface);
    color: var(--muted);
    font-family: var(--mono);
    font-size: 12.5px;
    white-space: nowrap;
  }

  .gf-table-wrap {
    margin-top: 10px;
    overflow-x: auto;
    border: 1px solid var(--line);
    border-radius: 2px;
    background: var(--surface);
  }

  .gf-table {
    width: 100%;
    border-collapse: collapse;
    font-family: var(--mono);
    font-size: 12.5px;
  }

  .gf-table th,
  .gf-table td {
    padding: 5px 9px;
    border-bottom: 1px solid var(--line-soft);
    text-align: right;
    white-space: nowrap;
  }

  .gf-table th:first-child,
  .gf-table td:first-child {
    text-align: left;
  }

  .gf-table thead th {
    border-bottom: 1px solid var(--ink);
    color: var(--muted);
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.04em;
  }

  .gf-table tbody tr:last-child th,
  .gf-table tbody tr:last-child td {
    border-bottom: 0;
  }

  .gf-table tbody tr:hover {
    background: color-mix(in srgb, var(--accent) 8%, transparent);
  }

  .gf-table td.is-neg {
    color: var(--red);
  }

  .gf-coin-row {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
    margin: 10px 0 2px;
  }

  .gf-coin {
    min-width: 38px;
    height: 34px;
    padding: 0 10px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--surface);
    color: var(--ink);
    font-family: var(--mono);
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  .gf-coin:hover {
    border-color: var(--ink);
    background: var(--acid);
    color: #101216;
  }

  .gf-coin.is-on {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--surface);
  }

  .gf-coin:focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
    box-shadow: 0 0 0 4px var(--acid);
  }

  .gf-families {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }

  @media (max-width: 900px) {
    .gf-layout,
    .gf-families {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 620px) {
    .gf-editor {
      grid-template-columns: 1fr;
    }

    .gf-formula-box {
      padding: 9px 10px;
    }

    .gf-toolbar :global(.preset-picker) {
      min-width: 0;
      width: 100%;
    }
  }
</style>
