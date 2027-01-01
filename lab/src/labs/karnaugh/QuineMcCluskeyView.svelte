<script>
  import Formula from "../shared/Formula.svelte";
  import SolutionSwitch from "./SolutionSwitch.svelte";

  let {
    analysis,
    result,
    activePrime = -1,
    onSelect = () => {},
    onClear = () => {},
    onSolution = () => {},
  } = $props();

  const activeRow = $derived(analysis.primes.find((row) => row.index === activePrime) ?? null);
  const exactSteps = $derived(result.steps.filter((step) => step.kind !== "done"));
  const greedySteps = $derived(analysis.greedy.steps.filter((step) => step.kind !== "done"));
  const targetLabel = $derived(result.form === "dnf" ? "единиц" : "нулей");
  const targetAccusative = $derived(result.form === "dnf" ? "единицы" : "нули");
  const primeGenitive = $derived(result.form === "dnf" ? "импликант" : "импликат");
  const primePlural = $derived(result.form === "dnf" ? "импликанты" : "импликаты");
  const greedyTerm = $derived(result.form === "dnf" ? "импликанту" : "импликату");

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
    return `Строки: ${shown.join("; ")}${more}. Доминирующая строка покрывает все её ${targetAccusative} и не дороже, поэтому доминируемую можно снять.`;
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

  function bitsWithDropped(bits, resultBits) {
    return [...bits].map((ch, index) => ({ ch, dropped: resultBits[index] === "-" }));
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
  <section class="qm-overview">
    <p class="qm-intro">
      На каждом раунде склеиваются пары наборов, которые отличаются ровно одним битом: на месте различия
      появляется «−», и переменная исчезает из терма.
    </p>
    <div class="qm-stats">
      <div class="qm-stat">
        <b>{analysis.included.length}</b>
        <span>наборов в работе</span>
      </div>
      <div class="qm-stat">
        <b>{analysis.primes.length}</b>
        <span>простых {primeGenitive}</span>
      </div>
      <div class="qm-stat">
        <b>{analysis.essentialPrimes.length}</b>
        <span>существенных строк</span>
      </div>
      <div class="qm-stat">
        <b>{result.terms.length}</b>
        <span>термов · {result.literals} лит.</span>
      </div>
    </div>
    <div class="qm-legend" aria-label="Обозначения">
      <span class="qm-legend-item"><i class="is-used">011</i> склеен в следующем раунде</span>
      <span class="qm-legend-item"><i class="is-prime">-11</i> простая: склеивать больше не с чем</span>
      <span class="qm-legend-item"><i>−</i> свободная переменная</span>
      <span class="qm-legend-item">вес — число единиц в наборе</span>
    </div>
  </section>

  <section class="qm-section">
    <div class="qm-section-head">
      <div class="qm-section-title">
        <span class="qm-step-badge">1</span>
        <h3>Склейки по раундам</h3>
      </div>
      <span class="qm-hint">{analysis.included.length} наборов · раундов: {analysis.rounds.length}</span>
    </div>

    {#if analysis.rounds.length}
      {#each analysis.rounds as round (round.index)}
        {@const termCount = round.groups.reduce((sum, group) => sum + group.terms.length, 0)}
        <div class="qm-round">
          <div class="qm-round-head">
            <span class="qm-round-title">Раунд {round.index + 1}</span>
            <span class="qm-round-meta">
              {termCount} термов · групп {round.groups.length} · склеек {round.glues.length}
            </span>
          </div>

          <div class="qm-groups">
            {#each round.groups as group (group.weight)}
              <div class="qm-group">
                <span class="qm-weight" title="Число единиц в двоичной записи">вес {group.weight}</span>
                <div class="qm-terms">
                  {#each group.terms as term (term.bits)}
                    {@const isPrime = !term.used && term.ones.length > 0}
                    <span
                      class={`qm-term ${term.used ? "is-used" : isPrime ? "is-prime" : "is-xonly"}`}
                      title={term.used
                        ? `${term.bits} склеен в следующем раунде`
                        : term.ones.length
                          ? `покрывает ${mintermList(term.ones)}`
                          : `не покрывает ${targetLabel}`}
                    >
                      <code>{term.bits}</code>
                      <span class="qm-term-meta">
                        {#if term.ones.length}{mintermList(term.ones)}{:else}без {targetLabel}{/if}
                      </span>
                      {#if isPrime}
                        <span class="qm-badge">простая</span>
                      {:else if term.used}
                        <span class="qm-badge qm-badge-used">склеен</span>
                      {/if}
                    </span>
                  {/each}
                </div>
              </div>
            {/each}
          </div>

          {#if round.glues.length}
            <details class="qm-glues-box" open={round.glues.length <= 10}>
              <summary>Склеенные пары: {round.glues.length}</summary>
              <div class="qm-glues">
                {#each round.glues as glue, index (index)}
                  <span class="qm-glue">
                    <span class="qm-glue-bits">
                      {#each bitsWithDropped(glue.a, glue.result) as bit}
                        <span class:is-dropped={bit.dropped}>{bit.ch}</span>
                      {/each}
                    </span>
                    <span class="qm-glue-op">+</span>
                    <span class="qm-glue-bits">
                      {#each bitsWithDropped(glue.b, glue.result) as bit}
                        <span class:is-dropped={bit.dropped}>{bit.ch}</span>
                      {/each}
                    </span>
                    <span class="qm-glue-op">→</span>
                    <span class="qm-glue-bits is-result">
                      {#each bitsWithDropped(glue.result, glue.result) as bit}
                        <span class:is-dropped={bit.dropped}>{bit.ch}</span>
                      {/each}
                    </span>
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
  </section>

  <section class="qm-section">
    <div class="qm-section-head">
      <div class="qm-section-title">
        <span class="qm-step-badge">2</span>
        <h3>Простые {primePlural}</h3>
      </div>
      <span class="qm-hint">термы, которые больше не склеиваются</span>
    </div>

    {#if analysis.primes.length}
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
            <span class="qm-survivor-head">
              <span class="qm-survivor-label">{row.label}</span>
              <code>{row.bits}</code>
              {#if row.essential}<span class="tag">существенная</span>{/if}
              <span class={`term-swatch qm-survivor-swatch ${colorClass}`} class:is-empty={position < 0}>
                {position >= 0 ? position + 1 : ""}
              </span>
            </span>
            <span class="qm-survivor-formula"><Formula tex={termTex(row)} /></span>
            <span class="qm-survivor-covers">{mintermList(row.ones)}</span>
          </button>
        {/each}
      </div>
    {:else}
      <p class="empty">Простых {primeGenitive} нет: функция константна.</p>
    {/if}
  </section>

  <section class="qm-section">
    <div class="qm-section-head">
      <div class="qm-section-title">
        <span class="qm-step-badge">3</span>
        <h3>Таблица покрытия</h3>
      </div>
      <span class="qm-hint">∗ — столбец покрыт единственной строкой</span>
    </div>

    {#if analysis.primes.length && analysis.columns.length}
      <div class="qm-table-wrap">
        <table class="qm-coverage">
          <caption class="sr-only">Покрытие {targetLabel} простыми {primeGenitive}ами</caption>
          <thead>
            <tr>
              <th scope="col">{result.form === "dnf" ? "Импликанта" : "Импликата"}</th>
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
      <div class="qm-section-title">
        <span class="qm-step-badge">4</span>
        <h3>Точный минимум и жадный выбор</h3>
      </div>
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
        <SolutionSwitch {result} onSelect={onSolution} />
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
                    добавляет {mintermList(step.newOnes)} · осталось {step.remaining.length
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
                    добавляет {mintermList(step.newOnes)} · осталось {step.remaining.length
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
        Жадный шаг выбирает самую широкую {greedyTerm} по текущим непокрытым наборам и не возвращается
        назад. Здесь это заводит в покрытие дороже точного минимума.
      </p>
    {/if}
  </section>

  <details class="qm-logic qm-section">
    <summary class="qm-logic-summary">
      <span class="qm-logic-title">Почему это минимум</span>
      <span class="qm-hint">доминирование и произведение Петрика</span>
    </summary>
    <div class="qm-logic-body">
      {#if analysis.columns.length}
        <div class="qm-logic-block">
          <span class="qm-subhead">Произведение Петрика</span>
          <code class="qm-expression">{analysis.petrick.expression}</code>
          <p class="qm-explain">{petrickText}</p>
        </div>
      {:else}
        <p class="qm-explain">{petrickText}</p>
      {/if}
      <div class="qm-logic-block">
        <span class="qm-subhead">Существенные строки и столбцы</span>
        <p class="qm-explain">{essentialText}</p>
      </div>
      <div class="qm-logic-block">
        <span class="qm-subhead">Доминирование</span>
        <p class="qm-explain">{rowDominanceText}</p>
        <p class="qm-explain">{columnDominanceText}</p>
      </div>
    </div>
  </details>
</div>
