<script>
  import { COLOR_PRESETS, HINTS, KINDS } from "./model";
  import SelectField from "./SelectField.svelte";

  let { state, onFieldChange, onRandomSeed } = $props();

  const options = (values) => values.map((value) => ({ value, text: String(value) }));
  const constraintNOptions = options([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const kindOptions = KINDS.map(([value, text]) => ({ value, text }));
  const pigeonOptions = options([2, 3, 4]);
  const holeOptions = options([2, 3]);
  const colorCountOptions = options([2, 3, 4, 5]);
  const queenOptions = options([2, 3, 4, 5, 6]);
  const randomNOptions = options([5, 6, 7, 8, 9, 10, 11, 12]);
  const randomMOptions = options([6, 8, 10, 12, 16, 20, 24, 30, 40]);
  const colorPresetOptions = COLOR_PRESETS.map((preset) => ({ value: preset.id, text: preset.label }));

  const kOptions = $derived(
    state.scenario === "constraint"
      ? options(Array.from({ length: state.constraint.n + 1 }, (_, index) => index))
      : [],
  );
</script>

<section class="card sat-controls-card">
  <div class="sat-controls-head">
    <h2>Сценарий и параметры</h2>
    <span class="sat-controls-note">Изменения пересобирают КНФ и запускают оба солвера.</span>
  </div>
  <div id="controls">
    <div class="sat-control-row">
      {#if state.scenario === "constraint"}
        <SelectField
          label="Переменных"
          ariaLabel="Число переменных"
          field="constraint-n"
          value={state.constraint.n}
          options={constraintNOptions}
          onChange={onFieldChange}
        />
        <SelectField
          label="Ограничение"
          ariaLabel="Тип ограничения"
          field="constraint-kind"
          value={state.constraint.kind}
          options={kindOptions}
          onChange={onFieldChange}
        />
        {#if ["at-most-k", "at-least-k", "exactly-k"].includes(state.constraint.kind)}
          <SelectField
            label="k"
            ariaLabel="Граница k"
            field="constraint-k"
            value={state.constraint.k}
            options={kOptions}
            onChange={onFieldChange}
          />
        {:else}
          <div class="field">
            <span class="field-label">k</span>
            <span class="sat-static">1</span>
          </div>
        {/if}
      {:else if state.scenario === "pigeon"}
        <SelectField
          label="Голубей"
          ariaLabel="Число голубей"
          field="pigeon-p"
          value={state.pigeon.pigeons}
          options={pigeonOptions}
          onChange={onFieldChange}
        />
        <SelectField
          label="Нор"
          ariaLabel="Число нор"
          field="pigeon-h"
          value={state.pigeon.holes}
          options={holeOptions}
          onChange={onFieldChange}
        />
      {:else if state.scenario === "color"}
        <SelectField
          label="Граф"
          ariaLabel="Граф"
          field="color-preset"
          value={state.color.preset}
          options={colorPresetOptions}
          onChange={onFieldChange}
        />
        <SelectField
          label="Цветов"
          ariaLabel="Число цветов"
          field="color-colors"
          value={state.color.colors}
          options={colorCountOptions}
          onChange={onFieldChange}
        />
      {:else if state.scenario === "queens"}
        <SelectField
          label="Ферзей"
          ariaLabel="Число ферзей"
          field="queen-n"
          value={state.queens.n}
          options={queenOptions}
          onChange={onFieldChange}
        />
      {:else}
        <SelectField
          label="Переменных"
          ariaLabel="Число переменных"
          field="random-n"
          value={state.random.n}
          options={randomNOptions}
          onChange={onFieldChange}
        />
        <SelectField
          label="Дизъюнктов"
          ariaLabel="Число дизъюнктов"
          field="random-m"
          value={state.random.m}
          options={randomMOptions}
          onChange={onFieldChange}
        />
        <div class="field">
          <span class="field-label">Зерно</span>
          <button
            type="button"
            class="ghost"
            data-action="random-seed"
            data-focus-key="random-seed"
            onclick={onRandomSeed}
          >Новый экземпляр</button>
        </div>
      {/if}
    </div>
    <p class="hint">{HINTS[state.scenario]}</p>
  </div>
</section>
