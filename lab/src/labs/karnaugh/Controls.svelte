<script>
  import { PRESETS } from "./domain";
  import Segmented from "../shared/Segmented.svelte";

  let { state, actions, compact = false } = $props();
  const current = $derived(PRESETS.find((preset) => preset.id === state.preset)?.label ?? "своя карта");
  const arities = [2, 3, 4, 5, 6].map((n) => ({ id: n, label: String(n) }));
  const forms = [
    { id: "dnf", label: "ДНФ" },
    { id: "cnf", label: "КНФ" },
  ];
</script>

<div class="controls" class:compact>
  <div class="control-group">
    <span class="control-label">Переменные</span>
    <Segmented options={arities} value={state.n} onChange={(n) => actions.setN(Number(n))} label="Число переменных" />
  </div>
  <div class="control-group form-control">
    <span class="control-label">Форма</span>
    <Segmented options={forms} value={state.form} onChange={actions.setForm} label="Форма минимума" />
  </div>
  <div class="control-group sample-control">
    <span class="control-label">Функция</span>
    <button
      type="button"
      class="sample-button"
      aria-label={state.preset === "custom" ? "Выбрать готовую функцию" : `Функция ${current}. Сменить образец`}
      onclick={() => actions.openPicker()}
    >
      {#if state.preset === "custom"}
        <span class="sample-name">Выбрать готовую</span>
      {:else}
        <span class="sample-name">{current}</span>
        <span class="sample-open">сменить образец</span>
      {/if}
    </button>
  </div>
  <div class="control-group action-control">
    <span class="control-label">Таблица</span>
    <div class="seg" role="group" aria-label="Заполнение таблицы">
      <button type="button" onclick={() => actions.fill(0)}>все 0</button>
      <button type="button" onclick={() => actions.fill(1)}>все 1</button>
      <button type="button" onclick={() => actions.reset()}>сброс</button>
    </div>
  </div>
</div>
