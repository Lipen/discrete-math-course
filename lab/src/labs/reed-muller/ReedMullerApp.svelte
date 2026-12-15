<script>
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import {
    affineCoeffsFromRm,
    basisRows,
    codeword,
    correctable,
    decode,
    expressionTex,
    formulaTex,
    inputLabel,
    monomials,
    PRESETS,
    presetById,
    rmCodeword,
    rmExpressionTex,
    rmParameters,
    sameCoefficients,
    wordWeight,
  } from "./model";

  let m = $state(3);
  let presetId = $state("book");
  let coeffs = $state([1, 1, 0, 0]);
  let errors = $state([4]);
  let explorerM = $state(3);
  let explorerR = $state(2);
  let explorerCoeffs = $state([0, 0, 0, 0, 1, 0, 0]);

  const mOptions = [2, 3, 4, 5, 6].map((value) => ({ id: String(value), label: String(value) }));
  const explorerMOptions = [2, 3, 4, 5].map((value) => ({ id: String(value), label: String(value) }));
  const explorerROptions = $derived(Array.from({ length: explorerM + 1 }, (_, value) => ({ id: String(value), label: String(value) })));

  const errorSet = $derived(new Set(errors));
  const sent = $derived(codeword(m, coeffs));
  const received = $derived(sent.map((bit, index) => (errorSet.has(index) ? bit ^ 1 : bit)));
  const decoded = $derived(decode(m, received, sent));
  const t = $derived(correctable(m));
  const errorCount = $derived(errors.length);
  const originalFormula = $derived(formulaTex(coeffs, m));
  const recoveredFormula = $derived(formulaTex(decoded.coeffs, m));
  const equal = $derived(sameCoefficients(decoded.coeffs, coeffs));
  const votesForDisplay = $derived([...decoded.votes.slice(1), decoded.votes[0]]);
  const generatorRows = $derived(basisRows(m, 1));
  const familyMonomials = $derived(monomials(explorerM, explorerR));
  const familyParams = $derived(rmParameters(explorerM, explorerR));
  const familyBasis = $derived(basisRows(explorerM, explorerR));
  const generalCodeword = $derived(rmCodeword(explorerM, explorerR, explorerCoeffs));
  const generalWeight = $derived(wordWeight(generalCodeword));
  const generalFormula = $derived(`f(x) = ${rmExpressionTex(explorerM, explorerR, explorerCoeffs)}`);
  const denseWord = $derived(m >= 6);
  const presetDescription = $derived(
    presetById(presetId)?.description ?? "Своя аффинная функция; ошибки включаются кликом по принятому слову.",
  );

  function setM(value) {
    const next = Number(value);
    m = next;
    coeffs = Array.from({ length: next + 1 }, (_, index) => (index === 1 ? 1 : 0));
    errors = [];
    presetId = "custom";
  }

  function choosePreset(id) {
    const preset = presetById(id);
    if (!preset) {
      presetId = "custom";
      return;
    }
    presetId = id;
    m = preset.m;
    coeffs = preset.coeffs.slice();
    errors = preset.errors.slice();
  }

  function toggleCoeff(index) {
    coeffs = coeffs.map((bit, position) => (position === index ? bit ^ 1 : bit));
    errors = [];
    presetId = "custom";
  }

  function randomFunction() {
    coeffs = Array.from({ length: m + 1 }, () => Math.floor(Math.random() * 2));
    errors = [];
    presetId = "custom";
  }

  function toggleError(index) {
    errors = errorSet.has(index)
      ? errors.filter((item) => item !== index)
      : [...errors, index].sort((a, b) => a - b);
  }

  function randomError() {
    const index = Math.floor(Math.random() * sent.length);
    toggleError(index);
  }

  function randomWithinT() {
    if (t === 0) {
      errors = [];
      return;
    }
    const count = Math.floor(Math.random() * (t + 1));
    const indices = sent.map((_, index) => index);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    errors = indices.slice(0, count).sort((a, b) => a - b);
  }

  function votePercent(vote) {
    return vote.votes.length ? Math.round((vote.ones / vote.votes.length) * 100) : 0;
  }

  function setExplorer(nextM, nextR) {
    const previous = monomials(explorerM, explorerR);
    const saved = new Map(previous.map((monomial, index) => [monomial.mask, explorerCoeffs[index] ?? 0]));
    explorerM = nextM;
    explorerR = nextR;
    explorerCoeffs = monomials(explorerM, explorerR).map((monomial) => saved.get(monomial.mask) ?? 0);
  }

  function toggleExplorerCoeff(index) {
    explorerCoeffs = explorerCoeffs.map((bit, position) => (position === index ? bit ^ 1 : bit));
  }

  function randomExplorer() {
    explorerCoeffs = familyMonomials.map(() => Math.floor(Math.random() * 2));
  }

  function clearExplorer() {
    explorerCoeffs = familyMonomials.map(() => 0);
  }

  function loadExplorerIntoDecoder() {
    const nextCoeffs = affineCoeffsFromRm(explorerM, explorerR, explorerCoeffs);
    if (!nextCoeffs) return;
    m = explorerM;
    coeffs = nextCoeffs;
    errors = [];
    presetId = "custom";
  }
</script>

<div class="rm-app">
  <Panel class="rm-main-panel">
    <div class="controls rm-controls">
      <div class="control-group">
        <span class="control-label">Переменные m</span>
        <Segmented options={mOptions} value={String(m)} onChange={setM} label="Число переменных" />
      </div>
      <div class="control-group rm-preset-control">
        <span class="control-label">Аффинная функция</span>
        <select value={presetId} onchange={(event) => choosePreset(event.currentTarget.value)} aria-label="Функция">
          {#each PRESETS as preset}
            <option value={preset.id}>{preset.label}</option>
          {/each}
          <option value="custom">своя функция</option>
        </select>
      </div>
      <div class="btn-row rm-actions">
        <button type="button" onclick={randomFunction}>Случайная функция</button>
        <button type="button" onclick={randomError}>Случайная ошибка</button>
        <button type="button" onclick={randomWithinT} title="Случайное число ошибок от 0 до t">Ошибок ≤ t</button>
        <button type="button" onclick={() => (errors = [])}>Сбросить ошибки</button>
      </div>
    </div>
    <p class="rm-preset-desc">{presetDescription}</p>

    <div class="rm-params">
      <div class="rm-metric"><span>n</span><b>{1 << m}</b><small>длина слова</small></div>
      <div class="rm-metric"><span>k</span><b>{m + 1}</b><small>бит данных</small></div>
      <div class="rm-metric"><span>d</span><b>{decoded.distance}</b><small>расстояние</small></div>
      <div class="rm-metric"><span>t</span><b>{t}</b><small>исправляемых ошибок</small></div>
      <div class="rm-metric"><span>R</span><b>{((m + 1) / (1 << m)).toFixed(2)}</b><small>скорость</small></div>
      <div class="rm-metric"><span>err</span><b class:is-bad={errorCount > t}>{errorCount}</b><small>в канале</small></div>
    </div>

    <div class="rm-work">
      <Panel class="rm-word-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Кодер и канал</div>
            <h2>Таблица истинности</h2>
          </div>
          <span class="rm-legend"><i></i> перевёрнутый бит</span>
        </div>
        <div class="rm-formulas">
          <div class="rm-formula"><span>Исходная</span><Formula tex={originalFormula} /></div>
          <div class="rm-formula"><span>Декодер</span><Formula tex={recoveredFormula} /></div>
        </div>
        <div class="rm-word-scroll">
          <div class="rm-word-row">
            <span class="rm-row-label"><Formula tex="c" /></span>
            <div class="rm-cells" class:is-dense={denseWord}>
              {#each sent as bit, index}
                <div class="rm-cell rm-sent">
                  <span class="rm-x">{inputLabel(m, index)}</span>
                  <span class="rm-bit">{bit}</span>
                </div>
              {/each}
            </div>
          </div>
          <div class="rm-word-row">
            <span class="rm-row-label"><Formula tex="r" /></span>
            <div class="rm-cells" class:is-dense={denseWord}>
              {#each received as bit, index}
                {@const bad = errorSet.has(index)}
                <button
                  type="button"
                  class="rm-cell rm-received"
                  class:is-error={bad}
                  aria-pressed={bad}
                  aria-label={`x=${inputLabel(m, index)}, принятый бит ${bit}${bad ? ", ошибка" : ""}, переключить`}
                  title={`x=${inputLabel(m, index)}: ${bad ? "убрать ошибку" : "перевернуть бит"}`}
                  onclick={() => toggleError(index)}
                >
                  <span class="rm-x">{inputLabel(m, index)}</span>
                  <span class="rm-bit">{bit}</span>
                </button>
              {/each}
            </div>
          </div>
          <div class="rm-word-row">
            <span class="rm-row-label"><Formula tex={"\\hat c"} /></span>
            <div class="rm-cells" class:is-dense={denseWord}>
              {#each decoded.codeword as bit, index}
                <div class="rm-cell rm-decoded"><span class="rm-x">{inputLabel(m, index)}</span><span class="rm-bit">{bit}</span></div>
              {/each}
            </div>
          </div>
        </div>
        <p class="rm-note">Нажмите на бит в строке r, чтобы перевернуть его в канале. Строка c' - слово, восстановленное декодером.</p>
      </Panel>

      <Panel class="rm-votes-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Декодер</div>
            <h2>Голоса за коэффициенты</h2>
          </div>
        </div>
        <div class:rm-tie={decoded.tie}>
          {#each votesForDisplay as vote}
            <section class="rm-coeff" class:is-tie={vote.tie}>
              <div class="rm-coeff-head">
                <span class="rm-coeff-name"><Formula tex={vote.tex} /></span>
                <span class="rm-coeff-value">→ {vote.value}</span>
                <span class="rm-coeff-counts">{vote.ones} : {vote.zeros}</span>
              </div>
              <div class="rm-vote-track" aria-hidden="true">
                <span class="rm-vote-zero" style={`width: ${100 - votePercent(vote)}%`}></span>
                <span class="rm-vote-one" style={`width: ${votePercent(vote)}%`}></span>
              </div>
              <div class="rm-vote-chips">
                {#each vote.votes as item}
                  <span class:is-one={item.vote === 1} class:is-zero={item.vote === 0} class="rm-vote" title={item.title}>{item.vote}</span>
                {/each}
              </div>
            </section>
          {/each}
        </div>
        <div class={`rm-verdict ${decoded.tie ? "warn" : errorCount <= t ? "ok" : "warn"}`} role="status">
          {#if decoded.tie}
            Ничья в голосовании: декодер не может однозначно выбрать коэффициент.
          {:else if errorCount <= t}
            Ошибок {errorCount} ≤ t = {t}: большинство голосов восстанавливает коэффициенты.
          {:else}
            Ошибок {errorCount} > t = {t}: гарантии нет, декодер может ошибиться.
          {/if}
          {#if !decoded.tie && !equal} Восстановленная функция отличается от исходной.{/if}
          {#if !decoded.tie && errorCount > t && equal} В этом случае декодер всё же угадал слово.{/if}
        </div>
        <p class="rm-note">Для a_i голосуют пары входов, различающихся только координатой i. Для a_0 голосуют все входы после вычитания восстановленной линейной части.</p>
      </Panel>
    </div>
  </Panel>

  <Panel class="rm-basis-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Порождающая матрица</div>
        <h2>Базис RM(1, {m})</h2>
      </div>
    </div>
    <div class="rm-basis-list">
      {#each generatorRows as row, index}
        <div class="rm-basis-row" class:is-on={coeffs[index] === 1}>
          <span class="rm-basis-coef">{coeffs[index]}</span>
          <span class="rm-basis-label"><Formula tex={row.tex} /></span>
          <span class="rm-basis-word">{row.bits.join("")}</span>
          <span class="rm-basis-weight">w={row.weight}</span>
        </div>
      {/each}
    </div>
    <p class="rm-note">Строка с единичным коэффициентом входит в XOR-сумму; выбранные строки складываются в кодовое слово c. Вес строки — число единиц: у константы он равен n, у переменных n/2.</p>
  </Panel>

  <Panel class="rm-family-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Семейство кодов</div>
        <h2>RM(r, m): параметры и конструктор слова</h2>
      </div>
    </div>
    <div class="controls rm-family-controls">
      <div class="control-group">
        <span class="control-label">m</span>
        <Segmented
          options={explorerMOptions}
          value={String(explorerM)}
          onChange={(value) => {
            const nextM = Number(value);
            setExplorer(nextM, Math.min(explorerR, nextM));
          }}
          label="Число переменных семейства"
        />
      </div>
      <div class="control-group">
        <span class="control-label">Порядок r</span>
        <Segmented
          options={explorerROptions}
          value={String(explorerR)}
          onChange={(value) => setExplorer(explorerM, Number(value))}
          label="Порядок кода"
        />
      </div>
    </div>
    <div class="rm-params">
      <div class="rm-metric"><span>n</span><b>{familyParams.n}</b><small>длина</small></div>
      <div class="rm-metric"><span>k</span><b>{familyParams.k}</b><small>размерность</small></div>
      <div class="rm-metric"><span>d</span><b>{familyParams.d}</b><small>расстояние</small></div>
      <div class="rm-metric"><span>t</span><b>{familyParams.t}</b><small>исправление</small></div>
      <div class="rm-metric"><span>R</span><b>{familyParams.rate.toFixed(2)}</b><small>скорость</small></div>
    </div>
    <p class="rm-note">
      {#if explorerR === 0}
        RM(0, {explorerM}) состоит из двух слов: нулевого и единичного; это код повторения с расстоянием {familyParams.n}.
      {:else if explorerR === 1}
        RM(1, {explorerM}) - аффинные функции; именно его разбирает декодер выше.
      {:else if explorerR === explorerM}
        RM({explorerM}, {explorerM}) содержит все булевы функции от {explorerM} переменных; расстояние равно 1.
      {:else}
        RM({explorerR}, {explorerM}) строится из мономов степени не выше {explorerR}; расстояние равно 2^(m - r) = {familyParams.d}.
      {/if}
    </p>
    <div class="rm-monomials" aria-label="Коэффициенты при мономах">
      {#each familyMonomials as monomial, index}
        <button
          type="button"
          class="rm-monomial"
          class:is-on={explorerCoeffs[index] === 1}
          aria-pressed={explorerCoeffs[index] === 1}
          aria-label={`Коэффициент при ${monomial.tex}: ${explorerCoeffs[index] ?? 0}`}
          title={`Коэффициент при ${monomial.tex}, вес монома ${monomial.weight}`}
          onclick={() => toggleExplorerCoeff(index)}
        >
          <Formula tex={monomial.tex} />
          <span class="rm-monomial-coef">{explorerCoeffs[index] ?? 0}</span>
        </button>
      {/each}
    </div>
    <div class="btn-row rm-actions rm-gen-actions">
      <button type="button" onclick={randomExplorer}>Случайные коэффициенты</button>
      <button type="button" onclick={clearExplorer}>Очистить</button>
      {#if explorerR <= 1}
        <button type="button" class="rm-load-decoder" onclick={loadExplorerIntoDecoder}>Загрузить в декодер RM(1, {explorerM})</button>
      {/if}
    </div>
    <p class="rm-note rm-link-note">
      {#if explorerR <= 1}
        Слово RM({explorerR}, {explorerM}) совпадает с кодовым словом аффинной функции в декодере выше: кнопка переносит выбранные коэффициенты в основную таблицу.
      {:else}
        Декодер выше работает только для r = 1; для r = {explorerR} доступны кодер, таблица слова и проверка веса.
      {/if}
    </p>
    <div class="rm-gen-panel">
      <div class="rm-formula"><span>Кодовое слово</span><Formula tex={generalFormula} /></div>
      <div class="rm-gen-meta">
        <span>Вес слова <b>{generalWeight}</b></span>
        {#if generalWeight === 0}
          <span>нулевое слово</span>
        {:else if generalWeight === familyParams.d}
          <span class="rm-witness-ok">вес равен d = {familyParams.d}: граница достигнута</span>
        {:else}
          <span>d = {familyParams.d}, вес не меньше d</span>
        {/if}
      </div>
      <div class="rm-gen-cells-wrap">
        <div class="rm-gen-cells" class:is-dense={explorerM >= 5}>
          {#each generalCodeword as bit, index}
            <div class="rm-cell rm-gen-cell" class:is-one={bit === 1}>
              <span class="rm-x">{inputLabel(explorerM, index)}</span>
              <span class="rm-bit">{bit}</span>
            </div>
          {/each}
        </div>
      </div>
      <p class="rm-note">Коэффициенты выбираются кликом по мономальному базису; единичные строки базиса ниже складываются по XOR в это слово, а вес слова всегда не меньше d = {familyParams.d}.</p>
    </div>
    <details class="rm-basis-details">
      <summary>Базисные кодовые слова ({familyBasis.length}) и их веса</summary>
      <div class="rm-basis-list">
        {#each familyBasis as row, index}
          <div class="rm-basis-row" class:is-on={explorerCoeffs[index] === 1}>
            <span class="rm-basis-coef">{explorerCoeffs[index] ?? 0}</span>
            <span class="rm-basis-label"><Formula tex={row.tex} /></span>
            <span class="rm-basis-word">{row.bits.join("")}</span>
            <span class="rm-basis-weight">w={row.weight}</span>
          </div>
        {/each}
      </div>
    </details>
  </Panel>
</div>
