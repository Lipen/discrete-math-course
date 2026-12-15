<script>
  let { witness, highlight = null } = $props();

  const hotGates = $derived(new Set(highlight?.gates ?? []));
  const hotRows = $derived(new Set(highlight?.rows ?? []));
  const diagram = $derived.by(() => {
    const gates = witness.gates.length;
    const gateX = (gate) => 250 + gate * 92;
    const gateY = (gate) => 50 + gate * 52;
    const inputY = (wire) => 50 + wire * 48;
    const width = gateX(gates - 1) + 190;
    const height = Math.max(240, gateY(gates - 1) + 80);
    const sourcePoint = (wire) => {
      if (wire < 3) return { x: 100, y: inputY(wire) };
      return { x: gateX(wire - 3) + 35, y: gateY(wire - 3) };
    };
    const wirePath = (from, to) => {
      const bend = Math.max(10, Math.min(32, (to.x - from.x) / 2));
      return `M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`;
    };

    const inputs = Array.from({ length: 3 }, (_, wire) => ({
      y: inputY(wire),
      label: `x${wire + 1}`,
    }));
    const gateViews = witness.gates.map((gate, index) => {
      const x = gateX(index);
      const y = gateY(index);
      const slots = gate.type === "NOT" ? [[0, gate.a]] : [[0, gate.a], [1, gate.b]];
      const wires = slots.map(([slot, source]) => {
        const from = sourcePoint(source);
        const to = { x: x - 35, y: y - 9 + slot * 18 };
        return { slot, d: wirePath(from, to) };
      });
      const symbol = gate.type === "AND" ? "∧" : gate.type === "OR" ? "∨" : gate.type === "XOR" ? "⊕" : "¬";
      return { index, x, y, wires, symbol, label: `g${index + 1}` };
    });

    const outputPoint = sourcePoint(witness.output);
    const outX = gateX(gates - 1) + 120;
    const outY = gateY(gates - 1);
    const outputWire = wirePath(outputPoint, { x: outX, y: outY });

    const lines = witness.gates.map((gate, index) => {
      const a = gate.a < 3 ? `x${gate.a + 1}` : `g${gate.a - 2}`;
      const b = gate.b < 3 ? `x${gate.b + 1}` : `g${gate.b - 2}`;
      if (gate.type === "NOT") return `g${index + 1} = ¬${a}`;
      const symbol = gate.type === "AND" ? "∧" : gate.type === "OR" ? "∨" : "⊕";
      return `g${index + 1} = ${a} ${symbol} ${b}`;
    });
    const outputName = witness.output < 3 ? `x${witness.output + 1}` : `g${witness.output - 2}`;
    lines.push(`выход = ${outputName}`);

    const columns = 3 + gates;
    const rows = Array.from({ length: 8 }, (_, row) => ({
      index: row,
      values: Array.from({ length: columns }, (_, wire) => (witness.values[wire][row] ? "1" : "0")),
      output: witness.values[witness.output][row] ? "1" : "0",
    }));

    return { width, height, inputs, gateViews, outX, outY, outputWire, program: lines.join("\n"), rows };
  });
</script>

<div class="enc-draw enc-circuit">
  <svg viewBox={`0 0 ${diagram.width} ${diagram.height}`} role="img" aria-label="Синтезированная схема">
    <defs>
      <marker
        id="enc-circuit-arrow"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="7"
        markerHeight="7"
        orient="auto-start-reverse"
      >
        <path d="M 0 0 L 10 5 L 0 10 z" class="enc-arrow-head" />
      </marker>
    </defs>
    {#each diagram.inputs as input, index (index)}
      <rect x="58" y={input.y - 14} width="42" height="28" rx="6" class="enc-input" />
      <text x="79" y={input.y + 5} class="enc-input-label" text-anchor="middle">{input.label}</text>
    {/each}
    {#each diagram.gateViews as gate (gate.label)}
      <g class={hotGates.has(gate.index) ? "is-inspected" : ""}>
        {#each gate.wires as wire (wire.slot)}
          <path d={wire.d} class="enc-wire" />
        {/each}
        <rect x={gate.x - 35} y={gate.y - 22} width="70" height="44" rx="8" class="enc-gate" />
        <text x={gate.x} y={gate.y + 1} class="enc-gate-symbol" text-anchor="middle">{gate.symbol}</text>
        <text x={gate.x} y={gate.y + 17} class="enc-gate-label" text-anchor="middle">{gate.label}</text>
      </g>
    {/each}
    <path d={diagram.outputWire} class="enc-wire is-output" marker-end="url(#enc-circuit-arrow)" />
    <text x={diagram.outX + 12} y={diagram.outY + 5} class="enc-output-label" text-anchor="start">выход</text>
  </svg>
</div>

<pre class="enc-program">{diagram.program}</pre>

<div class="enc-table-wrap">
  <table class="data enc-table">
    <thead>
      <tr>
        <th>x1</th><th>x2</th><th>x3</th>
        {#each diagram.gateViews as gate (gate.label)}<th>{gate.label}</th>{/each}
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
<p class="hint">Таблица считает все провода на всех восьми наборах: последний столбец совпадает с f.</p>
