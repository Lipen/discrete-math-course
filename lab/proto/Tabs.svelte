<script>
  import Controls from "./Controls.svelte";
  import Formula from "./Formula.svelte";
  import KMap from "./KMap.svelte";
  import PrimeList from "./PrimeList.svelte";
  import SolutionSwitch from "./SolutionSwitch.svelte";
  import TermFormula from "./TermFormula.svelte";
  import TruthTable from "./TruthTable.svelte";

  let { model, result, actions } = $props();
  let tab = $state("map");
  const tabs = [
    { id: "map", label: "Карта" },
    { id: "primes", label: "Импликанты" },
    { id: "formula", label: "Формула" },
    { id: "truth", label: "Таблица" },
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
        <KMap
          model={model}
          primes={result.primes}
          selected={result.selected}
          activePrime={model.activePrime}
          {highlight}
          onCell={(minterm, shift) => actions.toggleCell(minterm, shift)}
          onLayer={actions.setLayer}
        />
      </div>
    {:else if tab === "primes"}
      <div class="tabs-primes">
        <div class="panel">
          <PrimeList {result} selected={result.selected} activePrime={model.activePrime} onSelect={actions.selectPrime} onClear={actions.clearPrime} />
        </div>
        <div class="panel prime-detail">
          {#if activePrime}
            <div class="eyebrow">{result.form === "dnf" ? "Выбранная импликанта" : "Выбранная импликата"}</div>
            <Formula tex={result.form === "dnf" ? activePrime.term : activePrime.clause} display />
            <p class="note">Покрывает {result.form === "dnf" ? "единицы" : "нули"} {activePrime.ones.map((minterm) => `m_${minterm}`).join(", ")}.</p>
            {#if activePrime.essential}
              <p class="note">Существенная: входит в каждый минимальный набор; хотя бы один {result.form === "dnf" ? "единица" : "нуль"} покрыт только ею.</p>
            {:else if result.exact && result.solutions.length > 1}
              <p class="note">Несущественная: входит в одни минимальные варианты и не входит в другие; переключайте вкладки вариантов.</p>
            {:else}
              <p class="note">Несущественная: её {result.form === "dnf" ? "единицы покрываются" : "нули покрываются"} и другими {result.form === "dnf" ? "импликантами" : "импликатами"}.</p>
            {/if}
          {:else}
            <p class="note">{result.primes.length ? "Наведите на импликанту, чтобы увидеть её покрытие." : (result.form === "dnf" ? "Простых импликантов нет." : "Простых импликат нет.")}</p>
          {/if}
        </div>
      </div>
    {:else if tab === "truth"}
      <div class="panel">
        <div class="eyebrow">Таблица истинности</div>
        <TruthTable model={model} onCell={(minterm, shift) => actions.toggleCell(minterm, shift)} />
      </div>
    {:else if tab === "formula"}
      <div class="formula-card panel">
        <div class="eyebrow">{result.exact ? "Точный минимум" : "Приближение (лимит поиска)"}</div>
        <TermFormula result={result} activePrime={model.activePrime} onSelect={actions.selectPrime} onClear={actions.clearPrime} />
        <SolutionSwitch {result} onSelect={actions.setSolution} />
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
        {#if result.form === "cnf"}
          <p class="note">Для КНФ то же рассуждение идёт на нулях: клауза — дополнение куба, а минимум — произведение клауз.</p>
        {/if}
      </div>
    {/if}
  </div>
</section>
