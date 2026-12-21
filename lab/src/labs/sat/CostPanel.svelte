<script>
  import { pluralRu } from "../../domain/counting";

  let { current, strategyRows, strategy, solving, onStrategy } = $props();

  const costRows = $derived(current?.costRows ?? []);
  const rows = $derived(strategyRows ?? []);
  const minNodes = $derived(rows.length ? Math.min(...rows.map((row) => row.nodes)) : null);
  const maxNodes = $derived(rows.length ? Math.max(...rows.map((row) => row.nodes)) : null);
  const activeFirstDecision = $derived(
    rows.find((row) => row.strategy === strategy)?.firstDecision ?? null,
  );
</script>

<section class="card sat-cost-panel">
  <h2>Цена кодировки и поиска</h2>
  <p class="sat-cost-intro">
    Слева — формула размера КНФ, выраженная через n и k, и проверка, что она совпадает с собранной КНФ.
    Справа — та же КНФ решается DPLL с тремя стратегиями выбора переменной для ветвления.
  </p>

  <div class="sat-cost-grid">
    <div class="sat-cost-block">
      <div class="sat-cost-block-head">
        <h3>Размер кодировки: оценка и факт</h3>
        <span class="sat-muted">оценка ↔ факт</span>
      </div>
      <div id="cost-ledger" class="sat-cost-list">
        {#each costRows as row (row.encoding ?? row.label)}
          <div
            class={`sat-cost-row${current?.encoding !== null && row.encoding === current?.encoding ? " active" : ""}`}
          >
            <div class="sat-cost-row-head">
              <b>{row.label}</b>
              <span class={`sat-pill ${row.match ? "ok" : "bad"}`}>
                {row.match ? "совпало" : "расхождение"}
              </span>
            </div>
            <div class="sat-cost-formula">
              <span>дизъюнктов: {row.clauseFormula}</span>
              <span>вспом. пер.: {row.auxFormula}</span>
            </div>
            <div class="sat-cost-measured">
              в КНФ: {row.measuredClauses}
              {pluralRu(row.measuredClauses, "дизъюнкт", "дизъюнкта", "дизъюнктов")} · {row.measuredAux} вспом.
            </div>
          </div>
        {/each}
      </div>
      <p class="hint">
        Оценка выведена из n, k и кодировки до сборки КНФ; строка «совпало» значит, что формула сошлась с фактическими числами.
      </p>
    </div>

    <div class="sat-cost-block">
      <div class="sat-cost-block-head">
        <h3>DPLL: порядок ветвления</h3>
        <span class="sat-muted">одна КНФ, три стратегии</span>
      </div>
      {#if solving || !rows.length}
        <p class="hint">
          {solving ? "Идёт поиск: считаются все три стратегии." : "Стратегии появятся после решения."}
        </p>
      {:else}
        <p class="hint">
          Jeroslow–Wang взвешивает вхождения: короткие дизъюнкты весят больше (вес 2<sup>−|C|</sup>).
          «Частота» считает вхождения, «По индексу» идёт по порядку x₁ → xₙ.
        </p>
        <div id="strategy-list" class="sat-strategy-list">
          {#each rows as row (row.strategy)}
            <button
              type="button"
              class={`sat-strategy${row.strategy === strategy ? " active" : ""}`}
              aria-pressed={row.strategy === strategy ? "true" : "false"}
              data-action="strategy"
              data-strategy={row.strategy}
              data-focus-key={`strategy-${row.strategy}`}
              onclick={() => onStrategy(row.strategy)}
            >
              <span class="sat-strategy-head">
                <b>{row.label}</b>
                <span class="sat-strategy-short">{row.short}</span>
                {#if row.strategy === strategy}
                  <span class="sat-strategy-tag">выбрана</span>
                {/if}
                {#if minNodes !== null && maxNodes !== null && minNodes < maxNodes && row.nodes === minNodes}
                  <span class="sat-strategy-tag best">меньше узлов</span>
                {/if}
              </span>
              <span class="sat-strategy-metrics">
                <span><b>{row.nodes}</b> уз.</span>
                <span><b>{row.decisions}</b> ветвл.</span>
                <span><b>{row.conflicts}</b> конфл.</span>
              </span>
              <span class="sat-strategy-witness">
                первое ветвление: <code>{row.firstDecision ?? "—"}</code>
                {#if activeFirstDecision && row.firstDecision && row.firstDecision !== activeFirstDecision}
                  <em>· отличается от выбранной</em>
                {/if}
              </span>
            </button>
          {/each}
        </div>
        <p class="hint">
          Стратегия меняет только порядок выбора переменных: ответ SAT/UNSAT тот же, а дерево поиска и число узлов — разные. Клик по строке переключает DPLL: метрики и трасса пересчитываются на той же КНФ.
        </p>
      {/if}
    </div>
  </div>
</section>
