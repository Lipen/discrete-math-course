<script>
  import { CARDINALITY_ENCODINGS } from "../../domain/sat/cardinality";
  import Formula from "../shared/Formula.svelte";
  import EncodingCard from "./EncodingCard.svelte";
  import { clauseTex, plural } from "./model";

  let { current, encoding, onEncoding } = $props();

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
        more: Math.max(0, clauses.length - 8),
      };
    });
  });

  const dimacs = $derived.by(() => {
    const f = current?.formula;
    if (!f) return "";
    const lines = [`p cnf ${f.vars.length} ${f.clauses.length}`];
    for (const clause of f.clauses) lines.push(`${clause.lits.join(" ")} 0`);
    return lines.slice(0, 260).join("\n") + (lines.length > 260 ? "\n..." : "");
  });
</script>

<section class="card sat-panel sat-encoding-panel">
  <h2>Кодировка</h2>
  <div id="encodings">
    {#if current}
      {#if current.scenario === "random"}
        <p class="sat-empty">
          Случайная 3-SAT: кардинальность не используется, CNF состоит только из клауз.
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
        <b>CNF</b>
        <span>
          {formula.vars.length} {plural(formula.vars.length, "переменная", "переменные", "переменных")}
        </span>
        <span>
          {formula.clauses.length} {plural(formula.clauses.length, "клауза", "клаузы", "клауз")}
        </span>
        <span class="sat-muted">{auxCount} aux</span>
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
              {#if group.more > 0}<span class="sat-more">+{group.more}</span>{/if}
            </div>
          </div>
        {/each}
      </div>
      <details class="sat-raw">
        <summary>DIMACS</summary>
        <pre>{dimacs}</pre>
      </details>
    {/if}
  </div>
</section>
