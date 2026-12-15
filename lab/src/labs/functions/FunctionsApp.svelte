<script lang="ts">
  import * as F from "../../domain/functions";
  import Formula from "../shared/Formula.svelte";

  const SUB = ["", "₁", "₂", "₃", "₄", "₅"];
  const SIZES = F.range(5);

  let m = $state(4);
  let k = $state(4);
  let mapping = $state<F.Mapping>(F.initial());
  let selected = $state<number | null>(null);
  let focused = $state<number | null>(null);
  let squeezed = $state(false);

  const base = $derived(F.facts(mapping, F.range(m), F.range(k)));
  const codomain = $derived(squeezed ? base.image : F.range(k));
  const facts = $derived(F.facts(mapping, F.range(m), codomain));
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
    if (!facts.bijective) return "";
    const pairs = F.inversePairs(mapping, F.range(m))
      .map(([value, x]) => `b_{${value}} \\mapsto a_{${x}}`)
      .join(",\\ ");
    return `f^{-1} = \\{${pairs}\\}`;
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
