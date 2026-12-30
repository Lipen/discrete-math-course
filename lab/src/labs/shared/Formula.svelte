<script lang="ts">
  import type { MathwrightFormulaElement, MathwrightFormulaSpan, MathwrightSourceRegion } from "@mathwright/wasm/element";
  import { toggleDisplay } from "../../core/display";
  import { toggleSourceSync } from "../../core/formula-sync";
  import { formulaCopyText, type FormulaCopyMode } from "../../core/math";
  import { MATH_FONT_URL } from "../../core/math-font";
  import { TEXT_FONT_URL } from "../../core/text-font";

  interface Props {
    tex: string;
    display?: boolean;
    tone?: string;
    sync?: boolean;
    highlightSpan?: MathwrightFormulaSpan | null;
    onSourceHover?: (region: MathwrightSourceRegion | null) => void;
    onSourcePick?: (region: MathwrightSourceRegion) => void;
  }

  let {
    tex,
    display = false,
    tone = "",
    sync = false,
    highlightSpan = null,
    onSourceHover = () => {},
    onSourcePick = () => {},
  }: Props = $props();

  let element: MathwrightFormulaElement | undefined = $state();

  $effect(() => {
    const node = element;
    if (!node || !sync) return;
    const hover = (event: Event) => {
      const detail = (event as CustomEvent<MathwrightSourceRegion | null>).detail;
      onSourceHover(detail ?? null);
    };
    const pick = (event: Event) => {
      const detail = (event as CustomEvent<MathwrightSourceRegion | null>).detail;
      if (detail) onSourcePick(detail);
    };
    node.addEventListener("mathwright-source-hover", hover);
    node.addEventListener("mathwright-source-pick", pick);
    return () => {
      node.removeEventListener("mathwright-source-hover", hover);
      node.removeEventListener("mathwright-source-pick", pick);
    };
  });

  $effect(() => {
    const node = element;
    if (!node || !sync) return;
    node.highlightSource(highlightSpan ?? null);
  });

  export function highlightSource(span: MathwrightFormulaSpan | null): void {
    element?.highlightSource(span ?? null);
  }

  export function copyText(mode: FormulaCopyMode): Promise<string | null> {
    return formulaCopyText(element ?? null, tex, mode);
  }
</script>

<span class="formula {tone}" class:formula-display={display} class:formula-sync={sync}>
  <mathwright-formula
    bind:this={element}
    source={tex}
    font-url={MATH_FONT_URL}
    text-font-url={TEXT_FONT_URL}
    selectable
    aria-label={tex}
    use:toggleDisplay={display}
    use:toggleSourceSync={sync}
  ></mathwright-formula>
</span>
