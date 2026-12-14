<script>
  import Formula from "../shared/Formula.svelte";
  import RichText from "./RichText.svelte";

  let { view } = $props();
</script>

<section class="card">
  <h2>Формула</h2>
  <div class="enc-formula-head" id="formula-head">{#if view}<span>{view.headText}</span>{/if}</div>
  <div class="enc-groups" id="groups">
    {#if view}
      {#each view.groups as group (group.index)}
        <div class={`enc-group term-${group.term}`}>
          <div class="enc-group-head">
            <span class="enc-group-index">{group.index}</span>
            <b>{group.title}</b>
            <span class="enc-count">{group.amount} {group.amountLabel}</span>
          </div>
          <RichText text={group.rule} class="enc-rule" />
          <div class="enc-clauses">
            {#each group.clauses as tex, index (index)}
              <span class="enc-clause"><Formula {tex} /></span>
            {/each}
            {#if group.more > 0}<span class="enc-more">+{group.more}</span>{/if}
          </div>
        </div>
      {/each}
      {#if view.groups.length === 0}
        <p class="hint">Клауз нет: формула истинна на любом наборе.</p>
      {/if}
    {/if}
  </div>
  <details class="enc-raw">
    <summary>Сырой CNF</summary>
    <pre id="raw">{view ? view.rawText : ""}</pre>
  </details>
</section>
