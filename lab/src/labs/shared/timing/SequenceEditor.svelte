<script lang="ts">
  import type { SequenceInput, SequenceStep } from "./types";

  interface Props {
    inputs?: SequenceInput[];
    sequence?: SequenceStep[];
    activeStep?: number | null;
    onSelectStep?: ((step: number) => void) | null;
    onChange?: (sequence: SequenceStep[]) => void;
    maxSteps?: number;
    label?: string;
    hint?: string;
  }

  let {
    inputs = [],
    sequence = [],
    activeStep = null,
    onSelectStep = null,
    onChange = () => {},
    maxSteps = 24,
    label = "Последовательность входов",
    hint = "Кликните по клетке 0/1, чтобы изменить вход на этом шаге. Новый шаг копирует последний вектор.",
  }: Props = $props();

  function cloneStep(step: SequenceStep | undefined): SequenceStep {
    const next: SequenceStep = {};
    for (const input of inputs) next[input.id] = step?.[input.id] === 1 ? 1 : 0;
    return next;
  }

  function toggleCell(stepIndex: number, inputId: string): void {
    const next = sequence.map((step) => ({ ...step }));
    const current = next[stepIndex]?.[inputId] === 1 ? 1 : 0;
    next[stepIndex][inputId] = current === 1 ? 0 : 1;
    onChange(next);
    onSelectStep?.(stepIndex);
  }

  function addStep(): void {
    if (sequence.length >= maxSteps) return;
    const next = [...sequence.map((step) => ({ ...step })), cloneStep(sequence[sequence.length - 1])];
    onChange(next);
    onSelectStep?.(next.length - 1);
  }

  function removeStep(index: number): void {
    if (sequence.length <= 1) return;
    const next = sequence.filter((_, stepIndex) => stepIndex !== index).map((step) => ({ ...step }));
    onChange(next);
    const fallback = Math.min(index, next.length - 1);
    onSelectStep?.(fallback);
  }

  function selectStep(index: number): void {
    onSelectStep?.(index);
  }
</script>

<div class="seq-edit">
  <div class="seq-edit-head">
    <span class="seq-edit-title">{label}</span>
    <div class="seq-edit-actions">
      <button
        type="button"
        class="seq-add-btn"
        onclick={addStep}
        disabled={sequence.length >= maxSteps}
        aria-label="Добавить шаг"
        title="Добавить шаг в конец последовательности"
      >+ Добавить шаг</button>
    </div>
  </div>

  <div class="seq-edit-scroll">
    <table class="seq-grid">
      <thead>
        <tr>
          <th class="seq-corner">шаг</th>
          {#each sequence as _, stepIndex (stepIndex)}
            <th class:is-active={activeStep === stepIndex}>
              <div class="seq-col-head">
                <button
                  type="button"
                  class={`seq-step-btn${activeStep === stepIndex ? " is-active" : ""}`}
                  aria-pressed={activeStep === stepIndex}
                  aria-label={`Показать состояние на шаге ${stepIndex + 1}`}
                  onclick={() => selectStep(stepIndex)}
                >{stepIndex + 1}</button>
                {#if sequence.length > 1 && (activeStep === stepIndex || (activeStep === null && stepIndex === sequence.length - 1))}
                  <button
                    type="button"
                    class="seq-del-btn"
                    aria-label={`Удалить шаг ${stepIndex + 1}`}
                    title="Удалить шаг"
                    onclick={() => removeStep(stepIndex)}
                  >×</button>
                {/if}
              </div>
            </th>
          {/each}
          <th class="seq-add-head">
            <button
              type="button"
              class="seq-add-col"
              onclick={addStep}
              disabled={sequence.length >= maxSteps}
              aria-label="Добавить шаг в конец"
              title="Добавить шаг в конец"
            >+</button>
          </th>
        </tr>
      </thead>
      <tbody>
        {#each inputs as input (input.id)}
          <tr>
            <th scope="row">{input.label}</th>
            {#each sequence as step, stepIndex (stepIndex)}
              {@const bit = step[input.id] === 1 ? 1 : 0}
              <td class:is-active={activeStep === stepIndex}>
                <button
                  type="button"
                  class={`seq-bit${bit === 1 ? " is-one" : ""}${activeStep === stepIndex ? " is-active" : ""}`}
                  aria-pressed={bit === 1}
                  aria-label={`Шаг ${stepIndex + 1}, ${input.label}: ${bit}. Переключить`}
                  onclick={() => toggleCell(stepIndex, input.id)}
                >{bit}</button>
              </td>
            {/each}
            <td class="seq-add-cell" aria-hidden="true"></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="seq-edit-hint">{hint}</p>
</div>
