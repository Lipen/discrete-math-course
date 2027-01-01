<script>
  import Panel from "../shared/Panel.svelte";
  import Controls from "./Controls.svelte";
  import CubeView from "./CubeView.svelte";
  import KMap from "./KMap.svelte";
  import PrimeList from "./PrimeList.svelte";
  import QuineMcCluskeyView from "./QuineMcCluskeyView.svelte";
  import SolutionSwitch from "./SolutionSwitch.svelte";
  import TermFormula from "./TermFormula.svelte";
  import TruthTable from "./TruthTable.svelte";

  let { state, result, qm, actions } = $props();
  const activePrime = $derived(result.primes[state.activePrime] ?? null);
  const highlight = $derived(activePrime?.covers ?? []);
</script>

<section class="variant workbench">
  <Panel class="workbench-toolbar">
    <Controls {state} {actions} />
  </Panel>
  <div class="workbench-grid" class:is-qm={state.view === "qm"}>
    <Panel class="map-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Рабочий стол</div>
          <h2>{state.view === "qm" ? "Квайн — МакКласки" : "Карта функции"}</h2>
        </div>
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
          <button
            type="button"
            class:active={state.view === "qm"}
            aria-pressed={state.view === "qm"}
            aria-label="Квайн — МакКласки"
            title="Квайн — МакКласки: склейки, таблица покрытия, Петрик"
            onclick={() => actions.setView("qm")}
          >QM</button>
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
      {:else if state.view === "cube"}
        <CubeView
          model={state}
          primes={result.primes}
          selected={result.selected}
          activePrime={state.activePrime}
          onLayer={actions.setLayer}
        />
      {:else if qm}
        <QuineMcCluskeyView
          analysis={qm}
          {result}
          activePrime={state.activePrime}
          onSelect={actions.selectPrime}
          onClear={actions.clearPrime}
          onSolution={actions.setSolution}
        />
      {/if}
    </Panel>

    {#if state.view !== "qm"}
      <aside class="workbench-side">
      <Panel class="formula-panel">
        <div class="eyebrow">{result.form === "dnf" ? "Минимум ДНФ" : "Минимум КНФ"}</div>
        <TermFormula result={result} activePrime={state.activePrime} onSelect={actions.selectPrime} onClear={actions.clearPrime} />
        <SolutionSwitch {result} onSelect={actions.setSolution} />
        {#if !result.exact}
          <p class="note">Лимит поиска: показано лучшее найденное покрытие.</p>
        {/if}
      </Panel>

      <Panel class="primes-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">{result.form === "dnf" ? "Простые импликанты" : "Простые импликаты"}</div>
            <h3>{result.form === "dnf" ? "Покрытие единиц" : "Покрытие нулей"}</h3>
          </div>
        </div>
        <PrimeList {result} selected={result.selected} activePrime={state.activePrime} onSelect={actions.selectPrime} onClear={actions.clearPrime} />
        </Panel>
      </aside>
    {/if}
  </div>
</section>
