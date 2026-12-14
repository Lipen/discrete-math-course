<script>
  import { onMount } from "svelte";
  import { PRESETS, previewPreset } from "./domain";
  import Formula from "./Formula.svelte";

  let { currentId, onChoose, onClose } = $props();
  const groups = $derived(
    [2, 3, 4, 5, 6]
      .map((n) => ({ n, presets: PRESETS.filter((preset) => preset.n === n) }))
      .filter((group) => group.presets.length > 0),
  );
  let closeButton = $state();

  onMount(() => {
    closeButton?.focus();
  });

  $effect(() => {
    const handle = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
</script>

<div
  class="sample-backdrop"
  role="presentation"
  onclick={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}
>
  <section class="sample-modal" role="dialog" aria-modal="true" aria-labelledby="sample-title">
    <header class="sample-modal-head">
      <div>
        <div class="eyebrow">образцы</div>
        <h2 id="sample-title">Выбрать образец</h2>
        <p>3–6 переменных: функция, минимальные ДНФ и КНФ, единицы и безразличные наборы.</p>
      </div>
      <button bind:this={closeButton} type="button" class="modal-close" aria-label="Закрыть" onclick={onClose}>×</button>
    </header>

    <div class="sample-modal-body">
      {#each groups as group}
        <section class="sample-group">
          <h3>{group.n} переменных</h3>
          <div class="sample-grid">
            {#each group.presets as preset}
              {@const preview = previewPreset(preset)}
              <button
                type="button"
                class="sample-card"
                class:is-current={preset.id === currentId}
                onclick={() => onChoose(preset.id)}
              >
                <span class="sample-card-head">
                  <b>{preset.label}</b>
                  <span class="sample-n">{preset.n}</span>
                </span>
                <span class="sample-desc">{preset.description}</span>
                <span class="sample-preview">
                  <span class="sample-line">
                    <span class="sample-label">ДНФ</span>
                    <Formula tex={preview.dnf} />
                  </span>
                  <span class="sample-line">
                    <span class="sample-label">КНФ</span>
                    <Formula tex={preview.cnf} />
                  </span>
                </span>
                <span class="sample-meta">
                  <span>1: {preview.ones.join(", ")}</span>
                  {#if preview.xs.length}<span>X: {preview.xs.join(", ")}</span>{/if}
                </span>
                <span class="sample-foot">
                  термов {preview.terms} · литералов {preview.literals} · простых импликант {preview.primes}
                  {#if preview.solutions > 1} · вариантов {preview.solutions}{/if}
                </span>
              </button>
            {/each}
          </div>
        </section>
      {/each}
    </div>

    <footer class="sample-modal-foot">
      <button type="button" class="ghost-btn" onclick={onClose}>Закрыть</button>
      <span>выбор образца заменит текущую карту</span>
    </footer>
  </section>
</div>
