<script>
  import { createInitialState, defaultPreset, minimize, PRESETS, quineMcCluskey, selectSolution } from "./domain";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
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
    },
    setSolution(index) {
      state.solution = Math.max(0, Math.min(index, result.solutions.length - 1));
      state.activePrime = -1;
    },
    fill(value) {
      state.cells = state.cells.map(() => value);
      state.remembered = state.cells.map(() => undefined);
      state.preset = "custom";
      state.solution = 0;
      state.activePrime = -1;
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
    },
    selectPrime(index) {
      state.activePrime = index;
    },
    clearPrime() {
      state.activePrime = -1;
    },
  };

  function applyChallengeScenario() {
    actions.setPreset("maj3");
  }
</script>

<div class="karnaugh-app">
  <Workbench {state} {result} {qm} {actions} />

  <ChallengeCard
    title="Литералы минимальной ДНФ"
    prompt={String.raw`Для мажоритарной функции трёх переменных $f(x_1,x_2,x_3) = x_1x_2 \lor x_1x_3 \lor x_2x_3$ найдите минимальную ДНФ. Сколько литералов она содержит?`}
    formulas={[String.raw`f = x_1x_2 \lor x_1x_3 \lor x_2x_3`, String.raw`f_{\min} = ?`]}
    inputLabel="Число литералов"
    placeholder="число"
    accepted={["6", "шесть"]}
    hint={String.raw`Минимальная ДНФ состоит из простых импликант; каждая импликанта мажоритарности трёх переменных содержит два литерала, например $x_1 x_2$.`}
    explanation={String.raw`Минимальная ДНФ: $x_1x_2 \lor x_1x_3 \lor x_2x_3$. Три простые импликанты содержат по два литерала, всего $3 \cdot 2 = 6$ литералов.`}
    applyLabel="Показать карту на стенде"
    onApply={applyChallengeScenario}
  />
</div>
