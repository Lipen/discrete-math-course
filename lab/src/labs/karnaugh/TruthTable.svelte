<script>
  import Formula from "../shared/Formula.svelte";
  import { longPress } from "../../core/gestures";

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
              aria-label={`m${row.minterm}: ${row.value}; клик — 0/1, долгое нажатие, Shift или ПКМ — X`}
              title={`m_${row.minterm} = ${row.value} · клик: 0 ↔ 1 · долгое нажатие / Shift / ПКМ: X ↔ 0/1`}
              onclick={(event) => onCell(row.minterm, event.shiftKey)}
              use:longPress={{ onLongPress: () => onCell(row.minterm, true) }}
            >{row.value}</button>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
