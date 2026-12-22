<script>
  let { items = [], label = "Шаги алгоритма", className = "" } = $props();
</script>

<div class={`step-buttons ${className}`.trim()} role="group" aria-label={label}>
  {#each items as item, index (item.label ?? index)}
    <button
      type="button"
      class={item.className ?? ""}
      onclick={item.onClick}
      disabled={item.disabled ?? false}
    >{item.label}</button>
  {/each}
</div>
