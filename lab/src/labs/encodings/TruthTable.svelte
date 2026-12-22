<script>
  import { longPress } from "../../core/gestures";

  let { values, onToggle } = $props();

  function handleClick(event, row) {
    onToggle(row, event.shiftKey ? "unknown" : "toggle");
  }
</script>

<div class="enc-tt-wrap">
  <table class="data enc-tt">
    <thead>
      <tr><th>x1</th><th>x2</th><th>x3</th><th>f</th></tr>
    </thead>
    <tbody>
      {#each [0, 1, 2, 3, 4, 5, 6, 7] as row (row)}
        {@const value = values[row] ?? 0}
        <tr>
          {#each [0, 1, 2] as bit}
            <td>{(row >> (2 - bit)) & 1}</td>
          {/each}
          <td>
            <button
              type="button"
              class={"enc-bit" + (value === 1 ? " on" : "") + (value === -1 ? " unknown" : "")}
              data-action="truth"
              data-row={String(row)}
              aria-pressed={value === 1 ? "true" : "false"}
              aria-label={`Значение на наборе ${row.toString(2).padStart(3, "0")}: ${value === -1 ? "не важно" : value}; клик — 0/1, долгое нажатие, Shift или ПКМ — ?`}
              title="Клик: 0 ↔ 1. Долгое нажатие, Shift или ПКМ: ?"
              onclick={(event) => handleClick(event, row)}
              use:longPress={{ onLongPress: () => onToggle(row, "unknown") }}
            >{value === -1 ? "?" : value}</button>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
