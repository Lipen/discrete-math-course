<script>
  let { label, ariaLabel = "", options = [], value, field, onChange } = $props();
</script>

<div class="field">
  <span class="field-label">{label}</span>
  <select
    data-field={field}
    data-focus-key={`control-${field}`}
    aria-label={ariaLabel || label}
    onchange={(event) => onChange(field, event.currentTarget.value)}
  >
    {#each options as option (option.value)}
      <option value={option.value} selected={String(option.value) === String(value)}>{option.text}</option>
    {/each}
  </select>
</div>
