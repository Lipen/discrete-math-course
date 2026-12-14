<script>
  import { PRESETS, previewPreset } from "./domain";
  import Formula from "../shared/Formula.svelte";
  import Modal from "../shared/Modal.svelte";

  let { currentId, onChoose, onClose } = $props();
  const groups = $derived(
    [2, 3, 4, 5, 6]
      .map((n) => ({ n, presets: PRESETS.filter((preset) => preset.n === n) }))
      .filter((group) => group.presets.length > 0),
  );
</script>

<Modal
  eyebrow="образцы"
  title="Выбрать образец"
  description="3–6 переменных: функция, минимальные ДНФ и КНФ, единицы и безразличные наборы."
  {onClose}
>
  {#snippet footer()}
    <button type="button" class="ghost-btn" onclick={onClose}>Закрыть</button>
    <span>выбор образца заменит текущую карту</span>
  {/snippet}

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
</Modal>
