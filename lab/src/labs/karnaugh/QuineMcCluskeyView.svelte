<script>
  import Formula from "../shared/Formula.svelte";

  let { analysis, result, activePrime = -1, onSelect = () => {}, onClear = () => {} } = $props();

  const activeRow = $derived(analysis.primes.find((row) => row.index === activePrime) ?? null);
  const exactSteps = $derived(result.steps.filter((step) => step.kind !== "done"));
  const greedySteps = $derived(analysis.greedy.steps.filter((step) => step.kind !== "done"));

  const essentialText = $derived.by(() => {
    if (!analysis.columns.length) return "Минтермов нет: существенных строк нет.";
    if (!analysis.essentialPrimes.length) {
      return "Существенных строк нет: каждый столбец покрыт хотя бы двумя строками.";
    }
    const rows = analysis.essentialPrimes.map((index) => `P${index + 1}`).join(", ");
    const cols = analysis.essentialColumns.map((minterm) => `m${minterm}`).join(", ");
    return `Существенные строки: ${rows}. Столбцы ${cols} покрыты единственной строкой, поэтому эти строки входят в любое минимальное покрытие.`;
  });

  const rowDominanceText = $derived.by(() => {
    const entries = analysis.dominance.rows;
    if (!entries.length) return "Доминирование не снимает ни одной строки.";
    const shown = entries.slice(0, 3).map((entry) => `P${entry.keep + 1} доминирует P${entry.remove + 1}`);
    const more = entries.length > 3 ? ` и ещё ${entries.length - 3}` : "";
    return `Строки: ${shown.join("; ")}${more}. Доминирующая строка покрывает все её единицы и не дороже, поэтому доминируемую можно снять.`;
  });

  const columnDominanceText = $derived.by(() => {
    const entries = analysis.dominance.columns;
    if (!entries.length) return "Доминирование не снимает ни одного столбца.";
    const shown = entries.slice(0, 3).map((entry) => `m${entry.keep} сильнее m${entry.remove}`);
    const more = entries.length > 3 ? ` и ещё ${entries.length - 3}` : "";
    return `Столбцы: ${shown.join("; ")}${more}. Кто покрывает более сильный минтерм, покрывает и снятый, поэтому требование для снятого избыточно.`;
  });

  const petrickText = $derived.by(() => {
    const petrick = analysis.petrick;
    if (!analysis.columns.length) return "Минтермов нет: произведение пусто, покрытие содержит 0 термов.";
    if (petrick.truncated) {
      return result.exact
        ? "Раскрытие произведения Петрика остановлено по размеру; точный минимум подтверждён перебором ветвей."
        : "Раскрытие произведения Петрика остановлено по размеру, а перебор ветвей упёрся в лимит: показано лучшее найденное.";
    }
    if (!petrick.minimal.length) return "Покрытий не найдено.";
    const shown = petrick.minimal
      .slice(0, 4)
      .map((cover) => (cover.length ? cover.map((index) => `P${index + 1}`).join(" · ") : "∅"));
    const more = petrick.minimal.length > 4 ? ` и ещё ${petrick.minimal.length - 4}` : "";
    return `После раскрытия и поглощения покрытий: ${petrick.coverCount}; кратчайшие — ${shown.join("; ")}${more} (${petrick.bestTerms} терм., ${petrick.bestLiterals} лит.).`;
  });

  function termTex(prime) {
    return result.form === "dnf" ? prime.term : prime.clause;
  }

  function mintermList(minterms) {
    if (!minterms.length) return "—";
    if (minterms.length <= 8) return `m${minterms.join(", m")}`;
    return `m${minterms.slice(0, 6).join(", m")}, … (+${minterms.length - 6})`;
  }

  function leave(event) {
    const node = event.currentTarget;
    if (node instanceof HTMLElement && node.matches(":hover")) return;
    if (document.activeElement === node) return;
    onClear();
  }

  function blur(event) {
    const node = event.currentTarget;
    if (node instanceof HTMLElement && node.matches(":hover")) return;
    onClear();
  }
</script>

<div class="qm-view">
  <section class="qm-section">
    <div class="qm-section-head">
      <div>
        <div class="eyebrow">Квайн — МакКласки</div>
        <h3>Раунды склейки по весу</h3>
      </div>
      <span class="qm-hint">
        {analysis.included.length} наборов в склейке · {analysis.primes.length}
        {result.form === "dnf" ? "простых импликант" : "простых импликат"}
      </span>
    </div>

    {#if analysis.rounds.length}
      {#each analysis.rounds as round (round.index)}
        {@const termCount = round.groups.reduce((sum, group) => sum + group.terms.length, 0)}
        <div class="qm-round">
          <div class="qm-round-head">
            <span class="qm-round-title">Раунд {round.index + 1}</span>
            <span class="qm-round-meta">
              групп {round.groups.length} · термов {termCount} · склеек {round.glues.length}
            </span>
          </div>

          <div class="qm-groups">
            {#each round.groups as group (group.weight)}
              <div class="qm-group">
                <span class="qm-weight">вес {group.weight}</span>
                <div class="qm-terms">
                  {#each group.terms as term (term.bits)}
                    {@const isPrime = !term.used && term.ones.length > 0}
                    <span
                      class={`qm-term ${term.used ? "is-used" : isPrime ? "is-prime" : "is-xonly"}`}
                      title={term.ones.length ? `покрывает ${mintermList(term.ones)}` : "не покрывает единиц"}
                    >
                      <code>{term.bits}</code>
                      <span class="qm-term-mark">
                        {#if term.used}склеен{:else if isPrime}простая{:else}без единиц{/if}
                      </span>
                    </span>
                  {/each}
                </div>
              </div>
            {/each}
          </div>

          {#if round.glues.length}
            <details class="qm-glues-box" open={round.glues.length <= 10}>
              <summary>Склейки раунда: {round.glues.length}</summary>
              <div class="qm-glues">
                {#each round.glues as glue, index (index)}
                  <span class="qm-glue">
                    <code>{glue.a}</code>
                    <span class="qm-glue-op">+</span>
                    <code>{glue.b}</code>
                    <span class="qm-glue-op">→</span>
                    <code>{glue.result}</code>
                  </span>
                {/each}
              </div>
            </details>
          {/if}
        </div>
      {/each}
    {:else}
      <p class="empty">
        {result.form === "dnf"
          ? "Единиц и безразличий нет — склеивать нечего."
          : "Нулей и безразличий нет — склеивать нечего."}
      </p>
    {/if}

    {#if analysis.primes.length}
      <div class="qm-survivors">
        <span class="qm-subhead">
          Несклеенные {result.form === "dnf" ? "импликанты" : "импликаты"} ({analysis.primes.length})
        </span>
        <div class="qm-survivor-list">
          {#each analysis.primes as row (row.index)}
            {@const position = result.selected.indexOf(row.index)}
            {@const colorClass = position >= 0 ? `term-${position % 12}` : "term-free"}
            <button
              type="button"
              class={`qm-survivor ${colorClass}`}
              class:is-active={activePrime === row.index}
              aria-pressed={activePrime === row.index}
              onclick={() => onSelect(row.index)}
              onmouseenter={() => onSelect(row.index)}
              onmouseleave={leave}
              onfocus={() => onSelect(row.index)}
              onblur={blur}
            >
              <span class="qm-survivor-label">{row.label}</span>
              <code>{row.bits}</code>
              <Formula tex={termTex(row)} />
              {#if row.essential}<span class="tag">существенная</span>{/if}
            </button>
          {/each}
        </div>
      </div>
    {/if}
  </section>

  <section class="qm-section">
    <div class="qm-section-head">
      <h3>Таблица покрытия</h3>
      <span class="qm-hint">∗ — столбец с единственной покрывающей строкой</span>
    </div>

    {#if analysis.primes.length && analysis.columns.length}
      <div class="qm-table-wrap">
        <table class="qm-coverage">
          <thead>
            <tr>
              <th scope="col">Строка</th>
              {#each analysis.columns as column (column.minterm)}
                <th scope="col" class:is-essential={column.essential}>
                  <span class="qm-col-minterm">m{column.minterm}</span>
                  {#if column.essential}
                    <span class="qm-essential-mark" title="Покрыт единственной строкой">
                      ∗<span class="sr-only"> существенный столбец</span>
                    </span>
                  {/if}
                </th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each analysis.primes as row (row.index)}
              {@const position = result.selected.indexOf(row.index)}
              {@const colorClass = position >= 0 ? `term-${position % 12}` : "term-free"}
              <tr class:is-active={activePrime === row.index} class:is-essential={row.essential}>
                <th scope="row">
                  <button
                    type="button"
                    class={`qm-row-head ${colorClass}`}
                    class:is-active={activePrime === row.index}
                    aria-pressed={activePrime === row.index}
                    onclick={() => onSelect(row.index)}
                    onmouseenter={() => onSelect(row.index)}
                    onmouseleave={leave}
                    onfocus={() => onSelect(row.index)}
                    onblur={blur}
                  >
                    <span class={`term-swatch ${colorClass}`} class:is-empty={position < 0}>
                      {position >= 0 ? position + 1 : ""}
                    </span>
                    <span class="qm-row-label">{row.label}</span>
                    <code class="qm-row-bits">{row.bits}</code>
                    <span class="qm-row-term"><Formula tex={termTex(row)} /></span>
                    {#if row.essential}<span class="tag">существенная</span>{/if}
                  </button>
                </th>
                {#each analysis.columns as column (column.minterm)}
                  {@const covered = row.ones.includes(column.minterm)}
                  {@const linked = activeRow?.ones.includes(column.minterm) ?? false}
                  <td
                    class:is-covered={covered}
                    class:is-essential={column.essential}
                    class:is-linked={linked}
                    title={`${row.label} ${covered ? "покрывает" : "не покрывает"} m${column.minterm}`}
                  >
                    {#if covered}
                      <span class="qm-dot" aria-hidden="true">●</span>
                      <span class="sr-only">покрывает</span>
                    {/if}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <p class="empty">
        {result.form === "dnf" ? "Единиц нет: таблица покрытия пуста." : "Нулей нет: таблица покрытия пуста."}
      </p>
    {/if}
  </section>

  <section class="qm-section">
    <div class="qm-section-head">
      <h3>Точный минимум и жадный выбор</h3>
      {#if analysis.greedy.worse}
        <span class="tag">
          жадный хуже: +{analysis.greedy.excessTerms} терм., +{analysis.greedy.excessLiterals} лит.
        </span>
      {:else if analysis.greedy.terms === result.terms.length && analysis.greedy.literals === result.literals}
        <span class="tag tag-ok">стоимость совпала</span>
      {:else}
        <span class="tag tag-ok">жадный не лучше</span>
      {/if}
    </div>

    <div class="qm-compare-grid">
      <div class="qm-choice">
        <div class="qm-choice-head">
          <span class="eyebrow">{result.form === "dnf" ? "Точный минимум ДНФ" : "Точный минимум КНФ"}</span>
          <span class="qm-metric">{result.terms.length} терм. · {result.literals} лит.</span>
        </div>
        <div class="qm-formula-box"><Formula tex={result.formula} /></div>
        {#if !result.exact}<p class="note">Лимит поиска: это лучшее найденное покрытие.</p>{/if}
        {#if exactSteps.length}
          <ol class="qm-steps">
            {#each exactSteps as step, index}
              <li class="qm-step">
                <span class="qm-step-no">{index + 1}</span>
                <span class="qm-step-body">
                  <span class="qm-step-term">
                    {#if step.term}<Formula tex={termTex(step.term)} />{/if}
                    {#if step.kind === "essential"}<span class="tag">существенная</span>{/if}
                  </span>
                  <span class="qm-step-meta">
                    +{mintermList(step.newOnes)} · осталось {step.remaining.length
                      ? mintermList(step.remaining)
                      : "0"}
                  </span>
                </span>
              </li>
            {/each}
          </ol>
        {:else}
          <p class="qm-step-empty">Покрывать нечего: формула константна.</p>
        {/if}
      </div>

      <div class="qm-choice">
        <div class="qm-choice-head">
          <span class="eyebrow">Жадное покрытие</span>
          <span class="qm-metric">{analysis.greedy.terms} терм. · {analysis.greedy.literals} лит.</span>
        </div>
        <div class="qm-formula-box"><Formula tex={analysis.greedy.formula} /></div>
        {#if greedySteps.length}
          <ol class="qm-steps">
            {#each greedySteps as step, index}
              <li class="qm-step">
                <span class="qm-step-no">{index + 1}</span>
                <span class="qm-step-body">
                  <span class="qm-step-term">
                    {#if step.term}<Formula tex={termTex(step.term)} />{/if}
                  </span>
                  <span class="qm-step-meta">
                    +{mintermList(step.newOnes)} · осталось {step.remaining.length
                      ? mintermList(step.remaining)
                      : "0"}
                  </span>
                </span>
              </li>
            {/each}
          </ol>
        {:else}
          <p class="qm-step-empty">Покрывать нечего: формула константна.</p>
        {/if}
      </div>
    </div>

    {#if analysis.greedy.worse}
      <p class="qm-explain">
        Жадный шаг выбирает самую широкую импликанту по текущим непокрытым единицам и не возвращается
        назад. Здесь это заводит в покрытие дороже точного минимума.
      </p>
    {/if}
  </section>

  <section class="qm-section qm-logic">
    <h3>Петрик и доминирование</h3>
    {#if analysis.columns.length}
      <p class="qm-expression-line">
        <span class="qm-subhead">Произведение Петрика</span>
        <code class="qm-expression">{analysis.petrick.expression}</code>
      </p>
    {/if}
    <p class="qm-explain">{petrickText}</p>
    <p class="qm-explain">{essentialText}</p>
    <p class="qm-explain">{rowDominanceText} {columnDominanceText}</p>
  </section>
</div>
