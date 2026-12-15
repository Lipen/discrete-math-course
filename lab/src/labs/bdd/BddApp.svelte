<script lang="ts">
  import { tick } from "svelte";
  import Formula from "../shared/Formula.svelte";
  import {
    analyzeBdd,
    buildBdd,
    type BddNode,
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

  let presetKey = $state("pairs3");
  let order = $state<number[]>(naturalOrder(PRESETS.pairs3.n));
  let focusId = $state<number | null>(null);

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

  const layout = $derived.by(() => {
    const nodes = model.nodes;
    const levels = new Map<number, BddNode[]>();
    for (const node of nodes) {
      if (!levels.has(node.level)) levels.set(node.level, []);
      levels.get(node.level)?.push(node);
    }
    const maxLevel = nodes.length ? Math.max(...nodes.map((node) => node.level)) : 0;
    const maxCount = Math.max(1, ...Array.from(levels.values()).map((list) => list.length));
    const width = Math.max(820, maxCount * 86 + 160);
    const height = (maxLevel + 2) * 92 + 70;

    const coords = new Map<number, { x: number; y: number }>();
    for (const [level, list] of levels) {
      list.sort((a, b) => a.id - b.id);
      list.forEach((node, index) => {
        coords.set(node.id, {
          x: (width * (index + 1)) / (list.length + 1),
          y: 54 + level * 92,
        });
      });
    }

    const terminalY = height - 54;
    const terminalCoords: Record<number, { x: number; y: number }> = {
      0: { x: width * 0.28, y: terminalY },
      1: { x: width * 0.72, y: terminalY },
    };

    function targetCoords(id: number): { x: number; y: number } | undefined {
      if (id === 0 || id === 1) return terminalCoords[id];
      return coords.get(id);
    }

    const edges: Array<{
      from: number;
      to: number;
      which: "lo" | "hi";
      d: string;
      labelX: number;
      labelY: number;
      label: string;
    }> = [];
    for (const node of nodes) {
      const from = coords.get(node.id);
      if (!from) continue;
      const nodeEdges: Array<["lo" | "hi", number]> = [
        ["lo", node.lo],
        ["hi", node.hi],
      ];
      for (const [which, target] of nodeEdges) {
        const to = targetCoords(target);
        if (!to) continue;
        const midY = (from.y + to.y) / 2;
        edges.push({
          from: node.id,
          to: target,
          which,
          d:
            "M " +
            from.x +
            " " +
            from.y +
            " C " +
            from.x +
            " " +
            midY +
            ", " +
            to.x +
            " " +
            midY +
            ", " +
            to.x +
            " " +
            to.y,
          labelX: (from.x + to.x) / 2 + (which === "lo" ? -8 : 8),
          labelY: midY,
          label: which === "lo" ? "0" : "1",
        });
      }
    }

    function targetText(target: number): string {
      if (target === 0 || target === 1) return String(target);
      const targetNode = byId.get(target);
      return targetNode ? names[targetNode.v] : String(target);
    }

    const placedNodes = nodes.flatMap((node) => {
      const p = coords.get(node.id);
      if (!p) return [];
      const name = names[node.v];
      const match = name.match(/^([A-Za-z]+)(\d+)$/);
      const count = stats.nodeModels.get(node.id) ?? 0;
      return [
        {
          id: node.id,
          x: p.x,
          y: p.y,
          name,
          prefix: match ? match[1] : null,
          suffix: match ? match[2] : null,
          count,
          aria:
            "Узел " +
            name +
            ", ноль ведёт к " +
            targetText(node.lo) +
            ", единица ведёт к " +
            targetText(node.hi) +
            ", моделей под узлом " +
            count,
        },
      ];
    });

    const terminals = [
      {
        value: "0",
        x: terminalCoords[0].x,
        y: terminalCoords[0].y,
        fill: "#f1eee7",
        stroke: "#8c8374",
        textFill: "#5f6d7c",
      },
      {
        value: "1",
        x: terminalCoords[1].x,
        y: terminalCoords[1].y,
        fill: "#e6f2ec",
        stroke: "#2f7d5c",
        textFill: "#2f7d5c",
      },
    ];

    return { width, height, edges, nodes: placedNodes, terminals };
  });

  const highlight = $derived.by(() => {
    const nodesOn = new Set<number>();
    const neighborsOn = new Set<number>();
    const edgesOn = new Set<string>();
    if (focusId !== null) {
      nodesOn.add(focusId);
      const focused = byId.get(focusId);
      if (focused) {
        for (const target of [focused.lo, focused.hi]) {
          neighborsOn.add(target);
          edgesOn.add(focusId + ":" + target);
        }
      }
      for (const other of model.nodes) {
        if (other.lo === focusId || other.hi === focusId) {
          neighborsOn.add(other.id);
          edgesOn.add(other.id + ":" + focusId);
        }
      }
    }
    return { nodesOn, neighborsOn, edgesOn };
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
</script>

<section class="card">
  <div class="controls">
    <label>Функция
      <select id="preset" value={presetKey} onchange={(event) => loadPreset(event.currentTarget.value)}>
        {#each PRESET_LIST as option (option.id)}
          <option value={option.id}>{option.label}</option>
        {/each}
      </select>
    </label>
    <div class="metric" style="min-width:160px">
      <span class="k">функция</span>
      <span class="v" id="formula" style="font-size:13px;font-weight:600;line-height:1.35">
        <Formula tex={preset.formula} />
      </span>
    </div>
  </div>

  <div class="split-wide-left">
    <div>
      <div class="bdd-wrap" id="diagram">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="group"
          aria-label="Диаграмма решений"
          style={`min-width:${Math.min(layout.width, 820)}px`}
        >
          {#each layout.edges as edge}
            <path
              d={edge.d}
              class={`bdd-edge ${edge.which}${highlight.edgesOn.has(`${edge.from}:${edge.to}`) ? " hl" : ""}`}
              fill="none"
              data-from={edge.from}
              data-to={edge.to}
            />
            <text x={edge.labelX} y={edge.labelY} text-anchor="middle" font-size="10" fill="#6b6558">{edge.label}</text>
          {/each}

          {#each layout.nodes as node (node.id)}
            <g
              class={`bdd-node${highlight.nodesOn.has(node.id) ? " hl" : ""}${highlight.neighborsOn.has(node.id) ? " neighbor" : ""}`}
              data-id={node.id}
              tabindex="0"
              role="img"
              aria-label={node.aria}
              onmouseenter={() => (focusId = node.id)}
              onmouseleave={() => (focusId = null)}
              onfocus={() => (focusId = node.id)}
              onblur={() => (focusId = null)}
            >
              <circle cx={node.x} cy={node.y} r={22} fill="#ffffff" stroke="#7b7366" stroke-width="1.5" />
              <text
                x={node.x}
                y={node.y - 2}
                text-anchor="middle"
                font-family="var(--mono)"
                font-size="12"
                font-weight="650"
                fill="#1d2733"
              >{#if node.prefix !== null}{node.prefix}<tspan baseline-shift="sub" font-size="9">{node.suffix}</tspan>{:else}{node.name}{/if}</text>
              <text
                x={node.x}
                y={node.y + 13}
                text-anchor="middle"
                font-family="var(--mono)"
                font-size="8.5"
                font-weight="600"
                fill="#5f6d7c"
              >{node.count}</text>
            </g>
          {/each}

          {#each layout.terminals as terminal (terminal.value)}
            <g
              class={`bdd-terminal${highlight.neighborsOn.has(Number(terminal.value)) ? " neighbor" : ""}`}
              data-id={terminal.value}
            >
              <rect
                x={terminal.x - 22}
                y={terminal.y - 18}
                width="44"
                height="36"
                rx="8"
                fill={terminal.fill}
                stroke={terminal.stroke}
                stroke-width="1.5"
              />
              <text
                x={terminal.x}
                y={terminal.y + 6}
                text-anchor="middle"
                font-family="var(--mono)"
                font-size="16"
                font-weight="700"
                fill={terminal.textFill}
              >{terminal.value}</text>
            </g>
          {/each}
        </svg>
      </div>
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
            >↑</button><button
              type="button"
              class="down"
              title="Ниже"
              aria-label={names[v] + " ниже"}
              data-focus-key={"order-down-" + v}
              disabled={index === order.length - 1}
              onclick={() => swapOrder(index, 1)}
            >↓</button></span>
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
              onclick={() => applyOrder(scan.worst)}
            >Показать</button>
          </div>
        {/if}
      </div>
    </div>
  </div>
</section>
