<script>
  import Controls from "./Controls.svelte";
  import Formula from "./Formula.svelte";
  import KMap from "./KMap.svelte";
  import PrimeList from "./PrimeList.svelte";
  import SolutionSwitch from "./SolutionSwitch.svelte";
  import TermFormula from "./TermFormula.svelte";

  let { state, result, actions } = $props();
  const activePrime = $derived(result.primes[state.activePrime] ?? null);
  const highlight = $derived(activePrime?.covers ?? []);
</script>

<section class="variant workbench">
  <div class="workbench-grid">
    <div class="panel map-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Рабочий стол</div>
          <h2>Карта функции</h2>
        </div>
        <Controls {state} {actions} />
      </div>
      <KMap
        model={state}
        primes={result.primes}
        selected={result.selected}
        activePrime={state.activePrime}
        {highlight}
        onCell={(minterm, shift) => actions.toggleCell(minterm, shift)}
        onLayer={actions.setLayer}
      />
    </div>

    <aside class="workbench-side">
      <div class="panel formula-panel">
        <div class="eyebrow">{result.form === "dnf" ? "Минимум ДНФ" : "Минимум КНФ"}</div>
        <TermFormula result={result} activePrime={state.activePrime} onSelect={actions.selectPrime} />
        <SolutionSwitch {result} onSelect={actions.setSolution} />
        {#if !result.exact}
          <p class="note">Лимит поиска: показано лучшее найденное покрытие.</p>
        {/if}
        {#if activePrime}
          <div class="selected-prime">
            <span class="selected-label">{result.form === "dnf" ? "выбранная импликанта" : "выбранная импликата"}</span>
            <Formula tex={result.form === "dnf" ? activePrime.term : activePrime.clause} />
            {#if activePrime.essential}<span class="tag">существенная</span>{/if}
          </div>
        {/if}
      </div>

      <div class="panel primes-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">{result.form === "dnf" ? "Простые импликанты" : "Простые импликаты"}</div>
            <h3>{result.form === "dnf" ? "Покрытие единиц" : "Покрытие нулей"}</h3>
          </div>
        </div>
        <PrimeList {result} selected={result.selected} activePrime={state.activePrime} onSelect={actions.selectPrime} />
      </div>
    </aside>
  </div>
</section>
