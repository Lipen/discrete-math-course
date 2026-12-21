<script>
  import { constraintLabel, encodingLabel } from "../../domain/sat/cardinality";
  import GraphView from "./GraphView.svelte";
  import { pluralRu } from "../../domain/counting";
  import { colorPreset, range, scenarioLabel, subscript } from "./model";

  let { current, dpll, walksat, candidate, state, onBit, onTakeModel } = $props();

  const model = $derived(dpll?.model ?? walksat?.model ?? null);
  const constraintBits = $derived.by(() => {
    if (!current || current.scenario !== "constraint" || !current.cardinality) return [];
    return candidate ?? new Array(current.cardinality.inputs.length).fill(false);
  });
  const constraintCount = $derived(constraintBits.filter(Boolean).length);
  const constraintSatisfied = $derived(
    current?.scenario === "constraint" && current.cardinality ? current.cardinality.isSatisfied(constraintBits) : false,
  );
  const constraintThreshold = $derived(
    current?.cardinality ? (current.cardinality.atMostBound ?? current.cardinality.atLeastBound) : null,
  );
  const dpllBits = $derived(
    dpll?.model && current?.cardinality ? current.cardinality.decode(dpll.model).bits : null,
  );
  const manual = $derived(
    candidate !== null && dpllBits !== null && dpllBits.some((bit, index) => bit !== candidate?.[index]),
  );
  const pigeonDecoded = $derived(model && current?.pigeon ? current.pigeon.decode(model) : null);
  const pigeonReason = $derived(current?.pigeon ? current.pigeon.unsatReason() : null);
  const colors = $derived(model && current?.coloring ? current.coloring.decode(model) : null);
  const colorReason = $derived(current?.coloring ? current.coloring.unsatReason() : null);
  const board = $derived(model && current?.queens ? current.queens.decode(model) : null);
  const queenReason = $derived(current?.queens ? current.queens.unsatReason() : null);
  const randomBits = $derived(model && current?.random ? current.random.decode(model) : null);
  const preset = $derived(colorPreset(state.color.preset));
  const reasonKind = $derived(dpll && !dpll.model && !dpll.stats.limitHit ? "bad" : "warn");
</script>

<section class="card sat-panel sat-instance-panel">
  <h2>Экземпляр и кандидат</h2>
  <div id="instance">
    {#if current}
      <div class="sat-instance-head">
        <b>{current.label}</b>
        <span class="sat-pill">{scenarioLabel(current.scenario)}</span>
      </div>

      {#if current.scenario === "constraint" && current.cardinality}
        <div class="sat-bits" role="group" aria-label="Входные переменные">
          {#each constraintBits as on, index (index)}
            <button
              type="button"
              class={`sat-bit${on ? " is-on" : ""}`}
              data-action="bit"
              data-index={String(index)}
              data-focus-key={`bit-${index}`}
              aria-pressed={on ? "true" : "false"}
              aria-label={`x${index + 1}: ${on ? "1" : "0"}`}
              onclick={() => onBit(index)}
            >
              <span class="sat-bit-name">x{subscript(index + 1)}</span>
              <span class="sat-bit-value">{on ? "1" : "0"}</span>
            </button>
          {/each}
        </div>
        <p class="hint">Кандидат — ваш набор значений входных переменных. Клик по биту меняет его, не пересчитывая КНФ и не запуская решатели.</p>

        <div class="sat-meter" role="img" aria-label={`Выбрано ${constraintCount} из ${constraintBits.length}`}>
          <i
            class="sat-meter-fill"
            style={`width: ${(constraintCount / constraintBits.length) * 100}%`}
          ></i>
          {#if constraintThreshold !== null}
            <span
              class="sat-meter-threshold"
              style={`left: ${(constraintThreshold / constraintBits.length) * 100}%`}
            ></span>
          {/if}
        </div>

        <div class="sat-bit-meta">
          <span>
            {current.cardinality.kind === "at-least-1"
              ? constraintLabel(current.cardinality.kind)
              : `${constraintLabel(current.cardinality.kind)} · ${encodingLabel(current.cardinality.encoding)}`}
          </span>
          <span class="sat-bit-count">единиц: {constraintCount} / {constraintBits.length}</span>
        </div>

        <div class={`callout ${constraintSatisfied ? "ok" : "bad"}`}>
          {constraintSatisfied
            ? `Кандидат удовлетворяет ограничению: ${constraintCount} ${pluralRu(constraintCount, "единица", "единицы", "единиц")}.`
            : `Кандидат нарушает ограничение: ${constraintCount} ${pluralRu(constraintCount, "единица", "единицы", "единиц")}.`}
        </div>

        {#if dpll?.model}
          <div class="sat-instance-actions">
            <span class="sat-muted">{manual ? "пример кандидата" : "модель DPLL"}</span>
            <button
              type="button"
              class="ghost"
              data-action="take-model"
              data-focus-key="take-model"
              onclick={onTakeModel}
            >Взять модель DPLL</button>
          </div>
        {/if}
      {:else if current.scenario === "pigeon" && current.pigeon}
        <div
          class="sat-pigeon"
          style={`grid-template-columns: 34px repeat(${current.pigeon.holes}, 1fr)`}
        >
          <span class="sat-pigeon-head"></span>
          {#each range(current.pigeon.holes) as h (h)}
            <span class="sat-pigeon-head">h{h + 1}</span>
          {/each}
          {#each range(current.pigeon.pigeons) as p (p)}
            <span class="sat-pigeon-head">p{p + 1}</span>
            {#each range(current.pigeon.holes) as h (h)}
              <span class={`sat-pigeon-cell${pigeonDecoded?.[p]?.[h] ? " is-on" : ""}`}>
                {pigeonDecoded?.[p]?.[h] ? "●" : ""}
              </span>
            {/each}
          {/each}
        </div>
        {#if pigeonReason}
          <div class={`callout ${reasonKind}`}>{pigeonReason}</div>
        {/if}
      {:else if current.scenario === "color" && current.coloring}
        <GraphView {preset} {colors} />
        {#if colors}
          <div class="sat-legend">
            {#each range(current.coloring.colors) as c (c)}
              <span class="sat-legend-item">
                <i class={`sat-dot term-${c % 12}`}></i>
                <span>цвет {c + 1}</span>
              </span>
            {/each}
          </div>
        {/if}
        {#if colorReason}
          <div class={`callout ${reasonKind}`}>{colorReason}</div>
        {/if}
      {:else if current.scenario === "queens" && current.queens}
        <div class="sat-board" style={`grid-template-columns: repeat(${current.queens.n}, 1fr)`}>
          {#each range(current.queens.n) as r (r)}
            {#each range(current.queens.n) as c (c)}
              <span
                class={`sat-board-cell${(r + c) % 2 ? " is-dark" : ""}${board?.[r]?.[c] ? " is-queen" : ""}`}
              >{board?.[r]?.[c] ? "♛" : ""}</span>
            {/each}
          {/each}
        </div>
        {#if queenReason}
          <div class={`callout ${reasonKind}`}>{queenReason}</div>
        {/if}
      {:else if current.scenario === "random" && current.random}
        <div class="sat-density">
          <i
            class="sat-density-fill"
            style={`width: ${Math.min(100, ((current.random.m / current.random.n) / 8) * 100)}%`}
          ></i>
        </div>
        <div class="sat-bit-meta">
          <span>плотность m / n</span>
          <span class="sat-bit-count">{(current.random.m / current.random.n).toFixed(2)}</span>
        </div>
        {#if randomBits}
          <div class="sat-bits sat-bits-static">
            {#each randomBits as on, index (index)}
              <span class={`sat-bit${on ? " is-on" : ""}`} aria-label={`x${index + 1}: ${on ? "1" : "0"}`}>
                <span class="sat-bit-name">x{subscript(index + 1)}</span>
                <span class="sat-bit-value">{on ? "1" : "0"}</span>
              </span>
            {/each}
          </div>
        {/if}
      {/if}
    {/if}
  </div>
</section>
