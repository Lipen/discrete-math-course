<script>
  import { pluralRu } from "../../domain/counting";

  let { card, onSelect } = $props();
</script>

<button
  type="button"
  class={`sat-enc-card${card.active ? " active" : ""}`}
  aria-pressed={card.active ? "true" : "false"}
  data-action={card.kind === "encoding" ? "encoding" : undefined}
  data-encoding={card.kind === "encoding" ? card.encoding : undefined}
  data-focus-key={card.kind === "encoding" ? `encoding-${card.encoding}` : "encoding-alo"}
  disabled={card.kind === "alo"}
  onclick={card.kind === "encoding" ? () => onSelect(card.encoding) : undefined}
>
  <span class="sat-enc-head">
    <b>{card.label}</b>
    <span class="sat-enc-aux" title="вспомогательные переменные">{card.aux} вспом.</span>
  </span>
  <span class="sat-enc-short">{card.short}</span>
  <span class="sat-enc-stats">
    <span>{card.vars} пер.</span>
    <span>{card.clauses} {pluralRu(card.clauses, "дизъюнкт", "дизъюнкта", "дизъюнктов")}</span>
  </span>
  <span class="sat-enc-bar"><i style={`width: ${card.bar}%`}></i></span>
</button>
