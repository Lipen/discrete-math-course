<script>
  import { modelSatisfies } from "../../domain/sat/solvers";
  import SolverCard from "./SolverCard.svelte";

  let { current, dpll, walksat, solving, onRun, onWalkSeed } = $props();

  const verdict = $derived.by(() => {
    if (solving) {
      return {
        kind: "warn",
        text: "Идёт поиск: DPLL и WalkSAT запускаются на текущей формуле.",
        hint: null,
      };
    }
    if (!dpll) return { kind: "", text: "Результата пока нет.", hint: null };
    if (dpll.model) {
      const verified = modelSatisfies(current.formula, dpll.model);
      return {
        kind: verified ? "ok" : "bad",
        text: verified
          ? `SAT. Модель DPLL проверена на всех клаузах (${current.formula.clauses.length}).`
          : "SAT, но модель не прошла проверку клауз — это ошибка декодера.",
        hint: walksat?.model ? "WalkSAT тоже нашёл модель." : null,
      };
    }
    if (dpll.stats.limitHit) {
      return {
        kind: "warn",
        text: walksat?.model
          ? "DPLL упёрся в лимит, но WalkSAT нашёл модель. Это SAT; DPLL не завершил поиск."
          : "DPLL упёрся в лимит, WalkSAT модель не нашёл. Это не доказательство UNSAT.",
        hint: null,
      };
    }
    const reason = current.unsatReason();
    return {
      kind: "bad",
      text: reason ? `UNSAT. ${reason}` : "UNSAT. DPLL закрыл все ветки поиска.",
      hint: "WalkSAT неполон: он не нашёл модель, но это не доказательство невыполнимости.",
    };
  });
</script>

<section class="card sat-panel sat-solver-panel">
  <h2>Солверы</h2>
  <div id="solvers">
    {#if current}
      <div class="sat-solver-toolbar">
        <button
          type="button"
          class="active"
          data-action="run"
          data-focus-key="run"
          onclick={onRun}
        >Решить заново</button>
        <button
          type="button"
          class="ghost"
          data-action="walk-seed"
          data-focus-key="walk-seed"
          onclick={onWalkSeed}
        >Новый WalkSAT seed</button>
      </div>
      <div class="sat-solver-grid">
        <SolverCard kind="dpll" result={dpll} {solving} />
        <SolverCard kind="walksat" result={walksat} {solving} />
      </div>
      <div class="sat-verdict">
        <div class={`callout ${verdict.kind}`.trim()}>{verdict.text}</div>
        {#if verdict.hint}
          <p class="hint">{verdict.hint}</p>
        {/if}
      </div>
    {/if}
  </div>
</section>
