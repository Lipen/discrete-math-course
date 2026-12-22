<script>
  import Segmented from "./Segmented.svelte";

  let { stepMode = false, onChange = () => {}, label = "Режим разбора" } = $props();

  const options = [
    { id: "result", label: "Результат" },
    { id: "steps", label: "По шагам" },
  ];
</script>

<Segmented {options} value={stepMode ? "steps" : "result"} {onChange} {label} />
