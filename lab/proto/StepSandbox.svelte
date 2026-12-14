<script>
  import Controls from "./Controls.svelte";
  import Formula from "./Formula.svelte";
  import KMap from "./KMap.svelte";
  import SolutionSwitch from "./SolutionSwitch.svelte";

  let { state, result, actions } = $props();
  const stepIndex = $derived(Math.min(state.step, result.steps.length - 1));
  const step = $derived(result.steps[stepIndex]);
  const done = $derived(step.kind === "done");
  const highlight = $derived(step.term ? step.term.covers : []);
  const activeStepPrime = $derived(step.term ? result.primes.indexOf(step.term) : -1);
  const chosenSoFar = $derived(
    result.steps
      .slice(0, stepIndex + 1)
      .flatMap((item) => (item.term ? [result.primes.indexOf(item.term)] : [])),
  );
</script>

<section class="variant step-sandbox">
  <div class="step-grid">
    <div class="panel map-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Шаговая песочница</div>
          <h2>Покрытие единиц</h2>
        </div>
        <Controls {state} {actions} />
      </div>
      <KMap
        model={state}
        primes={result.primes}
        selected={chosenSoFar}
        activePrime={activeStepPrime}
        {highlight}
        covered={step.coveredBefore}
        newOnes={step.newOnes}
        remaining={step.remaining}
        onCell={(minterm, shift) => actions.toggleCell(minterm, shift)}
        onLayer={actions.setLayer}
      />
    </div>

    <aside class="step-side panel">
      <div class="eyebrow">
        {done ? "Готово" : step.kind === "essential" ? (result.form === "dnf" ? "Существенная импликанта" : "Существенная импликата") : "Выбор покрытия"}
      </div>
      {#if step.term}
        <Formula tex={result.form === "dnf" ? step.term.term : step.term.clause} display />
        <p class="note">
          Новые {result.form === "dnf" ? "единицы" : "нули"}: {step.newOnes.length ? step.newOnes.map((m) => `m_${m}`).join(", ") : "—"}.
          {#if step.remaining.length}
            Осталось покрыть: {step.remaining.map((m) => `m_${m}`).join(", ")}.
          {:else}
            Все {result.form === "dnf" ? "единицы" : "нули"} покрыты.
          {/if}
        </p>
      {:else}
        <Formula tex={step.formula} display />
      {/if}

      <div class="running-formula">
        <span class="control-label">Накопленная формула</span>
        <Formula tex={step.formula} />
      </div>
      <SolutionSwitch {result} onSelect={actions.setSolution} />

      <div class="step-rail" aria-label="Шаги покрытия">
        {#each result.steps as _item, index}
          <button
            type="button"
            class:active={index === stepIndex}
            aria-label={`Шаг ${index + 1}`}
            onclick={() => actions.setStep(index)}
          >{index + 1}</button>
        {/each}
      </div>

      <div class="step-nav">
        <button type="button" onclick={actions.prevStep} disabled={stepIndex === 0}>← Назад</button>
        <button
          type="button"
          onclick={actions.nextStep}
          disabled={stepIndex >= result.steps.length - 1}
        >Вперёд →</button>
      </div>
    </aside>
  </div>
</section>
