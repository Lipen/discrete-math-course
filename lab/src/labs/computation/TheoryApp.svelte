<script>
  import Segmented from "../shared/Segmented.svelte";
  import DfaTab from "./DfaTab.svelte";
  import TmTab from "./TmTab.svelte";
  import DecidableTab from "./DecidableTab.svelte";

  const tabs = [
    { id: "dfa", label: "Автоматы" },
    { id: "tm", label: "Машина Тьюринга" },
    { id: "decidable", label: "Неразрешимость" },
  ];

  let tab = $state("dfa");
</script>

<div class="theory-app">
  <div class="theory-tabs">
    <Segmented options={tabs} value={tab} onChange={(value) => (tab = value)} label="Разделы теории вычислений" />
  </div>
  {#if tab === "dfa"}
    <DfaTab />
  {:else if tab === "tm"}
    <TmTab />
  {:else}
    <DecidableTab />
  {/if}
</div>
