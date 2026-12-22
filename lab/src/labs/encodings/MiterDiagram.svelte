<script>
  import Formula from "../shared/Formula.svelte";

  let { input, witness = null, custom = false, highlight = null, equivalent = false } = $props();

  const hotMiter = $derived(Boolean(highlight?.miter));
  const hotLeft = $derived((highlight?.leftGates?.length ?? 0) > 0);
  const hotRight = $derived((highlight?.rightGates?.length ?? 0) > 0);
  const hotInputs = $derived(new Set(highlight?.inputWires ?? []));

  const inputPositions = $derived.by(() => {
    const n = input.n;
    const ys =
      n === 1
        ? [94]
        : n === 2
          ? [74, 114]
          : Array.from({ length: n }, (_, index) => 54 + (index * 80) / Math.max(1, n - 1));
    return ys.map((y, index) => ({ index, y }));
  });

  const leftValue = $derived(witness ? (witness.leftOutput ? 1 : 0) : null);
  const rightValue = $derived(witness ? (witness.rightOutput ? 1 : 0) : null);
  const mValue = $derived(witness ? 1 : equivalent ? 0 : null);

  const leftSub = $derived(
    witness ? `f = ${leftValue}` : custom ? "таблица истинности" : `${input.left.length} вент.`,
  );
  const rightSub = $derived(
    witness ? `g = ${rightValue}` : custom ? "таблица истинности" : `${input.right.length} вент.`,
  );
  const xorSub = $derived(mValue === null ? "d = f ⊕ g" : `d = ${mValue}`);
  const mLabel = $derived(`m${mValue === null ? "" : ` = ${mValue}`}`);
  const busLabel = $derived(
    witness
      ? witness.inputs.map((bit, index) => `x${index + 1}=${bit}`).join(" · ")
      : `x1…x${input.n}`,
  );
  const aria = $derived(
    `Схема митера: ${busLabel}; две схемы A и B; их выходы сравнивает XOR; OR собирает расхождения; ${mLabel}.`,
  );
</script>

<div class="enc-miter-diagram">
  <svg
    class="enc-miter-diagram-svg"
    viewBox="0 0 640 198"
    role="img"
    aria-label={aria}
  >
    <g class:is-inspected={hotLeft}>
      <rect class="enc-miter-block-box" x="106" y="34" width="116" height="52" rx="4" />
      <text class="enc-miter-block-title" x="164" y="55">{custom ? "LUT A" : "Схема A"}</text>
      <text class="enc-miter-block-sub" x="164" y="72">{leftSub}</text>
    </g>
    <g class:is-inspected={hotRight}>
      <rect class="enc-miter-block-box" x="106" y="112" width="116" height="52" rx="4" />
      <text class="enc-miter-block-title" x="164" y="133">{custom ? "LUT B" : "Схема B"}</text>
      <text class="enc-miter-block-sub" x="164" y="150">{rightSub}</text>
    </g>

    {#each inputPositions as item (item.index)}
      {@const bit = witness ? (witness.inputs[item.index] ? 1 : 0) : null}
      <g class:is-inspected={hotInputs.has(item.index)}>
        <rect
          class={"enc-miter-input-pill" + (bit === 1 ? " is-on" : bit === 0 ? " is-off" : "")}
          x="8"
          y={item.y - 11}
          width="46"
          height="22"
          rx="3"
        />
        <text class="enc-miter-input-text" x="31" y={item.y + 4}>
          {bit === null ? `x${item.index + 1}` : `x${item.index + 1}=${bit}`}
        </text>
      </g>
    {/each}

    <path class="enc-miter-wire" d={inputPositions.map((item) => `M 54 ${item.y} H 78`).join(" ")} />
    <path
      class="enc-miter-wire"
      d={`M 78 ${inputPositions[0].y} V ${inputPositions[inputPositions.length - 1].y}`}
    />
    <path class="enc-miter-wire" d="M 78 94 C 92 94 92 60 106 60" />
    <path class="enc-miter-wire" d="M 78 94 C 92 94 92 138 106 138" />

    <path class="enc-miter-wire" d="M 222 60 C 254 60 254 82 286 82" />
    <path class="enc-miter-wire" d="M 222 138 C 254 138 254 106 286 106" />

    <g class:is-inspected={hotMiter}>
      <rect class="enc-miter-block-box" x="286" y="66" width="82" height="54" rx="4" />
      <text class="enc-miter-block-title" x="327" y="88">XOR</text>
      <text class="enc-miter-block-sub" x="327" y="104">{xorSub}</text>
    </g>
    <path class="enc-miter-wire" d="M 368 93 H 408" />

    <g class:is-inspected={hotMiter}>
      <rect class="enc-miter-block-box" x="408" y="66" width="88" height="54" rx="4" />
      <text class="enc-miter-block-title" x="452" y="88">OR</text>
      <text class="enc-miter-block-sub" x="452" y="104">k = 1</text>
    </g>
    <path
      class={"enc-miter-wire" + (mValue === 1 ? " is-on" : mValue === 0 ? " is-off" : "")}
      d="M 496 93 H 522"
    />

    <g class:is-inspected={hotMiter}>
      <rect
        class={"enc-miter-output-pill" + (mValue === 1 ? " is-on" : mValue === 0 ? " is-off" : "")}
        x="522"
        y="79"
        width="84"
        height="28"
        rx="4"
      />
      <text class="enc-miter-output-text" x="564" y="97">{mLabel}</text>
    </g>
  </svg>
  <p class="hint enc-miter-diagram-note">
    Общие входы идут в схемы A и B; их выходы сравнивает XOR, а расхождения собирает OR.
    Здесь у каждой схемы один выход (<Formula tex="k = 1" />), поэтому OR пропускает d без изменений;
    при <Formula tex="k > 1" /> на его месте было бы OR-дерево из <Formula tex="k - 1" /> вентилей.
  </p>
</div>
