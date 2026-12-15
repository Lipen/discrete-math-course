<script>
  import { fmt } from "../../core/bits";
  import Formula from "../shared/Formula.svelte";
  import {
    PRESET_OPTIONS,
    codeRows,
    computeHuffman,
    entriesForPreset,
    entriesToText,
    layoutTree,
    nodeLabel,
    parseFrequencies,
  } from "./model";

  const initialEntries = entriesForPreset("classic");

  let preset = $state("classic");
  let freqText = $state(entriesToText(initialEntries));
  let appliedEntries = $state.raw(initialEntries);
  let statusText = $state("Готовый набор загружен.");
  let statusKind = $state("ok");

  const model = $derived(computeHuffman(appliedEntries));
  const layout = $derived(layoutTree(model.tree, model.codes));
  const rows = $derived(codeRows(model.codes));

  function setStatus(text, kind) {
    statusText = text;
    statusKind = kind;
  }

  function errorText(error) {
    return error instanceof Error ? error.message : String(error);
  }

  function onPresetChange(name) {
    try {
      const next = entriesForPreset(name);
      preset = name;
      appliedEntries = next;
      freqText = entriesToText(next);
      setStatus("Готовый набор загружен.", "ok");
    } catch (error) {
      setStatus(errorText(error), "bad");
    }
  }

  function applyText() {
    try {
      const next = parseFrequencies(freqText);
      appliedEntries = next;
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
  <h2>Слияния</h2>
  <div id="merges">
    {#if !model.stats.merges.length}
      <p class="muted">Для одного символа слияний нет.</p>
    {:else}
      <table class="data">
        <thead>
          <tr>
            <th>шаг</th>
            <th class="left">слияние</th>
            <th>вес</th>
          </tr>
        </thead>
        <tbody>
          {#each model.stats.merges as merge, index}
            <tr>
              <td class="mono">{index + 1}</td>
              <td class="left mono">{nodeLabel(merge.left)} + {nodeLabel(merge.right)}</td>
              <td class="mono">{merge.weight}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>
  <p class="hint">На каждом шаге сливаются два узла с наименьшим весом. Вес родителя равен сумме весов детей.</p>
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
