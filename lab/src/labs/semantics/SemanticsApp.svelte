<script lang="ts">
  import * as Logic from "../../domain/logic";
  import Formula from "../shared/Formula.svelte";
  import {
    analyzeEntailment,
    bitsEqual,
    defaultProbeBits,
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
  let premisesEl = $state<HTMLTextAreaElement | null>(null);
  let conclusionEl = $state<HTMLInputElement | null>(null);
  let probeOverride = $state<{ varsKey: string; bits: number[] } | null>(null);

  function assignmentText(names: string[], bits: number[]): string {
    if (!names.length) return "∅";
    return names.map((name, index) => name + "=" + (bits[index] ? 1 : 0)).join(", ");
  }

  function varsKey(names: string[]): string {
    return names.join("\u0000");
  }

  function plural(count: number, one: string, few: string, many: string): string {
    const mod100 = Math.abs(count) % 100;
    const mod10 = mod100 % 10;
    if (mod100 >= 11 && mod100 <= 14) return many;
    if (mod10 === 1) return one;
    if (mod10 >= 2 && mod10 <= 4) return few;
    return many;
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
      if (!lines.length) throw new Error("Нужна хотя бы одна посылка.");
      const premiseAsts = lines.map((line) => Logic.parse(line));
      const conclusionAst = Logic.parse(conclusion);
      const analysis = analyzeEntailment(premiseAsts, conclusionAst);
      const premiseTexs = premiseAsts.map((ast) => Logic.toTex(ast));
      const conclusionTex = Logic.toTex(conclusionAst);
      const sequentTex = premiseTexs.join(",\\; ") + " \\models " + conclusionTex;

      let statusKind: "ok" | "bad";
      let statusText: string;
      if (analysis.holds) {
        statusKind = "ok";
        statusText = "Следствие есть: на каждом наборе, где посылки истинны, заключение истинно.";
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

  function check(): void {
    if (premisesEl) premises = premisesEl.value;
    if (conclusionEl) conclusion = conclusionEl.value;
  }
</script>

<section class="card">
  <div class="controls" style="display:block">
    <label class="field" style="margin-bottom:8px">Посылки, одна формула на строку
      <textarea
        id="premises"
        rows="3"
        spellcheck="false"
        bind:this={premisesEl}
        bind:value={premises}
      ></textarea>
    </label>
    <label class="field">Заключение
      <input
        id="conclusion"
        class="formula-input"
        spellcheck="false"
        autocomplete="off"
        bind:this={conclusionEl}
        bind:value={conclusion}
      >
    </label>
    <div class="btn-row" style="margin-top:10px">
      <button id="check" class="active" type="button" onclick={check}>Проверить</button>
    </div>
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
              <div class="sem-witnesses">
                {#each view.analysis.coreWitnesses as witness (witness.premiseIndex)}
                  {@const active = bitsEqual(probeBits, witness.bits)}
                  <div class="sem-witness" class:is-active={active}>
                    <div>
                      <b>Без P{witness.premiseIndex + 1}:</b>
                      {assignmentText(view.vars, witness.bits)} — остальные посылки ядра истинны, а φ ложно. Значит, P{witness.premiseIndex + 1} нельзя выбросить.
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
                      {layer.total} {plural(layer.total, "набор", "набора", "наборов")}:
                      {layer.blockedByPremises} {plural(layer.blockedByPremises, "нарушает", "нарушают", "нарушают")} посылку,
                      {layer.conclusionModels} {plural(layer.conclusionModels, "даёт", "дают", "дают")} φ = 1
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
              <th>φ</th>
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
