<script>
  import { modelSatisfies } from "../../domain/sat/solvers";
  import SolverCard from "./SolverCard.svelte";

  let {
    current,
    dpll,
    walksat,
    solving,
    progress = null,
    cancelled = false,
    solveError = "",
    onRun,
    onWalkSeed,
    onCancel,
  } = $props();

  const verdict = $derived.by(() => {
    if (solveError) {
      return { kind: "bad", text: `Ошибка поиска: ${solveError}`, hint: null };
    }
    if (solving) {
      return {
        kind: "warn",
        text: "Идёт поиск: DPLL и WalkSAT работают в отдельном Web Worker.",
        hint: "Интерфейс не замирает; поиск можно остановить кнопкой «Остановить».",
      };
    }
    if (cancelled) {
      return {
        kind: "warn",
        text: "Поиск остановлен.",
        hint: "Кнопка «Решить заново» запустит решатели ещё раз.",
      };
    }
    if (!dpll) return { kind: "", text: "Результата пока нет.", hint: null };
    if (dpll.model) {
      const verified = modelSatisfies(current.formula, dpll.model);
      return {
        kind: verified ? "ok" : "bad",
        text: verified
          ? `SAT. Модель DPLL проверена на всех дизъюнктах (${current.formula.clauses.length}).`
          : "SAT, но модель не прошла проверку дизъюнктов — это ошибка декодера.",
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
  <h2>DPLL и WalkSAT</h2>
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
        >Новый запуск WalkSAT</button>
        <button
          type="button"
          class="ghost sat-cancel"
          class:is-idle={!solving}
          data-action="cancel"
          data-focus-key="cancel"
          disabled={!solving}
          onclick={onCancel}
        >Остановить</button>
      </div>
      <div class="sat-progress-slot">
        {#if solving && progress}
          <div class="sat-progress" role="status" aria-live="polite">
            <span>{progress.label}</span>
            <span class="sat-progress-track" aria-hidden="true">
              <i style={`width: ${Math.round(Math.min(1, Math.max(0, progress.fraction)) * 100)}%`}></i>
            </span>
          </div>
        {/if}
      </div>
      <div class="sat-solver-grid">
        <SolverCard kind="dpll" result={dpll} {solving} {cancelled} />
        <SolverCard kind="walksat" result={walksat} {solving} {cancelled} />
      </div>
      <p class="hint sat-solver-legend">
        Узел — вершина дерева поиска, ветвление — выбор переменной, распространение (unit
        propagation, UP) — вынужденное присваивание, конфликт — противоречие на ветке. У WalkSAT флип — один переворот переменной,
        рестарт — возврат к случайному набору, «лучшее» — минимум нарушенных дизъюнктов за все шаги.
      </p>
      <div class="sat-verdict">
        <div class={`callout ${verdict.kind}`.trim()}>{verdict.text}</div>
        {#if verdict.hint}
          <p class="hint">{verdict.hint}</p>
        {/if}
      </div>
    {/if}
  </div>
</section>

<style>
  .sat-cancel.is-idle {
    visibility: hidden;
  }
  .sat-verdict {
    min-height: 108px;
  }
  .sat-progress-slot {
    display: flex;
    align-items: center;
    height: 18px;
    margin: 0 0 6px;
  }
  .sat-progress {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    margin: 0;
    color: var(--muted);
    font-family: var(--mono);
    font-size: 12px;
  }
  .sat-progress-track {
    display: inline-block;
    flex: 1 1 140px;
    max-width: 260px;
    height: 4px;
    overflow: hidden;
    border-radius: 2px;
    background: var(--line-soft);
  }
  .sat-progress-track i {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 80ms linear;
  }
</style>
