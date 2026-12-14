<script>
  let { class: className = "", children } = $props();
</script>

<div class={`panel ${className}`}>
  {@render children()}
</div>
