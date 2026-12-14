<script>
  import { onMount } from "svelte";

  let { eyebrow = "", title, description = "", onClose, children, footer } = $props();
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
  class="modal-backdrop"
  role="presentation"
  onclick={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}
>
  <section class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="lab-modal-title">
    <header class="modal-head">
      <div>
        {#if eyebrow}<div class="eyebrow">{eyebrow}</div>{/if}
        <h2 id="lab-modal-title">{title}</h2>
        {#if description}<p>{description}</p>{/if}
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
  </section>
</div>
