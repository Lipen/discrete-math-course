<script>
  let { result, current = null, onpick = null } = $props();

  const activeRow = $derived(
    current === null
      ? -1
      : result.rows.findIndex(
          (row) => row.inputs.length === current.length && row.inputs.every((bit, index) => bit === current[index]),
        ),
  );

  function pickRow(row) {
    if (!onpick) return;
    onpick(row.inputs);
  }
</script>

<div class="circ-truth-wrap">
  {#if !result.ok}
    <p class="circ-blocked-note">{result.reason}</p>
  {:else if result.rows.length === 0}
    <p class="circ-blocked-note">Нет строк таблицы истинности.</p>
  {:else}
    <div class="circ-truth-scroll">
      <table class="circ-truth-table">
        <thead>
          <tr>
            <th>#</th>
            {#each result.inputs as input (input.id)}
              <th>{input.label}</th>
            {/each}
            {#each result.outputs as output (output.id)}
              <th>{output.label}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each result.rows as row, rowIndex (rowIndex)}
            <tr
              class:is-active={rowIndex === activeRow}
              class:is-clickable={Boolean(onpick)}
              tabindex={onpick ? 0 : undefined}
              onclick={() => pickRow(row)}
              onkeydown={(event) => {
                if (onpick && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  pickRow(row);
                }
              }}
            >
              <td class="circ-truth-no">{rowIndex + 1}</td>
              {#each row.inputs as bit, bitIndex (bitIndex)}
                <td class={bit === 1 ? "is-one" : ""}>{bit}</td>
              {/each}
              {#each row.outputs as bit, bitIndex (bitIndex)}
                <td class={bit === 1 ? "is-one is-output" : "is-output"}>{bit}</td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    {#if onpick}
      <p class="circ-truth-hint">Клик по строке выставляет входы схемы на этот набор.</p>
    {/if}
  {/if}
</div>
