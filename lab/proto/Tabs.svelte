<script>
  import Controls from "./Controls.svelte";
  import Formula from "./Formula.svelte";
  import KMap from "./KMap.svelte";
  import PrimeList from "./PrimeList.svelte";

  let { model, result, actions } = $props();
  let tab = $state("map");
  const tabs = [
    { id: "map", label: "Карта" },
    { id: "primes", label: "Импликанты" },
    { id: "formula", label: "Формула" },
    { id: "theory", label: "Теория" },
  ];
  const activePrime = $derived(result.primes[model.activePrime] ?? null);
  const highlight = $derived(activePrime?.covers ?? []);
</script>

<section class="variant tabs-variant">
  <div class="tabs-top panel">
    <Controls state={model} {actions} />
    <div class="tabbar" role="tablist" aria-label="Стороны карты Карно">
      {#each tabs as item}
        <button
          type="button"
          role="tab"
          class:active={tab === item.id}
          aria-selected={tab === item.id}
          onclick={() => (tab = item.id)}
        >{item.label}</button>
      {/each}
    </div>
  </div>

  <div class="tab-body">
    {#if tab === "map"}
      <div class="panel map-panel">
        <KMap state={model} {highlight} onCell={(minterm, shift) => actions.toggleCell(minterm, shift)} onLayer={actions.setLayer} />
      </div>
    {:else if tab === "primes"}
      <div class="tabs-primes">
        <div class="panel">
          <PrimeList {result} activePrime={model.activePrime} onSelect={actions.selectPrime} />
        </div>
        <div class="panel prime-detail">
          {#if activePrime}
            <div class="eyebrow">Выбранная импликанта</div>
            <Formula tex={activePrime.term} display />
            <p class="note">Покрывает единицы {activePrime.ones.map((minterm) => `m_${minterm}`).join(", ")}.</p>
            {#if activePrime.essential}
              <p class="note">Существенная: хотя бы одна единица покрыта только ею.</p>
            {:else}
              <p class="note">Несущественная: её единицы покрываются и другими импликантами.</p>
            {/if}
          {:else}
            <p class="note">Простых импликантов нет.</p>
          {/if}
        </div>
      </div>
    {:else if tab === "formula"}
      <div class="formula-card panel">
        <div class="eyebrow">{result.exact ? "Точный минимум" : "Приближение (лимит поиска)"}</div>
        <Formula tex={result.formula} display />
        <div class="formula-terms">
          {#each result.terms as term}
            <button
              type="button"
              class="formula-term"
              onclick={() => actions.selectPrime(result.primes.indexOf(term))}
            ><Formula tex={term.term} /></button>
          {/each}
        </div>
        {#if result.greedyFormula !== result.formula}
          <p class="note">Жадное покрытие: <Formula tex={result.greedyFormula} />.</p>
        {/if}
      </div>
    {:else}
      <div class="theory-card panel">
        <div class="eyebrow">Теория</div>
        <h2>Почему клетки склеиваются</h2>
        <p>
          Соседние клетки карты отличаются одной переменной. Поэтому два соседних произведения
          <Formula tex={"x_1 \\neg x_2"} /> и <Formula tex="x_1 x_2" /> склеиваются в <Formula tex="x_1" />:
          литерал, который меняется, исчезает.
        </p>
        <p>
          Простая импликанта — максимальный куб из <Formula tex="1" /> и <Formula tex="X" />.
          Существенная импликанта покрывает единицу, которую не покрывает больше никто.
          Точный минимум — минимальное по числу термов и литералов покрытие всех единиц простыми импликантами.
        </p>
        <p>
          Импликанта не обязана состоять только из соседних пар: куб <Formula tex="2^k" /> клеток
          задаёт произведение <Formula tex="n-k" /> переменных.
        </p>
      </div>
    {/if}
  </div>
</section>
