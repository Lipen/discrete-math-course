<script>
  import Formula from "../shared/Formula.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import { PRESETS, previewPreset } from "./domain";

  let { state, actions, compact = false } = $props();
  const arities = [2, 3, 4, 5, 6].map((n) => ({ id: n, label: String(n) }));
  const sampleGroups = [2, 3, 4, 5, 6]
    .map((n) => ({
      n,
      presets: PRESETS.filter((preset) => preset.n === n),
    }))
    .filter((group) => group.presets.length > 0)
    .map((group) => ({
      id: String(group.n),
      title: `${group.n} переменных`,
      items: group.presets.map((preset) => {
        const preview = previewPreset(preset);
        return {
          id: preset.id,
          label: preset.label,
          description: preset.description,
          preset,
          preview,
          meta: [
            `1: ${preview.ones.join(", ")}`,
            ...(preview.xs.length ? [`X: ${preview.xs.join(", ")}`] : []),
            `термов ${preview.terms}`,
            `литералов ${preview.literals}`,
            `простых импликант ${preview.primes}`,
            ...(preview.solutions > 1 ? [`вариантов ${preview.solutions}`] : []),
          ],
        };
      }),
    }));
  const forms = [
    { id: "dnf", label: "ДНФ" },
    { id: "cnf", label: "КНФ" },
  ];
</script>

<div class="controls" class:compact>
  <div class="control-group">
    <span class="control-label">Переменные</span>
    <Segmented options={arities} value={state.n} onChange={(n) => actions.setN(Number(n))} label="Число переменных" />
  </div>
  <div class="control-group form-control">
    <span class="control-label">Форма</span>
    <Segmented options={forms} value={state.form} onChange={actions.setForm} label="Форма минимума" />
  </div>
  <PresetPicker
    mode="cards"
    label="Функция"
    className="control-group sample-picker-control"
    value={state.preset}
    groups={sampleGroups}
    customLabel="Выбрать готовую"
    customActionLabel=""
    modalEyebrow="образцы"
    modalTitle="Выбрать образец"
    modalDescription="3–6 переменных: функция, минимальные ДНФ и КНФ, единицы и безразличные наборы."
    footerNote="Выбор образца заменит текущую карту."
    customFooterNote="Сейчас карта изменена; выбор образца заменит её."
    onChoose={(id) => actions.setPreset(id)}
    onReset={() => actions.resetExample()}
  >
    {#snippet preview(item)}
      <span class="sample-lines">
        <span class="sample-line">
          <span class="sample-label">ДНФ</span>
          <Formula tex={item.preview.dnf} />
        </span>
        <span class="sample-line">
          <span class="sample-label">КНФ</span>
          <Formula tex={item.preview.cnf} />
        </span>
      </span>
    {/snippet}
  </PresetPicker>
  <div class="control-group action-control">
    <span class="control-label">Таблица</span>
    <div class="seg" role="group" aria-label="Заполнение таблицы">
      <button type="button" onclick={() => actions.fill(0)}>все 0</button>
      <button type="button" onclick={() => actions.fill(1)}>все 1</button>
      <button type="button" onclick={() => actions.reset()}>сброс</button>
    </div>
  </div>
</div>
