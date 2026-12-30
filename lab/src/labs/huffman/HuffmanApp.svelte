<script>
  import { fmt } from "../../core/bits";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import Tabs from "../shared/Tabs.svelte";
  import { initialTab } from "../shared/tabs";
  import {
    PRESET_OPTIONS,
    checkPrefixFree,
    codeRows,
    compareWithShannonFano,
    computeHuffman,
    decodeStream,
    encodeStream,
    entriesForPreset,
    entriesToText,
    kraftForLengths,
    kraftForRows,
    layoutTree,
    nodeName,
    parseLengthList,
    parseFrequencies,
  } from "./model";

  const initialEntries = entriesForPreset("classic");
  const modeOptions = [
    { id: "step", label: "по шагам" },
    { id: "auto", label: "авто" },
  ];
  const intervalFills = [
    "var(--accent-soft)",
    "var(--violet-soft)",
    "var(--amber-soft)",
    "var(--green-soft)",
  ];

  function defaultStreamSymbols(entries) {
    const model = computeHuffman(entries);
    const rows = codeRows(model.codes);
    return rows.slice(0, Math.min(3, rows.length)).map((row) => row.symbol);
  }

  function defaultStreamBits(entries, symbols) {
    const model = computeHuffman(entries);
    return encodeStream(symbols, codeRows(model.codes)).bits;
  }

  const initialStreamSymbols = defaultStreamSymbols(initialEntries);

  let preset = $state("classic");
  let freqText = $state(entriesToText(initialEntries));
  let appliedEntries = $state.raw(initialEntries);
  let statusText = $state("Готовый набор загружен.");
  let statusKind = $state("ok");
  let step = $state(0);
  let playMode = $state("step");
  let selectedSymbol = $state("");
  let streamMessage = $state(initialStreamSymbols);
  let streamBits = $state(defaultStreamBits(initialEntries, initialStreamSymbols));
  let lengthText = $state("1, 2, 3, 3");
  let activeTab = $state(initialTab(["tree", "codes", "kraft", "stream"], "tree"));

  const labTabs = [
    { id: "tree", label: "Дерево" },
    { id: "codes", label: "Коды и длина" },
    { id: "kraft", label: "Крафт" },
    { id: "stream", label: "Поток" },
  ];

  const setupHelp = {
    title: "Частоты и дерево",
    summary: "Задайте символы и их веса; дерево Хаффмана строится жадно из двух самых лёгких узлов.",
    details: [
      "Одна строка — один символ и положительный вес: A 35, B 17 и так далее.",
      "Листья дерева соответствуют символам, путь от корня к листу задаёт кодовое слово.",
      "Нажмите на лист, чтобы подсветить символ и его код в таблицах.",
    ],
  };

  const mergeHelp = {
    title: "Жадные слияния",
    summary: "На каждом шаге два минимальных узла леса становятся детьми нового узла с весом-суммой.",
    details: [
      "Шаги можно листать вручную или включить автоматический показ.",
      "При равных весах возникает ничья; любой допустимый выбор даёт оптимальную среднюю длину.",
      "В таблице слияний виден весь путь леса от исходных листьев до корня.",
    ],
  };

  const codesHelp = {
    title: "Коды и средняя длина",
    summary: "Кодовое слово — путь от корня к листу; средняя длина L — взвешенное по вероятностям среднее длин кодов.",
    details: [
      "Энтропия H задаёт нижнюю границу средней длины префиксного кода.",
      "Запас L − H показывает, насколько код длиннее теоретического минимума.",
      "Оптимальный код Хаффмана удовлетворяет H ≤ L < H + 1.",
    ],
  };

  const compareHelp = {
    title: "Шеннон — Фано",
    summary: "Шеннон — Фано делит отсортированный список символов на две части с близкими суммами весов сверху вниз.",
    details: [
      "Код получается префиксным, но жадный разрез не гарантирует минимум средней длины.",
      "На частотах 35, 17, 17, 16, 15 Шеннон — Фано даёт 2.31 вместо 2.30 у Хаффмана.",
      "Совпадение средней длины не означает совпадения отдельных кодовых слов.",
    ],
  };

  const kraftHelp = {
    title: "Неравенство Крафта",
    summary: "Длины префиксного кода удовлетворяют Σ 2^(−l_i) ≤ 1; равенство соответствует полному дереву.",
    details: [
      "Кодовое слово длины l занимает на [0, 1) отрезок длины 2^(−l).",
      "Префиксность означает, что отрезки кодовых слов не вкладываются друг в друга.",
      "Проверьте набор длин в отдельном поле: 1, 2, 3, 3 дают 1, а 1, 1, 2 дают 1.25 и невозможны.",
    ],
  };

  const streamHelp = {
    title: "Поток битов",
    summary: "Соберите сообщение, закодируйте его текущими кодами и проверьте декодирование слева направо.",
    details: [
      "Префиксный код декодируется без возвратов: как только биты совпали с кодом листа, слово заканчивается.",
      "Поток можно править вручную: обрыв слова, лишний бит или ошибка покажут, где декодер сбивается.",
      "Префиксность — условие однозначного чтения потока без разделителей.",
    ],
  };

  function applyChallengeScenario() {
    lengthText = "1, 3, 4, 4";
    activeTab = "kraft";
    if (typeof document !== "undefined") {
      document.getElementById("panel-huffman-kraft")?.scrollIntoView({ block: "start" });
    }
  }

  const model = $derived(computeHuffman(appliedEntries));
  const layout = $derived(layoutTree(model.tree, model.codes));
  const rows = $derived(codeRows(model.codes));
  const stepCount = $derived(model.stats.merges.length);
  const currentMerge = $derived(step > 0 ? model.stats.merges[step - 1] : null);
  const highlightedIds = $derived(
    new Set(currentMerge ? [currentMerge.left.id, currentMerge.right.id, currentMerge.parentId] : []),
  );
  const currentTie = $derived(currentMerge ? currentMerge.tie : null);
  const currentForest = $derived(currentMerge ? currentMerge.forestAfter : model.stats.initialForest);
  const tieSteps = $derived(model.stats.merges.filter((merge) => merge.tie !== null).length);
  const kraft = $derived(kraftForRows(rows, model.stats.H, model.stats.L));
  const sfComparison = $derived(compareWithShannonFano(appliedEntries, model));
  const prefixCheck = $derived(checkPrefixFree(rows));
  const streamEncoded = $derived(encodeStream(streamMessage, rows));
  const streamDecoded = $derived(decodeStream(streamBits, rows));
  const streamMatchesMessage = $derived(
    streamDecoded.ok &&
      streamDecoded.symbols.length === streamMessage.length &&
      streamDecoded.symbols.every((symbol, index) => symbol === streamMessage[index]),
  );
  const lengthCheck = $derived.by(() => {
    try {
      return { check: kraftForLengths(parseLengthList(lengthText)), error: "" };
    } catch (error) {
      return { check: null, error: errorText(error) };
    }
  });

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

  function fixed(value, digits) {
    return Number(value.toFixed(digits)).toString();
  }

  function signedFixed(value, digits) {
    const rounded = Number(value.toFixed(digits));
    if (rounded === 0) return (0).toFixed(digits);
    return (rounded > 0 ? "+" : "") + rounded.toFixed(digits);
  }

  function toggleSelected(symbol) {
    selectedSymbol = selectedSymbol === symbol ? "" : symbol;
  }

  function toggleLeafByKey(event, symbol) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    toggleSelected(symbol);
  }

  function resetStreamFor(entries) {
    const nextSymbols = defaultStreamSymbols(entries);
    streamMessage = nextSymbols;
    streamBits = defaultStreamBits(entries, nextSymbols);
    selectedSymbol = "";
  }

  function addStreamSymbol(symbol) {
    streamMessage = [...streamMessage, symbol];
    streamBits = encodeStream(streamMessage, rows).bits;
    selectedSymbol = symbol;
  }

  function popStreamSymbol() {
    if (streamMessage.length === 0) return;
    streamMessage = streamMessage.slice(0, -1);
    streamBits = encodeStream(streamMessage, rows).bits;
  }

  function clearStreamMessage() {
    streamMessage = [];
    streamBits = "";
  }

  function encodeCurrentMessage() {
    streamBits = encodeStream(streamMessage, rows).bits;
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
      resetStreamFor(next);
      setStatus("Готовый набор загружен.", "ok");
    } catch (error) {
      setStatus(errorText(error), "bad");
    }
  }

  function applyText() {
    try {
      const next = parseFrequencies(freqText);
      preset = "custom";
      appliedEntries = next;
      step = 0;
      resetStreamFor(next);
      setStatus("Частоты приняты: " + next.length + " символов.", "ok");
    } catch (error) {
      setStatus(errorText(error), "bad");
    }
  }
</script>

<div class="huf-app">
  <Tabs
    options={labTabs}
    value={activeTab}
    onChange={(id) => (activeTab = id)}
    label="Разделы лаборатории Хаффмана"
    group="huffman"
  />

  {#if activeTab === "tree"}
    <div class="huf-tab-panel" role="tabpanel" id="panel-huffman-tree" aria-labelledby="tab-huffman-tree">
      <Panel class="huf-panel huf-setup-panel" help={setupHelp}>
  <div class="controls">
    <PresetPicker
      mode="select"
      label="Готовый набор"
      className="huffman-preset-control"
      selectId="preset"
      value={preset}
      groups={[{ items: PRESET_OPTIONS.map((option) => ({ id: option.value, label: option.label })) }]}
      onChoose={onPresetChange}
    />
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
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            role="group"
            aria-label="Дерево Хаффмана: выберите лист, чтобы подсветить символ"
          >
            {#each layout.edges as edge (edge.childId)}
              {@const activeEdge = highlightedIds.has(edge.parentId) || highlightedIds.has(edge.childId)}
              <line
                x1={edge.x1}
                y1={edge.y1}
                x2={edge.x2}
                y2={edge.y2}
                stroke={activeEdge ? "var(--ink)" : "var(--line)"}
                stroke-width={activeEdge ? 2 : 1.5}
              />
              <text
                x={edge.labelX}
                y={edge.labelY}
                text-anchor="middle"
                font-family="var(--mono)"
                font-size="12.5"
                fill={activeEdge ? "var(--ink)" : "var(--muted)"}>{edge.bit}</text>
            {/each}
            {#each layout.nodes as node (node.id)}
              {@const selected = node.symbol !== null && node.symbol === selectedSymbol}
              {@const merging = highlightedIds.has(node.id)}
              {#if node.isLeaf}
                <g
                  class={`huf-leaf${selected ? " is-selected" : ""}${merging ? " is-merging" : ""}`}
                  role="button"
                  tabindex="0"
                  aria-label={`Символ ${node.symbol}: вес ${node.weight}, код ${node.code}`}
                  aria-pressed={selected}
                  onclick={() => toggleSelected(node.symbol)}
                  onkeydown={(event) => toggleLeafByKey(event, node.symbol)}
                >
                  <rect
                    x={node.x - 30}
                    y={node.y - 21}
                    width="60"
                    height="42"
                    rx="9"
                    fill={selected ? "var(--acid)" : merging ? "var(--amber)" : "var(--amber-soft)"}
                    stroke={selected || merging ? "var(--ink)" : "var(--amber)"}
                    stroke-width={selected || merging ? 2.2 : 1.5}
                  />
                  <text
                    x={node.x}
                    y={node.y - 3}
                    text-anchor="middle"
                    font-family="var(--mono)"
                    font-size="12.5"
                    font-weight="700"
                    fill={selected || merging ? "#101216" : "var(--ink)"}>{node.symbol}</text>
                  <text
                    x={node.x}
                    y={node.y + 13}
                    text-anchor="middle"
                    font-family="var(--mono)"
                    font-size="12.5"
                    fill={selected || merging ? "#101216" : "var(--amber)"}>{node.weight} · {node.code}</text>
                </g>
              {:else}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="20"
                  fill={merging ? "var(--acid)" : "var(--paper-deep)"}
                  stroke={merging ? "var(--ink)" : "var(--muted)"}
                  stroke-width={merging ? 2 : 1.4}
                />
                <text
                  x={node.x}
                  y={node.y + 5}
                  text-anchor="middle"
                  font-family="var(--mono)"
                  font-size="12.5"
                  font-weight="650"
                  fill={merging ? "#101216" : "var(--ink)"}>{node.weight}</text>
              {/if}
            {/each}
          </svg>
        {:else}
          <p class="muted">Нет дерева.</p>
        {/if}
      </div>
    </div>
  </div>
      </Panel>
      <Panel class="huf-panel huf-merge-panel" help={mergeHelp}>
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
      </Panel>
    </div>
  {/if}

  {#if activeTab === "codes"}
    <div class="huf-tab-panel" role="tabpanel" id="panel-huffman-codes" aria-labelledby="tab-huffman-codes">
      <Panel class="huf-panel huf-codes-panel" help={codesHelp}>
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
            <tr class:selected={selectedSymbol === row.symbol}>
              <td class="left mono">
                <button
                  type="button"
                  class:active={selectedSymbol === row.symbol}
                  style="min-width: 30px; padding: 2px 8px; font-family: var(--mono)"
                  aria-label={`Выделить символ ${row.symbol}`}
                  aria-pressed={selectedSymbol === row.symbol}
                  onclick={() => toggleSelected(row.symbol)}
                >{row.symbol}</button>
              </td>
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
      </Panel>
      <Panel class="huf-panel huf-cost-panel">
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
      </Panel>
      <Panel class="huf-panel huf-compare-panel" help={compareHelp}>
  <h2>Сравнение с кодом Шеннона — Фано</h2>
  <div class="metric-row" id="shannon-fano-summary">
    <div class="metric">
      <span class="k"><Formula tex="L" /> Хаффмана</span>
      <span class="v">{fmt(sfComparison.huffmanL, 3)}</span>
    </div>
    <div class="metric">
      <span class="k"><Formula tex="L" /> Шеннона — Фано</span>
      <span class="v">{fmt(sfComparison.shannonFanoL, 3)}</span>
    </div>
    <div class="metric">
      <span class="k">разница SF − Хаффман</span>
      <span class="v">{signedFixed(sfComparison.difference, 3)}</span>
    </div>
  </div>
  <div
    class={`callout ${sfComparison.difference < -1e-9 ? "bad" : sfComparison.difference > 1e-9 ? "warn" : "ok"}`}
    id="shannon-fano-verdict"
  >
    {#if sfComparison.difference > 1e-9}
      <strong>Хаффман короче на {fixed(sfComparison.difference, 3)} бита на символ.</strong>
      Жадное дерево снизу вверх оптимально, а деление Шеннона — Фано выбирает разрез лишь приблизительно.
    {:else if sfComparison.difference < -1e-9}
      <strong>Шеннон — Фано короче на {fixed(-sfComparison.difference, 3)} бита на символ.</strong>
      Для префиксных кодов это невозможно: код Хаффмана должен быть не длиннее любого префиксного.
    {:else}
      <strong>Средняя длина совпала:</strong> {fmt(sfComparison.huffmanL, 3)} бита на символ.
      Совпадение средних длин не означает совпадения кодов: отдельные слова могут отличаться.
    {/if}
  </div>

  <div class="tt-wrap" style="margin-top: 10px" id="shannon-fano">
    {#if sfComparison.rows.length > 0}
      <table class="data">
        <thead>
          <tr>
            <th class="left">символ</th>
            <th>вес</th>
            <th class="left">Хаффман</th>
            <th>длина</th>
            <th class="left">Шеннон — Фано</th>
            <th>длина</th>
            <th>Δ длины</th>
          </tr>
        </thead>
        <tbody>
          {#each sfComparison.rows as row}
            {@const delta = row.shannonFanoLength - row.huffmanLength}
            <tr class:selected={selectedSymbol === row.symbol}>
              <td class="left mono">
                <button
                  type="button"
                  class:active={selectedSymbol === row.symbol}
                  style="min-width: 30px; padding: 2px 8px; font-family: var(--mono)"
                  aria-label={`Выделить символ ${row.symbol}`}
                  aria-pressed={selectedSymbol === row.symbol}
                  onclick={() => toggleSelected(row.symbol)}
                >{row.symbol}</button>
              </td>
              <td class="mono">{row.weight}</td>
              <td class="left mono">{row.huffmanCode}</td>
              <td class="mono">{row.huffmanLength}</td>
              <td class="left mono">{row.shannonFanoCode}</td>
              <td class="mono">{row.shannonFanoLength}</td>
              <td class="mono">{delta > 0 ? `+${delta}` : delta}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {:else}
      <p class="muted" style="padding: 8px 10px; margin: 0">Нет символов для сравнения.</p>
    {/if}
  </div>

  <details style="margin-top: 10px">
    <summary>Разрезы Шеннона — Фано ({sfComparison.splits.length})</summary>
    <div class="chips" style="margin-top: 8px">
      {#each sfComparison.splits as split (split.step)}
        <span class="chip mono">
          {split.step}. {split.left.join("+")} ({fixed(split.leftWeight, 2)}) | {split.right.join("+")} ({fixed(split.rightWeight, 2)}), Δ {fixed(split.difference, 2)}
        </span>
      {/each}
    </div>
  </details>
  <p class="hint">
    Шеннон — Фано сортирует символы по убыванию весов и на каждом шаге делит список на две части
    с как можно более близкими суммами весов. Код префиксный по построению, но средняя длина может
    оказаться больше, чем у Хаффмана: на частотах 35, 17, 17, 16, 15 он даёт 2.31 против 2.30.
  </p>
      </Panel>
    </div>
  {/if}

  {#if activeTab === "kraft"}
    <div class="huf-tab-panel" role="tabpanel" id="panel-huffman-kraft" aria-labelledby="tab-huffman-kraft">
      <Panel class="huf-panel huf-kraft-panel" help={kraftHelp}>
  <h2>Неравенство Крафта и оптимальность</h2>
  <div class="metric-row" id="kraft-summary">
    <div class="metric">
      <span class="k"><Formula tex={"\\Sigma 2^{-l}"} /></span>
      <span class="v">{fixed(kraft.kraftSum, 4)}</span>
    </div>
    <div class="metric">
      <span class="k">неравенство Крафта</span>
      <span class="v" style="font-size: 14px">
        {#if kraft.kraftComplete}
          <span class="pill ok">Σ = 1</span>
        {:else if kraft.kraftHolds}
          <span class="pill info">Σ ≤ 1</span>
        {:else}
          <span class="pill no">Σ &gt; 1</span>
        {/if}
      </span>
    </div>
    <div class="metric">
      <span class="k"><Formula tex={"H \\le L"} /></span>
      <span class="v" style="font-size: 14px">
        {#if kraft.lowerBoundHolds}
          <span class="pill ok">да</span>
        {:else}
          <span class="pill no">нет</span>
        {/if}
      </span>
    </div>
    <div class="metric">
      <span class="k"><Formula tex="L < H + 1" /></span>
      <span class="v" style="font-size: 14px">
        {#if kraft.upperBoundHolds}
          <span class="pill ok">да</span>
        {:else}
          <span class="pill warn">нет</span>
        {/if}
      </span>
    </div>
    <div class="metric">
      <span class="k">префиксный код</span>
      <span class="v" style="font-size: 14px">
        {#if kraft.prefixFree}
          <span class="pill ok">да</span>
        {:else}
          <span class="pill no">нет</span>
        {/if}
      </span>
    </div>
  </div>

  <div class={`callout ${kraft.boundsHold ? "ok" : kraft.singleSymbol ? "warn" : "bad"}`} id="kraft-bound">
    {#if kraft.singleSymbol}
      <strong>Один символ:</strong> H = {fixed(model.stats.H, 3)}, L = {fixed(model.stats.L, 3)}.
      Лаборатория кодирует единственный символ словом «0» длины 1, поэтому строгая граница
      <Formula tex="L < H + 1" /> вырождается в 1 &lt; 1; при пустом слове длины 0 было бы H = L = 0.
    {:else if kraft.boundsHold}
      <strong>Граница Шеннона выполнена:</strong>
      H = {fixed(model.stats.H, 3)} ≤ L = {fixed(model.stats.L, 3)} &lt; H + 1 = {fixed(model.stats.H + 1, 3)}.
      Оптимальный префиксный код не опускается ниже энтропии и отстаёт от неё меньше чем на бит.
    {:else}
      <strong>Граница нарушена:</strong>
      H = {fixed(model.stats.H, 3)}, L = {fixed(model.stats.L, 3)}, H + 1 = {fixed(model.stats.H + 1, 3)}.
    {/if}
    {#if !kraft.prefixFree}
      <br />
      Нарушена префиксность:
      {#each kraft.conflicts as conflict}
        {conflict.symbolA} «{conflict.codeA}» и {conflict.symbolB} «{conflict.codeB}»;
      {/each}
    {/if}
  </div>

  <h3>Отрезки кодовых слов на [0, 1)</h3>
  <div class="tt-wrap" id="kraft-intervals" style="padding: 8px; margin-bottom: 8px">
    {#if kraft.intervals.length > 0}
      <svg
        viewBox="0 0 720 132"
        style="min-width: 620px; width: 100%"
        role="group"
        aria-label="Интервалы кодовых слов на отрезке от 0 до 1"
      >
        <rect x="24" y="30" width="672" height="42" rx="4" fill="var(--paper-deep)" stroke="var(--line)" />
        {#each kraft.intervals as item, index (item.symbol + ":" + item.code)}
          {@const x = 24 + item.start * 672}
          {@const w = Math.max(1, item.term * 672)}
          <rect
            x={x}
            y="30"
            width={w}
            height="42"
            fill={selectedSymbol === item.symbol ? "var(--acid)" : intervalFills[index % intervalFills.length]}
            stroke="var(--card)"
            stroke-width="1.5"
            role="button"
            tabindex="0"
            aria-label={`Код ${item.symbol}: ${item.code}, отрезок от ${fixed(item.start, 4)} до ${fixed(item.end, 4)}`}
            aria-pressed={selectedSymbol === item.symbol}
            onclick={() => toggleSelected(item.symbol)}
            onkeydown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggleSelected(item.symbol);
              }
            }}
            style="cursor: pointer"
          />
          {#if w >= 26}
            <text
              x={x + w / 2}
              y="56"
              text-anchor="middle"
              font-family="var(--mono)"
              font-size="12.5"
              font-weight="700"
              fill={selectedSymbol === item.symbol ? "#101216" : "var(--ink)"}
              style="pointer-events: none">{item.code}</text>
          {/if}
          <line x1={x} y1="72" x2={x} y2="78" stroke="var(--line)" />
          {#if w >= 56}
            <text
              x={x}
              y="92"
              text-anchor="start"
              font-family="var(--mono)"
              font-size="12.5"
              fill="var(--muted)">{fixed(item.start, 4)}</text>
          {/if}
          <text
            x={x + w / 2}
            y="116"
            text-anchor="middle"
            font-family="var(--mono)"
            font-size="12.5"
            fill="var(--muted)"
            style="pointer-events: none">{item.symbol}</text>
        {/each}
        <line x1="696" y1="72" x2="696" y2="78" stroke="var(--line)" />
        <text x="696" y="92" text-anchor="end" font-family="var(--mono)" font-size="12.5" fill="var(--muted)">1</text>
      </svg>
    {:else}
      <p class="muted" style="margin: 0">Нет кодовых слов.</p>
    {/if}
  </div>

  <div class="tt-wrap" id="kraft-table">
    {#if kraft.intervals.length > 0}
      <table class="data">
        <thead>
          <tr>
            <th class="left">символ</th>
            <th class="left">код</th>
            <th>длина</th>
            <th><Formula tex={"2^{-l}"} /></th>
            <th class="left">отрезок</th>
          </tr>
        </thead>
        <tbody>
          {#each kraft.intervals as item}
            <tr class:selected={selectedSymbol === item.symbol}>
              <td class="left mono">
                <button
                  type="button"
                  class:active={selectedSymbol === item.symbol}
                  style="min-width: 30px; padding: 2px 8px; font-family: var(--mono)"
                  aria-label={`Выделить символ ${item.symbol}`}
                  aria-pressed={selectedSymbol === item.symbol}
                  onclick={() => toggleSelected(item.symbol)}
                >{item.symbol}</button>
              </td>
              <td class="left mono">{item.code}</td>
              <td class="mono">{item.length}</td>
              <td class="mono">{fixed(item.term, 4)}</td>
              <td class="left mono">[{fixed(item.start, 4)}, {fixed(item.end, 4)})</td>
            </tr>
          {/each}
          <tr>
            <td class="left" colspan="3"><Formula tex={"\\Sigma 2^{-l}"} /></td>
            <td class="mono">{fixed(kraft.kraftSum, 4)}</td>
            <td class="left muted" style="font-size: 12.5px">
              {#if kraft.kraftComplete}
                = 1: отрезки заполняют [0, 1)
              {:else if kraft.kraftHolds}
                ≤ 1: дерево неполное
              {:else}
                &gt; 1: отрезки перекрываются
              {/if}
            </td>
          </tr>
        </tbody>
      </table>
    {/if}
  </div>
  <p class="hint">
    Кодовое слово длины <Formula tex="l" /> занимает отрезок длины <Formula tex={"2^{-l}"} /> от точки 0.code в двоичной записи.
    У полного двоичного дерева отрезки не перекрываются и в сумме дают 1; префиксность означает, что
    ни один отрезок не вложен в другой.
  </p>

  <div class="panel" id="kraft-check" style="margin-top: 14px">
    <div class="panel-head">
      <h3>Проверка набора длин</h3>
      {#if lengthCheck.check}
        {#if lengthCheck.check.kraftHolds}
          <span class="pill ok">Σ ≤ 1</span>
        {:else}
          <span class="pill no">Σ &gt; 1</span>
        {/if}
      {/if}
    </div>
    <div class="controls" style="margin-bottom: 10px">
      <label>Длины кодовых слов через запятую
        <input
          id="kraft-lengths"
          type="text"
          bind:value={lengthText}
          spellcheck="false"
          autocomplete="off"
          aria-label="Длины кодовых слов через запятую"
        />
      </label>
      <div class="btn-row">
        <button type="button" onclick={() => (lengthText = "1, 2, 3, 3")}>1, 2, 3, 3</button>
        <button type="button" onclick={() => (lengthText = "1, 1, 2")}>1, 1, 2</button>
      </div>
    </div>
    {#if lengthCheck.error}
      <div class="status bad" id="kraft-length-status" role="status">{lengthCheck.error}</div>
    {:else if lengthCheck.check}
      <div
        class={`status ${lengthCheck.check.kraftHolds ? "ok" : "bad"}`}
        id="kraft-length-status"
        role="status"
        aria-live="polite"
      >
        <Formula tex={`\\Sigma 2^{-l} = ${fixed(lengthCheck.check.kraftSum, 4)}`} />.
        {#if !lengthCheck.check.kraftHolds}
          Сумма больше 1 — префиксного кода с такими длинами не существует.
        {:else if lengthCheck.check.kraftComplete}
          Равенство 1 — существует полный префиксный код с такими длинами, например канонический.
        {:else}
          Сумма меньше 1 — префиксный код существует, но оставляет свободные места в дереве.
        {/if}
      </div>
      <div class="chips" style="margin-top: 8px">
        {#each lengthCheck.check.intervals as item (item.index)}
          <span class="chip mono">
            l={item.length}: {fixed(item.term, 4)} · [{fixed(item.start, 4)}, {fixed(item.end, 4)})
          </span>
        {/each}
      </div>
    {/if}
    <p class="hint">
      Теорема Крафта — Макмиллана: <Formula tex={"\\Sigma 2^{-l_i} \\le 1"} /> необходимо и достаточно для
      существования двоичного префиксного кода с длинами <Formula tex="l_i" />. Например, 1, 2, 3, 3 дают ровно 1,
      а 1, 1, 2 дают 1.25 и невозможны.
    </p>
  </div>
      </Panel>
    </div>
  {/if}

  {#if activeTab === "stream"}
    <div class="huf-tab-panel" role="tabpanel" id="panel-huffman-stream" aria-labelledby="tab-huffman-stream">
      <Panel class="huf-panel huf-stream-panel" help={streamHelp}>
  <h2>Поток: кодирование и декодирование</h2>
  <div class={`callout ${prefixCheck.ok ? "ok" : "bad"}`} id="prefix-check">
    {#if prefixCheck.ok}
      <strong>Проверка префиксности пройдена:</strong> ни одно кодовое слово не является началом другого,
      поэтому поток читается слева направо однозначно.
    {:else}
      <strong>Код не префиксный:</strong>
      {#each prefixCheck.conflicts as conflict}
        {conflict.symbolA} «{conflict.codeA}» и {conflict.symbolB} «{conflict.codeB}»;
      {/each}
      декодер может выбрать неверное слово.
    {/if}
  </div>

  <div class="split-wide-right" style="margin-top: 12px">
    <div>
      <h3>Сообщение</h3>
      <div class="control-label" style="margin-bottom: 4px">Добавить символ</div>
      <div class="chips" id="stream-symbols">
        {#each rows as row}
          <button
            type="button"
            onclick={() => addStreamSymbol(row.symbol)}
            aria-label={`Добавить ${row.symbol} (${row.code})`}
            style="font-family: var(--mono)"
          >{row.symbol} <span class="muted">· {row.code}</span></button>
        {/each}
      </div>
      <div class="control-label" style="margin: 12px 0 4px">Очередь сообщения</div>
      <div class="chips" id="stream-message" aria-live="polite">
        {#if streamMessage.length === 0}
          <span class="muted">Пусто: добавьте символы.</span>
        {:else}
          {#each streamMessage as symbol, index (index)}
            <span class="chip mono">{symbol}</span>
          {/each}
        {/if}
      </div>
      <div class="hint">
        Код сообщения: <span class="mono">{streamEncoded.bits || "—"}</span> · {streamEncoded.bits.length} бит
      </div>
      <div class="btn-row">
        <button id="stream-pop" type="button" onclick={popStreamSymbol} disabled={streamMessage.length === 0}>
          Убрать последний
        </button>
        <button id="stream-clear" type="button" onclick={clearStreamMessage} disabled={streamMessage.length === 0}>
          Очистить
        </button>
        <button id="stream-encode" type="button" onclick={encodeCurrentMessage} disabled={streamMessage.length === 0}>
          Закодировать
        </button>
      </div>
    </div>

    <div>
      <h3>Декодер</h3>
      <label class="control-label" for="stream-bits" style="display: block; margin-bottom: 4px">
        Битовый поток (можно править)
      </label>
      <input
        id="stream-bits"
        class="mono"
        type="text"
        bind:value={streamBits}
        spellcheck="false"
        autocomplete="off"
        aria-label="Битовый поток"
        style="width: 100%"
      />
      <div class="metric-row">
        <div class="metric">
          <span class="k">бит в потоке</span>
          <span class="v">{streamBits.length}</span>
        </div>
        <div class="metric">
          <span class="k">слов декодировано</span>
          <span class="v">{streamDecoded.symbols.length}</span>
        </div>
        <div class="metric">
          <span class="k">совпало с сообщением</span>
          <span class="v" style="font-size: 14px">
            {#if streamMatchesMessage}
              <span class="pill ok">да</span>
            {:else}
              <span class="pill warn">нет</span>
            {/if}
          </span>
        </div>
      </div>
      <div
        class={`status ${streamDecoded.ok ? (streamMatchesMessage ? "ok" : "warn") : "bad"}`}
        id="stream-status"
        role="status"
        aria-live="polite"
      >
        {#if !streamDecoded.ok}
          {streamDecoded.error}
          {#if streamDecoded.leftover}
            <span class="mono">(остаток «{streamDecoded.leftover}»)</span>
          {/if}
        {:else if streamMatchesMessage}
          Поток декодирован и совпал с сообщением: {streamDecoded.symbols.join(" ") || "пусто"}.
        {:else}
          Поток декодирован: {streamDecoded.symbols.join(" ") || "пусто"}; с сообщением не совпадает.
        {/if}
      </div>

      <div class="control-label" style="margin: 10px 0 4px">Декодированные символы</div>
      <div class="chips" id="stream-decoded" aria-live="polite">
        {#if streamDecoded.symbols.length === 0}
          <span class="muted">—</span>
        {:else}
          {#each streamDecoded.symbols as symbol, index (index)}
            <button
              type="button"
              class:active={selectedSymbol === symbol}
              onclick={() => (selectedSymbol = symbol)}
              aria-label={`Выделить код символа ${symbol}`}
              style="font-family: var(--mono)"
            >{symbol}</button>
          {/each}
        {/if}
      </div>

      <div class="tt-wrap" style="margin-top: 10px" id="stream-trace">
        {#if streamDecoded.steps.length === 0}
          <p class="muted" style="padding: 8px 10px; margin: 0">Слов пока нет.</p>
        {:else}
          <table class="data">
            <thead>
              <tr>
                <th>шаг</th>
                <th class="left">биты</th>
                <th class="left">код</th>
                <th class="left">символ</th>
              </tr>
            </thead>
            <tbody>
              {#each streamDecoded.steps as step, index (index)}
                <tr class:selected={selectedSymbol === step.symbol}>
                  <td class="mono">{index + 1}</td>
                  <td class="left mono">{step.startBit + 1}…{step.endBit}</td>
                  <td class="left mono">{step.code}</td>
                  <td class="left mono">{step.symbol}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}
      </div>
    </div>
  </div>

  <p class="hint">
    Сообщение кодируется текущими кодами; поток можно править вручную, чтобы увидеть обрыв слова,
    лишний бит или неверный символ. Префиксный код декодируется без возвратов: как только биты
    совпали с кодом листа, слово заканчивается и чтение начинается заново.
  </p>
      </Panel>
    </div>
  {/if}

  <ChallengeCard
    title="Проверьте длины по Крафту"
    prompt="Для префиксного кода выбраны длины из записи ниже. Найдите сумму Крафта. Введите несократимую дробь или десятичную дробь."
    formulas={["\\sum_i 2^{-l_i}", "l = (1, 3, 4, 4)"]}
    inputLabel="Сумма Крафта"
    placeholder="например, 3/4"
    accepted={["3/4", "0.75", "0,75"]}
    hint={"Каждое кодовое слово длины $l$ занимает на единичном отрезке долю $2^{-l}$. Вычислите доли для всех четырёх длин и сложите их."}
    explanation={"$1/2 + 1/8 + 1/16 + 1/16 = 1/2 + 1/8 + 1/8 = 3/4 = 0.75$. Сумма не превосходит 1, поэтому набор длин допустим; запас $1/4$ означает, что дерево неполное и в нём можно продолжить лист."}
    applyLabel="Открыть набор в Крафте"
    onApply={applyChallengeScenario}
    help={{
      title: "Неравенство Крафта",
      summary: "Сумма Σ 2^(−l_i) по длинам префиксного кода не может превышать 1.",
      details: [
        "Кодовое слово длины l занимает отрезок длины 2^(−l) на единичном интервале.",
        "Равенство 1 означает полное дерево; сумма меньше 1 оставляет свободное место, а больше 1 невозможна для префиксного кода.",
        "Кнопка «Открыть набор в Крафте» подставит длины 1, 3, 4, 4 в проверку и нарисует их отрезки на [0, 1).",
      ],
    }}
  />
</div>

<style>
  .huf-leaf {
    cursor: pointer;
    outline: none;
  }
  .huf-leaf rect {
    transition: fill 0.15s ease, stroke 0.15s ease, stroke-width 0.15s ease;
  }
  .huf-leaf:hover rect,
  .huf-leaf:focus-visible rect {
    stroke: var(--ink);
    stroke-width: 2.4;
  }
  :global(html[data-motion="off"]) .huf-leaf rect {
    transition: none;
  }
</style>
