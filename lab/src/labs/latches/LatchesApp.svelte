<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import SequenceEditor from "../shared/timing/SequenceEditor.svelte";
  import TimingDiagram from "../shared/timing/TimingDiagram.svelte";
  import MemorySchematic from "./MemorySchematic.svelte";
  import LatchesChecker from "./LatchesChecker.svelte";
  import {
    HISTORY_LIMIT,
    MODE_INFO,
    defaultSequence,
    simulateSequence,
    transientSlots,
  } from "./model";

  const modeOptions = [
    { id: "sr", label: "SR-защёлка" },
    { id: "dlatch", label: "D-защёлка" },
    { id: "dff", label: "D-триггер" },
  ];

  const waveHelp = {
    title: "Временная диаграмма",
    summary: "Уровни входов и выходов по шагам входной последовательности.",
    details: [
      "Каждый столбец соответствует одному шагу последовательности входов.",
      "Оранжевые линии - входы, зелёные - выходы; пунктир и крестик X отмечают гонку после запрещённого входа SR: в переходном режиме это полоса неопределённости.",
      "Кнопка «Переходный процесс» раскладывает шаг на под-слои перехода: входы меняются сразу, внутренние сигналы S′/R′/M — с задержкой, Q — ещё позже.",
      "Клик по столбцу выбирает шаг: схема и таблица переходят в состояние на этом шаге.",
      "Переключатель анимации в шапке включает и выключает плавное перестроение линий в обычном режиме; в переходном процессе диаграмма перестраивается сразу.",
    ],
  };

  const sequenceHelp = {
    title: "Последовательность входов",
    summary: "Меняйте входы по шагам — схема и диаграмма обновляются сразу.",
    details: [
      "Клетка 0/1 переключает значение соответствующего входа на этом шаге.",
      "Кнопка «+ Добавить шаг» или плюс в конце таблицы добавляет новый шаг копированием последнего вектора.",
      "Выберите шаг по номеру или клетке, затем удалите его крестиком.",
      "Пример для каждого режима заполнен заранее; кнопка «Сбросить пример» возвращает его.",
    ],
  };

  const schematicHelp = {
    title: "Схема и состояние",
    summary: "Схема показывает выбранный шаг; справа — переходы и таблица истинности.",
    details: [
      "Клик по шагу в диаграмме или таблице переключает показанный момент времени.",
      "Подсвеченные провода несут 1 на выбранном шаге, серые - 0.",
      "Таблица ниже показывает все возможные входы выбранного режима и переход Q.",
    ],
  };

  const initialSequence = defaultSequence("sr");
  let mode = $state("sr");
  let sequence = $state(initialSequence);
  let activeStep = $state(initialSequence.length - 1);

  const info = $derived(MODE_INFO[mode]);
  const state = $derived(simulateSequence(mode, sequence));
  const history = $derived(state.history);
  const sample = $derived(history[activeStep] ?? history[history.length - 1]);

  const inputDefs = $derived(
    mode === "sr"
      ? [
          { id: "s", label: "S" },
          { id: "r", label: "R" },
        ]
      : [
          { id: "d", label: "D" },
          { id: "c", label: "C" },
        ],
  );

  const editorSequence = $derived(
    sequence.map((step) => ({
      s: step.s ? 1 : 0,
      r: step.r ? 1 : 0,
      d: step.d ? 1 : 0,
      c: step.c ? 1 : 0,
    })),
  );

  const diagramSignals = $derived.by(() => {
    const bit = (value) => (value ? 1 : 0);
    const withTransients = (items) =>
      items.map((signal) => ({
        ...signal,
        transients: transientSlots(
          signal.samples,
          signal.kind === "input" ? 0 : signal.kind === "state" ? 1 : 2,
        ),
      }));
    if (mode === "sr") {
      return withTransients([
        { id: "s", label: "S", kind: "input", samples: history.map((item) => bit(item.inputs.s)) },
        { id: "r", label: "R", kind: "input", samples: history.map((item) => bit(item.inputs.r)) },
        { id: "q", label: "Q", kind: "output", samples: history.map((item) => item.q) },
        { id: "qbar", label: "Q̄", kind: "output", samples: history.map((item) => item.qbar) },
      ]);
    }
    if (mode === "dlatch") {
      return withTransients([
        { id: "d", label: "D", kind: "input", samples: history.map((item) => bit(item.inputs.d)) },
        { id: "c", label: "C", kind: "input", samples: history.map((item) => bit(item.inputs.c)) },
        { id: "sgate", label: "S′", kind: "state", samples: history.map((item) => bit(item.sGate)) },
        { id: "rgate", label: "R′", kind: "state", samples: history.map((item) => bit(item.rGate)) },
        { id: "q", label: "Q", kind: "output", samples: history.map((item) => item.q) },
      ]);
    }
    return withTransients([
      { id: "d", label: "D", kind: "input", samples: history.map((item) => bit(item.inputs.d)) },
      { id: "c", label: "C", kind: "input", samples: history.map((item) => bit(item.inputs.c)) },
      { id: "m", label: "M", kind: "state", samples: history.map((item) => item.master) },
      { id: "q", label: "Q", kind: "output", samples: history.map((item) => item.q) },
    ]);
  });

  function changeMode(next) {
    mode = next;
    sequence = defaultSequence(next);
    activeStep = sequence.length - 1;
  }

  function resetSequence() {
    sequence = defaultSequence(mode);
    activeStep = sequence.length - 1;
  }

  function selectStep(index) {
    activeStep = Math.max(0, Math.min(index, history.length - 1));
  }

  function updateSequence(next) {
    sequence = next.map((step) => ({
      s: step.s === 1,
      r: step.r === 1,
      d: step.d === 1,
      c: step.c === 1,
    }));
    activeStep = Math.min(activeStep, sequence.length - 1);
  }

  function applyCheckerSequence(inputs) {
    sequence = inputs.map((step) => ({ s: step.s, r: step.r, d: step.d, c: step.c }));
    activeStep = sequence.length - 1;
  }

  function applyChallengeScenario() {
    changeMode("sr");
    applyCheckerSequence([
      { s: true, r: false, d: false, c: false },
      { s: false, r: false, d: false, c: false },
    ]);
  }

  function bitText(value) {
    return value === "X" ? "X" : String(value);
  }
</script>

<div class="seq-app">
  <Panel class="seq-controls-panel">
    <div class="seq-controls-row">
      <div class="control-group">
        <span class="control-label">Схема</span>
        <Segmented options={modeOptions} value={mode} onChange={changeMode} label="Тип элемента памяти" />
      </div>
      <div class="seq-inputs">
        <span class="control-label">Показанный шаг</span>
        <span class="seq-step-chip">шаг {activeStep + 1} из {history.length}</span>
        <button type="button" class="seq-reset" onclick={resetSequence}>Сбросить пример</button>
      </div>
    </div>
    <p class="seq-hint">{info.hint}</p>
  </Panel>

  <div class="seq-main">
    <Panel class="seq-schematic-panel" help={schematicHelp}>
      <div class="panel-head">
        <div>
          <div class="eyebrow">Схема</div>
          <h2>{info.title}</h2>
        </div>
        <div class="seq-wire-legend" aria-label="Обозначения проводов">
          <span><i class="seq-wire-key is-on"></i>1</span>
          <span><i class="seq-wire-key is-off"></i>0</span>
          <span><i class="seq-wire-key is-x"></i>X</span>
        </div>
      </div>
      <div class="seq-schematic-wrap">
        <MemorySchematic {mode} {sample} />
      </div>
      <p class="seq-scroll-hint">Схему можно листать вбок →</p>
      <p class="seq-schematic-note">
        {#if mode === "sr"}
          Два NOR соединены перекрёстно: выход каждого приходит на вход другого. Обратная связь удерживает последнее состояние.
        {:else if mode === "dlatch"}
          Сигнал C решает, пропускать ли D внутрь SR-защёлки: при C=1 работают оба AND, при C=0 они оба выдают 0.
        {:else}
          Master и Slave тактируются в противофазе. Master пропускает D при C=0, а Slave запоминает значение на фронте C: 0→1.
        {/if}
      </p>
    </Panel>

    <Panel class="seq-status-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Шаг {activeStep + 1}</div>
          <h2>Состояние</h2>
        </div>
      </div>
      <div class="seq-output-card">
        <span class="seq-output-label">Выход Q</span>
        <b class={`seq-q-value ${sample.q === "X" ? "is-x" : sample.q === 1 ? "is-on" : ""}`}>
          {bitText(sample.q)}
        </b>
        <span class="seq-output-note">
          {#if mode === "sr"}хранит последний вход{:else if mode === "dlatch"}прозрачна при C=1{:else}обновляется по фронту C{/if}
        </span>
      </div>
      <p class="seq-message">{sample.message}</p>

      <div class="seq-state-grid">
        {#if mode === "sr"}
          <div class="seq-state-item"><span>S</span><b>{sample.inputs.s ? 1 : 0}</b></div>
          <div class="seq-state-item"><span>R</span><b>{sample.inputs.r ? 1 : 0}</b></div>
          <div class="seq-state-item"><span>Q</span><b>{bitText(sample.q)}</b></div>
          <div class="seq-state-item"><span>Q̄</span><b>{bitText(sample.qbar)}</b></div>
        {:else if mode === "dlatch"}
          <div class="seq-state-item"><span>D</span><b>{sample.inputs.d ? 1 : 0}</b></div>
          <div class="seq-state-item"><span>C</span><b>{sample.inputs.c ? 1 : 0}</b></div>
          <div class="seq-state-item"><span>S′</span><b>{sample.sGate ? 1 : 0}</b></div>
          <div class="seq-state-item"><span>R′</span><b>{sample.rGate ? 1 : 0}</b></div>
          <div class="seq-state-item"><span>Q</span><b>{bitText(sample.q)}</b></div>
        {:else}
          <div class="seq-state-item"><span>D</span><b>{sample.inputs.d ? 1 : 0}</b></div>
          <div class="seq-state-item"><span>C</span><b>{sample.inputs.c ? 1 : 0}</b></div>
          <div class="seq-state-item"><span>C̄</span><b>{sample.inputs.c ? 0 : 1}</b></div>
          <div class="seq-state-item"><span>M</span><b>{bitText(sample.master)}</b></div>
          <div class="seq-state-item"><span>Q</span><b>{bitText(sample.q)}</b></div>
        {/if}
      </div>

      <div class="seq-formula-row">
        <span class="seq-formula-label">Формула</span>
        <span class="seq-formula"><Formula tex={info.formula} /></span>
      </div>

      {#if mode === "sr"}
        <table class="data seq-transition-table">
          <thead>
            <tr>
              <th><Formula tex="S" /></th>
              <th><Formula tex="R" /></th>
              <th><Formula tex={"Q_{t+1}"} /></th>
              <th>Действие</th>
            </tr>
          </thead>
          <tbody>
            <tr class:is-active={!sample.inputs.s && !sample.inputs.r}>
              <td>0</td>
              <td>0</td>
              <td><Formula tex="Q_t" /></td>
              <td>хранение</td>
            </tr>
            <tr class:is-active={sample.inputs.s && !sample.inputs.r}>
              <td>1</td>
              <td>0</td>
              <td>1</td>
              <td>установка</td>
            </tr>
            <tr class:is-active={!sample.inputs.s && sample.inputs.r}>
              <td>0</td>
              <td>1</td>
              <td>0</td>
              <td>сброс</td>
            </tr>
            <tr class:is-active={sample.inputs.s && sample.inputs.r}>
              <td>1</td>
              <td>1</td>
              <td>0</td>
              <td>запрещено</td>
            </tr>
          </tbody>
        </table>
      {:else if mode === "dlatch"}
        <table class="data seq-transition-table">
          <thead>
            <tr>
              <th><Formula tex="C" /></th>
              <th><Formula tex={"Q_{t+1}"} /></th>
              <th>Действие</th>
            </tr>
          </thead>
          <tbody>
            <tr class:is-active={!sample.inputs.c}>
              <td>0</td>
              <td><Formula tex="Q_t" /></td>
              <td>заперта, хранит</td>
            </tr>
            <tr class:is-active={sample.inputs.c}>
              <td>1</td>
              <td><Formula tex="D" /></td>
              <td>прозрачна</td>
            </tr>
          </tbody>
        </table>
      {:else}
        <table class="data seq-transition-table">
          <thead>
            <tr>
              <th>Событие</th>
              <th><Formula tex={"Q_{t+1}"} /></th>
              <th>Действие</th>
            </tr>
          </thead>
          <tbody>
            <tr class:is-active={sample.event === "rise"}>
              <td><Formula tex="C: 0 \to 1" /></td>
              <td><Formula tex="D" /></td>
              <td>фронт: захват</td>
            </tr>
            <tr class:is-active={sample.event === "fall"}>
              <td><Formula tex="C: 1 \to 0" /></td>
              <td><Formula tex="Q_t" /></td>
              <td>спад: хранение</td>
            </tr>
            <tr class:is-active={sample.event === "opaque"}>
              <td><Formula tex="C = 1" /></td>
              <td><Formula tex="Q_t" /></td>
              <td>между фронтами</td>
            </tr>
            <tr class:is-active={sample.event === "hold" && !sample.inputs.c}>
              <td><Formula tex="C = 0" /></td>
              <td><Formula tex="Q_t" /></td>
              <td>master открыт</td>
            </tr>
          </tbody>
        </table>
      {/if}
    </Panel>
  </div>

  <div class="seq-timing-grid">
    <Panel class="seq-wave-panel" help={waveHelp}>
      <div class="panel-head">
        <div>
          <div class="eyebrow">Время</div>
          <h2>Временная диаграмма</h2>
        </div>
        <span class="seq-step-count">шагов: {history.length}</span>
      </div>
      <TimingDiagram
        signals={diagramSignals}
        steps={history.length}
        {activeStep}
        onSelectStep={selectStep}
        ariaLabel="Временная диаграмма защёлки"
      />
      <p class="seq-wave-note">
        Показан типовой пример сразу. Меняйте входы в таблице справа или кликните по столбцу диаграммы, чтобы увидеть выбранный шаг на схеме.
      </p>
    </Panel>

    <Panel class="seq-sequence-panel" help={sequenceHelp}>
      <div class="panel-head">
        <div>
          <div class="eyebrow">Стимулы</div>
          <h2>Последовательность входов</h2>
        </div>
      </div>
      <SequenceEditor
        inputs={inputDefs}
        sequence={editorSequence}
        {activeStep}
        onSelectStep={selectStep}
        onChange={updateSequence}
        maxSteps={HISTORY_LIMIT}
        label="Входные векторы"
        hint="Клетки 0/1 задают входы на каждом шаге. Новый шаг копирует последний вектор. Выберите шаг и удалите его крестиком."
      />
    </Panel>
  </div>

  <LatchesChecker {mode} onApply={applyCheckerSequence} />

  {#if mode === "dff"}
    <div class="seq-compare-note">
      <b>Чем триггер отличается от защёлки.</b>
      При C=1 D-защёлка прозрачна и сразу меняет Q, а Master-Slave D-триггер держит Q до фронта. Переключите схему на «D-защёлка»: на её примере видно, как Q следует за D при C=1, а здесь ждёт фронт.
    </div>
  {/if}

  <ChallengeCard
    title="Память SR-защёлки"
    prompt={String.raw`SR-защёлка начинает с $Q=0$. На первом шаге подают $S=1, R=0$, на втором — $S=0, R=0$. Чему равно $Q$ после второго шага?`}
    formulas={[String.raw`Q_{t+1} = S \lor (\bar R \land Q_t)`, String.raw`(S, R): (1,0) \to (0,0)`]}
    inputLabel="Значение $Q$"
    placeholder="0 или 1"
    accepted={["1", "единица"]}
    hint={String.raw`Первый шаг устанавливает бит. Что делает схема при $S=0$, $R=0$?`}
    explanation={String.raw`При $S=1, R=0$ защёлка устанавливается: $Q=1$. Затем при $S=0, R=0$ она хранит прежнее значение: $Q_{t+1} = 0 \lor (1 \land 1) = 1$.`}
    applyLabel="Показать последовательность на стенде"
    onApply={applyChallengeScenario}
  />
</div>
