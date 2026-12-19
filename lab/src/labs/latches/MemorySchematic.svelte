<script>
  import CircuitSchematic from "../shared/circuit/CircuitSchematic.svelte";
  import { buildSchematic } from "./schematics";

  let { mode, sample } = $props();
  const scene = $derived(buildSchematic(mode, sample));
</script>

<CircuitSchematic {scene} />
