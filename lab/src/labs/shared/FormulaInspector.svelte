<script lang="ts">
  import { copyText } from "../../core/clipboard";
  import {
    roleLabel,
    sourceFragment,
    type MathwrightFormulaSpan,
    type MathwrightSourceRegion,
  } from "../../core/formula-sync";
  import type { FormulaCopyMode } from "../../core/math";

  interface Props {
    source?: string;
    region?: MathwrightSourceRegion | null;
    explanation?: string | null;
    getCopyText?: ((mode: FormulaCopyMode) => Promise<string | null>) | null;
    onHighlight?: ((span: MathwrightFormulaSpan) => void) | null;
    label?: string;
  }

  const COPY_MODES: ReadonlyArray<readonly [FormulaCopyMode, string]> = [
    ["tex", "TeX"],
    ["unicodemath", "UnicodeMath"],
    ["mathml", "MathML"],
  ];

  let {
    source = "",
    region = null,
    explanation = null,
    getCopyText = null,
    onHighlight = null,
    label = "Инспектор формулы",
  }: Props = $props();

  let status = $state("");
  let copiedMode = $state<FormulaCopyMode | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let statusKey = "";

  const fragment = $derived(region ? sourceFragment(source, region.span) : "");
  const regionKey = $derived(region ? `${region.span.start}:${region.span.end}:${region.role}` : "");

  $effect(() => {
    if (regionKey === statusKey) return;
    statusKey = regionKey;
    status = "";
    copiedMode = null;
    clearTimeout(timer);
  });

  async function copy(mode: FormulaCopyMode): Promise<void> {
    if (!getCopyText) return;
    status = "";
    const text = await getCopyText(mode);
    const title = COPY_MODES.find(([id]) => id === mode)?.[1] ?? mode;
    if (!text) {
      status = `Нет ${title} для копирования`;
      return;
    }
    const ok = await copyText(text);
    if (!ok) {
      status = "Не удалось скопировать";
      return;
    }
    copiedMode = mode;
    status = `${title} скопирован`;
    clearTimeout(timer);
    timer = setTimeout(() => {
      copiedMode = null;
      status = "";
    }, 1600);
  }
</script>

{#if region}
  <section class="formula-inspector" aria-label={label}>
    <div class="fi-head">
      <span class="fi-kicker">Фрагмент формулы</span>
      <button
        type="button"
        class="fi-fragment"
        data-inspector-fragment
        title="Показать фрагмент на формуле"
        aria-label={`Показать фрагмент ${fragment} на формуле`}
        onclick={() => onHighlight?.(region.span)}
      ><code>{fragment}</code></button>
    </div>
    {#if explanation}
      <p class="fi-explain">{explanation}</p>
    {/if}
    <dl class="fi-meta">
      <div><dt>Роль</dt><dd>{roleLabel(region.role)}</dd></div>
      <div><dt>Глубина</dt><dd>{region.depth}</dd></div>
      {#if region.ir_node !== null}
        <div><dt>Узел IR</dt><dd>{region.ir_node}</dd></div>
      {/if}
    </dl>
    {#if getCopyText}
      <div class="fi-actions" role="group" aria-label="Копировать формулу">
        {#each COPY_MODES as [mode, title] (mode)}
          <button
            type="button"
            class="fi-copy"
            data-copy={mode}
            onclick={() => copy(mode)}
          >{copiedMode === mode ? "Скопировано" : `Копировать ${title}`}</button>
        {/each}
      </div>
      <p class="fi-status" role="status" aria-live="polite">{status}</p>
    {/if}
  </section>
{:else}
  <p class="formula-inspector-hint">Нажмите на фрагмент формулы, чтобы увидеть его TeX, роль и смысл.</p>
{/if}
