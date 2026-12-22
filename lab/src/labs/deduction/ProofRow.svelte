<script>
  import { toTex } from "../../domain/logic";
  import MathTex from "./MathTex.svelte";
  import { refsLabel, ruleLabel } from "./model";

  let {
    line,
    index,
    validity,
    editing,
    canClose,
    refsText: refsTextProp = "",
    witness = null,
    inspected = false,
    onAction,
    onDepth,
    onSelect,
  } = $props();

  const ast = $derived(validity.ast);
  const bars = $derived(Array.from({ length: line.depth }));
  const rowClass = $derived(
    "fitch-row" +
      (line.rule === "premise" ? " premise" : "") +
      (line.lemmaTitle ? " lemma" : "") +
      (validity.status === "error" ? " invalid" : validity.status === "warning" ? " warning" : "") +
      (witness === "true" ? " witness-true" : witness === "false" ? " witness-false" : "") +
      (inspected ? " inspected" : "") +
      (editing ? " editing" : ""),
  );
  const refsText = $derived(
    refsTextProp || (line.refs.length ? refsLabel(line.refs) : line.refsRaw || "·"),
  );
  const refsTitle = $derived(line.refs.length ? "Ссылки" : line.refsError ? "Ссылки не разобраны" : "Ссылок нет");
  const ruleClass = $derived(
    "fitch-rule" + (line.rule === "assumption" ? " assumption" : "") + (line.rule ? "" : " unspecified"),
  );
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events, a11y_no_noninteractive_tabindex (строка-группа фокусируема с клавиатуры; клик только переносит фокус) -->
<div
  class={rowClass}
  role="group"
  tabindex="0"
  aria-label={"Строка " + (index + 1)}
  aria-current={inspected ? "true" : undefined}
  data-index={String(index)}
  data-inspected={inspected ? "true" : "false"}
  onfocus={() => onSelect?.(index)}
  onclick={(event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest("button, input, select, a, .fitch-level")) return;
    event.currentTarget.focus({ preventScroll: true });
  }}
>
  {#if line.rule === "premise"}
    <div class="fitch-level">
      <span class="fitch-level-value" aria-label="Уровень 0">0</span>
    </div>
  {:else}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions, a11y_no_noninteractive_tabindex (попап уровня открывается по фокусу; кнопки внутри доступны с клавиатуры) -->
    <div
      class="fitch-level has-pop"
      tabindex="0"
      aria-label={"Уровень строки " + (index + 1)}
      title="Наведите или нажмите, чтобы изменить уровень"
      onclick={(event) => {
        if (!(event.target instanceof Element)) return;
        if (!event.target.closest("button")) event.currentTarget.focus();
      }}
    >
      <span class="fitch-level-value" aria-label={"Уровень " + line.depth}>{line.depth}</span>
      <div class="fitch-level-pop" role="group" aria-label={"Уровень строки " + (index + 1)}>
        <button
          class="fitch-level-btn"
          type="button"
          data-level="-1"
          data-index={String(index)}
          aria-label={"Уменьшить уровень строки " + (index + 1)}
          title="Уровень меньше"
          disabled={line.depth <= 0}
          onclick={() => onDepth(index, -1)}><span class="ui-arrow-text" aria-hidden="true">←</span></button>
        <span class="fitch-level-value" aria-label={"Уровень " + line.depth}>{line.depth}</span>
        <button
          class="fitch-level-btn"
          type="button"
          data-level="1"
          data-index={String(index)}
          aria-label={"Увеличить уровень строки " + (index + 1)}
          title="Уровень больше"
          onclick={() => onDepth(index, 1)}><span class="ui-arrow-text" aria-hidden="true">→</span></button>
      </div>
    </div>
  {/if}
  <div class="fitch-no">{index + 1}</div>
  <div class="fitch-formula-cell">
    <span class="fitch-indent" aria-hidden="true">
      {#each bars as _, i (i)}<span class="fitch-bar"></span>{/each}
    </span>
    <div class="fitch-formula-wrap">
      <div class="fitch-formula">
        {#if ast}
          <MathTex tex={toTex(ast)} />
        {:else}
          <span class="fitch-raw">{line.formula.trim() || "…"}</span>
        {/if}
        {#if witness === "true"}
          <span
            class="fitch-witness-mark true"
            title="Истинно при показанном контрпримере"
            aria-label="Истинно при показанном контрпримере">И</span>
        {:else if witness === "false"}
          <span
            class="fitch-witness-mark false"
            title="Ложно при показанном контрпримере"
            aria-label="Ложно при показанном контрпримере">Л</span>
        {/if}
        {#if line.lemmaTitle}
          <span class="fitch-lemma-tag">{"подвывод · " + line.lemmaTitle}</span>
        {/if}
      </div>
      {#if validity.status === "warning"}
        <div class="fitch-warning">{validity.warning}</div>
      {/if}
      {#if validity.status === "error"}
        <div class="fitch-error">{validity.error}</div>
      {/if}
    </div>
  </div>
  <div class="fitch-rule-cell">
    <span class={ruleClass}>{ruleLabel(line)}</span>
  </div>
  <div class="fitch-refs-cell" title={refsTitle}>
    <span class="fitch-refs">{refsText}</span>
  </div>
  <div class="fitch-actions" role="toolbar" aria-label={"Действия со строкой " + (index + 1)}>
    {#if line.rule !== "premise"}
      <button
        class="fitch-action"
        type="button"
        data-action="edit"
        data-index={String(index)}
        aria-label={"Изменить, строка " + (index + 1)}
        onclick={() => onAction("edit", index)}>Изменить</button>
      <button
        class="fitch-action"
        type="button"
        data-action="above"
        data-index={String(index)}
        aria-label={"Добавить выше, строка " + (index + 1)}
        onclick={() => onAction("above", index)}>Добавить выше</button>
      <button
        class="fitch-action"
        type="button"
        data-action="below"
        data-index={String(index)}
        aria-label={"Добавить ниже, строка " + (index + 1)}
        onclick={() => onAction("below", index)}>Добавить ниже</button>
      <button
        class="fitch-action"
        type="button"
        data-action="subproof"
        data-index={String(index)}
        aria-label={"Открыть подвывод, строка " + (index + 1)}
        onclick={() => onAction("subproof", index)}>Открыть подвывод</button>
      {#if canClose}
        <button
          class="fitch-action"
          type="button"
          data-action="close"
          data-index={String(index)}
          aria-label={"Закрыть подвывод, строка " + (index + 1)}
          onclick={() => onAction("close", index)}>Закрыть подвывод</button>
        <button
          class="fitch-action"
          type="button"
          data-action="sibling"
          data-index={String(index)}
          aria-label={"Соседний подвывод, строка " + (index + 1)}
          title="Открыть следующий подвывод на том же уровне — например, вторую ветвь ∨E или ↔I"
          onclick={() => onAction("sibling", index)}>Ещё подвывод</button>
      {/if}
      <button
        class="fitch-action danger"
        type="button"
        data-action="delete"
        data-index={String(index)}
        aria-label={"Удалить, строка " + (index + 1)}
        onclick={() => onAction("delete", index)}>Удалить</button>
    {:else}
      <button
        class="fitch-action"
        type="button"
        data-action="below"
        data-index={String(index)}
        aria-label={"Добавить ниже, строка " + (index + 1)}
        onclick={() => onAction("below", index)}>Добавить ниже</button>
      <button
        class="fitch-action"
        type="button"
        data-action="subproof"
        data-index={String(index)}
        aria-label={"Открыть подвывод, строка " + (index + 1)}
        onclick={() => onAction("subproof", index)}>Открыть подвывод</button>
    {/if}
  </div>
</div>
