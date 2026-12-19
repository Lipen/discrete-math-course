<script>
  import { createInitialState, defaultPreset, minimize, PRESETS, quineMcCluskey, selectSolution } from "./domain";
  import Workbench from "./Workbench.svelte";

  const initialState = createInitialState();
  let state = $state(initialState);
  let basePreset = $state(initialState.preset);
  let base = $derived(minimize(state.n, state.cells, state.form));
  let result = $derived(selectSolution(base, state.solution));
  let qm = $derived(state.view === "qm" ? quineMcCluskey(state.n, state.cells, state.form) : null);

  const actions = {
    setN(n) {
      const preset = defaultPreset(n);
      state.n = n;
      state.cells = [...preset.cells];
      state.remembered = state.cells.map(() => undefined);
      state.preset = preset.id;
      basePreset = preset.id;
      state.solution = 0;
      state.activePrime = -1;
      state.step = 0;
      state.layer = 0;
    },
    setPreset(id) {
      const preset = PRESETS.find((item) => item.id === id);
      if (!preset) return;
      state.n = preset.n;
      state.cells = [...preset.cells];
      state.remembered = state.cells.map(() => undefined);
      state.preset = id;
      basePreset = id;
      state.solution = 0;
      state.activePrime = -1;
      state.step = 0;
      state.layer = 0;
    },
    setLayer(layer) {
      state.layer = layer;
    },
    setView(view) {
      state.view = view;
    },
    setForm(form) {
      state.form = form;
      state.solution = 0;
      state.activePrime = -1;
      state.step = 0;
    },
    setSolution(index) {
      state.solution = Math.max(0, Math.min(index, result.solutions.length - 1));
      state.activePrime = -1;
      state.step = 0;
    },
    fill(value) {
      state.cells = state.cells.map(() => value);
      state.remembered = state.cells.map(() => undefined);
      state.preset = "custom";
      state.solution = 0;
      state.activePrime = -1;
      state.step = 0;
    },
    reset() {
      const preset = PRESETS.find((item) => item.id === "maj3") ?? PRESETS[0];
      state.n = preset.n;
      state.cells = [...preset.cells];
      state.remembered = state.cells.map(() => undefined);
      state.preset = preset.id;
      basePreset = preset.id;
      state.solution = 0;
      state.activePrime = -1;
      state.step = 0;
      state.layer = 0;
    },
    resetExample() {
      const preset =
        PRESETS.find((item) => item.id === basePreset) ??
        PRESETS.find((item) => item.id === "maj3") ??
        PRESETS[0];
      if (!preset) return;
      actions.setPreset(preset.id);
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
      state.activePrime = -1;
      state.step = 0;
    },
    selectPrime(index) {
      state.activePrime = index;
    },
    clearPrime() {
      state.activePrime = -1;
    },
  };
</script>

<div class="karnaugh-app">
  <Workbench {state} {result} {qm} {actions} />
</div>
