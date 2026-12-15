<script lang="ts">
  import * as Logic from "../../domain/logic";
  import Formula from "../shared/Formula.svelte";

  interface Preset {
    name: string;
    premises: string[];
    conclusion: string;
  }

  const presets: Preset[] = [
    { name: "modus ponens", premises: ["A → B", "A"], conclusion: "B" },
    { name: "modus tollens", premises: ["A → B", "¬B"], conclusion: "¬A" },
    { name: "гипотетический силлогизм", premises: ["A → B", "B → C"], conclusion: "A → C" },
    { name: "дизъюнктивный силлогизм", premises: ["A ∨ B", "¬A"], conclusion: "B" },
    { name: "обратная импликация", premises: ["A → B", "B"], conclusion: "A" },
    { name: "ошибка дизъюнкции", premises: ["A ∨ B", "A"], conclusion: "¬B" },
    { name: "де Морган", premises: ["¬(A ∧ B)", "A"], conclusion: "¬B" },
  ];

  interface ModelView {
    ok: true;
    sequentTex: string;
    premiseHeaders: string[];
    vars: string[];
    rows: Logic.EntailmentRow[];
    modelsCount: number;
    trueModelsCount: number;
    totalRows: number;
    statusKind: "ok" | "bad";
    statusText: string;
    minimal: { names: string[]; bits: boolean[] } | null;
  }

  interface ErrorView {
    ok: false;
    error: string;
  }

  type View = ModelView | ErrorView;

  let premises = $state(presets[0].premises.join("\n"));
  let conclusion = $state(presets[0].conclusion);
  let premisesEl = $state<HTMLTextAreaElement | null>(null);
  let conclusionEl = $state<HTMLInputElement | null>(null);

  const view = $derived.by((): View => {
    try {
      const lines = premises
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (!lines.length) throw new Error("Нужна хотя бы одна посылка.");
      const premiseAsts = lines.map((line) => Logic.parse(line));
      const conclusionAst = Logic.parse(conclusion);
      const result = Logic.entails(premiseAsts, conclusionAst);
      const all = premiseAsts.map((ast) => Logic.toTex(ast)).join(",\\; ");
      const sequentTex = all + " \\models " + Logic.toTex(conclusionAst);

      let statusKind: "ok" | "bad";
      let statusText: string;
      if (result.holds) {
        statusKind = "ok";
        statusText = "Следствие есть: на каждом наборе, где посылки истинны, заключение истинно.";
      } else {
        const ce = result.counterexample;
        statusKind = "bad";
        if (ce) {
          const bits = result.vars.map((name, i) => name + "=" + ce.bits[i]).join(", ");
          statusText = "Следствия нет. Контрпример: " + bits + ". Посылки истинны, заключение ложно.";
        } else {
          statusText = "";
        }
      }

      const models = result.rows.filter((row) => row.premises.every(Boolean));
      const trueModels = models.filter((row) => row.conclusion);
      const badRows = models.filter((row) => !row.conclusion);
      const minimalRow = badRows
        .slice()
        .sort((a, b) => {
          const countA = a.bits.filter(Boolean).length;
          const countB = b.bits.filter(Boolean).length;
          return countA - countB || a.bits.join("").localeCompare(b.bits.join(""));
        })[0];
      return {
        ok: true,
        sequentTex,
        premiseHeaders: premiseAsts.map((_, index) => "P" + (index + 1)),
        vars: result.vars,
        rows: result.rows,
        modelsCount: models.length,
        trueModelsCount: trueModels.length,
        totalRows: result.rows.length,
        statusKind,
        statusText,
        minimal: minimalRow ? { names: result.vars, bits: minimalRow.bits } : null,
      };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });

  function applyPreset(preset: Preset): void {
    premises = preset.premises.join("\n");
    conclusion = preset.conclusion;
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
    {#each presets as preset (preset.name)}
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
  {:else if view.minimal}
    <p class="hint">Поиск идёт по строкам, где все посылки истинны, а заключение ложно; выбирается строка с наименьшим числом истинных переменных.</p>
    <div class="callout warn" id="minimal-counterexample">
      <b>Минимальный контрпример:</b>
      {view.minimal.names.map((name, index) => `${name}=${view.minimal.bits[index] ? 1 : 0}`).join(", ")}.
      На нём посылки истинны, а заключение ложно.
    </div>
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
            </tr>
          </thead>
          <tbody>
            {#each view.rows as row, rowIndex (rowIndex)}
              {@const allTrue = row.premises.every(Boolean)}
              {@const bad = allTrue && !row.conclusion}
              <tr class={bad ? "bad-row" : allTrue ? "hl" : ""}>
                {#each row.bits as bit, bitIndex (bitIndex)}
                  <td class="mono">{bit}</td>
                {/each}
                {#each row.premises as value, premiseIndex (premiseIndex)}
                  <td class="mono"><Formula tex={value ? "1" : "0"} /></td>
                {/each}
                <td class="mono"><Formula tex={row.conclusion ? "1" : "0"} /></td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </div>
  </details>
</section>
