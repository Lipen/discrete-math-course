<script>
  import Modal from "./Modal.svelte";

  let {
    mode = "cards",
    label = "Пример",
    value = "",
    groups = [],
    customLabel = "Свой вариант",
    actionLabel = "сменить",
    customActionLabel = "выбрать",
    resetLabel = "Сбросить",
    resetTitle = "Вернуть исходный пример",
    modalEyebrow = "примеры",
    modalTitle = "Выбрать пример",
    modalDescription = "",
    footerNote = "",
    customFooterNote = "",
    className = "",
    selectId = "",
    selectAriaLabel = "",
    preview = null,
    onChoose = (_id) => {},
    onReset = null,
  } = $props();

  let open = $state(false);
  let triggerEl = $state(null);
  const selectDomId = selectId || `preset-select-${Math.random().toString(36).slice(2, 8)}`;

  const items = $derived(groups.flatMap((group) => group.items ?? []));
  const current = $derived(items.find((item) => item.id === value) ?? null);
  const isCustom = $derived(current === null);
  const triggerLabel = $derived(current?.label ?? customLabel);
  const actionText = $derived(isCustom ? customActionLabel : actionLabel);
  const activeFooter = $derived(isCustom ? customFooterNote || footerNote : footerNote);

  function closePicker() {
    open = false;
    requestAnimationFrame(() => triggerEl?.focus());
  }

  function choose(item) {
    onChoose(item.id);
    closePicker();
  }
</script>

<div class={`preset-picker preset-picker-${mode}${className ? ` ${className}` : ""}`}>
  {#if label}
    <span class="control-label">{label}</span>
  {/if}
  <div class="preset-picker-row">
    {#if mode === "select"}
      <select
        id={selectDomId}
        class="preset-picker-native"
        aria-label={selectAriaLabel || label || undefined}
        value={value}
        onchange={(event) => onChoose(event.currentTarget.value)}
      >
        {#if isCustom}
          <option value={value}>{customLabel}</option>
        {/if}
        {#each groups as group, groupIndex (group.id ?? groupIndex)}
          {#if group.title}
            <optgroup label={group.title}>
              {#each group.items as item (item.id)}
                <option value={item.id}>{item.label}</option>
              {/each}
            </optgroup>
          {:else}
            {#each group.items as item (item.id)}
              <option value={item.id}>{item.label}</option>
            {/each}
          {/if}
        {/each}
      </select>
    {:else}
      <button
        bind:this={triggerEl}
        type="button"
        class={`preset-picker-button${isCustom ? " is-custom" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={triggerLabel}
        onclick={() => (open = true)}
      >
        <span class="preset-picker-name">{triggerLabel}</span>
        {#if actionText}
          <span class="preset-picker-action">{actionText}</span>
        {/if}
      </button>
    {/if}
    {#if onReset}
      <button type="button" class="preset-picker-reset" title={resetTitle} onclick={onReset}>
        {resetLabel}
      </button>
    {/if}
  </div>
</div>

{#if open}
  <Modal
    eyebrow={modalEyebrow}
    title={modalTitle}
    description={modalDescription}
    onClose={closePicker}
  >
    {#snippet footer()}
      <button type="button" class="ghost-btn" onclick={closePicker}>Закрыть</button>
      {#if activeFooter}
        <span>{activeFooter}</span>
      {/if}
    {/snippet}

    {#each groups as group, groupIndex (group.id ?? groupIndex)}
      <section class="preset-picker-group">
        {#if group.title}
          <h3>{group.title}</h3>
        {/if}
        <div class="preset-picker-grid">
          {#each group.items as item (item.id)}
            <button
              type="button"
              class={`preset-picker-card${item.id === value ? " is-current" : ""}`}
              data-preset-id={item.id}
              aria-current={item.id === value ? "true" : undefined}
              onclick={() => choose(item)}
            >
              <span class="preset-picker-card-head">
                <b>{item.label}</b>
                {#if item.id === value}
                  <span class="preset-picker-current">выбран</span>
                {/if}
              </span>
              {#if preview}
                <span class="preset-picker-preview" aria-hidden="true">
                  {@render preview(item)}
                </span>
              {/if}
              {#if item.description}
                <span class="preset-picker-desc">{item.description}</span>
              {/if}
              {#if item.meta?.length}
                <span class="preset-picker-meta">
                  {#each item.meta as part (part)}
                    <span>{part}</span>
                  {/each}
                </span>
              {/if}
            </button>
          {/each}
        </div>
      </section>
    {/each}
  </Modal>
{/if}
