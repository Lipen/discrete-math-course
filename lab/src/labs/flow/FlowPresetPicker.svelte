<script>
  import Modal from "../shared/Modal.svelte";
  import {
    bipartiteMatching,
    FLOW_PRESETS,
    flowLayout,
    MATCHING_PRESETS,
    maxFlow,
  } from "./model";

  let {
    mode = "flow",
    currentId = "",
    onChoose = (_id) => {},
    onClose = () => {},
  } = $props();

  function sideY(count) {
    if (count <= 1) return [160];
    const top = 75;
    const bottom = 245;
    return Array.from(
      { length: count },
      (_, index) => Math.round(top + (index * (bottom - top)) / (count - 1)),
    );
  }

  const flowItems = $derived(
    FLOW_PRESETS.map((preset) => {
      const result = maxFlow(preset.n, preset.edges);
      return {
        preset,
        nodes: flowLayout(preset.n),
        max: result.ok ? result.maxFlow : 0,
      };
    }),
  );

  const matchItems = $derived(
    MATCHING_PRESETS.map((preset) => {
      const result = bipartiteMatching(preset.left, preset.right, preset.edges);
      return {
        preset,
        leftNodes: sideY(preset.left).map((y) => [155, y]),
        rightNodes: sideY(preset.right).map((y) => [435, y]),
        size: result.ok ? result.size : 0,
      };
    }),
  );
</script>

<Modal
  eyebrow="примеры"
  title={mode === "flow" ? "Выбрать пример сети" : "Выбрать двудольный граф"}
  description={mode === "flow"
    ? "Готовые сети с разной структурой, разрезами и числом увеличивающих путей."
    : "Готовые двудольные графы: совершенное паросочетание, дефицит Холла и цикл."}
  {onClose}
>
  {#snippet footer()}
    <button type="button" class="ghost-btn" onclick={onClose}>Закрыть</button>
    <span>
      {currentId === "custom"
        ? mode === "flow"
          ? "Сейчас выбрана своя сеть; выбор пресета заменит её."
          : "Сейчас выбран свой граф; выбор пресета заменит его."
        : mode === "flow"
          ? "Выбор пресета заменит текущую сеть, раскладку и шаги."
          : "Выбор пресета заменит текущий двудольный граф и паросочетание."}
    </span>
  {/snippet}

  {#if mode === "flow"}
    <div class="flow-preset-picker-grid">
      {#each flowItems as item (item.preset.id)}
        <button
          type="button"
          class="flow-preset-card"
          class:is-current={item.preset.id === currentId}
          data-preset-id={item.preset.id}
          onclick={() => onChoose(item.preset.id)}
        >
          <span class="flow-preset-card-head">
            <b>{item.preset.label}</b>
            {#if item.preset.id === currentId}
              <span class="flow-preset-current">выбран</span>
            {/if}
          </span>
          <span class="flow-preset-preview" aria-hidden="true">
            <svg viewBox="0 0 590 320">
              {#each item.preset.edges as edge}
                {@const from = item.nodes[edge.from]}
                {@const to = item.nodes[edge.to]}
                {#if from && to}
                  <line
                    class="pv-edge"
                    x1={from[0]}
                    y1={from[1]}
                    x2={to[0]}
                    y2={to[1]}
                  />
                {/if}
              {/each}
              {#each item.nodes as point, index}
                <circle
                  class="pv-node"
                  class:pv-source={index === 0}
                  class:pv-sink={index === item.preset.n - 1}
                  cx={point[0]}
                  cy={point[1]}
                  r="24"
                />
              {/each}
            </svg>
          </span>
          <span class="flow-preset-card-desc">{item.preset.description}</span>
          <span class="flow-preset-meta">
            <span>{item.preset.n} вершин</span>
            <span>{item.preset.edges.length} рёбер</span>
            <span>max flow {item.max}</span>
          </span>
        </button>
      {/each}
    </div>
  {:else}
    <div class="flow-preset-picker-grid">
      {#each matchItems as item (item.preset.id)}
        <button
          type="button"
          class="flow-preset-card"
          class:is-current={item.preset.id === currentId}
          data-preset-id={item.preset.id}
          onclick={() => onChoose(item.preset.id)}
        >
          <span class="flow-preset-card-head">
            <b>{item.preset.label}</b>
            {#if item.preset.id === currentId}
              <span class="flow-preset-current">выбран</span>
            {/if}
          </span>
          <span class="flow-preset-preview" aria-hidden="true">
            <svg viewBox="0 0 590 320">
              {#each item.preset.edges as edge}
                {@const from = item.leftNodes[edge.left]}
                {@const to = item.rightNodes[edge.right]}
                {#if from && to}
                  <line
                    class="pv-edge"
                    x1={from[0]}
                    y1={from[1]}
                    x2={to[0]}
                    y2={to[1]}
                  />
                {/if}
              {/each}
              {#each item.leftNodes as point}
                <circle class="pv-node pv-left" cx={point[0]} cy={point[1]} r="24" />
              {/each}
              {#each item.rightNodes as point}
                <circle class="pv-node pv-right" cx={point[0]} cy={point[1]} r="24" />
              {/each}
            </svg>
          </span>
          <span class="flow-preset-card-desc">{item.preset.description}</span>
          <span class="flow-preset-meta">
            <span>|X| = {item.preset.left}</span>
            <span>|Y| = {item.preset.right}</span>
            <span>{item.preset.edges.length} рёбер</span>
            <span>ν = {item.size}</span>
          </span>
        </button>
      {/each}
    </div>
  {/if}
</Modal>
