<script>
  import { createInitialState, defaultPreset, minimize, PRESETS, selectSolution } from "./domain";
  import LiveTheory from "./LiveTheory.svelte";
  import SamplePicker from "./SamplePicker.svelte";
  import StepSandbox from "./StepSandbox.svelte";
  import Switcher from "./Switcher.svelte";
  import Tabs from "./Tabs.svelte";
  import Workbench from "./Workbench.svelte";

  const VARIANTS = [
    { id: "workbench", label: "Рабочий стол" },
    { id: "tabs", label: "Табы" },
    { id: "live-theory", label: "Живая теория" },
    { id: "step-sandbox", label: "Шаговая песочница" },
  ];

  const requested = new URLSearchParams(window.location.search).get("variant");
  let variant = $state(VARIANTS.some((item) => item.id === requested) ? requested : "workbench");
  let pickerOpen = $state(false);
  let state = $state(createInitialState());
  let base = $derived(minimize(state.n, state.cells, state.form));
  let result = $derived(selectSolution(base, state.solution));

  const actions = {
    setN(n) {
      const preset = defaultPreset(n);
      state.n = n;
      state.cells = [...preset.cells];
      state.remembered = state.cells.map(() => undefined);
      state.preset = preset.id;
      state.solution = 0;
      state.activePrime = 0;
      state.step = 0;
      state.layer = 0;
    },
    setPreset(id) {
      if (id === "custom") {
        state.preset = "custom";
        state.activePrime = 0;
        state.step = 0;
        return;
      }
      const preset = PRESETS.find((item) => item.id === id);
      if (!preset) return;
      state.n = preset.n;
      state.cells = [...preset.cells];
      state.remembered = state.cells.map(() => undefined);
      state.preset = id;
      state.solution = 0;
      state.activePrime = 0;
      state.step = 0;
      state.layer = 0;
    },
    setLayer(layer) {
      state.layer = layer;
    },
    setForm(form) {
      state.form = form;
      state.solution = 0;
      state.activePrime = 0;
      state.step = 0;
    },
    setSolution(index) {
      state.solution = Math.max(0, Math.min(index, result.solutions.length - 1));
      state.activePrime = 0;
      state.step = 0;
    },
    fill(value) {
      state.cells = state.cells.map(() => value);
      state.remembered = state.cells.map(() => undefined);
      state.preset = "custom";
      state.solution = 0;
      state.activePrime = 0;
      state.step = 0;
    },
    reset() {
      const preset = PRESETS.find((item) => item.id === "maj3") ?? PRESETS[0];
      state.n = preset.n;
      state.cells = [...preset.cells];
      state.remembered = state.cells.map(() => undefined);
      state.preset = preset.id;
      state.solution = 0;
      state.activePrime = 0;
      state.step = 0;
      state.layer = 0;
    },
    openPicker() {
      pickerOpen = true;
    },
    toggleCell(minterm, shift = false) {
      const current = state.cells[minterm];
      if (shift) {
        if (current === "X") {
          state.cells[minterm] = state.remembered[minterm] ?? 0;
        } else {
          state.remembered[minterm] = current;
          state.cells[minterm] = "X";
        }
      } else if (current === "X") {
        state.cells[minterm] = state.remembered[minterm] ?? 0;
      } else {
        state.cells[minterm] = current === 0 ? 1 : 0;
      }
      state.preset = "custom";
      state.solution = 0;
      state.activePrime = 0;
      state.step = 0;
    },
    selectPrime(index) {
      state.activePrime = index;
    },
    setStep(index) {
      state.step = Math.max(0, Math.min(index, result.steps.length - 1));
    },
    nextStep() {
      state.step = Math.min(state.step + 1, result.steps.length - 1);
    },
    prevStep() {
      state.step = Math.max(0, state.step - 1);
    },
  };

  const current = $derived(VARIANTS.find((item) => item.id === variant) ?? VARIANTS[0]);
  const currentIndex = $derived(VARIANTS.findIndex((item) => item.id === current.id));

  function setVariant(id) {
    variant = id;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("variant", id);
      window.history.replaceState(null, "", url.toString());
    } catch {
      // file:// may reject history updates; the state still switches.
    }
  }

  function cycleVariant(delta) {
    const next = (currentIndex + delta + VARIANTS.length) % VARIANTS.length;
    setVariant(VARIANTS[next].id);
  }

  $effect(() => {
    const onKey = (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      cycleVariant(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
</script>

<header class="proto-head">
  <span class="proto-tag">прототип</span>
  <div>
    <h1>Карты Карно</h1>
    <p>Один объект, четыре способа организации.</p>
  </div>
</header>

<main class="shell">
  {#if variant === "workbench"}
    <Workbench {state} {result} {actions} />
  {:else if variant === "tabs"}
    <Tabs model={state} {result} {actions} />
  {:else if variant === "live-theory"}
    <LiveTheory {state} {result} {actions} />
  {:else}
    <StepSandbox {state} {result} {actions} />
  {/if}
</main>

{#if pickerOpen}
  <SamplePicker
    currentId={state.preset}
    onChoose={(id) => {
      actions.setPreset(id);
      pickerOpen = false;
    }}
    onClose={() => {
      pickerOpen = false;
    }}
  />
{/if}

<Switcher
  index={currentIndex}
  total={VARIANTS.length}
  label={current.label}
  onPrev={() => cycleVariant(-1)}
  onNext={() => cycleVariant(1)}
/>
