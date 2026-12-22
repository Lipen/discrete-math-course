<script>
  import Formula from "../shared/Formula.svelte";

  let { input, witness = null, custom = false, highlight = null, equivalent = false } = $props();

  const hotMiter = $derived(Boolean(highlight?.miter));
  const hotLeft = $derived((highlight?.leftGates?.length ?? 0) > 0);
  const hotRight = $derived((highlight?.rightGates?.length ?? 0) > 0);
  const hotInputs = $derived(new Set(highlight?.inputWires ?? []));

  const outputCount = $derived(input.outputCount ?? 1);
  const hasOr = $derived(outputCount > 1);
  const vectorText = (values) => values.map((value) => (value ? 1 : 0)).join("");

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

  const diffBits = $derived(
    witness
      ? witness.leftOutputs.map((value, index) => (value !== witness.rightOutputs[index] ? 1 : 0))
      : equivalent
        ? Array.from({ length: outputCount }, () => 0)
        : null,
  );
  const diffText = $derived(diffBits ? diffBits.join("") : null);
  const mValue = $derived(witness ? 1 : equivalent ? 0 : null);

  const leftSub = $derived(
    witness
      ? `f = ${vectorText(witness.leftOutputs)}`
      : custom
        ? "таблица истинности"
        : `${input.left.length} вент.${outputCount > 1 ? ` · ${outputCount} вых.` : ""}`,
  );
  const rightSub = $derived(
    witness
      ? `g = ${vectorText(witness.rightOutputs)}`
      : custom
        ? "таблица истинности"
        : `${input.right.length} вент.${outputCount > 1 ? ` · ${outputCount} вых.` : ""}`,
  );
  const xorSub = $derived(
    outputCount === 1
      ? diffText === null
        ? "d = f ⊕ g"
        : `d = ${diffText}`
      : diffText === null
        ? "d_i = f_i ⊕ g_i"
        : `d = ${diffText}`,
  );
  const mLabel = $derived(`m${mValue === null ? "" : ` = ${mValue}`}`);
  const busLabel = $derived(
    witness
      ? witness.inputs.map((bit, index) => `x${index + 1}=${bit}`).join(" · ")
      : `x1…x${input.n}`,
  );
  const aria = $derived(
    `Схема митера: ${busLabel}; две схемы A и B; ${
      hasOr
        ? `${outputCount} пар выходов сравнивают XOR, расхождения собирает OR-дерево`
        : "выходы сравнивает XOR"
    }; ${mLabel}.`,
  );
  const svgWidth = $derived(hasOr ? 650 : 550);
</script>

<div class="enc-miter-diagram">
  <svg
    class="enc-miter-diagram-svg"
    viewBox={`0 0 ${svgWidth} 198`}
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

    <path class="enc-miter-wire" d="M 222 60 C 258 60 264 82 300 82" />
    <path class="enc-miter-wire" d="M 222 138 C 258 138 264 106 300 106" />

    <g class:is-inspected={hotMiter}>
      <rect class="enc-miter-block-box" x="300" y="66" width="106" height="54" rx="4" />
      <text class="enc-miter-block-title" x="353" y="88">
        {outputCount > 1 ? `XOR ×${outputCount}` : "XOR"}
      </text>
      <text class="enc-miter-block-sub" x="353" y="104">{xorSub}</text>
    </g>

    {#if hasOr}
      <path
        class={"enc-miter-wire" + (mValue === 1 ? " is-on" : mValue === 0 ? " is-off" : "")}
        d="M 406 93 H 424"
      />
      <g class:is-inspected={hotMiter}>
        <rect class="enc-miter-block-box" x="424" y="66" width="100" height="54" rx="4" />
        <text class="enc-miter-block-title" x="474" y="88">OR-дерево</text>
        <text class="enc-miter-block-sub" x="474" y="104">{outputCount - 1} вент.</text>
      </g>
      <path
        class={"enc-miter-wire" + (mValue === 1 ? " is-on" : mValue === 0 ? " is-off" : "")}
        d="M 524 93 H 542"
      />
      <g class:is-inspected={hotMiter}>
        <rect
          class={"enc-miter-output-pill" + (mValue === 1 ? " is-on" : mValue === 0 ? " is-off" : "")}
          x="542"
          y="79"
          width="84"
          height="28"
          rx="4"
        />
        <text class="enc-miter-output-text" x="584" y="97">{mLabel}</text>
      </g>
    {:else}
      <path
        class={"enc-miter-wire" + (mValue === 1 ? " is-on" : mValue === 0 ? " is-off" : "")}
        d="M 406 93 H 440"
      />
      <g class:is-inspected={hotMiter}>
        <rect
          class={"enc-miter-output-pill" + (mValue === 1 ? " is-on" : mValue === 0 ? " is-off" : "")}
          x="440"
          y="79"
          width="84"
          height="28"
          rx="4"
        />
        <text class="enc-miter-output-text" x="482" y="97">{mLabel}</text>
      </g>
    {/if}
  </svg>
  <p class="hint enc-miter-diagram-note">
    Общие входы идут в схемы A и B.
    {#if hasOr}
      {outputCount} пар выходов сравнивает XOR, а OR-дерево собирает расхождения в
      <Formula tex="m" />.
    {:else}
      XOR сравнивает их выходы.
    {/if}
    {#if witness}
      Вход даёт <Formula tex={`d = ${diffText}`} /> и <Formula tex="m = 1" /> — это различающий вход.
    {:else}
      На всех входах <Formula tex="f = g" />, поэтому <Formula tex={`d = ${diffText ?? "0"}`} /> и
      <Formula tex="m = 0" /> — митер невыполним.
    {/if}
  </p>
</div>

<div class="enc-miter-general">
  <div class="enc-miter-general-title">Общая конструкция митера</div>
  <svg
    class="enc-miter-general-svg"
    viewBox="0 0 566 114"
    role="img"
    aria-label="Общая конструкция митера: общие входы подаются на схемы A и B; k пар выходов сравниваются XOR; расхождения собираются OR-деревом в m."
  >
    <rect class="enc-miter-input-pill" x="8" y="46" width="62" height="22" rx="3" />
    <text class="enc-miter-input-text" x="39" y="61">x1…xn</text>
    <path class="enc-miter-wire" d="M 70 57 H 88" />
    <path class="enc-miter-wire" d="M 88 31 V 83" />
    <path class="enc-miter-wire" d="M 88 31 H 104" />
    <path class="enc-miter-wire" d="M 88 83 H 104" />

    <rect class="enc-miter-block-box" x="104" y="14" width="108" height="34" rx="4" />
    <text class="enc-miter-block-title" x="158" y="29">Схема A</text>
    <text class="enc-miter-block-sub" x="158" y="42">f1…fk</text>
    <rect class="enc-miter-block-box" x="104" y="66" width="108" height="34" rx="4" />
    <text class="enc-miter-block-title" x="158" y="81">Схема B</text>
    <text class="enc-miter-block-sub" x="158" y="94">g1…gk</text>

    <path class="enc-miter-wire" d="M 212 31 H 242 V 43 H 272" />
    <path class="enc-miter-wire" d="M 212 83 H 242 V 68 H 272" />
    <rect class="enc-miter-block-box" x="272" y="30" width="92" height="50" rx="4" />
    <text class="enc-miter-block-title" x="318" y="51">XOR</text>
    <text class="enc-miter-block-sub" x="318" y="68">k вентилей</text>

    <path class="enc-miter-wire" d="M 364 55 H 404" />
    <text class="enc-miter-block-sub" x="384" y="45">d1…dk</text>
    <rect class="enc-miter-block-box" x="404" y="30" width="88" height="50" rx="4" />
    <text class="enc-miter-block-title" x="448" y="51">OR</text>
    <text class="enc-miter-block-sub" x="448" y="68">дерево</text>

    <path class="enc-miter-wire is-on" d="M 492 55 H 522" />
    <rect class="enc-miter-output-pill" x="522" y="43" width="36" height="24" rx="4" />
    <text class="enc-miter-output-text" x="540" y="59">m</text>
  </svg>
  <p class="hint enc-miter-general-note">
    При <Formula tex="k" /> выходах XOR сравнивает <Formula tex="k" /> пар, а OR-дерево собирает расхождения.
    В конкретной схеме выше показано текущее k: при <Formula tex="k = 1" /> остаётся один XOR, при
    <Formula tex="k > 1" /> появляется OR-дерево.
  </p>
</div>
