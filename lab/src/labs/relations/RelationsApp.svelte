<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import GraphEditor from "../shared/GraphEditor.svelte";
  import * as Sets from "../../domain/sets";
  import {
    addedPairs,
    blocksMatrix,
    compose,
    composeWitnesses,
    composition,
    defaultMatrix,
    defaultSecondMatrix,
    graphLayout,
    keysOf,
    matricesEqual,
    pairKey,
    pairsListTex,
    pairsTex,
    propertyWitnesses,
    roundsLabel,
    transitivityCheck,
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
  let S = $state.raw(defaultSecondMatrix(4));
  let recent = $state.raw(new Set());
  let stepper = $state.raw(null);
  let delta = $state.raw({ pairs: [], emptyLabel: "добавка", emptyHint: "примените замыкание" });
  let closureStatus = $state.raw({ text: "", kind: "" });
  let selectedWitness = $state("");
  let compositionCell = $state.raw(null);
  let composeStatus = $state("");
  let rPositions = $state.raw({});
  let sPositions = $state.raw({});

  function updatePositions(next) {
    const positions = {};
    for (const node of next) positions[String(node.id)] = { x: node.x, y: node.y };
    return positions;
  }

  const EMPTY_KEYS = new Set();
  const NO_COMPOSITION = {
    active: false,
    product: "",
    row: 0,
    col: 0,
    intermediates: [],
    rPairs: [],
    sPairs: [],
    rRows: EMPTY_KEYS,
    rCols: EMPTY_KEYS,
    sRows: EMPTY_KEYS,
    sCols: EMPTY_KEYS,
    rPairKeys: EMPTY_KEYS,
    sPairKeys: EMPTY_KEYS,
    nodes: EMPTY_KEYS,
  };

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
  const sRelationTex = $derived("S = " + pairsTex(S));
  const composed = $derived(composition(R));
  const squareTex = $derived("R^2 = " + pairsTex(composed.square));
  const inverseTex = $derived("R^{-1} = " + pairsTex(composed.inverse));
  const productSR = $derived(compose(S, R));
  const productRS = $derived(compose(R, S));
  const productSRTex = $derived("S\\circ R = " + pairsTex(productSR));
  const productRSTex = $derived("R\\circ S = " + pairsTex(productRS));
  const commutative = $derived(matricesEqual(productSR, productRS));
  const commutativityText = $derived(
    commutative
      ? "Для текущих R и S произведения совпадают: S∘R = R∘S."
      : "Для текущих R и S произведения различаются: S∘R ≠ R∘S — порядок важен.",
  );
  const transitivity = $derived(transitivityCheck(R, composed.square));
  const transitivityText = $derived(
    transitivity.holds
      ? "R² ⊆ R — отношение R транзитивно."
      : "R² ⊄ R: пары " +
          transitivity.missing.map(([a, b]) => `(${a},${b})`).join(", ") +
          " есть в R², но отсутствуют в R.",
  );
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
  const compositionHighlight = $derived.by(() => {
    if (!compositionCell) return NO_COMPOSITION;
    const { product, row, col } = compositionCell;
    const outer = product === "sr" ? S : R;
    const inner = product === "sr" ? R : S;
    const intermediates = composeWitnesses(outer, inner, row, col);
    const rPairs = [];
    const sPairs = [];
    if (product === "sr") {
      for (const k of intermediates) {
        rPairs.push([row, k]);
        sPairs.push([k, col]);
      }
    } else {
      for (const k of intermediates) {
        sPairs.push([row, k]);
        rPairs.push([k, col]);
      }
    }
    return {
      active: true,
      product,
      row,
      col,
      intermediates,
      rPairs,
      sPairs,
      rRows: new Set(product === "sr" ? [row] : intermediates),
      rCols: new Set(product === "sr" ? intermediates : [col]),
      sRows: new Set(product === "sr" ? intermediates : [row]),
      sCols: new Set(product === "sr" ? [col] : intermediates),
      rPairKeys: keysOf(rPairs),
      sPairKeys: keysOf(sPairs),
      nodes: new Set([row, col, ...intermediates]),
    };
  });
  const compositionLabel = $derived(compositionHighlight.product === "rs" ? "R∘S" : "S∘R");
  const compositionFirst = $derived(compositionHighlight.product === "rs" ? "S" : "R");
  const compositionSecond = $derived(compositionHighlight.product === "rs" ? "R" : "S");
  const composeStatusText = $derived(composeStatus || "R ещё не менялось композицией.");
  const rGraphLayout = $derived(
    graphLayout(
      R,
      recent,
      compositionHighlight.active ? compositionHighlight.rPairKeys : witnessPresent,
      compositionHighlight.active ? "compose" : "witness",
    ),
  );
  const sGraphLayout = $derived(graphLayout(S, EMPTY_KEYS, compositionHighlight.sPairKeys, "compose"));
  const rGraphNodes = $derived(
    rGraphLayout.nodes.map((point, index) => ({
      id: String(index),
      x: rPositions[String(index)]?.x ?? point.x,
      y: rPositions[String(index)]?.y ?? point.y,
      label: String(index + 1),
      circleClass: "rel-node",
      className: compositionHighlight.active
        ? compositionHighlight.nodes.has(index + 1)
          ? "compose"
          : ""
        : witnessNodes.has(index + 1)
          ? "witness"
          : "",
    })),
  );
  const sGraphNodes = $derived(
    sGraphLayout.nodes.map((point, index) => ({
      id: String(index),
      x: sPositions[String(index)]?.x ?? point.x,
      y: sPositions[String(index)]?.y ?? point.y,
      label: String(index + 1),
      circleClass: "rel-node",
      className: compositionHighlight.active && compositionHighlight.nodes.has(index + 1) ? "compose" : "",
    })),
  );
  function graphEdges(matrix, recentSet, highlightSet, highlightClass) {
    const result = [];
    for (let i = 0; i < matrix.length; i++) {
      for (let j = 0; j < matrix.length; j++) {
        if (!matrix[i][j]) continue;
        const key = pairKey(i + 1, j + 1);
        const classes = [];
        if (i === j) classes.push("rel-loop");
        if (recentSet.has(key)) classes.push("added");
        if (highlightSet.has(key)) classes.push(highlightClass);
        result.push({
          id: `${i}-${j}`,
          from: String(i),
          to: String(j),
          className: classes.join(" "),
          arrowClass: "rel-arrow-head",
        });
      }
    }
    return result;
  }
  const rGraphEdges = $derived(
    graphEdges(
      R,
      recent,
      compositionHighlight.active ? compositionHighlight.rPairKeys : witnessPresent,
      compositionHighlight.active ? "compose" : "witness",
    ),
  );
  const sGraphEdges = $derived(graphEdges(S, EMPTY_KEYS, compositionHighlight.sPairKeys, "compose"));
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
    if (selectedWitness) compositionCell = null;
  }

  function selectCompositionCell(product, row, col) {
    const current = compositionCell;
    if (current && current.product === product && current.row === row && current.col === col) {
      compositionCell = null;
      return;
    }
    selectedWitness = "";
    compositionCell = { product, row, col };
  }

  function clearCompositionCell() {
    compositionCell = null;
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
    S = defaultSecondMatrix(n);
    stopStepper();
    resetDelta();
    compositionCell = null;
    composeStatus = "";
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
    composeStatus = "";
    setClosureStatus("");
    const next = Sets.copyMatrix(R);
    next[i][j] = !next[i][j];
    R = next;
  }

  function toggleS(i, j) {
    const next = Sets.copyMatrix(S);
    next[i][j] = !next[i][j];
    S = next;
  }

  function applyClosure(kindName) {
    stopStepper();
    compositionCell = null;
    composeStatus = "";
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

  function applyChallengeScenario() {
    stopStepper();
    resetDelta();
    compositionCell = null;
    composeStatus = "";
    n = 3;
    R = defaultMatrix(3);
    S = defaultSecondMatrix(3);
    applyClosure("transitive");
  }

  function startStepper() {
    const result = Sets.transitiveClosureSteps(R);
    stopStepper();
    compositionCell = null;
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
    compositionCell = null;
    composeStatus = "";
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
    compositionCell = null;
    composeStatus = "";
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
    compositionCell = null;
    composeStatus = "";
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
    compositionCell = null;
    composeStatus = "";
    R = blocksMatrix(n);
    setClosureStatus("Поставлены блоки эквивалентности.", "ok");
  }

  function clearMatrix() {
    stopStepper();
    resetDelta();
    compositionCell = null;
    composeStatus = "";
    R = Array.from({ length: n }, () => new Array(n).fill(false));
    setClosureStatus("Матрица очищена.", "warn");
  }

  function randomMatrix() {
    stopStepper();
    resetDelta();
    compositionCell = null;
    composeStatus = "";
    R = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.random() < 0.35));
    setClosureStatus("Случайное отношение.", "ok");
  }

  function applySquare() {
    stopStepper();
    resetDelta();
    compositionCell = null;
    composeStatus = "";
    const { square } = composition(R);
    R = square;
    setClosureStatus("R заменено на R².", "ok");
  }

  function applyInverse() {
    stopStepper();
    resetDelta();
    compositionCell = null;
    composeStatus = "";
    const { inverse } = composition(R);
    R = inverse;
    setClosureStatus("R заменено на R⁻¹.", "ok");
  }

  function applyComposition(product) {
    stopStepper();
    resetDelta();
    compositionCell = null;
    R = Sets.copyMatrix(product === "sr" ? productSR : productRS);
    const message = product === "sr" ? "R заменено на S∘R." : "R заменено на R∘S.";
    composeStatus = message;
    setClosureStatus(message, "ok");
  }
</script>

<section class="rel-stage">
  <div class="rel-toolbar">
    <div class="field">
      <span class="field-label">Элементов</span>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions (стрелки переключают настоящие кнопки внутри радиогруппы) -->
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
          <span class="panel-kicker">01 / Матрицы</span>
          <h2>Отношения R и S</h2>
        </div>
        <span class="rel-hint">строка → столбец</span>
      </header>
      <p class="hint">
        Клетка (i, j) означает пару (i, j). R и S заданы на одном множестве; нажатие переключает пару.
      </p>
      <div class="rel-matrix-pair">
        <div class="rel-matrix-block">
          <div class="rel-matrix-head">
            <span class="rel-op-label">R</span>
            <span class="rel-hint">первое отношение</span>
          </div>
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
                          class:hl-row={compositionHighlight.rRows.has(i + 1)}
                          class:hl-col={compositionHighlight.rCols.has(j + 1)}
                          class:hl-cell={compositionHighlight.rRows.has(i + 1) && compositionHighlight.rCols.has(j + 1)}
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
        </div>
        <div class="rel-matrix-block">
          <div class="rel-matrix-head">
            <span class="rel-op-label">S</span>
            <span class="rel-hint">второе отношение</span>
          </div>
          <div class="rel-matrix rel-matrix-compact" id="matrix-s">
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
                          class:on={S[i][j]}
                          class:hl-row={compositionHighlight.sRows.has(i + 1)}
                          class:hl-col={compositionHighlight.sCols.has(j + 1)}
                          class:hl-cell={compositionHighlight.sRows.has(i + 1) && compositionHighlight.sCols.has(j + 1)}
                          aria-label={`пара S (${i + 1},${j + 1})`}
                          aria-pressed={S[i][j]}
                          data-focus-key={`rel-s-${i}-${j}`}
                          onclick={() => toggleS(i, j)}
                        >{S[i][j] ? "1" : "0"}</button>
                      </td>
                    {/each}
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <div class="rel-pairs-inline" id="relation-s-pairs" aria-live="polite"><Formula tex={sRelationTex} /></div>
        </div>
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
              ><span class="ui-arrow-text" aria-hidden="true">←</span></button>
              <button
                id="step-next"
                type="button"
                aria-label="Следующий шаг"
                disabled={!stepper || stepper.index >= stepper.steps.length}
                onclick={stepForward}
              ><span class="ui-arrow-text" aria-hidden="true">→</span></button>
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
          <span class="panel-kicker">03 / Графы</span>
          <h2>Графы R и S</h2>
        </div>
        <span class="rel-hint">петли и парные дуги</span>
      </header>
      <div class="rel-graph-block">
        <div class="rel-graph-head">
          <span class="rel-op-label">R</span>
          <span class="rel-hint">первое отношение</span>
        </div>
        <div class="graph-wrap rel-graph" id="graph">
          <GraphEditor
            nodes={rGraphNodes}
            edges={rGraphEdges}
            width={520}
            height={470}
            nodeRadius={24}
            labelClass="rel-node-label"
            edgeClass="rel-edge"
            arrowClass="rel-arrow-head"
            edgePadding={4}
            bendResetKey={`${n}`}
            layoutEnabled={true}
            allowAddNodes={false}
            allowConnect={false}
            draggable={true}
            svgAriaLabel="Граф отношения R"
            onNodesChange={(next) => {
              rPositions = updatePositions(next);
            }}
          />
        </div>
      </div>
      <div class="rel-graph-block">
        <div class="rel-graph-head">
          <span class="rel-op-label">S</span>
          <span class="rel-hint">второе отношение</span>
        </div>
        <div class="graph-wrap rel-graph" id="graph-s">
          <GraphEditor
            nodes={sGraphNodes}
            edges={sGraphEdges}
            width={520}
            height={470}
            nodeRadius={24}
            labelClass="rel-node-label"
            edgeClass="rel-edge"
            arrowClass="rel-arrow-head"
            edgePadding={4}
            bendResetKey={`${n}`}
            layoutEnabled={true}
            allowAddNodes={false}
            allowConnect={false}
            draggable={true}
            svgAriaLabel="Граф отношения S"
            onNodesChange={(next) => {
              sPositions = updatePositions(next);
            }}
          />
        </div>
      </div>
      <div class="rel-legend">
        <span><i class="lg-node"></i>элемент</span>
        <span><i class="lg-edge"></i>пара</span>
        <span><i class="lg-loop"></i>петля</span>
        <span><i class="lg-compose"></i>путь композиции</span>
      </div>
      <p class="hint">Две встречные дуги означают пару в обе стороны. Петля — рефлексивную пару. Свидетель композиции подсвечивает дуги в обоих графах.</p>
    </article>
  </div>
</section>

<section class="rel-compose-stage" aria-labelledby="compose-heading">
  <article class="rel-panel rel-compose-panel">
    <header class="rel-panel-head">
      <div>
        <span class="panel-kicker">Композиция</span>
        <h2 id="compose-heading">Булевы произведения S∘R и R∘S</h2>
      </div>
      <span class="rel-hint">клик по клетке — все k</span>
    </header>
    <p class="hint">
      (S∘R)(i, j) истинно, если найдётся k с R(i, k) и S(k, j). Порядок как у функций: сначала срабатывает R,
      затем S. В матрицах это булево произведение: клетка (i, j) — OR по k от R(i, k) ∧ S(k, j).
    </p>
    <div class="rel-compose-grid">
      <div class="rel-compose-product">
        <div class="rel-compose-product-head">
          <span class="rel-op-label">S∘R</span>
          <span class="rel-hint">сначала R, затем S</span>
        </div>
        <div class="rel-matrix rel-matrix-compact rel-product-matrix" id="product-sr">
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
                    {@const selected = compositionCell !== null && compositionCell.product === "sr" && compositionCell.row === i + 1 && compositionCell.col === j + 1}
                    <td class={i === j ? "diag" : ""}>
                      <button
                        type="button"
                        class:on={productSR[i][j]}
                        class:is-selected={selected}
                        aria-label={`S∘R (${i + 1},${j + 1})`}
                        aria-pressed={selected}
                        onclick={() => selectCompositionCell("sr", i + 1, j + 1)}
                      >{productSR[i][j] ? "1" : "0"}</button>
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <div class="rel-pairs-inline" id="compose-sr-pairs"><Formula tex={productSRTex} /></div>
        <button id="apply-sr" class="rel-compose-apply" type="button" onclick={() => applyComposition("sr")}>R ← S∘R</button>
      </div>
      <div class="rel-compose-product">
        <div class="rel-compose-product-head">
          <span class="rel-op-label">R∘S</span>
          <span class="rel-hint">сначала S, затем R</span>
        </div>
        <div class="rel-matrix rel-matrix-compact rel-product-matrix" id="product-rs">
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
                    {@const selected = compositionCell !== null && compositionCell.product === "rs" && compositionCell.row === i + 1 && compositionCell.col === j + 1}
                    <td class={i === j ? "diag" : ""}>
                      <button
                        type="button"
                        class:on={productRS[i][j]}
                        class:is-selected={selected}
                        aria-label={`R∘S (${i + 1},${j + 1})`}
                        aria-pressed={selected}
                        onclick={() => selectCompositionCell("rs", i + 1, j + 1)}
                      >{productRS[i][j] ? "1" : "0"}</button>
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <div class="rel-pairs-inline" id="compose-rs-pairs"><Formula tex={productRSTex} /></div>
        <button id="apply-rs" class="rel-compose-apply" type="button" onclick={() => applyComposition("rs")}>R ← R∘S</button>
      </div>
      <div class="rel-compose-detail">
        <div class="rel-compose-detail-head">
          <span class="panel-kicker">Свидетель клетки</span>
          {#if compositionHighlight.active}
            <button type="button" id="compose-clear" onclick={clearCompositionCell}>снять</button>
          {/if}
        </div>
        <div id="compose-witness" aria-live="polite">
          {#if !compositionHighlight.active}
            <p class="hint">
              Нажмите клетку в S∘R или R∘S. Для клетки (i, j) покажем все промежуточные k с R(i, k) и S(k, j)
              (для R∘S — S(i, k) и R(k, j)) и подсветим строки, столбцы, клетки и рёбра графов.
            </p>
          {:else}
            <div class="rel-compose-pick">
              <span class="rel-compose-cell">{compositionLabel} ({compositionHighlight.row},{compositionHighlight.col}) = {compositionHighlight.intermediates.length ? "1" : "0"}</span>
              <span class="rel-witness-count">
                {compositionHighlight.intermediates.length ? "k: " + compositionHighlight.intermediates.join(", ") : "k нет"}
              </span>
            </div>
            {#if compositionHighlight.intermediates.length}
              <div class="rel-compose-witnesses">
                {#each compositionHighlight.intermediates as k}
                  <div class="rel-compose-witness-row">
                    <span class="rel-step-pair">k = {k}</span>
                    <span class="rel-step-why">
                      {compositionFirst}({compositionHighlight.row},{k}) и {compositionSecond}({k},{compositionHighlight.col})
                    </span>
                  </div>
                {/each}
              </div>
              <p class="hint">
                Выделены строка и столбец, клетки-свидетели в R и S и соответствующие дуги в графах.
              </p>
            {:else}
              <p class="hint">
                Ни одно k не даёт одновременно {compositionFirst}({compositionHighlight.row},k) и
                {compositionSecond}(k,{compositionHighlight.col}). Строка {compositionHighlight.row} и столбец
                {compositionHighlight.col} подсвечены, но общих клеток-свидетелей нет.
              </p>
            {/if}
          {/if}
        </div>
        <div class={`status${composeStatus ? " ok" : ""}`} id="compose-status" role="status" aria-live="polite" aria-atomic="true">{composeStatusText}</div>
      </div>
    </div>
    <div class="rel-compose-checks">
      <div class="rel-compose-check">
        <div class="rel-compose-check-head">
          <span class="panel-kicker">Критерий транзитивности</span>
          <span class="rel-hint">R∘R ⊆ R</span>
        </div>
        <div class="formula-box"><Formula tex={"R^2 \\subseteq R"} /></div>
        <div class={`status ${transitivity.holds ? "ok" : "warn"}`} id="transitivity-check" role="status" aria-live="polite">{transitivityText}</div>
      </div>
      <div class="rel-compose-check">
        <div class="rel-compose-check-head">
          <span class="panel-kicker">Ассоциативность и порядок</span>
          <span class="rel-hint">скобки и перестановка</span>
        </div>
        <p class="rel-compose-note">
          <Formula tex={"(T \\circ S) \\circ R = T \\circ (S \\circ R)"} /> — композиция ассоциативна, скобки можно
          не расставлять. Но <Formula tex={"S \\circ R \\ne R \\circ S"} />: порядок в общем случае не коммутирует.
        </p>
        <p class="hint" id="commutativity-status">{commutativityText}</p>
      </div>
    </div>
  </article>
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

<ChallengeCard
  title="Транзитивное замыкание цепи"
  prompt={String.raw`На множестве $A = \{1, 2, 3\}$ задано отношение $R = \{(1, 2), (2, 3)\}$. Сколько пар содержит его транзитивное замыкание $R^+$?`}
  formulas={[String.raw`A = \{1, 2, 3\}`, String.raw`R = \{(1, 2), (2, 3)\}`]}
  inputLabel="Число пар в $R^+$"
  placeholder="число"
  accepted={["3", "три"]}
  hint={String.raw`Если $(a,b) \in R$ и $(b,c) \in R$, транзитивность требует добавить $(a,c)$.`}
  explanation={String.raw`Из $(1,2)$ и $(2,3)$ транзитивность добавляет $(1,3)$. Получаем $R^+ = \{(1,2),(2,3),(1,3)\}$, всего 3 пары.`}
  applyLabel="Показать замыкание на стенде"
  onApply={applyChallengeScenario}
/>
