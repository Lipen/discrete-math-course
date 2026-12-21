<script>
  import Formula from "../shared/Formula.svelte";
  import RichText from "./RichText.svelte";
  import Modal from "../shared/Modal.svelte";

  let { view, selectedClause = null, onSelectClause = () => {} } = $props();
  let openIndex = $state(null);
  const openGroup = $derived(view?.groups.find((group) => group.index === openIndex) ?? null);
</script>

<section class="card">
  <h2>Формула</h2>
  <div class="enc-formula-head" id="formula-head">{#if view}<span>{view.headText}</span>{/if}</div>
  <p class="hint enc-formula-hint">Нажмите на дизъюнкт — он подсветит свой объект в свидетеле и покажет ограничение в терминах задачи.</p>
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
            {#each group.clauses as item (item.index)}
              <button
                type="button"
                class={"enc-clause enc-clause-btn" + (selectedClause === item.index ? " is-selected" : "")}
                data-clause-index={item.index}
                data-focus-key={`clause-${item.index}`}
                aria-pressed={selectedClause === item.index ? "true" : "false"}
                onclick={() => onSelectClause(item.index)}
              ><Formula tex={item.tex} /></button>
            {/each}
            {#if group.more > 0}
              <button
                type="button"
                class="enc-more"
                aria-label={`Показать все дизъюнкты: ${group.title}`}
                onclick={() => (openIndex = group.index)}
              >+{group.more}</button>
            {/if}
          </div>
        </div>
      {/each}
      {#if view.groups.length === 0}
        <p class="hint">Дизъюнктов нет: формула истинна на любом наборе.</p>
      {/if}
    {/if}
  </div>
  <details class="enc-raw">
    <summary>DIMACS и все дизъюнкты</summary>
    <pre id="raw">{view ? view.rawText : ""}</pre>
  </details>
  {#if openGroup}
    <Modal
      eyebrow={`Группа ${openGroup.index} · ${openGroup.amount} ${openGroup.amountLabel}`}
      title={openGroup.title}
      description="Принцип ограничения и все дизъюнкты группы."
      onClose={() => (openIndex = null)}
    >
      <div class="enc-modal-principle">
        <span class="enc-modal-label">Принцип ограничения</span>
        <RichText text={openGroup.rule} class="enc-rule" />
      </div>
      <span class="enc-modal-label">Все дизъюнкты</span>
      <div class="enc-clauses">
        {#each openGroup.allClauses as item (item.index)}
          <button
            type="button"
            class={"enc-clause enc-clause-btn" + (selectedClause === item.index ? " is-selected" : "")}
            data-clause-index={item.index}
            data-focus-key={`modal-clause-${item.index}`}
            aria-pressed={selectedClause === item.index ? "true" : "false"}
            onclick={() => {
              onSelectClause(item.index);
              openIndex = null;
            }}
          ><Formula tex={item.tex} /></button>
        {/each}
      </div>
    </Modal>
  {/if}
</section>
