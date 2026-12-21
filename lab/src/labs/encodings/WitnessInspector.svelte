<script>
  import Formula from "../shared/Formula.svelte";
  import RichText from "./RichText.svelte";

  let { inspection, onClause, onVariable, onClose } = $props();
</script>

<section class="card enc-inspector" id="inspector" aria-label="Инспектор ограничения и объекта">
  <div class="enc-inspector-head">
    <div>
      <span class="enc-kicker">
        {inspection.kind === "clause"
          ? `Дизъюнкт ${inspection.clauseIndex + 1}`
          : `Переменная ${inspection.variableId}`} · группа «{inspection.groupTitle}»
      </span>
      <h2>{inspection.title}</h2>
    </div>
    <button
      type="button"
      class="enc-inspector-close"
      aria-label="Снять выбор"
      data-focus-key="inspector-close"
      onclick={onClose}
    >×</button>
  </div>

  <div class="enc-inspector-formula">
    <Formula tex={inspection.tex} />
  </div>
  <p class="enc-inspector-semantic">{inspection.semantic}</p>

  {#if inspection.literals.length}
    <div class="enc-inspector-piece">
      <span class="enc-modal-label">
        {inspection.kind === "clause" ? "Литералы: нажмите, чтобы изучить переменную" : "Переменная"}
      </span>
      <div class="enc-inspector-literals">
        {#each inspection.literals as literal, index (index)}
          <button
            type="button"
            class={
              "enc-lit" +
              (literal.truth === true ? " is-true" : literal.truth === false ? " is-false" : "") +
              (inspection.kind === "variable" ? " is-current" : "")
            }
            data-focus-key={`literal-${literal.id}`}
            aria-pressed={inspection.kind === "variable" ? "true" : "false"}
            aria-label={`Переменная ${literal.id}`}
            onclick={() => onVariable(literal.id)}
          >
            <Formula tex={literal.tex} />
            {#if literal.truth !== null}
              <span class="enc-lit-mark">{literal.truth ? "истина" : "ложь"}</span>
            {/if}
          </button>
        {/each}
      </div>
    </div>
  {/if}

  {#if inspection.facts.length}
    <div class="enc-inspector-piece">
      <span class="enc-modal-label">Связь с объектом</span>
      <dl class="enc-inspector-facts">
        {#each inspection.facts as item, index (index)}
          <div class={"enc-fact" + (item.kind ? ` ${item.kind}` : "")}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        {/each}
      </dl>
    </div>
  {/if}

  {#if inspection.groupRule}
    <div class="enc-inspector-piece">
      <span class="enc-modal-label">Принцип группы</span>
      <RichText text={inspection.groupRule} class="enc-rule" />
    </div>
  {/if}

  {#if inspection.relatedClauses.length}
    <div class="enc-inspector-piece">
      <span class="enc-modal-label">Дизъюнкты с этой переменной: {inspection.relatedClauses.length}</span>
      <div class="enc-clauses">
        {#each inspection.relatedClauses.slice(0, 12) as index (index)}
          <button
            type="button"
            class="enc-clause enc-clause-btn"
            data-focus-key={`related-clause-${index}`}
            onclick={() => onClause(index)}
          >#{index + 1}</button>
        {/each}
        {#if inspection.relatedClauses.length > 12}
          <span class="enc-count">+{inspection.relatedClauses.length - 12}</span>
        {/if}
      </div>
    </div>
  {/if}
</section>
