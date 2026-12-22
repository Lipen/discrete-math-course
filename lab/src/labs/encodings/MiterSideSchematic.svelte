<script>
  let { input, side, custom = false, witness = null, highlight = null, rows = [] } = $props();

  const sideName = $derived(side === "left" ? "A" : "B");
  const gates = $derived(input[side]);
  const outputCount = $derived(input.outputCount ?? 1);
  const hotGates = $derived(
    new Set((side === "left" ? highlight?.leftGates : highlight?.rightGates) ?? []),
  );
  const hotInputs = $derived(new Set(highlight?.inputWires ?? []));
  const gateValues = $derived(witness ? (side === "left" ? witness.leftValues : witness.rightValues) : []);
  const inputValues = $derived(witness?.inputs ?? []);
  const sideOutputs = $derived(
    witness ? (side === "left" ? witness.leftOutputs : witness.rightOutputs) : [],
  );

  function gateSymbol(type) {
    if (type === "AND") return "∧";
    if (type === "OR") return "∨";
    if (type === "XOR") return "⊕";
    return "¬";
  }

  const gateSchematic = $derived.by(() => {
    const n = input.n;
    const list = gates;
    const depth = new Array(n + list.length).fill(0);
    list.forEach((gate, index) => {
      const aDepth = depth[gate.a] ?? 0;
      const bDepth = gate.type === "NOT" ? 0 : (depth[gate.b] ?? 0);
      depth[n + index] = 1 + Math.max(aDepth, bDepth);
    });
    const maxDepth = Math.max(1, ...list.map((_, index) => depth[n + index]));
    const layers = Array.from({ length: maxDepth }, () => []);
    list.forEach((_, index) => layers[depth[n + index] - 1].push(index));

    const slots = Math.max(n, ...layers.map((layer) => layer.length), 1);
    const rowGap = 38;
    const height = Math.max(100, slots * 36 + 28);
    const centerY = (index, count) => {
      if (count <= 1) return height / 2 - 4;
      const span = (count - 1) * rowGap;
      return (height - span) / 2 + index * rowGap - 4;
    };

    const inputW = 44;
    const gateW = 42;
    const gateH = 30;
    const gapX = 54;
    const startX = 10;
    const firstGateX = startX + inputW + 24;
    const gateX = (layer) => firstGateX + layer * gapX;
    const outputX = gateX(maxDepth - 1) + gateW + 28;
    const width = outputX + 52;

    const inputs = Array.from({ length: n }, (_, index) => ({
      index,
      x: startX,
      y: centerY(index, n),
      w: inputW,
    }));
    const gatePos = list.map((gate, index) => {
      const layer = depth[n + index] - 1;
      const within = layers[layer].indexOf(index);
      return {
        index,
        x: gateX(layer),
        y: centerY(within, layers[layer].length),
      };
    });
    const wireEnd = (wire) => {
      if (wire < n) return { x: inputs[wire].x + inputW, y: inputs[wire].y };
      const pos = gatePos[wire - n];
      return { x: pos.x + gateW, y: pos.y };
    };
    const wireValue = (wire) => {
      if (!witness) return null;
      return wire < n ? (inputValues[wire] ? 1 : 0) : gateValues[wire] ? 1 : 0;
    };

    const wires = [];
    list.forEach((gate, index) => {
      const target = gatePos[index];
      const slotsList =
        gate.type === "NOT"
          ? [["a", gate.a, target.y]]
          : [
              ["a", gate.a, target.y - 6],
              ["b", gate.b, target.y + 6],
            ];
      for (const [slot, wire, ty] of slotsList) {
        const source = wireEnd(wire);
        const tx = target.x;
        wires.push({
          key: `${index}:${slot}`,
          d: `M ${source.x} ${source.y} C ${source.x + 16} ${source.y}, ${tx - 16} ${ty}, ${tx} ${ty}`,
          value: wireValue(wire),
        });
      }
    });

    const nodes = list.map((gate, index) => {
      const pos = gatePos[index];
      const value = witness ? (gateValues[n + index] ? 1 : 0) : null;
      return {
        index,
        x: pos.x,
        y: pos.y,
        w: gateW,
        h: gateH,
        symbol: gateSymbol(gate.type),
        label: `${side === "left" ? "a" : "b"}${index + 1}`,
        value,
        hot: hotGates.has(index),
      };
    });

    const k = outputCount;
    const outputPins = Array.from({ length: k }, (_, outputIndex) => {
      const gateIndex = list.length - k + outputIndex;
      const pos = gatePos[gateIndex];
      const value = witness ? (sideOutputs[outputIndex] ? 1 : 0) : null;
      return {
        index: outputIndex,
        gate: gateIndex,
        x: outputX,
        y: pos.y,
        value,
        text: `${sideName}${k > 1 ? outputIndex + 1 : ""}${value === null ? "" : `=${value}`}`,
      };
    });
    const outputWires = outputPins.map((pin) => ({
      key: `out:${pin.index}`,
      d: `M ${gatePos[pin.gate].x + gateW} ${pin.y} H ${outputX}`,
      value: pin.value,
    }));

    return { width, height, inputs, wires, nodes, outputX, outputPins, outputWires };
  });

  const lutRowVectors = $derived(
    rows.map((row) => (side === "left" ? row.leftOutputs : row.rightOutputs).map((value) => (value ? 1 : 0))),
  );
  const lutRowTexts = $derived(lutRowVectors.map((values) => values.join("")));
  const lutBits = $derived(lutRowVectors.map((values) => values[0] ?? 0));
  const minterms = $derived(
    lutBits
      .map((bit, index) => (bit ? index : -1))
      .filter((index) => index >= 0),
  );
  const activeRow = $derived(witness ? witness.row : null);
  const lutHeight = $derived(136 + Math.max(0, outputCount - 2) * 13);
  const lutInputs = $derived.by(() => {
    const n = input.n;
    const ys =
      n === 1
        ? [68]
        : n === 2
          ? [54, 82]
          : Array.from({ length: n }, (_, index) => 40 + index * 28);
    return ys.map((y, index) => ({ index, y }));
  });
  const lutOutputPins = $derived.by(() => {
    const ys =
      outputCount === 1
        ? [68]
        : outputCount === 2
          ? [54, 82]
          : Array.from({ length: outputCount }, (_, index) => 40 + index * 28);
    return ys.map((y, index) => ({
      index,
      y,
      value: witness ? (sideOutputs[index] ? 1 : 0) : null,
      text: `${sideName}${outputCount > 1 ? index + 1 : ""}${witness ? `=${sideOutputs[index] ? 1 : 0}` : ""}`,
    }));
  });
  const lutCells = $derived.by(() => {
    const count = lutRowTexts.length;
    const gap = 2;
    const cellW = Math.max(10, Math.min(30, Math.floor((144 - Math.max(0, count - 1) * gap) / Math.max(1, count))));
    const total = count * cellW + Math.max(0, count - 1) * gap;
    const startX = 140 - total / 2;
    return lutRowTexts.map((text, index) => ({
      bit: lutRowVectors[index]?.[0] ?? 0,
      text,
      index,
      x: startX + index * (cellW + gap),
      w: cellW,
    }));
  });
  const lutOutputLines = $derived(
    Array.from({ length: outputCount }, (_, outputIndex) => {
      const bits = lutRowVectors.map((values) => values[outputIndex] ?? 0).join("");
      return outputCount === 1 ? `f = ${bits}` : `f${outputIndex + 1} = ${bits}`;
    }),
  );
</script>

{#if custom}
  <div class="enc-ms">
    <svg
      class="enc-ms-svg"
      viewBox="0 0 282 {lutHeight}"
      role="img"
      aria-label={`LUT схемы ${sideName}: ${lutOutputLines.join("; ")}`}
    >
      <rect
        class={"enc-ms-lut-chip" + (hotGates.size > 0 ? " is-inspected" : "")}
        x="62"
        y="12"
        width="156"
        height="{lutHeight - 24}"
        rx="6"
      />
      <text class="enc-ms-lut-title" x="140" y="33">LUT {sideName}</text>
      <text class="enc-ms-lut-sub" x="140" y="47">
        своя схема · {input.n} вх.{outputCount > 1 ? ` × ${outputCount} вых.` : ""}
      </text>
      {#each lutCells as cell (cell.index)}
        <g class:is-active={activeRow === cell.index}>
          <rect
            class={"enc-ms-lut-cell" + (cell.bit === 1 ? " is-one" : "") + (activeRow === cell.index ? " is-active" : "")}
            x={cell.x}
            y="55"
            width={cell.w}
            height="22"
            rx="2"
          >
            <title>m{cell.index} = {cell.text}</title>
          </rect>
          <text class="enc-ms-lut-bit" x={cell.x + cell.w / 2} y="70">{cell.text}</text>
        </g>
      {/each}
      {#each lutOutputLines as line, index (index)}
        <text
          class={index === 0 ? "enc-ms-lut-word" : "enc-ms-lut-minterms"}
          x="140"
          y={94 + index * 13}
        >{line}</text>
      {/each}
      {#if outputCount === 1}
        <text class="enc-ms-lut-minterms" x="140" y="109">
          {minterms.length ? `Σm(${minterms.join(",")})` : "Σm(∅)"}
        </text>
      {/if}
      {#each lutInputs as item (item.index)}
        {@const bit = witness ? (witness.inputs[item.index] ? 1 : 0) : null}
        <g class:is-inspected={hotInputs.has(item.index)}>
          <rect
            class={"enc-ms-pin" + (bit === 1 ? " is-on" : bit === 0 ? " is-off" : "")}
            x="8"
            y={item.y - 10}
            width="44"
            height="20"
            rx="3"
          />
          <text class="enc-ms-pin-text" x="30" y={item.y + 4}>
            {bit === null ? `x${item.index + 1}` : `x${item.index + 1}=${bit}`}
          </text>
        </g>
        <path class="enc-ms-wire" d={`M 52 ${item.y} H 62`} />
      {/each}
      {#each lutOutputPins as pin (pin.index)}
        <path class="enc-ms-wire" d={`M 218 ${pin.y} H 228`} />
        <rect
          class={"enc-ms-pin" + (pin.value === 1 ? " is-on" : pin.value === 0 ? " is-off" : "")}
          x="228"
          y={pin.y - 10}
          width="44"
          height="20"
          rx="3"
        />
        <text class="enc-ms-pin-text" x="250" y={pin.y + 4}>{pin.text}</text>
      {/each}
    </svg>
  </div>
{:else}
  <div class="enc-ms">
    <svg
      class="enc-ms-svg"
      viewBox={`0 0 ${gateSchematic.width} ${gateSchematic.height}`}
      role="img"
      aria-label={`Схема ${sideName}: ${gates.length} вентилей, ${outputCount} выходов`}
    >
      {#each gateSchematic.inputs as item (item.index)}
        {@const bit = witness ? (inputValues[item.index] ? 1 : 0) : null}
        <g class:is-inspected={hotInputs.has(item.index)}>
          <rect
            class={"enc-ms-pin" + (bit === 1 ? " is-on" : bit === 0 ? " is-off" : "")}
            x={item.x}
            y={item.y - 10}
            width={item.w}
            height="20"
            rx="3"
          />
          <text class="enc-ms-pin-text" x={item.x + item.w / 2} y={item.y + 4}>
            {bit === null ? `x${item.index + 1}` : `x${item.index + 1}=${bit}`}
          </text>
        </g>
      {/each}

      {#each gateSchematic.wires as wire (wire.key)}
        <path class={"enc-ms-wire" + (wire.value === 1 ? " is-on" : "")} d={wire.d} />
      {/each}
      {#each gateSchematic.outputWires as wire (wire.key)}
        <path class={"enc-ms-wire" + (wire.value === 1 ? " is-on" : "")} d={wire.d} />
      {/each}

      {#each gateSchematic.nodes as node (node.index)}
        <g class:is-inspected={node.hot}>
          <rect
            class={"enc-ms-gate-box" + (node.value === 1 ? " is-on" : node.value === 0 ? " is-off" : "")}
            x={node.x}
            y={node.y - node.h / 2}
            width={node.w}
            height={node.h}
            rx="5"
          />
          <text class="enc-ms-gate-symbol" x={node.x + node.w / 2} y={node.y - 1}>
            {node.symbol}
          </text>
          <text class="enc-ms-gate-name" x={node.x + node.w / 2} y={node.y + 11}>
            {node.label}
          </text>
          {#if node.value !== null}
            <text class="enc-ms-gate-value" x={node.x + node.w - 5} y={node.y - 8}>
              {node.value}
            </text>
          {/if}
        </g>
      {/each}

      {#each gateSchematic.outputPins as pin (pin.index)}
        <g class:is-inspected={hotGates.has(pin.gate)}>
          <rect
            class={"enc-ms-pin" + (pin.value === 1 ? " is-on" : pin.value === 0 ? " is-off" : "")}
            x={pin.x}
            y={pin.y - 10}
            width="46"
            height="20"
            rx="3"
          />
          <text class="enc-ms-pin-text" x={pin.x + 23} y={pin.y + 4}>{pin.text}</text>
        </g>
      {/each}
    </svg>
  </div>
{/if}
