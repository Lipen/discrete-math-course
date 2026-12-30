<script>
  import { toggleDisplay } from "../../core/display";
  import { MATH_FONT_URL } from "../../core/math-font";
  import { TEXT_FONT_URL } from "../../core/text-font";

  let { tex, display = false } = $props();
</script>

<span class={display ? "math-display" : "math-inline"}>
  <mathwright-formula
    source={tex}
    font-url={MATH_FONT_URL}
    text-font-url={TEXT_FONT_URL}
    selectable
    aria-label={tex}
    use:toggleDisplay={display}
  ></mathwright-formula>
</span>
