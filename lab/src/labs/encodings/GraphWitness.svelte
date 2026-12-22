<script>
  import { edgeKey } from "../../domain/encoding/graph-utils";
  import { circlePoints, nodeRadius } from "./geometry";

  let { witness, n, triangleFree, highlight = null } = $props();

  const points = $derived(circlePoints(n));
  const radius = $derived(nodeRadius(n, "circle"));
  const hotVertices = $derived(new Set(highlight?.vertices ?? []));
  const hotEdges = $derived(new Set((highlight?.edges ?? []).map(([u, v]) => edgeKey(u, v))));
  const hint = $derived(
    `Рёбер ${witness.edges.length}. Степени совпали с заказом. ${
      triangleFree ? "Треугольников нет." : `Треугольников: ${witness.triangles.length}.`
    }`,
  );
  const triangles = $derived(
    witness.triangles.map((triangle) => `(${triangle.map((v) => v + 1).join(", ")})`).join(" "),
  );
</script>

<div class="enc-draw">
  <svg viewBox="0 0 320 250" role="img" aria-label="Синтезированный граф">
    {#each witness.edges as [u, v]}
      <line
        x1={points[u].x}
        y1={points[u].y}
        x2={points[v].x}
        y2={points[v].y}
        class={"enc-edge-line" + (hotEdges.has(edgeKey(u, v)) ? " is-inspected" : "")}
      />
    {/each}
    {#each witness.degrees as _degree, vertex (vertex)}
      <circle
        cx={points[vertex].x}
        cy={points[vertex].y}
        r={radius}
        class={"enc-node" + (hotVertices.has(vertex) ? " is-inspected" : "")}
      />
      <text
        x={points[vertex].x}
        y={points[vertex].y + 5}
        class="enc-node-label enc-node-label-sm"
        text-anchor="middle"
      >v{vertex + 1}</text>
    {/each}
  </svg>
</div>

<div class="enc-edge-list">
  <span class="enc-legend-label">Рёбра</span>
  {#if witness.edges.length}
    {#each witness.edges as [u, v] (edgeKey(u, v))}
      <span class={"enc-degree-chip" + (hotEdges.has(edgeKey(u, v)) ? " is-inspected" : "")}>v{u + 1}—v{v + 1}</span>
    {/each}
  {:else}
    <span class="enc-edge-empty">нет рёбер</span>
  {/if}
</div>
<div class="enc-legend">
  <span class="enc-legend-label">Степени</span>
  {#each witness.degrees as degree, vertex (vertex)}
    <span class={"enc-degree-chip" + (hotVertices.has(vertex) ? " is-inspected" : "")}>v{vertex + 1}: {degree}</span>
  {/each}
</div>
<p class="hint">{hint}</p>
{#if witness.triangles.length}
  <p class="hint">{triangles}</p>
{/if}
