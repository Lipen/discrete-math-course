<script>
  let { values, onToggle } = $props();

  const LONG_PRESS_MS = 450;

  let pressTimer = 0;
  let suppressRow = null;
  let suppressTimer = 0;

  function clearTimer() {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = 0;
    }
  }

  function startPress(event, row) {
    if (event.button !== 0) return;
    clearTimer();
    pressTimer = window.setTimeout(() => {
      pressTimer = 0;
      suppressRow = row;
      clearTimeout(suppressTimer);
      suppressTimer = window.setTimeout(() => {
        suppressRow = null;
      }, 600);
      onToggle(row, "unknown");
    }, LONG_PRESS_MS);
  }

  function handleClick(event, row) {
    if (suppressRow === row) {
      suppressRow = null;
      return;
    }
    onToggle(row, event.shiftKey ? "unknown" : "toggle");
  }

  $effect(() => () => {
    clearTimer();
    clearTimeout(suppressTimer);
  });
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
              aria-label={`Значение на наборе ${row.toString(2).padStart(3, "0")}: ${value === -1 ? "не важно" : value}`}
              title="Клик: 0/1. Shift+клик или долгое нажатие: ?"
              onpointerdown={(event) => startPress(event, row)}
              onpointerup={clearTimer}
              onpointercancel={clearTimer}
              onpointerleave={clearTimer}
              oncontextmenu={(event) => event.preventDefault()}
              onclick={(event) => handleClick(event, row)}
            >{value === -1 ? "?" : value}</button>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
