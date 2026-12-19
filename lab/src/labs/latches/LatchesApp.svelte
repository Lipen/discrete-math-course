<script>
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import MemorySchematic from "./MemorySchematic.svelte";
  import Waveform from "./Waveform.svelte";
  import { initialState, MODE_INFO, patchInput, pulseClock, toggleInput } from "./model";

  const modeOptions = [
    { id: "sr", label: "SR-защёлка" },
    { id: "dlatch", label: "D-защёлка" },
    { id: "dff", label: "D-триггер" },
  ];

  let mode = $state("sr");
  let state = $state(initialState("sr"));

  const info = $derived(MODE_INFO[mode]);
  const sample = $derived(state.history[state.history.length - 1]);
  const history = $derived(state.history);
  const isD = $derived(mode !== "sr");

  function changeMode(next) {
    mode = next;
    state = initialState(next);
  }

  function toggle(key) {
    state = toggleInput(state, key);
  }

  function pulse() {
    state = pulseClock(state);
  }

  function releaseBoth() {
    state = patchInput(state, { s: false, r: false });
  }

  function reset() {
    state = initialState(mode);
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
        <span class="control-label">Входы</span>
        {#if mode === "sr"}
          <button
            type="button"
            class={`seq-input ${state.inputs.s ? "is-on" : ""}`}
            data-input="s"
            aria-pressed={state.inputs.s}
            onclick={() => toggle("s")}
          >
            S = {state.inputs.s ? 1 : 0}
          </button>
          <button
            type="button"
            class={`seq-input ${state.inputs.r ? "is-on" : ""}`}
            data-input="r"
            aria-pressed={state.inputs.r}
            onclick={() => toggle("r")}
          >
            R = {state.inputs.r ? 1 : 0}
          </button>
          {#if state.inputs.s && state.inputs.r}
            <button type="button" class="seq-pulse" onclick={releaseBoth}>Снять S и R сразу</button>
          {/if}
        {:else}
          <button
            type="button"
            class={`seq-input ${state.inputs.d ? "is-on" : ""}`}
            data-input="d"
            aria-pressed={state.inputs.d}
            onclick={() => toggle("d")}
          >
            D = {state.inputs.d ? 1 : 0}
          </button>
          <button
            type="button"
            class={`seq-input seq-clock ${state.inputs.c ? "is-on" : ""}`}
            data-input="c"
            aria-pressed={state.inputs.c}
            onclick={() => toggle("c")}
          >
            C = {state.inputs.c ? 1 : 0}
          </button>
          <button type="button" class="seq-pulse" onclick={pulse}>Импульс такта 0→1→0</button>
        {/if}
        <button type="button" class="seq-reset" onclick={reset}>Сброс</button>
      </div>
    </div>
    <p class="seq-hint">{info.hint}</p>
  </Panel>

  <div class="seq-main">
    <Panel class="seq-schematic-panel">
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
          <div class="eyebrow">Сейчас</div>
          <h2>Текущее состояние</h2>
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

  <Panel class="seq-wave-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Время</div>
        <h2>Временная диаграмма</h2>
      </div>
      <span class="seq-step-count">шагов: {history.length}</span>
    </div>
    {#if history.length <= 1}
      <div class="seq-wave-empty">
        <b>Исходное состояние</b>
        <span>Переключите вход или нажмите «Импульс такта» — временная диаграмма появится после первого события.</span>
      </div>
    {:else}
      <Waveform {mode} {history} />
      <p class="seq-wave-note">
        Каждое изменение входа добавляет новый столбец. Импульс такта добавляет переходы 0→1→0. Текущий столбец выделен.
      </p>
    {/if}
  </Panel>

  {#if isD && mode === "dff"}
    <div class="seq-compare-note">
      <b>Чем триггер отличается от защёлки.</b>
      При C=1 D-защёлка прозрачна и сразу меняет Q, а Master-Slave D-триггер держит Q до фронта. Переключите схему на «D-защёлка» и повторите ту же последовательность.
    </div>
  {/if}
</div>
