<script>
  import Segmented from "../shared/Segmented.svelte";
  import { initialTab, setTabHash } from "../shared/tabs";
  import DfaTab from "./DfaTab.svelte";
  import NfaTab from "./NfaTab.svelte";
  import TmTab from "./TmTab.svelte";
  import DecidableTab from "./DecidableTab.svelte";

  const tabs = [
    { id: "dfa", label: "Автоматы" },
    { id: "nfa", label: "НКА и ε" },
    { id: "tm", label: "Машина Тьюринга" },
    { id: "decidable", label: "Неразрешимость" },
  ];

  let tab = $state(initialTab(tabs.map((item) => item.id), "dfa"));
  function changeTab(value) {
    tab = value;
    setTabHash(value);
  }
</script>

<div class="theory-app">
  <div class="theory-tabs">
    <Segmented options={tabs} value={tab} onChange={changeTab} label="Разделы теории вычислений" />
  </div>
  {#if tab === "dfa"}
    <DfaTab />
  {:else if tab === "nfa"}
    <NfaTab />
  {:else if tab === "tm"}
    <TmTab />
  {:else}
    <DecidableTab />
  {/if}
</div>
