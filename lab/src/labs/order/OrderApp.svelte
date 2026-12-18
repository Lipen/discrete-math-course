<script>
  import Formula from "../shared/Formula.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import * as Order from "../../domain/order";
  import { layoutHasse } from "../../domain/order-layout";
  import * as Sets from "../../domain/sets";

  const sizeOptions = [
    { id: "3", label: "3" },
    { id: "4", label: "4" },
    { id: "5", label: "5" },
    { id: "6", label: "6" },
  ];
  const witnessOptions = [
    { id: "none", label: "нет" },
    { id: "chain", label: "цепь" },
    { id: "antichain", label: "антицепь" },
    { id: "both", label: "обе" },
  ];

  function divisibility(size) {
    const matrix = Array.from({ length: size }, () => new Array(size).fill(false));
    for (let i = 1; i <= size; i++) {
      for (let j = 1; j <= size; j++) matrix[i - 1][j - 1] = j % i === 0;
    }
    return matrix;
  }

  function diagonal(size) {
    return Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => i === j));
  }

  function randomPoset(size) {
    const order = Array.from({ length: size }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
    const matrix = diagonal(size);
    for (let i = 0; i < size; i++) {
      for (let j = i + 1; j < size; j++) {
        if (Math.random() < 0.34) matrix[order[i] - 1][order[j] - 1] = true;
      }
    }
    return Sets.transitiveClosure(matrix);
  }

  function branchAndIsolate() {
    const matrix = diagonal(4);
    matrix[0][1] = true;
    matrix[0][2] = true;
    return matrix;
  }

  function chainStyle(index) {
    const step = Math.min(Math.max(index, 0), 5);
    return {
      fill: "color-mix(in srgb, var(--accent) " + (8 + step * 3) + "%, var(--card))",
      stroke: "color-mix(in srgb, var(--accent) " + (100 - step * 12) + "%, var(--card))",
    };
  }

  function trimEdge(points, radius) {
    if (points.length < 2) return points;
    const first = points[0];
    const next = points[1];
    const firstLength = Math.hypot(next.x - first.x, next.y - first.y) || 1;
    const start = {
      x: first.x + ((next.x - first.x) / firstLength) * radius,
      y: first.y + ((next.y - first.y) / firstLength) * radius,
    };
    const last = points[points.length - 1];
    const previous = points[points.length - 2];
    const lastLength = Math.hypot(last.x - previous.x, last.y - previous.y) || 1;
    const end = {
      x: last.x - ((last.x - previous.x) / lastLength) * radius,
      y: last.y - ((last.y - previous.y) / lastLength) * radius,
    };
    return [start, ...points.slice(1, -1), end];
  }

  function edgePath(points) {
    return points.map((point, index) => (index ? "L " : "M ") + point.x.toFixed(2) + " " + point.y.toFixed(2)).join(" ");
  }

  let n = $state(4);
  let R = $state(divisibility(4));
  let focus = $state(null);
  let selected = $state([2, 3]);
  let witness = $state("both");

  const properties = $derived(Sets.relationProperties(R));
  const isPoset = $derived(properties.reflexive && properties.antisymmetric && properties.transitive);
  const diagnostics = $derived(Order.orderDiagnostics(R));
  const extrema = $derived(diagnostics.extremals);
  const lattice = $derived(isPoset ? Order.inspectLattice(R) : null);
  const dec = $derived(isPoset ? Order.decompose(R) : null);
  const cover = $derived(isPoset ? Sets.transitiveReduction(R) : null);
  const layout = $derived(cover ? layoutHasse(cover) : null);
  const selectedSet = $derived(new Set(selected));
  const elementNumbers = $derived(Array.from({ length: n }, (_, i) => i + 1));
  const levelIndices = $derived(dec ? Array.from({ length: dec.height }, (_, i) => i) : []);

  const showChain = $derived(witness === "chain" || witness === "both");
  const showAnti = $derived(witness === "antichain" || witness === "both");
  const chainSet = $derived(new Set(dec ? dec.longestChain : []));
  const antiSet = $derived(new Set(dec ? dec.widestAntichain : []));
  const witnessActive = $derived(showChain || showAnti);

  const idleStroke = "color-mix(in srgb, var(--ink) 30%, var(--card))";
  const relatedFill = "color-mix(in srgb, var(--accent) 28%, var(--card))";

  const levelLines = $derived.by(() => {
    if (!layout) return [];
    const seen = new Map();
    for (const node of layout.nodes) {
      if (!seen.has(node.rank)) seen.set(node.rank, node.y);
    }
    return Array.from(seen, ([rank, y]) => ({ rank, y }));
  });

  const coverCount = $derived.by(() => {
    if (!dec || !cover) return "—";
    let count = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) if (cover[i][j]) count++;
    }
    return String(count);
  });

  const subsetState = $derived.by(() => {
    if (!dec) return { kind: "no-poset", chosen: [], lower: [], upper: [], glb: null, lub: null };
    const chosen = [...selected].sort((a, b) => a - b);
    if (!chosen.length) return { kind: "empty", chosen, lower: [], upper: [], glb: null, lub: null };
    const lower = [];
    const upper = [];
    for (let x = 1; x <= n; x++) {
      if (chosen.every((s) => R[x - 1][s - 1])) lower.push(x);
      if (chosen.every((s) => R[s - 1][x - 1])) upper.push(x);
    }
    const glb = lower.find((x) => lower.every((y) => R[x - 1][y - 1])) ?? null;
    const lub = upper.find((x) => upper.every((y) => R[y - 1][x - 1])) ?? null;
    return { kind: "ready", chosen, lower, upper, glb, lub };
  });

  const subsetKindText = $derived.by(() => {
    if (!dec || subsetState.kind !== "ready") return "";
    const chosen = subsetState.chosen;
    if (chosen.length === 1) {
      return "Один элемент — и цепь, и антицепь; для оценки нужно два.";
    }
    if (Order.isChain(R, chosen)) {
      const tight = chosen.length === dec.height;
      return (
        "S — цепь длины " +
        chosen.length +
        ". Высота не меньше " +
        chosen.length +
        (tight ? ". Это максимум: высота = " + dec.height : "") +
        "."
      );
    }
    if (Order.isAntichain(R, chosen)) {
      const tight = chosen.length === dec.width;
      return (
        "S — антицепь размера " +
        chosen.length +
        ". Ширина не меньше " +
        chosen.length +
        (tight ? ". Это максимум: ширина = " + dec.width : "") +
        "."
      );
    }
    return "S не цепь и не антицепь: внутри есть и сравнимая, и несравнимая пара.";
  });

  const presetNote = $derived.by(() => {
    if (!isPoset || n !== 5) return "";
    if (sameOrder(R, Order.presetM3())) {
      return "M3: 1 = 0, 2, 3, 4 — три попарно несравнимых средних, 5 = 1.";
    }
    if (sameOrder(R, Order.presetN5())) {
      return "N5: 1 = 0, 2 = a, 3 = b, 4 = c, 5 = 1; c несравним с a и b.";
    }
    return "";
  });

  function setSize(value) {
    const size = Number(value);
    if (size === n) return;
    n = size;
    focus = null;
    R = divisibility(n);
    selected = [2, 3].filter((x) => x <= n);
  }

  function setWitness(value) {
    witness = value;
  }

  function toggleSelected(value) {
    selected = selected.includes(value)
      ? selected.filter((x) => x !== value)
      : [...selected, value].sort((a, b) => a - b);
  }

  function toggleRelation(i, j) {
    R = R.map((row, ri) =>
      ri === i ? row.map((cell, cj) => (cj === j ? !cell : cell)) : row,
    );
  }

  function applyDivisors() {
    focus = null;
    R = divisibility(n);
  }

  function applyIdentity() {
    focus = null;
    R = diagonal(n);
  }

  function applyWidthHeight() {
    n = 4;
    focus = null;
    R = branchAndIsolate();
    selected = [2, 3];
  }

  function applyM3() {
    n = 5;
    focus = null;
    R = Order.presetM3();
    selected = [2, 3];
  }

  function applyN5() {
    n = 5;
    focus = null;
    R = Order.presetN5();
    selected = [2, 4];
  }

  function applyRandom() {
    focus = null;
    R = randomPoset(n);
  }

  function inWitness(index) {
    return (showChain && chainSet.has(index + 1)) || (showAnti && antiSet.has(index + 1));
  }

  function hasseAriaLabel(i) {
    if (!dec) return "";
    const comparableList = [];
    for (let j = 0; j < n; j++) {
      if (j !== i && (R[i][j] || R[j][i])) comparableList.push(j + 1);
    }
    const marks = [
      selectedSet.has(i + 1) ? "выбран" : "",
      showChain && chainSet.has(i + 1) ? "в длинной цепи" : "",
      showAnti && antiSet.has(i + 1) ? "в широкой антицепи" : "",
    ].filter((mark) => mark.length > 0);
    return (
      "Элемент " +
      (i + 1) +
      ", цепь C" +
      (dec.chainOf[i] + 1) +
      ", уровень L" +
      (dec.levelOf[i] + 1) +
      (marks.length ? ", " + marks.join(", ") : "") +
      (comparableList.length ? ", сравним с " + comparableList.join(", ") : ", не сравним ни с кем")
    );
  }

  function rookClass(value) {
    const classes = ["ord-rook"];
    if (selectedSet.has(value)) classes.push("is-selected");
    if (showChain && chainSet.has(value)) classes.push("is-chain");
    if (showAnti && antiSet.has(value)) classes.push("is-antichain");
    return classes.join(" ");
  }

  function rookLabel(value, row, level) {
    const marks = [
      selectedSet.has(value) ? "выбран" : "",
      showChain && chainSet.has(value) ? "в длинной цепи" : "",
      showAnti && antiSet.has(value) ? "в широкой антицепи" : "",
    ].filter((mark) => mark.length > 0);
    return (
      "Элемент " +
      value +
      ", цепь C" +
      (row + 1) +
      ", уровень L" +
      (level + 1) +
      (marks.length ? ", " + marks.join(", ") : "")
    );
  }

  function pairList(pairs) {
    return pairs.length ? pairs.map(([from, to]) => `${from}→${to}`).join(", ") : "∅";
  }

  function setList(values) {
    return values.length ? `{${values.join(", ")}}` : "∅";
  }

  function sameOrder(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      for (let j = 0; j < a.length; j++) {
        if (a[i][j] !== b[i][j]) return false;
      }
    }
    return true;
  }

  function strictPairTex(pairs) {
    if (!pairs.length) return "\\varnothing";
    return `\\{${pairs.map(([from, to]) => `${from}<${to}`).join(",\\ ")}\\}`;
  }

  function roleLabel(role) {
    if (role === "minimal") return "минимальный";
    if (role === "maximal") return "максимальный";
    if (role === "least") return "наименьший";
    return "наибольший";
  }

  function missingText(pair) {
    const parts = [];
    if (pair.meet === null) parts.push(`нет meet (нижние ${setList(pair.lower)})`);
    if (pair.join === null) parts.push(`нет join (верхние ${setList(pair.upper)})`);
    return parts.join("; ");
  }

  function latticeClassText(report) {
    if (!report.isLattice) return "Не решётка: не у каждой пары есть meet и join.";
    if (report.classification === "distributive") {
      return "Дистрибутивная решётка: оба закона выполняются на всех тройках.";
    }
    if (report.classification === "modular-not-distributive") {
      return "Модулярная, но не дистрибутивная решётка: модулярный закон выполняется, дистрибутивность нарушена.";
    }
    return "Немодулярная решётка: модулярный закон нарушен, значит и дистрибутивность тоже.";
  }
</script>

<div class="order-page">
  <section class="ord-stage">
    <div class="ord-toolbar">
      <div class="field">
        <span class="field-label">Элементов</span>
        <div id="size">
          <Segmented options={sizeOptions} value={String(n)} onChange={setSize} label="Число элементов" />
        </div>
      </div>
      <div class="ord-actions">
        <button type="button" id="divisors" onclick={applyDivisors}>Порядок делителей</button>
        <button type="button" id="identity" onclick={applyIdentity}>Только диагональ</button>
        <button
          type="button"
          id="width-height"
          title={"1 < 2, 1 < 3, элемент 4 ни с кем не сравним"}
          onclick={applyWidthHeight}
        >Шире высоты</button>
        <button
          type="button"
          id="preset-m3"
          title={"M3: 0 ниже трёх попарно несравнимых средних, выше 1; решётка модулярна, но не дистрибутивна"}
          onclick={applyM3}
        >M3 (ромб)</button>
        <button
          type="button"
          id="preset-n5"
          title={"N5: 0 < a < b < 1 и 0 < c < 1; решётка не модулярна"}
          onclick={applyN5}
        >N5 (пентагон)</button>
        <button type="button" id="random-order" onclick={applyRandom}>Случайный порядок</button>
      </div>
      <div class="ord-metrics" aria-label="Метрики порядка">
        <span><b id="order-elements">{n}</b> элементов</span>
        <span><b id="order-covers">{coverCount}</b> покрытий</span>
        <span><b id="order-height">{dec ? dec.height : "—"}</b> высота</span>
        <span><b id="order-width">{dec ? dec.width : "—"}</b> ширина</span>
      </div>
    </div>

    <div class="ord-workbench">
      <article class="ord-panel ord-map">
        <header class="ord-panel-head">
          <div>
            <span class="panel-kicker">01 / Диаграмма</span>
            <h2>Хассе</h2>
          </div>
          <div class="ord-legend">
            <span><i class="lg-chain"></i>цвет цепи</span>
            <span><i class="lg-level"></i>уровень</span>
            <span><i class="lg-selected"></i>S</span>
            <span><i class="lg-cover"></i>покрытие</span>
          </div>
        </header>
        <div class="graph-wrap ord-hasse" id="hasse">
          {#if !dec}
            <p class="muted">
              Отношение не является частичным порядком. Диаграмма Хассе не строится, пока не исправлены свойства.
            </p>
          {:else if layout}
            <svg
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              role="group"
              aria-label="Диаграмма Хассе"
            >
              {#each levelLines as line (line.rank)}
                <line
                  x1="18"
                  x2={layout.width - 10}
                  y1={line.y}
                  y2={line.y}
                  class="ord-level-line"
                  aria-hidden="true"
                />
                <text x="8" y={line.y - 7} class="ord-level-label" aria-hidden="true">L{line.rank + 1}</text>
              {/each}
              {#each layout.edges as edge (edge.from + ":" + edge.to)}
                {@const touches = focus !== null && (edge.from === focus || edge.to === focus)}
                {@const edgeInWitness = inWitness(edge.from) || inWitness(edge.to)}
                {@const edgeOpacity = witnessActive && !edgeInWitness ? 0.22 : focus !== null && !touches ? 0.32 : 1}
                <path
                  d={edgePath(trimEdge(edge.points, 23))}
                  class="ord-edge"
                  data-from={edge.from + 1}
                  data-to={edge.to + 1}
                  data-route={edge.points.length}
                  style={`stroke:${touches ? "var(--accent)" : idleStroke};stroke-width:${touches ? 2.6 : 1.6};opacity:${edgeOpacity}`}
                />
              {/each}
              {#each layout.nodes as point, i (i)}
                {@const palette = chainStyle(dec.chainOf[i] ?? 0)}
                {@const isFocus = focus === i}
                {@const comparable = focus === null ? false : Boolean(R[focus][i] || R[i][focus])}
                {@const isSelected = selectedSet.has(i + 1)}
                {@const isChainNode = showChain && chainSet.has(i + 1)}
                {@const isAntiNode = showAnti && antiSet.has(i + 1)}
                {@const kept = isChainNode || isAntiNode || isSelected}
                {@const opacity = isFocus ? 1 : witnessActive && !kept ? 0.3 : focus !== null && !comparable ? 0.4 : 1}
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="21"
                  style={`cursor:pointer;fill:${isFocus ? "var(--ink)" : comparable ? relatedFill : palette.fill};stroke:${isFocus || comparable ? "var(--accent)" : palette.stroke};stroke-width:${isFocus ? 3 : comparable ? 2.4 : 1.6};opacity:${opacity}`}
                />
                <text
                  x={point.x}
                  y={point.y + 5}
                  text-anchor="middle"
                  font-family="var(--mono)"
                  font-size="13"
                  font-weight="700"
                  style={`fill:${isFocus ? "var(--card)" : "var(--ink)"};opacity:${opacity};font-weight:${isFocus || comparable ? 800 : 700}`}
                >{i + 1}</text>
                {#if isSelected}
                  <rect
                    x={point.x - 7}
                    y={point.y + 12}
                    width="14"
                    height="2.6"
                    rx="1.3"
                    class="selected ord-s-underline"
                    aria-hidden="true"
                  />
                {/if}
                {#if isChainNode}
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r="23.5"
                    class="ord-witness-ring chain"
                    aria-hidden="true"
                  />
                {/if}
                {#if isAntiNode}
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={isChainNode ? 26.5 : 23.5}
                    class="ord-witness-ring anti"
                    aria-hidden="true"
                  />
                {/if}
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="23"
                  fill="transparent"
                  tabindex="0"
                  role="img"
                  style="cursor:pointer"
                  data-focus-key={`hasse-${i + 1}`}
                  aria-label={hasseAriaLabel(i)}
                  onmouseenter={() => (focus = i)}
                  onmouseleave={(event) => {
                    if (document.activeElement !== event.currentTarget) focus = null;
                  }}
                  onfocus={() => (focus = i)}
                  onblur={() => (focus = null)}
                />
              {/each}
            </svg>
          {/if}
        </div>
        <p class="hint">
          Ребро соединяет только покрытие. Цвет вершины — её цепь в разбиении Дилуорса, горизонтальная линия — уровень
          Мирского. Наведение подсвечивает сравнимые элементы, выбранные в S подчёркнуты.
        </p>
      </article>

      <article class="ord-panel ord-editor">
        <header class="ord-panel-head">
          <div>
            <span class="panel-kicker">02 / Матрица</span>
            <h2>i ≤ j</h2>
          </div>
          <span class="ord-hint">рефлексивность, антисимметрия, транзитивность</span>
        </header>
        <div id="matrix">
          <table class="bit-matrix">
            <thead>
              <tr>
                <th></th>
                {#each elementNumbers as j (j)}
                  <th>{j}</th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each elementNumbers as i (i)}
                <tr>
                  <th>{i}</th>
                  {#each elementNumbers as j (j)}
                    {@const value = R[i - 1][j - 1]}
                    <td class={i === j ? "diag" : ""}>
                      <button
                        type="button"
                        class={value ? "on" : ""}
                        aria-label={`(${i},${j})`}
                        aria-pressed={value}
                        data-focus-key={`ord-${i - 1}-${j - 1}`}
                        onclick={() => toggleRelation(i - 1, j - 1)}
                      >{value ? "1" : "0"}</button>
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <div class="ord-props" id="properties">
          <span class={`pill ${properties.reflexive ? "ok" : "no"}`}>рефлексивно</span>
          <span class={`pill ${properties.antisymmetric ? "ok" : "no"}`}>антисимметрично</span>
          <span class={`pill ${properties.transitive ? "ok" : "no"}`}>транзитивно</span>
        </div>
        <div
          class={`status ${isPoset ? "ok" : "bad"}`}
          id="kind"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >{isPoset
          ? diagnostics.linear
            ? "Линейный (полный) порядок: все пары сравнимы. Диаграмма Хассе построена."
            : "Частичный порядок. Диаграмма Хассе построена."
          : "Это не частичный порядок: исправьте свойства."}</div>
      </article>
    </div>

    <section class="ord-duality" aria-labelledby="duality-title">
      <header class="ord-panel-head">
        <div>
          <span class="panel-kicker">03 / Разложения</span>
          <h2 id="duality-title">Высота и ширина</h2>
        </div>
        <div id="witness">
          <Segmented options={witnessOptions} value={witness} onChange={setWitness} label="Свидетели" />
        </div>
      </header>
      <p class="hint">
        Строки — цепи Дилуорса (из максимального паросочетания), столбцы — уровни Мирского. Цепь берёт не больше одной
        клетки из столбца, антицепь — не больше одной из строки.
      </p>
      <div class="ord-duality-body">
        <div class="ord-grid-wrap">
          <table
            class="ord-rook-table"
            id="duality-grid"
            aria-label="Сетка разложений: строки — цепи, столбцы — уровни"
          >
            {#if dec}
              <thead>
                <tr>
                  <th scope="col" class="ord-corner">C \ L</th>
                  {#each dec.levels as level, index (index)}
                    {@const marked = showChain && level.some((value) => chainSet.has(value))}
                    <th scope="col" class={marked ? "ord-level-head is-chain-col" : "ord-level-head"}>
                      <span class="ord-level-name">L{index + 1}</span>
                      <span class="ord-level-size">{level.length}</span>
                    </th>
                  {/each}
                </tr>
              </thead>
              <tbody>
                {#each dec.chains as chain, row (row)}
                  {@const marked = showAnti && chain.some((value) => antiSet.has(value))}
                  <tr class="ord-chain-row" style={`--chain:${chainStyle(row).stroke}`}>
                    <th scope="row" class={marked ? "ord-chain-head is-antichain-row" : "ord-chain-head"}>
                      <span class="ord-chain-dot" aria-hidden="true"></span>
                      <span class="ord-chain-name">C{row + 1}</span>
                      <span class="ord-chain-len">|C|={chain.length}</span>
                    </th>
                    {#each levelIndices as level (level)}
                      {@const value = chain.find((item) => dec.levelOf[item - 1] === level)}
                      <td class="ord-rook-cell">
                        {#if value !== undefined}
                          <button
                            type="button"
                            class={rookClass(value)}
                            aria-pressed={selectedSet.has(value)}
                            aria-label={rookLabel(value, row, level)}
                            data-focus-key={`ord-grid-${value}`}
                            onclick={() => toggleSelected(value)}
                          >{value}</button>
                        {/if}
                      </td>
                    {/each}
                  </tr>
                {/each}
              </tbody>
            {/if}
          </table>
        </div>
        <div class="ord-duality-side">
          <div class="ord-witness-lines" id="witness-lines">
            {#if !dec}
              <p class="hint">Свидетели появятся, когда свойства выполняются.</p>
            {:else if witness === "none"}
              <p class="hint">Свидетели скрыты.</p>
            {:else}
              {#if showChain}
                <div class="ord-witness-line">
                  <span class="ord-witness-mark chain" aria-hidden="true"></span>
                  <span>
                    <b>Цепь</b>
                    {dec.longestChain.join(" < ")}. Длина {dec.height}, по одной клетке
                    {dec.height === 1 ? "в единственном столбце" : `в каждом из ${dec.height} столбцов`}.
                  </span>
                </div>
              {/if}
              {#if showAnti}
                <div class="ord-witness-line">
                  <span class="ord-witness-mark antichain" aria-hidden="true"></span>
                  <span>
                    <b>Антицепь</b>
                    {dec.widestAntichain.join(", ")}. Размер {dec.width}, по одной клетке
                    {dec.chains.length === 1 ? "в единственной строке" : `в каждой из ${dec.chains.length} строк`}.
                  </span>
                </div>
              {/if}
            {/if}
          </div>
          <div class="ord-proof" id="dilworth-certificate" aria-live="polite">
            {#if !dec}
              <p class="hint" style="margin: 0">
                Сертификат Дилуорса появится, когда отношение станет частичным порядком.
              </p>
            {:else}
              <div style="display: grid; gap: 8px">
                <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px">
                  <b>Сертификат Дилуорса</b>
                  <span class={`pill ${dec.certificate.optimal ? "ok" : "no"}`}>
                    {dec.certificate.optimal ? "оптимум подтверждён" : "проверка не сходится"}
                  </span>
                </div>
                <div class="formula-box" style="color: var(--ink)">
                  <div>M = {pairList(dec.certificate.matching)}</div>
                  <div>
                    |M| = {dec.certificate.matching.length}; n − |M| = {n} − {dec.certificate.matching.length} =
                    {dec.certificate.chains.length}
                  </div>
                  <div>A = {setList(dec.certificate.antichain)}; |A| = {dec.certificate.antichain.length}</div>
                </div>
                <div>
                  {#each dec.certificate.chains as chain, row (row)}
                    <div class="ord-witness-line">
                      <span
                        class="ord-chain-dot"
                        style={`--chain:${chainStyle(row).stroke}`}
                        aria-hidden="true"
                      ></span>
                      <span>
                        <b>C{row + 1}</b>
                        {chain.join(" < ")}; A ∩ C{row + 1} = {setList(dec.certificate.chainHits[row])}
                      </span>
                    </div>
                  {/each}
                </div>
                <div>
                  <b>Почему это оптимум.</b>
                  Паросочетание в двудольном графе сравнений <Formula tex={"i_L \\to j_R"} /> (<Formula tex="i < j" />) склеивает
                  {dec.certificate.chains.length} цепей, а антицепь A пересекает каждую строку ровно один раз.
                  Значит, любое разбиение на цепи содержит не меньше |A| = {dec.width} цепей; построенное разбиение
                  содержит {dec.certificate.chains.length}, поэтому минимум равен ширине. Столбцы сетки — уровни
                  Мирского (антицепи), поэтому цепь берёт не больше одной клетки из столбца: её длина не больше
                  {dec.height}. Цепь {dec.longestChain.join(" < ")} занимает
                  {dec.height === 1 ? "единственный столбец" : `все ${dec.height} столбцов`}, значит высота = {dec.height}.
                </div>
              </div>
            {/if}
          </div>
        </div>
      </div>
      <div
        class={dec ? "status" : "status warn"}
        id="duality-status"
        hidden={dec !== null}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >{dec ? "" : "Разложения определены только для частичного порядка."}</div>
    </section>
  </section>

  <section class="ord-inspector">
    <article class="ord-panel ord-subset-panel">
      <header class="ord-panel-head">
        <div>
          <span class="panel-kicker">04 / Подмножество</span>
          <h2>S и границы</h2>
        </div>
        <span class="ord-hint">нажмите, чтобы включить или исключить</span>
      </header>
      <div class="toggle-grid" id="subset">
        {#each elementNumbers as value (value)}
          <button
            type="button"
            class={`toggle-chip${selectedSet.has(value) ? " on" : ""}`}
            aria-label={`Элемент ${value}${selectedSet.has(value) ? ", выбран" : ", не выбран"}`}
            aria-pressed={selectedSet.has(value)}
            data-focus-key={`ord-sub-${value}`}
            onclick={() => toggleSelected(value)}
          >{value}</button>
        {/each}
      </div>
      <div class="metric-row" id="bound-metrics">
        {#if dec && subsetState.kind === "ready"}
          <div class="metric">
            <span class="k">|S|</span>
            <span class="v">{subsetState.chosen.length}</span>
          </div>
          <div class="metric">
            <span class="k">нижних</span>
            <span class="v">{subsetState.lower.length}</span>
          </div>
          <div class="metric">
            <span class="k">верхних</span>
            <span class="v">{subsetState.upper.length}</span>
          </div>
        {/if}
      </div>
      <div id="bounds">
        {#if !dec}
          <p class="hint">Границы определены для частичного порядка.</p>
        {:else if subsetState.kind === "empty"}
          <p class="hint">Выберите хотя бы один элемент.</p>
        {:else}
          <div class="ord-subset-kind">{subsetKindText}</div>
          <p class="hint">{`Подмножество S = {${subsetState.chosen.join(", ")}}`}</p>
          <div class="formula-box">
            <Formula
              tex={`\\text{нижние} = \\{${subsetState.lower.join(",")}\\},\\quad \\text{верхние} = \\{${subsetState.upper.join(",")}\\}`}
            />
          </div>
          <p class="hint">
            {subsetState.glb
              ? `Наибольшая нижняя граница: ${subsetState.glb}.`
              : "Наибольшей нижней границы нет."}
          </p>
          <p class="hint">
            {subsetState.lub
              ? `Наименьшая верхняя граница: ${subsetState.lub}.`
              : "Наименьшей верхней границы нет."}
          </p>
        {/if}
      </div>
    </article>

    <article class="ord-panel ord-extrema-panel">
      <header class="ord-panel-head">
        <div>
          <span class="panel-kicker">05 / Вид и крайние</span>
          <h2>Строгий порядок и крайние</h2>
        </div>
      </header>
      <div class="ord-kind" id="order-kind">
        <div class="ord-props">
          <span
            class={`pill ${diagnostics.linear ? "ok" : isPoset ? "info" : "no"}`}
            id="linear-status"
          >{diagnostics.linear ? "линейный (полный)" : isPoset ? "не линейный" : "не частичный порядок"}</span>
          <span class="pill info" id="strict-count">R_&lt;: {diagnostics.strictPairs.length} пар</span>
        </div>
        <div class="formula-box" id="strict-derivative">
          <Formula
            tex={`R_{<} = R \\setminus \\mathrm{id} = ${strictPairTex(diagnostics.strictPairs)}`}
          />
        </div>
      </div>
      <div id="extrema">
        {#if !isPoset}
          <p class="hint">Крайние элементы определены для частичного порядка.</p>
        {:else}
          <div class="formula-box">
            <Formula
              tex={`\\min = \\{${extrema.minimal.join(",")}\\},\\quad \\max = \\{${extrema.maximal.join(",")}\\}`}
            />
          </div>
          <table class="ord-extrema-table" id="extremals-table" aria-label="Четыре вида крайних элементов">
            <thead>
              <tr>
                <th scope="col">Понятие</th>
                <th scope="col">Элементы</th>
                <th scope="col">Есть</th>
                <th scope="col">Единств.</th>
              </tr>
            </thead>
            <tbody>
              {#each extrema.rows as row (row.role)}
                <tr>
                  <th scope="row">{roleLabel(row.role)}</th>
                  <td class="mono">{setList(row.elements)}</td>
                  <td>
                    <span class={`pill ${row.exists ? "ok" : "no"}`}>{row.exists ? "да" : "нет"}</span>
                  </td>
                  <td>
                    <span class={`pill ${row.unique ? "ok" : row.exists ? "warn" : ""}`}>
                      {row.unique ? "да" : row.exists ? "нет" : "—"}
                    </span>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}
      </div>
      <p class="hint">
        Строгий порядок R_&lt; = R \ id получается снятием диагонали; если любая пара сравнима, порядок линейный.
        Минимальные и максимальные элементы локальны: их может быть несколько. Наименьший и наибольший сравниваются со
        всеми и, если существуют, единственны.
      </p>
    </article>
  </section>

  <section class="ord-lattice" aria-labelledby="lattice-title">
    <article class="ord-panel ord-lattice-panel">
      <header class="ord-panel-head">
        <div>
          <span class="panel-kicker">06 / Решётка</span>
          <h2 id="lattice-title">Meet, join и законы</h2>
        </div>
        <span class={`pill ${lattice?.isLattice ? "ok" : "no"}`} id="lattice-status">
          {lattice ? (lattice.isLattice ? "решётка" : "не решётка") : "не ЧУМ"}
        </span>
      </header>
      <p class="hint">
        Для каждой пары a ≤ b найдены нижние и верхние грани: meet — наибольшая нижняя, join — наименьшая верхняя. Пара
        без meet или join — свидетель того, что порядок не решётка.
      </p>
      {#if !lattice}
        <p class="hint">Meet, join и законы решётки определены только для частичного порядка.</p>
      {:else}
        {#if presetNote}
          <p class="ord-preset-note" id="preset-note">{presetNote}</p>
        {/if}
        <div class="ord-lattice-body">
          <div class="ord-lattice-pairs-wrap">
            <table class="ord-lattice-table" id="lattice-pairs" aria-label="Meet и join для всех пар">
              <thead>
                <tr>
                  <th scope="col">a ≤ b</th>
                  <th scope="col">нижние → a ∧ b</th>
                  <th scope="col">верхние → a ∨ b</th>
                </tr>
              </thead>
              <tbody>
                {#each lattice.pairs as pair (`${pair.a}:${pair.b}`)}
                  {@const missing = pair.meet === null || pair.join === null}
                  <tr class={missing ? "is-missing" : ""} data-pair={`${pair.a},${pair.b}`}>
                    <th scope="row">{pair.a} ≤ {pair.b}</th>
                    <td>
                      {setList(pair.lower)} →
                      <b class={pair.meet === null ? "ord-missing" : ""}>
                        {pair.meet === null ? "—" : pair.meet}
                      </b>
                    </td>
                    <td>
                      {setList(pair.upper)} →
                      <b class={pair.join === null ? "ord-missing" : ""}>
                        {pair.join === null ? "—" : pair.join}
                      </b>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          <div class="ord-lattice-side" id="lattice-report">
            <div class="ord-props" id="lattice-badges">
              <span class={`pill ${lattice.isLattice ? "ok" : "no"}`}>
                {lattice.isLattice ? "решётка" : "не решётка"}
              </span>
              <span
                class={`pill ${lattice.isLattice ? (lattice.distributive ? "ok" : "no") : ""}`}
                id="distributive-status"
              >{lattice.isLattice
                ? lattice.distributive
                  ? "дистрибутивная"
                  : "не дистрибутивная"
                : "дистрибутивность —"}</span>
              <span
                class={`pill ${lattice.isLattice ? (lattice.modular ? "ok" : "no") : ""}`}
                id="modular-status"
              >{lattice.isLattice
                ? lattice.modular
                  ? "модулярная"
                  : "не модулярная"
                : "модулярность —"}</span>
            </div>
            <p class="ord-lattice-summary" id="lattice-summary">{latticeClassText(lattice)}</p>
            {#if !lattice.isLattice}
              <div class="ord-lattice-missing" id="lattice-missing">
                <b>Пары без граней</b>
                <ul>
                  {#each lattice.missing as pair (`${pair.a}:${pair.b}`)}
                    <li>
                      <span class="mono">{pair.a}, {pair.b}</span>: {missingText(pair)}
                    </li>
                  {/each}
                </ul>
              </div>
            {:else}
              <div class="ord-law" id="distributivity-law">
                <div class="ord-law-head">
                  <b>Дистрибутивность</b>
                  <span class={`pill ${lattice.distributive ? "ok" : "no"}`}>
                    {lattice.distributive ? "выполняется" : "нарушена"}
                  </span>
                </div>
                {#if lattice.distributive}
                  <p class="hint">a ∧ (b ∨ c) = (a ∧ b) ∨ (a ∧ c) и двойственная форма — на всех тройках.</p>
                {:else if lattice.distributiveWitness}
                  {@const w = lattice.distributiveWitness}
                  <div class="formula-box" id="distributivity-witness">
                    <div>Тройка ({w.a}, {w.b}, {w.c}):</div>
                    {#if w.form === "meet-over-join"}
                      <div>
                        {w.a} ∧ ({w.b} ∨ {w.c}) = {w.lhs} ≠ {w.rhs} = ({w.a} ∧ {w.b}) ∨ ({w.a} ∧ {w.c})
                      </div>
                    {:else}
                      <div>
                        {w.a} ∨ ({w.b} ∧ {w.c}) = {w.lhs} ≠ {w.rhs} = ({w.a} ∨ {w.b}) ∧ ({w.a} ∨ {w.c})
                      </div>
                    {/if}
                  </div>
                {/if}
              </div>
              <div class="ord-law" id="modularity-law">
                <div class="ord-law-head">
                  <b>Модулярность</b>
                  <span class={`pill ${lattice.modular ? "ok" : "no"}`}>
                    {lattice.modular ? "выполняется" : "нарушена"}
                  </span>
                </div>
                {#if lattice.modular}
                  <p class="hint">При a ≤ c верно a ∨ (b ∧ c) = (a ∨ b) ∧ c — на всех тройках.</p>
                {:else if lattice.modularWitness}
                  {@const w = lattice.modularWitness}
                  <div class="formula-box" id="modularity-witness">
                    <div>Тройка a = {w.a}, b = {w.b}, c = {w.c} при {w.a} ≤ {w.c}:</div>
                    <div>{w.a} ∨ ({w.b} ∧ {w.c}) = {w.lhs} ≠ {w.rhs} = ({w.a} ∨ {w.b}) ∧ {w.c}</div>
                  </div>
                {/if}
              </div>
            {/if}
          </div>
        </div>
      {/if}
    </article>
  </section>

  <section class="ord-theory">
    <div class="ord-theory-head">
      <span class="panel-kicker">07 / Справочник</span>
      <p>Что проверяется на этой странице.</p>
    </div>
    <div class="ord-theory-grid">
      <article>
        <h3>Частичный порядок</h3>
        <p>
          Рефлексивность, антисимметричность, транзитивность. Диаграмма Хассе оставляет только покрытия; если свойство
          сломано, разложения не строятся.
        </p>
      </article>
      <article>
        <h3>Уровни (Мирский)</h3>
        <p>
          Минимальные элементы образуют первый уровень, затем следующий. Уровень элемента — длина наибольшей цепи,
          которая в нём заканчивается; число уровней — высота.
        </p>
      </article>
      <article>
        <h3>Цепи (Дилуорс)</h3>
        <p>
          Двудольный граф сравнений: ребро <Formula tex={"i_L \\to j_R"} /> при <Formula tex="i < j" />. Максимальное паросочетание размера m склеивает n − m
          цепей; антицепь ширины w пересекает каждую цепь не более чем один раз. Когда n − m = w, разбиение минимально,
          а строки сетки дают сертификат оптимальности.
        </p>
      </article>
      <article>
        <h3>Границы</h3>
        <p>
          Нижняя граница лежит под каждым элементом S, верхняя — над каждым. Наибольшая нижняя и наименьшая верхняя
          единственны, если существуют.
        </p>
      </article>
      <article>
        <h3>Строгий порядок</h3>
        <p>
          R_&lt; = R \ id убирает диагональ: у частичного порядка строгое отношение иррефлексивно, асимметрично и
          транзитивно. Порядок линеен, если любая пара сравнима; тогда высота равна числу элементов, а ширина — единице.
        </p>
      </article>
      <article>
        <h3>Решётка</h3>
        <p>
          Если у каждой пары есть meet (наибольшая нижняя грань) и join (наименьшая верхняя), порядок — решётка.
          Дистрибутивность — равенство a ∧ (b ∨ c) = (a ∧ b) ∨ (a ∧ c); модулярность требует a ∨ (b ∧ c) = (a ∨ b) ∧ c
          при a ≤ c. M3 нарушает дистрибутивность, N5 — модулярность.
        </p>
      </article>
    </div>
  </section>
</div>
