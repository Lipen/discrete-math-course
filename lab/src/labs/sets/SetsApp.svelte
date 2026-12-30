<script lang="ts">
  import type { MathwrightFormulaSpan, MathwrightSourceRegion } from "../../core/formula-sync";
  import type { FormulaCopyMode } from "../../core/math";
  import { patternDescription, patternTex } from "../../domain/setexpr";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import FormulaInspector from "../shared/FormulaInspector.svelte";
  import {
    applyMaskOperation,
    buildModelPreset,
    cartesianReport,
    CASES,
    checkExpressions,
    comparePairs,
    encodeSetMask,
    explainMembership,
    formatSetTex,
    INITIAL_LEFT,
    INITIAL_RIGHT,
    inspectModel,
    MODEL_PRESETS,
    modelSet,
    pairEqual,
    partitionModel,
    patternOf,
    powerSetReport,
    toggleModelBit,
    type CheckResult,
    type ConcreteModel,
    type MaskOperationId,
    type ModelBit,
    type ModelElement,
    type ModelPresetId,
    type ModelRegion,
    type OrderedPair,
    type Row,
    type SetCase,
  } from "./model";

  const POSITIONS: Record<string, { x: number; y: number }> = {
    "000": { x: 90, y: 250 },
    "100": { x: 160, y: 190 },
    "010": { x: 260, y: 270 },
    "110": { x: 330, y: 210 },
    "001": { x: 90, y: 100 },
    "101": { x: 160, y: 40 },
    "011": { x: 260, y: 120 },
    "111": { x: 330, y: 60 },
  };

  const CUBE_EDGES: Array<[string, string]> = [
    ["000", "100"],
    ["000", "010"],
    ["000", "001"],
    ["100", "110"],
    ["100", "101"],
    ["010", "110"],
    ["010", "011"],
    ["001", "101"],
    ["001", "011"],
    ["110", "111"],
    ["101", "111"],
    ["011", "111"],
  ];

  const VENN_POSITIONS: Record<string, { x: number; y: number }> = {
    "100": { x: 65, y: 105 },
    "010": { x: 295, y: 105 },
    "001": { x: 180, y: 252 },
    "110": { x: 180, y: 62 },
    "101": { x: 118, y: 178 },
    "011": { x: 242, y: 178 },
    "111": { x: 180, y: 137 },
    "000": { x: 318, y: 262 },
  };

  const BITS: Array<{ bit: ModelBit; name: "A" | "B" | "C" }> = [
    { bit: "a", name: "A" },
    { bit: "b", name: "B" },
    { bit: "c", name: "C" },
  ];

  const MASK_OPERATIONS: Array<{ id: MaskOperationId; label: string; title: string }> = [
    { id: "union", label: "A ∪ B", title: "Объединение: побитовое OR" },
    { id: "inter", label: "A ∩ B", title: "Пересечение: побитовое AND" },
    { id: "symdiff", label: "A △ B", title: "Симметрическая разность: побитовое XOR" },
    { id: "complement", label: "Aᶜ", title: "Дополнение относительно U: NOT в разрядности U" },
  ];

  const initial = checkExpressions(INITIAL_LEFT, INITIAL_RIGHT);

  let left = $state(INITIAL_LEFT);
  let right = $state(INITIAL_RIGHT);
  const result: CheckResult = $derived(checkExpressions(left, right));
  let selectedPattern = $state(initial.ok ? initial.selectedPattern : 0);
  $effect(() => {
    const next = result;
    selectedPattern = next.ok ? next.selectedPattern : 0;
  });
  let model = $state<ConcreteModel>(buildModelPreset("all"));
  let selectedElement = $state(2);
  let inspectedRegion = $state<MathwrightSourceRegion | null>(null);
  let highlightedSpan = $state<MathwrightFormulaSpan | null>(null);
  let membershipKey = "";
  let membershipFormula = $state<{
    highlightSource(span: MathwrightFormulaSpan | null): void;
    copyText(mode: FormulaCopyMode): Promise<string | null>;
  } | null>(null);
  let chosenLayer = $state(2);
  let selectedSubsetKey = $state("");
  let selectedPair = $state<OrderedPair | null>(null);
  let maskOperation = $state<MaskOperationId>("union");

  const rows = $derived(result.ok ? result.rows : []);
  const leftTex = $derived(result.ok ? result.leftTex : "");
  const rightTex = $derived(result.ok ? result.rightTex : "");
  const statusKind = $derived(result.ok ? result.statusKind : "bad");
  const selectedRow = $derived(rows.find((row) => row.pattern.index === selectedPattern) ?? null);
  const badRows = $derived(rows.filter((row) => !row.match));
  const badBits = $derived(badRows.map((row) => row.pattern.bits));
  const patternCount = $derived(
    result.ok ? (badRows.length ? `${badRows.length} различий` : "8 / 8") : "",
  );
  const modelReport = $derived(
    result.ok ? inspectModel(model, result.leftExpr, result.rightExpr) : null,
  );
  const selectedModelElement = $derived(
    model.find((element) => element.label === selectedElement) ?? model[0],
  );
  const selectedModelPattern = $derived(
    selectedModelElement ? patternOf(selectedModelElement.membership) : null,
  );
  const membershipTex = $derived(selectedModelPattern ? patternTex(selectedModelPattern) : "");
  const membershipExplanation = $derived(
    inspectedRegion && selectedModelElement ? explainMembership(inspectedRegion, selectedModelElement) : null,
  );
  $effect(() => {
    const key = `${selectedElement}:${membershipTex}`;
    if (key === membershipKey) return;
    membershipKey = key;
    inspectedRegion = null;
    highlightedSpan = null;
  });
  const modelRegions = $derived(modelReport ? modelReport.regions : partitionModel(model));
  const selectedRegion = $derived(modelRegions[selectedPattern] ?? null);

  const modelA = $derived(modelSet(model, "a"));
  const modelB = $derived(modelSet(model, "b"));
  const universe = $derived(model.map((element) => element.label));

  const powerset = $derived(powerSetReport(modelA));
  const activeLayerSize = $derived(Math.min(chosenLayer, powerset.n));
  const activeLayer = $derived(powerset.layers[activeLayerSize]);
  const activeSubsets = $derived(activeLayer ? activeLayer.subsets : []);
  const effectiveSubset = $derived.by(() => {
    const subsets = activeLayer ? activeLayer.subsets : [];
    const match = subsets.find((subset) => subsetKey(subset) === selectedSubsetKey);
    return match ?? subsets[0] ?? [];
  });
  const effectiveSubsetKey = $derived(subsetKey(effectiveSubset));
  const selectedSubsetMask = $derived(encodeSetMask(effectiveSubset, powerset.base));
  const selectedSubsetRest = $derived(
    powerset.base.filter((label) => !effectiveSubset.includes(label)),
  );
  const binomialTerms = $derived(
    powerset.layers.map((layer) => String(layer.binomial)).join(" + "),
  );
  const powersetFormulaTex = $derived(
    `|\\mathcal{P}(A)| = \\sum_{k=0}^{${powerset.n}} \\binom{${powerset.n}}{k} = ${binomialTerms} = ${powerset.binomialSum} = 2^{${powerset.n}}`,
  );

  const product = $derived(cartesianReport(modelA, modelB));
  const effectivePair = $derived.by(() => {
    if (!product.pairs.length) return null;
    return (
      product.pairs.find((pair) => selectedPair !== null && pairEqual(pair, selectedPair)) ??
      product.pairs[0]
    );
  });
  const swappedPair = $derived(
    effectivePair ? { first: effectivePair.second, second: effectivePair.first } : null,
  );
  const pairComparison = $derived(
    effectivePair && swappedPair ? comparePairs(effectivePair, swappedPair) : null,
  );
  const swappedInProduct = $derived(
    swappedPair ? product.pairs.some((pair) => pairEqual(pair, swappedPair)) : false,
  );
  const productFormulaTex = $derived(
    `|A \\times B| = |A| \\cdot |B| = ${product.a.length} \\cdot ${product.b.length} = ${product.product}`,
  );

  const maskA = $derived(encodeSetMask(modelA, universe));
  const maskB = $derived(encodeSetMask(modelB, universe));
  const maskResult = $derived(applyMaskOperation(maskOperation, maskA, maskB, universe));
  const maskOperationMeta = $derived(
    MASK_OPERATIONS.find((item) => item.id === maskOperation) ?? MASK_OPERATIONS[0],
  );
  const maskRows = $derived([
    { bit: "a" as ModelBit, name: "A", encoding: maskA },
    { bit: "b" as ModelBit, name: "B", encoding: maskB },
  ]);
  const maskResultTex = $derived.by(() => {
    if (maskOperation === "union") return "A \\cup B";
    if (maskOperation === "inter") return "A \\cap B";
    if (maskOperation === "symdiff") return "A \\triangle B";
    return "U \\setminus A = A^{c}";
  });
  const maskCode = $derived.by(() => {
    if (maskOperation === "union") return `${maskA.bits} OR ${maskB.bits} = ${maskResult.bits}`;
    if (maskOperation === "inter") return `${maskA.bits} AND ${maskB.bits} = ${maskResult.bits}`;
    if (maskOperation === "symdiff") return `${maskA.bits} XOR ${maskB.bits} = ${maskResult.bits}`;
    return `NOT ${maskA.bits} в ${universe.length} битах = ${maskResult.bits}`;
  });
  const maskWitness = $derived.by(() => {
    const index = universe.indexOf(selectedElement);
    if (index < 0) return null;
    const aBit = maskA.vector[index] ?? false;
    const bBit = maskB.vector[index] ?? false;
    const resultBit = maskResult.vector[index] ?? false;
    let operation = "";
    let rule = "";
    if (maskOperation === "union") {
      operation = `${Number(aBit)} OR ${Number(bBit)} = ${Number(resultBit)}`;
      rule = "объединение содержит элемент, если хотя бы один бит равен 1";
    } else if (maskOperation === "inter") {
      operation = `${Number(aBit)} AND ${Number(bBit)} = ${Number(resultBit)}`;
      rule = "пересечение содержит элемент, если оба бита равны 1";
    } else if (maskOperation === "symdiff") {
      operation = `${Number(aBit)} XOR ${Number(bBit)} = ${Number(resultBit)}`;
      rule = "симметрическая разность содержит элемент, если биты различны";
    } else {
      operation = `NOT ${Number(aBit)} = ${Number(resultBit)}`;
      rule = "дополнение относительно U переворачивает бит A в пределах разрядности U";
    }
    return { label: universe[index], aBit, bBit, resultBit, operation, rule };
  });

  function check(): void {
    if (result.ok) selectedPattern = result.selectedPattern;
  }

  function applyCase(item: SetCase): void {
    left = item.left;
    right = item.right;
    check();
  }

  function applyChallengeScenario(): void {
    left = "¬(A ∪ B)";
    right = "¬A ∪ ¬B";
    check();
  }

  function selectPattern(index: number): void {
    selectedPattern = index;
  }

  function handleNodeKey(event: KeyboardEvent, index: number): void {
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      selectPattern(index);
    }
  }

  function nodeLabel(row: Row): string {
    return (
      "Тип " +
      row.pattern.bits +
      ": " +
      patternDescription(row.pattern) +
      ", значения совпадают: " +
      (row.match ? "да" : "нет")
    );
  }

  function selectElement(label: number): void {
    selectedElement = label;
    const element = model.find((item) => item.label === label);
    if (element) selectPattern(patternOf(element.membership).index);
  }

  function handleMembershipPick(region: MathwrightSourceRegion): void {
    inspectedRegion = region;
    highlightedSpan = region.span;
  }

  function handleMembershipKey(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !inspectedRegion) return;
    inspectedRegion = null;
    highlightedSpan = null;
  }

  function highlightMembershipSpan(span: MathwrightFormulaSpan): void {
    highlightedSpan = { start: span.start, end: span.end };
    membershipFormula?.highlightSource(span);
  }

  function copyMembershipFormula(mode: FormulaCopyMode): Promise<string | null> {
    return membershipFormula ? membershipFormula.copyText(mode) : Promise.resolve(null);
  }

  function subsetKey(elements: number[]): string {
    return elements.join(",");
  }

  function selectLayer(size: number): void {
    chosenLayer = size;
  }

  function selectSubset(subset: number[]): void {
    selectedSubsetKey = subsetKey(subset);
  }

  function selectPair(pair: OrderedPair): void {
    selectedPair = pair;
  }

  function toggleElementBit(label: number, bit: ModelBit): void {
    model = toggleModelBit(model, label, bit);
    selectedElement = label;
    const updated = model.find((item) => item.label === label);
    if (updated) selectPattern(patternOf(updated.membership).index);
  }

  function toggleBit(bit: ModelBit): void {
    const element = selectedModelElement;
    if (!element) return;
    toggleElementBit(element.label, bit);
  }

  function applyModelPreset(id: ModelPresetId): void {
    model = buildModelPreset(id);
    const element = model.find((item) => item.label === selectedElement) ?? model[0];
    selectedElement = element.label;
  }

  function elementAriaLabel(element: ModelElement): string {
    const pattern = patternOf(element.membership);
    return `Элемент ${element.label}, тип ${pattern.bits}: ${patternDescription(pattern)}`;
  }

  function regionAriaLabel(region: ModelRegion): string {
    const list = region.elements.length ? `, элементы ${region.elements.join(", ")}` : "";
    return `Область ${region.pattern.bits}: элементов ${region.elements.length}${list}`;
  }
</script>

<svelte:window onkeydown={handleMembershipKey} />

<section class="card sets-workbench" aria-labelledby="identity-title">
  <div class="sets-head">
    <div>
      <h2 id="identity-title">Два выражения</h2>
      <p>Соберите тождество или загрузите готовую пару. Пробел и регистр не важны.</p>
    </div>
    <div class={`status ${statusKind}`} id="identity-status" role="status" aria-live="polite" aria-atomic="true">{result.statusText}</div>
  </div>

  <form
    class="sets-form"
    id="identity-form"
    onsubmit={(event) => {
      event.preventDefault();
      check();
    }}
  >
    <label class="sets-expr">
      <span>Левая часть</span>
      <input id="left-input" type="text" bind:value={left} spellcheck="false" autocomplete="off" aria-invalid={!result.ok}>
    </label>
    <span class="sets-equal" aria-hidden="true">=</span>
    <label class="sets-expr">
      <span>Правая часть</span>
      <input id="right-input" type="text" bind:value={right} spellcheck="false" autocomplete="off" aria-invalid={!result.ok}>
    </label>
    <button class="sets-check" id="check" type="submit">Проверить</button>
  </form>
  <p class="sets-syntax">Синтаксис: A, B, C, ∪, ∩, \, △, ᶜ и скобки. Вместо ∪ и ∩ можно писать | и &amp;.</p>

  <div class="sets-cases" id="cases" aria-label="Готовые пары выражений">
    {#each CASES as item (item.id)}
      <button
        type="button"
        class="sets-case"
        data-case={item.id}
        title={`${item.left} = ${item.right}`}
        onclick={() => applyCase(item)}
      >{item.name}</button>
    {/each}
  </div>

  <div class="sets-preview" id="preview" aria-live="polite">
    <span id="left-preview">{#if leftTex}<Formula tex={leftTex} />{/if}</span>
    <span class="sets-preview-eq">=</span>
    <span id="right-preview">{#if rightTex}<Formula tex={rightTex} />{/if}</span>
  </div>

  <div class="sets-stage">
    <section class="sets-cube-panel" aria-labelledby="cube-title">
      <div class="sets-panel-head">
        <div>
          <h3 id="cube-title">Типы элементов</h3>
          <p>Клик по вершине выбирает тип элемента. Красные вершины ломают тождество.</p>
        </div>
        <span class="pill" id="pattern-count">{patternCount}</span>
      </div>
      <div class="sets-cube" id="cube">
        {#if rows.length}
          <svg
            viewBox="0 0 420 320"
            role="group"
            aria-label="Куб типов элементов"
            class="sets-cube-svg"
          >
            {#each CUBE_EDGES as [from, to] (from + "-" + to)}
              <line
                x1={POSITIONS[from].x}
                y1={POSITIONS[from].y}
                x2={POSITIONS[to].x}
                y2={POSITIONS[to].y}
                class="sets-cube-edge"
              />
            {/each}

            <text x="116" y="210" class="sets-axis-label">A</text>
            <text x="208" y="276" class="sets-axis-label">B</text>
            <text x="66" y="170" class="sets-axis-label">C</text>

            {#each rows as row (row.pattern.index)}
              {@const pos = POSITIONS[row.pattern.bits]}
              <g
                class={`sets-cube-node ${row.match ? "is-match" : "is-mismatch"}${row.pattern.index === selectedPattern ? " is-selected" : ""}`}
                data-focus-key={`sets-pattern-${row.pattern.bits}`}
                data-pattern={row.pattern.bits}
                role="button"
                tabindex="0"
                aria-pressed={row.pattern.index === selectedPattern}
                aria-label={nodeLabel(row)}
                onclick={() => selectPattern(row.pattern.index)}
                onkeydown={(event) => handleNodeKey(event, row.pattern.index)}
              >
                <circle cx={pos.x} cy={pos.y} r="20" class="sets-cube-circle" />
                <text x={pos.x} y={pos.y + 4} text-anchor="middle" class="sets-cube-label">
                  {row.pattern.bits}
                </text>
              </g>
            {/each}
          </svg>
        {/if}
      </div>
    </section>

    <section class="sets-readout-panel" aria-labelledby="witness-title">
      <div class="sets-panel-head">
        <h3 id="witness-title">Контрпример</h3>
      </div>
      <div id="witness" aria-live="polite">
        {#if result.ok}
          {#if selectedRow}
            {#if !badRows.length}
              <div class="sets-witness-title ok">Тождество</div>
              <p class="sets-witness-copy">
                Совпало во всех восьми типах элементов. Для выражений от A, B и C других вариантов нет.
              </p>
            {:else if selectedRow.match}
              <div class="sets-witness-title">Здесь совпало</div>
              <p class="sets-witness-copy">
                Левая и правая части дают {selectedRow.left ? "1." : "0."} Выберите красную вершину, чтобы увидеть контрпример.
              </p>
            {:else}
              <div class="sets-witness-title bad">Контрпример</div>
              <div class="sets-witness-bits">{selectedRow.pattern.bits}</div>
              <p class="sets-witness-copy"><Formula tex={patternTex(selectedRow.pattern)} /></p>
              <div class="sets-witness-values">
                <span class={`sets-witness-value ${selectedRow.left ? "is-true" : "is-false"}`}>
                  <b>левая</b><Formula tex={selectedRow.left ? "1" : "0"} />
                </span>
                <span class={`sets-witness-value ${selectedRow.right ? "is-true" : "is-false"}`}>
                  <b>правая</b><Formula tex={selectedRow.right ? "1" : "0"} />
                </span>
              </div>
              <p class="hint">Возьмите один элемент x с такой принадлежностью. Значения уже различаются.</p>
            {/if}
          {/if}
        {/if}
      </div>
    </section>
  </div>
</section>

<section class="card sets-model" aria-labelledby="model-title">
  <div class="sets-model-head">
    <div>
      <h2 id="model-title">Конкретная модель</h2>
      <p>
        Универсум <Formula tex={"U = \\{1, \\dots, 8\\}"} />.
        Выберите элемент и переключите A, B или C — области Венна, множества L и R и включения пересчитаются.
      </p>
    </div>
    <div class="sets-model-presets" aria-label="Готовые модели">
      {#each MODEL_PRESETS as preset (preset.id)}
        <button
          type="button"
          class="sets-model-preset"
          data-model-preset={preset.id}
          onclick={() => applyModelPreset(preset.id)}
        >{preset.name}</button>
      {/each}
    </div>
  </div>

  <div class="sets-model-grid">
    <div class="sets-model-venn-panel">
      <svg
        viewBox="0 0 360 304"
        role="group"
        aria-label="Диаграмма Венна конкретной модели"
        class="sets-venn"
      >
        <circle cx="130" cy="112" r="95" class="sets-venn-circle" />
        <circle cx="230" cy="112" r="95" class="sets-venn-circle" />
        <circle cx="180" cy="188" r="95" class="sets-venn-circle" />
        <text x="50" y="48" text-anchor="middle" class="sets-venn-set-label">A</text>
        <text x="310" y="48" text-anchor="middle" class="sets-venn-set-label">B</text>
        <text x="180" y="299" text-anchor="middle" class="sets-venn-set-label">C</text>

        {#each modelRegions as region (region.pattern.index)}
          {@const pos = VENN_POSITIONS[region.pattern.bits]}
          {@const matched = rows[region.pattern.index]?.match}
          <g
            class={`sets-venn-region${matched === true ? " is-match" : matched === false ? " is-mismatch" : ""}${region.pattern.index === selectedPattern ? " is-selected" : ""}${region.elements.length ? "" : " is-empty"}`}
            data-venn-pattern={region.pattern.bits}
            role="button"
            tabindex="0"
            aria-pressed={region.pattern.index === selectedPattern}
            aria-label={regionAriaLabel(region)}
            onclick={() => selectPattern(region.pattern.index)}
            onkeydown={(event) => handleNodeKey(event, region.pattern.index)}
          >
            <circle cx={pos.x} cy={pos.y} r="20" class="sets-venn-hit" />
            <circle cx={pos.x} cy={pos.y} r="17" class="sets-venn-node" />
            <text x={pos.x} y={pos.y + 4} text-anchor="middle" class="sets-venn-count">
              {region.elements.length}
            </text>
          </g>
        {/each}
      </svg>
      {#if result.ok && selectedRegion}
        <p class="sets-model-region-note" id="model-region-note">
          Тип <span class="mono">{selectedRegion.pattern.bits}</span>:
          {#if selectedRegion.elements.length}
            элементы {selectedRegion.elements.join(", ")}
          {:else}
            в модели не встречается
          {/if}
        </p>
      {:else}
        <p class="sets-model-region-note" id="model-region-note">
          Тип не выбран: выражения не распознаны.
        </p>
      {/if}
    </div>

    <div class="sets-model-controls">
      <div
        class="sets-model-elements"
        id="model-elements"
        role="group"
        aria-label="Элементы универсума 1–8"
      >
        {#each model as element (element.label)}
          {@const pattern = patternOf(element.membership)}
          {@const mismatch = modelReport?.mismatch.includes(element.label) ?? false}
          <button
            type="button"
            class={`sets-chip${element.label === selectedElement ? " is-selected" : ""}${mismatch ? " is-mismatch" : ""}`}
            data-element={element.label}
            aria-pressed={element.label === selectedElement}
            aria-label={elementAriaLabel(element)}
            onclick={() => selectElement(element.label)}
          >
            <span class="sets-chip-label">{element.label}</span>
            <span class="sets-chip-bits">{pattern.bits}</span>
          </button>
        {/each}
      </div>

      <div class="sets-model-editor" id="model-editor">
        <div class="sets-model-editor-head">
          <span>Элемент <b>{selectedElement}</b></span>
          {#if selectedModelPattern}
            <span class="pill">{selectedModelPattern.bits}</span>
          {/if}
        </div>
        {#if selectedModelPattern}
          <div class="sets-membership-block" id="model-membership">
            <p class="sets-model-membership">
              <Formula
                tex={membershipTex}
                display
                sync
                bind:this={membershipFormula}
                highlightSpan={highlightedSpan}
                onSourcePick={handleMembershipPick}
              />
            </p>
            <FormulaInspector
              source={membershipTex}
              region={inspectedRegion}
              explanation={membershipExplanation}
              getCopyText={copyMembershipFormula}
              onHighlight={highlightMembershipSpan}
            />
          </div>
        {/if}
        <div
          class="sets-model-toggles"
          role="group"
          aria-label={`Принадлежность элемента ${selectedElement}`}
        >
          {#each BITS as item (item.bit)}
            {@const included = selectedModelElement.membership[item.bit]}
            <button
              type="button"
              class={`sets-bit-toggle${included ? " is-in" : ""}`}
              data-bit={item.bit}
              aria-pressed={included}
              aria-label={`Элемент ${selectedElement}: ${included ? "входит в" : "не входит в"} ${item.name}`}
              onclick={() => toggleBit(item.bit)}
            >
              <span>{item.name}</span>
              <span>{included ? "∈" : "∉"}</span>
            </button>
          {/each}
        </div>
      </div>

      {#if modelReport}
        <div class="sets-model-sets" id="model-sets">
          <div class="sets-model-set">
            <b>L, левая</b>
            <Formula tex={`= ${formatSetTex(modelReport.leftSet)}`} />
          </div>
          <div class="sets-model-set">
            <b>R, правая</b>
            <Formula tex={`= ${formatSetTex(modelReport.rightSet)}`} />
          </div>
        </div>

        <div class="sets-model-verdict" id="model-verdict" aria-live="polite">
          {#if modelReport.equal}
            {#if !badBits.length}
              <p class="sets-model-verdict-line ok">
                В этой модели <Formula tex="L = R" /> на всех элементах.
              </p>
            {:else}
              <p class="sets-model-verdict-line">
                В этой модели <Formula tex="L = R" />, но тождества нет: типы {badBits.join(", ")} в модели не представлены.
              </p>
            {/if}
          {:else}
            <p class="sets-model-verdict-line bad">
              В этой модели <Formula tex={"L \\ne R"} />: расходятся элементы {modelReport.mismatch.join(", ")}.
            </p>
          {/if}
          <div class="sets-model-inclusions">
            <span
              class={`sets-model-inclusion ${modelReport.leftSubsetRight ? "is-true" : "is-false"}`}
              aria-label={`L подмножество R: ${modelReport.leftSubsetRight ? "да" : "нет"}`}
            >
              <Formula tex={"L \\subseteq R"} />
              <span>{modelReport.leftSubsetRight ? "да" : "нет"}</span>
            </span>
            <span
              class={`sets-model-inclusion ${modelReport.rightSubsetLeft ? "is-true" : "is-false"}`}
              aria-label={`R подмножество L: ${modelReport.rightSubsetLeft ? "да" : "нет"}`}
            >
              <Formula tex={"R \\subseteq L"} />
              <span>{modelReport.rightSubsetLeft ? "да" : "нет"}</span>
            </span>
          </div>
        </div>
      {:else}
        <p class="hint sets-model-stale">
          Выражения не распознаны — модель сохранена, но множества L и R не пересчитаны.
        </p>
      {/if}
    </div>
  </div>
</section>

<section class="card sets-powerset" aria-labelledby="powerset-title">
  <div class="sets-ext-head">
    <div>
      <h2 id="powerset-title">Булеан P(A)</h2>
      <p>
        Основание — множество A из конкретной модели:
        <Formula tex={formatSetTex(modelA)} />, размер n = {powerset.n}.
        Булеан состоит из всех подмножеств, разбитых на слои по размеру; переключите биты A в модели, и слои пересчитаются.
      </p>
    </div>
    <div class="sets-ext-formula" id="powerset-formula">
      <Formula tex={powersetFormulaTex} />
    </div>
  </div>

  <div class="sets-powerset-layers" role="group" aria-label="Слои булеана по размеру">
    {#each powerset.layers as layer (layer.size)}
      <button
        type="button"
        class={`sets-layer${layer.size === activeLayerSize ? " is-active" : ""}`}
        data-power-layer={layer.size}
        aria-pressed={layer.size === activeLayerSize}
        onclick={() => selectLayer(layer.size)}
      >
        <b>k = {layer.size}</b>
        <span>C({powerset.n}, {layer.size}) = {layer.binomial}</span>
        <small>{layer.count} подмн.</small>
      </button>
    {/each}
  </div>

  <div class="sets-powerset-stage">
    <div
      class="sets-powerset-subsets"
      id="powerset-subsets"
      role="group"
      aria-label={`Подмножества размера ${activeLayerSize}`}
    >
      {#if activeSubsets.length}
        {#each activeSubsets as subset (subsetKey(subset))}
          <button
            type="button"
            class={`sets-subset${subsetKey(subset) === effectiveSubsetKey ? " is-active" : ""}`}
            data-subset={subsetKey(subset)}
            aria-pressed={subsetKey(subset) === effectiveSubsetKey}
            onclick={() => selectSubset(subset)}
          >
            <Formula tex={formatSetTex(subset)} />
          </button>
        {/each}
      {:else}
        <p class="hint">В этом слое нет подмножеств.</p>
      {/if}
    </div>

    <div class="sets-powerset-readout" id="powerset-witness" aria-live="polite">
      <h3>Подмножество слоя k = {activeLayerSize}</h3>
      <p class="sets-subset-line">
        <Formula tex={`S = ${formatSetTex(effectiveSubset)}, \\quad S \\subseteq A`} />
      </p>
      <p class="sets-ext-copy">
        Код подмножества в <Formula tex="A" />:
        <span class="mono">{selectedSubsetMask.bits || "ε"}</span>.
        Единица на месте элемента значит, что он входит в S; разные подмножества дают разные строки.
      </p>
      <p class="sets-ext-copy">
        Дополнение до A:
        <Formula tex={`A \\setminus S = ${formatSetTex(selectedSubsetRest)}`} />.
        Слой даёт
        <Formula tex={`\\binom{${powerset.n}}{${activeLayerSize}} = ${activeLayer.binomial}`} />
        подмножеств.
      </p>
      <p class="sets-ext-copy">
        Всего в <Formula tex="P(A)" />: <span class="mono">{powerset.total}</span> = <Formula tex={`2^{${powerset.n}} = ${powerset.power}`} />;
        сумма слоёв: <span class="mono">{powerset.binomialSum}</span>.
        {#if powerset.consistent}Слои покрывают все подмножества без повторов.{:else}Слои не сходятся с 2ⁿ.{/if}
      </p>
    </div>
  </div>
</section>

<section class="card sets-product" aria-labelledby="product-title">
  <div class="sets-ext-head">
    <div>
      <h2 id="product-title">Декартово произведение <Formula tex="A \times B" /></h2>
      <p>
        Пары <Formula tex="(a, b)" /> с <Formula tex="a \in A" /> и <Formula tex="b \in B" />.
        Множества A и B берутся из конкретной модели:
        <Formula tex={`A = ${formatSetTex(modelA)},\\ B = ${formatSetTex(modelB)}`} />.
      </p>
    </div>
    <div class="sets-ext-formula" id="product-formula">
      <Formula tex={productFormulaTex} />
    </div>
  </div>

  {#if product.pairs.length && effectivePair && swappedPair && pairComparison}
    <div class="sets-product-grid-wrap">
      <div class="sets-product-grid" style={`--product-cols: ${product.b.length}`}>
        <div class="sets-product-corner"><Formula tex="A \times B" /></div>
        {#each product.b as second (second)}
          <div class="sets-product-col">{second}</div>
        {/each}
        {#each product.a as first (first)}
          <div class="sets-product-row">{first}</div>
          {#each product.b as second (second)}
            {@const pair = { first, second }}
            {@const active = pairEqual(pair, effectivePair)}
            <button
              type="button"
              class={`sets-pair${active ? " is-active" : ""}`}
              data-pair={`${first},${second}`}
              aria-pressed={active}
              aria-label={`Пара (${first}, ${second})${active ? ", выбрана" : ""}`}
              onclick={() => selectPair(pair)}
            >({first}, {second})</button>
          {/each}
        {/each}
      </div>
    </div>

    <div class="sets-product-witness" id="product-witness" aria-live="polite">
      <div class="sets-product-selected">
        <span class="sets-ext-label">Выбрана пара</span>
        <div class="sets-pair-value">
          <Formula tex={`(${effectivePair.first}, ${effectivePair.second})`} />
        </div>
        <p class="sets-ext-copy">
          Первая компонента <span class="mono">{effectivePair.first}</span> ∈ A,
          вторая <span class="mono">{effectivePair.second}</span> ∈ B.
        </p>
      </div>
      <div class="sets-pair-check">
        <h3>Равенство пар</h3>
        <p class="sets-ext-copy">
          Сравним с переставленной парой
          <Formula tex={`(${swappedPair.first}, ${swappedPair.second})`} />:
          первая компонента {effectivePair.first} {pairComparison.firstMatches ? "=" : "≠"} {swappedPair.first},
          вторая {effectivePair.second} {pairComparison.secondMatches ? "=" : "≠"} {swappedPair.second}.
          <strong>{pairComparison.equal ? " Пары равны." : " Пары не равны."}</strong>
        </p>
        <p class="sets-ext-copy">
          <Formula tex="(x, y) = (u, v) \iff x = u \land y = v" />.
          Переставленная пара {swappedInProduct ? "тоже лежит" : "не лежит"} в A×B;
          порядок компонент существенен.
        </p>
      </div>
    </div>
  {:else}
    <div class="sets-product-empty" id="product-witness">
      <p class="hint">
        A или B пусто, поэтому <Formula tex="A \times B = \varnothing" /> и
        <Formula tex="|A \times B| = 0 = |A| \cdot |B|" />.
        Добавьте элементы в A или B в конкретной модели.
      </p>
    </div>
  {/if}

  <p class="sets-ext-copy sets-product-proof">
    Каждый элемент <Formula tex="a \in A" /> даёт ровно <Formula tex={`|B| = ${product.b.length}`} /> пар,
    блоков <Formula tex={`|A| = ${product.a.length}`} />; пары с разными первыми компонентами различны,
    поэтому
    <Formula tex={`|A \\times B| = ${product.a.length} \\cdot ${product.b.length} = ${product.product}`} />.
    {#if product.consistent}Перебор даёт {product.pairs.length} пар.{/if}
  </p>
</section>

<section class="card sets-masks" aria-labelledby="masks-title">
  <div class="sets-ext-head">
    <div>
      <h2 id="masks-title">Характеристические маски</h2>
      <p>
        Универсум <Formula tex={`U = \\{${universe.join(", ")}\\}`} />.
        Бит 1 значит, что элемент входит в множество; первый элемент U — старший разряд.
        Нажмите на бит, чтобы переключить принадлежность в конкретной модели.
      </p>
    </div>
    <div class="sets-ext-formula" id="mask-summary">
      <Formula tex={`A = ${maskA.mask} = ${maskA.bits}_2,\\quad B = ${maskB.mask} = ${maskB.bits}_2`} />
    </div>
  </div>

  <div class="sets-mask-table-wrap">
    <table class="data sets-mask-table" id="mask-vectors">
      <caption class="sr-only">Векторы принадлежности множеств A и B по элементам универсума</caption>
      <thead>
        <tr>
          <th scope="col">множество</th>
          {#each universe as label (label)}
            <th scope="col" class={label === selectedElement ? "is-selected" : ""}>{label}</th>
          {/each}
          <th scope="col">маска</th>
        </tr>
      </thead>
      <tbody>
        {#each maskRows as row (row.bit)}
          <tr>
            <th scope="row">{row.name}</th>
            {#each universe as label, index (label)}
              {@const included = row.encoding.vector[index] ?? false}
              <td class={label === selectedElement ? "is-selected" : ""}>
                <button
                  type="button"
                  class={`sets-mask-bit${included ? " is-one" : ""}`}
                  data-mask-bit={`${row.bit}-${label}`}
                  aria-pressed={included}
                  aria-label={`Элемент ${label}: ${included ? "входит в" : "не входит в"} ${row.name}; нажмите, чтобы переключить`}
                  onclick={() => toggleElementBit(label, row.bit)}
                >{included ? "1" : "0"}</button>
              </td>
            {/each}
            <td class="sets-mask-value mono"><Formula tex={`${row.encoding.mask} \\cdot ${row.encoding.bits}_2`} /></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <div class="sets-mask-ops" role="group" aria-label="Побитовая операция">
    {#each MASK_OPERATIONS as item (item.id)}
      <button
        type="button"
        class={`sets-mask-op${item.id === maskOperation ? " is-active" : ""}`}
        data-mask-op={item.id}
        title={item.title}
        aria-pressed={item.id === maskOperation}
        onclick={() => {
          maskOperation = item.id;
        }}
      >{item.label}</button>
    {/each}
  </div>

  <div class="sets-mask-result" id="mask-witness" aria-live="polite">
    <div class="sets-mask-result-head">
      <h3>Результат: <Formula tex={maskResultTex} /></h3>
      <span class="pill"><Formula tex={`${maskResult.mask} = ${maskResult.bits}_2`} /></span>
    </div>
    <p class="sets-mask-code mono">{maskCode}</p>
    <p class="sets-ext-copy">
      Результат как множество: <Formula tex={formatSetTex(maskResult.elements)} />.
      {maskOperationMeta.title}.
    </p>
    {#if maskWitness}
      <p class="sets-ext-copy">
        Свидетель для элемента <span class="mono">{maskWitness.label}</span>:
        биты A = <span class="mono">{maskWitness.aBit ? 1 : 0}</span>,
        B = <span class="mono">{maskWitness.bBit ? 1 : 0}</span>,
        результат = <span class="mono">{maskWitness.resultBit ? 1 : 0}</span>
        (<span class="mono">{maskWitness.operation}</span>): {maskWitness.rule}.
      </p>
    {/if}
    <p class="sets-ext-copy">
      Проверка включения в масках: <Formula tex="X \subseteq Y" /> равносильно
      <span class="mono">x &amp; y == x</span>; для множеств из модели это согласуется с включением.
    </p>
  </div>
</section>

<section class="card sets-checks" aria-labelledby="checks-title">
  <div class="sets-checks-head">
    <div>
      <h2 id="checks-title">Все восемь проверок</h2>
      <p>Один тип элемента это одна строка. Если строки совпали во всех восьми, других вариантов для A, B и C нет.</p>
    </div>
  </div>
  <div class="tt-wrap" id="pattern-table">
    {#if rows.length}
      <table class="data sets-pattern-table">
        <caption class="sr-only">Значения обеих частей на всех типах элементов</caption>
        <thead>
          <tr>
            {#each ["A", "B", "C", "левая", "правая", "итог"] as text (text)}
              <th scope="col">{text}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each rows as row (row.pattern.index)}
            <tr
              class={`${row.match ? "" : "is-mismatch"}${row.pattern.index === selectedPattern ? " is-selected" : ""}`}
              aria-label={`Тип ${row.pattern.bits}, ${row.match ? "совпало" : "различие"}`}
            >
              {#each row.pattern.bits.split("") as bit, index (index)}
                <td class="mono">{bit}</td>
              {/each}
              <td class={`sets-value ${row.left ? "is-true" : "is-false"}`}><Formula tex={row.left ? "1" : "0"} /></td>
              <td class={`sets-value ${row.right ? "is-true" : "is-false"}`}><Formula tex={row.right ? "1" : "0"} /></td>
              <td>
                <span class={`pill ${row.match ? "ok" : "no"}`}>{row.match ? "совпало" : "различие"}</span>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>
</section>

<ChallengeCard
  title="Где ломается де Морган"
  prompt={String.raw`Сравнивают выражения $\neg(A \cup B)$ и $\neg A \cup \neg B$. На скольких из восьми типов элементов (по $A$, $B$ и $C$) их истинностные значения различаются?`}
  formulas={[String.raw`\neg(A \cup B)`, String.raw`\neg A \cup \neg B`]}
  inputLabel="Число различающих типов"
  placeholder="число"
  accepted={["4", "четыре"]}
  hint={String.raw`Посчитайте, когда левое выражение истинно, а когда правое, и вычтите пересечение. Третий элемент $C$ удваивает каждый случай.`}
  explanation={String.raw`Левое выражение истинно только при $A=0$, $B=0$ — это 2 типа с учётом $C$. Правое истинно всегда, кроме $A=1$, $B=1$, то есть на 6 типах. Совпадают они на четырёх типах: при $(A,B)=(0,0)$ оба истинны, при $(1,1)$ оба ложны. Значит, различаются на $8 - 4 = 4$ типах: $(A,B)=(0,1)$ и $(1,0)$ при обоих значениях $C$.`}
  applyLabel="Проверить на стенде"
  onApply={applyChallengeScenario}
/>
