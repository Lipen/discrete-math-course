<script>
  import { PRESETS } from "./domain";

  let { state, actions, compact = false } = $props();
  const current = $derived(PRESETS.find((preset) => preset.id === state.preset)?.label ?? "своя карта");
</script>

<div class="controls" class:compact>
  <div class="control-group">
    <span class="control-label">Переменные</span>
    <div class="seg" role="group" aria-label="Число переменных">
      {#each [2, 3, 4, 5, 6] as count}
        <button
          type="button"
          class:active={state.n === count}
          aria-pressed={state.n === count}
          onclick={() => actions.setN(count)}
        >{count}</button>
      {/each}
    </div>
  </div>
  <div class="control-group form-control">
    <span class="control-label">Форма</span>
    <div class="seg" role="group" aria-label="Форма минимума">
      <button
        type="button"
        class:active={state.form === "dnf"}
        aria-pressed={state.form === "dnf"}
        onclick={() => actions.setForm("dnf")}
      >ДНФ</button>
      <button
        type="button"
        class:active={state.form === "cnf"}
        aria-pressed={state.form === "cnf"}
        onclick={() => actions.setForm("cnf")}
      >КНФ</button>
    </div>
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
