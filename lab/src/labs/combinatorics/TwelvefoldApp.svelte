<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import MathText from "../shared/MathText.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import { formatCount, pluralRu } from "../../domain/counting";
  import {
    CASE_ROWS,
    CONFIG_CAP,
    caseById,
    caseId,
    countCase,
    generateConfigs,
    impossibleReason,
    LIMITS,
    orbitSizeBig,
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

  let n = $state(4);
  let k = $state(3);
  let selectedId = $state("labeled-labeled-surjective");
  let limit = $state(12);

  const selected = $derived(caseById(selectedId));
  const validation = $derived(validateSize(n, k));
  const total = $derived(countCase(selected.balls, selected.boxes, selected.restriction, n, k));
  const impossible = $derived(impossibleReason(selected.restriction, n, k));
  const page = $derived(
    generateConfigs(selected.balls, selected.boxes, selected.restriction, n, k, limit),
  );
  const configs = $derived(page.configs);
  const canShowMore = $derived(configs.length < total && limit < CONFIG_CAP);
  const moreCount = $derived(Math.min(12, Math.max(0, total - configs.length)));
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
          : "Забыты номера и шаров, и ящиков: конфигурация задаёт форму разбиения $\\lambda$; орбита — все размеченные функции с такой формой. $l$ — число непустых блоков, $\\lambda_i$ — размеры частей разбиения шаров, $m_r$ — число частей размера $r$.",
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

  function applyChallengeScenario() {
    setN("3");
    setK("2");
    chooseCase("labeled-unlabeled-surjective");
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

</script>

<div class="tw-app">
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
      <span>Классов в выбранном случае: <b>{formatCount(total)}</b>.</span>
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
          <button type="button" onclick={showMore}>показать ещё {moreCount}</button>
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
                  {#each config.counts as count}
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

  <ChallengeCard
    title="Разбиения трёх шаров"
    prompt={String.raw`Сколько разбиений трёх различимых шаров на два неразличимых непустых ящика?`}
    formulas={[String.raw`n = 3,\quad k = 2`, String.raw`\#\{\text{разбиения}\} = S(n,k)`]}
    inputLabel="Число разбиений"
    placeholder="число"
    accepted={["3", "три"]}
    hint={String.raw`Один блок содержит $2$ шара, а другой — $1$. Разбиение однозначно задаётся парой шаров, попавших в общий блок.`}
    explanation={String.raw`Один блок содержит два шара, а другой — один. Выбор пары для блока из двух определяет разбиение однозначно, поэтому $S(3,2)=\binom{3}{2}=3$.`}
    applyLabel="Показать разбиения на стенде"
    onApply={applyChallengeScenario}
  />
</div>
