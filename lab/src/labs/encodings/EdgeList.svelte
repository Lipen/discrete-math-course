<script>
  import { edgeKey } from "../../domain/encoding/graph-utils";

  let { n, edges, onToggle } = $props();

  const rows = $derived.by(() => {
    const present = new Set(edges.map(([u, v]) => edgeKey(u, v)));
    const out = [];
    for (let u = 0; u < n - 1; u++) {
      const cells = [];
      for (let v = u + 1; v < n; v++) cells.push({ v, on: present.has(edgeKey(u, v)) });
      out.push({ u, cells });
    }
    return out;
  });
</script>

<div class="enc-pairs-wrap">
  <div class="enc-pairs">
    {#each rows as row (row.u)}
      <div class="enc-pair-row">
        <span class="enc-pair-head">{row.u + 1}</span>
        {#each row.cells as cell (cell.v)}
          <button
            type="button"
            class={"enc-edge" + (cell.on ? " on" : "")}
            data-action="edge"
            data-u={String(row.u)}
            data-v={String(cell.v)}
            data-focus-key={`edge-${row.u}-${cell.v}`}
            aria-pressed={cell.on ? "true" : "false"}
            aria-label={`Ребро ${row.u + 1}–${cell.v + 1}`}
            onclick={() => onToggle(row.u, cell.v)}
          >{cell.v + 1}</button>
        {/each}
      </div>
    {/each}
  </div>
</div>
