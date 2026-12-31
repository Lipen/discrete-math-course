<script lang="ts">
  import type { Snippet } from "svelte";
  import Formula from "./Formula.svelte";
  import MathText from "./MathText.svelte";
  import Panel from "./Panel.svelte";
  import { markCurrentChallengeSolved } from "../../core/progress";
  import { isChallengeAnswer } from "./challenge";

  interface HelpContent {
    title?: string;
    summary?: string;
    details?: string[];
  }

  interface Props {
    eyebrow?: string;
    title: string;
    prompt: string;
    formulas?: string[];
    inputLabel: string;
    placeholder?: string;
    accepted: string[];
    hint?: string;
    explanation: string;
    solution?: Snippet;
    applyLabel?: string;
    onApply?: (() => void) | null;
    help?: HelpContent | null;
    class?: string;
  }

  let {
    eyebrow = "Мини-задача",
    title,
    prompt,
    formulas = [],
    inputLabel,
    placeholder = "",
    accepted,
    hint = "",
    explanation,
    solution,
    applyLabel = "",
    onApply = null,
    help = null,
    class: className = "",
  }: Props = $props();

  const titleId = $props.id();
  let value = $state("");
  let kind = $state<"idle" | "ok" | "bad">("idle");
  let revealed = $state(false);
  let emptyAnswer = $state(false);

  function check(event: SubmitEvent): void {
    event.preventDefault();
    if (kind === "ok") return;
    if (!value.trim()) {
      kind = "bad";
      emptyAnswer = true;
      return;
    }
    emptyAnswer = false;
    if (isChallengeAnswer(value, accepted)) {
      kind = "ok";
      revealed = true;
      markCurrentChallengeSolved();
      return;
    }
    kind = "bad";
  }

  function showSolution(): void {
    revealed = true;
  }

  function reset(): void {
    value = "";
    kind = "idle";
    revealed = false;
    emptyAnswer = false;
  }
</script>

<Panel class={`lab-challenge${className ? ` ${className}` : ""}`} {help}>
  <div class="panel-head lab-challenge-head">
    <div>
      <div class="eyebrow">{eyebrow}</div>
      <h2 id={titleId}>
        <MathText text={title} />
        {#if kind === "ok"}
          <span class="lab-challenge-solved">решено</span>
        {/if}
      </h2>
    </div>
  </div>

  <p class="lab-challenge-prompt"><MathText text={prompt} /></p>

  {#if formulas.length > 0}
    <div class="lab-challenge-formulas" aria-label="Дано">
      {#each formulas as formula, index (index)}
        <span class="lab-challenge-formula"><Formula tex={formula} /></span>
      {/each}
    </div>
  {/if}

  <form class="lab-challenge-form" onsubmit={check}>
    <label class="lab-challenge-field">
      <span><MathText text={inputLabel} /></span>
      <input
        bind:value
        type="text"
        placeholder={placeholder}
        disabled={kind === "ok"}
        autocomplete="off"
        spellcheck="false"
        aria-label={inputLabel.replace(/\$/g, "")}
      />
    </label>
    <div class="lab-challenge-actions">
      <button type="submit" disabled={kind === "ok"}>Проверить</button>
      {#if !revealed && kind !== "ok"}
        <button type="button" class="lab-challenge-secondary" onclick={showSolution}>Показать решение</button>
      {/if}
      {#if kind === "ok" && onApply && applyLabel}
        <button type="button" class="lab-challenge-secondary" onclick={onApply}>{applyLabel}</button>
      {/if}
      {#if kind !== "idle" || revealed}
        <button type="button" class="ghost-btn" onclick={reset}>Сбросить</button>
      {/if}
    </div>
  </form>

  {#if kind === "ok"}
    <div class="lab-challenge-feedback is-ok" role="status">Верно! Ответ засчитан.</div>
  {:else if kind === "bad"}
    <div class="lab-challenge-feedback is-bad" role="alert">
      {#if emptyAnswer}
        Введите ответ.
      {:else}
        Пока не совпало. Попробуйте ещё раз или откройте решение.{#if hint}{" "}<MathText text={hint} />{/if}
      {/if}
    </div>
  {/if}

  {#if revealed}
    <div class="lab-challenge-solution">
      <span class="control-label">Решение</span>
      <p><MathText text={explanation} /></p>
      {#if solution}
        <div class="lab-challenge-solution-visual">{@render solution()}</div>
      {/if}
    </div>
  {/if}
</Panel>
