<script>
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import {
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
    rmParameters,
    sameCoefficients,
  } from "./model";

  let m = $state(3);
  let presetId = $state("book");
  let coeffs = $state([1, 1, 0, 0]);
  let errors = $state([4]);
  let explorerM = $state(3);
  let explorerR = $state(2);

  const mOptions = [2, 3, 4, 5].map((value) => ({ id: String(value), label: String(value) }));
  const explorerMOptions = [2, 3, 4].map((value) => ({ id: String(value), label: String(value) }));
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
            <div class="rm-cells">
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
            <div class="rm-cells">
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
            <div class="rm-cells">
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
        </div>
      {/each}
    </div>
    <p class="rm-note">Строка с единичным коэффициентом входит в XOR-сумму; выбранные строки складываются в кодовое слово c.</p>
  </Panel>

  <Panel class="rm-family-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Семейство кодов</div>
        <h2>RM(r, m): порядок и расстояние</h2>
      </div>
    </div>
    <div class="controls">
      <div class="control-group">
        <span class="control-label">m</span>
        <Segmented
          options={explorerMOptions}
          value={String(explorerM)}
          onChange={(value) => {
            explorerM = Number(value);
            explorerR = Math.min(explorerR, explorerM);
          }}
          label="Число переменных семейства"
        />
      </div>
      <div class="control-group">
        <span class="control-label">Порядок r</span>
        <Segmented options={explorerROptions} value={String(explorerR)} onChange={(value) => (explorerR = Number(value))} label="Порядок кода" />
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
    <div class="rm-monomials">
      {#each familyMonomials as monomial}
        <span class="rm-monomial"><Formula tex={monomial.tex} /></span>
      {/each}
    </div>
    <details class="rm-basis-details">
      <summary>Базисные кодовые слова ({familyBasis.length})</summary>
      <div class="rm-basis-list">
        {#each familyBasis as row}
          <div class="rm-basis-row">
            <span class="rm-basis-label"><Formula tex={row.tex} /></span>
            <span class="rm-basis-word">{row.bits.join("")}</span>
          </div>
        {/each}
      </div>
    </details>
  </Panel>
</div>
