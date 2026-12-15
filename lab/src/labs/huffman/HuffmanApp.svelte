<script>
  import { fmt } from "../../core/bits";
  import Formula from "../shared/Formula.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import {
    PRESET_OPTIONS,
    codeRows,
    computeHuffman,
    entriesForPreset,
    entriesToText,
    layoutTree,
    nodeName,
    parseFrequencies,
  } from "./model";

  const initialEntries = entriesForPreset("classic");
  const modeOptions = [
    { id: "step", label: "по шагам" },
    { id: "auto", label: "авто" },
  ];

  let preset = $state("classic");
  let freqText = $state(entriesToText(initialEntries));
  let appliedEntries = $state.raw(initialEntries);
  let statusText = $state("Готовый набор загружен.");
  let statusKind = $state("ok");
  let step = $state(0);
  let playMode = $state("step");

  const model = $derived(computeHuffman(appliedEntries));
  const layout = $derived(layoutTree(model.tree, model.codes));
  const rows = $derived(codeRows(model.codes));
  const stepCount = $derived(model.stats.merges.length);
  const currentMerge = $derived(step > 0 ? model.stats.merges[step - 1] : null);
  const currentTie = $derived(currentMerge ? currentMerge.tie : null);
  const currentForest = $derived(currentMerge ? currentMerge.forestAfter : model.stats.initialForest);
  const tieSteps = $derived(model.stats.merges.filter((merge) => merge.tie !== null).length);

  $effect(() => {
    if (playMode !== "auto" || step >= stepCount) return;
    const timer = setTimeout(() => {
      step = Math.min(stepCount, step + 1);
    }, 900);
    return () => clearTimeout(timer);
  });

  function setStatus(text, kind) {
    statusText = text;
    statusKind = kind;
  }

  function errorText(error) {
    return error instanceof Error ? error.message : String(error);
  }

  function setMode(mode) {
    playMode = mode;
    if (mode === "auto" && stepCount > 0 && step >= stepCount) step = 0;
  }

  function goStep(next) {
    playMode = "step";
    step = Math.max(0, Math.min(stepCount, next));
  }

  function prevStep() {
    goStep(step - 1);
  }

  function nextStep() {
    goStep(step + 1);
  }

  function runAll() {
    goStep(stepCount);
  }

  function resetStep() {
    goStep(0);
  }

  function onPresetChange(name) {
    try {
      const next = entriesForPreset(name);
      preset = name;
      appliedEntries = next;
      freqText = entriesToText(next);
      step = 0;
      setStatus("Готовый набор загружен.", "ok");
    } catch (error) {
      setStatus(errorText(error), "bad");
    }
  }

  function applyText() {
    try {
      const next = parseFrequencies(freqText);
      appliedEntries = next;
      step = 0;
      setStatus("Частоты приняты: " + next.length + " символов.", "ok");
    } catch (error) {
      setStatus(errorText(error), "bad");
    }
  }
</script>

<section class="card">
  <div class="controls">
    <label>Готовый набор
      <select id="preset" value={preset} onchange={(event) => onPresetChange(event.currentTarget.value)}>
        {#each PRESET_OPTIONS as option}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
    </label>
    <div class="btn-row">
      <button id="apply" class="active" type="button" onclick={applyText}>Применить</button>
    </div>
  </div>

  <div class="split-wide-right">
    <div>
      <h3>Частоты</h3>
      <textarea
        id="freq"
        rows="8"
        spellcheck="false"
        aria-label="Частоты символов"
        aria-describedby="freq-hint"
        bind:value={freqText}
      ></textarea>
      <p class="hint" id="freq-hint">Одна строка на символ: имя и вес через пробел. Вес положительный.</p>
      <div
        class={`status ${statusKind}`}
        id="freq-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >{statusText}</div>
    </div>
    <div>
      <h3>Дерево</h3>
      <div class="tree-wrap" id="tree">
        {#if layout}
          <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label="Дерево Хаффмана">
            {#each layout.edges as edge}
              <line
                x1={edge.x1}
                y1={edge.y1}
                x2={edge.x2}
                y2={edge.y2}
                stroke="#b7ae9e"
                stroke-width="1.5"
              />
              <text
                x={edge.labelX}
                y={edge.labelY}
                text-anchor="middle"
                font-family="var(--mono)"
                font-size="10"
                fill="#6b6558">{edge.bit}</text>
            {/each}
            {#each layout.nodes as node}
              {#if node.isLeaf}
                <rect
                  x={node.x - 30}
                  y={node.y - 21}
                  width="60"
                  height="42"
                  rx="9"
                  fill="#fbf0dc"
                  stroke="#c79a4e"
                  stroke-width="1.5"
                />
                <text
                  x={node.x}
                  y={node.y - 3}
                  text-anchor="middle"
                  font-family="var(--mono)"
                  font-size="12"
                  font-weight="700"
                  fill="#1d2733">{node.symbol}</text>
                <text
                  x={node.x}
                  y={node.y + 13}
                  text-anchor="middle"
                  font-family="var(--mono)"
                  font-size="10"
                  fill="#7c5210">{node.weight} · {node.code}</text>
              {:else}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="20"
                  fill="#f1eee7"
                  stroke="#8c8374"
                  stroke-width="1.4"
                />
                <text
                  x={node.x}
                  y={node.y + 5}
                  text-anchor="middle"
                  font-family="var(--mono)"
                  font-size="11"
                  font-weight="650"
                  fill="#1d2733">{node.weight}</text>
              {/if}
            {/each}
          </svg>
        {:else}
          <p class="muted">Нет дерева.</p>
        {/if}
      </div>
    </div>
  </div>
</section>

<section class="card">
  <h2>Жадные слияния</h2>
  <div class="controls">
    <div class="control-group">
      <span class="control-label">Режим</span>
      <Segmented
        options={modeOptions}
        value={playMode}
        onChange={setMode}
        label="Режим показа слияний"
      />
    </div>
    <div class="btn-row" style="margin-left: auto">
      <button id="merge-prev" type="button" onclick={prevStep} disabled={step === 0}>Назад</button>
      <button id="merge-next" type="button" onclick={nextStep} disabled={step >= stepCount}>Следующий шаг</button>
      <button id="merge-end" type="button" onclick={runAll} disabled={step >= stepCount}>В конец</button>
      <button id="merge-reset" type="button" onclick={resetStep} disabled={step === 0}>Сброс</button>
    </div>
  </div>

  <div id="merges">
    {#if stepCount === 0}
      <p class="muted">Для одного символа слияний нет: дерево состоит из одного листа.</p>
      <div class="chips" aria-label="Исходная очередь">
        {#each model.stats.initialForest as item}
          <span class="chip mono">{item.label}</span>
        {/each}
      </div>
    {:else}
      <div class="panel" id="huffman-step" aria-live="polite">
        <div class="panel-head">
          <div>
            <div class="eyebrow">шаг {step} из {stepCount}</div>
            <h3>
              {currentMerge
                ? `Слияние ${step}: ${nodeName(currentMerge.left)} + ${nodeName(currentMerge.right)}`
                : "Исходная очередь"}
            </h3>
          </div>
          <span class="pill info">лес: {currentForest.length}</span>
        </div>

        {#if currentMerge}
          <div class="metric-row">
            <div class="metric" style="min-width: 200px">
              <span class="k">два минимума</span>
              <span class="v" style="font-size: 14px; line-height: 1.35">
                {nodeName(currentMerge.left)} и {nodeName(currentMerge.right)}
              </span>
            </div>
            <div class="metric">
              <span class="k">новый вес</span>
              <span class="v">{currentMerge.weight}</span>
            </div>
            <div class="metric">
              <span class="k">узлов в лесе</span>
              <span class="v">{currentMerge.forestAfter.length}</span>
            </div>
          </div>
          <div class="control-label" style="margin: 10px 0 4px">Очередь перед слиянием</div>
          <div class="chips" aria-label="Очередь перед слиянием">
            {#each currentMerge.forestBefore as item}
              <span class="chip mono">{item.label}</span>
            {/each}
          </div>
          <div class="control-label" style="margin: 10px 0 4px">Лес после слияния</div>
          <div class="chips" aria-label="Лес после слияния">
            {#each currentMerge.forestAfter as item}
              <span class="chip mono">{item.label}</span>
            {/each}
          </div>
        {:else}
          <p class="hint">
            Лес состоит из исходных листьев, упорядоченных по весу. На следующем шаге будут взяты два минимальных узла.
          </p>
          <div class="control-label" style="margin: 10px 0 4px">Очередь</div>
          <div class="chips" aria-label="Исходная очередь">
            {#each currentForest as item}
              <span class="chip mono">{item.label}</span>
            {/each}
          </div>
        {/if}

        {#if currentTie}
          <div class="callout warn" id="huffman-tie" style="margin-top: 12px">
            <strong>Ничья по весу {currentTie.weight}:</strong>
            <span class="mono">{currentTie.labels.join(", ")}</span>.
            {#if currentTie.kind === "minimum"}
              {#if currentTie.hasChoice}
                Выбраны {currentTie.chosen[0]} и {currentTie.chosen[1]}; среди равных минимальных узлов можно взять любую другую пару.
              {:else}
                Оба минимальных узла сливаются вместе, выбор — только в порядке детей 0 и 1.
              {/if}
            {:else}
              Наименьший узел — {currentTie.chosen[0]}; на второе место претендуют узлы веса {currentTie.weight}.
              Выбран {currentTie.chosen[1]}, но любой из них на втором месте даёт ту же оптимальную стоимость.
            {/if}
            <br />
            Любой выбор при ничьей даёт оптимальный код, поэтому показанное дерево — один из оптимальных вариантов.
            Средняя длина <Formula tex="L" /> не меняется; отдельные символы равного веса могут обменяться длинами кодов,
            но их суммарный вклад в <Formula tex="L" /> сохраняется.
          </div>
        {/if}
      </div>

      <table class="data" style="margin-top: 14px">
        <thead>
          <tr>
            <th>шаг</th>
            <th class="left">слияние</th>
            <th>вес</th>
            <th>ничья</th>
          </tr>
        </thead>
        <tbody>
          {#each model.stats.merges as merge}
            <tr class:hl={step === merge.step}>
              <td class="mono">
                <button
                  type="button"
                  class:active={step === merge.step}
                  style="min-width: 30px; padding: 2px 8px; font-family: var(--mono)"
                  aria-label={`Перейти к шагу ${merge.step}`}
                  aria-pressed={step === merge.step}
                  onclick={() => goStep(merge.step)}
                >{merge.step}</button>
              </td>
              <td class="left mono">{nodeName(merge.left)} + {nodeName(merge.right)}</td>
              <td class="mono">{merge.weight}</td>
              <td>
                {#if merge.tie}
                  <span class="pill warn">вес {merge.tie.weight}</span>
                {:else}
                  <span class="muted">—</span>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>
  <p class="hint">
    На каждом шаге сливаются два узла с наименьшим весом; вес родителя равен сумме весов детей.
    {#if tieSteps > 0}
      Шагов с ничьей: {tieSteps}. При любой разрешённой ничьей получается оптимальный код;
      показанное дерево — один из оптимальных вариантов.
    {:else}
      В этом наборе веса на каждом шаге различаются, поэтому ничьих нет.
    {/if}
  </p>
</section>

<section class="card">
  <h2>Коды</h2>
  <div class="tt-wrap" id="codes">
    {#if model.tree}
      <table class="data">
        <thead>
          <tr>
            <th class="left">символ</th>
            <th>вес</th>
            <th>вероятность</th>
            <th class="left">код</th>
            <th>длина</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as row}
            {@const probability = row.weight / model.stats.total}
            <tr>
              <td class="left mono">{row.symbol}</td>
              <td class="mono">{row.weight}</td>
              <td class="mono">{fmt(probability, 3)}</td>
              <td class="left mono">{row.code}</td>
              <td class="mono">{row.code.length}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>
</section>

<section class="card">
  <h2>Средняя длина и энтропия</h2>
  <div class="metric-row" id="cost">
    <div class="metric">
      <span class="k"><Formula tex="L" />, средняя длина</span>
      <span class="v">{fmt(model.stats.L, 3)}</span>
    </div>
    <div class="metric">
      <span class="k"><Formula tex="H" />, энтропия</span>
      <span class="v">{fmt(model.stats.H, 3)}</span>
    </div>
    <div class="metric">
      <span class="k"><Formula tex="L - H" /></span>
      <span class="v">{fmt(model.stats.gap, 3)}</span>
    </div>
    <div class="metric">
      <span class="k">символов</span>
      <span class="v">{appliedEntries.length}</span>
    </div>
  </div>
  <p class="hint">
    <Formula tex="L" /> задаёт среднюю длину кода, <Formula tex="H" /> энтропию источника.
    Запас <Formula tex="L - H" /> показывает, насколько код длиннее теоретического минимума.
  </p>
</section>
