<script>
  import Formula from "../shared/Formula.svelte";
  import MathText from "../shared/MathText.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import {
    CASE_ROWS,
    CONFIG_CAP,
    caseById,
    caseId,
    countCase,
    derangementWitnesses,
    formatCount,
    generateConfigs,
    IE_LIMITS,
    IE_PRESETS,
    IE_WITNESS_CAP,
    ieComparison,
    iePresetById,
    impossibleReason,
    inclusionExclusion,
    LIMITS,
    ontoWitnesses,
    orbitSizeBig,
    pluralRu,
    RESTRICTIONS,
    validateSize,
  } from "./model";

  const nOptions = Array.from({ length: LIMITS.maxN - LIMITS.minN + 1 }, (_, index) => {
    const value = LIMITS.minN + index;
    return { id: String(value), label: String(value) };
  });
  const kOptions = Array.from({ length: LIMITS.maxK - LIMITS.minK + 1 }, (_, index) => {
    const value = LIMITS.minK + index;
    return { id: String(value), label: String(value) };
  });
  const BOX_NAMES = "ABCDEFGHIJ";
  const modeOptions = [
    { id: "cases", label: "12 случаев" },
    { id: "ie", label: "Включения–исключения" },
  ];

  const iePresetOptions = IE_PRESETS.map((preset) => ({ id: preset.id, label: preset.label }));
  const ieNOptions = Array.from({ length: IE_LIMITS.maxN - IE_LIMITS.minN + 1 }, (_, index) => {
    const value = IE_LIMITS.minN + index;
    return { id: String(value), label: String(value) };
  });
  const ieKOptions = Array.from({ length: IE_LIMITS.maxK - IE_LIMITS.minK + 1 }, (_, index) => {
    const value = IE_LIMITS.minK + index;
    return { id: String(value), label: String(value) };
  });

  let view = $state("cases");
  let n = $state(4);
  let k = $state(3);
  let selectedId = $state("labeled-labeled-surjective");
  let limit = $state(12);

  let iePresetId = $state("derangements");
  let ieN = $state(4);
  let ieK = $state(3);

  const selected = $derived(caseById(selectedId));
  const validation = $derived(validateSize(n, k));
  const total = $derived(countCase(selected.balls, selected.boxes, selected.restriction, n, k));
  const impossible = $derived(impossibleReason(selected.restriction, n, k));
  const page = $derived(
    generateConfigs(selected.balls, selected.boxes, selected.restriction, n, k, limit),
  );
  const configs = $derived(page.configs);
  const canShowMore = $derived(configs.length < total && limit < CONFIG_CAP);
  const labeledTotal = $derived(countCase("labeled", "labeled", selected.restriction, n, k));
  const orbitTex = $derived(
    selected.balls === "labeled" && selected.boxes === "labeled"
      ? "1"
      : selected.balls === "unlabeled" && selected.boxes === "labeled"
        ? "\\frac{n!}{\\prod_j c_j!}"
        : selected.balls === "labeled" && selected.boxes === "unlabeled"
          ? "\\frac{k!}{(k-l)!}"
          : "\\frac{n!}{\\prod_i \\lambda_i!}\\cdot\\frac{k!}{(k-l)!\\prod_r m_r!}",
  );
  const orbitNote = $derived(
    selected.balls === "labeled" && selected.boxes === "labeled"
      ? "Шары и ящики различимы: каждая конфигурация — отдельная функция, орбита $\\times 1$."
      : selected.balls === "unlabeled" && selected.boxes === "labeled"
        ? "Неразличимые шары склеивают $\\frac{n!}{\\prod_j c_j!}$ перестановок шаров: $c_j$ — число шаров в ящике $j$."
        : selected.balls === "labeled" && selected.boxes === "unlabeled"
          ? "Неразличимые ящики склеивают $\\frac{k!}{(k-l)!}$ назначений $l$ непустых блоков по ящикам."
          : "Забыты номера и шаров, и ящиков: конфигурация задаёт форму разбиения $\\lambda$; орбита — все размеченные функции с такой формой.",
  );

  const iePreset = $derived(iePresetById(iePresetId));
  const ie = $derived(inclusionExclusion(iePresetId, ieN, ieK));
  const ieWitnesses = $derived(
    iePresetId === "derangements"
      ? derangementWitnesses(ieN, IE_WITNESS_CAP)
      : ontoWitnesses(ieN, ieK, IE_WITNESS_CAP),
  );
  const ieComparisonRows = $derived(ieComparison(iePresetId, ieK, IE_LIMITS.compareMaxN));
  const ieDirectMatches = $derived(ie.direct !== null && ie.direct === ie.good);
  const ieExpandedCount = $derived(2 ** ie.eventCount - 1);
  const ieShapeTex = $derived(
    `m = ${ie.eventCount},\\quad n = ${ie.n}${ie.k !== null ? `,\\quad k = ${ie.k}` : ""}`,
  );
  const ieCompareShapeTex = $derived(
    iePresetId === "derangements"
      ? `n = 1 \\dots ${IE_LIMITS.compareMaxN}`
      : `n = 1 \\dots ${IE_LIMITS.compareMaxN},\\quad k = ${ieK}`,
  );
  const ieEmptyNote = $derived(
    iePresetId === "derangements"
      ? "При $n=1$ единственная перестановка оставляет элемент на месте, поэтому беспорядков нет."
      : ieN < ieK
        ? `Сюръекция невозможна: шаров меньше, чем ящиков ($n = ${ieN} < k = ${ieK}$).`
        : "Подходящих объектов нет.",
  );

  function setN(value) {
    n = Number(value);
    limit = 12;
  }

  function setK(value) {
    k = Number(value);
    limit = 12;
  }

  function chooseCase(id) {
    selectedId = id;
    limit = 12;
  }

  function setView(next) {
    view = next;
  }

  function orbitFor(config) {
    return orbitSizeBig(selected.balls, selected.boxes, n, k, config);
  }

  function showMore() {
    limit = Math.min(limit + 12, CONFIG_CAP);
  }

  function boxName(index) {
    return BOX_NAMES[index] ?? String(index + 1);
  }

  function boxesFor(config) {
    return config.counts;
  }

  function setIePreset(id) {
    iePresetId = id;
  }

  function setIeN(value) {
    ieN = Number(value);
  }

  function setIeK(value) {
    ieK = Number(value);
  }

  function ieGoodWord(count, preset) {
    return pluralRu(count, preset.goodForms[0], preset.goodForms[1], preset.goodForms[2]);
  }

  function formatSigned(value) {
    if (value < 0n) return `−${formatCount(-value)}`;
    if (value > 0n) return `+${formatCount(value)}`;
    return "0";
  }

  function formatSubset(values) {
    return values.length === 0 ? "—" : `{${values.join(" · ")}}`;
  }
</script>

<div class="tw-app">
  <div class="tw-mode-bar">
    <Segmented options={modeOptions} value={view} onChange={setView} label="Раздел лаборатории" />
  </div>
  {#if view === "cases"}
  <Panel class="tw-controls-panel">
    <div class="controls tw-controls">
      <div class="control-group">
        <span class="control-label">Шаров <Formula tex="n" /></span>
        <Segmented options={nOptions} value={String(n)} onChange={setN} label="Число шаров" />
      </div>
      <div class="control-group">
        <span class="control-label">Ящиков <Formula tex="k" /></span>
        <Segmented options={kOptions} value={String(k)} onChange={setK} label="Число ящиков" />
      </div>
      <div class="tw-legend">
        <span><i class="tw-swatch tw-swatch-ball"></i>различимые шары - с номерами</span>
        <span><i class="tw-swatch tw-swatch-dot"></i>неразличимые - точки</span>
      </div>
    </div>
    <p class="tw-note">
      Двенадцать случаев — это один вопрос о функциях из <Formula tex="n" /> шаров в <Formula tex="k" /> ящиков:
      различаемость шаров и ящиков решает, какие переименования мы забываем, а таблица считает получившиеся орбиты.
      Доступно <Formula tex={`n \\le ${LIMITS.maxN}`} /> и <Formula tex={`k \\le ${LIMITS.maxK}`} />; перечисление идёт до {CONFIG_CAP} конфигураций, а счёт всегда точный.
    </p>
    {#if !validation.ok}
      <div class="tw-empty-note">{validation.errors.join(" · ")}</div>
    {/if}
  </Panel>

  <Panel class="tw-table-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Таблица</div>
        <h2>Двенадцатеричный путь</h2>
      </div>
      <span class="tw-shape"><Formula tex={`n = ${n},\\ k = ${k}`} /></span>
    </div>
    <div class="tw-table-wrap">
      <table class="tw-table">
        <thead>
          <tr>
            <th>шары · ящики</th>
            {#each RESTRICTIONS as restriction}
              <th>{restriction.label}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each CASE_ROWS as row}
            <tr>
              <th scope="row">{row.label}</th>
              {#each RESTRICTIONS as restriction}
                {@const id = caseId(row.balls, row.boxes, restriction.id)}
                {@const count = countCase(row.balls, row.boxes, restriction.id, n, k)}
                <td>
                  <button type="button" class={`tw-cell${selectedId === id ? " is-active" : ""}`} aria-pressed={selectedId === id} onclick={() => chooseCase(id)} title={`${row.label}: ${restriction.label}`}>
                    <b class="tw-count">{formatCount(count)}</b>
                    <span class="tw-cell-label">{restriction.short}</span>
                  </button>
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </Panel>

  <Panel class="tw-detail-panel">
    <div class="tw-detail-head">
      <div>
        <div class="eyebrow">Выбранный случай</div>
        <h2><MathText text={selected.title} /></h2>
        <p class="tw-detail-sub">{CASE_ROWS.find((row) => row.balls === selected.balls && row.boxes === selected.boxes)?.label} · {RESTRICTIONS.find((r) => r.id === selected.restriction)?.label}</p>
      </div>
      <div class="tw-selected-result">
        <b class="tw-selected-count">{formatCount(total)}</b>
        <span>{pluralRu(total, "конфигурация", "конфигурации", "конфигураций")}</span>
      </div>
    </div>
    <div class="tw-formula-row">
      <span class="tw-formula-label">Формула</span>
      <span class="tw-formula"><Formula tex={selected.formula} /></span>
    </div>
    <div class="tw-formula-row tw-orbit-row">
      <span class="tw-formula-label">Орбита</span>
      <span class="tw-formula"><Formula tex={orbitTex} /></span>
      <span class="tw-orbit-note"><MathText text={orbitNote} /></span>
    </div>
    <div class="tw-orbit-summary">
      <span>Размеченных функций с тем же ограничением: <b>{formatCount(labeledTotal)}</b>.</span>
      <span>Классов в таблице: <b>{formatCount(total)}</b>.</span>
      <span>Карточка с пометкой ×N склеивает N размеченных функций в одну орбиту.</span>
    </div>
    <p class="tw-why"><MathText text={selected.why} /></p>
    {#if total === 0}
      <div class="tw-empty-note">При <Formula tex={`n = ${n}`} /> и <Formula tex={`k = ${k}`} /> таких конфигураций нет: {impossible ?? "ограничение невыполнимо"}.</div>
    {:else}
      <div class="tw-configs-head">
        <div>
          <h3>Орбиты-представители</h3>
          <span class="tw-configs-count">показано {configs.length} из {formatCount(total)}</span>
        </div>
        {#if canShowMore}
          <button type="button" onclick={showMore}>показать ещё 12</button>
        {/if}
      </div>
      <div class="tw-config-grid">
        {#each configs as config, index (index)}
          {@const orbit = orbitFor(config)}
          <article class="tw-config">
            <div class="tw-config-top">
              <span class="tw-config-no">#{index + 1}</span>
              {#if orbit > 1n}
                <span class="tw-orbit-chip" title={`Орбита: ${formatCount(orbit)} размеченных функций`}>×{formatCount(orbit)}</span>
              {/if}
            </div>
            {#if selected.boxes === "labeled"}
              <div class="tw-boxes">
                {#each Array(k) as _, boxIndex}
                  {@const items = selected.balls === "labeled" ? (config.boxes[boxIndex] ?? []) : []}
                  {@const count = selected.balls === "labeled" ? items.length : (config.counts[boxIndex] ?? 0)}
                  <div class={`tw-box${count === 0 ? " is-empty" : ""}`}>
                    <span class="tw-box-label">{boxName(boxIndex)}</span>
                    <div class="tw-box-items">
                      {#if selected.balls === "labeled"}
                        {#each items as ball}
                          <span class="tw-ball">{ball}</span>
                        {/each}
                      {:else}
                        {#each Array(count) as _}
                          <span class="tw-ball is-unlabeled"></span>
                        {/each}
                      {/if}
                    </div>
                    {#if count === 0}<span class="tw-box-empty">пусто</span>{/if}
                  </div>
                {/each}
              </div>
            {:else}
              <div class="tw-boxes tw-boxes-unlabeled">
                {#if selected.balls === "labeled"}
                  {#each config.boxes as block}
                    {@const count = block.length}
                    <div class="tw-box">
                      <div class="tw-box-items">
                        {#each block as ball}
                          <span class="tw-ball">{ball}</span>
                        {/each}
                      </div>
                    </div>
                  {/each}
                {:else}
                  {#each boxesFor(config) as count}
                    <div class="tw-box">
                      <div class="tw-box-items">
                        {#each Array(count) as _}
                          <span class="tw-ball is-unlabeled"></span>
                        {/each}
                      </div>
                    </div>
                  {/each}
                {/if}
              </div>
            {/if}
          </article>
        {/each}
      </div>
      {#if total > CONFIG_CAP && limit >= CONFIG_CAP}
        <p class="tw-note">Показаны первые {CONFIG_CAP} орбит из {formatCount(total)}; формула, счёт и размеры орбит точны для всех.</p>
      {/if}
    {/if}
  </Panel>
  {:else}
  <Panel class="ie-controls-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Включения–исключения</div>
        <h2>Беспорядки и сюръекции</h2>
      </div>
      <span class="tw-shape"><Formula tex={ieShapeTex} /></span>
    </div>
    <div class="controls ie-controls">
      <PresetPicker
        mode="select"
        label="Семейство «плохих» свойств"
        className="control-group ie-preset-control"
        value={iePresetId}
        groups={[{ items: iePresetOptions }]}
        onChoose={setIePreset}
      />
      <div class="control-group">
        <span class="control-label">
          {iePresetId === "derangements" ? "Элементов" : "Шаров"} <Formula tex="n" />
        </span>
        <Segmented options={ieNOptions} value={String(ieN)} onChange={setIeN} label="Малое n" />
      </div>
      {#if iePresetId === "surjections"}
        <div class="control-group">
          <span class="control-label">Ящиков <Formula tex="k" /></span>
          <Segmented options={ieKOptions} value={String(ieK)} onChange={setIeK} label="Число ящиков" />
        </div>
      {/if}
    </div>
    <p class="tw-note">
      Выберите малое <Formula tex="n" /> и семейство событий <Formula tex="A_i" />, которые нужно исключить.
      Для беспорядков <Formula tex="n" /> — число элементов и число событий «<Formula tex="i" /> на своём месте»;
      для сюръекций <Formula tex="n" /> — число шаров, а события «ящик <Formula tex="j" /> пуст» — их <Formula tex="k" />.
      Доступно <Formula tex={`n \\le ${IE_LIMITS.maxN}`} /> и <Formula tex={`k \\le ${IE_LIMITS.maxK}`} />; весь счёт идёт в BigInt.
    </p>
  </Panel>

  <Panel class="ie-formula-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Формула и счёт</div>
        <h2>{iePreset.title}</h2>
      </div>
      <div class="ie-hero">
        <b class="ie-hero-count">{formatCount(ie.good)}</b>
        <span>{ieGoodWord(ie.good, iePreset)}</span>
      </div>
    </div>
    <div class="ie-formula-list">
      <div class="tw-formula-row">
        <span class="tw-formula-label">Общий вид</span>
        <span class="tw-formula"><Formula tex={ie.generalFormula} /></span>
      </div>
      <div class="tw-formula-row">
        <span class="tw-formula-label">Объединение</span>
        <span class="tw-formula"><Formula tex={ie.unionFormula} /></span>
      </div>
      <div class="tw-formula-row">
        <span class="tw-formula-label">Дополнение</span>
        <span class="tw-formula"><Formula tex={ie.goodFormula} /></span>
      </div>
    </div>
    <p class="ie-event-line">
      Плохое свойство: <MathText text={iePreset.property} />. Событие: <Formula tex={iePreset.event} />.
    </p>
    <p class="tw-why"><MathText text={iePreset.why} /></p>
    <div class="ie-metrics">
      <div class="ie-metric">
        <span class="ie-metric-label"><Formula tex={"|\\Omega|"} /></span>
        <b>{formatCount(ie.universe)}</b>
        <span class="ie-metric-note">
          {#if iePresetId === "derangements"}все перестановки <Formula tex="n!" />{:else}все функции <Formula tex="k^n" />{/if}
        </span>
      </div>
      <div class="ie-metric">
        <span class="ie-metric-label">Наивно <Formula tex={"\\sum |A_i|"} /></span>
        <b>{formatCount(ie.naiveSum)}</b>
        <span class="ie-metric-note">сумма без поправки на пересечения</span>
      </div>
      <div class="ie-metric">
        <span class="ie-metric-label">включения–исключения <Formula tex={"\\left|\\bigcup A_i\\right|"} /></span>
        <b>{formatCount(ie.union)}</b>
        <span class="ie-metric-note">хотя бы одно плохое свойство</span>
      </div>
      <div class="ie-metric is-good">
        <span class="ie-metric-label">Дополнение</span>
        <b>{formatCount(ie.good)}</b>
        <span class="ie-metric-note">ни одного плохого свойства · <Formula tex={iePreset.short} /></span>
      </div>
    </div>
    {#if ie.naiveSum !== ie.union}
      <p class="tw-note">
        Наивная сумма завышает объединение на {formatCount(ie.naiveSum - ie.union)}: объекты с несколькими плохими свойствами посчитаны несколько раз. Формула включений–исключений чередованием знаков исправляет этот переучёт.
      </p>
    {:else}
      <p class="tw-note">В этой конфигурации наивная сумма уже совпадает с объединением: переучёта нет.</p>
    {/if}

    <div class="tw-configs-head">
      <div>
        <h3>Слагаемые по размеру пересечения</h3>
        <span class="tw-configs-count">
          событий <Formula tex={`m = ${ie.eventCount}`} />, в развёрнутой сумме {ieExpandedCount} {pluralRu(ieExpandedCount, "слагаемое", "слагаемых", "слагаемых")}, одинаковые <Formula tex="k = |S|" /> сгруппированы
        </span>
      </div>
    </div>
    {#if ie.terms.length === 0}
      <div class="tw-empty-note">Событий нет: объединение пусто, поэтому дополнение совпадает с <Formula tex="\Omega" />.</div>
    {:else}
      <div class="tw-table-wrap">
        <table class="tw-table ie-terms-table">
          <thead>
            <tr>
              <th><Formula tex="k = |S|" /></th>
              <th>пример <Formula tex="S" /></th>
              <th><Formula tex={"\\binom{m}{k}"} /></th>
              <th><Formula tex={"\\left|\\bigcap_{i \\in S} A_i\\right|"} /></th>
              <th>знак <Formula tex={"(-1)^{k+1}"} /></th>
              <th>слагаемое</th>
              <th>накоплено</th>
            </tr>
          </thead>
          <tbody>
            {#each ie.terms as term (term.k)}
              <tr class:is-negative={term.sign < 0}>
                <td class="ie-num">{term.k}</td>
                <td class="ie-mono">{formatSubset(term.exampleSubset)}</td>
                <td class="ie-num">{formatCount(term.subsets)}</td>
                <td class="ie-num">{formatCount(term.intersection)}</td>
                <td class="ie-num">{term.sign > 0 ? "+" : "−"}</td>
                <td class="ie-num">{formatSigned(term.contribution)}</td>
                <td class="ie-num">{formatSigned(term.cumulative)}</td>
              </tr>
            {/each}
          </tbody>
          <tfoot>
            <tr>
              <th colspan="6">Итог: <Formula tex={"|A_1 \\cup \\dots \\cup A_m|"} /></th>
              <td class="ie-num ie-total">{formatCount(ie.union)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    {/if}
  </Panel>

  <Panel class="ie-witness-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Конкретные объекты</div>
        <h2>{iePreset.witnessTitle}</h2>
      </div>
      <span class="tw-shape">показано {ieWitnesses.length} из {formatCount(ie.good)}</span>
    </div>
    {#if ie.good === 0n}
      <div class="tw-empty-note"><MathText text={ieEmptyNote} /></div>
    {:else}
      <p class="tw-note">
        {#if iePresetId === "derangements"}
          Каждая карточка — перестановка <Formula tex="\pi" />: слева позиция <Formula tex="i" />, справа <Formula tex="\pi(i)" />. Ни одна позиция не остаётся на месте.
        {:else}
          Каждая карточка — функция <Formula tex="f" />: шар → ящик. Все <Formula tex={`k = ${ieK}`} /> ящиков встречаются хотя бы раз.
        {/if}
      </p>
      <div class="ie-witness-grid">
        {#each ieWitnesses as item, index (index)}
          <article class="ie-witness">
            <span class="ie-witness-no">#{index + 1}</span>
            <div class="ie-map">
              {#each item as target, position (position)}
                <span class="ie-pair">
                  <span class="ie-pair-from">{position + 1}</span>
                  <span class="ie-pair-arrow">→</span>
                  <span class="ie-pair-to">{iePresetId === "derangements" ? target : boxName(target)}</span>
                </span>
              {/each}
            </div>
          </article>
        {/each}
      </div>
      {#if BigInt(ieWitnesses.length) < ie.good}
        <p class="tw-note">
          Показаны первые {ieWitnesses.length} из {formatCount(ie.good)}; остальные не перечисляются, но входят в точный счёт.
        </p>
      {/if}
    {/if}
  </Panel>

  <Panel class="ie-compare-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Проверка</div>
        <h2>Наивно против включений–исключений на малых <Formula tex="n" /></h2>
      </div>
      <span class="tw-shape"><Formula tex={ieCompareShapeTex} /></span>
    </div>
    <p class="tw-note">
      Наивная сумма <Formula tex={"\\sum |A_i|"} /> считает объект с несколькими плохими свойствами несколько раз.
      Формула включений–исключений чередует знаки и исправляет переучёт; столбец «перебор» независимо перечисляет подходящие объекты для малых размеров.
      Нажмите на <Formula tex="n" /> в первой колонке, чтобы перенести его в панель.
    </p>
    <div class="tw-table-wrap">
      <table class="tw-table ie-compare-table">
        <thead>
          <tr>
            <th><Formula tex="n" /></th>
            <th><Formula tex={"|\\Omega|"} /></th>
            <th>наивно <Formula tex={"\\sum |A_i|"} /></th>
            <th>включения–исключения <Formula tex={"\\left|\\bigcup A_i\\right|"} /></th>
            <th>
              {#if iePresetId === "derangements"}
                <Formula tex={"!n"} />
              {:else}
                <Formula tex={`\\operatorname{onto}(n, ${ieK})`} />
              {/if}
            </th>
            <th>перебор</th>
          </tr>
        </thead>
        <tbody>
          {#each ieComparisonRows as row (row.n)}
            {@const active = row.n === ieN}
            <tr class:is-active={active}>
              <th scope="row">
                <button
                  type="button"
                  class={`ie-n-jump${active ? " is-active" : ""}`}
                  aria-pressed={active}
                  aria-label={`Перейти к n = ${row.n}`}
                  onclick={() => setIeN(String(row.n))}
                >{row.n}</button>
              </th>
              <td class="ie-num">{formatCount(row.universe)}</td>
              <td class="ie-num">{formatCount(row.naiveSum)}</td>
              <td class="ie-num">{formatCount(row.union)}</td>
              <td class="ie-num">{formatCount(row.good)}</td>
              <td class="ie-num">{row.direct === null ? "—" : formatCount(row.direct)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    {#if ie.direct !== null}
      <p class="ie-verdict">
        Текущее n = {ieN}{iePresetId === "surjections" ? `, k = ${ieK}` : ""}: прямой перебор даёт {formatCount(ie.direct)}, включения–исключения — {formatCount(ie.good)}.
        <b class={ieDirectMatches ? "is-ok" : "is-bad"}>{ieDirectMatches ? "Совпало." : "Расхождение!"}</b>
      </p>
    {:else}
      <p class="tw-note">
        Для текущих n = {ieN}{iePresetId === "surjections" ? `, k = ${ieK}` : ""} прямой перебор не запускается (пространство объектов больше {IE_LIMITS.directMaxObjects}); счёт по включениям–исключениям остаётся точным.
      </p>
    {/if}
  </Panel>
  {/if}
</div>
