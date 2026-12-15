<script>
  import { bitAt, treePositions } from "./geometry";

  let { witness, treeRow, f, onRow, highlight = null } = $props();

  const positions = $derived(treePositions(witness.depth));
  const height = $derived(34 + witness.depth * 76 + 60);
  const hotNodes = $derived(new Set(highlight?.treeNodes ?? []));
  const hotRows = $derived(new Set(highlight?.rows ?? []));
  const path = $derived.by(() => {
    let node = 0;
    const nodes = new Set([0]);
    while (node < witness.leavesFrom) {
      node = bitAt(treeRow, witness.tests[node]) === 0 ? 2 * node + 1 : 2 * node + 2;
      nodes.add(node);
    }
    return nodes;
  });
</script>

<div class="enc-draw enc-tree">
  <svg viewBox={`0 0 680 ${height}`} role="img" aria-label="Дерево решений">
    {#each Array.from({ length: witness.leavesFrom }, (_, parent) => parent) as parent (parent)}
      {#each [2 * parent + 1, 2 * parent + 2] as child (child)}
        <line
          x1={positions[parent].x}
          y1={positions[parent].y + 17}
          x2={positions[child].x}
          y2={positions[child].y - 17}
          class={"enc-tree-edge" + (path.has(parent) && path.has(child) ? " is-path" : "")}
        />
      {/each}
    {/each}
    {#each positions as point, index (index)}
      {@const leaf = index >= witness.leavesFrom}
      {@const onPath = path.has(index)}
      <g class={(onPath ? "enc-tree-node is-path" : "enc-tree-node") + (hotNodes.has(index) ? " is-inspected" : "")}>
        {#if leaf}
          <rect x={point.x - 20} y={point.y - 16} width="40" height="32" rx="7" class="enc-tree-leaf" />
          <text x={point.x} y={point.y + 6} class="enc-tree-label" text-anchor="middle">{witness.labels[index]}</text>
        {:else}
          <rect x={point.x - 27} y={point.y - 17} width="54" height="34" rx="7" class="enc-tree-test" />
          <text
            x={point.x}
            y={point.y + 5}
            class="enc-tree-label"
            text-anchor="middle"
          >x{witness.tests[index] + 1}</text>
        {/if}
      </g>
    {/each}
  </svg>
</div>

<div class="enc-row-picker">
  {#each [0, 1, 2, 3, 4, 5, 6, 7] as row (row)}
    <button
      type="button"
      class={"enc-row-btn" + (row === treeRow ? " active" : "") + (hotRows.has(row) ? " is-inspected" : "")}
      data-action="tree-row"
      data-row={String(row)}
      data-focus-key={`tree-row-${row}`}
      aria-pressed={row === treeRow ? "true" : "false"}
      onclick={() => onRow(row)}
    >{row.toString(2).padStart(3, "0")}</button>
  {/each}
</div>
<p class="hint">Подсвечен путь набора {treeRow.toString(2).padStart(3, "0")}: лист даёт {f[treeRow]}.</p>
