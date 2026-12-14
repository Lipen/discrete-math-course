<script>
  let { options, value, onChange = () => {}, label = "" } = $props();
</script>

<div class="seg" role="group" aria-label={label}>
  {#each options as option}
    <button
      type="button"
      class:active={value === option.id}
      aria-pressed={value === option.id}
      onclick={() => onChange(option.id)}
    >{option.label}</button>
  {/each}
</div>
