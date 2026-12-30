<script lang="ts">
  import { tick } from "svelte";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import BddDiagram from "./BddDiagram.svelte";
  import {
    APPLY_FUNCTIONS,
    APPLY_NAMES,
    APPLY_N,
    analyzeBdd,
    type ApplyOp,
    BASE_IDENTITIES,
    buildBdd,
    computeApply,
    nameTex,
    naturalOrder,
    nodeMap,
    orderCandidates,
    orderTitle,
    PRESETS,
    scanOrders,
    truthValues,
  } from "./model";

  const PRESET_LIST = [
    { id: "pairs3", label: "три пары, n = 6" },
    { id: "maj3", label: "медиана трёх" },
    { id: "xor4", label: "чётность четырёх" },
    { id: "mux", label: "мультиплексор 2:1" },
    { id: "eq4", label: "равенство двух битовых пар" },
  ];

  const APPLY_OPS: Array<{ id: ApplyOp; label: string }> = [
    { id: "and", label: "AND" },
    { id: "or", label: "OR" },
    { id: "xor", label: "XOR" },
    { id: "ite", label: "ITE" },
  ];

  const APPLY_FUNCTION_LIST = Object.values(APPLY_FUNCTIONS);

  let presetKey = $state("pairs3");
  let order = $state<number[]>(naturalOrder(PRESETS.pairs3.n));
  let focusId = $state<number | null>(null);

  let applyOp = $state<ApplyOp>("or");
  let applyF = $state("x1");
  let applyG = $state("x2");
  let applyH = $state("x3");
  let applyVarOrder = $state<number[]>(naturalOrder(APPLY_N));
  let applyFocusId = $state<number | null>(null);

  const preset = $derived(PRESETS[presetKey]);
  const n = $derived(preset.n);
  const names = $derived(preset.names);
  const values = $derived(truthValues(preset));
  const model = $derived(buildBdd(n, values, order));
  const byId = $derived(nodeMap(model.nodes));
  const stats = $derived(analyzeBdd(model, n));
  const scan = $derived(scanOrders(n, values));

  const metrics = $derived.by(() => {
    const maxLevel = model.nodes.length ? Math.max(...model.nodes.map((node) => node.level)) : 0;
    return [
      { k: "узлов", v: String(model.nodes.length) },
      { k: "уровней", v: String(maxLevel + 1) },
      { k: "переменных", v: String(n) },
      { k: "ширина", v: String(stats.peakWidth) },
      { k: "моделей", v: `${stats.totalModels} из ${1 << n}` },
    ];
  });

  const inspect = $derived.by(() => {
    if (focusId === null) {
      return "Число внизу узла — сколько моделей проходит через него. Наведите или сфокусируйте узел, чтобы увидеть ветви.";
    }
    const node = byId.get(focusId);
    const branch = stats.branches.get(focusId);
    if (!node || !branch) return "";
    return `${names[node.v]}: 0 → ${branch.lo}, 1 → ${branch.hi}, всего ${branch.lo + branch.hi}.`;
  });

  const applyRun = $derived.by(() => {
    const f = APPLY_FUNCTIONS[applyF].values;
    const g = APPLY_FUNCTIONS[applyG].values;
    const h = applyOp === "ite" ? APPLY_FUNCTIONS[applyH].values : null;
    return computeApply(applyOp, f, g, h, applyVarOrder);
  });
  const applyStats = $derived(analyzeBdd(applyRun.model, APPLY_N));
  const applyById = $derived(nodeMap(applyRun.model.nodes));
  const applyMetrics = $derived.by(() => {
    const nodes = applyRun.model.nodes;
    const maxLevel = nodes.length ? Math.max(...nodes.map((node) => node.level)) + 1 : 0;
    return [
      { k: "узлов", v: String(nodes.length) },
      { k: "уровней", v: String(maxLevel) },
      { k: "моделей", v: `${applyStats.totalModels} из ${1 << APPLY_N}` },
      { k: "ширина", v: String(applyStats.peakWidth) },
      { k: "вызовов", v: String(applyRun.calls) },
      { k: "из кэша", v: String(applyRun.hits) },
    ];
  });
  const applyFormulaTex = $derived.by(() => {
    const f = APPLY_FUNCTIONS[applyF].tex;
    const g = APPLY_FUNCTIONS[applyG].tex;
    if (applyOp === "ite") {
      const h = APPLY_FUNCTIONS[applyH].tex;
      return `\\operatorname{ite}\\left(${f}, ${g}, ${h}\\right)`;
    }
    const symbol = applyOp === "and" ? "\\land" : applyOp === "or" ? "\\lor" : "\\oplus";
    return `\\left(${f}\\right) ${symbol} \\left(${g}\\right)`;
  });
  const applyInspect = $derived.by(() => {
    if (applyFocusId === null) {
      return "Число внизу узла — число моделей результата. Наведите или сфокусируйте узел, чтобы увидеть ветви.";
    }
    const node = applyById.get(applyFocusId);
    const branch = applyStats.branches.get(applyFocusId);
    if (!node || !branch) return "";
    return `${APPLY_NAMES[node.v]}: 0 → ${branch.lo}, 1 → ${branch.hi}, всего ${branch.lo + branch.hi}.`;
  });
  const applyRootText = $derived.by(() => {
    const label = (id: number) => (id <= 1 ? `лист ${id}` : `узел ${id}`);
    return {
      result: label(applyRun.resultRoot),
      reference: label(applyRun.referenceRoot),
    };
  });
  const applyWitnessText = $derived.by(() => {
    const { witness, witnessBits } = applyRun.equivalence;
    if (witness === null) return "";
    return APPLY_NAMES.map((name, v) => `${name} = ${witnessBits[v]}`).join(", ");
  });

  const compared = $derived.by(() => {
    const rows = orderCandidates(n).map((candidate) => {
      const built = buildBdd(n, values, candidate.arr);
      const candidateStats = analyzeBdd(built, n);
      return {
        name: candidate.name,
        title: orderTitle(names, candidate.arr),
        count: built.nodes.length,
        width: candidateStats.peakWidth,
        models: candidateStats.totalModels,
        current: candidate.arr.every((v, i) => v === order[i]),
      };
    });
    if (!rows.some((row) => row.current)) {
      rows.push({
        name: "текущий",
        title: orderTitle(names, order),
        count: model.nodes.length,
        width: stats.peakWidth,
        models: stats.totalModels,
        current: true,
      });
    }
    return rows;
  });

  function keepFocus(update: () => void): void {
    const active = document.activeElement;
    const key = active instanceof Element ? active.getAttribute("data-focus-key") : null;
    update();
    if (!key) return;
    void tick().then(() => {
      const nodes = document.querySelectorAll("[data-focus-key]");
      for (const node of nodes) {
        if (node.getAttribute("data-focus-key") !== key) continue;
        if ((node instanceof HTMLElement || node instanceof SVGElement) && !node.hasAttribute("disabled")) {
          node.focus({ preventScroll: true });
          return;
        }
        const fallback = node.parentElement?.querySelector("button:not([disabled])");
        if (fallback instanceof HTMLElement) fallback.focus({ preventScroll: true });
        return;
      }
    });
  }

  function loadPreset(name: string): void {
    keepFocus(() => {
      presetKey = name;
      order = naturalOrder(PRESETS[name].n);
      focusId = null;
    });
  }

  function applyChallengeScenario(): void {
    loadPreset("xor4");
  }

  function swapOrder(index: number, delta: number): void {
    const other = index + delta;
    if (other < 0 || other >= order.length) return;
    keepFocus(() => {
      const next = order.slice();
      [next[index], next[other]] = [next[other], next[index]];
      order = next;
      focusId = null;
    });
  }

  function applyOrder(next: number[]): void {
    keepFocus(() => {
      order = next.slice();
      focusId = null;
    });
  }

  function selectApplyOp(op: ApplyOp): void {
    applyOp = op;
    applyFocusId = null;
  }

  function selectApplyFunction(which: "f" | "g" | "h", value: string): void {
    if (which === "f") applyF = value;
    else if (which === "g") applyG = value;
    else applyH = value;
    applyFocusId = null;
  }

  function swapApplyOrder(index: number, delta: number): void {
    const other = index + delta;
    if (other < 0 || other >= applyVarOrder.length) return;
    keepFocus(() => {
      const next = applyVarOrder.slice();
      [next[index], next[other]] = [next[other], next[index]];
      applyVarOrder = next;
      applyFocusId = null;
    });
  }
</script>

<section class="card">
  <div class="controls">
    <PresetPicker
      mode="select"
      label="Функция"
      className="bdd-preset-control"
      selectId="preset"
      value={presetKey}
      groups={[{ items: PRESET_LIST.map((option) => ({ id: option.id, label: option.label })) }]}
      onChoose={(id) => loadPreset(id)}
    />
    <div class="metric" style="min-width:160px">
      <span class="k">функция</span>
      <span class="v" id="formula" style="font-size: 13px;font-weight:600;line-height:1.35">
        <Formula tex={preset.formula} />
      </span>
    </div>
  </div>

  <div class="split-wide-left">
    <div>
      <BddDiagram model={model} names={names} stats={stats} wrapId="diagram" label="Диаграмма решений" bind:focusId />
      <div class="metric-row" id="metrics">
        {#each metrics as metric}
          <div class="metric">
            <span class="k">{metric.k}</span>
            <span class="v">{metric.v}</span>
          </div>
        {/each}
      </div>
      <p class="bdd-inspect" aria-live="polite">{inspect}</p>
    </div>

    <div>
      <h3>Порядок переменных</h3>
      <p class="hint">Кнопки со стрелками меняют порядок, диаграмма перестраивается сразу.</p>
      <div class="chips" id="order">
        {#each order as v, index (v)}
          <span class="chip"><Formula tex={nameTex(names[v])} /><button
              type="button"
              class="up"
              title="Выше"
              aria-label={names[v] + " выше"}
              data-focus-key={"order-up-" + v}
              disabled={index === 0}
              onclick={() => swapOrder(index, -1)}
            ><span class="ui-arrow-text" aria-hidden="true">↑</span></button><button
              type="button"
              class="down"
              title="Ниже"
              aria-label={names[v] + " ниже"}
              data-focus-key={"order-down-" + v}
              disabled={index === order.length - 1}
              onclick={() => swapOrder(index, 1)}
            ><span class="ui-arrow-text" aria-hidden="true">↓</span></button></span>
        {/each}
      </div>

      <h3 style="margin-top:20px">Сравнение порядков</h3>
      <div id="compare">
        <p class="hint">Текущий порядок выделен. Число узлов считается той же функцией и тем же построением.</p>
        <table class="data compare">
          <thead>
            <tr>
              <th class="left">порядок</th>
              <th>узлов</th>
              <th>ширина</th>
              <th>моделей</th>
            </tr>
          </thead>
          <tbody>
            {#each compared as row (row.name)}
              <tr class={row.current ? "current" : ""}>
                <td class="left"><Formula tex={row.title} /></td>
                <td class="mono">{row.count}</td>
                <td class="mono">{row.width}</td>
                <td class="mono">{row.models}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <h3 style="margin-top:20px">Все порядки</h3>
      <div id="scan">
        {#if scan.min === scan.max}
          <p class="hint">Перебор всех перестановок ({scan.total}): число узлов всегда {scan.min}.</p>
        {:else}
          <p class="hint">Перебор всех перестановок ({scan.total}): число узлов от {scan.min} до {scan.max}.</p>
          <div class="bdd-scan-row">
            <span class="bdd-scan-label">лучший</span>
            <span class="bdd-scan-tex"><Formula tex={orderTitle(names, scan.best)} /></span>
            <span class="mono">узлов: {scan.min}</span>
            <button
              type="button"
              data-focus-key="scan-best"
              aria-label="Показать лучший порядок"
              onclick={() => applyOrder(scan.best)}
            >Показать</button>
          </div>
          <div class="bdd-scan-row">
            <span class="bdd-scan-label">худший</span>
            <span class="bdd-scan-tex"><Formula tex={orderTitle(names, scan.worst)} /></span>
            <span class="mono">узлов: {scan.max}</span>
            <button
              type="button"
              data-focus-key="scan-worst"
              aria-label="Показать худший порядок"
              onclick={() => applyOrder(scan.worst)}
            >Показать</button>
          </div>
        {/if}
      </div>
    </div>
  </div>
</section>

<section class="card" id="apply-panel">
  <h2>Операции apply и ITE</h2>
  <p class="hint">
    Обе функции строятся над одним порядком переменных. apply обходит диаграммы параллельно и кэширует пары подзадач; ITE обобщает его на три аргумента.
  </p>

  <div class="controls">
    <div class="control-group">
      <span class="control-label">операция</span>
      <div class="seg" id="apply-op" role="group" aria-label="Операция apply">
        {#each APPLY_OPS as item (item.id)}
          <button
            type="button"
            class:active={applyOp === item.id}
            aria-pressed={applyOp === item.id}
            data-op={item.id}
            onclick={() => selectApplyOp(item.id)}
          >{item.label}</button>
        {/each}
      </div>
    </div>
    <label>f
      <select id="apply-f" value={applyF} onchange={(event) => selectApplyFunction("f", event.currentTarget.value)}>
        {#each APPLY_FUNCTION_LIST as fn (fn.id)}
          <option value={fn.id}>{fn.label}</option>
        {/each}
      </select>
    </label>
    <label>g
      <select id="apply-g" value={applyG} onchange={(event) => selectApplyFunction("g", event.currentTarget.value)}>
        {#each APPLY_FUNCTION_LIST as fn (fn.id)}
          <option value={fn.id}>{fn.label}</option>
        {/each}
      </select>
    </label>
    {#if applyOp === "ite"}
      <label>h
        <select id="apply-h" value={applyH} onchange={(event) => selectApplyFunction("h", event.currentTarget.value)}>
          {#each APPLY_FUNCTION_LIST as fn (fn.id)}
            <option value={fn.id}>{fn.label}</option>
          {/each}
        </select>
      </label>
    {/if}
    <div class="metric bdd-apply-formula" style="min-width:160px">
      <span class="k">результат</span>
      <span class="v" id="apply-formula" style="font-size: 13px;font-weight:600;line-height:1.35">
        <Formula tex={applyFormulaTex} />
      </span>
    </div>
  </div>

  <div class="split-wide-left">
    <div>
      <div class="bdd-apply-order-block">
        <span class="control-label">общий порядок</span>
        <div class="chips" id="apply-order">
          {#each applyVarOrder as v, index (v)}
            <span class="chip"><Formula tex={nameTex(APPLY_NAMES[v])} /><button
                type="button"
                class="up"
                title="Выше"
                aria-label={APPLY_NAMES[v] + " выше"}
                data-focus-key={"apply-order-up-" + v}
                disabled={index === 0}
                onclick={() => swapApplyOrder(index, -1)}
              ><span class="ui-arrow-text" aria-hidden="true">↑</span></button><button
                type="button"
                class="down"
                title="Ниже"
                aria-label={APPLY_NAMES[v] + " ниже"}
                data-focus-key={"apply-order-down-" + v}
                disabled={index === applyVarOrder.length - 1}
                onclick={() => swapApplyOrder(index, 1)}
              ><span class="ui-arrow-text" aria-hidden="true">↓</span></button></span>
          {/each}
        </div>
      </div>

      <BddDiagram
        model={applyRun.model}
        names={APPLY_NAMES}
        stats={applyStats}
        wrapId="apply-diagram"
        label="Результат apply"
        bind:focusId={applyFocusId}
      />
      <div class="metric-row" id="apply-metrics">
        {#each applyMetrics as metric}
          <div class="metric">
            <span class="k">{metric.k}</span>
            <span class="v">{metric.v}</span>
          </div>
        {/each}
      </div>
      <p class="bdd-inspect" aria-live="polite">{applyInspect}</p>
    </div>

    <div>
      <h3>Проверка равенства</h3>
      <div
        id="apply-equivalence"
        class={`bdd-equivalence ${applyRun.equivalence.equal ? "ok" : "bad"}`}
        role="status"
        aria-live="polite"
      >
        {#if applyRun.equivalence.equal}
          <p class="bdd-eq-line">Корни совпали: {applyRootText.result} — apply и таблица истинности дают один ROBDD.</p>
        {:else}
          <p class="bdd-eq-line">Корни различны: {applyRootText.result} и {applyRootText.reference}.</p>
          {#if applyWitnessText}
            <p class="bdd-eq-witness">Различающий набор: {applyWitnessText}.</p>
          {:else}
            <p class="bdd-eq-witness">Различающий набор не найден.</p>
          {/if}
        {/if}
        <p class="hint">
          При фиксированном порядке ROBDD канонична: равные функции имеют один корень, разные — различающий набор.
        </p>
      </div>
      {#if applyRun.model.root <= 1}
        <p class="hint" id="apply-constant">Результат — константа {applyRun.model.root}, внутренних узлов в диаграмме нет.</p>
      {/if}

      <h3 style="margin-top:20px">Базовые тождества</h3>
      <ul class="bdd-identities" id="apply-identities">
        {#each BASE_IDENTITIES[applyOp] as item}
          <li>
            <span class="bdd-identity-tex"><Formula tex={item.tex} /></span>
            <span class="bdd-identity-note">{item.note}</span>
          </li>
        {/each}
      </ul>
    </div>
  </div>
</section>

<ChallengeCard
  title="Размер ROBDD для чётности"
  prompt={String.raw`Для функции $f(x_1,x_2,x_3,x_4) = x_1 \oplus x_2 \oplus x_3 \oplus x_4$ постройте ROBDD при порядке $x_1, x_2, x_3, x_4$. Сколько внутренних вершин в диаграмме?`}
  formulas={[String.raw`f = x_1 \oplus x_2 \oplus x_3 \oplus x_4`, String.raw`x_1 < x_2 < x_3 < x_4`]}
  inputLabel="Число внутренних вершин"
  placeholder="число"
  accepted={["7", "семь"]}
  hint={String.raw`На каждом уровне остаточные функции — либо $x_i \oplus \cdots \oplus x_4$, либо её отрицание. Посчитайте вершины по уровням.`}
  explanation={String.raw`На уровне $x_1$ одна вершина, на каждом из трёх следующих уровней по две: остаточные функции и их отрицания различны и не сливаются. Итого $1 + 2 + 2 + 2 = 7$ внутренних вершин.`}
  applyLabel="Показать диаграмму на стенде"
  onApply={applyChallengeScenario}
/>
