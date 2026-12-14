<script>
  import Controls from "./Controls.svelte";
 import CubeView from "./CubeView.svelte";
  import Formula from "./Formula.svelte";
  import KMap from "./KMap.svelte";
  import PrimeList from "./PrimeList.svelte";
  import SolutionSwitch from "./SolutionSwitch.svelte";
  import TermFormula from "./TermFormula.svelte";
  import TruthTable from "./TruthTable.svelte";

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
      <div class="view-switch-row">
        <div class="seg" role="group" aria-label="Представление функции">
          <button
            type="button"
            class:active={state.view === "map"}
            aria-pressed={state.view === "map"}
            onclick={() => actions.setView("map")}
          >Карта</button>
          <button
            type="button"
            class:active={state.view === "truth"}
            aria-pressed={state.view === "truth"}
            onclick={() => actions.setView("truth")}
          >Таблица</button>
          <button
            type="button"
            class:active={state.view === "cube"}
            aria-pressed={state.view === "cube"}
            onclick={() => actions.setView("cube")}
          >Куб</button>
        </div>
      </div>
      {#if state.view === "map"}
        <KMap
          model={state}
          primes={result.primes}
          selected={result.selected}
          activePrime={state.activePrime}
          {highlight}
          onCell={(minterm, shift) => actions.toggleCell(minterm, shift)}
          onLayer={actions.setLayer}
        />
      {:else if state.view === "truth"}
        <TruthTable model={state} onCell={(minterm, shift) => actions.toggleCell(minterm, shift)} />
      {:else}
        <CubeView
          model={state}
          primes={result.primes}
          selected={result.selected}
          activePrime={state.activePrime}
          onLayer={actions.setLayer}
        />
      {/if}
    </div>

    <aside class="workbench-side">
      <div class="panel formula-panel">
        <div class="eyebrow">{result.form === "dnf" ? "Минимум ДНФ" : "Минимум КНФ"}</div>
        <TermFormula result={result} activePrime={state.activePrime} onSelect={actions.selectPrime} onClear={actions.clearPrime} />
        <SolutionSwitch {result} onSelect={actions.setSolution} />
        {#if !result.exact}
          <p class="note">Лимит поиска: показано лучшее найденное покрытие.</p>
        {/if}
      </div>

      <div class="panel primes-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">{result.form === "dnf" ? "Простые импликанты" : "Простые импликаты"}</div>
            <h3>{result.form === "dnf" ? "Покрытие единиц" : "Покрытие нулей"}</h3>
          </div>
        </div>
        <PrimeList {result} selected={result.selected} activePrime={state.activePrime} onSelect={actions.selectPrime} onClear={actions.clearPrime} />
      </div>
    </aside>
  </div>
</section>
