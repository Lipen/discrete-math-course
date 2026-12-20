<script>
  import Help from "./Help.svelte";

  let { class: className = "", help = null, children } = $props();
</script>

<div class={`panel ${className}${help ? " has-help" : ""}`}>
  {#if help}
    <div class="panel-help">
      <Help {help} />
    </div>
  {/if}
  {@render children()}
</div>
