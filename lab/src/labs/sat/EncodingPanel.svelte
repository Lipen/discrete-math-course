<script>
  import { CARDINALITY_ENCODINGS } from "../../domain/sat/cardinality";
  import Formula from "../shared/Formula.svelte";
  import EncodingCard from "./EncodingCard.svelte";
  import Modal from "../shared/Modal.svelte";
  import { pluralRu } from "../../domain/counting";
  import { clauseTex } from "./model";

  let { current, encoding, onEncoding } = $props();
  let openKey = $state(null);

  const cards = $derived.by(() => {
    const built = current;
    if (!built || built.scenario === "random") return [];
    if (built.scenario === "constraint" && built.cardinality && built.cardinality.kind === "at-least-1") {
      return [
        {
          kind: "alo",
          encoding: null,
          label: "ALO",
          short: "один дизъюнкт: хотя бы один входной литерал",
          vars: built.formula.vars.length,
          clauses: built.formula.clauses.length,
          aux: 0,
          active: true,
          bar: 100,
        },
      ];
    }
    const max = Math.max(1, ...built.comparison.map((item) => item.clauses));
    return built.comparison.map((item) => {
      const info = CARDINALITY_ENCODINGS.find((entry) => entry.id === item.encoding);
      return {
        kind: "encoding",
        encoding: item.encoding,
        label: info?.label ?? item.encoding,
        short: info?.short ?? "",
        vars: item.vars,
        clauses: item.clauses,
        aux: item.aux,
        active: item.encoding === encoding,
        bar: Math.max(5, (item.clauses / max) * 100),
      };
    });
  });

  const formula = $derived(current?.formula ?? null);
  const auxCount = $derived(current ? current.formula.vars.length - current.inputCount : 0);
  const formulaGroups = $derived.by(() => {
    const f = current?.formula;
    if (!f) return [];
    const groups = f.groups.filter((group) => f.clauses.some((clause) => clause.group === group.key));
    return groups.map((group, groupIndex) => {
      const clauses = f.clauses.filter((clause) => clause.group === group.key);
      return {
        key: group.key,
        term: groupIndex % 12,
        title: group.title,
        rule: group.rule,
        count: clauses.length,
        clauses: clauses.slice(0, 8).map((clause) => clauseTex(f, clause)),
        allClauses: clauses.map((clause) => clauseTex(f, clause)),
        more: Math.max(0, clauses.length - 8),
      };
    });
  });

  const openGroup = $derived(formulaGroups.find((group) => group.key === openKey) ?? null);

  const dimacs = $derived.by(() => {
    const f = current?.formula;
    if (!f) return "";
    const lines = [`p cnf ${f.vars.length} ${f.clauses.length}`];
    for (const clause of f.clauses) lines.push(`${clause.lits.join(" ")} 0`);
    return lines.slice(0, 260).join("\n") + (lines.length > 260 ? "\n..." : "");
  });
</script>

<section class="card sat-panel sat-encoding-panel">
  <h2>Кодировка ограничения</h2>
  {#if current && current.scenario !== "random"}
    <p class="hint">
      Ограничение мощности задаёт интервал <Formula tex="\ell \le |M| \le r" /> для числа истинных переменных
      полного набора <Formula tex="M" />. Кодировка — КНФ над входными и вспомогательными переменными, выполнимая
      для <Formula tex="M" /> ровно при попадании в этот интервал. Карточка выбирает кодировку того же
      ограничения: входной набор остаётся прежним, меняются только КНФ и её размер.
    </p>
  {/if}
  <div id="encodings">
    {#if current}
      {#if current.scenario === "random"}
        <p class="sat-empty">
          Случайная 3-SAT: ограничения мощности нет, КНФ состоит только из дизъюнктов.
        </p>
      {:else if cards.length === 1 && cards[0].kind === "alo"}
        <EncodingCard card={cards[0]} onSelect={onEncoding} />
      {:else}
        <div class="sat-encoding-grid">
          {#each cards as card (card.encoding)}
            <EncodingCard {card} onSelect={onEncoding} />
          {/each}
        </div>
      {/if}
    {/if}
  </div>
  <div id="formula">
    {#if current && formula}
      <div class="sat-formula-head">
        <b>КНФ</b>
        <span>
          {formula.vars.length} {pluralRu(formula.vars.length, "переменная", "переменные", "переменных")}
        </span>
        <span>
          {formula.clauses.length} {pluralRu(formula.clauses.length, "дизъюнкт", "дизъюнкта", "дизъюнктов")}
        </span>
        <span class="sat-muted">{auxCount} вспом. пер.</span>
      </div>
      <div class="sat-groups">
        {#each formulaGroups as group (group.key)}
          <div class={`sat-group term-${group.term}`}>
            <div class="sat-group-head">
              <b>{group.title}</b>
              <span class="sat-count">{group.count}</span>
            </div>
            <p class="sat-group-rule">{group.rule}</p>
            <div class="sat-clauses">
              {#each group.clauses as tex, index (index)}
                <span class="sat-clause"><Formula {tex} /></span>
              {/each}
              {#if group.more > 0}
                <button
                  type="button"
                  class="sat-more"
                  aria-label={`Показать все дизъюнкты: ${group.title}`}
                  onclick={() => (openKey = group.key)}
                >+{group.more}</button>
              {/if}
            </div>
          </div>
        {/each}
      </div>
      <details class="sat-raw">
        <summary>DIMACS</summary>
        <pre>{dimacs}</pre>
      </details>
      {#if openGroup}
        <Modal
          eyebrow={`Группа · ${openGroup.count} ${pluralRu(openGroup.count, "дизъюнкт", "дизъюнкта", "дизъюнктов")}`}
          title={openGroup.title}
          description="Принцип ограничения и все дизъюнкты группы."
          onClose={() => (openKey = null)}
        >
          <div class="sat-modal-principle">
            <span class="sat-modal-label">Принцип ограничения</span>
            <p class="sat-group-rule">{openGroup.rule}</p>
          </div>
          <span class="sat-modal-label">Все дизъюнкты</span>
          <div class="sat-clauses">
            {#each openGroup.allClauses as tex, index (index)}
              <span class="sat-clause"><Formula {tex} /></span>
            {/each}
          </div>
        </Modal>
      {/if}
    {/if}
  </div>
</section>
