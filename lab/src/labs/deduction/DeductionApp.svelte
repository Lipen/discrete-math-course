<script>
  import { onMount } from "svelte";
  import { parse } from "../../domain/logic";
  import MathTex from "./MathTex.svelte";
  import ProofComposer from "./ProofComposer.svelte";
  import ProofRow from "./ProofRow.svelte";
  import {
    analyzeLines,
    enclosingAssumption,
    errorText,
    exerciseLines,
    exercises,
    goalTex,
    plural,
    refsLabel,
    same,
    StepError,
    subproofEnd,
    validate,
  } from "./model";

  let exerciseIndex = $state(0);
  let lines = $state([]);
  let history = $state([]);
  let composer = $state(null);
  let statusNote = $state(null);
  let directStatus = $state(null);
  let composerKey = 0;

  const currentExercise = $derived(exercises[exerciseIndex]);
  const goalAst = $derived(parse(currentExercise.goal));
  const goalFormulaTex = $derived(goalTex(currentExercise));
  const validity = $derived(analyzeLines(lines));

  const stateInfo = $derived.by(() => {
    const checked = validity;
    const bad = checked.findIndex((item) => item.status === "error");
    const firstWarning = checked.findIndex((item) => item.status === "warning");
    const errorCount = checked.filter((item) => item.status === "error").length;
    const warningCount = checked.filter((item) => item.status === "warning").length;
    const count = lines.length;
    const parts = [count + " " + plural(count, "строка", "строки", "строк")];
    if (warningCount)
      parts.push(warningCount + " " + plural(warningCount, "предупреждение", "предупреждения", "предупреждений"));
    if (errorCount) parts.push(errorCount + " " + plural(errorCount, "ошибка", "ошибки", "ошибок"));
    else if (!warningCount) parts.push("ошибок нет");
    const reached =
      bad < 0 &&
      lines.some((line, index) => line.depth === 0 && checked[index]?.ast && same(checked[index].ast, goalAst));
    let computed;
    if (bad >= 0) {
      computed = {
        text: "Доказательство содержит ошибку. Строка " + (bad + 1) + ": " + (checked[bad].error || ""),
        kind: "bad",
      };
    } else if (reached && warningCount === 0) {
      computed = { text: "Цель достигнута: формула выведена на глубине 0 без ошибок.", kind: "ok" };
    } else if (reached) {
      computed = {
        text:
          "Цель достигнута, но доказательство неполное. Строка " +
          (firstWarning + 1) +
          ": " +
          (checked[firstWarning].warning || ""),
        kind: "warn",
      };
    } else if (firstWarning >= 0) {
      computed = {
        text: "Доказательство неполное. Строка " + (firstWarning + 1) + ": " + (checked[firstWarning].warning || ""),
        kind: "warn",
      };
    } else {
      computed = {
        text: (statusNote && statusNote.text) || "Ошибок нет. Цель пока не достигнута.",
        kind: (statusNote && statusNote.kind) || "",
      };
    }
    return { countText: parts.join(" · "), computed };
  });

  const shownStatus = $derived(directStatus || stateInfo.computed);
  const trailingComposer = $derived.by(() => {
    const state = composer;
    if (!state) return false;
    if (state.mode === "edit") return state.index === undefined || state.index < 0 || state.index >= lines.length;
    return state.at < 0 || state.at >= lines.length;
  });

  function cloneLines() {
    return lines.map((line) => ({ ...line, refs: line.refs.slice() }));
  }

  function pushHistory() {
    history.push(cloneLines());
    if (history.length > 60) history.shift();
  }

  function setNote(note, kind) {
    directStatus = null;
    statusNote = note === undefined ? null : { text: note, kind: kind || "" };
  }

  function flashStatus(text, kind) {
    directStatus = { text, kind: kind || "" };
  }

  function loadExercise(nextIndex) {
    if (nextIndex !== undefined && exercises[nextIndex]) exerciseIndex = nextIndex;
    lines = exerciseLines(exercises[exerciseIndex]);
    history = [];
    composer = null;
    statusNote = null;
    directStatus = null;
  }

  function openComposer(mode, options) {
    let title = options.title;
    if (mode === "subproof" && !title)
      title = "№" + (lines.filter((line) => line.lemmaTitle).length + 1);
    composer = {
      mode,
      at: options.at,
      depth: options.depth,
      formula: options.formula || "",
      rule: options.rule || "",
      refsText: options.refsText || "",
      title,
      index: options.index,
      key: ++composerKey,
    };
    setNote("Заполните строку: проверка появится сразу.", "info");
  }

  function cancelComposer() {
    composer = null;
    setNote("Редактирование отменено.", "info");
  }

  function saveComposer(draft) {
    const state = composer;
    if (!state) return;
    pushHistory();
    const lemmaTitle =
      state.mode === "subproof" || (state.mode === "edit" && state.title !== undefined)
        ? (draft.title || "").trim() || undefined
        : undefined;
    if (state.mode === "edit") {
      const index = state.index;
      if (index === undefined) return;
      lines[index] = {
        ast: draft.ast,
        formula: draft.formula,
        rule: draft.rule,
        refs: draft.refs,
        refsRaw: draft.refsRaw,
        refsError: draft.refsError,
        depth: draft.depth,
        lemmaTitle,
      };
      composer = null;
      setNote("Строка изменена.", "ok");
      return;
    }
    const at = Math.max(0, Math.min(state.at, lines.length));
    for (const line of lines) {
      const isRange = ["implI", "notI", "raa"].includes(line.rule) && line.refs.length >= 2;
      const insideRange = isRange && at > line.refs[0] - 1 && at <= line.refs[line.refs.length - 1];
      line.refs = line.refs.map((ref) => (ref > at ? ref + 1 : ref));
      if (insideRange) line.refs.push(at + 1);
      line.refs.sort((a, b) => a - b);
    }
    const refs = draft.refs.map((ref) => (ref > at ? ref + 1 : ref));
    lines.splice(at, 0, {
      ast: draft.ast,
      formula: draft.formula,
      rule: draft.rule,
      refs,
      refsRaw: draft.refsRaw,
      refsError: draft.refsError,
      depth: draft.depth,
      lemmaTitle,
    });
    composer = null;
    setNote("Строка добавлена.", "ok");
  }

  function deleteLine(index) {
    if (index < 0 || index >= lines.length) return;
    const line = lines[index];
    if (line.rule === "premise") return;
    const lineNo = index + 1;
    const usedBy = lines.findIndex((other, otherIndex) => {
      if (otherIndex === index || !other.refs.includes(lineNo)) return false;
      const isRange = ["implI", "notI", "raa"].includes(other.rule) && other.refs.length >= 2;
      return !(isRange && lineNo > other.refs[0] && lineNo < other.refs[other.refs.length - 1]);
    });
    if (usedBy >= 0) {
      flashStatus("Строка " + lineNo + " используется в строке " + (usedBy + 1) + ". Сначала измените ссылки.", "bad");
      return;
    }
    if (line.rule === "assumption" && subproofEnd(lines, index) > index) {
      flashStatus("Сначала удалите строки подвывода, затем допущение.", "bad");
      return;
    }
    pushHistory();
    for (const other of lines) {
      other.refs = other.refs.filter((ref) => ref !== lineNo).map((ref) => (ref > lineNo ? ref - 1 : ref));
    }
    lines.splice(index, 1);
    composer = null;
    setNote("Строка удалена.", "info");
  }

  function changeDepth(index, delta) {
    const line = lines[index];
    if (!line || line.rule === "premise") return;
    const next = line.depth + delta;
    if (next < 0) {
      flashStatus("Уровень не может быть меньше 0.", "bad");
      return;
    }
    try {
      if (line.ast && line.rule)
        validate(
          { formula: line.formula, ast: line.ast, rule: line.rule, refs: line.refs, depth: next },
          lines.slice(0, index),
        );
    } catch (error) {
      if (!(error instanceof StepError && error.kind === "warning")) {
        flashStatus(errorText(error), "bad");
        return;
      }
    }
    pushHistory();
    if (line.rule === "assumption") {
      const end = subproofEnd(lines, index);
      const closers = lines
        .map((other, otherIndex) => ({ other, otherIndex }))
        .filter(
          ({ other, otherIndex }) =>
            otherIndex > end && ["implI", "notI", "raa"].includes(other.rule) && other.refs[0] === index + 1,
        );
      for (let i = index; i <= end; i++) lines[i].depth += delta;
      for (const { other } of closers) other.depth += delta;
    } else {
      line.depth = next;
    }
    setNote("Уровень строки изменён.", "info");
  }

  function addAbove(index) {
    const line = lines[index];
    openComposer("add", { at: index, depth: line.rule === "assumption" ? Math.max(0, line.depth - 1) : line.depth });
  }

  function addBelow(index) {
    openComposer("add", { at: index + 1, depth: lines[index].depth });
  }

  function addSubproofBelow(index) {
    openComposer("subproof", { at: index + 1, depth: lines[index].depth + 1 });
  }

  function openClose(index) {
    const assumption = enclosingAssumption(lines, index);
    if (assumption < 0) return;
    const line = lines[assumption];
    const end = subproofEnd(lines, assumption);
    const refs = [];
    for (let i = assumption + 1; i <= end + 1; i++) refs.push(i);
    openComposer("close", {
      at: end + 1,
      depth: Math.max(0, line.depth - 1),
      rule: "implI",
      refsText: refs[0] === refs[refs.length - 1] ? String(refs[0]) : refs[0] + "-" + refs[refs.length - 1],
    });
  }

  function openEdit(index) {
    const line = lines[index];
    openComposer("edit", {
      at: index,
      index,
      depth: line.depth,
      formula: line.formula,
      rule: line.rule,
      refsText: line.refs.length ? refsLabel(line.refs) : line.refsRaw || "",
      title: line.lemmaTitle,
    });
  }

  function handleAction(action, index) {
    if (action === "above") addAbove(index);
    else if (action === "below") addBelow(index);
    else if (action === "subproof") addSubproofBelow(index);
    else if (action === "edit") openEdit(index);
    else if (action === "close") openClose(index);
    else if (action === "delete") deleteLine(index);
  }

  function addRowClick() {
    const depth = lines.length ? lines[lines.length - 1].depth : 0;
    openComposer("add", { at: lines.length, depth });
  }

  function addSubproofClick() {
    const depth = (lines.length ? lines[lines.length - 1].depth : 0) + 1;
    openComposer("subproof", { at: lines.length, depth });
  }

  function undoClick() {
    if (!history.length) return;
    lines = history.pop() || [];
    composer = null;
    setNote("Действие отменено.", "info");
  }

  function resetClick() {
    loadExercise();
  }

  onMount(() => {
    const onClick = (event) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest(".fitch-row, .fitch-composer")) return;
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused.closest(".fitch-row")) focused.blur();
    };
    const onKeydown = (event) => {
      if (event.key === "Escape" && composer) {
        composer = null;
        setNote("Редактирование отменено.", "info");
      }
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeydown);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKeydown);
    };
  });

  loadExercise();
</script>

<section class="card proof-card">
  <div class="proof-top">
    <label class="field proof-exercise">
      Упражнение
      <select id="exercise" value={String(exerciseIndex)} onchange={(event) => loadExercise(Number(event.currentTarget.value))}>
        {#each exercises as exercise, index}
          <option value={String(index)}>{exercise.title + "   ⊢ " + exercise.goal}</option>
        {/each}
      </select>
    </label>
    <div class="proof-count" id="proof-count" aria-live="polite">{stateInfo.countText}</div>
  </div>
  <div class="goal-strip" id="goal">
    <span class="goal-label">Цель</span>
    <MathTex tex={goalFormulaTex} />
  </div>
  <p class="proof-help">
    Наведите на строку или нажмите на неё: действия появятся под строкой.
    Стрелки слева меняют уровень, «Открыть подвывод» задаёт вложенность.
    Обычное правило ссылается на строки внутри подвывода только изнутри того же подвывода;
    закрывающее правило указывает диапазон от допущения до последней строки подвывода.
    Проверка поддерживает <b>∧I/E</b>, <b>∨I</b>, <b>→I/E</b>, <b>¬I/E</b>, <b>⊥E</b>, <b>↔E</b> и <b>RAA</b>.
    Для <b>∨E</b> и <b>↔I</b> оставьте письменный шаг.
  </p>
  <div class="fitch-board" id="proof" role="region" aria-label="Вывод в стиле Фитча">
    <div class="fitch-head" aria-hidden="true">
      <span>ур.</span>
      <span>#</span>
      <span>формула</span>
      <span>правило</span>
      <span>ссылки</span>
    </div>
    {#if !lines.length && !composer}
      <div class="fitch-empty">
        <b>Пока пусто.</b>
        <span>Добавьте строку или откройте подвывод, чтобы начать рассуждение.</span>
      </div>
    {/if}
    {#snippet composerBox()}
      {#if composer}
        {#key composer.key}
          <ProofComposer
            mode={composer.mode}
            at={composer.at}
            depth={composer.depth}
            index={composer.index}
            {lines}
            initialFormula={composer.formula}
            initialRule={composer.rule}
            initialRefs={composer.refsText}
            initialTitle={composer.title}
            onCancel={cancelComposer}
            onSubmit={saveComposer}
          />
        {/key}
      {/if}
    {/snippet}
    {#each lines as line, index (index)}
      {#if composer && composer.at === index && composer.mode !== "edit"}
        {@render composerBox()}
      {/if}
      <ProofRow
        {line}
        {index}
        validity={validity[index]}
        editing={Boolean(composer && composer.mode === "edit" && composer.index === index)}
        canClose={enclosingAssumption(lines, index) >= 0}
        onAction={handleAction}
        onDepth={changeDepth}
      />
      {#if composer && composer.mode === "edit" && composer.index === index}
        {@render composerBox()}
      {/if}
    {/each}
    {#if trailingComposer}
      {@render composerBox()}
    {/if}
  </div>
  <div
    class={"status" + (shownStatus.kind ? " " + shownStatus.kind : "")}
    id="status"
    role="status"
    aria-live="polite"
    aria-atomic="true"
    style="margin-top:10px"
  >{shownStatus.text}</div>
  <div class="proof-footer">
    <button id="add-row" class="active" type="button" onclick={addRowClick}>Добавить строку</button>
    <button id="add-subproof" type="button" onclick={addSubproofClick}>Открыть подвывод</button>
    <span class="proof-footer-spacer"></span>
    <button id="undo" type="button" disabled={history.length === 0} onclick={undoClick}>Отменить</button>
    <button id="reset" type="button" onclick={resetClick}>Сброс</button>
  </div>
</section>
