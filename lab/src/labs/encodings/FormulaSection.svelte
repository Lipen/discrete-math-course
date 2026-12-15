<script>
  import Formula from "../shared/Formula.svelte";
  import RichText from "./RichText.svelte";
  import Modal from "../shared/Modal.svelte";

  let { view } = $props();
  let openIndex = $state(null);
  const openGroup = $derived(view?.groups.find((group) => group.index === openIndex) ?? null);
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
            {#if group.more > 0}
              <button
                type="button"
                class="enc-more"
                aria-label={`Показать все клаузы: ${group.title}`}
                onclick={() => (openIndex = group.index)}
              >+{group.more}</button>
            {/if}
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
  {#if openGroup}
    <Modal
      eyebrow={`Группа ${openGroup.index} · ${openGroup.amount} ${openGroup.amountLabel}`}
      title={openGroup.title}
      description="Принцип ограничения и все клаузы группы."
      onClose={() => (openIndex = null)}
    >
      <div class="enc-modal-principle">
        <span class="enc-modal-label">Принцип ограничения</span>
        <RichText text={openGroup.rule} class="enc-rule" />
      </div>
      <span class="enc-modal-label">Все клаузы</span>
      <div class="enc-clauses">
        {#each openGroup.allClauses as tex, index (index)}
          <span class="enc-clause"><Formula {tex} /></span>
        {/each}
      </div>
    </Modal>
  {/if}
</section>
