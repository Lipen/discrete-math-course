<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import Tabs from "../shared/Tabs.svelte";
  import { initialTab, setTabHash } from "../shared/tabs";
  import {
    affineCoeffsFromRm,
    basisRows,
    binaryInnerProduct,
    codeword,
    correctable,
    decode,
    encodeRmMessage,
    expressionTex,
    EXTENDED_HAMMING_LABELS,
    EXTENDED_HAMMING_POSITION_ORDER,
    extendedHammingChecks,
    extendedHammingLinkTable,
    formulaTex,
    inputLabel,
    monomials,
    PRESETS,
    presetById,
    rm13ToExtendedHamming,
    rmDuality,
    rmExpressionTex,
    rmGenerator,
    rmParameters,
    sameCoefficients,
    weightDistributionRm,
    wordWeight,
  } from "./model";

  let m = $state(3);
  let activeTab = $state(initialTab(["decoder", "family"], "decoder"));
  const labTabs = [
    { id: "decoder", label: "Декодер RM(1,m)" },
    { id: "family", label: "Семейство RM(r,m)" },
  ];
  let presetId = $state("book");
  let basePresetId = $state("book");
  const presetPickerGroups = [
    {
      id: "affine",
      items: PRESETS.map((preset) => ({
        id: preset.id,
        label: preset.label,
        description: preset.description,
        preset,
        meta: [
          `m = ${preset.m}`,
          `n = ${2 ** preset.m}`,
          `ошибок: ${preset.errors.length}`,
          `t = ${correctable(preset.m)}`,
        ],
      })),
    },
  ];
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
  const generator = $derived(rmGenerator(explorerM, explorerR));
  const familyDuality = $derived(rmDuality(explorerM, explorerR));
  const familySpectrum = $derived(weightDistributionRm(explorerM, explorerR));
  const generalCodeword = $derived(encodeRmMessage(explorerM, explorerR, explorerCoeffs));
  const generalWeight = $derived(wordWeight(generalCodeword));
  const generalFormula = $derived(`f(x) = ${rmExpressionTex(explorerM, explorerR, explorerCoeffs)}`);
  const denseWord = $derived(m >= 6);
  const presetDescription = $derived(
    presetById(presetId)?.description ?? "Своя аффинная функция; ошибки включаются кликом по принятому слову.",
  );
  const familyOrder = $derived(generator.r);
  const familyLayerSumTex = $derived(
    generator.layers.length === 1
      ? `${familyParams.k}`
      : `${generator.layers.map((layer) => layer.count).join(" + ")} = ${familyParams.k}`,
  );
  const familyParamsTex = $derived(
    `n = 2^{${explorerM}} = ${familyParams.n},\\quad k = \\sum_{i=0}^{${familyOrder}}\\binom{${explorerM}}{i} = ${familyLayerSumTex},\\quad d = 2^{${explorerM}-${familyOrder}} = ${familyParams.d}`,
  );
  const familyWitness = $derived(
    generator.rows.find((row) => row.weight === familyParams.d) ?? generator.rows[0],
  );
  const maxBucketCount = $derived(
    Math.max(...familySpectrum.buckets.map((bucket) => bucket.count), 1),
  );
  const familyWeightTex = $derived.by(() => {
    if (!familySpectrum.exact || familySpectrum.buckets.length === 0) return "";
    const terms = familySpectrum.buckets.map((bucket) => {
      if (bucket.weight === 0) return bucket.count === 1 ? "1" : `${bucket.count}`;
      return `${bucket.count === 1 ? "" : `${bucket.count}`}z^{${bucket.weight}}`;
    });
    return `W_C(z) = ${terms.join(" + ")}`;
  });
  const familyRowsOrthogonal = $derived.by(() => {
    const rows = generator.rows;
    for (let i = 0; i < rows.length; i++) {
      for (let j = i; j < rows.length; j++) {
        if (binaryInnerProduct(rows[i].bits, rows[j].bits) !== 0) return false;
      }
    }
    return true;
  });
  const familyRowsEven = $derived(generator.rows.every((row) => row.weight % 2 === 0));
  const dualTex = $derived(
    familyDuality.dualOrder === null
      ? `RM(${familyOrder},${explorerM})^{\\perp} = \\{0\\},\\quad k^{\\perp} = 0`
      : `RM(${familyOrder},${explorerM})^{\\perp} = RM(${familyDuality.dualOrder},${explorerM}),\\quad k^{\\perp} = ${familyDuality.dualK}`,
  );
  const hammingRows = $derived(extendedHammingLinkTable());
  const hammingPreviewCoeffs = $derived(m === 3 ? coeffs : [1, 1, 0, 0]);
  const hammingPreviewWord = $derived(
    m === 3 ? sent : codeword(3, [1, 1, 0, 0]),
  );
  const hammingMappedWord = $derived(rm13ToExtendedHamming(hammingPreviewWord));
  const hammingChecks = $derived(extendedHammingChecks(hammingMappedWord));
  const hammingCheckItems = $derived(
    hammingChecks.map((bit, index) => ({
      tex: `${["s_1", "s_2", "s_4", "p_0"][index]} = ${bit}`,
      ok: bit === 0,
    })),
  );
  const hammingMappingText = $derived(
    EXTENDED_HAMMING_POSITION_ORDER.map(
      (position, cube) => `${inputLabel(3, cube)}→${EXTENDED_HAMMING_LABELS[position]}`,
    ).join(", "),
  );

  function bucketWidth(count) {
    return Math.max(2, Math.round((count / maxBucketCount) * 100));
  }

  function markCustom() {
    presetId = "custom";
  }

  function loadHammingRow(row) {
    m = 3;
    coeffs = row.coeffs.slice();
    errors = [];
    markCustom();
  }

  function setM(value) {
    const next = Number(value);
    m = next;
    coeffs = Array.from({ length: next + 1 }, (_, index) => (index === 1 ? 1 : 0));
    errors = [];
    markCustom();
  }

  function choosePreset(id) {
    const preset = presetById(id);
    if (!preset) {
      markCustom();
      return;
    }
    presetId = id;
    basePresetId = id;
    m = preset.m;
    coeffs = preset.coeffs.slice();
    errors = preset.errors.slice();
  }

  function resetPreset() {
    choosePreset(presetById(basePresetId) ? basePresetId : "book");
  }

  function randomFunction() {
    coeffs = Array.from({ length: m + 1 }, () => Math.floor(Math.random() * 2));
    errors = [];
    markCustom();
  }

  function toggleError(index) {
    errors = errorSet.has(index)
      ? errors.filter((item) => item !== index)
      : [...errors, index].sort((a, b) => a - b);
    markCustom();
  }

  function randomError() {
    const available = Array.from({ length: sent.length }, (_, index) => index).filter(
      (index) => !errorSet.has(index),
    );
    if (!available.length) return;
    const index = available[Math.floor(Math.random() * available.length)];
    errors = [...errors, index].sort((a, b) => a - b);
    markCustom();
  }

  function randomWithinT() {
    if (t === 0) {
      errors = [];
      markCustom();
      return;
    }
    const count = Math.floor(Math.random() * (t + 1));
    const indices = sent.map((_, index) => index);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    errors = indices.slice(0, count).sort((a, b) => a - b);
    markCustom();
  }

  function resetErrors() {
    errors = [];
    markCustom();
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
    markCustom();
    activeTab = "decoder";
    setTabHash("decoder");
  }

  function applyChallengeScenario() {
    activeTab = "family";
    setTabHash("family");
    setExplorer(4, 2);
    explorerCoeffs = monomials(4, 2).map(() => 0);
    if (typeof document !== "undefined") {
      document.getElementById("panel-rm-family")?.scrollIntoView({ block: "start" });
    }
  }
</script>

<div class="rm-app">
  <Tabs
    options={labTabs}
    value={activeTab}
    onChange={(id) => (activeTab = id)}
    label="Разделы лаборатории"
    group="rm"
  />
  {#if activeTab === "decoder"}
  <div class="tab-panel rm-tab-panel" role="tabpanel" id="panel-rm-decoder" aria-labelledby="tab-rm-decoder">
  <Panel class="rm-main-panel">
    <div class="controls rm-controls">
      <div class="control-group">
        <span class="control-label">Переменные m</span>
        <Segmented options={mOptions} value={String(m)} onChange={setM} label="Число переменных" />
      </div>
      <PresetPicker
        mode="cards"
        label="Аффинная функция"
        className="control-group rm-preset-control"
        value={presetId}
        groups={presetPickerGroups}
        customLabel="Своя функция"
        modalEyebrow="примеры"
        modalTitle="Выбрать пример RM(1,m)"
        modalDescription="Готовые аффинные функции с разным числом переменных и ошибками."
        footerNote="Выбор примера заменит текущую функцию и ошибки."
        customFooterNote="Сейчас задана своя функция; выбор примера заменит её."
        onChoose={choosePreset}
        onReset={resetPreset}
      >
        {#snippet preview(item)}
          <span class="rm-preset-preview">
            <Formula tex={formulaTex(item.preset.coeffs, item.preset.m)} />
          </span>
        {/snippet}
      </PresetPicker>
      <div class="btn-row rm-actions">
        <button type="button" onclick={randomFunction}>Случайная функция</button>
        <button type="button" onclick={randomError}>Случайная ошибка</button>
        <button type="button" onclick={randomWithinT} title="Случайное число ошибок от 0 до t">Ошибок ≤ t</button>
        <button type="button" onclick={resetErrors}>Сбросить ошибки</button>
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
        <p class="rm-note">Для <Formula tex="a_i" /> голосуют пары входов, различающихся только координатой <Formula tex="i" />. Для <Formula tex="a_0" /> голосуют все входы после вычитания восстановленной линейной части.</p>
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
  </div>
  {/if}

  {#if activeTab === "family"}
  <div class="tab-panel rm-tab-panel" role="tabpanel" id="panel-rm-family" aria-labelledby="tab-rm-family">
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
    <div class="rm-formula rm-param-formula">
      <span>Параметры</span>
      <Formula tex={familyParamsTex} />
    </div>
    <p class="rm-note">
      {#if explorerR === 0}
        RM(0, {explorerM}) состоит из двух слов: нулевого и единичного; это код повторения с расстоянием {familyParams.n}.
      {:else if explorerR === 1}
        RM(1, {explorerM}) - аффинные функции; именно его разбирает декодер выше.
      {:else if explorerR === explorerM}
        RM({explorerM}, {explorerM}) содержит все булевы функции от {explorerM} переменных; расстояние равно 1.
      {:else}
        <Formula tex={`\\mathrm{RM}(${explorerR},${explorerM})`} /> строится из мономов степени не выше {explorerR}; расстояние равно <Formula tex={`2^{${explorerM}-${explorerR}} = ${familyParams.d}`} />.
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

    <div class="rm-g-panel">
      <div class="rm-g-head">
        <h3>Порождающая матрица G</h3>
        <span class="rm-g-dims">{generator.k} × {generator.n} · слои <Formula tex={`G_0 \\ldots G_${familyOrder}`} /></span>
      </div>
      <div class="rm-msg-strip">
        <span class="rm-msg-label"><Formula tex="m" /> =</span>
        <div class="rm-msg-bits" role="group" aria-label="Биты сообщения m">
          {#each generator.rows as row, index}
            <button
              type="button"
              class="rm-msg-bit"
              class:active={explorerCoeffs[index] === 1}
              aria-pressed={explorerCoeffs[index] === 1}
              aria-label={`Бит сообщения ${index + 1} при ${row.tex}: ${explorerCoeffs[index] ?? 0}, переключить`}
              title={`m_${index + 1} · ${row.tex}`}
              onclick={() => toggleExplorerCoeff(index)}
            >{explorerCoeffs[index] ?? 0}</button>
          {/each}
        </div>
        <span class="rm-msg-arrow" aria-hidden="true">× G → c</span>
      </div>
      <div class="rm-g-scroll">
        <table class="rm-g-matrix" class:is-dense={explorerM >= 5}>
          <tbody>
            {#each generator.layers as layer}
              <tr class="rm-g-layer">
                <th colspan="4">
                  <span class="rm-g-layer-name"><Formula tex={`G_{${layer.degree}}`} /></span>
                  <span class="rm-g-layer-meta">строк: {layer.count} · C({explorerM},{layer.degree}) · вес каждой строки {1 << (explorerM - layer.degree)}</span>
                </th>
              </tr>
              {#each layer.rows as row, rowIndex}
                {@const index = layer.offset + rowIndex}
                <tr class="rm-g-row" class:is-on={explorerCoeffs[index] === 1}>
                  <td class="rm-g-coef">
                    <button
                      type="button"
                      class="rm-g-bit-btn"
                      class:active={explorerCoeffs[index] === 1}
                      aria-pressed={explorerCoeffs[index] === 1}
                      aria-label={`Коэффициент при ${row.tex}: ${explorerCoeffs[index] ?? 0}, переключить`}
                      onclick={() => toggleExplorerCoeff(index)}
                    >{explorerCoeffs[index] ?? 0}</button>
                  </td>
                  <td class="rm-g-monomial"><Formula tex={row.tex} /></td>
                  <td class="rm-g-bits">
                    {#each row.bits as bit}
                      <span class="rm-g-bit" class:is-one={bit === 1}>{bit}</span>
                    {/each}
                  </td>
                  <td class="rm-g-weight">w={row.weight}</td>
                </tr>
              {/each}
            {/each}
          </tbody>
        </table>
      </div>
      <p class="rm-note">Строки <Formula tex="G" /> — таблицы истинности мономов, разложенные по степеням: слой <Formula tex="G_i" /> собирает все <Formula tex={"\\binom{m}{i}"} /> мономов степени <Formula tex="i" />. Кодирование сообщения: <Formula tex="c = mG" />, то есть XOR строк с <Formula tex="m_j = 1" />. Биты <Formula tex="m_j" /> переключаются в матрице, в базисе мономов выше или прямо в строке <Formula tex="G" />.</p>
    </div>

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
      <p class="rm-note">Коэффициенты выбираются кликом по мономальному базису; единичные строки G складываются по XOR в это слово, а вес слова всегда не меньше d = {familyParams.d}.</p>
    </div>
  </Panel>

  <Panel class="rm-spectrum-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Расстояние и спектр</div>
        <h2>Вес и двойственность RM({familyOrder}, {explorerM})</h2>
      </div>
      <span class="rm-legend">{familySpectrum.exact ? "точный спектр" : "оценка"}</span>
    </div>
    <div class="rm-spec-grid">
      <section class="rm-spec-col">
        <h3>Вес и минимальное расстояние</h3>
        <div class="rm-formula">
          <span>Граница</span>
          <Formula tex={`d = 2^{${explorerM}-${familyOrder}} = ${familyParams.d}`} />
        </div>
        <p class="rm-note rm-proof-note">
          Почему меньше нельзя: разложение <Formula tex={"f = h \\oplus x_m g"} /> с <Formula tex={`\\deg h \\le ${familyOrder}`} /> и <Formula tex={`\\deg g \\le ${familyOrder} - 1`} /> сводит оценку к индукции по <Formula tex="m" /> и <Formula tex="r" />; ненулевая функция даёт не меньше <Formula tex={`2^{${explorerM}-${familyOrder}}`} /> единиц. Моном <Formula tex={familyWitness.tex} /> имеет вес {familyWitness.weight} = d, поэтому минимум достигается.
        </p>
        <div class="rm-witness">
          <span>Свидетель веса d:</span>
          <Formula tex={familyWitness.tex} />
          <span class="rm-witness-word">{familyWitness.bits.join("")}</span>
          <span>w={familyWitness.weight}</span>
        </div>
        {#if familySpectrum.exact && familyWeightTex && familySpectrum.buckets.length <= 12}
          <div class="rm-formula rm-spectrum-formula"><span>Весовая функция</span><Formula tex={familyWeightTex} display /></div>
        {/if}
        {#if familySpectrum.exact}
          <div class="rm-weight-buckets" aria-label="Распределение весов кодовых слов">
            {#each familySpectrum.buckets as bucket}
              <div class="rm-weight-bucket" class:is-current={generalWeight === bucket.weight}>
                <span class="rm-weight-label">wt {bucket.weight}</span>
                <b class="rm-weight-count">{bucket.count}</b>
                <span class="rm-weight-bar" aria-hidden="true"><i style={`width: ${bucketWidth(bucket.count)}%`}></i></span>
              </div>
            {/each}
          </div>
          <p class="rm-note">Выбранное слово имеет вес <b>{generalWeight}</b>; ячейка с этим весом выделена. Всего слов {familySpectrum.total}; минимальный ненулевой вес {familySpectrum.minWeight} достигается {familySpectrum.minCount} раз.</p>
          {#if familySpectrum.method === "macwilliams"}
            <p class="rm-note">Перебор <Formula tex={`2^{${familyParams.k}}`} /> слов не нужен: спектр получен преобразованием Мак-Вильямса из двойственного кода <Formula tex={`\\mathrm{RM}(${familyDuality.dualOrder}, ${explorerM})`} />.</p>
          {:else if familySpectrum.method === "enumerated"}
            <p class="rm-note">Спектр получен перебором всех <Formula tex={`2^{${familyParams.k}}`} /> кодовых слов.</p>
          {/if}
        {:else}
          <div class="rm-verdict warn">Для RM({familyOrder}, {explorerM}) полный спектр не перечисляется: k = {familyParams.k}, но минимальный вес всё равно d = {familyParams.d}.</div>
        {/if}
      </section>
      <section class="rm-spec-col">
        <h3>Ортогональность и двойственность</h3>
        <div class="rm-formula"><span>Двойственный код</span><Formula tex={dualTex} display /></div>
        <div class="rm-dual-badges">
          <span class="rm-badge" class:is-on={familyRowsOrthogonal}>G Gᵀ ≡ 0: {familyRowsOrthogonal ? "да" : "нет"}</span>
          <span class="rm-badge" class:is-on={familyDuality.selfOrthogonal}>C ⊆ C⊥: {familyDuality.selfOrthogonal ? "да" : "нет"}</span>
          <span class="rm-badge" class:is-on={familyDuality.selfDual}>C = C⊥: {familyDuality.selfDual ? "да" : "нет"}</span>
          <span class="rm-badge" class:is-on={familyRowsEven}>все веса чётны: {familyRowsEven ? "да" : "нет"}</span>
        </div>
        {#if familyDuality.dualOrder === null}
          <p class="rm-note rm-proof-note">
            <Formula tex={`\\mathrm{RM}(${explorerM}, ${explorerM})`} /> — всё пространство <Formula tex={"\\{0, 1\\}^n"} />; его ортогональное дополнение — нулевой код, поэтому <Formula tex={`k + k^{\\perp} = ${familyParams.k} + 0 = ${familyParams.n}`} />.
          </p>
        {:else}
          <p class="rm-note rm-proof-note">
            Произведение мономов степеней ≤ {familyOrder} и ≤ {familyDuality.dualOrder} имеет степень ≤ {explorerM - 1}, поэтому таблица произведения имеет чётный вес и скалярное произведение строк по <Formula tex={"\\mathrm{GF}(2)"} /> равно нулю. Размерности складываются: <Formula tex={`k + k^{\\perp} = ${familyParams.k} + ${familyDuality.dualK} = ${familyParams.n}`} />. Отсюда <Formula tex={"C \\subseteq C^\\perp"} /> при <Formula tex={"2r \\le m - 1"} /> и <Formula tex={"C = C^\\perp"} /> при <Formula tex={"m = 2r + 1"} />.
          </p>
        {/if}
        {#if familyDuality.selfDual}
          <p class="rm-verdict ok">RM({familyOrder}, {explorerM}) самодвойственен: C = C⊥ и k = n/2 = {familyParams.k}.</p>
        {:else if familyDuality.selfOrthogonal}
          <p class="rm-verdict">RM({familyOrder}, {explorerM}) самоортогонален: C ⊆ C⊥, но двойственный код RM({familyDuality.dualOrder}, {explorerM}) шире.</p>
        {:else}
          <p class="rm-note">Здесь 2r &gt; m − 1: строки G уже не ортогональны, и C не лежит в C⊥.</p>
        {/if}
      </section>
    </div>
  </Panel>
  </div>
  {/if}

  {#if activeTab === "decoder"}
  <details class="rm-hamming-details">
    <summary>Связь с Хэммингом: RM(1,3) — расширенный код (8,4,4)</summary>
  <Panel class="rm-hamming-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Совпадение с Хэммингом</div>
        <h2>RM(1, 3) — расширенный код Хэмминга (8, 4, 4)</h2>
      </div>
      <a class="rm-inline-link" href="hamming.html">Открыть лабораторию Хэмминга →</a>
    </div>
    <div class="rm-hm-summary">
      <div class="rm-hm-chain" aria-label="Связь кодов">
        <span class="rm-hm-pill">Хэмминг (7, 4, 3)</span>
        <span class="rm-hm-arrow" aria-hidden="true">+ p₀ →</span>
        <span class="rm-hm-pill is-accent">Расширенный (8, 4, 4)</span>
        <span class="rm-hm-eq">=</span>
        <span class="rm-hm-pill is-accent">RM(1, 3)</span>
      </div>
      <p class="rm-note">
        Оба кода линейны, имеют длину 8, размерность 4 и расстояние 4; перестановка координат переводит таблицы истинности аффинных функций в кодовые слова расширенного Хэмминга.
      </p>
    </div>
    <div class="rm-hm-preview">
      <div class="rm-hm-preview-head">
        <span class="rm-hm-preview-label">{m === 3 ? "Слово c из декодера" : `Пример RM(1,3), в декодере m = ${m}`}</span>
        <Formula tex={`f(x) = ${expressionTex(hammingPreviewCoeffs, 3)}`} />
      </div>
      <div class="rm-hm-word-wrap">
        <span class="rm-hm-word-label">RM(1,3)</span>
        <div class="rm-hm-word">
          {#each hammingPreviewWord as bit, index}
            <div class="rm-hm-cell" class:is-one={bit === 1}>
              <span class="rm-hm-coord">{inputLabel(3, index)}</span>
              <span class="rm-hm-bit">{bit}</span>
            </div>
          {/each}
        </div>
      </div>
      <div class="rm-hm-word-wrap">
        <span class="rm-hm-word-label">Хэмминг</span>
        <div class="rm-hm-word">
          {#each hammingMappedWord as bit, index}
            <div class="rm-hm-cell" class:is-one={bit === 1}>
              <span class="rm-hm-coord">{EXTENDED_HAMMING_LABELS[index]}</span>
              <span class="rm-hm-bit">{bit}</span>
            </div>
          {/each}
        </div>
      </div>
      <div class="rm-hm-checks">
        {#each hammingCheckItems as item}
          <span class="rm-check-chip" class:is-ok={item.ok}><Formula tex={item.tex} /></span>
        {/each}
        <span class="rm-hm-check-note">H hᵀ = 0: общая чётность и три проверки сходятся.</span>
      </div>
      <p class="rm-note">Порядок координат: {hammingMappingText}.</p>
    </div>
    <div class="rm-hm-table-scroll">
      <table class="rm-hm-table">
        <thead>
          <tr><th>Функция</th><th>RM(1,3)</th><th>Хэмминг</th><th>wt</th></tr>
        </thead>
        <tbody>
          {#each hammingRows as row}
            {@const selected = m === 3 && sameCoefficients(row.coeffs, coeffs)}
            <tr class:is-selected={selected}>
              <td>
                <button
                  type="button"
                  class="rm-hm-pick"
                  class:active={selected}
                  aria-pressed={selected}
                  title="Загрузить слово в декодер"
                  onclick={() => loadHammingRow(row)}
                ><Formula tex={row.tex} /></button>
              </td>
              <td class="rm-hm-bits">{row.rmWord.join("")}</td>
              <td class="rm-hm-bits">{row.hammingWord.join("")}</td>
              <td class="rm-hm-wt">{row.weight}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <p class="rm-note">Все 16 слов имеют веса 0, 4 и 8; клик по функции загружает её коэффициенты в декодер выше и сбрасывает ошибки. Самодвойственность RM(1,3): строки G веса 8 и 4 попарно ортогональны по GF(2), а размерности 4 + 4 = 8.</p>
  </Panel>
  </details>
  {/if}

  <ChallengeCard
    title="Размерность RM(2,4)"
    prompt="Код Рида–Маллера задан параметрами из записи ниже. Найдите его размерность k — число независимых мономов. Введите целое число."
    formulas={["\\mathrm{RM}(2,4)", "r = 2,\\quad m = 4"]}
    inputLabel="Размерность k"
    placeholder="число"
    accepted={["11", "одиннадцать"]}
    hint={"Размерность равна числу мономов степени не выше $r$. Посчитайте мономы степеней $0$, $1$ и $2$ для $m=4$."}
    explanation={"$k = 1 + 4 + 6 = 11$; длина $n = 2^4 = 16$, минимальное расстояние $d = 2^{4 - 2} = 4$. Многочлены степени $\\le 2$ дают 11 независимых таблиц истинности."}
    applyLabel="Показать RM(2,4) на стенде"
    onApply={applyChallengeScenario}
    help={{
      title: "Как устроена размерность RM(r,m)",
      summary: "Каждый моном степени не выше r задаёт одну координату базиса кода.",
      details: [
        "Число мономов степени i от m переменных равно C(m, i); степени суммируются от 0 до r.",
        "Для RM(2,4): 1 константа, 4 линейных и 6 квадратичных мономов.",
        "Кнопка «Показать RM(2,4) на стенде» переключит вкладку семейства, выставит m = 4, r = 2 и покажет параметры и спектр.",
      ],
    }}
  />
</div>
