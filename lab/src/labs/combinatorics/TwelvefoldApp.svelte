<script>
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import {
    CASE_ROWS,
    CONFIG_CAP,
    caseById,
    caseId,
    countCase,
    formatCount,
    generateConfigs,
    impossibleReason,
    LIMITS,
    pluralRu,
    RESTRICTIONS,
    validateSize,
    WITNESS_SIZES,
    witnessFor,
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
  const witnessRows = $derived(
    WITNESS_SIZES.map((size) => ({
      ...size,
      witness: witnessFor(
        selected.balls,
        selected.boxes,
        selected.restriction,
        size.n,
        size.k,
        CONFIG_CAP,
      ),
    })),
  );

  function setN(value) {
    n = Number(value);
    limit = 12;
  }

  function setK(value) {
    k = Number(value);
    limit = 12;
  }

  function applySize(nextN, nextK) {
    n = nextN;
    k = nextK;
    limit = 12;
  }

  function chooseCase(id) {
    selectedId = id;
    limit = 12;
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
</script>

<div class="tw-app">
  <Panel class="tw-controls-panel">
    <div class="controls tw-controls">
      <div class="control-group">
        <span class="control-label">Шаров n</span>
        <Segmented options={nOptions} value={String(n)} onChange={setN} label="Число шаров" />
      </div>
      <div class="control-group">
        <span class="control-label">Ящиков k</span>
        <Segmented options={kOptions} value={String(k)} onChange={setK} label="Число ящиков" />
      </div>
      <div class="tw-legend">
        <span><i class="tw-swatch tw-swatch-ball"></i>различимые шары - с номерами</span>
        <span><i class="tw-swatch tw-swatch-dot"></i>неразличимые - точки</span>
      </div>
    </div>
    <p class="tw-note">Двенадцать случаев: 2 типа шаров × 2 типа ящиков × 3 ограничения. Выберите клетку таблицы, чтобы увидеть формулу и конкретные конфигурации. Доступно n ≤ {LIMITS.maxN} и k ≤ {LIMITS.maxK}; перечисление идёт до {CONFIG_CAP} конфигураций, а счёт всегда точный.</p>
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
      <span class="tw-shape">n = {n}, k = {k}</span>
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
        <h2>{selected.title}</h2>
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
    <p class="tw-why">{selected.why}</p>
    {#if total === 0}
      <div class="tw-empty-note">При n = {n} и k = {k} таких конфигураций нет: {impossible ?? "ограничение невыполнимо"}.</div>
    {:else}
      <div class="tw-configs-head">
        <div>
          <h3>Конфигурации</h3>
          <span class="tw-configs-count">показано {configs.length} из {formatCount(total)}</span>
        </div>
        {#if canShowMore}
          <button type="button" onclick={showMore}>показать ещё 12</button>
        {/if}
      </div>
      <div class="tw-config-grid">
        {#each configs as config, index (index)}
          <article class="tw-config">
            <span class="tw-config-no">#{index + 1}</span>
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
        <p class="tw-note">Показаны первые {CONFIG_CAP} конфигураций из {formatCount(total)}; формула и счёт в таблице точны для всех.</p>
      {/if}
    {/if}
  </Panel>

  <Panel class="tw-witness-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Крупные размеры</div>
        <h2>Свидетель выбранной клетки</h2>
      </div>
      <div class="tw-witness-formula">
        <span class="tw-formula-label">Формула</span>
        <span class="tw-formula"><Formula tex={selected.formula} /></span>
      </div>
    </div>
    <p class="tw-note">
      Тот же случай «{selected.title}» на крупных n и k: счёт берётся точно по формуле, перечисление ограничено потолком {CONFIG_CAP}, а кнопка «в таблицу» переносит размер в таблицу, выбранную клетку и список конфигураций.
    </p>
    <div class="tw-witness-list">
      {#each witnessRows as row}
        {@const active = n === row.n && k === row.k}
        <div class={`tw-witness-row${active ? " is-active" : ""}`}>
          <div class="tw-witness-size">
            <b>n = {row.n}, k = {row.k}</b>
            <span class="tw-witness-tag">{row.label}</span>
          </div>
          <div class="tw-witness-count">{formatCount(row.witness.total)}</div>
          <div class="tw-witness-meta">
            {#if row.witness.impossible}
              <span class="tw-witness-zero">{row.witness.impossible}.</span>
            {:else if row.witness.capped}
              <span>потолок {CONFIG_CAP}: показано {row.witness.shown} из {formatCount(row.witness.total)}.</span>
            {:else}
              <span>
                {row.witness.shown} {pluralRu(row.witness.shown, "конфигурация", "конфигурации", "конфигураций")} из {formatCount(row.witness.total)}; потолок {CONFIG_CAP} не достигнут.
              </span>
            {/if}
          </div>
          <button
            type="button"
            class={`tw-witness-apply${active ? " is-active" : ""}`}
            aria-pressed={active}
            aria-label={`Применить n = ${row.n}, k = ${row.k} к таблице`}
            onclick={() => applySize(row.n, row.k)}
          >{active ? "размер в таблице" : "в таблицу"}</button>
        </div>
      {/each}
    </div>
  </Panel>
</div>
