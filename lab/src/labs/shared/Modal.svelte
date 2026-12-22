<script>
  import { onMount } from "svelte";
  import MathText from "./MathText.svelte";
  import { lockBodyScroll } from "./scroll-lock";

  let { eyebrow = "", title, description = "", onClose, children, footer, focusSelector = "" } = $props();
  const titleId = $props.id();
  let closeButton = $state();
  let panel = $state();
  let previousFocus = null;

  onMount(() => {
    const unlock = lockBodyScroll();
    previousFocus = document.activeElement;
    const preferred = focusSelector ? panel?.querySelector(focusSelector) : null;
    const initial = preferred instanceof HTMLElement ? preferred : closeButton;
    initial?.focus({ preventScroll: true });
    return () => {
      unlock();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  });

  $effect(() => {
    const handle = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(
        panel?.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !panel?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel?.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });
</script>

<div
  class="modal-backdrop"
  role="presentation"
  onclick={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}
>
  <div bind:this={panel} class="modal-panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
    <header class="modal-head">
      <div>
        {#if eyebrow}<div class="eyebrow">{eyebrow}</div>{/if}
        <h2 id={titleId}><MathText text={title} /></h2>
        {#if description}<p><MathText text={description} /></p>{/if}
      </div>
      <button bind:this={closeButton} type="button" class="modal-close" aria-label="Закрыть" onclick={onClose}>×</button>
    </header>
    <div class="modal-body">
      {@render children()}
    </div>
    {#if footer}
      <footer class="modal-foot">
        {@render footer()}
      </footer>
    {/if}
  </div>
</div>
