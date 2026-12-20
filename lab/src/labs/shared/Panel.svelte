<script>
  import Help from "./Help.svelte";

  let { class: className = "", help = null, children } = $props();
</script>

<div class={`panel ${className}${help ? " has-help" : ""}`}>
  {@render children()}
  {#if help}
    <div class="panel-help">
      <Help {help} />
    </div>
  {/if}
</div>
