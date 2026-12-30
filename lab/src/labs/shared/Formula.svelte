<script>
  import { toggleDisplay } from "../../core/display";
  import { TEXT_FONT_URL } from "../../core/text-font";

  let { tex, display = false, tone = "" } = $props();
</script>

<span class="formula {tone}" class:formula-display={display}>
  <mathwright-formula
    source={tex}
    text-font-url={TEXT_FONT_URL}
    selectable
    aria-label={tex}
    use:toggleDisplay={display}
  ></mathwright-formula>
</span>
