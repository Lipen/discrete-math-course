<script>
  import { formulaText } from "../../domain/encoding/formula";

  let { witness, highlight = null } = $props();

  const hotGates = $derived(new Set(highlight?.gates ?? []));
  const hotRows = $derived(new Set(highlight?.rows ?? []));

  const diagram = $derived.by(() => {
    const nodes = [];
    const edges = [];
    let cursor = 0;
    let maxDepth = 0;
    let nextId = 0;

    function visit(wire, depth) {
      maxDepth = Math.max(maxDepth, depth);
      const y = 34 + depth * 62;
      if (wire < 3) {
        const node = { id: nextId++, leaf: true, wire, x: 50 + cursor * 84, y };
        cursor++;
        nodes.push(node);
        return node;
      }
      const index = wire - 3;
      const gate = witness.gates[index];
      const children = gate.type === "NOT" ? [gate.a] : [gate.a, gate.b];
      const childNodes = children.map((child) => visit(child, depth + 1));
      const x = childNodes.reduce((sum, child) => sum + child.x, 0) / childNodes.length;
      const node = {
        id: nextId++,
        leaf: false,
        wire,
        gate: index,
        type: gate.type,
        x,
        y,
        symbol: gate.type === "AND" ? "∧" : gate.type === "OR" ? "∨" : gate.type === "XOR" ? "⊕" : "¬",
      };
      nodes.push(node);
      for (const child of childNodes) {
        edges.push({ from: node, to: child });
      }
      return node;
    }

    visit(witness.output, 0);
    const minX = Math.min(...nodes.map((node) => node.x));
    const maxX = Math.max(...nodes.map((node) => node.x));
    const shift = (680 - (maxX - minX)) / 2 - minX;
    for (const node of nodes) node.x += shift;

    const height = 34 + maxDepth * 62 + 46;
    const gates = witness.gates.length;
    const rows = Array.from({ length: 8 }, (_, row) => ({
      index: row,
      values: Array.from({ length: 3 + gates }, (_, wire) => (witness.values[wire][row] ? "1" : "0")),
      output: witness.values[witness.output][row] ? "1" : "0",
    }));
    return { nodes, edges, height, rows, gates };
  });
</script>

<div class="enc-draw enc-tree enc-formula">
  <svg viewBox={`0 0 680 ${diagram.height}`} role="img" aria-label="Дерево разбора формулы">
    {#each diagram.edges as edge (edge.from.id + "-" + edge.to.id)}
      <line
        x1={edge.from.x}
        y1={edge.from.y + 16}
        x2={edge.to.x}
        y2={edge.to.y - 15}
        class="enc-tree-edge"
      />
    {/each}
    {#each diagram.nodes as node (node.id)}
      <g class={(node.leaf ? "enc-tree-node" : "enc-tree-node enc-formula-op") + (hotGates.has(node.gate) ? " is-inspected" : "")}>
        {#if node.leaf}
          <rect x={node.x - 20} y={node.y - 14} width="40" height="28" rx="7" class="enc-tree-leaf" />
          <text x={node.x} y={node.y + 5} class="enc-tree-label" text-anchor="middle">x{node.wire + 1}</text>
        {:else}
          <rect x={node.x - 24} y={node.y - 16} width="48" height="32" rx="7" class="enc-tree-test" />
          <text x={node.x} y={node.y + 5} class="enc-formula-symbol" text-anchor="middle">{node.symbol}</text>
          <text x={node.x + 29} y={node.y - 9} class="enc-formula-id" text-anchor="start">g{node.gate + 1}</text>
        {/if}
      </g>
    {/each}
  </svg>
</div>

<pre class="enc-program">{formulaText(witness.gates)}</pre>

<div class="enc-table-wrap">
  <table class="data enc-table">
    <thead>
      <tr>
        <th>x1</th><th>x2</th><th>x3</th>
        {#each Array.from({ length: diagram.gates }, (_, index) => index) as index (index)}<th>g{index + 1}</th>{/each}
        <th>выход</th>
      </tr>
    </thead>
    <tbody>
      {#each diagram.rows as row (row.index)}
        <tr class={hotRows.has(row.index) ? "is-inspected" : ""}>
          {#each row.values as value, wire (wire)}<td>{value}</td>{/each}
          <td>{row.output}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
<p class="hint">Корень — последняя операция g{diagram.gates}; каждый результат читается ровно одной операцией. Таблица совпадает с f на заданных наборах.</p>
