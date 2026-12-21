<script>
  import { literalText } from "../../domain/encoding/cnf";
  import { pluralRu } from "../../domain/counting";
  import { traceType } from "./model";

  let { current, dpll, walksat } = $props();

  const walkRows = $derived.by(() => {
    if (!walksat || !current) return [];
    const formula = current.formula;
    return walksat.trace.map((step) => {
      const clause = step.clause.map((lit) => literalText(formula, lit)).join(" ∨ ");
      const breakText =
        step.reason === "break" && step.breakCount !== undefined ? `; break count ${step.breakCount}` : "";
      return {
        flip: String(step.flip),
        type: step.reason === "random" ? "флип · случайный" : "флип · break count",
        text: `${clause} → ${literalText(formula, step.literal)}; ложных: ${step.before} → ${step.after}${breakText}`,
      };
    });
  });
</script>

<section class="card">
  <h2>Трассы</h2>
  <p class="hint">
    Раскройте трассу, чтобы увидеть шаги решателя. У DPLL три столбца: уровень (число принятых решений),
    тип шага и что произошло. У WalkSAT — номер флипа, причина выбора и выбранный дизъюнкт с числом
    ложных дизъюнктов до и после переворота.
  </p>
  <details class="sat-trace-details">
    <summary>Трасса DPLL</summary>
    <div id="trace">
      {#if !dpll}
        <p class="hint">Трасса появится после решения.</p>
      {:else}
        <p class="sat-trace-summary">
          <span>{dpll.trace.length} {pluralRu(dpll.trace.length, "шаг", "шага", "шагов")}</span>
          {#if dpll.traceTruncated}<span>показаны первые {dpll.trace.length}</span>{/if}
        </p>
        <div class="sat-trace-list">
          {#each dpll.trace as step, index (index)}
            <div class={`sat-trace-item ${step.type}`}>
              <span class="sat-trace-level">{step.level}</span>
              <span class="sat-trace-type">{traceType(step.type)}</span>
              <span class="sat-trace-text">{step.text}</span>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </details>
  <details class="sat-trace-details">
    <summary>Трасса WalkSAT</summary>
    <div id="walk-trace">
      {#if !walksat || !current}
        <p class="hint">Трасса WalkSAT появится после решения.</p>
      {:else}
        <p class="sat-trace-summary">
          <span>{walksat.stats.flips} {pluralRu(walksat.stats.flips, "флип", "флипа", "флипов")}</span>
          <span>
            {walksat.stats.restarts} {pluralRu(walksat.stats.restarts, "рестарт", "рестарта", "рестартов")}
          </span>
          <span>лучшее: {walksat.stats.best}</span>
        </p>
        {#if !walksat.trace.length}
          <p class="hint">Стартовое назначение уже удовлетворяло формуле.</p>
        {:else}
          <div class="sat-trace-list">
            {#each walkRows as row, index (index)}
              <div class="sat-trace-item walksat-step">
                <span class="sat-trace-level">{row.flip}</span>
                <span class="sat-trace-type">{row.type}</span>
                <span class="sat-trace-text">{row.text}</span>
              </div>
            {/each}
          </div>
          {#if walksat.trace.length < walksat.stats.flips}
            <p class="hint">показаны первые {walksat.trace.length} флипов</p>
          {/if}
        {/if}
      {/if}
    </div>
  </details>
</section>
