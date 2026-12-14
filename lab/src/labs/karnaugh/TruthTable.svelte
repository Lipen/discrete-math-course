<script>
  import Formula from "../shared/Formula.svelte";

  let { model, onCell = () => {} } = $props();
  const rows = $derived(
    Array.from({ length: 1 << model.n }, (_, minterm) => ({
      minterm,
      bits: Array.from({ length: model.n }, (_, index) => (minterm >> (model.n - 1 - index)) & 1),
      value: model.cells[minterm],
    })),
  );
</script>

<div class="truth-wrap">
  <table class="truth-table">
    <thead>
      <tr>
        {#each Array.from({ length: model.n }) as _bit, index}
          <th><Formula tex={`x_${index + 1}`} /></th>
        {/each}
        <th>f</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as row}
        <tr>
          {#each row.bits as bit}
            <td>{bit}</td>
          {/each}
          <td>
            <button
              type="button"
              class="truth-bit"
              class:v1={row.value === 1}
              class:vx={row.value === "X"}
              aria-label={`m${row.minterm}: ${row.value}`}
              onclick={(event) => onCell(row.minterm, event.shiftKey)}
            >{row.value}</button>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
