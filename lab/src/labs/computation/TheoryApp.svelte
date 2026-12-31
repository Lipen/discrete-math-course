<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import GraphEditor from "../shared/GraphEditor.svelte";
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

  const minimalSuffixNodes = [
    { id: "q0", label: "q0", subLabel: "ε", x: 120, y: 130, accepting: false },
    { id: "q1", label: "q1", subLabel: "0", x: 270, y: 80, accepting: false },
    { id: "q2", label: "q2", subLabel: "01", x: 420, y: 130, accepting: true },
  ];
  const minimalSuffixEdges = [
    { id: "q0-0-q1", from: "q0", to: "q1", label: "0" },
    { id: "q0-1-q0", from: "q0", to: "q0", label: "1" },
    { id: "q1-0-q1", from: "q1", to: "q1", label: "0" },
    { id: "q1-1-q2", from: "q1", to: "q2", label: "1" },
    { id: "q2-0-q1", from: "q2", to: "q1", label: "0" },
    { id: "q2-1-q0", from: "q2", to: "q0", label: "1" },
  ];
</script>

{#snippet minimalSuffixDfa()}
  <figure class="theory-solution-figure">
    <GraphEditor
      nodes={minimalSuffixNodes}
      edges={minimalSuffixEdges}
      width={540}
      height={240}
      nodeRadius={24}
      startNodeId="q0"
      allowAddNodes={false}
      allowConnect={false}
      draggable={false}
      layoutEnabled={false}
      svgClass="theory-solution-svg"
      svgAriaLabel="Минимальный ДКА для слов, заканчивающихся на 01: q0 — пустое совпадение, q1 — последний символ 0, q2 — суффикс 01, принимающее состояние"
    />
    <figcaption>
      q0 помнит пустое совпадение, q1 — последний символ 0, q2 — суффикс 01 и принимает.
      Под вершинами подписано, какой части шаблона соответствует состояние.
    </figcaption>
  </figure>
{/snippet}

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

  {#if tab === "dfa"}
    <ChallengeCard
      title="Минимальный ДКА для суффикса"
      prompt={String.raw`Сколько состояний в минимальном ДКА, распознающем слова над $\{0,1\}$, которые заканчиваются на $01$?`}
      formulas={[String.raw`L = \{w \in \{0,1\}^* : w \text{ заканчивается на } 01\}`, String.raw`\#\text{состояний} = ?`]}
      inputLabel="Число состояний"
      placeholder="число"
      accepted={["3", "три"]}
      hint={String.raw`Автомату достаточно помнить, какая часть шаблона $01$ уже совпала с концом прочитанного слова. Проверьте, какие такие префиксы реально достижимы и попарно различимы.`}
      explanation={String.raw`Нужны состояния для пустого совпадения, последнего символа $0$ и суффикса $01$. Они попарно различимы: $01$ принимается, а $0$ и $\varepsilon$ — нет; продолжение $1$ различает $\varepsilon$ и $0$. Значит, минимальный ДКА имеет три состояния.`}
      solution={minimalSuffixDfa}
      applyLabel="Открыть автомат на стенде"
      onApply={() => changeTab("dfa")}
    />
  {/if}
</div>
