<script lang="ts">
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import MathText from "../shared/MathText.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import Tabs from "../shared/Tabs.svelte";
  import { initialTab } from "../shared/tabs";
  import {
    allSubgroups,
    closureOf,
    getGroup,
    GROUP_DEFAULTS,
    GROUP_LIST,
    lagrangeInfo,
    leftCosets,
    powersOf,
    subgroupKey,
    subgroupLattice,
    type GroupId,
    type GroupElement,
    type Subgroup,
  } from "./model";

  const tabs = [
    { id: "cayley", label: "Таблица Кэли" },
    { id: "subgroups", label: "Подгруппы и Лагранж" },
  ];

  const groupOptions = GROUP_LIST.map((item) => ({ id: item.id, label: item.label }));

  const controlsHelp = {
    title: "Группа и элементы",
    summary: "Выберите группу и исследуйте её таблицу, порядки и подгруппы.",
    details: [
      "Кнопки $S_3$, $\\mathbb{Z}_{12}$, кода чётности и $\\mathrm{GF}(8)^*$ переключают конечную группу. Таблица Кэли показывает все произведения $a \\cdot b$.",
      "Клик по заголовку строки или столбца выбирает элемент. Его порядок и циклическая подгруппа пересчитываются сразу.",
      "Во вкладке «Подгруппы и Лагранж» набор генераторов замыкается в подгруппу $H$, а группа раскладывается на смежные классы $aH$.",
    ],
  };

  const cayleyHelp = {
    title: "Таблица Кэли",
    summary: "Строка и столбец задают произведение элементов группы.",
    details: [
      "В клетке на пересечении строки $a$ и столбца $b$ стоит $a \\cdot b$. Для неабелевой группы порядок множителей важен: $a \\cdot b$ и $b \\cdot a$ могут различаться.",
      "Подсветка показывает выбранный элемент и его строку и столбец.",
      "Нейтральный элемент $e$ стоит в каждой строке и каждом столбце ровно один раз; обратный к $a$ — элемент на пересечении с $e$.",
    ],
  };

  const elementHelp = {
    title: "Порядок и циклическая подгруппа",
    summary: "Порядок элемента — наименьшее $k > 0$, для которого $g^k = e$.",
    details: [
      "Степени $g^0 = e, g^1, g^2, \\dots$ рано или поздно повторяются; до первого возврата в $e$ они дают ровно порядок элемента — число различных элементов.",
      "Эти степени образуют циклическую подгруппу $\\langle g \\rangle$. По теореме Лагранжа порядок элемента делит размер группы.",
      "Если $\\langle g \\rangle$ совпадает со всей группой, элемент $g$ называется образующим.",
    ],
  };

  const subgroupHelp = {
    title: "Подгруппа и генераторы",
    summary: "Подгруппа замкнута по операции и обратному элементу.",
    details: [
      "Набор отмеченных элементов порождает наименьшую подгруппу, которая их содержит: её получают замыканием по умножению.",
      "Пустой набор даёт тривиальную подгруппу $\\{e\\}$; добавление элемента расширяет $H$ до замыкания.",
      "В списке ниже собраны все подгруппы выбранной группы; щелчок по карточке подставляет её генераторы.",
    ],
  };

  const cosetHelp = {
    title: "Смежные классы и Лагранж",
    summary: "Сдвиги $aH$ разбивают группу на равные непересекающиеся куски.",
    details: [
      "Левый смежный класс $aH = \\{a \\cdot h \\mid h \\in H\\}$ содержит ровно $|H|$ элементов и включает $a$.",
      "Любые два смежных класса либо совпадают, либо не пересекаются; они покрывают всю группу.",
      "Поэтому $|G| = [G : H] \\cdot |H|$, где $[G : H]$ — число смежных классов, и $|H|$ делит $|G|$.",
    ],
  };

  let activeTab = $state(initialTab(tabs.map((tab) => tab.id), "cayley"));
  let groupId = $state<GroupId>("s3");
  let selectedElement = $state(GROUP_DEFAULTS.s3.element);
  let generators = $state<number[]>(GROUP_DEFAULTS.s3.generators.slice());

  const group = $derived(getGroup(groupId));
  const selectedOrder = $derived(group.orders[selectedElement] ?? 1);
  const cyclicSubgroup = $derived(closureOf(group, [selectedElement]));
  const elementPowers = $derived(powersOf(group, selectedElement));
  const sortedElements = $derived(
    [...group.elements].sort((left, right) => group.orders[left.id] - group.orders[right.id] || left.id - right.id),
  );
  const subgroups = $derived(allSubgroups(group));
  const currentSubgroupElements = $derived(closureOf(group, generators));
  const currentSubgroupKey = $derived(subgroupKey(currentSubgroupElements));
  const cosets = $derived(leftCosets(group, currentSubgroupElements));
  const lagrange = $derived(lagrangeInfo(group, currentSubgroupElements));
  const lattice = $derived(subgroupLattice(group));
  const subgroupByKey = $derived(new Map(subgroups.map((subgroup) => [subgroup.key, subgroup])));
  const latticeNodes = $derived(
    lattice.nodes.map((node) => {
      const subgroup = subgroupByKey.get(node.key);
      return { ...node, caption: subgroup ? latticeCaption(subgroup) : "" };
    }),
  );
  const selectedCosetIndex = $derived(cosets.findIndex((coset) => coset.elements.includes(selectedElement)));
  const generatedLabels = $derived(generators.map((id) => group.elements[id].label));
  const isGenerator = $derived(cyclicSubgroup.length === group.elements.length);
  const axiomItems = $derived([
    { label: "замкнутость", ok: group.axioms.closure },
    { label: "нейтральный", ok: group.axioms.identity },
    { label: "обратные", ok: group.axioms.inverses },
    { label: "ассоциативность", ok: group.axioms.associative },
    { label: "коммутативность", ok: group.axioms.commutative },
  ]);

  function chooseGroup(nextId: string): void {
    const id = nextId as GroupId;
    groupId = id;
    const defaults = GROUP_DEFAULTS[id];
    selectedElement = defaults.element;
    generators = defaults.generators.slice();
  }

  function toggleGenerator(id: number): void {
    generators = generators.includes(id) ? generators.filter((item) => item !== id) : [...generators, id];
  }

  function chooseSubgroup(subgroup: Subgroup): void {
    generators = subgroup.generators.slice();
  }

  function latticeCaption(subgroup: Subgroup): string {
    if (subgroup.size === group.elements.length) return "вся группа";
    if (subgroup.size === 1) return group.elements[group.identity].label;
    return subgroup.elements.map((id) => group.elements[id].label).join(", ");
  }

  function chooseLatticeSubgroup(key: string): void {
    const subgroup = subgroupByKey.get(key);
    if (subgroup) chooseSubgroup(subgroup);
  }

  function handleLatticeKey(event: KeyboardEvent, key: string): void {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    chooseLatticeSubgroup(key);
  }

  function applyChallengeScenario(): void {
    groupId = "z12";
    selectedElement = 4;
    generators = [4];
    activeTab = "subgroups";
    if (typeof document !== "undefined") {
      document.getElementById("panel-groups-subgroups")?.scrollIntoView({ block: "start" });
    }
  }
</script>

{#snippet elementLabel(element: GroupElement)}
  {#if element.tex}
    <Formula tex={element.tex} />
  {:else}
    {element.label}
  {/if}
{/snippet}

<div class="grp-app">
  <Panel class="grp-controls-panel" help={controlsHelp}>
    <div class="grp-controls">
      <div class="control-group">
        <span class="control-label">Группа</span>
        <Segmented options={groupOptions} value={groupId} onChange={chooseGroup} label="Группа" />
      </div>
      <div class="grp-group-summary">
        <h2>{group.name} <Formula tex={group.symbolTex} /></h2>
        <p><MathText text={group.description} /></p>
      </div>
      <div class="grp-metrics" aria-label="Свойства группы">
        <span class="grp-metric"><b>{group.elements.length}</b><small>размер группы</small></span>
        <span class="grp-metric"><b>{group.orders[selectedElement]}</b><small>порядок {@render elementLabel(group.elements[selectedElement])}</small></span>
        <span class="grp-metric"><b>{group.abelian ? "да" : "нет"}</b><small>абелева</small></span>
      </div>
    </div>
    <div class="grp-axioms" aria-label="Проверка аксиом группы">
      {#each axiomItems as item}
        <span class={`grp-axiom ${item.ok ? "is-ok" : "is-off"}`}>
          {item.label}: {item.ok ? "да" : "нет"}
        </span>
      {/each}
      <span class="grp-axiom is-note">порядок элемента делит размер группы</span>
    </div>
  </Panel>

  <Tabs options={tabs} value={activeTab} onChange={(id) => (activeTab = id)} label="Разделы лаборатории групп" group="groups" />

  {#if activeTab === "cayley"}
    <div class="grp-tab-panel" role="tabpanel" id="panel-groups-cayley" aria-labelledby="tab-groups-cayley">
      <div class="grp-cayley-layout">
        <Panel class="grp-table-panel" help={cayleyHelp}>
          <div class="panel-head">
            <div>
              <div class="eyebrow">Операция</div>
              <h2>Таблица Кэли</h2>
            </div>
            <span class="grp-table-hint">строка и столбец</span>
          </div>
          <div class="grp-table-scroll">
            <table class="grp-table" style={`--grp-columns: ${group.elements.length}`}>
              <thead>
                <tr>
                  <th class="grp-corner"><Formula tex="\cdot" /></th>
                  {#each group.elements as element (element.id)}
                    <th>
                      <button
                        type="button"
                        class="grp-head-button"
                        class:is-active={selectedElement === element.id}
                        aria-pressed={selectedElement === element.id}
                        aria-label={`Выбрать элемент ${element.label}`}
                        onclick={() => (selectedElement = element.id)}
                      >
                        {@render elementLabel(element)}
                      </button>
                    </th>
                  {/each}
                </tr>
              </thead>
              <tbody>
                {#each group.table as row, rowIndex (group.elements[rowIndex].id)}
                  <tr>
                    <th>
                      <button
                        type="button"
                        class="grp-head-button"
                        class:is-active={selectedElement === rowIndex}
                        aria-pressed={selectedElement === rowIndex}
                        aria-label={`Выбрать элемент ${group.elements[rowIndex].label}`}
                        onclick={() => (selectedElement = rowIndex)}
                      >
                        {@render elementLabel(group.elements[rowIndex])}
                      </button>
                    </th>
                    {#each row as result, columnIndex (columnIndex)}
                      <td>
                        <button
                          type="button"
                          class="grp-cell"
                          class:is-cross={selectedElement === rowIndex || selectedElement === columnIndex}
                          class:is-result={selectedElement === result}
                          title={`${group.elements[rowIndex].label} · ${group.elements[columnIndex].label} = ${group.elements[result].label}`}
                          aria-label={`${group.elements[rowIndex].label} умножить на ${group.elements[columnIndex].label} равно ${group.elements[result].label}`}
                          onclick={() => (selectedElement = result)}
                        >
                          {@render elementLabel(group.elements[result])}
                        </button>
                      </td>
                    {/each}
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <p class="grp-note">Нажмите на заголовок или клетку, чтобы выбрать элемент и увидеть его порядок и циклическую подгруппу.</p>
        </Panel>

        <div class="grp-side">
          <Panel class="grp-element-panel" help={elementHelp}>
            <div class="eyebrow">Выбранный элемент</div>
            <div class="grp-selected-head">
              <span class="grp-selected-symbol">{@render elementLabel(group.elements[selectedElement])}</span>
              <div class="grp-selected-meta">
                <b>порядок элемента: {selectedOrder}</b>
                <span>Порядок элемента делит размер группы: {selectedOrder} делит {group.elements.length}</span>
              </div>
            </div>
            <div class="grp-power-box">
              <span class="control-label">Степени элемента: <MathText text={"$g^0, g^1, \\dots$"} /></span>
              <div class="grp-chip-row">
                {#each elementPowers as elementId, exponent (exponent)}
                  <span class="grp-inline-power">
                    <small><Formula tex={exponent === 0 ? "g^0" : exponent === 1 ? "g" : `g^{${exponent}}`} /></small>
                    <span class="grp-chip">{@render elementLabel(group.elements[elementId])}</span>
                  </span>
                  {#if exponent < elementPowers.length - 1}<span class="grp-arrow">→</span>{/if}
                {/each}
              </div>
            </div>
            <div class="grp-cyclic-box">
              <div class="grp-inline-heading">
                <h3>Циклическая подгруппа <MathText text={"$\\langle g \\rangle$"} /></h3>
                <span class="grp-badge">{cyclicSubgroup.length} элем.</span>
              </div>
              <div class="grp-chip-row">
                {#each cyclicSubgroup as elementId (elementId)}
                  <span class="grp-chip is-accent">{@render elementLabel(group.elements[elementId])}</span>
                {/each}
              </div>
              <p class="grp-note">
                {#if isGenerator}
                  Элемент порождает всю группу: это образующий.
                {:else}
                  Степени выбранного элемента образуют подгруппу размера {cyclicSubgroup.length}; в группе есть элементы и вне неё.
                {/if}
              </p>
            </div>
          </Panel>

          <Panel class="grp-orders-panel">
            <div class="eyebrow">Порядки элементов</div>
            <div class="grp-order-grid">
              {#each sortedElements as element (element.id)}
                <button
                  type="button"
                  class="grp-order-chip"
                  class:is-active={selectedElement === element.id}
                  aria-pressed={selectedElement === element.id}
                  onclick={() => (selectedElement = element.id)}
                >
                  <span class="grp-order-name">{@render elementLabel(element)}</span>
                  <small>порядок {group.orders[element.id]}</small>
                </button>
              {/each}
            </div>
            <p class="grp-note">Все порядки делят {group.elements.length}: это первое следствие теоремы Лагранжа.</p>
          </Panel>
        </div>
      </div>
    </div>
  {:else}
    <div class="grp-tab-panel" role="tabpanel" id="panel-groups-subgroups" aria-labelledby="tab-groups-subgroups">
      <div class="grp-subgroup-layout">
        <Panel class="grp-generators-panel" help={subgroupHelp}>
          <div class="panel-head">
            <div>
              <div class="eyebrow">Генераторы</div>
              <h2>Подгруппа <MathText text="$H$" /></h2>
            </div>
            <span class="grp-badge"><MathText text={`$|H| = ${currentSubgroupElements.length}$`} /></span>
          </div>
          <p class="grp-note">Отметьте элементы, которые порождают подгруппу; пустой набор даёт тривиальную подгруппу <MathText text={"$\\{e\\}$"} />.</p>
          <div class="grp-generator-grid">
            {#each group.elements as element (element.id)}
              <button
                type="button"
                class="grp-generator-chip"
                class:is-active={generators.includes(element.id)}
                aria-pressed={generators.includes(element.id)}
                aria-label={`Генератор ${element.label}`}
                onclick={() => toggleGenerator(element.id)}
              >
                {@render elementLabel(element)}
              </button>
            {/each}
          </div>
          <div class="grp-equation-box">
            <span class="grp-eq-prefix"><Formula tex="H = \langle" /></span>
            {#if generatedLabels.length === 0}
              <span class="grp-plain">∅</span>
            {:else}
              {#each generators as elementId, index (elementId)}
                {#if index > 0}<span class="grp-comma">,</span>{/if}
                {@render elementLabel(group.elements[elementId])}
              {/each}
            {/if}
            <span class="grp-eq-prefix"><Formula tex="\rangle" /></span>
          </div>
          <div class="grp-h-elements">
            <span class="control-label">Элементы <MathText text="$H$" /></span>
            <div class="grp-chip-row">
              {#each currentSubgroupElements as elementId (elementId)}
                <span class="grp-chip is-accent">{@render elementLabel(group.elements[elementId])}</span>
              {/each}
            </div>
          </div>
          <div class="grp-lagrange-box">
            <Formula tex={"|G| = [G : H] \\cdot |H|"} />
            <span><Formula tex={`${lagrange.groupSize} = ${lagrange.index} \\cdot ${lagrange.subgroupSize}`} /></span>
            <span class="grp-check">{lagrange.productOk ? "✓ Лагранж выполнен" : "× не подгруппа"}</span>
          </div>
        </Panel>

        <Panel class="grp-cosets-panel" help={cosetHelp}>
          <div class="panel-head">
            <div>
              <div class="eyebrow">Разбиение группы</div>
              <h2>Смежные классы <MathText text="$aH$" /></h2>
            </div>
            <span class="grp-badge"><MathText text={`$[G : H] = ${lagrange.index}$`} /></span>
          </div>
          <p class="grp-note"><MathText text="Каждый класс — сдвиг подгруппы $H$ на представителя $a$. Классы не пересекаются и покрывают всю группу." /></p>
          <div class="grp-coset-list">
            {#each cosets as coset, index (coset.representative)}
              <div
                class={`grp-coset grp-coset-${index % 8}`}
                class:is-selected={index === selectedCosetIndex}
              >
                <div class="grp-coset-head">
                  <span class="grp-coset-rep">
                    <span class="grp-coset-rep-name">{@render elementLabel(group.elements[coset.representative])}</span>
                    <small><Formula tex="H" /></small>
                  </span>
                  <span class="grp-coset-size">{coset.elements.length} элем.</span>
                </div>
                <div class="grp-chip-row">
                  {#each coset.elements as elementId (elementId)}
                    <span class="grp-chip">{@render elementLabel(group.elements[elementId])}</span>
                  {/each}
                </div>
              </div>
            {/each}
          </div>
          <p class="grp-note">{lagrange.index} классов по {lagrange.subgroupSize} элементов дают {lagrange.groupSize} элементов группы.</p>
        </Panel>
      </div>

      <Panel class="grp-all-subgroups-panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Решётка подгрупп</div>
            <h2>Все подгруппы группы</h2>
          </div>
          <span class="grp-badge">{subgroups.length} подгрупп</span>
        </div>
        <h3 class="grp-lattice-title">Решётка включений</h3>
        <div class="grp-lattice-scroll">
          <svg
            class="grp-lattice"
            viewBox={`0 0 ${lattice.width} ${lattice.height}`}
            role="group"
            aria-label={`Решётка подгрупп группы ${group.name}: выше — большие подгруппы, клик по вершине выбирает подгруппу`}
          >
            {#each lattice.edges as edge (edge.from + ">" + edge.to)}
              <line
                class={`grp-lattice-edge${edge.from === currentSubgroupKey || edge.to === currentSubgroupKey ? " is-active" : ""}`}
                x1={edge.x1}
                y1={edge.y1}
                x2={edge.x2}
                y2={edge.y2}
              />
            {/each}
            {#each latticeNodes as node (node.key)}
              <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
              <g
                class={`grp-lattice-node${node.key === currentSubgroupKey ? " is-active" : ""}`}
                transform={`translate(${node.x} ${node.y})`}
                role="button"
                tabindex="0"
                aria-pressed={node.key === currentSubgroupKey}
                aria-label={`Подгруппа порядка ${node.size}: ${node.caption}`}
                data-subgroup-key={node.key}
                onclick={() => chooseLatticeSubgroup(node.key)}
                onkeydown={(event) => handleLatticeKey(event, node.key)}
              >
                <rect x="-68" y="-21" width="136" height="42" rx="8" />
                <text class="grp-lattice-size" x="0" y="-3" text-anchor="middle">|H| = {node.size}</text>
                <text class="grp-lattice-caption" x="0" y="13" text-anchor="middle">{node.caption}</text>
              </g>
            {/each}
          </svg>
        </div>
        <p class="grp-note">
          Линия соединяет подгруппы, между которыми нет промежуточной; выше стоят большие подгруппы.
          Клик по вершине выбирает её генераторы и пересчитывает смежные классы.
        </p>
        <div class="grp-subgroup-grid">
          {#each subgroups as subgroup (subgroup.key)}
            <button
              type="button"
              class="grp-subgroup-card"
              class:is-active={subgroup.key === currentSubgroupKey}
              aria-pressed={subgroup.key === currentSubgroupKey}
              onclick={() => chooseSubgroup(subgroup)}
            >
              <span class="grp-subgroup-card-head">
                <b><MathText text={`$|H| = ${subgroup.size}$`} /></b>
                {#if subgroup.key === currentSubgroupKey}<span class="grp-current-label">выбрана</span>{/if}
              </span>
              <span class="grp-subgroup-elements">
                {#each subgroup.elements as elementId (elementId)}
                  <span class="grp-mini-chip">{@render elementLabel(group.elements[elementId])}</span>
                {/each}
              </span>
              <span class="grp-subgroup-desc">
                {#if subgroup.size === 1}
                  тривиальная подгруппа
                {:else if subgroup.size === group.elements.length}
                  вся группа
                {:else if subgroup.generators.length > 0}
                  генераторы: {#each subgroup.generators as generatorId, index (generatorId)}{#if index > 0}<span class="grp-comma">,</span>{/if}{@render elementLabel(group.elements[generatorId])}{/each}
                {:else}
                  подгруппа
                {/if}
              </span>
            </button>
          {/each}
        </div>
      </Panel>
    </div>
  {/if}

  <ChallengeCard
    title={"Индекс подгруппы в $\\mathbb{Z}_{12}$"}
    prompt="В группе по сложению рассматривается подгруппа из записи ниже. Найдите её индекс — число смежных классов. Введите целое число."
    formulas={["G = \\mathbb{Z}_{12}", "H = \\langle 4 \\rangle = \\{0, 4, 8\\}"]}
    inputLabel="Индекс $[G : H]$"
    placeholder="число"
    accepted={["4", "четыре"]}
    hint={"Сначала найдите $|H|$ как порядок элемента 4 в $\\mathbb{Z}_{12}$, а затем разделите $|G|$ на $|H|$ по теореме Лагранжа."}
    explanation={"Порядок элемента 4 в $\\mathbb{Z}_{12}$ равен 3: $4, 8, 0$. Значит $|H| = 3$, а $|G| = 12$; по Лагранжу $[\\mathbb{Z}_{12} : H] = 12 / 3 = 4$. Смежные классы $a + H$ образуют четыре блока по три элемента."}
    applyLabel="Показать подгруппу на стенде"
    onApply={applyChallengeScenario}
    help={{
      title: "Как посчитать индекс",
      summary: "Индекс $[G : H]$ — число левых смежных классов в разбиении группы.",
      details: [
        "Циклическая подгруппа $\\langle 4 \\rangle$ состоит из элементов $0$, $4$ и $8$.",
        "Все смежные классы равны по размеру и не пересекаются, поэтому $|G| = [G : H] \\cdot |H|$.",
        "Кнопка «Показать подгруппу на стенде» выберет группу $\\mathbb{Z}_{12}$, соберёт $H$ из генератора $4$ и откроет разбиение на смежные классы.",
      ],
    }}
  />
</div>
