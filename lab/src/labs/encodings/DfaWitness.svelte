<script>
  import { circlePoints } from "./geometry";

  let { witness, k, highlight = null } = $props();

  const points = $derived(circlePoints(k, 160, 140, 72));
  const hotTransitions = $derived(
    new Set((highlight?.transitions ?? []).map((item) => `${item.q}:${item.c}:${item.p}`)),
  );
  const hotStates = $derived(new Set(highlight?.states ?? []));
  const hotWords = $derived(new Set(highlight?.words ?? []));
  const edges = $derived.by(() => {
    const pts = circlePoints(k, 160, 140, 72);
    const pairs = new Map();
    for (let q = 0; q < k; q++) {
      for (let c = 0; c < 2; c++) {
        const p = witness.next[q][c];
        const key = `${q}-${p}`;
        if (!pairs.has(key)) pairs.set(key, { from: q, to: p, letters: [] });
        pairs.get(key).letters.push({ c, p, label: c === 0 ? "a" : "b" });
      }
    }
    const out = [];
    for (const { from, to, letters } of pairs.values()) {
      const a = pts[from];
      const b = pts[to];
      const label = letters.map((item) => item.label).join(",");
      if (from === to) {
        const ux = (a.x - 160) / 72;
        const uy = (a.y - 140) / 72;
        const tx = -uy;
        const ty = ux;
        const start = { x: a.x + tx * 11 + ux * 16, y: a.y + ty * 11 + uy * 16 };
        const end = { x: a.x - tx * 11 + ux * 16, y: a.y - ty * 11 + uy * 16 };
        const control = { x: a.x + ux * 48, y: a.y + uy * 48 };
        out.push({
          key: `${from}-${to}`,
          from,
          to,
          letters,
          d: `M ${start.x} ${start.y} Q ${control.x} ${control.y} ${end.x} ${end.y}`,
          labelX: control.x + ux * 8,
          labelY: control.y + uy * 8,
          label,
        });
        continue;
      }
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy) || 1;
      const sx = a.x + (dx / length) * 22;
      const sy = a.y + (dy / length) * 22;
      const tx = b.x - (dx / length) * 24;
      const ty = b.y - (dy / length) * 24;
      const cx = (sx + tx) / 2 - (dy / length) * 28;
      const cy = (sy + ty) / 2 + (dx / length) * 28;
      const mx = (sx + 2 * cx + tx) / 4;
      const my = (sy + 2 * cy + ty) / 4;
      out.push({
        key: `${from}-${to}`,
        from,
        to,
        letters,
        d: `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`,
        labelX: mx,
        labelY: my - 6,
        label,
      });
    }
    return out;
  });

  const unreachable = $derived(
    witness.reachable
      .map((value, q) => (value ? 0 : q))
      .filter((q) => q !== 0),
  );
  const unreachableText = $derived(
    unreachable.length === 1
      ? `Состояние q${unreachable[0]} недостижимо: его можно удалить, словарь не изменится.`
      : `Состояния ${unreachable.map((q) => `q${q}`).join(", ")} недостижимы: их можно удалить, словарь не изменится.`,
  );
</script>

<div class="enc-draw">
  <svg viewBox="0 0 340 300" role="img" aria-label="Синтезированный автомат">
    <defs>
      <marker
        id="enc-dfa-arrow"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="7"
        markerHeight="7"
        orient="auto-start-reverse"
      >
        <path d="M 0 0 L 10 5 L 0 10 z" class="enc-arrow-head" />
      </marker>
    </defs>
    {#each edges as edge (edge.key)}
      {@const hot = edge.letters.some(({ c, p }) => hotTransitions.has(`${edge.from}:${c}:${p}`))}
      <path
        d={edge.d}
        class={"enc-dfa-edge" + (hot ? " is-inspected" : "")}
        marker-end="url(#enc-dfa-arrow)"
      />
      <text
        x={edge.labelX}
        y={edge.labelY}
        class={"enc-dfa-label" + (hot ? " is-inspected" : "")}
        text-anchor="middle"
      >{edge.label}</text>
    {/each}
    <path
      d={`M ${points[0].x - 64} ${points[0].y + 6} Q ${points[0].x - 46} ${points[0].y + 6} ${points[0].x - 21} ${points[0].y + 3}`}
      class="enc-dfa-edge"
      marker-end="url(#enc-dfa-arrow)"
    />
    <text x={points[0].x - 68} y={points[0].y + 10} class="enc-dfa-label" text-anchor="end">старт</text>
    {#each Array.from({ length: k }, (_, q) => q) as q (q)}
      <g class={(witness.reachable[q] ? "" : "is-unreachable") + (hotStates.has(q) ? " is-inspected" : "")}>
        {#if witness.accepting[q]}
          <circle cx={points[q].x} cy={points[q].y} r="23" class="enc-dfa-ring" />
        {/if}
        <circle cx={points[q].x} cy={points[q].y} r="19" class="enc-dfa-node" />
        <text x={points[q].x} y={points[q].y + 5} class="enc-dfa-node-label" text-anchor="middle">q{q}</text>
      </g>
    {/each}
  </svg>
</div>

<div class="enc-table-wrap">
  <table class="data enc-table">
    <thead>
      <tr><th>состояние</th><th>a</th><th>b</th><th>принимает</th></tr>
    </thead>
    <tbody>
      {#each Array.from({ length: k }, (_, q) => q) as q (q)}
        <tr class={hotStates.has(q) ? "is-inspected" : ""}>
          <td class="left">q{q}{witness.reachable[q] ? "" : " · недостижимо"}</td>
          <td>q{witness.next[q][0]}</td>
          <td>q{witness.next[q][1]}</td>
          <td>{witness.accepting[q] ? "да" : "нет"}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<div class="enc-table-wrap enc-trace-wrap">
  <table class="data enc-table">
    <thead>
      <tr><th>слово</th><th>путь</th><th>словарь</th></tr>
    </thead>
    <tbody>
      {#each witness.traces as trace, index (index)}
        <tr class={hotWords.has(index) ? "is-inspected" : ""}>
          <td class="left mono">{trace.word.text === "" ? "ε" : trace.word.text}</td>
          <td class="left mono">{trace.states.map((q) => `q${q}`).join(" → ")}</td>
          <td class={trace.accept ? "ok" : "bad"}>{trace.accept ? "принято" : "отвергнуто"}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

{#if unreachable.length}
  <div class="callout warn">{unreachableText}</div>
{/if}
