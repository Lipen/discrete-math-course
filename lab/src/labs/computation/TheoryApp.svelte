<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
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

  <ChallengeCard
    title="Минимальный ДКА для суффикса"
    prompt={String.raw`Сколько состояний в минимальном ДКА, распознающем слова над $\{0,1\}$, которые заканчиваются на $01$?`}
    formulas={[String.raw`L = \{w \in \{0,1\}^* : w \text{ заканчивается на } 01\}`, String.raw`\#\text{состояний} = ?`]}
    inputLabel="Число состояний"
    placeholder="число"
    accepted={["3", "три"]}
    hint={String.raw`Автомату нужно помнить только последние символы, которые могут стать префиксом суффикса $01$: «нет ничего», «последний 0», «уже 01».`}
    explanation={String.raw`Нужны три состояния: нет подходящего суффикса, последний символ $0$, последние два символа $01$. Слова $\varepsilon$, $0$ и $01$ различают эти состояния, поэтому меньше трёх не обойтись.`}
    applyLabel="Открыть автомат на стенде"
    onApply={() => changeTab("dfa")}
  />
</div>
