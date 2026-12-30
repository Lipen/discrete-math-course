<script lang="ts">
  import { pluralRu } from "../../domain/counting";
  import * as Logic from "../../domain/logic";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import MathText from "../shared/MathText.svelte";
  import {
    analyzeDual,
    analyzeEntailment,
    bitsEqual,
    defaultProbeBits,
    type DualAnalysis,
    entailmentVarLimitError,
    inspectProbe,
    PRESETS,
    type EntailmentAnalysis,
    type EvidenceRow,
    type ProbeReport,
    type SemanticsPreset,
  } from "./model";

  interface ModelView {
    ok: true;
    sequentTex: string;
    premiseHeaders: string[];
    premiseTexs: string[];
    conclusionTex: string;
    vars: string[];
    analysis: EntailmentAnalysis;
    dual: DualAnalysis;
    emptyPremises: boolean;
    modelsCount: number;
    trueModelsCount: number;
    totalRows: number;
    statusKind: "ok" | "bad";
    statusText: string;
  }

  interface ErrorView {
    ok: false;
    error: string;
  }

  type View = ModelView | ErrorView;

  let premises = $state(PRESETS[0].premises.join("\n"));
  let conclusion = $state(PRESETS[0].conclusion);

  let probeOverride = $state<{ varsKey: string; bits: number[] } | null>(null);

  function assignmentText(names: string[], bits: number[]): string {
    if (!names.length) return "∅";
    return names.map((name, index) => name + "=" + (bits[index] ? 1 : 0)).join(", ");
  }

  function varsKey(names: string[]): string {
    return names.join("\u0000");
  }

  function premiseList(indices: number[]): string {
    return indices.map((index) => "P" + (index + 1)).join(", ");
  }

  function failingPhrase(indices: number[]): string {
    const head = indices.length === 1 ? "нарушена посылка " : "нарушены посылки ";
    return head + premiseList(indices);
  }

  function evidenceReason(item: EvidenceRow): string {
    if (item.kind === "premise-failure") return "нарушает " + premiseList(item.failingPremises);
    if (item.kind === "conclusion-holds") return "φ = 1";
    return "контрпример";
  }

  function dualValuesText(formulas: Array<{ label: string }>, values: boolean[]): string {
    return formulas.map((formula, index) => formula.label + "=" + (values[index] ? 1 : 0)).join(", ");
  }

  function probeMessage(
    analysis: EntailmentAnalysis,
    report: ProbeReport,
    vars: string[],
  ): { kind: "ok" | "warn" | "bad"; text: string } {
    const where = assignmentText(vars, report.bits);
    const minimal = analysis.minimal;
    if (report.isCounterexample) {
      if (!minimal) return { kind: "bad", text: where + ": контрпример." };
      if (report.weight === minimal.weight) {
        if (report.isMinimalCounterexample) {
          return {
            kind: "bad",
            text: where + " — минимальный контрпример веса " + report.weight + ": все посылки истинны, а φ ложно.",
          };
        }
        return {
          kind: "bad",
          text: where + " — ещё один контрпример минимального веса " + report.weight + ".",
        };
      }
      if (report.weight > minimal.weight) {
        return {
          kind: "bad",
          text: where + " — контрпример веса " + report.weight + ", но минимальный короче: вес " + minimal.weight + ".",
        };
      }
      return { kind: "bad", text: where + " — контрпример веса " + report.weight + "." };
    }
    if (!report.isModel) {
      const phrase = failingPhrase(report.failingPremises);
      if (minimal && report.weight < minimal.weight) {
        return {
          kind: "warn",
          text:
            where +
            ": вес " +
            report.weight +
            " меньше минимального контрпримера (" +
            minimal.weight +
            "), но это не контрпример — " +
            phrase +
            ".",
        };
      }
      if (minimal && report.weight === minimal.weight) {
        return { kind: "warn", text: where + ": тот же вес, что у минимального, но " + phrase + "." };
      }
      return { kind: "warn", text: where + ": не модель посылок — " + phrase + "." };
    }
    if (minimal && report.weight < minimal.weight) {
      return {
        kind: "ok",
        text:
          where +
          ": вес " +
          report.weight +
          " меньше минимального контрпримера (" +
          minimal.weight +
          "), но посылки истинны и φ истинно — следование не ломается.",
      };
    }
    if (minimal && report.weight === minimal.weight) {
      return {
        kind: "ok",
        text: where + ": вес равен минимальному (" + minimal.weight + "), но посылки истинны и φ истинно.",
      };
    }
    return { kind: "ok", text: where + ": модель посылок, φ истинно." };
  }

  const view = $derived.by((): View => {
    try {
      const lines = premises
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      const premiseAsts = lines.map((line) => Logic.parse(line));
      const conclusionAst = Logic.parse(conclusion);
      const limitError = entailmentVarLimitError(premiseAsts, conclusionAst);
      if (limitError) return { ok: false, error: limitError };
      const analysis = analyzeEntailment(premiseAsts, conclusionAst);
      const dual = analyzeDual(premiseAsts, conclusionAst, analysis);
      const premiseTexs = premiseAsts.map((ast) => Logic.toTex(ast));
      const conclusionTex = Logic.toTex(conclusionAst);
      const sequentTex = premiseTexs.length
        ? premiseTexs.join(",\\; ") + " \\models " + conclusionTex
        : "\\models " + conclusionTex;
      const emptyPremises = premiseAsts.length === 0;

      let statusKind: "ok" | "bad";
      let statusText: string;
      if (analysis.holds) {
        statusKind = "ok";
        if (emptyPremises) {
          statusText = "Посылок нет: формула общезначима (тавтология) — истинна на всех наборах.";
        } else if (analysis.conclusionTautology) {
          statusText = "Следствие есть: заключение общезначимо (тавтология), оно истинно на всех наборах.";
        } else {
          statusText = "Следствие есть: на каждом наборе, где посылки истинны, заключение истинно.";
        }
      } else {
        const minimal = analysis.minimal;
        if (!minimal) throw new Error("Не удалось выделить контрпример.");
        statusKind = "bad";
        statusText =
          "Следствия нет. Минимальный контрпример: " +
          assignmentText(analysis.vars, minimal.bits) +
          ". Посылки истинны, заключение ложно.";
      }

      return {
        ok: true,
        sequentTex,
        premiseHeaders: premiseAsts.map((_, index) => "P" + (index + 1)),
        premiseTexs,
        conclusionTex,
        vars: analysis.vars,
        analysis,
        dual,
        emptyPremises,
        modelsCount: analysis.modelCount,
        trueModelsCount: analysis.trueModelCount,
        totalRows: analysis.rows.length,
        statusKind,
        statusText,
      };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });

  const probeBits = $derived.by((): number[] => {
    if (!view.ok) return [];
    if (
      probeOverride &&
      probeOverride.varsKey === varsKey(view.vars) &&
      probeOverride.bits.length === view.vars.length
    ) {
      return probeOverride.bits;
    }
    return defaultProbeBits(view.analysis);
  });

  const probe = $derived.by((): ProbeReport | null => {
    if (!view.ok) return null;
    return inspectProbe(view.analysis, probeBits);
  });

  const probeDualValues = $derived.by((): boolean[] => {
    if (!view.ok || !probe) return [];
    return [...probe.row.premises, !probe.row.conclusion];
  });

  const probeVerdict = $derived.by((): { kind: "ok" | "warn" | "bad"; text: string } | null => {
    if (!view.ok || !probe) return null;
    return probeMessage(view.analysis, probe, view.vars);
  });

  const coreSequentTex = $derived.by((): string => {
    if (!view.ok || !view.analysis.core) return "";
    const parts = view.analysis.core.map((index) => view.premiseTexs[index]);
    return (parts.length ? parts.join(",\\; ") + " " : "") + "\\models " + view.conclusionTex;
  });

  const smallerTotal = $derived.by((): number => {
    if (!view.ok) return 0;
    return view.analysis.layers.reduce((sum, layer) => sum + layer.total, 0);
  });

  function selectProbe(bits: number[]): void {
    if (!view.ok) return;
    probeOverride = { varsKey: varsKey(view.vars), bits: bits.slice() };
  }

  function selectMinimalProbe(): void {
    if (!view.ok || !view.analysis.minimal) return;
    selectProbe(view.analysis.minimal.bits);
  }

  function toggleProbe(index: number): void {
    if (!view.ok) return;
    const next = probeBits.slice();
    next[index] = next[index] ? 0 : 1;
    selectProbe(next);
  }

  function applyPreset(preset: SemanticsPreset): void {
    premises = preset.premises.join("\n");
    conclusion = preset.conclusion;
    probeOverride = null;
  }

  function applyChallengeScenario(): void {
    const preset = PRESETS.find((item) => item.name === "обратная импликация");
    if (preset) applyPreset(preset);
  }

</script>

<section class="card">
  <div class="controls" style="display:block">
    <label class="field" style="margin-bottom:8px">Посылки, одна формула на строку (можно оставить пустыми для проверки общезначимости)
      <textarea
        id="premises"
        rows="3"
        spellcheck="false"
        bind:value={premises}
      ></textarea>
    </label>
    <label class="field">Заключение
      <input
        id="conclusion"
        class="formula-input"
        spellcheck="false"
        autocomplete="off"
        bind:value={conclusion}
      >
    </label>
  </div>
  <div class="btn-row" id="presets">
    {#each PRESETS as preset (preset.name)}
      <button type="button" onclick={() => applyPreset(preset)}>{preset.name}</button>
    {/each}
  </div>
  <div class="formula-box" id="sequent" style="margin-top:12px">
    {#if view.ok}
      <Formula tex={view.sequentTex} />
    {:else}
      ...
    {/if}
  </div>
  <div
    class={`status ${view.ok ? view.statusKind : "bad"}`}
    id="status"
    style="margin-top:10px"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >{view.ok ? view.statusText : view.error}</div>
</section>

<section class="card" id="minimal-panel">
  <h2>Минимальный контрпример</h2>
  {#if !view.ok}
    <div class="status bad" role="status">{view.error}</div>
  {:else if view.analysis.minimal}
    <p class="hint">Поиск идёт по строкам, где все посылки истинны, а заключение ложно; выбирается строка с наименьшим числом истинных переменных.</p>
    <div class="callout warn" id="minimal-counterexample">
      <b>Минимальный контрпример (вес {view.analysis.minimal.weight}):</b>
      {assignmentText(view.vars, view.analysis.minimal.bits)}.
      На нём посылки истинны, а заключение ложно.
    </div>
    {#if view.analysis.minimalGroup.length > 1}
      <div class="sem-alt-row">
        <span class="hint">Ещё минимальные контрпримеры того же веса:</span>
        {#each view.analysis.minimalGroup.slice(1) as alternative (alternative.bits.join(""))}
          <button
            type="button"
            class="sem-alt"
            aria-pressed={bitsEqual(probeBits, alternative.bits)}
            onclick={() => selectProbe(alternative.bits)}
          >{assignmentText(view.vars, alternative.bits)}</button>
        {/each}
      </div>
    {/if}
  {:else}
    <p class="hint">Контрпримера нет: на каждой модели посылок заключение истинно.</p>
  {/if}
  <div id="models">
    {#if view.ok}
      <div class="metric-row">
        <div class="metric">
          <span class="k">моделей посылок</span>
          <span class="v">{view.modelsCount}</span>
        </div>
        <div class="metric">
          <span class="k">с заключением</span>
          <span class="v">{view.trueModelsCount}</span>
        </div>
        <div class="metric">
          <span class="k">всего строк</span>
          <span class="v">{view.totalRows}</span>
        </div>
      </div>
      {#if view.modelsCount === 0}
        <p class="hint">Посылки несовместны: моделей нет, поэтому следствие выполняется.</p>
      {/if}
      <div class="sem-map-wrap">
        <div class="sem-map-head">
          <h3>Карта наборов</h3>
          <div class="sem-map-legend">
            <span><i class="is-model"></i>модель</span>
            <span><i class="is-counter"></i>контрпример</span>
            <span><i class="is-idle"></i>посылки ложны</span>
          </div>
        </div>
        <p class="hint">Клетка — набор значений переменных; нажмите, чтобы подставить его в компаратор.</p>
        <div
          class="sem-map"
          role="group"
          aria-label="Все наборы значений переменных"
          style={`--sem-cols:${view.vars.length <= 3 ? 1 << view.vars.length : 8}`}
        >
          {#each view.analysis.rows as row (row.bits.join(""))}
            {@const model = row.premises.every(Boolean)}
            {@const counter = model && !row.conclusion}
            {@const minimal = Boolean(view.analysis.minimal && bitsEqual(row.bits, view.analysis.minimal.bits) && counter)}
            {@const active = bitsEqual(row.bits, probeBits)}
            <button
              type="button"
              class:is-model={model && !counter}
              class:is-counter={counter}
              class:is-minimal={minimal}
              class:is-probe={active}
              aria-pressed={active}
              title={assignmentText(view.vars, row.bits)}
              aria-label={`${assignmentText(view.vars, row.bits)}: ${counter ? "контрпример" : model ? "модель посылок" : "посылки ложны"}`}
              onclick={() => selectProbe(row.bits)}
            >
              <span class="sem-map-bits">{row.bits.join("") || "∅"}</span>
              <span class="sem-map-mark" aria-hidden="true">{counter ? "×" : model ? "✓" : "·"}</span>
            </button>
          {/each}
        </div>
      </div>
    {/if}
  </div>
</section>

<section class="card" id="minimality-panel">
  <h2>Сертификат минимальности</h2>
  {#if !view.ok}
    <p class="hint">Сертификат появится после исправления формулы.</p>
  {:else}
    <div class="sem-workbench">
      <div class="sem-certificate" id="minimality-certificate">
        {#if view.analysis.holds}
          <h3>Минимальное ядро посылок</h3>
          <p class="hint">
            Контрпримера нет, поэтому сертификат доказывает следствие иначе: перебираем посылки и оставляем минимальное по включению подмножество, которого уже достаточно для φ.
          </p>
          <div class="formula-box" id="core-sequent">
            <Formula tex={coreSequentTex} />
          </div>
          {#if view.analysis.core && view.analysis.core.length === 0}
            <div class="callout ok" id="core-summary">
              <b>Ядро пусто:</b> заключение истинно на всех наборах (тавтология), поэтому посылки не нужны.
            </div>
          {:else}
            <div class={`callout ${view.analysis.coreConsistent ? "ok" : "warn"}`} id="core-summary">
              {#if view.analysis.coreConsistent}
                <b>Ядро совместно:</b> у него есть модели, и на каждой из них заключение истинно.
              {:else}
                <b>Ядро несовместно:</b> общих моделей у его посылок нет, поэтому оно влечёт любую формулу.
              {/if}
            </div>
            {#if view.analysis.coreWitnesses.length}
              <p class="hint">
                Эти же строки служат свидетелями удаления в двойственном наборе Γ ∪ &#123;¬φ&#125;: нажмите на строку, чтобы подсветить её в таблице.
              </p>
              <div class="sem-witnesses">
                {#each view.analysis.coreWitnesses as witness (witness.premiseIndex)}
                  {@const active = bitsEqual(probeBits, witness.bits)}
                  <div class="sem-witness" class:is-active={active}>
                    <div>
                      <b>Без P{witness.premiseIndex + 1}:</b>
                      {assignmentText(view.vars, witness.bits)} — остальные посылки ядра истинны, а φ ложно (¬φ = 1). Значит, P{witness.premiseIndex + 1} нельзя выбросить.
                    </div>
                    <button
                      type="button"
                      class="sem-pick"
                      aria-pressed={active}
                      onclick={() => selectProbe(witness.bits)}
                    >{active ? "выбран" : "проверить"}</button>
                  </div>
                {/each}
              </div>
            {/if}
            {#if view.analysis.droppedPremises.length}
              <p class="hint">
                Лишние посылки, без которых ядро всё ещё влечёт φ: {premiseList(view.analysis.droppedPremises)}.
              </p>
            {/if}
          {/if}
        {:else if view.analysis.minimal}
          <h3>Почему меньшего контрпримера нет</h3>
          {#if view.analysis.layers.length === 0}
            <p class="hint">Минимальный контрпример весит 0: он ломает следование уже без единой истинной переменной.</p>
            <div class="callout warn" id="certificate-empty">
              Наборов меньшего веса нет, поэтому сертификат пуст.
            </div>
          {:else}
            <p class="hint">
              Минимальный контрпример весит {view.analysis.minimal.weight}. Перечислены все наборы меньшего веса ({smallerTotal}): каждый либо нарушает посылку, либо делает φ истинным. Нажмите на набор, чтобы проверить его в компараторе.
            </p>
            <div class="sem-layers">
              {#each view.analysis.layers as layer (layer.weight)}
                <div class="sem-layer">
                  <div class="sem-layer-head">
                    <b>Вес {layer.weight}</b>
                    <span>
                      {layer.total} {pluralRu(layer.total, "набор", "набора", "наборов")}:
                      {layer.blockedByPremises} {pluralRu(layer.blockedByPremises, "нарушает", "нарушают", "нарушают")} посылку,
                      {layer.conclusionModels} {pluralRu(layer.conclusionModels, "даёт", "дают", "дают")} φ = 1
                    </span>
                  </div>
                  <div class="sem-layer-rows">
                    {#each layer.rows as item (item.bits.join(""))}
                      {@const active = bitsEqual(probeBits, item.bits)}
                      <button
                        type="button"
                        class="sem-evidence"
                        class:is-active={active}
                        aria-pressed={active}
                        onclick={() => selectProbe(item.bits)}
                      >
                        <span class="mono">{assignmentText(view.vars, item.bits)}</span>
                        <span class="sem-evidence-reason">{evidenceReason(item)}</span>
                      </button>
                    {/each}
                  </div>
                </div>
              {/each}
            </div>
          {/if}
        {/if}
      </div>
      <aside class="sem-comparator" id="comparator">
        <h3>Компаратор наборов</h3>
        {#if view.vars.length}
          <div class="sem-toggles">
            {#each view.vars as name, index (name)}
              <button
                type="button"
                class="sem-toggle"
                class:on={probeBits[index] === 1}
                aria-pressed={probeBits[index] === 1}
                onclick={() => toggleProbe(index)}
              >{name} = {probeBits[index] ? 1 : 0}</button>
            {/each}
          </div>
        {:else}
          <p class="hint">В формулах нет переменных: доступен единственный пустой набор.</p>
        {/if}
        {#if probe && probeVerdict}
          <div class="sem-eval" id="probe-eval">
            {#each view.premiseHeaders as label, index (label)}
              <span class={`sem-eval-item ${probe.row.premises[index] ? "is-true" : "is-false"}`}>
                {label} = {probe.row.premises[index] ? 1 : 0}
              </span>
            {/each}
            <span class={`sem-eval-item ${probe.row.conclusion ? "is-true" : "is-false"}`}>
              φ = {probe.row.conclusion ? 1 : 0}
            </span>
            <span class={`sem-eval-item ${probe.row.conclusion ? "is-false" : "is-true"}`}>
              ¬φ = {probe.row.conclusion ? 0 : 1}
            </span>
          </div>
          <div class={`callout ${probeVerdict.kind}`} id="probe-verdict" role="status" aria-live="polite">
            {probeVerdict.text}
          </div>
          {#if view.analysis.minimal}
            <div class="btn-row" style="margin-top:8px">
              <button
                type="button"
                class="sem-pick"
                aria-pressed={bitsEqual(probeBits, view.analysis.minimal.bits)}
                onclick={selectMinimalProbe}
              >Показать минимальный контрпример</button>
            </div>
          {/if}
        {/if}
      </aside>
    </div>
  {/if}
</section>

<section class="card" id="dual-panel">
  <h2><MathText text={String.raw`Двойственный взгляд: $\Gamma \cup \{\neg\varphi\}$`} /></h2>
  {#if !view.ok}
    <p class="hint">Двойственный набор появится после исправления формулы.</p>
  {:else}
    <p class="hint">
      <MathText text={String.raw`$\Gamma \models \varphi$ равносильно невыполнимости набора $\Gamma \cup \{\neg\varphi\}$: его модель — ровно контрпример. Каждая формула набора показана в КНФ.`} />
    </p>
    {#if view.dual.emptyPremises}
      <p class="hint" id="dual-empty">Посылок нет: проверяется общезначимость φ, то есть невыполнимость одного &#123;¬φ&#125;.</p>
    {/if}
    <div class="sem-dual-set" id="dual-formula-set">
      {#each view.dual.formulas as formula (formula.id)}
        <div class={`sem-dual-entry ${formula.role === "negated-conclusion" ? "is-negated" : ""}`}>
          <span class="sem-dual-label">{formula.label}</span>
          <span class="sem-dual-tex"><Formula tex={formula.tex} /></span>
          <span class="sem-dual-equiv" aria-hidden="true">≡</span>
          <span class="sem-dual-tex sem-dual-cnf"><Formula tex={formula.cnfTex} /></span>
        </div>
      {/each}
    </div>
    <div class={`callout ${view.dual.satisfiable ? "warn" : "ok"}`} id="dual-status" role="status" aria-live="polite">
      {#if view.dual.satisfiable && view.dual.minimalCountermodel}
        <b>Набор выполним.</b>
        Минимальная модель Γ ∪ &#123;¬φ&#125;: {assignmentText(view.vars, view.dual.minimalCountermodel.bits)} (вес {view.dual.minimalCountermodel.weight}).
        На этой строке все посылки истинны, а φ ложно, — это минимальный контрпример.
      {:else if view.dual.unsatCore}
        <b>Набор невыполним.</b> Значит, Γ ⊨ φ.
        {#if view.dual.unsatCore.kind === "tautology"}
          Формула φ — тавтология: уже одно ¬φ невыполнимо без посылок.
        {:else if view.dual.unsatCore.kind === "inconsistent-premises"}
          Посылки несовместны: ядро {view.dual.unsatCore.labels.join(", ")} невыполнимо без ¬φ.
        {:else}
          Минимальное невыполнимое ядро: {view.dual.unsatCore.labels.join(", ")}.
        {/if}
      {/if}
    </div>
    {#if view.dual.unsatCore}
      <div class="sem-dual-core" id="dual-core">
        <h3>Минимальное невыполнимое ядро</h3>
        <p class="hint">
          Ядро минимально по включению: удаление любой его формулы делает набор выполнимым. Строки-свидетели ниже выбирают набор в таблице и компараторе.
        </p>
        <div class="sem-core-chips" aria-label="Формулы ядра">
          {#each view.dual.unsatCore.indices as index (view.dual.formulas[index].id)}
            <span class="sem-core-chip">
              <span class="sem-core-chip-label">{view.dual.formulas[index].label}</span>
              <Formula tex={view.dual.formulas[index].tex} />
            </span>
          {/each}
        </div>
        <div class="sem-witnesses">
          {#each view.dual.unsatCore.witnesses as witness (witness.formulaId)}
            {@const active = bitsEqual(probeBits, witness.bits)}
            <div class="sem-witness" class:is-active={active}>
              <div>
                <b>Без {witness.label}:</b>
                {assignmentText(view.vars, witness.bits)} — значения формул: {dualValuesText(view.dual.formulas, witness.values)}. Остальные формулы ядра истинны, поэтому без {witness.label} набор выполним.
              </div>
              <button
                type="button"
                class="sem-pick"
                aria-pressed={active}
                onclick={() => selectProbe(witness.bits)}
              >{active ? "выбран" : "проверить"}</button>
            </div>
          {/each}
        </div>
      </div>
    {/if}
    {#if view.dual.minimalCountermodel}
      <div class="sem-dual-model" id="dual-countermodel">
        <h3>Минимальная модель набора — контрпример</h3>
        <p class="hint">
          Модель Γ ∪ &#123;¬φ&#125; делает истинными все посылки и ¬φ; выбирается строка с наименьшим числом истинных переменных.
        </p>
        <div class="callout warn">
          <b>Вес {view.dual.minimalCountermodel.weight}:</b>
          {assignmentText(view.vars, view.dual.minimalCountermodel.bits)} — значения формул: {dualValuesText(view.dual.formulas, view.dual.minimalCountermodel.values)}.
        </div>
        <div class="sem-alt-row">
          {#each view.dual.minimalCountermodelGroup as item (item.bits.join(""))}
            {@const active = bitsEqual(probeBits, item.bits)}
            <button
              type="button"
              class="sem-alt"
              aria-pressed={active}
              onclick={() => selectProbe(item.bits)}
            >{assignmentText(view.vars, item.bits)}</button>
          {/each}
        </div>
      </div>
    {/if}
    {#if probe}
      <div class="sem-dual-probe" id="dual-probe" aria-live="polite">
        <b>Выбранная строка:</b>
        {assignmentText(view.vars, probe.bits)} → {dualValuesText(view.dual.formulas, probeDualValues)}.
        {#if probeDualValues.every(Boolean)}
          Набор Γ ∪ &#123;¬φ&#125; выполнен: это контрпример.
        {:else}
          Набор Γ ∪ &#123;¬φ&#125; не выполнен.
        {/if}
      </div>
    {/if}
  {/if}
</section>

<section class="card">
  <details class="models-details">
    <summary>Показать все модели и таблицу истинности ({view.ok ? view.totalRows : 0})</summary>
    <div class="tt-wrap" id="table" style="margin-top:10px">
      {#if view.ok}
        <table class="data">
          <thead>
            <tr>
              {#each view.vars as name (name)}
                <th>{name}</th>
              {/each}
              {#each view.premiseHeaders as label (label)}
                <th>{label}</th>
              {/each}
              <th><Formula tex="\varphi" /></th>
              <th><Formula tex="\neg\varphi" /></th>
              <th>набор</th>
            </tr>
          </thead>
          <tbody>
            {#each view.analysis.rows as row, rowIndex (rowIndex)}
              {@const allTrue = row.premises.every(Boolean)}
              {@const bad = allTrue && !row.conclusion}
              {@const selected = bitsEqual(probeBits, row.bits)}
              <tr class={`${bad ? "bad-row" : allTrue ? "hl" : ""}${selected ? " selected" : ""}`.trim()}>
                {#each row.bits as bit, bitIndex (bitIndex)}
                  <td class="mono">{bit}</td>
                {/each}
                {#each row.premises as value, premiseIndex (premiseIndex)}
                  <td class="mono"><Formula tex={value ? "1" : "0"} /></td>
                {/each}
                <td class="mono"><Formula tex={row.conclusion ? "1" : "0"} /></td>
                <td class="mono"><Formula tex={row.conclusion ? "0" : "1"} /></td>
                <td>
                  <button
                    type="button"
                    class="sem-pick"
                    aria-pressed={selected}
                    aria-label={`Сравнить набор ${assignmentText(view.vars, row.bits)}`}
                    onclick={() => selectProbe(row.bits)}
                  >{selected ? "выбран" : "сравнить"}</button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </div>
  </details>
</section>

<ChallengeCard
  title="Минимальный контрпример обратной импликации"
  prompt={String.raw`Рассмотрите посылки $A \to B$ и $B$ и заключение $A$. Каков вес минимального контрпримера, то есть число истинных переменных в минимальном наборе, опровергающем следование?`}
  formulas={[String.raw`\text{посылки: } A \to B,\ B`, String.raw`\text{заключение: } A`]}
  inputLabel="Вес контрпримера"
  placeholder="число"
  accepted={["1", "один"]}
  hint={String.raw`Ищите набор с наименьшим числом истинных переменных $A$ и $B$, на котором все посылки истинны, а заключение ложно. Перебирайте наборы по возрастанию веса.`}
  explanation={String.raw`Набор $A=0$, $B=1$ делает обе посылки истинными, а заключение ложным; его вес равен 1. Набор веса 0 ($A=0$, $B=0$) не подходит, потому что посылка $B$ ложна.`}
  applyLabel="Показать пример на стенде"
  onApply={applyChallengeScenario}
/>
