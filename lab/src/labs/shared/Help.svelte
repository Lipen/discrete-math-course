<script lang="ts">
  import type { Snippet } from "svelte";
  import MathText from "./MathText.svelte";
  import Modal from "./Modal.svelte";

  interface HelpContent {
    title?: string;
    summary?: string;
    details?: string[];
  }

  interface Props {
    title?: string;
    summary?: string;
    details?: string[];
    help?: HelpContent | null;
    label?: string;
    children?: Snippet;
  }

  let {
    title = "Справка",
    summary = "",
    details = [],
    help = null,
    label = null,
    children,
  }: Props = $props();

  const content = $derived<HelpContent>(help ?? { title, summary, details });
  const tipId = $props.id();
  let open = $state(false);
  let hovered = $state(false);

  function showTip(): void {
    if (!open) hovered = true;
  }

  function hideTip(): void {
    hovered = false;
  }

  function openHelp(): void {
    hovered = false;
    open = true;
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (обёртка кнопки справки: наведение и фокус показывают подсказку) -->
<div class="help" onmouseenter={showTip} onmouseleave={hideTip} onfocusin={showTip} onfocusout={hideTip}>
  <button
    type="button"
    class="help-trigger"
    aria-label={label ?? `Справка: ${content.title ?? "раздел"}`}
    aria-haspopup="dialog"
    aria-expanded={open}
    aria-describedby={hovered && !open ? tipId : undefined}
    onclick={openHelp}
  >?</button>
  {#if hovered && !open}
    <span class="help-tip" id={tipId} role="tooltip">
      <b><MathText text={content.title ?? "Справка"} /></b>
      {#if content.summary}
        <span><MathText text={content.summary} /></span>
      {/if}
      <small>Нажмите, чтобы открыть подробную справку</small>
    </span>
  {/if}
</div>

{#if open}
  <Modal
    eyebrow="Справка"
    title={content.title ?? "Справка"}
    description={content.summary ?? ""}
    onClose={() => (open = false)}
  >
    {#if content.details?.length}
      <ul class="help-details">
        {#each content.details as detail}
          <li><MathText text={detail} /></li>
        {/each}
      </ul>
    {/if}
    {#if children}
      {@render children()}
    {/if}
  </Modal>
{/if}
