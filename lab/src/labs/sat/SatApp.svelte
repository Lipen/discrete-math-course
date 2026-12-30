<script>
  import { onMount, tick } from "svelte";
  import { TWO_SAT_PRESETS } from "../../domain/sat/twosat";
  import { buildCurrent, clamp, exampleCandidate } from "./model";
  import ControlsCard from "./ControlsCard.svelte";
  import CostPanel from "./CostPanel.svelte";
  import EncodingPanel from "./EncodingPanel.svelte";
  import InstancePanel from "./InstancePanel.svelte";
  import ScenariosCard from "./ScenariosCard.svelte";
  import SolverPanel from "./SolverPanel.svelte";
  import SolverWorker from "./solver.worker?worker";
  import TraceSection from "./TraceSection.svelte";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import TwoSatPanel from "./TwoSatPanel.svelte";

  let mode = $state("sat");
  let twoSatInput = $state(TWO_SAT_PRESETS[0].input);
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
  let progress = $state(null);
  let progressVisible = $state(false);
  let cancelled = $state(false);
  let solveError = $state("");
  let runToken = 0;
  let worker = null;
  let progressTimer = 0;

  $effect(() => {
    for (const node of document.querySelectorAll(".sat-mode-2sat")) {
      node.style.display = mode === "2sat" ? "" : "none";
    }
    for (const node of document.querySelectorAll(".sat-mode-sat")) {
      node.style.display = mode === "sat" ? "" : "none";
    }
  });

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

  function stateSnapshot() {
    return {
      scenario: state.scenario,
      constraint: { n: state.constraint.n, kind: state.constraint.kind, k: state.constraint.k },
      pigeon: { pigeons: state.pigeon.pigeons, holes: state.pigeon.holes },
      color: { preset: state.color.preset, colors: state.color.colors },
      queens: { n: state.queens.n },
      random: { n: state.random.n, m: state.random.m, seed: state.random.seed },
      encoding: state.encoding,
      strategy: state.strategy,
      walkSeed: state.walkSeed,
    };
  }

  function clearProgressTimer() {
    if (progressTimer) {
      clearTimeout(progressTimer);
      progressTimer = 0;
    }
  }

  function stopWorker() {
    clearProgressTimer();
    progressVisible = false;
    if (worker) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      worker = null;
    }
  }

  function startSolve() {
    stopWorker();
    const requestId = ++runToken;
    const currentWorker = new SolverWorker();
    worker = currentWorker;
    dpll = null;
    walksat = null;
    strategyRows = [];
    solving = true;
    cancelled = false;
    solveError = "";
    progressVisible = false;
    progress = { label: "Запуск решателей…", fraction: 0 };
    progressTimer = window.setTimeout(() => {
      progressTimer = 0;
      if (requestId === runToken && worker === currentWorker) progressVisible = true;
    }, 80);
    currentWorker.onmessage = (event) => {
      if (requestId !== runToken) return;
      const data = event.data;
      if (!data || data.requestId !== requestId) return;
      if (data.type === "progress") {
        progress = { label: data.label, fraction: data.fraction };
        return;
      }
      if (data.type === "result") {
        clearProgressTimer();
        progressVisible = false;
        keepFocus(() => {
          dpll = data.dpll;
          walksat = data.walksat;
          strategyRows = data.strategies;
          solving = false;
          progress = null;
          const built = current;
          if (built && built.scenario === "constraint" && built.cardinality) {
            if (candidate === null || candidate.length !== built.cardinality.inputs.length) {
              candidate = exampleCandidate(built.cardinality);
            }
          } else {
            candidate = null;
          }
        });
        currentWorker.terminate();
        if (worker === currentWorker) worker = null;
      }
    };
    currentWorker.onerror = (event) => {
      if (requestId !== runToken) return;
      clearProgressTimer();
      progressVisible = false;
      solveError = event.message || "Не удалось выполнить поиск.";
      solving = false;
      progress = null;
      currentWorker.terminate();
      if (worker === currentWorker) worker = null;
    };
    currentWorker.postMessage({ requestId, state: stateSnapshot() });
  }

  function cancelSolve() {
    runToken++;
    stopWorker();
    keepFocus(() => {
      dpll = null;
      walksat = null;
      strategyRows = [];
      solving = false;
      progress = null;
      solveError = "";
      cancelled = true;
    });
  }

  function rebuild(preserveCandidate = false) {
    keepFocus(() => {
      current = buildCurrent(state);
      dpll = null;
      walksat = null;
      strategyRows = [];
      if (!preserveCandidate) candidate = null;
      cancelled = false;
      solveError = "";
      solving = true;
    });
    startSolve();
  }

  function rerun() {
    if (!current) {
      rebuild();
      return;
    }
    keepFocus(() => {
      cancelled = false;
      solveError = "";
      solving = true;
    });
    startSolve();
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
    if (next === "2sat") {
      if (solving) cancelSolve();
      else stopWorker();
    }
    keepFocus(() => {
      mode = next;
    });
  }

  function applyChallengeScenario() {
    twoSatInput = "(x ∨ y) ∧ (¬x ∨ ¬y)";
    selectMode("2sat");
  }

  onMount(() => {
    startSolve();
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && mode === "sat") {
        event.preventDefault();
        rerun();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      runToken++;
      stopWorker();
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
      ? "Ограничения мощности, кодировки в КНФ, DPLL и WalkSAT."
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
    <SolverPanel
      {current}
      {dpll}
      {walksat}
      {solving}
      progress={progressVisible ? progress : null}
      {cancelled}
      {solveError}
      onRun={rerun}
      onWalkSeed={newWalkSeed}
      onCancel={cancelSolve}
    />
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
  <TwoSatPanel bind:input={twoSatInput} />
{/if}

<ChallengeCard
  title="Сколько моделей у 2-КНФ"
  prompt={String.raw`Сколько наборов значений переменных удовлетворяют формуле $(x \lor y) \land (\neg x \lor \neg y)$?`}
  formulas={[String.raw`(x \lor y) \land (\neg x \lor \neg y)`, String.raw`\#\{(x,y) \in \{0,1\}^2 : F(x,y)=1\} = ?`]}
  inputLabel="Число моделей"
  placeholder="число"
  accepted={["2", "две"]}
  hint={String.raw`Первый дизъюнкт требует хотя бы одну истинную переменную, второй запрещает обе истинными. Переберите четыре набора $(x,y)$.`}
  explanation={String.raw`Формула означает «ровно одна переменная истинна»: подходят $(x,y)=(1,0)$ и $(0,1)$. Наборы $(0,0)$ и $(1,1)$ нарушают первый и второй дизъюнкт соответственно.`}
  applyLabel="Открыть формулу на стенде"
  onApply={applyChallengeScenario}
/>
