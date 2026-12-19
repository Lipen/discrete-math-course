<script>
  import Block from "./Block.svelte";
  import Gate from "./Gate.svelte";
  import { wirePath } from "./geometry";

  let { scene } = $props();

  function tone(value) {
    if (value === "X") return "is-x";
    return value === 1 || value === true ? "is-on" : "is-off";
  }
</script>

<svg
  class="circ-schematic"
  viewBox={`0 0 ${scene.width} ${scene.height}`}
  role="img"
  aria-label={scene.label}
>
  {#each scene.wires as wire (wire)}
    <path class={`circ-wire ${tone(wire.value)}`} d={wirePath(wire.points)} />
  {/each}
  {#each scene.junctions as junction (junction)}
    <circle
      class={`circ-junction ${tone(junction.value)}`}
      cx={junction.x}
      cy={junction.y}
      r="3.5"
    />
  {/each}
  {#each scene.gates as gate (`${gate.kind}-${gate.x}-${gate.y}`)}
    <Gate
      kind={gate.kind}
      x={gate.x}
      y={gate.y}
      w={gate.w}
      h={gate.h}
      label={gate.label ?? ""}
    />
  {/each}
  {#each scene.blocks as block (`${block.title}-${block.x}-${block.y}`)}
    <Block
      x={block.x}
      y={block.y}
      w={block.w}
      h={block.h}
      title={block.title}
      sub={block.sub ?? ""}
      inputs={block.inputs}
      outputs={block.outputs}
    />
  {/each}
  {#each scene.labels as label (`${label.x}-${label.y}-${label.text}`)}
    <text class={`circ-${label.kind ?? "term"}`} x={label.x} y={label.y}>{label.text}</text>
  {/each}
</svg>
