<script lang="ts">
  import { type BddModel, type BddStats, layoutBdd, nodeMap } from "./model";

  interface Props {
    model: BddModel;
    names: string[];
    stats: BddStats;
    wrapId: string;
    label: string;
    focusId?: number | null;
  }

  let { model, names, stats, wrapId, label, focusId = $bindable(null) }: Props = $props();

  const layout = $derived(layoutBdd(model, names, stats));
  const byId = $derived(nodeMap(model.nodes));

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
</script>

<div class="bdd-wrap" id={wrapId}>
  <svg
    viewBox={`0 0 ${layout.width} ${layout.height}`}
    role="group"
    aria-label={label}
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
      <text x={edge.labelX} y={edge.labelY} text-anchor="middle" font-size="12.5" fill="#4f4a42">{edge.label}</text>
    {/each}

    {#each layout.nodes as node (node.id)}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (узлы фокусируемы для подсветки с клавиатуры, но не активируются) -->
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
          font-size="12.5"
          font-weight="650"
          fill="#1d2733"
        >{#if node.prefix !== null}{node.prefix}<tspan baseline-shift="sub" font-size="12.5">{node.suffix}</tspan>{:else}{node.name}{/if}</text>
        <text
          x={node.x}
          y={node.y + 13}
          text-anchor="middle"
          font-family="var(--mono)"
          font-size="12.5"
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
