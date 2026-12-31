<script lang="ts">
  import { pluralRu } from "../../domain/counting";
  import {
    analyzeRegex,
    normalizeInputWord,
    runDfa,
    subsetLabel,
    wordError,
    type Dfa,
    type DfaRun,
    type RegexAnalysis,
  } from "../../domain/regex";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import GraphEditor from "../shared/GraphEditor.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import { circularLayout } from "../shared/graph-layout";
  import { DEFAULT_REGEX_PRESET, REGEX_PRESETS, presetById } from "./model";

  const initialPreset = presetById(DEFAULT_REGEX_PRESET) ?? REGEX_PRESETS[0];
  const presetItems = REGEX_PRESETS.map((preset) => ({ id: preset.id, label: preset.label }));
  const diagramOptions = [
    { id: "min", label: "Минимальный ДКА" },
    { id: "dfa", label: "ДКА до минимизации" },
  ];
  const alphabetTex = "\\Sigma = \\{a,b\\}";
  const fallbackSamples = ["", "a", "b", "ab", "abb", "ba"];

  const diagramHelp = {
    title: "Диаграмма автомата",
    summary: "Показан минимальный ДКА или ДКА до минимизации; активные вершина и ребро отмечают последний шаг проверенного слова.",
    details: [
      "Двойной круг — принимающее состояние, стрелка «старт» — начальное.",
      "Переключайте вид, чтобы сравнить число состояний до и после минимизации.",
      "Вершины перетаскиваются мышью или стрелками клавиатуры, ребро перетаскиванием за середину изгибается.",
      "Тупиковое состояние остаётся в полном ДКА, но не попадает в минимальный автомат, если язык не требует его.",
    ],
  };

  const wordHelp = {
    title: "Слово и трасса",
    summary: "Слово читается по выбранному ДКА слева направо; трасса показывает все пройденные состояния, а кнопки «Назад» и «Вперёд» листают путь по шагам.",
    details: [
      "Пустое слово записывается как ε.",
      "Если в слове есть символ вне алфавита, появляется ошибка ввода.",
      "Принятое слово заканчивается в принимающем состоянии, отвергнутое — в непринимающем.",
      "Клик по состоянию в трассе сразу переводит подсветку схемы на этот шаг.",
    ],
  };

  const minHelp = {
    title: "Классы эквивалентности",
    summary: "Разбиение Майхилла — Нерода склеивает состояния с одинаковыми продолжениями; классы становятся состояниями минимального ДКА.",
    details: [
      "Внутри класса состояния неразличимы: любое продолжение даёт одинаковый ответ.",
      "Эквивалентность ДКА до и после минимизации проверяется поиском контрпримера в произведении автоматов.",
      "Число состояний после минимизации не больше исходного, а язык сохраняется.",
    ],
  };

  const tablesHelp = {
    title: "Таблицы переходов",
    summary: "Три представления одного языка: ε-NFA Томпсона, ДКА по подмножествам и минимальный ДКА.",
    details: [
      "В ε-NFA у состояния есть переходы по буквам и ε-переходы; ε-замыкание собирает достижимые состояния без чтения буквы.",
      "Состояние ДКА — множество состояний ε-NFA; подпись под номером показывает это множество.",
      "Строки, помеченные «старт» и «финал», задают начальное и принимающие состояния.",
    ],
  };

  let source = $state(initialPreset?.source ?? "(a|b)*abb");
  let presetId = $state(initialPreset?.id ?? DEFAULT_REGEX_PRESET);
  let word = $state(initialPreset?.sampleWords[0] ?? "abb");
  let diagramView = $state("min");
  let traceStep = $state<number | null>(null);
  let manualPositions = $state<Record<string, { x: number; y: number }>>({});
  let positionsKey = $state("");
  let layoutResetTick = $state(0);
  const layoutKey = $derived(`${diagramView}\u0000${source}`);
  const bendResetKey = $derived(`${layoutKey}\u0000${layoutResetTick}`);
  const hasManualPositions = $derived(positionsKey === layoutKey && Object.keys(manualPositions).length > 0);

  const parsed = $derived.by((): { analysis: RegexAnalysis | null; error: string } => {
    try {
      return { analysis: analyzeRegex(source), error: "" };
    } catch (error) {
      return { analysis: null, error: error instanceof Error ? error.message : String(error) };
    }
  });
  const analysis = $derived(parsed.analysis);
  const currentPreset = $derived(presetById(presetId));
  const samples = $derived(currentPreset?.sampleWords ?? fallbackSamples);
  const diagramDfa = $derived<Dfa | null>(analysis ? (diagramView === "min" ? analysis.minDfa : analysis.dfa) : null);
  const wordIssue = $derived(analysis ? wordError(word, analysis.alphabet) : null);
  const run = $derived.by((): DfaRun | null => {
    if (!diagramDfa || wordIssue) return null;
    try {
      return runDfa(diagramDfa, word);
    } catch {
      return null;
    }
  });
  const graphNodes = $derived.by(() => {
    if (!diagramDfa) return [];
    const baseNodes = circularLayout(
      diagramDfa.states.map((state) => ({
        id: String(state.id),
        label: `q${state.id}`,
        accepting: state.accepting,
        x: 0,
        y: 0,
      })),
      { width: 660, height: 330, padding: 54 },
    );
    if (positionsKey !== layoutKey) return baseNodes;
    return baseNodes.map((node) => {
      const position = manualPositions[node.id];
      return position ? { ...node, x: position.x, y: position.y } : node;
    });
  });
  const graphEdges = $derived.by(() => {
    if (!diagramDfa) return [];
    const edges: Array<{ id: string; from: string; to: string; label: string }> = [];
    for (const state of diagramDfa.states) {
      for (const symbol of diagramDfa.alphabet) {
        const to = state.transitions[symbol];
        if (to === undefined) continue;
        edges.push({ id: `${state.id}:${symbol}`, from: String(state.id), to: String(to), label: symbol });
      }
    }
    return edges;
  });
  const tracePosition = $derived.by(() => {
    if (!run) return 0;
    const max = run.steps.length;
    return Math.max(0, Math.min(traceStep ?? max, max));
  });
  const traceStateId = $derived(run && run.states.length > 0 ? (run.states[tracePosition] ?? run.states[0]) : null);
  const currentNodeId = $derived(traceStateId === null || traceStateId === undefined ? null : String(traceStateId));
  const activeEdgeId = $derived.by(() => {
    if (!run || tracePosition === 0) return null;
    const step = run.steps[tracePosition - 1];
    return step ? `${step.from}:${step.symbol}` : null;
  });
  const finalState = $derived(run && run.states.length > 0 ? `q${run.states[run.states.length - 1]}` : "q0");

  function updateSource(value: string): void {
    source = value;
    presetId = REGEX_PRESETS.find((preset) => preset.source === value)?.id ?? "custom";
    traceStep = null;
  }

  function choosePreset(id: string): void {
    const preset = presetById(id);
    if (!preset) return;
    source = preset.source;
    presetId = preset.id;
    word = preset.sampleWords[0] ?? "";
    diagramView = "min";
    traceStep = null;
  }

  function setDiagramView(value: string): void {
    diagramView = value;
    traceStep = null;
  }

  function applyChallengeScenario(): void {
    choosePreset("third-from-end");
    diagramView = "min";
  }

  function updateWord(value: string): void {
    word = value;
    traceStep = null;
  }

  function updateGraphPositions(nextNodes: Array<{ id: string; x: number; y: number }>): void {
    const next: Record<string, { x: number; y: number }> = {};
    for (const node of nextNodes) next[node.id] = { x: node.x, y: node.y };
    positionsKey = layoutKey;
    manualPositions = next;
  }

  function resetGraphLayout(): void {
    positionsKey = "";
    manualPositions = {};
    layoutResetTick += 1;
  }

  function setWord(value: string): void {
    word = value;
    traceStep = null;
  }

  function stepTrace(delta: number): void {
    if (!run) return;
    const max = run.steps.length;
    const next = Math.max(0, Math.min(tracePosition + delta, max));
    traceStep = next === max ? null : next;
  }

  function jumpTrace(index: number): void {
    if (!run) return;
    traceStep = index === run.steps.length ? null : index;
  }
</script>

<div class="regex-app">
  <Panel
    class="regex-controls-panel"
    help={{
      title: "Регулярное выражение и автомат",
      summary: "Введите выражение над алфавитом a, b; ниже появятся ε-NFA, ДКА и его минимизация.",
      details: [
        "Синтаксис: a и b — буквы; ε — пустое слово; конкатенация записывается подряд; | — объединение; * — ноль или больше; + — один или больше; ? — ноль или один; скобки группируют.",
        "По конструкции Томпсона выражение собирается в ε-NFA: каждой операции соответствует свой фрагмент с эпсилон-переходами.",
        "Детерминизация берёт ε-замыкания множеств состояний; пустое множество даёт тупиковое состояние, поэтому таблица ДКА полная.",
        "Минимизация по разбиению Майхилла — Нерода объединяет состояния с одинаковым будущим; число классов равно числу состояний минимального ДКА.",
        "В поле слова можно проверить слово; для пустого слова введите ε.",
      ],
    }}
  >
    <div class="panel-head">
      <div>
        <div class="eyebrow">Регулярный язык</div>
        <h2>Выражение и автомат</h2>
      </div>
      <span class="regex-alphabet"><Formula tex={alphabetTex} /></span>
    </div>
    <div class="controls regex-source-row">
      <PresetPicker
        mode="select"
        label="Пример"
        value={presetId}
        selectId="regex-preset"
        selectAriaLabel="Пример регулярного выражения"
        customLabel="Свой regex"
        groups={[{ items: presetItems }]}
        onChoose={choosePreset}
      />
      <label class="regex-source-field">
        <span class="control-label">Регулярное выражение</span>
        <input
          id="regex-source"
          class="regex-source"
          type="text"
          spellcheck="false"
          autocomplete="off"
          value={source}
          aria-invalid={parsed.error ? "true" : undefined}
          aria-describedby="regex-status"
          oninput={(event) => updateSource(event.currentTarget.value)}
        />
      </label>
    </div>
    <p class="hint regex-preset-note">
      {currentPreset?.description ?? "Своё выражение: измените строку выше, и автомат перестроится сразу."}
    </p>
    <div
      class={`status regex-status ${parsed.error ? "bad" : analysis?.minimizedEquivalent ? "ok" : "warn"}`}
      id="regex-status"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {#if parsed.error}
        <b>Ошибка в выражении</b>
        <span>{parsed.error}</span>
      {:else if analysis}
        <b>Автомат построен</b>
        <span>
          {analysis.stats.nfaStates}
          {pluralRu(analysis.stats.nfaStates, "состояние", "состояния", "состояний")} ε-NFA ·
          {analysis.stats.dfaStates}
          {pluralRu(analysis.stats.dfaStates, "состояние", "состояния", "состояний")} ДКА ·
          {analysis.stats.minStates}
          {pluralRu(analysis.stats.minStates, "состояние", "состояния", "состояний")} в минимальном ДКА
        </span>
      {/if}
    </div>
    {#if analysis}
      <div class="metric-row regex-metrics">
        <div class="metric">
          <span class="k">ε-NFA</span>
          <span class="v">{analysis.stats.nfaStates}</span>
        </div>
        <div class="metric">
          <span class="k">ДКА</span>
          <span class="v">{analysis.stats.dfaStates}</span>
        </div>
        <div class="metric">
          <span class="k">минимальный</span>
          <span class="v">{analysis.stats.minStates}</span>
        </div>
        <div class="metric">
          <span class="k">убрано</span>
          <span class="v">{analysis.stats.saved}</span>
        </div>
      </div>
    {/if}
  </Panel>

  <div class="regex-work">
    <Panel class="regex-diagram-panel" help={diagramHelp}>
      <div class="panel-head">
        <div>
          <div class="eyebrow">Диаграмма</div>
          <h2>{diagramView === "min" ? "Минимальный ДКА" : "ДКА до минимизации"}</h2>
        </div>
        {#if analysis}
          <Segmented
            options={diagramOptions}
            value={diagramView}
            onChange={setDiagramView}
            label="Какой автомат показать"
          />
        {/if}
      </div>
      {#if analysis && diagramDfa}
        {#if diagramDfa.states.length === 0}
          <p class="empty">В автомате нет состояний.</p>
        {:else}
          <GraphEditor
            nodes={graphNodes}
            edges={graphEdges}
            width={660}
            height={330}
            nodeRadius={26}
            startNodeId={String(diagramDfa.start)}
            currentNodeId={currentNodeId}
            activeEdgeId={activeEdgeId}
            allowAddNodes={false}
            allowConnect={false}
            draggable={true}
            edgeDraggable={true}
            layoutEnabled={false}
            bendResetKey={bendResetKey}
            onNodesChange={updateGraphPositions}
            svgClass="regex-graph-svg"
            svgAriaLabel={diagramView === "min" ? "Диаграмма минимального ДКА" : "Диаграмма ДКА до минимизации"}
          />
        {/if}
        <div class="regex-diagram-foot">
          <p class="hint regex-diagram-note">
            Двойной круг отмечает принимающее состояние, стрелка «старт» — начальное. Перетаскивайте вершины
            мышью, рёбра — за середину; активное ребро и вершина подсвечивают шаг трассы. Переключайте вид,
            чтобы сравнить ДКА до и после минимизации.
          </p>
          {#if hasManualPositions}
            <button type="button" class="regex-layout-reset" onclick={resetGraphLayout}>Сбросить раскладку</button>
          {/if}
        </div>
      {:else}
        <p class="empty">Исправьте выражение, чтобы построить диаграмму.</p>
      {/if}
    </Panel>

    <div class="regex-side">
      <Panel class="regex-word-panel" help={wordHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Проверка</div>
            <h2>Слово и трасса</h2>
          </div>
        </div>
        <label class="regex-word-field">
          <span class="control-label">Проверить слово</span>
          <input
            id="regex-word"
            class="regex-word"
            type="text"
            spellcheck="false"
            autocomplete="off"
            value={word}
            aria-invalid={wordIssue ? "true" : undefined}
            aria-describedby="regex-word-status"
            oninput={(event) => updateWord(event.currentTarget.value)}
          />
        </label>
        <div class="regex-samples" role="group" aria-label="Примеры слов">
          {#each samples as sample (sample || "epsilon")}
            <button
              type="button"
              class:active={normalizeInputWord(word) === sample && word.trim() === (sample || "ε")}
              aria-pressed={normalizeInputWord(word) === sample}
              onclick={() => setWord(sample)}
            >{sample || "ε"}</button>
          {/each}
        </div>
        <div
          class={`status regex-word-status ${wordIssue ? "bad" : run ? (run.accepted ? "ok" : "bad") : ""}`}
          id="regex-word-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {#if !analysis}
            <b>Нет автомата</b>
            <span>Сначала исправьте выражение.</span>
          {:else if wordIssue}
            <b>Ошибка в слове</b>
            <span>{wordIssue}</span>
          {:else if run}
            <b>{run.accepted ? "Слово принято" : "Слово отвергнуто"}</b>
            <span>Конечное состояние: {finalState}</span>
          {/if}
        </div>
        {#if run}
          <div class="regex-trace">
            <div class="regex-trace-head">
              <span class="control-label">Трасса по шагам</span>
              <span class="regex-trace-counter" id="regex-trace-position" aria-live="polite">
                прочитано {tracePosition} из {run.steps.length} · q{traceStateId}
              </span>
            </div>
            <div class="regex-trace-track" role="group" aria-label="Состояния трассы">
              {#each run.states as stateId, index (index)}
                {#if index > 0}
                  <span class="regex-trace-arrow" aria-hidden="true">&nbsp;{run.steps[index - 1]?.symbol}→&nbsp;</span>
                {/if}
                <button
                  type="button"
                  class={`regex-trace-chip${index === tracePosition ? " is-current" : ""}${index < tracePosition ? " is-past" : ""}`}
                  aria-label={`Позиция ${index}: состояние q${stateId}`}
                  aria-pressed={index === tracePosition}
                  onclick={() => jumpTrace(index)}
                >q{stateId}</button>
              {/each}
            </div>
            <div class="btn-row regex-trace-controls" role="group" aria-label="Шаги трассы">
              <button
                type="button"
                id="regex-trace-prev"
                disabled={tracePosition === 0}
                onclick={() => stepTrace(-1)}
              >Назад</button>
              <button
                type="button"
                id="regex-trace-next"
                disabled={tracePosition === run.steps.length}
                onclick={() => stepTrace(1)}
              >Вперёд</button>
            </div>
          </div>
        {/if}
      </Panel>

      <Panel class="regex-min-panel" help={minHelp}>
        <div class="panel-head">
          <div>
            <div class="eyebrow">Минимизация</div>
            <h2>Классы эквивалентности</h2>
          </div>
        </div>
        {#if analysis}
          <div class={`regex-min-check ${analysis.minimizedEquivalent ? "ok" : "bad"}`} role="status">
            <b>{analysis.minimizedEquivalent ? "Язык сохранён" : "Найден контрпример"}</b>
            <span>
              {analysis.minimizedEquivalent
                ? "ДКА до и после минимизации эквивалентны."
                : `Контрпример: ${analysis.counterexample === "" ? "ε" : analysis.counterexample}`}
            </span>
          </div>
          <p class="hint">
            Состояния минимального ДКА и их классы из ДКА до минимизации; внутри класса состояния неразличимы по
            продолжениям слов.
          </p>
          <div class="regex-classes">
            {#each analysis.minDfa.states as state (state.id)}
              <div class="regex-class">
                <b>q{state.id}</b>
                <span>{state.members.map((id) => `q${id}`).join(", ")}</span>
                {#if state.accepting}<em>принимает</em>{/if}
              </div>
            {/each}
          </div>
        {:else}
          <p class="empty">Минимизация появится после исправления выражения.</p>
        {/if}
      </Panel>
    </div>
  </div>

  {#if analysis}
    <Panel class="regex-tables-panel" help={tablesHelp}>
      <div class="panel-head">
        <div>
          <div class="eyebrow">Таблицы</div>
          <h2>Переходы автоматов</h2>
        </div>
      </div>
      <p class="regex-tables-note">
        Строка — состояние, столбец — входной символ; клетка показывает, куда ведёт переход.
        Под номером ДКА мелко записано множество состояний ε-NFA.
      </p>
      <div class="regex-tables">
        <div class="regex-table-block">
          <h3>
            ε-NFA Томпсона
            <span class="regex-count">{analysis.nfa.states.length} состояний</span>
          </h3>
          <div class="regex-table-wrap">
            <table class="data regex-table regex-table-nfa">
              <thead>
                <tr>
                  <th scope="col">состояние</th>
                  {#each analysis.alphabet as symbol (symbol)}
                    <th scope="col">{symbol}</th>
                  {/each}
                  <th scope="col">ε</th>
                </tr>
              </thead>
              <tbody>
                {#each analysis.nfa.states as state (state.id)}
                  <tr class:is-accept={state.accepting}>
                    <th scope="row">
                      <span class="regex-state-line">
                        <span class="regex-state-name">s{state.id}</span>
                        {#if state.id === analysis.nfa.start}<span class="regex-mark">старт</span>{/if}
                        {#if state.accepting}<span class="regex-mark is-accept">финал</span>{/if}
                      </span>
                    </th>
                    {#each analysis.alphabet as symbol (symbol)}
                      <td class="mono">
                        {state.transitions
                          .filter((transition) => transition.symbol === symbol)
                          .map((transition) => `s${transition.to}`)
                          .join(", ") || "—"}
                      </td>
                    {/each}
                    <td class="mono">{state.epsilon.map((id) => `s${id}`).join(", ") || "—"}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </div>
        <div class="regex-table-block">
          <h3>
            ДКА по подмножествам
            <span class="regex-count">{analysis.dfa.states.length} состояний</span>
          </h3>
          <div class="regex-table-wrap">
            <table class="data regex-table regex-table-dfa">
              <thead>
                <tr>
                  <th scope="col">состояние</th>
                  {#each analysis.alphabet as symbol (symbol)}
                    <th scope="col">{symbol}</th>
                  {/each}
                </tr>
              </thead>
              <tbody>
                {#each analysis.dfa.states as state (state.id)}
                  <tr class:is-accept={state.accepting}>
                    <th scope="row">
                      <span class="regex-state-line">
                        <span class="regex-state-name">q{state.id}</span>
                        {#if state.id === analysis.dfa.start}<span class="regex-mark">старт</span>{/if}
                        {#if state.accepting}<span class="regex-mark is-accept">финал</span>{/if}
                      </span>
                      <span class="regex-subset">{subsetLabel(state.members)}</span>
                    </th>
                    {#each analysis.alphabet as symbol (symbol)}
                      <td class="mono">q{state.transitions[symbol]}</td>
                    {/each}
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Panel>
  {/if}

  <ChallengeCard
    title="Сколько состояний в минимальном ДКА?"
    prompt="Для языка ниже постройте минимальный ДКА и посчитайте его состояния. Введите целое число."
    formulas={["L = (a|b)^* a (a|b)(a|b)", "\\Sigma = \\{a,b\\}"]}
    inputLabel="Число состояний"
    placeholder="число"
    accepted={["8", "восемь"]}
    hint={"Число классов Майхилла — Нерода $N_{\\min}$: сначала постройте ДКА по подмножествам, затем склейте неразличимые состояния."}
    explanation="ДКА до минимизации содержит 9 состояний. После склейки двух неразличимых состояний минимальный автомат имеет $8$ состояний."
    applyLabel="Показать автомат на стенде"
    onApply={applyChallengeScenario}
    help={{
      title: "Минимизация ДКА",
      summary: "Число состояний после минимизации равно числу классов Майхилла — Нерода.",
      details: [
        "ДКА по подмножествам для этого выражения имеет 9 состояний.",
        "Алгоритм разбиений объединяет состояния с одинаковыми будущими продолжениями.",
        "Кнопка на стенде выберет пример «Третий с конца — a» и покажет минимальный автомат.",
      ],
    }}
  />
</div>

<style>
  .regex-app {
    display: grid;
    gap: 16px;
  }
  .regex-alphabet {
    color: var(--muted);
    font-size: 13px;
  }
  .regex-source-row {
    align-items: flex-end;
    gap: 10px 16px;
  }
  .regex-source-field {
    display: flex;
    flex: 1 1 320px;
    min-width: 0;
    flex-direction: column;
    gap: 4px;
  }
  .regex-source,
  .regex-word {
    width: 100%;
    min-width: 0;
    font-family: var(--mono);
    font-size: 15px;
  }
  .regex-preset-note {
    margin: 10px 0 0;
  }
  .regex-status {
    margin-top: 10px;
  }
  .regex-metrics {
    margin-top: 10px;
    margin-bottom: 0;
  }
  .regex-work {
    display: grid;
    grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
    gap: 16px;
    align-items: start;
  }
  .regex-side {
    display: grid;
    gap: 16px;
    min-width: 0;
  }
  .regex-diagram-panel :global(.regex-graph-svg) {
    min-height: 260px;
  }
  .regex-diagram-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    margin-top: 8px;
  }
  .regex-diagram-note {
    margin: 0;
    flex: 1 1 260px;
  }
  .regex-layout-reset {
    min-height: 28px;
    padding: 4px 10px;
    font-size: 12.5px;
  }
  .regex-word-field {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .regex-samples {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }
  .regex-samples button {
    min-height: 28px;
    padding: 4px 9px;
    font-family: var(--mono);
    font-size: 13px;
  }
  .regex-samples button.active {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--paper);
  }
  .regex-word-status {
    margin-top: 10px;
  }
  .regex-trace {
    display: grid;
    gap: 8px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--line-soft);
  }
  .regex-trace-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 2px 10px;
  }
  .regex-trace-counter {
    color: var(--muted);
    font-family: var(--mono);
    font-size: 12px;
  }
  .regex-trace-track {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 3px 2px;
    min-width: 0;
  }
  .regex-trace-arrow {
    color: var(--muted);
    font-family: var(--mono);
    font-size: 12px;
    white-space: nowrap;
  }
  .regex-trace-chip {
    min-height: 26px;
    padding: 2px 7px;
    border: 1px solid var(--line-soft);
    border-radius: 2px;
    background: var(--card);
    color: var(--muted);
    font-family: var(--mono);
    font-size: 12.5px;
    line-height: 1.1;
  }
  .regex-trace-chip.is-past {
    border-color: color-mix(in srgb, var(--accent) 32%, var(--line));
    background: var(--accent-soft);
    color: var(--ink);
  }
  .regex-trace-chip.is-current {
    border-color: var(--accent);
    background: var(--accent-soft);
    box-shadow: inset 0 -2px 0 var(--accent);
    color: var(--ink);
    font-weight: 700;
  }
  .regex-trace-chip:hover {
    border-color: var(--accent);
  }
  .regex-trace-controls {
    margin-top: 0;
  }
  .regex-min-check {
    display: grid;
    gap: 3px;
    padding: 10px 12px;
    border: 1px solid var(--line);
    border-left: 4px solid var(--green);
    background: var(--green-soft);
    font-size: 13px;
  }
  .regex-min-check.ok {
    border-left-color: var(--green);
    background: var(--green-soft);
  }
  .regex-min-check.bad {
    border-left-color: var(--red);
    background: var(--red-soft);
  }
  .regex-min-check span {
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .regex-classes {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }
  .regex-class {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 5px;
    max-width: 100%;
    padding: 5px 8px;
    border: 1px solid var(--line-soft);
    background: var(--paper-deep);
    font-family: var(--mono);
    font-size: 12.5px;
  }
  .regex-class b {
    color: var(--accent);
  }
  .regex-class em {
    color: var(--green);
    font-style: normal;
    font-weight: 600;
  }
  .regex-tables-note {
    margin: 0 0 14px;
    max-width: 760px;
    color: var(--muted);
    font-size: 12.5px;
    line-height: 1.45;
  }
  .regex-tables {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    gap: 16px 18px;
    align-items: start;
    min-width: 0;
  }
  .regex-table-block {
    min-width: 0;
  }
  .regex-table-block h3 {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 10px;
    margin: 0 0 6px;
    font-size: 15px;
  }
  .regex-count {
    color: var(--muted);
    font-family: var(--mono);
    font-size: 12px;
    font-weight: 500;
  }
  .regex-table-wrap {
    overflow-x: auto;
    max-width: 100%;
  }
  .regex-table {
    width: 100%;
    min-width: 0;
    table-layout: fixed;
    font-size: 12.5px;
  }
  .regex-table thead th {
    padding: 5px 8px;
    color: var(--muted);
    font-family: var(--mono);
    font-size: 11.5px;
    font-weight: 650;
    letter-spacing: 0.03em;
  }
  .regex-table th[scope="col"]:first-child {
    text-align: left;
    text-transform: uppercase;
  }
  .regex-table thead th:not(:first-child),
  .regex-table td {
    text-align: center;
  }
  .regex-table-nfa th[scope="col"]:first-child {
    width: 26%;
  }
  .regex-table-dfa th[scope="col"]:first-child {
    width: 50%;
  }
  .regex-table th,
  .regex-table td {
    padding: 4px 8px;
    line-height: 1.2;
    vertical-align: middle;
  }
  .regex-table th[scope="row"] {
    text-align: left;
    border-right: 1px solid var(--line-soft);
    font-family: var(--mono);
    font-size: 12.5px;
    font-weight: 600;
  }
  .regex-state-line {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
  }
  .regex-state-name {
    font-family: var(--mono);
    font-weight: 700;
  }
  .regex-table td {
    overflow-wrap: anywhere;
    font-family: var(--mono);
    font-size: 12.5px;
  }
  .regex-table tr.is-accept th[scope="row"] {
    background: var(--green-soft);
  }
  .regex-subset {
    display: block;
    margin-top: 2px;
    color: var(--muted);
    font-weight: 500;
    font-size: 11.5px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .regex-mark {
    display: inline-block;
    padding: 0 4px;
    border: 1px solid var(--line);
    border-radius: 2px;
    color: var(--muted);
    font-family: var(--mono);
    font-size: 10.5px;
    font-weight: 500;
    line-height: 1.5;
  }
  @media (max-width: 900px) {
    .regex-work {
      grid-template-columns: minmax(0, 1fr);
    }
    .regex-tables {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @media (max-width: 620px) {
    .regex-source-row {
      align-items: stretch;
      flex-direction: column;
    }
    .regex-source-field {
      flex-basis: auto;
    }
    .regex-diagram-panel :global(.regex-graph-svg) {
      min-height: 210px;
    }
    .regex-table {
      font-size: 12px;
    }
    .regex-table th,
    .regex-table td {
      padding: 4px 5px;
    }
    .regex-table-dfa th[scope="col"]:first-child {
      width: 42%;
    }
    .regex-table thead th {
      font-size: 10.5px;
      padding: 4px 5px;
    }
  }
</style>
