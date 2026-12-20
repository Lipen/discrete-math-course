<script lang="ts">
  import { onMount } from "svelte";
  import { listenTabHash, setTabHash } from "./tabs";

  interface TabOption {
    id: string;
    label: string;
    panelId?: string;
  }

  let {
    options = [],
    value = "",
    onChange = (_id: string) => {},
    label = "Разделы",
    group = "tabs",
    syncHash = true,
  }: {
    options?: TabOption[];
    value?: string;
    onChange?: (id: string) => void;
    label?: string;
    group?: string;
    syncHash?: boolean;
  } = $props();

  onMount(() => {
    if (!syncHash) return;
    return listenTabHash(
      options.map((option) => option.id),
      (id) => {
        if (id !== value) onChange(id);
      },
    );
  });

  function select(option: TabOption): void {
    onChange(option.id);
    if (syncHash) setTabHash(option.id);
  }

  function move(event: KeyboardEvent, index: number): void {
    const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const list = (event.currentTarget as HTMLElement).closest('[role="tablist"]');
    const tabs = Array.from(list?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []);
    if (!tabs.length) return;
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    tabs[next]?.focus();
    tabs[next]?.click();
  }
</script>

<div class="tabs-nav" role="tablist" aria-label={label}>
  {#each options as option, index (option.id)}
    <button
      type="button"
      role="tab"
      id={`tab-${group}-${option.id}`}
      aria-selected={value === option.id}
      aria-controls={option.panelId ?? `panel-${group}-${option.id}`}
      tabindex={value === option.id ? 0 : -1}
      class:active={value === option.id}
      onclick={() => select(option)}
      onkeydown={(event) => move(event, index)}
    >
      {option.label}
    </button>
  {/each}
</div>
