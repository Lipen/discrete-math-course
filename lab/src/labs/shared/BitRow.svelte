<script lang="ts">
  import Formula from "./Formula.svelte";

  interface Props {
    bits: number[];
    labels?: string[];
    editable?: boolean;
    errors?: boolean[];
    pressedMode?: "bit" | "error";
    size?: "normal" | "mini";
    wrap?: boolean;
    class?: string;
    cellClass?: string;
    ariaLabel?: string;
    ariaLabelFor?: ((index: number, bit: number) => string) | null;
    onToggle?: ((index: number) => void) | null;
  }

  let {
    bits,
    labels = [],
    editable = false,
    errors = [],
    pressedMode = "bit",
    size = "normal",
    wrap = false,
    class: className = "",
    cellClass = "",
    ariaLabel = "",
    ariaLabelFor = null,
    onToggle = null,
  }: Props = $props();

  function cellClasses(bit: number, index: number): string {
    return [
      "lab-bit-cell",
      cellClass,
      bit === 1 ? "is-one" : "",
      errors[index] ? "is-error" : "",
    ]
      .filter(Boolean)
      .join(" ");
  }
</script>

<div
  class={`lab-bit-row${size === "mini" ? " is-mini" : ""}${wrap ? " is-wrap" : ""}${className ? ` ${className}` : ""}`}
  role={ariaLabel ? "group" : undefined}
  aria-label={ariaLabel || undefined}
>
  {#each bits as bit, index (index)}
    {@const label = labels[index] ?? ""}
    <span class="lab-bit-word">
      {#if editable}
        <button
          type="button"
          class={cellClasses(bit, index)}
          aria-pressed={pressedMode === "error" ? Boolean(errors[index]) : bit === 1}
          aria-label={ariaLabelFor ? ariaLabelFor(index, bit) : undefined}
          onclick={() => onToggle?.(index)}
        >{bit}</button>
      {:else}
        <span class={cellClasses(bit, index)}>{bit}</span>
      {/if}
      {#if label}
        <small class="lab-bit-label"><Formula tex={label} /></small>
      {/if}
    </span>
  {/each}
</div>
