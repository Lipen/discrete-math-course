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

  let nav = $state<HTMLDivElement>();
  let stuck = $state(false);

  onMount(() => {
    const stopHash = syncHash
      ? listenTabHash(
          options.map((option) => option.id),
          (id) => {
            if (id !== value) onChange(id);
          },
        )
      : () => {};

    let frame = 0;
    let sitebar = 0;
    const readSitebar = () => {
      sitebar = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sitebar-h")) || 0;
    };
    const check = () => {
      frame = 0;
      if (!nav) {
        stuck = false;
        return;
      }
      stuck = Math.abs(nav.getBoundingClientRect().top - sitebar) < 1.5;
    };
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(check);
    };
    const resize = () => {
      readSitebar();
      schedule();
    };
    readSitebar();
    check();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    return () => {
      stopHash();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resize);
    };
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

<div bind:this={nav} class="tabs-nav" class:is-stuck={stuck} role="tablist" aria-label={label}>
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
