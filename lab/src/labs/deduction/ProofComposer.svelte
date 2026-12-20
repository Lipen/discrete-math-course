<script>
  import { onMount, untrack } from "svelte";
  import { parse, toTex } from "../../domain/logic";
  import MathTex from "./MathTex.svelte";
  import { StepError, errorText, parseRefs, rules, validate } from "./model";

  let {
    mode,
    at,
    depth,
    index,
    lines,
    initialFormula = "",
    initialRule = "",
    initialRefs = "",
    initialTitle = undefined,
    onCancel,
    onSubmit,
  } = $props();

  const initial = untrack(() => ({
    formula: initialFormula,
    rule: mode === "subproof" ? "assumption" : initialRule,
    refs: mode === "subproof" ? "" : initialRefs,
    title: initialTitle ?? "",
  }));

  let formula = $state(initial.formula);
  let rule = $state(initial.rule);
  let refsText = $state(initial.refs);
  let title = $state(initial.title);
  let formulaEl = $state(null);

  const isSubproof = $derived(mode === "subproof");
  const isClose = $derived(mode === "close");
  const isEdit = $derived(mode === "edit");
  const showTitle = $derived(isSubproof || (isEdit && initialTitle !== undefined));

  const titleText = $derived.by(() => {
    if (mode === "edit") return "Изменить строку " + ((index ?? 0) + 1);
    if (mode === "subproof") return "Новый подвывод";
    if (mode === "close") return "Закрыть подвывод";
    return at >= lines.length ? "Новая строка в конце" : "Новая строка перед строкой " + (at + 1);
  });

  const refsPlaceholder = $derived.by(() => {
    if (rule === "orE") return "1, 2-3, 4-5";
    if (rule === "iffI") return "2-3, 4-5";
    if (rule === "implI" || rule === "notI" || rule === "raa") return "3-5";
    return "1,2 или 3-5";
  });

  const check = $derived.by(() => {
    const rawFormula = formula.trim();
    let ast = null;
    let formulaWarning = "";
    if (!rawFormula) formulaWarning = "Формула не задана.";
    else {
      try {
        ast = parse(formula);
      } catch (error) {
        formulaWarning = "Формула не разобрана: " + errorText(error);
      }
    }
    let refs = [];
    let refsError = "";
    if (mode !== "subproof" && refsText.trim()) {
      try {
        refs = parseRefs(refsText);
      } catch (error) {
        refsError = errorText(error);
      }
    }
    const effectiveRule = mode === "subproof" ? "assumption" : rule;
    let stepState = "warning";
    let warning = formulaWarning;
    let error = "";
    if (!formulaWarning && !refsError) {
      if (!effectiveRule) {
        warning = "Шаг не обоснован.";
      } else {
        try {
          const previous = lines.slice(0, mode === "edit" ? (index ?? 0) : at);
          validate({ formula, ast, rule: effectiveRule, refs, depth }, previous);
          stepState = "ok";
          warning = "";
        } catch (failure) {
          if (failure instanceof StepError && failure.kind === "warning") {
            warning = failure.message;
          } else {
            stepState = "error";
            warning = "";
            error = errorText(failure);
          }
        }
      }
    }
    if (refsError) {
      stepState = "warning";
      if (!formulaWarning) warning = warning ? warning + " " + refsError : refsError;
    }
    const titleValue = title || initialTitle || "";
    const draft = {
      ast,
      formula,
      rule: effectiveRule,
      refs,
      refsRaw: refsError ? refsText : undefined,
      refsError: refsError || undefined,
      depth,
      title: titleValue,
    };
    const fieldStates = {
      formula: formulaWarning ? "warn" : ast ? "ok" : "",
      refs: refsError
        ? "error"
        : !formulaWarning && effectiveRule && stepState === "warning"
          ? "warn"
          : refs.length
            ? "ok"
            : "",
      rule: mode === "subproof" ? "ok" : !effectiveRule ? "warn" : stepState === "error" ? "error" : "ok",
    };
    const message =
      stepState === "ok"
        ? { text: "Проверено.", kind: "ok" }
        : stepState === "error"
          ? { text: "Ошибка: " + error + " Шаг можно сохранить и исправить позже.", kind: "error" }
          : { text: (warning || "Шаг неполный.") + " Можно сохранить и дополнить позже.", kind: "warn" };
    return { rawFormula, ast, refsError, stepState, warning, error, draft, fieldStates, message };
  });

  function fieldClass(base, state) {
    return base + (state ? " " + state : "");
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit(check.draft);
  }

  function handleInputKeydown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      onSubmit(check.draft);
    }
  }

  onMount(() => {
    const frame = requestAnimationFrame(() => {
      if (!formulaEl) return;
      formulaEl.focus();
      if (mode === "edit") formulaEl.select();
    });
    return () => cancelAnimationFrame(frame);
  });
</script>

<form class="fitch-composer" data-mode={mode} novalidate onsubmit={handleSubmit}>
  <div class="composer-head">
    <div class="composer-title">{titleText}</div>
    <button class="composer-cancel" type="button" data-role="cancel" onclick={onCancel}>Отмена</button>
  </div>
  <div class="composer-grid">
    <div class="composer-fixed">
      <span>Уровень</span>
      <b>{depth}</b>
    </div>
    {#if isSubproof}
      <div class="composer-fixed">
        <span>Правило</span>
        <b>допущение</b>
      </div>
    {/if}
    <label class={fieldClass("composer-field composer-formula", check.fieldStates.formula)}>
      <span>{isSubproof ? "Допущение подвывода" : "Формула"}</span>
      <input
        data-field="formula"
        class="formula-input"
        bind:value={formula}
        bind:this={formulaEl}
        placeholder={isSubproof ? "например, A" : "например, A → B"}
        spellcheck="false"
        autocomplete="off"
        onkeydown={handleInputKeydown}
      />
    </label>
    {#if !isSubproof}
      <label class={fieldClass("composer-field", check.fieldStates.rule)}>
        <span>Правило</span>
        <select data-field="rule" bind:value={rule}>
          <option value="">не указано</option>
          {#each rules as item}
            <option value={item.id}>{item.label}</option>
          {/each}
        </select>
      </label>
    {/if}
    {#if !isSubproof}
      <label class={fieldClass("composer-field", check.fieldStates.refs)}>
        <span>Ссылки</span>
        <input
          data-field="refs"
          class="formula-input"
          bind:value={refsText}
          placeholder={refsPlaceholder}
          spellcheck="false"
          autocomplete="off"
          onkeydown={handleInputKeydown}
        />
      </label>
    {/if}
    {#if showTitle}
      <label class="composer-field wide">
        <span>Название подвывода</span>
        <input
          data-field="title"
          class="formula-input"
          bind:value={title}
          placeholder="например, вспомогательный факт"
          autocomplete="off"
          onkeydown={handleInputKeydown}
        />
      </label>
    {/if}
  </div>
  {#if isClose}
    <p class="composer-note">
      Ссылки уже заполнены диапазоном подвывода. Измените правило, если закрываете его через ¬I, IP, ∨E или ↔I.
    </p>
  {/if}
  {#if !isSubproof && rule === "orE"}
    <p class="composer-note">
      ∨E: укажите дизъюнкцию и два диапазона подвыводов, например 1, 2-3, 4-5. Обе ветви должны заканчиваться одной формулой.
    </p>
  {/if}
  {#if !isSubproof && rule === "iffI"}
    <p class="composer-note">
      ↔I: укажите два взаимных подвывода — [φ]…ψ и [ψ]…φ; ссылки идут подряд, например 2-3, 4-5.
    </p>
  {/if}
  {#if !isSubproof && rule === "raa"}
    <p class="composer-note">
      IP (косвенное доказательство): из допущения ¬φ и вывода ⊥ выводится φ. В учебнике это правило называют IP, а не RAA.
    </p>
  {/if}
  <div class="composer-foot">
    <div class="composer-preview" data-role="preview">
      {#if check.ast}
        <MathTex tex={toTex(check.ast)} />
      {:else}
        <span class="composer-raw">{check.rawFormula || "…"}</span>
      {/if}
    </div>
    <span class={"composer-msg " + check.message.kind} data-role="message">{check.message.text}</span>
    <span class="composer-foot-spacer"></span>
    <button class="active" type="submit" data-role="submit">
      {isEdit ? "Сохранить" : isSubproof ? "Открыть подвывод" : "Добавить"}
    </button>
  </div>
</form>
