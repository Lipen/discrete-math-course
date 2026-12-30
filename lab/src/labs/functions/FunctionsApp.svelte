<script lang="ts">
  import { pluralRu } from "../../domain/counting";
  import * as F from "../../domain/functions";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import MathText from "../shared/MathText.svelte";
  import Tabs from "../shared/Tabs.svelte";
  import { initialTab } from "../shared/tabs";

  const FUNCTION_VIEWS = [
    { id: "image", label: "Образ и прообраз", panelId: "image-preimage" },
    { id: "kernel", label: "Ядро", panelId: "kernel" },
    { id: "inverse", label: "Обратная и композиция", panelId: "inverse-compose" },
    { id: "counts", label: "Комбинаторика", panelId: "panel-functions-view-counts" },
  ];

  let functionView = $state(initialTab(FUNCTION_VIEWS.map((view) => view.id), "image"));

  const SUB = ["", "₁", "₂", "₃", "₄", "₅"];
  const SIZES = F.range(5);
  const COMPOSE_OPTIONS: Array<{ id: F.SecondMapKind; label: string }> = [
    { id: "identity", label: "Тождество" },
    { id: "cycle", label: "Цикл" },
    { id: "constant", label: "Константа" },
  ];

  type AlgebraFocus = { label: string; domain: number[]; codomain: number[] };
  type SubsetKey = "x1" | "x2" | "y1" | "y2";

  let m = $state(4);
  let k = $state(4);
  let mapping = $state<F.Mapping>(F.initial());
  let selected = $state<number | null>(null);
  let focused = $state<number | null>(null);
  let squeezed = $state(false);
  let gKind = $state<F.SecondMapKind>("cycle");
  let x1 = $state<number[]>([1, 3]);
  let x2 = $state<number[]>([2, 3]);
  let y1 = $state<number[]>([1, 2]);
  let y2 = $state<number[]>([2, 3]);
  let algebraFocus = $state<AlgebraFocus | null>(null);

  const base = $derived(F.facts(mapping, F.range(m), F.range(k)));
  const codomain = $derived(squeezed ? base.image : F.range(k));
  const codomainName = $derived(squeezed ? "im f" : "B");
  const codomainTex = $derived(squeezed ? String.raw`\operatorname{im} f` : "B");
  const facts = $derived(F.facts(mapping, F.range(m), codomain));
  const domain = $derived(F.range(m));
  const algebra = $derived(
    F.algebraAnalysis(mapping, domain, codomain, x1, x2, y1, y2),
  );
  const kernel = $derived(F.kernelAnalysis(mapping, domain));
  const inverse = $derived(F.inverseAnalysis(mapping, domain, codomain));
  const kv = $derived(codomain.length);
  const c = $derived(F.counts(m, kv));
  const level = $derived(
    facts.bijective ? 3 : facts.surjective ? 2 : facts.injective ? 1 : 0,
  );

  const countsCaption = $derived(
    `Отображение $A \\to ${codomainTex}$: $|A| = ${m}$, $|${codomainTex}| = ${kv}$.`,
  );

  const countsNote = $derived.by(() => {
    const notes: string[] = [];
    if (m > kv)
      notes.push(`Инъекций нет: $|A| > |${codomainTex}|$, по принципу Дирихле склейки неизбежны.`);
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
          pluralRu(facts.gaps, "значение", "значения", "значений") +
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
          pluralRu(facts.collisions, "склейка", "склейки", "склеек") +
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
        pluralRu(facts.collisions, "склейка", "склейки", "склеек") +
        " и " +
        facts.gaps +
        " " +
        pluralRu(facts.gaps, "значение", "значения", "значений") +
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
          ? "Биекция $A \\to \\operatorname{im} f$: обратная функция определена на всём образе."
          : "Биекция $A \\to B$: обратная функция определена на всём $B$.",
      };
    }
    if (squeezed) {
      return {
        kind: "warn",
        text: "Кодомен сужен до образа, но $f$ не инъективно: склейки мешают обратной функции.",
      };
    }
    if (!facts.injective && !facts.surjective) {
      return {
        kind: "bad",
        text: "Обратной функции нет: $f$ не инъективно и не сюръективно.",
      };
    }
    if (!facts.injective) {
      return {
        kind: "warn",
        text: "Обратной функции нет: каждый $b$ имеет прообраз, но некоторые прообразы склеены.",
      };
    }
    return {
      kind: "warn",
      text: "Обратной функции нет: $f$ инъективно, но не сюръективно — есть пропуски.",
    };
  });

  const obstructionNote = $derived.by(() => {
    if (inverse.bijective) return "";
    const identities = "$f^{-1}\\circ f = \\operatorname{id}$ и $f\\circ f^{-1} = \\operatorname{id}$";
    if (squeezed) {
      return `Тождества ${identities} требуют функции $f^{-1}$; при склейке её нельзя определить однозначно.`;
    }
    if (facts.injective) {
      return `$f$ — инъекция: на образе обратная функция есть, но пропуски не дают определить её на всём $B$. Тождества ${identities} требуют функции $B \\to A$.`;
    }
    if (facts.surjective) {
      return `Тождества ${identities} требуют функции $f^{-1}: B \\to A$; склейки не дают выбрать единственный прообраз.`;
    }
    return `Тождества ${identities} требуют функции $f^{-1}: B \\to A$; склейки и пропуски делают её невозможной.`;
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
    const target = `${codomainTex} \\to ${codomainTex}`;
    if (gFacts.bijective) return `биекция $${target}$`;
    if (gFacts.injective) return `инъекция $${target}$`;
    if (gFacts.surjective) return `сюръекция $${target}$`;
    return `не инъекция и не сюръекция $${target}$`;
  });
  const composedVerdict = $derived.by(() => {
    if (composedFacts.bijective) {
      return { kind: "ok", text: "$g \\circ f$ — биекция: потерь нет." };
    }
    if (composedFacts.injective) {
      return {
        kind: "warn",
        text:
          "$g \\circ f$ — инъекция, но не сюръекция: " +
          composedFacts.gaps +
          " " +
          pluralRu(composedFacts.gaps, "значение", "значения", "значений") +
          " без прообраза.",
      };
    }
    if (composedFacts.surjective) {
      return {
        kind: "warn",
        text:
          "$g \\circ f$ — сюръекция, но не инъекция: " +
          composedFacts.collisions +
          " " +
          pluralRu(composedFacts.collisions, "склейка", "склейки", "склеек") +
          ".",
      };
    }
    return {
      kind: "bad",
      text:
        "$g \\circ f$: " +
        composedFacts.collisions +
        " " +
        pluralRu(composedFacts.collisions, "склейка", "склейки", "склеек") +
        " и " +
        composedFacts.gaps +
        " " +
        pluralRu(composedFacts.gaps, "значение", "значения", "значений") +
        " без прообраза.",
    };
  });
  const compositionNote = $derived.by(() => {
    const addedCollisions = composedFacts.collisions - facts.collisions;
    const addedGaps = composedFacts.gaps - facts.gaps;
    if (addedCollisions === 0 && addedGaps === 0) {
      return gFacts.bijective
        ? `$g$ — биекция $${codomainTex} \\to ${codomainTex}$: пост-композиция сохраняет склейки и пропуски $f$.`
        : "Число склеек и пропусков то же, что у $f$: на образе $f$ отображение $g$ не добавило новых потерь.";
    }
    const parts: string[] = [];
    if (addedCollisions > 0) parts.push("склеек на " + addedCollisions + " больше");
    if (addedGaps > 0) parts.push("пропусков на " + addedGaps + " больше");
    return "Композиция добавила потери: " + parts.join(", ") + ", чем у $f$.";
  });

  const preimageChecks = $derived.by(() => {
    const p = algebra.preimage;
    return [
      {
        id: "pre-union",
        tex: String.raw`f^{-1}(Y_1 \cup Y_2) = f^{-1}(Y_1) \cup f^{-1}(Y_2)`,
        check: p.union,
        leftTex: "f^{-1}(Y_1 \\cup Y_2)",
        rightTex: "f^{-1}(Y_1) \\cup f^{-1}(Y_2)",
        domain: p.union.left,
        codomain: p.unionSet,
      },
      {
        id: "pre-inter",
        tex: String.raw`f^{-1}(Y_1 \cap Y_2) = f^{-1}(Y_1) \cap f^{-1}(Y_2)`,
        check: p.intersection,
        leftTex: "f^{-1}(Y_1 \\cap Y_2)",
        rightTex: "f^{-1}(Y_1) \\cap f^{-1}(Y_2)",
        domain: p.intersection.left,
        codomain: p.intersectionSet,
      },
      {
        id: "pre-diff",
        tex: String.raw`f^{-1}(Y_1 \setminus Y_2) = f^{-1}(Y_1) \setminus f^{-1}(Y_2)`,
        check: p.difference,
        leftTex: "f^{-1}(Y_1 \\setminus Y_2)",
        rightTex: "f^{-1}(Y_1) \\setminus f^{-1}(Y_2)",
        domain: p.difference.left,
        codomain: p.differenceSet,
      },
    ];
  });

  const kernelPairsTex = $derived.by(() => {
    if (!kernel.pairs.length) return String.raw`\ker f = \varnothing`;
    const pairs = kernel.pairs.map(([a, b]) => `(a_{${a}}, a_{${b}})`).join(",\\ ");
    return `\\ker f = \\{ ${pairs} \\}`;
  });

  const kernelVerdict = $derived.by(() => {
    if (kernel.injective) {
      return {
        kind: "ok",
        text: "$\\ker f = \\operatorname{id}_A$ и $f$ инъективно: все классы одноэлементны, вне диагонали пар нет.",
      };
    }
    const c = kernel.collision;
    if (!c) {
      return {
        kind: "warn",
        text: "$\\ker f \\ne \\operatorname{id}_A$ и $f$ не инъективно: эквивалентность всё равно выполняется.",
      };
    }
    return {
      kind: "warn",
      text:
        `$\\ker f \\ne \\operatorname{id}_A$ и $f$ не инъективно: пара $(a_{${c.first}}, a_{${c.second}})$ вне диагонали, ` +
        `$f(a_{${c.first}}) = f(a_{${c.second}}) = b_{${c.value}}$.`,
    };
  });

  const editText = $derived.by(() => {
    if (squeezed) return "Кодомен сужен до образа. Верните его, чтобы менять стрелки.";
    if (selected !== null) return `Выберите значение для $a_{${selected}}$.`;
    if (focused !== null) return `Подсвечен прообраз $b_{${focused}}$.`;
    return "Клик по $a$ выбирает аргумент, по $b$ — значение.";
  });

  const squeezeState = $derived.by(() => {
    if (squeezed) return { label: "Вернуть кодомен", disabled: false };
    if (base.gaps === 0) return { label: "Кодомен уже равен образу", disabled: true };
    return { label: "Сузить кодомен до образа", disabled: false };
  });

  const collisionNote = $derived(
    facts.collisions === 0
      ? "лишних элементов нет"
      : pluralRu(
          facts.collisions,
          "лишний элемент домена",
          "лишних элемента домена",
          "лишних элементов домена",
        ),
  );
  const gapNote = $derived(
    squeezed
      ? "кодомен сужен"
      : facts.gaps === 0
        ? "пропусков нет"
        : pluralRu(
            facts.gaps,
            "значение без прообраза",
            "значения без прообраза",
            "значений без прообраза",
          ),
  );

  const diagram = $derived.by(() => {
    const W = 480;
    const rows = Math.max(m, facts.fibers.length, 2);
    const H = Math.max(300, rows * 58 + 56);
    const leftX = 86;
    const rightX = 388;
    const top = 58;
    const bottom = H - 38;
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

  function fmtDomainTex(values: number[]): string {
    if (!values.length) return "\\varnothing";
    return `\\{${values.map((x) => `a_{${x}}`).join(", ") }\\}`;
  }

  function fmtCodomainTex(values: number[]): string {
    if (!values.length) return "\\varnothing";
    return `\\{${values.map((y) => `b_{${y}}`).join(", ") }\\}`;
  }

  function fmtKernelClassTex(cls: F.KernelClass): string {
    return `\\{${cls.elements.map((x) => `a_{${x}}`).join(", ") }\\}`;
  }

  function isFocused(label: string): boolean {
    return algebraFocus?.label === label;
  }

  function focusSet(label: string, domainValues: number[], codomainValues: number[]): void {
    selected = null;
    focused = null;
    algebraFocus =
      algebraFocus?.label === label
        ? null
        : { label, domain: [...domainValues], codomain: [...codomainValues] };
  }

  function markerClasses(x: number): string {
    const parts: string[] = [];
    if (x1.includes(x)) parts.push("ip-x1");
    if (x2.includes(x)) parts.push("ip-x2");
    if (algebraFocus?.domain.includes(x)) parts.push("is-ip-focus");
    return parts.length ? " " + parts.join(" ") : "";
  }

  function targetClasses(y: number): string {
    const parts: string[] = [];
    if (y1.includes(y)) parts.push("ip-y1");
    if (y2.includes(y)) parts.push("ip-y2");
    if (algebraFocus?.codomain.includes(y)) parts.push("is-ip-focus");
    return parts.length ? " " + parts.join(" ") : "";
  }

  function arrowState(x: number, y: number): string {
    if (algebraFocus === null) return "";
    const involved =
      algebraFocus.domain.includes(x) || algebraFocus.codomain.includes(y);
    if (involved) return " is-ip-focus";
    return focused === null ? " is-ip-dim" : "";
  }

  function toggleSubset(key: SubsetKey, value: number): void {
    algebraFocus = null;
    selected = null;
    focused = null;
    const current = key === "x1" ? x1 : key === "x2" ? x2 : key === "y1" ? y1 : y2;
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value].sort((a, b) => a - b);
    if (key === "x1") x1 = next;
    else if (key === "x2") x2 = next;
    else if (key === "y1") y1 = next;
    else y2 = next;
  }

  function setSizes(nextM: number, nextK: number): void {
    if (nextM === m && nextK === k) return;
    m = nextM;
    k = nextK;
    mapping = F.sample(m, k);
    squeezed = false;
    x1 = x1.filter((x) => x <= nextM);
    x2 = x2.filter((x) => x <= nextM);
    y1 = y1.filter((y) => y <= nextK);
    y2 = y2.filter((y) => y <= nextK);
    algebraFocus = null;
    selected = null;
    focused = null;
  }

  function preset(next: F.Mapping): void {
    mapping = next;
    squeezed = false;
    algebraFocus = null;
    selected = null;
    focused = null;
  }

  function applyChallengeScenario(): void {
    setSizes(3, 2);
    preset(F.sample(3, 2));
    functionView = "counts";
  }

  function pickSource(x: number): void {
    if (squeezed) return;
    algebraFocus = null;
    selected = selected === x ? null : x;
    focused = null;
  }

  function pickTarget(value: number): void {
    if (squeezed) return;
    algebraFocus = null;
    if (selected !== null) {
      mapping = { ...mapping, [selected]: value };
      focused = null;
      selected = null;
    } else {
      focused = focused === value ? null : value;
    }
  }

  function toggleFiber(value: number): void {
    algebraFocus = null;
    focused = focused === value ? null : value;
  }

  function reset(): void {
    m = 4;
    k = 4;
    mapping = F.initial();
    squeezed = false;
    x1 = [1, 3];
    x2 = [2, 3];
    y1 = [1, 2];
    y2 = [2, 3];
    algebraFocus = null;
    selected = null;
    focused = null;
    gKind = "cycle";
  }

  function toggleSqueeze(): void {
    const nextSqueezed = !squeezed;
    const allowed = nextSqueezed ? base.image : F.range(k);
    const allowedSet = new Set(allowed);
    squeezed = nextSqueezed;
    y1 = y1.filter((y) => allowedSet.has(y));
    y2 = y2.filter((y) => allowedSet.has(y));
    algebraFocus = null;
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
    return `|A| = ${row}, |${codomainName}| = ${col}: ${kind}`;
  }

  const LE_TEX = $derived(`|A| \\le |${codomainTex}|`);
  const GE_TEX = $derived(`|A| \\ge |${codomainTex}|`);
  const EQ_TEX = $derived(`|A| = |${codomainTex}|`);
</script>

<section class="card fun-controls" aria-label="Размеры отображения и примеры">
  <div class="toolbar">
    <div class="field">
      <span class="field-label"><MathText text="Домен $|A|$" /></span>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions (стрелки переключают настоящие кнопки внутри радиогруппы) -->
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
      <span class="field-label">Кодомен <Formula tex={`|${codomainTex}|`} /></span>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions (стрелки переключают настоящие кнопки внутри радиогруппы) -->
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
    <div class="btn-row fun-presets">
      <button id="preset-order" type="button" onclick={() => preset(F.sample(m, k))}>По порядку</button>
      <button id="preset-constant" type="button" onclick={() => preset(F.constant(m))}><MathText text="Всё в $b_1$" /></button>
      <button id="preset-random" type="button" onclick={() => preset(F.randomMapping(m, k))}>Случайно</button>
      <button id="reset" type="button" class="fun-reset" onclick={reset}>Сброс</button>
    </div>
  </div>
</section>

<div class="fun-workbench">
  <div class="fun-pane-left">
    <section class="card fun-stage" aria-label="Диаграмма отображения">
      <div class="fun-stage-head">
        <h3>Стрелки</h3>
        <span class="fun-edit" id="edit-status" role="status" aria-live="polite"><MathText text={editText} /></span>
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

          <text x={diagram.leftX} y="17" class="fun-axis" aria-hidden="true">A</text>
          <text x={diagram.leftX} y="32" class="fun-axis-sub" aria-hidden="true">домен · {m}</text>
          <text x={diagram.rightX} y="17" class="fun-axis" aria-hidden="true">B</text>
          <text x={diagram.rightX} y="32" class="fun-axis-sub" aria-hidden="true">кодомен · {facts.fibers.length}</text>

          {#each F.range(m) as x (x)}
            {@const y = mapping[x]}
            {@const index = facts.fibers.findIndex((fiber) => fiber.value === y)}
            {#if index >= 0}
              <line
                x1={diagram.leftX + 22}
                y1={diagram.yAt(x - 1, m)}
                x2={diagram.rightX - 24}
                y2={diagram.yAt(index, facts.fibers.length)}
                class={`fun-arrow ${term(y)}${focused !== null ? (focused === y ? " is-hot" : " is-dim") : ""}${arrowState(x, y)}`}
                marker-end={`url(#fun-head-${y})`}
              />
            {/if}
          {/each}

          {#each F.range(m) as x (x)}
            {@const y = mapping[x]}
            {@const cy = diagram.yAt(x - 1, m)}
            {@const hasX1 = x1.includes(x)}
            {@const hasX2 = x2.includes(x)}
            <g
              class={`fun-node has-term ${term(y)}${selected === x ? " is-selected" : ""}${markerClasses(x)}`}
              data-focus-key={`a-${x}`}
              role="button"
              tabindex="0"
              aria-label={`Элемент домена a${x}, значение b${y}`}
              onclick={() => pickSource(x)}
              onkeydown={(event) => activateKey(event, () => pickSource(x))}
            >
              {#if hasX1}
                <rect class="ip-mark ip-mark-x1" x={hasX2 ? diagram.leftX - 14 : diagram.leftX - 6} y={cy + 27} width="12" height="4" rx="2" />
              {/if}
              {#if hasX2}
                <rect class="ip-mark ip-mark-x2" x={hasX1 ? diagram.leftX + 2 : diagram.leftX - 6} y={cy + 27} width="12" height="4" rx="2" />
              {/if}
              <circle class="fun-body" cx={diagram.leftX} cy={cy} r="22" />
              <text x={diagram.leftX} y={cy + 4.5} class="fun-label">a{SUB[x]}</text>
            </g>
          {/each}

          {#each facts.fibers as fiber, index (fiber.value)}
            {@const count = fiber.preimage.length}
            {@const cy = diagram.yAt(index, facts.fibers.length)}
            {@const hasY1 = y1.includes(fiber.value)}
            {@const hasY2 = y2.includes(fiber.value)}
            <g
              class={`fun-node${count > 0 ? " has-term " + term(fiber.value) : " is-empty"}${focused === fiber.value ? " is-hot" : ""}${targetClasses(fiber.value)}`}
              data-focus-key={`b-${fiber.value}`}
              role="button"
              tabindex="0"
              aria-label={`Значение b${fiber.value}, прообразов ${count}`}
              onclick={() => pickTarget(fiber.value)}
              onkeydown={(event) => activateKey(event, () => pickTarget(fiber.value))}
            >
              {#if hasY1}
                <rect class="ip-mark ip-mark-y1" x={hasY2 ? diagram.rightX - 14 : diagram.rightX - 6} y={cy + 27} width="12" height="4" rx="2" />
              {/if}
              {#if hasY2}
                <rect class="ip-mark ip-mark-y2" x={hasY1 ? diagram.rightX + 2 : diagram.rightX - 6} y={cy + 27} width="12" height="4" rx="2" />
              {/if}
              <circle class="fun-body" cx={diagram.rightX} cy={cy} r="22" />
              <text x={diagram.rightX} y={cy + 4.5} class="fun-label">b{SUB[fiber.value]}</text>
            </g>
            <text
              x={diagram.rightX + 30}
              y={cy + 4.5}
              class={`fun-badge ${count > 0 ? term(fiber.value) : "is-empty"}`}
              aria-hidden="true"
            >{count > 0 ? `×${count}` : "0"}</text>
          {/each}
        </svg>
      </div>

      <div class="ip-legend fun-legend-row" aria-hidden="true">
        <span class="fun-legend-label">Метки подмножеств</span>
        <span><i class="ip-dot ip-dot-x1"></i><Formula tex="X_1" /></span>
        <span><i class="ip-dot ip-dot-x2"></i><Formula tex="X_2" /></span>
        <span><i class="ip-dot ip-dot-y1"></i><Formula tex="Y_1" /></span>
        <span><i class="ip-dot ip-dot-y2"></i><Formula tex="Y_2" /></span>
      </div>

      <div class="fun-fibers">
        <div class="fun-fibers-head">
          <h3>Прообразы значений</h3>
          <span class="fun-fibers-hint">клик по слою подсвечивает его на диаграмме</span>
        </div>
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
              <span class="fun-fiber-value"><Formula tex={`b_${fiber.value}`} /></span>
              <span class="fun-fiber-count">{#if count === 0}0{:else}<Formula tex={`\\times ${count}`} />{/if}</span>
              <span class="fun-fiber-set">{#if count === 0}пусто{:else}<Formula tex={fiber.preimage.map((x) => `a_${x}`).join(", ")} />{/if}</span>
            </div>
          {/each}
        </div>
      </div>
    </section>

    <div class="formula-box fun-inverse" id="inverse-line" hidden={!facts.bijective}>
      {#if facts.bijective}<Formula tex={inverseTex} />{/if}
    </div>
  </div>

  <div class="fun-pane-right">
    <aside class="card fun-inspector" aria-label="Диагностика отображения">
      <div class="fun-losses">
        <div class={`fun-loss${facts.collisions > 0 ? " is-bad" : " is-clear"}`} id="loss-collisions">
          <span class="k">склейки</span>
          <b class="v">{facts.collisions}</b>
          <small>{collisionNote}</small>
        </div>
        <div class={`fun-loss${facts.gaps > 0 ? " is-bad" : " is-clear"}`} id="loss-gaps">
          <span class="k">пропуски</span>
          <b class="v">{facts.gaps}</b>
          <small>{gapNote}</small>
        </div>
      </div>
      <div
        class={`status fun-verdict ${verdict.kind}`}
        id="verdict"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      ><MathText text={verdict.text} /></div>
      <div class="formula-box fun-image-formula" id="image-line"><Formula tex={imageTex} /></div>
      <button
        id="squeeze"
        class="fun-squeeze"
        type="button"
        aria-pressed={squeezed}
        disabled={squeezeState.disabled}
        onclick={toggleSqueeze}
      >{squeezeState.label}</button>
    </aside>

    <div class="fun-subtabs">
      <Tabs
        options={FUNCTION_VIEWS}
        value={functionView}
        onChange={(id) => (functionView = id)}
        label="Разделы отображения"
        group="functions-view"
      />
    </div>

{#if functionView === "image"}
<div class="card ip-card" id="image-preimage" role="tabpanel" aria-labelledby="tab-functions-view-image">
  <h2>Образы и прообразы множеств</h2>
  <p class="hint">
    <MathText text={`Выберите подмножества $X_1, X_2 \\subseteq A$ и $Y_1, Y_2 \\subseteq ${codomainTex}$. Образ $f(X)$ собирает значения элементов $X$, прообраз $f^{-1}(Y)$ — все входы, ведущие в $Y$. Нажатие на набор или свидетеля подсвечивает его элементы на диаграмме.`} />
  </p>

  <div class="ip-selectors">
    <div class="ip-selector">
      <div class="ip-selector-head">
        <h3>Домен <Formula tex="A" /></h3>
        <span class="ip-selector-note"><MathText text={"$X_1, X_2 \\subseteq A$"} /></span>
      </div>
      <div class="ip-subset-row ip-subset-x1" id="ip-x1" role="group" aria-label="Подмножество X₁ домена">
        <span class="ip-subset-label"><Formula tex="X_1" /></span>
        <div class="ip-toggles">
          {#each domain as x (x)}
            <button
              type="button"
              class={`ip-toggle${x1.includes(x) ? " is-in" : ""}`}
              aria-pressed={x1.includes(x)}
              aria-label={`a${x} в X₁`}
              onclick={() => toggleSubset("x1", x)}
            ><Formula tex={`a_${x}`} /></button>
          {/each}
        </div>
      </div>
      <div class="ip-subset-row ip-subset-x2" id="ip-x2" role="group" aria-label="Подмножество X₂ домена">
        <span class="ip-subset-label"><Formula tex="X_2" /></span>
        <div class="ip-toggles">
          {#each domain as x (x)}
            <button
              type="button"
              class={`ip-toggle${x2.includes(x) ? " is-in" : ""}`}
              aria-pressed={x2.includes(x)}
              aria-label={`a${x} в X₂`}
              onclick={() => toggleSubset("x2", x)}
            ><Formula tex={`a_${x}`} /></button>
          {/each}
        </div>
      </div>
    </div>

    <div class="ip-selector">
      <div class="ip-selector-head">
        <h3>Кодомен <Formula tex={codomainTex} /></h3>
        <span class="ip-selector-note"><MathText text={`$Y_1, Y_2 \\subseteq ${codomainTex}$`} /></span>
      </div>
      <div class="ip-subset-row ip-subset-y1" id="ip-y1" role="group" aria-label="Подмножество Y₁ кодомена">
        <span class="ip-subset-label"><Formula tex="Y_1" /></span>
        <div class="ip-toggles">
          {#each codomain as y (y)}
            <button
              type="button"
              class={`ip-toggle${y1.includes(y) ? " is-in" : ""}`}
              aria-pressed={y1.includes(y)}
              aria-label={`b${y} в Y₁`}
              onclick={() => toggleSubset("y1", y)}
            ><Formula tex={`b_${y}`} /></button>
          {/each}
        </div>
      </div>
      <div class="ip-subset-row ip-subset-y2" id="ip-y2" role="group" aria-label="Подмножество Y₂ кодомена">
        <span class="ip-subset-label"><Formula tex="Y_2" /></span>
        <div class="ip-toggles">
          {#each codomain as y (y)}
            <button
              type="button"
              class={`ip-toggle${y2.includes(y) ? " is-in" : ""}`}
              aria-pressed={y2.includes(y)}
              aria-label={`b${y} в Y₂`}
              onclick={() => toggleSubset("y2", y)}
            ><Formula tex={`b_${y}`} /></button>
          {/each}
        </div>
      </div>
    </div>
  </div>

  <div class="ip-outputs">
    <div class="ip-output-group">
      <h3>Образ</h3>
      <div class="ip-set-list">
        <button
          type="button"
          class={`ip-set-chip ip-set-equation${isFocused("f-x1") ? " is-active" : ""}`}
          aria-pressed={isFocused("f-x1")}
          onclick={() => focusSet("f-x1", algebra.X1, algebra.image.fX1)}
        >
          <span class="ip-set-expr"><Formula tex="f(X_1)" /></span>
          <span class="ip-set-eq">=</span>
          <span class="ip-set-value"><Formula tex={fmtCodomainTex(algebra.image.fX1)} /></span>
        </button>
        <button
          type="button"
          class={`ip-set-chip ip-set-equation${isFocused("f-x2") ? " is-active" : ""}`}
          aria-pressed={isFocused("f-x2")}
          onclick={() => focusSet("f-x2", algebra.X2, algebra.image.fX2)}
        >
          <span class="ip-set-expr"><Formula tex="f(X_2)" /></span>
          <span class="ip-set-eq">=</span>
          <span class="ip-set-value"><Formula tex={fmtCodomainTex(algebra.image.fX2)} /></span>
        </button>
        <button
          type="button"
          class={`ip-set-chip ip-set-equation${isFocused("f-x-union") ? " is-active" : ""}`}
          aria-pressed={isFocused("f-x-union")}
          onclick={() =>
            focusSet("f-x-union", algebra.image.unionSet, algebra.image.union.left)}
        >
          <span class="ip-set-expr"><Formula tex="f(X_1 \cup X_2)" /></span>
          <span class="ip-set-eq">=</span>
          <span class="ip-set-value"><Formula tex={fmtCodomainTex(algebra.image.union.left)} /></span>
        </button>
        <button
          type="button"
          class={`ip-set-chip ip-set-equation${isFocused("f-x-inter") ? " is-active" : ""}`}
          aria-pressed={isFocused("f-x-inter")}
          onclick={() =>
            focusSet(
              "f-x-inter",
              algebra.image.intersectionSet,
              algebra.image.intersection.left,
            )}
        >
          <span class="ip-set-expr"><Formula tex="f(X_1 \cap X_2)" /></span>
          <span class="ip-set-eq">=</span>
          <span class="ip-set-value"><Formula tex={fmtCodomainTex(algebra.image.intersection.left)} /></span>
        </button>
      </div>
    </div>
    <div class="ip-output-group">
      <h3>Прообраз</h3>
      <div class="ip-set-list">
        <button
          type="button"
          class={`ip-set-chip ip-set-equation${isFocused("pre-y1") ? " is-active" : ""}`}
          aria-pressed={isFocused("pre-y1")}
          onclick={() => focusSet("pre-y1", algebra.preimage.preimage1, algebra.Y1)}
        >
          <span class="ip-set-expr"><Formula tex={"f^{-1}(Y_1)"} /></span>
          <span class="ip-set-eq">=</span>
          <span class="ip-set-value"><Formula tex={fmtDomainTex(algebra.preimage.preimage1)} /></span>
        </button>
        <button
          type="button"
          class={`ip-set-chip ip-set-equation${isFocused("pre-y2") ? " is-active" : ""}`}
          aria-pressed={isFocused("pre-y2")}
          onclick={() => focusSet("pre-y2", algebra.preimage.preimage2, algebra.Y2)}
        >
          <span class="ip-set-expr"><Formula tex={"f^{-1}(Y_2)"} /></span>
          <span class="ip-set-eq">=</span>
          <span class="ip-set-value"><Formula tex={fmtDomainTex(algebra.preimage.preimage2)} /></span>
        </button>
      </div>
    </div>
  </div>

  <div class="ip-checks">
    <div class="ip-check-column">
      <h3>Образ и операции</h3>
      <div class="ip-check">
        <div class="ip-check-head">
          <Formula tex={String.raw`f(X_1 \cup X_2) = f(X_1) \cup f(X_2)`} />
          <span class={`pill ${algebra.image.union.holds ? "ok" : "no"}`}>
            {algebra.image.union.holds ? "✓ равенство" : "✗"}
          </span>
        </div>
        <p class="ip-check-detail">
          <MathText text={`$f(X_1 \\cup X_2) = ${fmtCodomainTex(algebra.image.union.left)}$`} /><br />
          <MathText text={`$f(X_1) \\cup f(X_2) = ${fmtCodomainTex(algebra.image.union.right)}$`} />
        </p>
      </div>

      <div class="ip-check">
        <div class="ip-check-head">
          <Formula tex={String.raw`f(X_1 \cap X_2) \subseteq f(X_1) \cap f(X_2)`} />
          <span
            class={`pill ${algebra.image.intersection.holds ? (algebra.image.intersection.strict ? "warn" : "ok") : "no"}`}
          >
            {algebra.image.intersection.holds
              ? algebra.image.intersection.strict
                ? "строгое ⊂"
                : "равенство ="
              : "✗"}
          </span>
        </div>
        <p class="ip-check-detail">
          <MathText text={`$f(X_1 \\cap X_2) = ${fmtCodomainTex(algebra.image.intersection.left)}$`} /><br />
          <MathText text={`$f(X_1) \\cap f(X_2) = ${fmtCodomainTex(algebra.image.intersection.right)}$`} />
        </p>
        {#if algebra.image.intersection.witness}
          {@const w = algebra.image.intersection.witness}
          {@const focusLabel = `witness-inter-${w.value}-${w.first}-${w.second}`}
          <button
            type="button"
            class={`ip-witness${isFocused(focusLabel) ? " is-active" : ""}`}
            aria-pressed={isFocused(focusLabel)}
            onclick={() => focusSet(focusLabel, [w.first, w.second], [w.value])}
          >
            <b>Свидетель строгости:</b>
            <MathText text={`$b_${w.value}$ входит в $f(X_1) \\cap f(X_2)$, но не в $f(X_1 \\cap X_2)$: $a_${w.first} \\in X_1$ и $a_${w.second} \\in X_2$, причём $f(a_${w.first}) = f(a_${w.second}) = b_${w.value}$.`} />
          </button>
        {:else if algebra.image.intersection.holds}
          <p class="ip-check-note">Включение не строгое: оба множества совпадают.</p>
        {/if}
      </div>

      {#each algebra.expansions as expansion, index (index)}
        {@const side = index === 0 ? "1" : "2"}
        {@const focusLabel = `witness-exp-${index}-${expansion.witness?.element ?? "none"}`}
        <div class="ip-check">
          <div class="ip-check-head">
            <Formula tex={`X_{${side}} \\subseteq f^{-1}(f(X_{${side}}))`} />
            <span class={`pill ${expansion.holds ? (expansion.strict ? "warn" : "ok") : "no"}`}>
              {expansion.holds ? (expansion.strict ? "строгое ⊂" : "равенство =") : "✗"}
            </span>
          </div>
          <p class="ip-check-detail">
            <MathText text={`$X_${index + 1} = ${fmtDomainTex(expansion.subset)}$`} /><br />
            <MathText text={`$f^{-1}(f(X_${index + 1})) = ${fmtDomainTex(expansion.preimageOfImage)}$`} />
          </p>
          {#if expansion.witness}
            {@const w = expansion.witness}
            <button
              type="button"
              class={`ip-witness${isFocused(focusLabel) ? " is-active" : ""}`}
              aria-pressed={isFocused(focusLabel)}
              onclick={() => focusSet(focusLabel, [w.element, w.partner], [w.value])}
            >
              <b>Свидетель строгости:</b>
              <MathText text={`$a_${w.element} \\notin X_${index + 1}$, но $f(a_${w.element}) = b_${w.value} = f(a_${w.partner})$ при $a_${w.partner} \\in X_${index + 1}$.`} />
            </button>
          {:else}
            <p class="ip-check-note"><MathText text={`Лишних элементов вне $X_${index + 1}$ нет: множества равны.`} /></p>
          {/if}
        </div>
      {/each}
    </div>

    <div class="ip-check-column">
      <h3>Прообраз и операции</h3>
      {#each preimageChecks as item (item.id)}
        <div class="ip-check">
          <div class="ip-check-head">
            <Formula tex={item.tex} />
            <span class={`pill ${item.check.holds ? "ok" : "no"}`}>
              {item.check.holds ? "✓ равенство" : "✗"}
            </span>
          </div>
          <p class="ip-check-detail">
            <MathText text={`$${item.leftTex} = ${fmtDomainTex(item.check.left)}$`} /><br />
            <MathText text={`$${item.rightTex} = ${fmtDomainTex(item.check.right)}$`} />
          </p>
          <button
            type="button"
            class={`ip-witness ip-focus-link${isFocused(item.id) ? " is-active" : ""}`}
            aria-pressed={isFocused(item.id)}
            onclick={() => focusSet(item.id, item.domain, item.codomain)}
          >
            Подсветить на диаграмме:
            <MathText text={`$${fmtDomainTex(item.domain)}$ и $${fmtCodomainTex(item.codomain)}$`} />
          </button>
        </div>
      {/each}
    </div>
  </div>
</div>
{/if}

{#if functionView === "kernel"}
<div class="card ip-kernel-card" id="kernel" role="tabpanel" aria-labelledby="tab-functions-view-kernel">
  <h2>Ядро функции</h2>
  <p class="hint">
    <MathText text={"$\\ker f = \\{(a_1, a_2) \\mid f(a_1) = f(a_2)\\}$ — отношение эквивалентности на множестве $A$, а его классы — слои отображения. Условие $\\ker f = \\operatorname{id}_A$ выполняется тогда и только тогда, когда $f$ инъективно."} />
  </p>
  <div class="ip-kernel-grid">
    <div class="ip-kernel-block">
      <div class="ip-kernel-head">
        <h3>Классы ядра</h3>
        <span class="ip-selector-note">классов: {kernel.classes.length}</span>
      </div>
      <div class="ip-kernel-classes" id="kernel-classes">
        {#each kernel.classes as cls (`${cls.value}-${cls.elements.join("-")}`)}
          {@const focusLabel = `kernel-class-${cls.value}-${cls.elements.join("-")}`}
          <button
            type="button"
            class={`ip-set-chip ip-kernel-class${isFocused(focusLabel) ? " is-active" : ""}`}
            aria-pressed={isFocused(focusLabel)}
            onclick={() => focusSet(focusLabel, cls.elements, [cls.value])}
          >
            <span class="ip-set-expr"><Formula tex={fmtKernelClassTex(cls)} /></span>
            <span class="ip-set-value"><Formula tex={`\\mapsto b_${cls.value}`} /></span>
          </button>
        {/each}
      </div>
      <p class="hint fun-flat-hint">Нажмите на класс, чтобы подсветить его слой на диаграмме.</p>
    </div>
    <div class="ip-kernel-block">
      <h3>Пары ядра</h3>
      <div class="formula-box ip-pairs" id="kernel-pairs"><Formula tex={kernelPairsTex} /></div>
      <div class="fun-kernel-facts">
        <div class="fun-kernel-fact">
          <MathText text={String.raw`$\ker f = \operatorname{id}_A$`} />
          <span class={`pill ${kernel.isIdentity ? "ok" : "no"}`}>{kernel.isIdentity ? "да" : "нет"}</span>
        </div>
        <div class="fun-kernel-fact">
          <MathText text="$f$ инъективно" />
          <span class={`pill ${kernel.injective ? "ok" : "no"}`}>{kernel.injective ? "да" : "нет"}</span>
        </div>
        <div class="fun-kernel-fact">
          <MathText text={String.raw`$\ker f = \operatorname{id}_A \iff f$ инъективно`} />
          <span class={`pill ${kernel.isIdentity === kernel.injective ? "ok" : "no"}`}>{kernel.isIdentity === kernel.injective ? "✓" : "✗"}</span>
        </div>
      </div>
      <div class={`status ${kernelVerdict.kind}`} id="kernel-status" role="status" aria-live="polite">
        <MathText text={kernelVerdict.text} />
      </div>
      {#if kernel.collision}
        {@const c = kernel.collision}
        {@const focusLabel = `kernel-collision-${c.value}-${c.first}-${c.second}`}
        <button
          type="button"
          class={`ip-witness${isFocused(focusLabel) ? " is-active" : ""}`}
          aria-pressed={isFocused(focusLabel)}
          onclick={() => focusSet(focusLabel, [c.first, c.second], [c.value])}
        >
          <b>Пара вне диагонали:</b>
          <MathText text={`$(a_${c.first}, a_${c.second})$, $f(a_${c.first}) = f(a_${c.second}) = b_${c.value}$.`} />
          Нажмите, чтобы подсветить склейку.
        </button>
      {/if}
    </div>
  </div>
</div>
{/if}

{#if functionView === "inverse"}
<div class="card" id="inverse-compose" role="tabpanel" aria-labelledby="tab-functions-view-inverse">
  <h2>Обратная функция и композиция</h2>
  <p class="hint">
    <MathText text={"Обратная функция $f^{-1}$ существует только у биекции: она возвращает единственный прообраз каждого значения. Композиция $g \\circ f$ применяет сначала $f$, потом второе отображение $g$ на кодомене."} />
  </p>
  <div class="split fun-split">
    <div class="fun-column">
      <h3>Обратная функция</h3>
      <div class={`status ${inverseStatus.kind}`} id="inverse-status" role="status" aria-live="polite">
        <MathText text={inverseStatus.text} />
      </div>

      {#if inverse.bijective}
        <div class="graph-wrap fun-diagram fun-inverse-diagram" id="inverse-diagram">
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

        <div class="formula-box fun-identity-list" id="inverse-identities">
          {#each identityRows as row (row.tex)}
            <div class="fun-identity-row">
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
              <span class="fun-fiber-value"><Formula tex={`b_${value}`} /></span>
              <span class="fun-fiber-count"><Formula tex={`\\mapsto a_${x}`} /></span>
              <span class="fun-fiber-set"><Formula tex={`f(a_${x}) = b_${value}`} /></span>
            </div>
          {/each}
        </div>
        <p class="hint fun-flat-hint">
          Нажмите на пару, чтобы подсветить её на основной диаграмме.
          {#if squeezed}Кодомен сужен до образа, поэтому <Formula tex="id_B" /> действует на <Formula tex={"\\operatorname{im} f"} />.{/if}
        </p>
      {:else}
        <div id="inverse-witnesses" class="fun-witness-list">
          {#if inverse.collision}
            {@const witness = inverse.collision}
            <div
              class={`fun-fiber fun-witness-card ${term(witness.value)}${focused === witness.value ? " is-active" : ""}`}
              data-focus-key={`witness-collision-${witness.value}`}
              role="button"
              tabindex="0"
              aria-label={`Склейка: a${witness.first} и a${witness.second} переходят в b${witness.value}`}
              onclick={() => toggleFiber(witness.value)}
              onkeydown={(event) => activateKey(event, () => toggleFiber(witness.value))}
            >
              <span class="fun-fiber-value">Склейка: <Formula tex={`b_${witness.value}`} /></span>
              <div class="formula-box fun-witness-formula">
                <Formula
                  tex={`f(a_{${witness.first}}) = f(a_{${witness.second}}) = b_{${witness.value}},\\quad a_{${witness.first}} \\ne a_{${witness.second}}`}
                />
              </div>
              <span class="fun-fiber-set">
                <MathText text={`У значения $b_${witness.value}$ несколько прообразов, поэтому обратная функция не может выбрать один.`} />
              </span>
            </div>
          {/if}
          {#each inverse.gaps as gap (gap)}
            <div
              class={`fun-fiber is-empty fun-witness-card ${term(gap)}${focused === gap ? " is-active" : ""}`}
              data-focus-key={`witness-gap-${gap}`}
              role="button"
              tabindex="0"
              aria-label={`Пропуск: значение b${gap} без прообраза`}
              onclick={() => toggleFiber(gap)}
              onkeydown={(event) => activateKey(event, () => toggleFiber(gap))}
            >
              <span class="fun-fiber-value">Пропуск: <Formula tex={`b_${gap}`} /></span>
              <div class="formula-box fun-witness-formula">
                <Formula tex={`f^{-1}(b_{${gap}}) = \\varnothing`} />
              </div>
              <span class="fun-fiber-set">
                <MathText text={`Прообраз значения $b_${gap}$ пуст: $f^{-1}$ не определена на этом элементе кодомена.`} />
              </span>
            </div>
          {/each}
        </div>
        <p class="hint fun-flat-hint" id="inverse-obstruction"><MathText text={obstructionNote} /></p>
        <p class="hint fun-flat-hint">
          Нажмите на свидетельство, чтобы подсветить его слой на диаграмме.
        </p>
      {/if}
    </div>

    <div class="fun-column">
      <h3><MathText text={"Композиция $g \\circ f$"} /></h3>
      <div class="field">
        <span class="field-label">Второе отображение <MathText text={`$g: ${codomainTex} \\to ${codomainTex}$`} /></span>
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
      <p class="hint fun-flat-hint" id="compose-g-type"><MathText text={`$g$ — ${gType}.`} /></p>
      <div class="formula-box" id="compose-formula">
        <Formula tex={composedTex} />
      </div>
      <div class="fun-table-wrap">
        <table class="data" id="composition-table">
          <thead>
            <tr>
              <th scope="col" class="left"><Formula tex="a" /></th>
              <th scope="col"><Formula tex="f(a)" /></th>
              <th scope="col"><Formula tex="g(f(a))" /></th>
            </tr>
          </thead>
          <tbody>
            {#each domain as x (x)}
              <tr>
                <td class="left"><Formula tex={`a_${x}`} /></td>
                <td><Formula tex={`b_${mapping[x]}`} /></td>
                <td><b><Formula tex={`b_${composed[x]}`} /></b></td>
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
        <MathText text={composedVerdict.text} />
      </div>
      <p class="hint fun-flat-hint" id="composition-note"><MathText text={compositionNote} /></p>
      <p class="hint fun-flat-hint">
        <MathText text="Композиция не может убрать склейки $f$: если $f(a_1) = f(a_2)$, то и $g(f(a_1)) = g(f(a_2))$." />
      </p>
    </div>
  </div>
</div>
{/if}

{#if functionView === "counts"}
<div class="card" role="tabpanel" id="panel-functions-view-counts" aria-labelledby="tab-functions-view-counts">
  <h2>Сколько таких отображений</h2>
  <p class="hint" id="counts-caption"><MathText text={countsCaption} /></p>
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
  <p class="hint" id="counts-note"><MathText text={countsNote} /></p>
</div>

<section class="card">
  <h2>Карта размеров</h2>
  <p class="hint">
    <MathText text={`Строки это $|A|$, столбцы это $|${codomainTex}|$. Выше диагонали возможны инъекции, на диагонали все три типа, ниже сюръекции. Нажмите на клетку, чтобы взять её размеры.`} />
  </p>
  <div id="size-map">
    <table class="fun-map">
      <thead>
        <tr>
          <th class="corner"><Formula tex={`A \\setminus ${codomainTex}`} /></th>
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

{/if}
  </div>
</div>

<ChallengeCard
  title="Сколько сюръекций из трёх в два"
  prompt={String.raw`Сколько существует сюръективных отображений из множества $A$ из трёх элементов в множество $B$ из двух элементов?`}
  formulas={[String.raw`|A| = 3,\quad |B| = 2`, String.raw`f: A \twoheadrightarrow B`]}
  inputLabel="Число сюръекций"
  placeholder="число"
  accepted={["6", "шесть"]}
  hint={String.raw`Всего функций $2^3$. Несюръективны ровно те, которые не используют хотя бы одно значение, то есть постоянные функции.`}
  explanation={String.raw`Всего $2^3 = 8$ функций. Две постоянные функции не сюръективны, поэтому сюръекций $8 - 2 = 6$.`}
  applyLabel="Показать сюръекцию на стенде"
  onApply={applyChallengeScenario}
/>
