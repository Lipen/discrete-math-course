<script lang="ts">
  import * as F from "../../domain/functions";
  import Formula from "../shared/Formula.svelte";

  const SUB = ["", "₁", "₂", "₃", "₄", "₅"];
  const SIZES = F.range(5);
  const COMPOSE_OPTIONS: Array<{ id: F.SecondMapKind; label: string }> = [
    { id: "identity", label: "Тождество" },
    { id: "cycle", label: "Цикл" },
    { id: "constant", label: "Константа" },
  ];

  let m = $state(4);
  let k = $state(4);
  let mapping = $state<F.Mapping>(F.initial());
  let selected = $state<number | null>(null);
  let focused = $state<number | null>(null);
  let squeezed = $state(false);
  let gKind = $state<F.SecondMapKind>("cycle");

  const base = $derived(F.facts(mapping, F.range(m), F.range(k)));
  const codomain = $derived(squeezed ? base.image : F.range(k));
  const facts = $derived(F.facts(mapping, F.range(m), codomain));
  const domain = $derived(F.range(m));
  const inverse = $derived(F.inverseAnalysis(mapping, domain, codomain));
  const kv = $derived(codomain.length);
  const c = $derived(F.counts(m, kv));
  const level = $derived(
    facts.bijective ? 3 : facts.surjective ? 2 : facts.injective ? 1 : 0,
  );

  const countsCaption = $derived(
    squeezed
      ? "Отображение A → im f: |A| = " + m + ", |B| = " + kv + "."
      : "Отображение A → B: |A| = " + m + ", |B| = " + kv + ".",
  );

  const countsNote = $derived.by(() => {
    const notes: string[] = [];
    if (m > kv)
      notes.push("Инъекций нет: домен больше кодомена, по принципу Дирихле склейки неизбежны.");
    else if (m < kv) notes.push("Сюръекций нет: значений больше, чем аргументов.");
    if (c.bijections > 0)
      notes.push(
        "Биекций " + c.bijections + " из " + c.functions.toLocaleString("ru-RU") + ".",
      );
    return notes.join(" ");
  });

  const verdict = $derived.by(() => {
    const prefix = squeezed ? "Кодомен сужен до образа. " : "";
    if (facts.bijective) {
      return {
        kind: "ok",
        text: prefix + "Биекция: потерь нет, есть обратная функция.",
      };
    }
    if (facts.injective) {
      return {
        kind: "warn",
        text:
          prefix +
          "Инъекция, но не сюръекция: " +
          facts.gaps +
          " " +
          plural(facts.gaps, "значение", "значения", "значений") +
          " без прообраза.",
      };
    }
    if (facts.surjective) {
      return {
        kind: "warn",
        text:
          prefix +
          "Сюръекция, но не инъекция: " +
          facts.collisions +
          " " +
          plural(facts.collisions, "склейка", "склейки", "склеек") +
          ".",
      };
    }
    return {
      kind: "bad",
      text:
        prefix +
        "Ни инъекция, ни сюръекция: " +
        facts.collisions +
        " " +
        plural(facts.collisions, "склейка", "склейки", "склеек") +
        " и " +
        facts.gaps +
        " " +
        plural(facts.gaps, "значение", "значения", "значений") +
        " без прообраза.",
    };
  });

  const imageTex = $derived.by(() => {
    const set = facts.image.length
      ? facts.image.map((y) => `b_{${y}}`).join(",\\ ")
      : "\\varnothing";
    return `\\operatorname{im} f = \\{${set}\\}, \\quad |\\operatorname{im} f| = ${facts.image.length}`;
  });

  const inverseTex = $derived.by(() => {
    if (!inverse.bijective) return "";
    const pairs = inverse.pairs
      .map(([value, x]) => `b_{${value}} \\mapsto a_{${x}}`)
      .join(",\\ ");
    return `f^{-1} = \\{${pairs}\\}`;
  });

  const inverseStatus = $derived.by(() => {
    if (inverse.bijective) {
      return {
        kind: "ok",
        text: squeezed
          ? "Биекция A → im f: обратная функция определена на всём образе."
          : "Биекция: обратная функция определена на всём B.",
      };
    }
    if (squeezed) {
      return {
        kind: "warn",
        text: "Кодомен сужен до образа, но f не инъективно: склейки мешают обратной функции.",
      };
    }
    if (!facts.injective && !facts.surjective) {
      return {
        kind: "bad",
        text: "Обратной функции нет: f не инъективно и не сюръективно.",
      };
    }
    if (!facts.injective) {
      return {
        kind: "warn",
        text: "Обратной функции нет: каждый b имеет прообраз, но некоторые прообразы склеены.",
      };
    }
    return {
      kind: "warn",
      text: "Обратной функции нет: f инъективно, но не сюръективно — есть пропуски.",
    };
  });

  const obstructionNote = $derived.by(() => {
    if (inverse.bijective) return "";
    if (squeezed) {
      return "Тождества f⁻¹∘f = id и f∘f⁻¹ = id требуют функции f⁻¹; при склейке её нельзя определить однозначно.";
    }
    if (facts.injective) {
      return "f — инъекция: на образе обратная функция есть, но пропуски не дают определить её на всём B. Тождества f⁻¹∘f = id и f∘f⁻¹ = id требуют функции B → A.";
    }
    if (facts.surjective) {
      return "Тождества f⁻¹∘f = id и f∘f⁻¹ = id требуют функции f⁻¹: B → A; склейки не дают выбрать единственный прообраз.";
    }
    return "Тождества f⁻¹∘f = id и f∘f⁻¹ = id требуют функции f⁻¹: B → A; склейки и пропуски делают её невозможной.";
  });

  const identityRows = $derived.by(() => {
    const rows: Array<{ tex: string; ok: boolean; checked: number; failures: number[] }> = [];
    if (inverse.left) {
      rows.push({
        tex: String.raw`f^{-1}\circ f = \operatorname{id}_A`,
        ok: inverse.left.holds,
        checked: inverse.left.checked,
        failures: inverse.left.failures,
      });
    }
    if (inverse.right) {
      rows.push({
        tex: String.raw`f\circ f^{-1} = \operatorname{id}_B`,
        ok: inverse.right.holds,
        checked: inverse.right.checked,
        failures: inverse.right.failures,
      });
    }
    return rows;
  });

  const inverseDiagram = $derived.by(() => {
    const rows = Math.max(m, inverse.pairs.length, 2);
    const W = 340;
    const H = Math.max(190, rows * 42 + 48);
    const leftX = 46;
    const rightX = 294;
    const top = 34;
    const bottom = H - 30;
    const yAt = (index: number, count: number): number =>
      count <= 1 ? (top + bottom) / 2 : top + (index * (bottom - top)) / (count - 1);
    return { W, H, leftX, rightX, yAt };
  });

  const inverseDiagramLabel = $derived.by(() => {
    const pairs = inverse.pairs.map(([value, x]) => `b${value} в a${x}`).join(", ");
    return "Обратное отображение: " + (pairs || "пусто") + ".";
  });

  const g = $derived(F.secondMap(gKind, codomain));
  const gFacts = $derived(F.facts(g, codomain, codomain));
  const composed = $derived(F.compose(g, mapping, domain));
  const composedFacts = $derived(F.facts(composed, domain, codomain));
  const gPairs = $derived(F.mappingPairs(g, codomain));
  const composedPairs = $derived(F.mappingPairs(composed, domain));
  const gTex = $derived.by(() => {
    const pairs = gPairs.map(([from, to]) => `b_{${from}} \\mapsto b_{${to}}`).join(",\\ ");
    return `g = \\{${pairs}\\}`;
  });
  const composedTex = $derived.by(() => {
    const pairs = composedPairs.map(([from, to]) => `a_{${from}} \\mapsto b_{${to}}`).join(",\\ ");
    return `h = g \\circ f = \\{${pairs}\\}`;
  });
  const gType = $derived.by(() => {
    if (gFacts.bijective) return "биекция B → B";
    if (gFacts.injective) return "инъекция B → B";
    if (gFacts.surjective) return "сюръекция B → B";
    return "не инъекция и не сюръекция B → B";
  });
  const composedVerdict = $derived.by(() => {
    if (composedFacts.bijective) {
      return { kind: "ok", text: "g∘f — биекция: потерь нет." };
    }
    if (composedFacts.injective) {
      return {
        kind: "warn",
        text:
          "g∘f — инъекция, но не сюръекция: " +
          composedFacts.gaps +
          " " +
          plural(composedFacts.gaps, "значение", "значения", "значений") +
          " без прообраза.",
      };
    }
    if (composedFacts.surjective) {
      return {
        kind: "warn",
        text:
          "g∘f — сюръекция, но не инъекция: " +
          composedFacts.collisions +
          " " +
          plural(composedFacts.collisions, "склейка", "склейки", "склеек") +
          ".",
      };
    }
    return {
      kind: "bad",
      text:
        "g∘f: " +
        composedFacts.collisions +
        " " +
        plural(composedFacts.collisions, "склейка", "склейки", "склеек") +
        " и " +
        composedFacts.gaps +
        " " +
        plural(composedFacts.gaps, "значение", "значения", "значений") +
        " без прообраза.",
    };
  });
  const compositionNote = $derived.by(() => {
    const addedCollisions = composedFacts.collisions - facts.collisions;
    const addedGaps = composedFacts.gaps - facts.gaps;
    if (addedCollisions === 0 && addedGaps === 0) {
      return gFacts.bijective
        ? "g — биекция B → B: пост-композиция сохраняет склейки и пропуски f."
        : "Число склеек и пропусков то же, что у f: на образе f отображение g не добавило новых потерь.";
    }
    const parts: string[] = [];
    if (addedCollisions > 0) parts.push("склеек на " + addedCollisions + " больше");
    if (addedGaps > 0) parts.push("пропусков на " + addedGaps + " больше");
    return "Композиция добавила потери: " + parts.join(", ") + ", чем у f.";
  });

  const editText = $derived.by(() => {
    if (squeezed) return "Кодомен сужен до образа. Верните его, чтобы менять стрелки.";
    if (selected !== null) return "Выберите значение для a" + selected + ".";
    if (focused !== null) return "Подсвечен прообраз b" + focused + ".";
    return "Клик по a выбирает аргумент, клик по b задаёт значение.";
  });

  const squeezeState = $derived.by(() => {
    if (squeezed) return { label: "Вернуть кодомен", disabled: false };
    if (base.gaps === 0) return { label: "Кодомен уже равен образу", disabled: true };
    return { label: "Сузить кодомен до образа", disabled: false };
  });

  const diagram = $derived.by(() => {
    const W = 480;
    const rows = Math.max(m, facts.fibers.length, 2);
    const H = Math.max(300, rows * 64 + 56);
    const leftX = 88;
    const rightX = 390;
    const top = 46;
    const bottom = H - 42;
    const yAt = (index: number, count: number): number =>
      count <= 1 ? (top + bottom) / 2 : top + (index * (bottom - top)) / (count - 1);
    return { W, H, leftX, rightX, yAt };
  });

  const diagramLabel = $derived.by(() => {
    const pairs = F.range(m)
      .map((x) => "a" + x + " в b" + mapping[x])
      .join(", ");
    const image = facts.image.map((y) => "b" + y).join(", ");
    return (
      "Отображение: " +
      pairs +
      ". Образ: " +
      (image || "пуст") +
      ". Склеек " +
      facts.collisions +
      ", пропусков " +
      facts.gaps +
      "."
    );
  });

  function term(value: number): string {
    return "term-" + ((value - 1) % 12);
  }

  function plural(n: number, one: string, few: string, many: string): string {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  function setSizes(nextM: number, nextK: number): void {
    if (nextM === m && nextK === k) return;
    m = nextM;
    k = nextK;
    mapping = F.sample(m, k);
    squeezed = false;
    selected = null;
    focused = null;
  }

  function preset(next: F.Mapping): void {
    mapping = next;
    squeezed = false;
    selected = null;
    focused = null;
  }

  function pickSource(x: number): void {
    if (squeezed) return;
    selected = selected === x ? null : x;
    focused = null;
  }

  function pickTarget(value: number): void {
    if (squeezed) return;
    if (selected !== null) {
      mapping = { ...mapping, [selected]: value };
      focused = null;
      selected = null;
    } else {
      focused = focused === value ? null : value;
    }
  }

  function toggleFiber(value: number): void {
    focused = focused === value ? null : value;
  }

  function reset(): void {
    m = 4;
    k = 4;
    mapping = F.initial();
    squeezed = false;
    selected = null;
    focused = null;
    gKind = "cycle";
  }

  function toggleSqueeze(): void {
    squeezed = !squeezed;
    selected = null;
    focused = null;
  }

  function activateKey(event: KeyboardEvent, action: () => void): void {
    if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      action();
    }
  }

  function ribbonKeydown(event: KeyboardEvent): void {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const container = event.currentTarget as HTMLElement;
    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>("button[data-value]"));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + step + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[next].focus();
    const value = Number(buttons[next].dataset.value);
    if (container.id === "m-size") setSizes(value, k);
    else setSizes(m, value);
  }

  function marksFor(row: number, col: number): string[] {
    return row < col ? ["и"] : row === col ? ["и", "с", "б"] : ["с"];
  }

  function mapLabel(row: number, col: number): string {
    const kind =
      row < col
        ? "возможны инъекции"
        : row === col
          ? "возможны все три типа"
          : "возможны сюръекции";
    return "|A| = " + row + ", |B| = " + col + ": " + kind;
  }

  const LE_TEX = String.raw`|A| \le |B|`;
  const GE_TEX = String.raw`|A| \ge |B|`;
  const EQ_TEX = "|A| = |B|";
</script>

<section class="card">
  <div class="toolbar">
    <div class="field">
      <span class="field-label">Домен |A|</span>
      <div
        class="segmented"
        id="m-size"
        role="group"
        aria-label="Размер домена"
        onkeydown={ribbonKeydown}
      >
        {#each SIZES as size (size)}
          <button
            type="button"
            data-value={size}
            class:active={m === size}
            aria-pressed={m === size}
            onclick={() => setSizes(size, k)}
          >{size}</button>
        {/each}
      </div>
    </div>
    <div class="field">
      <span class="field-label">Кодомен |B|</span>
      <div
        class="segmented"
        id="k-size"
        role="group"
        aria-label="Размер кодомена"
        onkeydown={ribbonKeydown}
      >
        {#each SIZES as size (size)}
          <button
            type="button"
            data-value={size}
            class:active={k === size}
            aria-pressed={k === size}
            onclick={() => setSizes(m, size)}
          >{size}</button>
        {/each}
      </div>
    </div>
    <div class="btn-row">
      <button id="preset-order" type="button" onclick={() => preset(F.sample(m, k))}>По порядку</button>
      <button id="preset-constant" type="button" onclick={() => preset(F.constant(m))}>Всё в b₁</button>
      <button id="preset-random" type="button" onclick={() => preset(F.randomMapping(m, k))}>Случайно</button>
      <button id="reset" type="button" onclick={reset}>Сброс</button>
    </div>
  </div>

  <div class="fun-grid">
    <section class="fun-stage" aria-label="Диаграмма отображения">
      <div class="fun-stage-head">
        <h3>Стрелки</h3>
        <span class="fun-edit" id="edit-status" role="status" aria-live="polite">{editText}</span>
      </div>
      <div class="graph-wrap fun-diagram" id="diagram">
        <svg viewBox={`0 0 ${diagram.W} ${diagram.H}`} role="group" aria-label={diagramLabel}>
          <defs>
            {#each facts.fibers as fiber (fiber.value)}
              <marker
                id={`fun-head-${fiber.value}`}
                viewBox="0 0 10 10"
                refX="10"
                refY="5"
                markerWidth="10"
                markerHeight="10"
                orient="auto"
                class={term(fiber.value)}
              >
                <path d="M0,0 L10,5 L0,10 z" class="fun-head" />
              </marker>
            {/each}
          </defs>

          <text x={diagram.leftX} y="22" class="fun-axis" aria-hidden="true">A</text>
          <text x={diagram.rightX} y="22" class="fun-axis" aria-hidden="true">B</text>

          {#each F.range(m) as x (x)}
            {@const y = mapping[x]}
            {@const index = facts.fibers.findIndex((fiber) => fiber.value === y)}
            {#if index >= 0}
              <line
                x1={diagram.leftX + 21}
                y1={diagram.yAt(x - 1, m)}
                x2={diagram.rightX - 23}
                y2={diagram.yAt(index, facts.fibers.length)}
                class={`fun-arrow ${term(y)}${focused !== null ? (focused === y ? " is-hot" : " is-dim") : ""}`}
                marker-end={`url(#fun-head-${y})`}
              />
            {/if}
          {/each}

          {#each F.range(m) as x (x)}
            {@const y = mapping[x]}
            {@const cy = diagram.yAt(x - 1, m)}
            <g
              class={`fun-node has-term ${term(y)}${selected === x ? " is-selected" : ""}`}
              data-focus-key={`a-${x}`}
              role="button"
              tabindex="0"
              aria-label={`Элемент домена a${x}, значение b${y}`}
              onclick={() => pickSource(x)}
              onkeydown={(event) => activateKey(event, () => pickSource(x))}
            >
              <circle cx={diagram.leftX} cy={cy} r="21" />
              <text x={diagram.leftX} y={cy + 4} class="fun-label">a{SUB[x]}</text>
            </g>
          {/each}

          {#each facts.fibers as fiber, index (fiber.value)}
            {@const count = fiber.preimage.length}
            {@const cy = diagram.yAt(index, facts.fibers.length)}
            <g
              class={`fun-node${count > 0 ? " has-term " + term(fiber.value) : " is-empty"}${focused === fiber.value ? " is-hot" : ""}`}
              data-focus-key={`b-${fiber.value}`}
              role="button"
              tabindex="0"
              aria-label={`Значение b${fiber.value}, прообразов ${count}`}
              onclick={() => pickTarget(fiber.value)}
              onkeydown={(event) => activateKey(event, () => pickTarget(fiber.value))}
            >
              <circle cx={diagram.rightX} cy={cy} r="21" />
              <text x={diagram.rightX} y={cy + 4} class="fun-label">b{SUB[fiber.value]}</text>
            </g>
            <text
              x={diagram.rightX + 29}
              y={cy + 4}
              class={`fun-badge ${count > 0 ? term(fiber.value) : "is-empty"}`}
              aria-hidden="true"
            >{count > 0 ? `×${count}` : "0"}</text>
          {/each}
        </svg>
      </div>
    </section>

    <aside class="fun-inspector">
      <div class="fun-losses">
        <div class="fun-loss" class:is-bad={facts.collisions > 0} id="loss-collisions">
          <span class="k">склейки</span>
          <b class="v">{facts.collisions}</b>
          <small>лишние элементы домена</small>
        </div>
        <div class="fun-loss" class:is-bad={facts.gaps > 0} id="loss-gaps">
          <span class="k">пропуски</span>
          <b class="v">{facts.gaps}</b>
          <small>{squeezed ? "кодомен сужен" : "значения без прообраза"}</small>
        </div>
      </div>
      <div
        class={`status ${verdict.kind}`}
        id="verdict"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >{verdict.text}</div>
      <div class="formula-box" id="image-line"><Formula tex={imageTex} /></div>
      <button
        id="squeeze"
        type="button"
        disabled={squeezeState.disabled}
        onclick={toggleSqueeze}
      >{squeezeState.label}</button>
    </aside>
  </div>

  <div class="formula-box fun-inverse" id="inverse-line" hidden={!facts.bijective}>
    {#if facts.bijective}<Formula tex={inverseTex} />{/if}
  </div>

  <div class="fun-fibers">
    <h3>Прообразы значений</h3>
    <div class="fun-fiber-list" id="fibers">
      {#each facts.fibers as fiber (fiber.value)}
        {@const count = fiber.preimage.length}
        <div
          class={`fun-fiber ${count === 0 ? "is-empty" : term(fiber.value)}${focused === fiber.value ? " is-active" : ""}`}
          data-focus-key={`fiber-${fiber.value}`}
          role="button"
          tabindex="0"
          aria-label={count === 0
            ? `Значение b${fiber.value}: прообраз пуст`
            : `Прообраз значения b${fiber.value}: ${fiber.preimage.join(", ")}`}
          onclick={() => toggleFiber(fiber.value)}
          onkeydown={(event) => activateKey(event, () => toggleFiber(fiber.value))}
        >
          <span class="fun-fiber-value">b{SUB[fiber.value]}</span>
          <span class="fun-fiber-count">{count === 0 ? "0" : `×${count}`}</span>
          <span class="fun-fiber-set">{count === 0 ? "пусто" : fiber.preimage.map((x) => `a${SUB[x]}`).join(", ")}</span>
        </div>
      {/each}
    </div>
    <p class="hint">Нажмите на значение, чтобы подсветить его слой на диаграмме.</p>
  </div>
</section>

<section class="card" id="inverse-compose">
  <h2>Обратная функция и композиция</h2>
  <p class="hint">
    Обратная функция f⁻¹ существует только у биекции: она возвращает единственный прообраз каждого значения.
    Композиция g∘f применяет сначала f, потом второе отображение g на кодомене.
  </p>
  <div class="split">
    <div style="min-width:0; display:flex; flex-direction:column; gap:10px">
      <h3 style="margin:0">Обратная функция</h3>
      <div class={`status ${inverseStatus.kind}`} id="inverse-status" role="status" aria-live="polite">
        {inverseStatus.text}
      </div>

      {#if inverse.bijective}
        <div
          class="graph-wrap fun-diagram"
          id="inverse-diagram"
          style="min-height:0; width:100%; max-width:340px; margin-left:auto; margin-right:auto"
        >
          <svg
            viewBox={`0 0 ${inverseDiagram.W} ${inverseDiagram.H}`}
            role="img"
            aria-label={inverseDiagramLabel}
          >
            <defs>
              {#each inverse.pairs as [value] (value)}
                <marker
                  id={`inv-head-${value}`}
                  viewBox="0 0 10 10"
                  refX="10"
                  refY="5"
                  markerWidth="10"
                  markerHeight="10"
                  orient="auto"
                  class={term(value)}
                >
                  <path d="M0,0 L10,5 L0,10 z" class="fun-head" />
                </marker>
              {/each}
            </defs>
            <text x={inverseDiagram.leftX} y="20" class="fun-axis" aria-hidden="true">B</text>
            <text x={inverseDiagram.rightX} y="20" class="fun-axis" aria-hidden="true">A</text>

            {#each inverse.pairs as [value, x], index (value)}
              {@const cy = inverseDiagram.yAt(index, inverse.pairs.length)}
              {@const active = focused === value}
              <line
                x1={inverseDiagram.leftX + 18}
                y1={cy}
                x2={inverseDiagram.rightX - 20}
                y2={inverseDiagram.yAt(x - 1, m)}
                class={`fun-arrow ${term(value)}${focused !== null ? (active ? " is-hot" : " is-dim") : ""}`}
                marker-end={`url(#inv-head-${value})`}
              />
            {/each}

            {#each inverse.pairs as [value], index (value)}
              {@const cy = inverseDiagram.yAt(index, inverse.pairs.length)}
              <g
                class={`fun-node has-term ${term(value)}${focused === value ? " is-hot" : ""}`}
                aria-hidden="true"
              >
                <circle cx={inverseDiagram.leftX} cy={cy} r="17" />
                <text x={inverseDiagram.leftX} y={cy + 4} class="fun-label">b{SUB[value]}</text>
              </g>
            {/each}

            {#each domain as x (x)}
              {@const y = mapping[x]}
              {@const cy = inverseDiagram.yAt(x - 1, m)}
              <g
                class={`fun-node has-term ${term(y)}${focused === y ? " is-hot" : ""}`}
                aria-hidden="true"
              >
                <circle cx={inverseDiagram.rightX} cy={cy} r="17" />
                <text x={inverseDiagram.rightX} y={cy + 4} class="fun-label">a{SUB[x]}</text>
              </g>
            {/each}
          </svg>
        </div>

        <div
          class="formula-box"
          id="inverse-identities"
          style="display:flex; flex-direction:column; gap:6px"
        >
          {#each identityRows as row (row.tex)}
            <div
              style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:4px 10px"
            >
              <Formula tex={row.tex} />
              <span class={`pill ${row.ok ? "ok" : "no"}`}>
                {row.ok
                  ? `✓ проверено: ${row.checked} из ${row.checked}`
                  : `расхождений: ${row.failures.length}`}
              </span>
            </div>
          {/each}
        </div>

        <div class="fun-fiber-list" id="inverse-pairs">
          {#each inverse.pairs as [value, x] (value)}
            <div
              class={`fun-fiber ${term(value)}${focused === value ? " is-active" : ""}`}
              data-focus-key={`inverse-${value}`}
              role="button"
              tabindex="0"
              aria-label={`Обратная функция: b${value} переходит в a${x}`}
              onclick={() => toggleFiber(value)}
              onkeydown={(event) => activateKey(event, () => toggleFiber(value))}
            >
              <span class="fun-fiber-value">b{SUB[value]}</span>
              <span class="fun-fiber-count">↦ a{SUB[x]}</span>
              <span class="fun-fiber-set">f(a{SUB[x]}) = b{SUB[value]}</span>
            </div>
          {/each}
        </div>
        <p class="hint" style="margin:0">
          Нажмите на пару, чтобы подсветить её на основной диаграмме.
          {#if squeezed}Кодомен сужен до образа, поэтому id<sub>B</sub> действует на im f.{/if}
        </p>
      {:else}
        <div id="inverse-witnesses" style="display:flex; flex-direction:column; gap:8px">
          {#if inverse.collision}
            {@const witness = inverse.collision}
            <div
              class={`fun-fiber ${term(witness.value)}${focused === witness.value ? " is-active" : ""}`}
              data-focus-key={`witness-collision-${witness.value}`}
              role="button"
              tabindex="0"
              aria-label={`Склейка: a${witness.first} и a${witness.second} переходят в b${witness.value}`}
              onclick={() => toggleFiber(witness.value)}
              onkeydown={(event) => activateKey(event, () => toggleFiber(witness.value))}
              style="width:100%; min-width:0; grid-template-columns:minmax(0, 1fr)"
            >
              <span class="fun-fiber-value">Склейка: b{SUB[witness.value]}</span>
              <div class="formula-box" style="margin-top:4px">
                <Formula
                  tex={`f(a_{${witness.first}}) = f(a_{${witness.second}}) = b_{${witness.value}},\\quad a_{${witness.first}} \\ne a_{${witness.second}}`}
                />
              </div>
              <span class="fun-fiber-set">
                У значения b{SUB[witness.value]} несколько прообразов, поэтому обратная функция не может выбрать один.
              </span>
            </div>
          {/if}
          {#each inverse.gaps as gap (gap)}
            <div
              class={`fun-fiber is-empty ${term(gap)}${focused === gap ? " is-active" : ""}`}
              data-focus-key={`witness-gap-${gap}`}
              role="button"
              tabindex="0"
              aria-label={`Пропуск: значение b${gap} без прообраза`}
              onclick={() => toggleFiber(gap)}
              onkeydown={(event) => activateKey(event, () => toggleFiber(gap))}
              style="width:100%; min-width:0; grid-template-columns:minmax(0, 1fr)"
            >
              <span class="fun-fiber-value">Пропуск: b{SUB[gap]}</span>
              <div class="formula-box" style="margin-top:4px">
                <Formula tex={`f^{-1}(b_{${gap}}) = \\varnothing`} />
              </div>
              <span class="fun-fiber-set">
                Прообраз значения b{SUB[gap]} пуст: f⁻¹ не определена на этом элементе кодомена.
              </span>
            </div>
          {/each}
        </div>
        <p class="hint" id="inverse-obstruction" style="margin:0">{obstructionNote}</p>
        <p class="hint" style="margin:0">
          Нажмите на свидетельство, чтобы подсветить его слой на диаграмме.
        </p>
      {/if}
    </div>

    <div style="min-width:0; display:flex; flex-direction:column; gap:10px">
      <h3 style="margin:0">Композиция g ∘ f</h3>
      <div class="field">
        <span class="field-label">Второе отображение g: B → B</span>
        <div
          class="segmented"
          id="compose-map"
          role="group"
          aria-label="Второе отображение g"
        >
          {#each COMPOSE_OPTIONS as option (option.id)}
            <button
              type="button"
              data-value={option.id}
              class:active={gKind === option.id}
              aria-pressed={gKind === option.id}
              onclick={() => (gKind = option.id)}
            >{option.label}</button>
          {/each}
        </div>
      </div>
      <div class="formula-box" id="compose-g">
        <Formula tex={gTex} />
      </div>
      <p class="hint" id="compose-g-type" style="margin:0">g — {gType}.</p>
      <div class="formula-box" id="compose-formula">
        <Formula tex={composedTex} />
      </div>
      <div class="fun-table-wrap">
        <table class="data" id="composition-table">
          <thead>
            <tr>
              <th scope="col" class="left">a</th>
              <th scope="col">f(a)</th>
              <th scope="col">g(f(a))</th>
            </tr>
          </thead>
          <tbody>
            {#each domain as x (x)}
              <tr>
                <td class="left">a{SUB[x]}</td>
                <td>b{SUB[mapping[x]]}</td>
                <td><b>b{SUB[composed[x]]}</b></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <div
        class={`status ${composedVerdict.kind}`}
        id="composition-verdict"
        role="status"
        aria-live="polite"
      >
        {composedVerdict.text}
      </div>
      <p class="hint" id="composition-note" style="margin:0">{compositionNote}</p>
      <p class="hint" style="margin:0">
        Композиция не может убрать склейки f: если f(a₁) = f(a₂), то и g(f(a₁)) = g(f(a₂)).
      </p>
    </div>
  </div>
</section>

<section class="card">
  <h2>Сколько таких отображений</h2>
  <p class="hint" id="counts-caption">{countsCaption}</p>
  <div class="fun-table-wrap">
    <table class="data fun-counts" id="counts">
      <thead>
        <tr>
          <th scope="col" class="left">множество</th>
          <th scope="col" class="num">сколько</th>
          <th scope="col" class="left">когда возможны</th>
        </tr>
      </thead>
      <tbody>
        <tr class:is-current={level === 0}>
          <td>функции</td>
          <td class="num">{c.functions.toLocaleString("ru-RU")}</td>
          <td class="when">всегда</td>
        </tr>
        <tr class:is-current={level === 1}>
          <td>инъекции</td>
          <td class="num">{c.injections.toLocaleString("ru-RU")}</td>
          <td class="when"><Formula tex={LE_TEX} /></td>
        </tr>
        <tr class:is-current={level === 2}>
          <td>сюръекции</td>
          <td class="num">{c.surjections.toLocaleString("ru-RU")}</td>
          <td class="when"><Formula tex={GE_TEX} /></td>
        </tr>
        <tr class:is-current={level === 3}>
          <td>биекции</td>
          <td class="num">{c.bijections.toLocaleString("ru-RU")}</td>
          <td class="when"><Formula tex={EQ_TEX} /></td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="hint" id="counts-note">{countsNote}</p>
</section>

<section class="card">
  <h2>Карта размеров</h2>
  <p class="hint">
    Строки это |A|, столбцы это |B|.
    Выше диагонали возможны инъекции, на диагонали все три типа, ниже сюръекции.
    Нажмите на клетку, чтобы взять её размеры.
  </p>
  <div id="size-map">
    <table class="fun-map">
      <thead>
        <tr>
          <th class="corner">A \ B</th>
          {#each SIZES as col (col)}
            <th scope="col">{col}</th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each SIZES as row (row)}
          <tr>
            <th scope="row">{row}</th>
            {#each SIZES as col (col)}
              {@const current = row === m && col === k}
              <td>
                <button
                  type="button"
                  class={`fun-cell${current ? " is-current" : ""}`}
                  data-focus-key={`map-${row}-${col}`}
                  aria-current={current ? "true" : undefined}
                  aria-label={mapLabel(row, col)}
                  onclick={() => setSizes(row, col)}
                >
                  {#each marksFor(row, col) as mark}
                    <span class="fun-mark">{mark}</span>
                  {/each}
                </button>
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="fun-legend">
    <span class="fun-mark">и</span> инъекции
    <span class="fun-mark">с</span> сюръекции
    <span class="fun-mark">б</span> биекции
  </p>
</section>
