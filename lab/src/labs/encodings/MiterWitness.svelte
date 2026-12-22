<script>
  import Formula from "../shared/Formula.svelte";
  import { simulateMiter } from "../../domain/encoding/miter";
  import MiterDiagram from "./MiterDiagram.svelte";
  import MiterSideSchematic from "./MiterSideSchematic.svelte";

  let { input, witness = null, highlight = null, custom = false } = $props();

  const rows = $derived.by(() => simulateMiter(input));
  const hotLeft = $derived(new Set(highlight?.leftGates ?? []));
  const hotRight = $derived(new Set(highlight?.rightGates ?? []));
  const hotInputs = $derived(new Set(highlight?.inputWires ?? []));
  const hotRows = $derived(new Set(highlight?.rows ?? []));
  const hotMiter = $derived(Boolean(highlight?.miter));
  const witnessRow = $derived(witness?.row ?? null);

  function wireName(side, wire) {
    if (wire < input.n) return `x${wire + 1}`;
    return `${side === "left" ? "a" : "b"}${wire - input.n + 1}`;
  }

  function gateName(side, index) {
    return `${side === "left" ? "a" : "b"}${index + 1}`;
  }

  function gateExpr(side, index) {
    const gate = input[side][index];
    const a = wireName(side, gate.a);
    if (gate.type === "NOT") return `¬${a}`;
    const symbol = gate.type === "AND" ? "∧" : gate.type === "OR" ? "∨" : "⊕";
    return `${a} ${symbol} ${wireName(side, gate.b)}`;
  }

  function gateValue(side, index) {
    if (!witness) return null;
    const values = side === "left" ? witness.leftValues : witness.rightValues;
    return values[input.n + index] ? 1 : 0;
  }

  function inputLabel(bits) {
    return bits.map((bit, index) => `x${index + 1} = ${bit}`).join(" · ");
  }

  const miterValue = $derived.by(() => {
    if (witness) return 1;
    return rows.every((row) => !row.differs) ? 0 : "?";
  });
</script>

{#if witness}
  <div class="enc-miter-witness">
    <span class="enc-kicker">Различающий вход</span>
    <b class="enc-miter-witness-bits">{inputLabel(witness.inputs)}</b>
    <span class="enc-miter-witness-out">A = {witness.leftOutput ? 1 : 0} · B = {witness.rightOutput ? 1 : 0}</span>
  </div>
{:else}
  <div class="enc-miter-witness">
    <span class="enc-kicker">Все входы проверены</span>
    <b class="enc-miter-witness-bits">A ≡ B</b>
    <span class="enc-miter-witness-out">расхождений нет на {rows.length} {input.n === 1 ? "наборе" : "наборах"}</span>
  </div>
{/if}

<MiterDiagram
  {input}
  {witness}
  {custom}
  {highlight}
  equivalent={miterValue === 0}
/>

<div class="enc-miter-grid">
  {#each ["left", "right"] as side (side)}
    <div class="enc-miter-side">
      <div class="enc-miter-side-head">
        <b>Схема {side === "left" ? "A" : "B"}{custom ? " · LUT" : ""}</b>
        <span class="enc-count">
          {input[side].length} вент. · выход {witness ? (side === "left" ? (witness.leftOutput ? 1 : 0) : witness.rightOutput ? 1 : 0) : "—"}
        </span>
      </div>
      <MiterSideSchematic
        {input}
        {side}
        {custom}
        {witness}
        {highlight}
        {rows}
      />
      {#each input[side] as gate, index (index)}
        {@const hot = (side === "left" ? hotLeft : hotRight).has(index)}
        <div class={"enc-miter-line" + (hot ? " is-inspected" : "")}>
          <span class="enc-miter-line-name">{gateName(side, index)}</span>
          <span class="enc-miter-line-expr">= {gateExpr(side, index)}</span>
          {#if witness}
            <span class="enc-miter-line-value">{gateValue(side, index)}</span>
          {/if}
        </div>
      {/each}
      <div class="enc-miter-output">
        ответ: {gateName(side, input[side].length - 1)}
        {#if witness}
          <b> = {side === "left" ? (witness.leftOutput ? 1 : 0) : witness.rightOutput ? 1 : 0}</b>
        {/if}
      </div>
    </div>
  {/each}
</div>

<div class="enc-tt-wrap enc-miter-table-wrap">
  <table class="data enc-table enc-miter-table">
    <thead>
      <tr>
        {#each Array.from({ length: input.n }, (_, wire) => wire) as wire (wire)}
          <th class={hotInputs.has(wire) ? "is-hot" : ""}>x{wire + 1}</th>
        {/each}
        <th>A</th>
        <th>B</th>
        <th>A ⊕ B</th>
      </tr>
    </thead>
    <tbody>
      {#each rows as row (row.row)}
        {@const active = witnessRow === row.row || hotRows.has(row.row)}
        <tr class={(row.differs ? "is-differ " : "") + (active ? "is-inspected" : "")}>
          {#each row.inputs as bit, wire (wire)}
            <td class={hotInputs.has(wire) ? "is-hot" : ""}>{bit}</td>
          {/each}
          <td>{row.leftOutput ? 1 : 0}</td>
          <td>{row.rightOutput ? 1 : 0}</td>
          <td class={row.differs ? "bad" : "ok"}>{row.differs ? 1 : 0}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
<p class="hint">
  Таблица перебирает все <Formula tex={`2^{${input.n}} = ${rows.length}`} /> входов. Различающий вход — строка, где <Formula tex={"A \\oplus B = 1"} />;
  если таких строк нет, схемы эквивалентны.
</p>
