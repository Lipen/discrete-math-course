<script>
  import { onMount, tick } from "svelte";
  import { compareDpllStrategies, solveWalkSat } from "../../domain/sat/solvers";
  import { buildCurrent, clamp, exampleCandidate } from "./model";
  import ControlsCard from "./ControlsCard.svelte";
  import CostPanel from "./CostPanel.svelte";
  import EncodingPanel from "./EncodingPanel.svelte";
  import InstancePanel from "./InstancePanel.svelte";
  import ScenariosCard from "./ScenariosCard.svelte";
  import SolverPanel from "./SolverPanel.svelte";
  import TraceSection from "./TraceSection.svelte";
  import TwoSatPanel from "./TwoSatPanel.svelte";

  let mode = $state("sat");
  let state = $state({
    scenario: "constraint",
    constraint: { n: 5, kind: "at-most-k", k: 2 },
    pigeon: { pigeons: 3, holes: 2 },
    color: { preset: "c5", colors: 3 },
    queens: { n: 4 },
    random: { n: 8, m: 20, seed: 20261212 },
    encoding: "sequential",
    strategy: "jeroslow",
    walkSeed: 20261212,
  });

  let current = $state.raw(buildCurrent(state));
  let dpll = $state.raw(null);
  let walksat = $state.raw(null);
  let strategyRows = $state.raw([]);
  let candidate = $state.raw(null);
  let solving = $state(true);
  let runToken = 0;
  let timer = 0;

  function keepFocus(update) {
    const active = document.activeElement;
    const key = active instanceof Element ? active.getAttribute("data-focus-key") : null;
    update();
    if (!key) return;
    void tick().then(() => {
      const nodes = document.querySelectorAll("[data-focus-key]");
      for (const node of nodes) {
        if (node.getAttribute("data-focus-key") !== key) continue;
        if ((node instanceof HTMLElement || node instanceof SVGElement) && !node.hasAttribute("disabled")) {
          node.focus({ preventScroll: true });
          return;
        }
        const fallback = node.parentElement?.querySelector("button:not([disabled])");
        if (fallback instanceof HTMLElement) fallback.focus({ preventScroll: true });
        return;
      }
    });
  }

  function runSolvers(token) {
    if (!current || token !== runToken) return;
    const built = current;
    const strategies = compareDpllStrategies(built.formula, { nodeLimit: 120000, traceLimit: 360 });
    const dpllResult =
      strategies.find((row) => row.strategy === state.strategy)?.result ?? strategies[0].result;
    const walkResult = solveWalkSat(built.formula, {
      maxFlips: 12000,
      seed: state.walkSeed,
      restartEvery: 800,
    });
    if (token !== runToken) return;
    keepFocus(() => {
      dpll = dpllResult;
      walksat = walkResult;
      strategyRows = strategies;
      solving = false;
      if (built.scenario === "constraint" && built.cardinality) {
        if (candidate === null || candidate.length !== built.cardinality.inputs.length) {
          candidate = exampleCandidate(built.cardinality);
        }
      } else {
        candidate = null;
      }
    });
  }

  function rebuild(preserveCandidate = false) {
    const token = ++runToken;
    keepFocus(() => {
      current = buildCurrent(state);
      dpll = null;
      walksat = null;
      strategyRows = [];
      if (!preserveCandidate) candidate = null;
      solving = true;
    });
    clearTimeout(timer);
    timer = window.setTimeout(() => runSolvers(token), 16);
  }

  function rerun() {
    if (!current) {
      rebuild();
      return;
    }
    const token = ++runToken;
    keepFocus(() => {
      dpll = null;
      walksat = null;
      strategyRows = [];
      solving = true;
    });
    clearTimeout(timer);
    timer = window.setTimeout(() => runSolvers(token), 16);
  }

  function selectStrategy(next) {
    if (!next || next === state.strategy) return;
    const row = strategyRows.find((item) => item.strategy === next);
    keepFocus(() => {
      state.strategy = next;
      if (row) dpll = row.result;
    });
    if (!row) rerun();
  }

  function selectScenario(next) {
    if (!next || next === state.scenario) return;
    keepFocus(() => {
      state.scenario = next;
      candidate = null;
      rebuild();
    });
  }

  function selectEncoding(encoding) {
    if (!encoding) return;
    keepFocus(() => {
      state.encoding = encoding;
      rebuild(true);
    });
  }

  function toggleBit(index) {
    if (state.scenario !== "constraint" || !current?.cardinality) return;
    const bits = (candidate ?? new Array(current.cardinality.inputs.length).fill(false)).slice();
    bits[index] = !bits[index];
    candidate = bits;
  }

  function takeModel() {
    if (dpll?.model && current?.cardinality) {
      candidate = current.cardinality.decode(dpll.model).bits.slice();
    }
  }

  function updateField(fieldName, rawValue) {
    if (fieldName === "constraint-kind") {
      state.constraint.kind = rawValue;
      state.constraint.k =
        rawValue.endsWith("-1") ? 1 : clamp(state.constraint.k, 0, state.constraint.n);
      rebuild();
      return;
    }
    const value = Number(rawValue);
    if (fieldName === "constraint-n") {
      state.constraint.n = clamp(value, 2, 10);
      state.constraint.k = clamp(state.constraint.k, 0, state.constraint.n);
    } else if (fieldName === "constraint-k") {
      state.constraint.k = clamp(value, 0, state.constraint.n);
    } else if (fieldName === "pigeon-p") {
      state.pigeon.pigeons = value;
    } else if (fieldName === "pigeon-h") {
      state.pigeon.holes = value;
    } else if (fieldName === "color-preset") {
      state.color.preset = rawValue;
    } else if (fieldName === "color-colors") {
      state.color.colors = value;
    } else if (fieldName === "queen-n") {
      state.queens.n = value;
    } else if (fieldName === "random-n") {
      state.random.n = value;
    } else if (fieldName === "random-m") {
      state.random.m = value;
    }
    rebuild();
  }

  function newRandomSeed() {
    state.random.seed = (state.random.seed * 1664525 + 1013904223) >>> 0;
    rebuild();
  }

  function newWalkSeed() {
    state.walkSeed = (state.walkSeed * 1664525 + 1013904223) >>> 0;
    rerun();
  }

  function selectMode(next) {
    if (!next || next === mode) return;
    keepFocus(() => {
      mode = next;
    });
  }

  onMount(() => {
    const token = ++runToken;
    timer = window.setTimeout(() => runSolvers(token), 16);
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        rerun();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
    };
  });
</script>

<section class="card sat-mode-bar">
  <div id="sat-modes" class="segmented" role="group" aria-label="Режим лаборатории">
    <button
      type="button"
      class={mode === "sat" ? "active" : ""}
      data-mode="sat"
      data-focus-key="mode-sat"
      aria-pressed={mode === "sat" ? "true" : "false"}
      onclick={() => selectMode("sat")}
    >SAT: решатели</button>
    <button
      type="button"
      class={mode === "2sat" ? "active" : ""}
      data-mode="2sat"
      data-focus-key="mode-2sat"
      aria-pressed={mode === "2sat" ? "true" : "false"}
      onclick={() => selectMode("2sat")}
    >2-SAT: граф импликаций</button>
  </div>
  <span class="sat-mode-note">
    {mode === "sat"
      ? "Кардинальность, CNF-кодировки, DPLL и WalkSAT."
      : "Разбор 2-КНФ, граф импликаций, КСС и модель за O(n + m)."}
  </span>
</section>

{#if mode === "sat"}
  <ScenariosCard
    scenario={state.scenario}
    {current}
    {dpll}
    {walksat}
    {solving}
    onScenario={selectScenario}
  />

  <ControlsCard state={state} onFieldChange={updateField} onRandomSeed={newRandomSeed} />

  <div class="sat-work">
    <InstancePanel
      {current}
      {dpll}
      {walksat}
      {candidate}
      {state}
      onBit={toggleBit}
      onTakeModel={takeModel}
    />
    <EncodingPanel {current} encoding={state.encoding} onEncoding={selectEncoding} />
    <SolverPanel {current} {dpll} {walksat} {solving} onRun={rerun} onWalkSeed={newWalkSeed} />
  </div>

  <CostPanel
    {current}
    {strategyRows}
    strategy={state.strategy}
    {solving}
    onStrategy={selectStrategy}
  />

  <TraceSection {current} {dpll} {walksat} />
{:else}
  <TwoSatPanel />
{/if}
