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
    hint={String.raw`Автомату достаточно помнить, какая часть шаблона $01$ уже совпала с концом прочитанного слова. Проверьте, какие такие префиксы реально достижимы и попарно различимы.`}
    explanation={String.raw`Нужны состояния для пустого совпадения, последнего символа $0$ и суффикса $01$. Они попарно различимы: $01$ принимается, а $0$ и $\varepsilon$ — нет; продолжение $1$ различает $\varepsilon$ и $0$. Значит, минимальный ДКА имеет три состояния.`}
    applyLabel="Открыть автомат на стенде"
    onApply={() => changeTab("dfa")}
  />
</div>
