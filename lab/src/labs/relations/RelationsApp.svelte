<script>
  import Formula from "../shared/Formula.svelte";
  import * as Sets from "../../domain/sets";
  import {
    addedPairs,
    composition,
    defaultMatrix,
    graphLayout,
    keysOf,
    pairKey,
    pairsListTex,
    pairsTex,
    propertyWitnesses,
    roundsLabel,
    witnessCountLabel,
  } from "./model";

  const SIZES = ["3", "4", "5", "6"];
  const PROPERTY_LABELS = {
    reflexive: "рефлексивность",
    symmetric: "симметричность",
    transitive: "транзитивность",
    antisymmetric: "антисимметричность",
  };

  let n = $state(4);
  let R = $state.raw(defaultMatrix(4));
  let recent = $state.raw(new Set());
  let stepper = $state.raw(null);
  let delta = $state.raw({ pairs: [], emptyLabel: "добавка", emptyHint: "примените замыкание" });
  let closureStatus = $state.raw({ text: "", kind: "" });
  let selectedWitness = $state("");

  const indices = $derived(Array.from({ length: n }, (_, i) => i));
  const properties = $derived(Sets.relationProperties(R));
  const equivalence = $derived(properties.reflexive && properties.symmetric && properties.transitive);
  const order = $derived(properties.reflexive && properties.antisymmetric && properties.transitive);
  const badges = $derived([
    { label: "рефлексивно", ok: properties.reflexive },
    { label: "симметрично", ok: properties.symmetric },
    { label: "транзитивно", ok: properties.transitive },
    { label: "антисимметрично", ok: properties.antisymmetric },
    { label: "иррефлексивно", ok: properties.irreflexive },
  ]);
  const kind = $derived.by(() => {
    if (equivalence) return { text: "Эквивалентность. Отношение разбивает множество на классы.", kind: "ok" };
    if (order) return { text: "Частичный порядок. Рефлексивно, антисимметрично и транзитивно.", kind: "info" };
    return { text: "Пока не эквивалентность и не порядок. Добавьте нужные пары.", kind: "warn" };
  });
  const classes = $derived(equivalence ? Sets.equivalenceClasses(R) : []);
  const quotientTex = $derived(
    "A/{\\sim} = \\{" + classes.map((cls) => "\\{" + cls.join(",") + "\\}").join(", ") + "\\}",
  );
  const relationTex = $derived("R = " + pairsTex(R));
  const composed = $derived(composition(R));
  const squareTex = $derived("R^2 = " + pairsTex(composed.square));
  const inverseTex = $derived("R^{-1} = " + pairsTex(composed.inverse));
  const witnesses = $derived(propertyWitnesses(R));
  const activeWitness = $derived(witnesses.find((witness) => witness.property === selectedWitness) ?? null);
  const witnessPresent = $derived(activeWitness ? keysOf(activeWitness.present) : new Set());
  const witnessMissing = $derived(activeWitness ? keysOf(activeWitness.missing) : new Set());
  const witnessNodes = $derived.by(() => {
    const nodes = new Set();
    if (!activeWitness) return nodes;
    for (const [a, b] of [...activeWitness.present, ...activeWitness.missing]) {
      nodes.add(a);
      nodes.add(b);
    }
    return nodes;
  });
  const layout = $derived(graphLayout(R, recent, witnessPresent));
  const currentStep = $derived(stepper && stepper.index > 0 ? stepper.steps[stepper.index - 1] : null);
  const stepCountText = $derived(
    stepper === null
      ? ""
      : stepper.index === 0
        ? "исходное отношение"
        : "шаг " + stepper.index + " из " + stepper.steps.length,
  );

  function setClosureStatus(text, kind = "") {
    closureStatus = { text, kind };
  }

  function showDelta(pairs, emptyLabel, emptyHint) {
    delta = { pairs, emptyLabel, emptyHint };
  }

  function resetDelta() {
    recent = new Set();
    showDelta([], "добавка", "примените замыкание");
  }

  function stopStepper() {
    stepper = null;
    recent = new Set();
    selectedWitness = "";
  }

  function selectWitness(property) {
    selectedWitness = selectedWitness === property ? "" : property;
  }

  function syncStepper() {
    if (!stepper) {
      stopStepper();
      return;
    }
    showDelta(
      addedPairs(R, stepper.base),
      "накоплено",
      stepper.index === 0 ? "шаг ещё не сделан" : "новых пар нет",
    );
  }

  function setSize(value) {
    const size = Number(value);
    if (size === n) return;
    n = size;
    R = defaultMatrix(n);
    stopStepper();
    resetDelta();
    setClosureStatus("");
  }

  function sizeKeydown(event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const buttons = Array.from(event.currentTarget.querySelectorAll("button[data-value]"));
    const index = buttons.indexOf(document.activeElement);
    if (index < 0) return;
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + step + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[next].focus();
    setSize(buttons[next].dataset.value ?? String(n));
  }

  function toggle(i, j) {
    stopStepper();
    resetDelta();
    setClosureStatus("");
    const next = Sets.copyMatrix(R);
    next[i][j] = !next[i][j];
    R = next;
  }

  function applyClosure(kindName) {
    stopStepper();
    const before = keysOf(Sets.relationPairs(R));
    const messages = {
      reflexive: "Применено рефлексивное замыкание.",
      symmetric: "Применено симметричное замыкание.",
      transitive: "Применено транзитивное замыкание.",
      equivalence: "Применено замыкание до эквивалентности.",
    };
    let next = R;
    if (kindName === "reflexive") next = Sets.reflexiveClosure(R);
    else if (kindName === "symmetric") next = Sets.symmetricClosure(R);
    else if (kindName === "transitive") next = Sets.transitiveClosure(R);
    else if (kindName === "equivalence") {
      next = Sets.transitiveClosure(Sets.symmetricClosure(Sets.reflexiveClosure(R)));
    }
    R = next;
    const added = Sets.relationPairs(R).filter(([a, b]) => !before.has(pairKey(a, b)));
    recent = keysOf(added);
    setClosureStatus(messages[kindName] ?? "Замыкание применено.", "ok");
    showDelta(added, "уже замкнуто", "Новых пар не появилось.");
  }

  function startStepper() {
    const result = Sets.transitiveClosureSteps(R);
    stopStepper();
    if (!result.steps.length) {
      setClosureStatus("Транзитивное замыкание уже достигнуто.", "ok");
      showDelta([], "уже замкнуто", "Новых пар не появилось.");
      return;
    }
    stepper = { base: Sets.copyMatrix(R), steps: result.steps, index: 0 };
    syncStepper();
    setClosureStatus("Пошаговый режим: " + roundsLabel(result.steps.length) + ".", "info");
  }

  function stepForward() {
    if (!stepper || stepper.index >= stepper.steps.length) return;
    selectedWitness = "";
    const step = stepper.steps[stepper.index];
    R = Sets.copyMatrix(step.matrix);
    const index = stepper.index + 1;
    stepper = { ...stepper, index };
    recent = keysOf(step.added);
    syncStepper();
    setClosureStatus("Шаг " + index + " из " + stepper.steps.length + ".", "info");
  }

  function stepBack() {
    if (!stepper || stepper.index === 0) return;
    selectedWitness = "";
    const index = stepper.index - 1;
    R = index === 0 ? Sets.copyMatrix(stepper.base) : Sets.copyMatrix(stepper.steps[index - 1].matrix);
    recent = index === 0 ? new Set() : keysOf(stepper.steps[index - 1].added);
    stepper = { ...stepper, index };
    syncStepper();
    setClosureStatus(
      index === 0 ? "Вернулись к исходному отношению." : "Шаг " + index + " из " + stepper.steps.length + ".",
      "info",
    );
  }

  function finishStepper() {
    if (!stepper) return;
    selectedWitness = "";
    const steps = stepper.steps;
    const base = stepper.base;
    R = Sets.copyMatrix(steps[steps.length - 1].matrix);
    stepper = { ...stepper, index: steps.length };
    recent = keysOf(addedPairs(R, base));
    syncStepper();
    setClosureStatus("Замыкание достигнуто за " + roundsLabel(steps.length) + ".", "ok");
  }

  function exitStepper() {
    if (!stepper) return;
    stopStepper();
    setClosureStatus("Пошаговый режим закрыт. Текущее R сохранено.", "info");
  }

  function setBlocks() {
    stopStepper();
    resetDelta();
    R = defaultMatrix(n);
    setClosureStatus("Поставлены блоки эквивалентности.", "ok");
  }

  function clearMatrix() {
    stopStepper();
    resetDelta();
    R = Array.from({ length: n }, () => new Array(n).fill(false));
    setClosureStatus("Матрица очищена.", "warn");
  }

  function randomMatrix() {
    stopStepper();
    resetDelta();
    R = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.random() < 0.35));
    setClosureStatus("Случайное отношение.", "ok");
  }

  function applySquare() {
    stopStepper();
    resetDelta();
    const { square } = composition(R);
    R = square;
    setClosureStatus("R заменено на R².", "ok");
  }

  function applyInverse() {
    stopStepper();
    resetDelta();
    const { inverse } = composition(R);
    R = inverse;
    setClosureStatus("R заменено на R⁻¹.", "ok");
  }
</script>

<section class="rel-stage">
  <div class="rel-toolbar">
    <div class="field">
      <span class="field-label">Элементов</span>
      <div class="segmented" id="size" role="group" aria-label="Число элементов" onkeydown={sizeKeydown}>
        {#each SIZES as size}
          <button
            type="button"
            data-value={size}
            class:active={String(n) === size}
            aria-pressed={String(n) === size}
            onclick={() => setSize(size)}
          >{size}</button>
        {/each}
      </div>
    </div>
    <div class="rel-actions">
      <button id="blocks" type="button" onclick={setBlocks}>Блоки эквивалентности</button>
      <button id="random" type="button" onclick={randomMatrix}>Случайно</button>
      <button id="clear" type="button" onclick={clearMatrix}>Очистить</button>
    </div>
    <div class="rel-pairs" id="relation-pairs" aria-live="polite"><Formula tex={relationTex} /></div>
  </div>

  <div class="rel-workbench">
    <article class="rel-panel rel-editor">
      <header class="rel-panel-head">
        <div>
          <span class="panel-kicker">01 / Матрица</span>
          <h2>Отношение R</h2>
        </div>
        <span class="rel-hint">строка → столбец</span>
      </header>
      <p class="hint">Клетка (i, j) означает пару (i, j). Нажатие переключает пару.</p>
      <div class="rel-matrix" id="matrix">
        <table class="bit-matrix">
          <thead>
            <tr>
              <th></th>
              {#each indices as j}
                <th>{j + 1}</th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each indices as i}
              <tr>
                <th>{i + 1}</th>
                {#each indices as j}
                  <td class={i === j ? "diag" : ""}>
                    <button
                      type="button"
                      class:on={R[i][j]}
                      class:added={recent.has(pairKey(i + 1, j + 1))}
                      class:witness={witnessPresent.has(pairKey(i + 1, j + 1))}
                      class:missing={witnessMissing.has(pairKey(i + 1, j + 1))}
                      aria-label={`пара (${i + 1},${j + 1})`}
                      aria-pressed={R[i][j]}
                      data-focus-key={`rel-${i}-${j}`}
                      onclick={() => toggle(i, j)}
                    >{R[i][j] ? "1" : "0"}</button>
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <div class="rel-closure">
        <div class="rel-closure-head">
          <span class="panel-kicker">02 / Замыкания</span>
          <span class="rel-hint">минимальная добавка</span>
        </div>
        <div class="rel-closure-actions">
          <button type="button" data-closure="reflexive" onclick={() => applyClosure("reflexive")}>рефлексивное</button>
          <button type="button" data-closure="symmetric" onclick={() => applyClosure("symmetric")}>симметричное</button>
          <button type="button" data-closure="transitive" onclick={() => applyClosure("transitive")}>транзитивное</button>
          <button type="button" data-closure="equivalence" onclick={() => applyClosure("equivalence")}>до эквивалентности</button>
          <button type="button" class="rel-wide" id="transitive-steps" onclick={startStepper}>транзитивное по шагам</button>
        </div>
        <div class={`status${closureStatus.kind ? " " + closureStatus.kind : ""}`} id="closure-status" role="status" aria-live="polite" aria-atomic="true">{closureStatus.text}</div>
        <div class="rel-delta" id="closure-delta">
          {#if delta.pairs.length}
            <span class="rel-delta-label">добавлено</span>
            <div class="formula-box"><Formula tex={pairsListTex(delta.pairs)} /></div>
          {:else}
            <span class="rel-delta-label">{delta.emptyLabel}</span>
            <span class="hint">{delta.emptyHint}</span>
          {/if}
        </div>
        <div class="rel-stepper" id="closure-stepper" hidden={stepper === null}>
          <div class="rel-stepper-head">
            <span class="rel-step-count" id="step-count">{stepCountText}</span>
            <div class="rel-step-actions">
              <button
                id="step-prev"
                type="button"
                aria-label="Предыдущий шаг"
                disabled={!stepper || stepper.index === 0}
                onclick={stepBack}
              >←</button>
              <button
                id="step-next"
                type="button"
                aria-label="Следующий шаг"
                disabled={!stepper || stepper.index >= stepper.steps.length}
                onclick={stepForward}
              >→</button>
              <button
                id="step-end"
                type="button"
                disabled={!stepper || stepper.index >= stepper.steps.length}
                onclick={finishStepper}
              >в конец</button>
              <button id="step-exit" type="button" onclick={exitStepper}>выйти</button>
            </div>
          </div>
          <div class="rel-step-progress" id="step-progress" aria-hidden="true">
            {#if stepper}
              {#each stepper.steps as _step, index}
                <i class:done={index < stepper.index}></i>
              {/each}
            {/if}
          </div>
          <div class="rel-step-body" id="step-body" aria-live="polite">
            {#if stepper}
              {#if stepper.index === 0}
                <p class="hint">Исходное отношение. Каждый раунд добавляет все пары, замыкающие пути длины два.</p>
              {:else if currentStep}
                <div class="rel-step-added">
                  <span class="rel-step-label">добавлено</span>
                  <div class="formula-box"><Formula tex={pairsListTex(currentStep.added)} /></div>
                </div>
                <div class="rel-step-witnesses">
                  {#each currentStep.witnesses.slice(0, 8) as witness}
                    <div class="rel-step-witness">
                      <span class="rel-step-pair">({witness.pair[0]},{witness.pair[1]})</span>
                      <span class="rel-step-why">{witness.pair[0]} → {witness.via} → {witness.pair[1]}</span>
                    </div>
                  {/each}
                  {#if currentStep.witnesses.length > 8}
                    <p class="hint">Ещё {currentStep.witnesses.length - 8} пар на этом шаге.</p>
                  {/if}
                </div>
                {#if stepper.index === stepper.steps.length}
                  <p class="hint">Замыкание достигнуто.</p>
                {/if}
              {/if}
            {/if}
          </div>
        </div>
      </div>
    </article>

    <article class="rel-panel rel-graph-panel">
      <header class="rel-panel-head">
        <div>
          <span class="panel-kicker">03 / Граф</span>
          <h2>Ориентированный граф</h2>
        </div>
        <span class="rel-hint">петли и парные дуги</span>
      </header>
      <div class="graph-wrap rel-graph" id="graph">
        <svg viewBox="0 0 520 470" role="img" aria-label="Граф отношения">
          <defs>
            <marker
              id="rel-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" class="rel-arrow-head" />
            </marker>
          </defs>
          {#each layout.edges as edge}
            {#if edge.kind === "path"}
              <path d={edge.d} fill="none" class={edge.cls} marker-end="url(#rel-arrow)" />
            {:else}
              <line x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} class={edge.cls} marker-end="url(#rel-arrow)" />
            {/if}
          {/each}
          {#each layout.nodes as point, index}
            <circle
              cx={point.x}
              cy={point.y}
              r="24"
              class="rel-node"
              class:witness={witnessNodes.has(index + 1)}
            />
            <text x={point.x} y={point.y + 5} text-anchor="middle" class="rel-node-label">{index + 1}</text>
          {/each}
        </svg>
      </div>
      <div class="rel-legend">
        <span><i class="lg-node"></i>элемент</span>
        <span><i class="lg-edge"></i>пара</span>
        <span><i class="lg-loop"></i>петля</span>
      </div>
      <p class="hint">Две встречные дуги означают пару в обе стороны. Петля — рефлексивную пару.</p>
    </article>
  </div>
</section>

<section class="rel-readout">
  <article class="rel-read rel-kind">
    <header class="rel-panel-head">
      <div>
        <span class="panel-kicker">04 / Диагноз</span>
        <h2>Какое это отношение</h2>
      </div>
    </header>
    <div class="rel-badges" id="properties">
      {#each badges as badge}
        <span class={`pill ${badge.ok ? "ok" : "no"}`}>{badge.label + (badge.ok ? " ✓" : " ✗")}</span>
      {/each}
    </div>
    <div class={`status ${kind.kind}`} id="kind" role="status" aria-live="polite" aria-atomic="true">{kind.text}</div>
    <div class="rel-witnesses" id="witnesses">
      {#if witnesses.length}
        <div class="rel-witnesses-head">
          <span class="panel-kicker">Контрпримеры</span>
          <span class="rel-hint">клик подсвечивает</span>
        </div>
        {#each witnesses as witness (witness.property)}
          {@const active = activeWitness?.property === witness.property}
          <button
            type="button"
            class={`rel-witness${active ? " is-active" : ""}`}
            data-witness={witness.property}
            aria-pressed={active}
            onclick={() => selectWitness(witness.property)}
          >
            <span class="rel-witness-head">
              <span class="rel-witness-prop">{PROPERTY_LABELS[witness.property]}</span>
              <span class="rel-witness-count">{witnessCountLabel(witness.count)}</span>
            </span>
            <span class="rel-witness-text">{witness.text}</span>
          </button>
        {/each}
        <p class="hint rel-witness-hint">
          Клик по карточке подсвечивает пары в матрице и графе. Пунктир отмечает отсутствующую пару.
        </p>
      {:else}
        <p class="hint">
          Все четыре свойства выполнены: рефлексивность, симметричность, транзитивность и антисимметричность.
        </p>
      {/if}
    </div>
  </article>

  <article class="rel-read rel-classes">
    <header class="rel-panel-head">
      <div>
        <span class="panel-kicker">05 / Классы</span>
        <h2>Эквивалентность</h2>
      </div>
    </header>
    <div class="rel-classes-body" id="classes">
      {#if !equivalence}
        <p class="hint">Классы появятся, когда отношение станет рефлексивным, симметричным и транзитивным.</p>
      {:else}
        {#each classes as cls}
          <span class="pill info" style="margin:0 4px 6px 0">{`{${cls.join(", ")}}`}</span>
        {/each}
        <div class="formula-box" style="margin-top:8px"><Formula tex={quotientTex} /></div>
      {/if}
    </div>
  </article>

  <article class="rel-read rel-compose">
    <header class="rel-panel-head">
      <div>
        <span class="panel-kicker">06 / Операции</span>
        <h2>Композиция и обратное</h2>
      </div>
    </header>
    <div class="rel-operation">
      <span class="rel-op-label">R²</span>
      <div class="formula-box" id="square"><Formula tex={squareTex} /></div>
      <button id="apply-square" type="button" onclick={applySquare}>R ← R²</button>
    </div>
    <div class="rel-operation">
      <span class="rel-op-label">R⁻¹</span>
      <div class="formula-box" id="inverse"><Formula tex={inverseTex} /></div>
      <button id="apply-inverse" type="button" onclick={applyInverse}>R ← R⁻¹</button>
    </div>
    <p class="hint">R² это один шаг композиции R∘R. Обратное отношение получается транспонированием.</p>
  </article>
</section>
