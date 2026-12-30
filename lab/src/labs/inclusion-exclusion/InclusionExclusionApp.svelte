<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import MathText from "../shared/MathText.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import { formatCount, pluralRu } from "../../domain/counting";
  import {
    derangementWitnesses,
    IE_LIMITS,
    IE_PRESETS,
    IE_WITNESS_CAP,
    ieComparison,
    iePresetById,
    inclusionExclusion,
    ontoWitnesses,
  } from "./model";

  const BOX_NAMES = "ABCDEFGHIJ";
  const iePresetOptions = IE_PRESETS.map((preset) => ({ id: preset.id, label: preset.label }));
  const ieNOptions = Array.from({ length: IE_LIMITS.maxN - IE_LIMITS.minN + 1 }, (_, index) => {
    const value = IE_LIMITS.minN + index;
    return { id: String(value), label: String(value) };
  });
  const ieKOptions = Array.from({ length: IE_LIMITS.maxK - IE_LIMITS.minK + 1 }, (_, index) => {
    const value = IE_LIMITS.minK + index;
    return { id: String(value), label: String(value) };
  });

  let iePresetId = $state("derangements");
  let ieN = $state(4);
  let ieK = $state(3);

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

  function setIePreset(id) {
    iePresetId = id;
  }

  function setIeN(value) {
    ieN = Number(value);
  }

  function setIeK(value) {
    ieK = Number(value);
  }

  function applyChallengeScenario() {
    setIePreset("derangements");
    setIeN(4);
  }

  function ieGoodWord(count, preset) {
    return pluralRu(count, preset.goodForms[0], preset.goodForms[1], preset.goodForms[2]);
  }

  function boxName(index) {
    return BOX_NAMES[index] ?? String(index + 1);
  }

  function formatSigned(value) {
    if (value < 0n) return `−${formatCount(-value)}`;
    if (value > 0n) return `+${formatCount(value)}`;
    return "0";
  }

  function formatSubset(values) {
    return values.length === 0 ? "—" : `{${values.join(" · ")}}`;
  }

  function sharePercent(value, total) {
    if (total === 0n) return 0;
    return Math.max(0, Math.min(100, (Number(value) * 100) / Number(total)));
  }
</script>

<div class="ie-app">
  <Panel class="ie-controls-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Включения-исключения</div>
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
        <span class="ie-metric-label"><Formula tex={"\\left|\\bigcup A_i\\right|"} /></span>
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
        Наивная сумма завышает объединение на {formatCount(ie.naiveSum - ie.union)}: объекты с несколькими плохими свойствами посчитаны несколько раз. Формула включений-исключений чередованием знаков исправляет этот переучёт.
      </p>
    {:else}
      <p class="tw-note">В этой конфигурации наивная сумма уже совпадает с объединением: переучёта нет.</p>
    {/if}
    <div
      class="ie-balance"
      role="img"
      aria-label={`Из ${formatCount(ie.universe)} объектов ${formatCount(ie.good)} хороших и ${formatCount(ie.union)} плохих`}
    >
      <div class="ie-balance-bar" aria-hidden="true">
        {#if ie.good > 0n}
          <span class="is-good" style={`width:${sharePercent(ie.good, ie.universe)}%`}></span>
        {/if}
        {#if ie.union > 0n}
          <span class="is-bad" style={`width:${sharePercent(ie.union, ie.universe)}%`}></span>
        {/if}
      </div>
      <div class="ie-balance-legend">
        <span><i class="is-good" aria-hidden="true"></i>хорошие <b>{formatCount(ie.good)}</b></span>
        <span><i class="is-bad" aria-hidden="true"></i>плохие <b>{formatCount(ie.union)}</b></span>
        <span class="ie-balance-total">всего <b>{formatCount(ie.universe)}</b></span>
      </div>
    </div>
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
        <h2>Наивно против формулы включений-исключений</h2>
      </div>
      <span class="tw-shape"><Formula tex={ieCompareShapeTex} /></span>
    </div>
    <p class="tw-note">
      Наивная сумма <Formula tex={"\\sum |A_i|"} /> считает объект с несколькими плохими свойствами несколько раз.
      Формула включений-исключений чередует знаки и исправляет переучёт; столбец «перебор» независимо перечисляет подходящие объекты для малых размеров.
      Нажмите на <Formula tex="n" /> в первой колонке, чтобы перенести его в панель.
    </p>
    <div class="tw-table-wrap">
      <table class="tw-table ie-compare-table">
        <thead>
          <tr>
            <th><Formula tex="n" /></th>
            <th><Formula tex={"|\\Omega|"} /></th>
            <th>наивно <Formula tex={"\\sum |A_i|"} /></th>
            <th><Formula tex={"\\left|\\bigcup A_i\\right|"} /></th>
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
        Текущее n = {ieN}{iePresetId === "surjections" ? `, k = ${ieK}` : ""}: прямой перебор даёт {formatCount(ie.direct)}, формула включений-исключений — {formatCount(ie.good)}.
        <b class={ieDirectMatches ? "is-ok" : "is-bad"}>{ieDirectMatches ? "Совпало." : "Расхождение!"}</b>
      </p>
    {:else}
      <p class="tw-note">
        Для текущих n = {ieN}{iePresetId === "surjections" ? `, k = ${ieK}` : ""} прямой перебор не запускается (пространство объектов больше {IE_LIMITS.directMaxObjects}); счёт по формуле включений-исключений остаётся точным.
      </p>
    {/if}
  </Panel>

  <ChallengeCard
    title="Беспорядки четырёх элементов"
    prompt={String.raw`Сколько перестановок четырёх элементов не оставляют на месте ни одного элемента?`}
    formulas={[String.raw`D_n = n! \sum_{k=0}^{n} \frac{(-1)^k}{k!}`, String.raw`D_4 = ?`]}
    inputLabel="Число беспорядков $D_4$"
    placeholder="число"
    accepted={["9", "девять"]}
    hint={String.raw`Вычитайте перестановки с неподвижными элементами по включениям-исключениям: $D_n = \sum_{k=0}^{n} (-1)^k \binom{n}{k} (n-k)!$.`}
    explanation={String.raw`$D_4 = 24 - 4\cdot 6 + 6\cdot 2 - 4\cdot 1 + 1 = 24 - 24 + 12 - 4 + 1 = 9$.`}
    applyLabel="Показать беспорядки на стенде"
    onApply={applyChallengeScenario}
  />
</div>
