<script>
  import Controls from "./Controls.svelte";
  import Formula from "./Formula.svelte";
  import KMap from "./KMap.svelte";
  import PrimeList from "./PrimeList.svelte";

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
      <KMap {state} {highlight} onCell={(minterm, shift) => actions.toggleCell(minterm, shift)} onLayer={actions.setLayer} />
    </div>

    <aside class="workbench-side">
      <div class="panel formula-panel">
        <div class="eyebrow">Минимум ДНФ</div>
        <Formula tex={result.formula} display />
        {#if !result.exact}
          <p class="note">Лимит поиска: показано лучшее найденное покрытие.</p>
        {/if}
        {#if activePrime}
          <div class="selected-prime">
            <span class="selected-label">выбранная импликанта</span>
            <Formula tex={activePrime.term} />
            {#if activePrime.essential}<span class="tag">существенная</span>{/if}
          </div>
        {/if}
      </div>

      <div class="panel primes-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Простые импликанты</div>
            <h3>Покрытие единиц</h3>
          </div>
        </div>
        <PrimeList {result} activePrime={state.activePrime} onSelect={actions.selectPrime} />
      </div>
    </aside>
  </div>
</section>
