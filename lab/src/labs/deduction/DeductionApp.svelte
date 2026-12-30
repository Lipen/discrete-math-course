<script>
  import { onMount } from "svelte";
  import { pluralRu } from "../../domain/counting";
  import { parse, toTex } from "../../domain/logic";
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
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
    insertLineAt,
    isRangeRule,
    lineRefRanges,
    lineRefsLabel,
    same,
    semanticCheck,
    scopeContext,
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
  let selectedIndex = $state(null);
  let witnessCursor = $state(0);
  let composerKey = 0;

  const currentExercise = $derived(exercises[exerciseIndex]);
  const goalAst = $derived(parse(currentExercise.goal));
  const goalFormulaTex = $derived(goalTex(currentExercise));
  const validity = $derived(analyzeLines(lines));

  const firstErrorIndex = $derived(validity.findIndex((item) => item.status === "error"));
  const inspectedIndex = $derived.by(() => {
    if (selectedIndex !== null && selectedIndex >= 0 && selectedIndex < lines.length) return selectedIndex;
    return firstErrorIndex;
  });
  const inspection = $derived.by(() => {
    if (inspectedIndex < 0 || inspectedIndex >= lines.length) return null;
    const line = lines[inspectedIndex];
    return {
      index: inspectedIndex,
      line,
      status: validity[inspectedIndex],
      semantics: semanticCheck(
        { formula: line.formula, ast: line.ast, refs: line.refs },
        lines.slice(0, inspectedIndex),
      ),
      scope: scopeContext(lines, inspectedIndex),
    };
  });
  const witnessInfo = $derived.by(() => {
    const current = inspection;
    if (!current) return null;
    const semantics = current.semantics;
    if (semantics.kind !== "countermodels" || !semantics.countermodels.length) return null;
    const cursor = Math.min(Math.max(witnessCursor, 0), semantics.countermodels.length - 1);
    return {
      model: semantics.countermodels[cursor],
      cursor,
      count: semantics.countermodels.length,
      total: semantics.totalCountermodels,
    };
  });
  const witnessMarks = $derived.by(() => {
    const marks = new Map();
    if (!witnessInfo || !inspection) return marks;
    for (const entry of witnessInfo.model.citations) marks.set(entry.number - 1, "true");
    marks.set(inspection.index, "false");
    return marks;
  });

  const stateInfo = $derived.by(() => {
    const checked = validity;
    const bad = checked.findIndex((item) => item.status === "error");
    const firstWarning = checked.findIndex((item) => item.status === "warning");
    const errorCount = checked.filter((item) => item.status === "error").length;
    const warningCount = checked.filter((item) => item.status === "warning").length;
    const count = lines.length;
    const parts = [count + " " + pluralRu(count, "строка", "строки", "строк")];
    if (warningCount)
      parts.push(warningCount + " " + pluralRu(warningCount, "предупреждение", "предупреждения", "предупреждений"));
    if (errorCount) parts.push(errorCount + " " + pluralRu(errorCount, "ошибка", "ошибки", "ошибок"));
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

  function selectLine(index) {
    if (selectedIndex !== index) {
      selectedIndex = index;
      witnessCursor = 0;
    }
  }

  function stepWitness(delta) {
    const semantics = inspection?.semantics;
    if (!semantics || semantics.kind !== "countermodels" || semantics.countermodels.length < 2) return;
    const count = semantics.countermodels.length;
    const current = Math.min(Math.max(witnessCursor, 0), count - 1);
    witnessCursor = (current + delta + count) % count;
  }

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
    selectedIndex = null;
    witnessCursor = 0;
  }

  function applyChallengeScenario() {
    const index = exercises.findIndex((exercise) => exercise.title === "modus tollens");
    if (index >= 0) loadExercise(index);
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
      state.mode === "subproof" || state.mode === "edit"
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
      selectedIndex = index;
      witnessCursor = 0;
      setNote("Строка изменена.", "ok");
      return;
    }
    const at = Math.max(0, Math.min(state.at, lines.length));
    insertLineAt(lines, at, {
      ast: draft.ast,
      formula: draft.formula,
      rule: draft.rule,
      refs: draft.refs.slice(),
      refsRaw: draft.refsRaw,
      refsError: draft.refsError,
      depth: draft.depth,
      lemmaTitle,
    });
    composer = null;
    selectedIndex = at;
    witnessCursor = 0;
    setNote("Строка добавлена.", "ok");
  }

  function deleteLine(index) {
    if (index < 0 || index >= lines.length) return;
    const line = lines[index];
    if (line.rule === "premise") return;
    const lineNo = index + 1;
    const usedBy = lines.findIndex((other, otherIndex) => {
      if (otherIndex === index || !other.refs.includes(lineNo)) return false;
      const interior = lineRefRanges(other, lines).some((range) => lineNo > range.start && lineNo < range.end);
      return !interior;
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
    selectedIndex = null;
    witnessCursor = 0;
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
    selectedIndex = index;
    witnessCursor = 0;
    setNote("Уровень строки изменён.", "info");
  }

  function addAbove(index) {
    const line = lines[index];
    const depth =
      line.rule === "assumption"
        ? Math.max(0, line.depth - 1)
        : isRangeRule(line.rule)
          ? line.depth + 1
          : line.depth;
    openComposer("add", { at: index, depth });
  }

  function addBelow(index) {
    openComposer("add", { at: index + 1, depth: lines[index].depth });
  }

  function addSubproofBelow(index) {
    openComposer("subproof", { at: index + 1, depth: lines[index].depth + 1 });
  }

  function addSiblingSubproof(index) {
    const assumption = enclosingAssumption(lines, index);
    if (assumption < 0) return;
    const end = subproofEnd(lines, assumption);
    openComposer("subproof", { at: end + 1, depth: lines[assumption].depth });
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
      refsText: lineRefsLabel(line, lines),
      title: line.lemmaTitle,
    });
  }

  function handleAction(action, index) {
    if (action === "above") addAbove(index);
    else if (action === "below") addBelow(index);
    else if (action === "subproof") addSubproofBelow(index);
    else if (action === "edit") openEdit(index);
    else if (action === "close") openClose(index);
    else if (action === "sibling") addSiblingSubproof(index);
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
    selectedIndex = null;
    witnessCursor = 0;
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
    <PresetPicker
      mode="select"
      label="Упражнение"
      className="field proof-exercise"
      selectId="exercise"
      value={String(exerciseIndex)}
      groups={[{
        items: exercises.map((exercise, index) => ({
          id: String(index),
          label: exercise.title + "   ⊢ " + exercise.goal,
        })),
      }]}
      onChoose={(id) => loadExercise(Number(id))}
    />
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
    Проверка поддерживает <b>∧I/E</b>, <b>∨I/E</b>, <b>→I/E</b>, <b>¬I/E</b>, <b>⊥E</b>, <b>↔I/E</b>
    и классическое <b>IP</b> (косвенное доказательство; в названии упражнения сохранено старое RAA).
    Для <b>∨E</b> укажите дизъюнкцию и два диапазона подвыводов, например <b>1, 2-3, 4-5</b>; обе ветви
    должны заканчиваться одной формулой. Для <b>↔I</b> укажите два взаимных подвывода, например <b>2-3, 4-5</b>.
    Нажмите на строку — под доской появится семантическая проверка: для ошибочного шага она строит оценку,
    при которой указанные ссылки истинны, а заключение ложно.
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
        refsText={lineRefsLabel(line, lines)}
        inspected={inspectedIndex === index}
        witness={witnessMarks.get(index) || null}
        onAction={handleAction}
        onDepth={changeDepth}
        onSelect={selectLine}
      />
      {#if composer && composer.mode === "edit" && composer.index === index}
        {@render composerBox()}
      {/if}
    {/each}
    {#if trailingComposer}
      {@render composerBox()}
    {/if}
  </div>
  {#if inspection}
    {@const semantics = inspection.semantics}
    <section class="semantic-panel" id="semantic-panel" aria-label="Семантическая проверка шага">
      <div class="semantic-head">
        <div class="semantic-heading">
          <span class="semantic-kicker">Семантическая проверка</span>
          <b class="semantic-title">Строка {inspection.index + 1}</b>
        </div>
        <div class="semantic-scope" aria-label="Область видимости строки">
          {#if inspection.scope.premises.length}
            <span class="semantic-scope-label">посылки</span>
            {#each inspection.scope.premises as number (number)}
              <span class="semantic-scope-chip">№{number}</span>
            {/each}
          {/if}
          {#if inspection.scope.assumptions.length}
            <span class="semantic-scope-label">допущения</span>
            {#each inspection.scope.assumptions as number (number)}
              {@const assumption = lines[number - 1]}
              <span class="semantic-scope-chip">
                №{number}{#if assumption && assumption.ast} <MathTex tex={toTex(assumption.ast)} />{/if}
              </span>
            {/each}
          {/if}
          {#if !inspection.scope.premises.length && !inspection.scope.assumptions.length}
            <span class="semantic-scope-label">вне подвывода</span>
          {/if}
        </div>
      </div>
      {#if semantics.kind === "countermodels" && witnessInfo}
        <p class="semantic-lead bad">
          Локальный переход не держится: при оценке переменных ниже все указанные ссылки истинны,
          а заключение строки {inspection.index + 1} ложно.
        </p>
        <div class="semantic-grid">
          <div class="semantic-block">
            <div class="semantic-subhead">Оценка переменных</div>
            <div class="semantic-vars">
              {#each semantics.vars as name (name)}
                <span class="semantic-var">
                  <b>{name}</b>
                  <i>{witnessInfo.model.env[name] ? "1" : "0"}</i>
                </span>
              {/each}
              {#if !semantics.vars.length}
                <span class="semantic-muted">переменных нет</span>
              {/if}
            </div>
          </div>
          <div class="semantic-block">
            <div class="semantic-subhead">Значения при этой оценке</div>
            <div class="semantic-table-wrap">
              <table class="semantic-table">
                <thead>
                  <tr>
                    <th>строка</th>
                    <th>формула</th>
                    <th>значение</th>
                  </tr>
                </thead>
                <tbody>
                  {#each witnessInfo.model.citations as entry (entry.number)}
                    <tr class="is-true">
                      <td class="semantic-num">№{entry.number}</td>
                      <td class="semantic-formula"><MathTex tex={toTex(entry.ast)} /></td>
                      <td class="semantic-value">истина</td>
                    </tr>
                  {/each}
                  <tr class="is-false">
                    <td class="semantic-num">№{inspection.index + 1} вывод</td>
                    <td class="semantic-formula">
                      <MathTex tex={toTex(witnessInfo.model.conclusion.ast)} />
                    </td>
                    <td class="semantic-value">ложь</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div class="semantic-foot">
          <div class="semantic-pager">
            {#if witnessInfo.count > 1}
              <button
                type="button"
                class="semantic-page"
                aria-label="Предыдущий контрпример"
                onclick={() => stepWitness(-1)}><span class="ui-arrow-text" aria-hidden="true">←</span></button>
              <span>контрпример {witnessInfo.cursor + 1} из {witnessInfo.count}</span>
              <button
                type="button"
                class="semantic-page"
                aria-label="Следующий контрпример"
                onclick={() => stepWitness(1)}><span class="ui-arrow-text" aria-hidden="true">→</span></button>
            {:else}
              <span>контрпример</span>
            {/if}
            {#if witnessInfo.total > witnessInfo.count}
              <span class="semantic-more">всего {witnessInfo.total} оценок</span>
            {/if}
          </div>
          {#if inspection.status && inspection.status.status !== "ok"}
            <span class="semantic-detail bad">{inspection.status.error || inspection.status.warning}</span>
          {:else}
            <span class="semantic-detail">Правило не гарантирует истину заключения при данных ссылках.</span>
          {/if}
        </div>
      {:else if semantics.kind === "entails"}
        <p class="semantic-lead ok">
          Контрмодели нет: при всех {semantics.checked}
          {pluralRu(semantics.checked, "оценке", "оценках", "оценках")} из указанных строк следует заключение.
        </p>
        {#if inspection.status && inspection.status.status !== "ok"}
          <p class="semantic-detail bad">
            Синтаксическая проверка всё равно не пройдена: {inspection.status.error || inspection.status.warning}
          </p>
        {:else}
          <p class="semantic-detail">
            Ссылки влекут заключение: семантика шага сходится с применением правила.
          </p>
        {/if}
      {:else}
        <p class="semantic-lead muted">
          {#if inspection.line.rule === "premise"}
            Посылка принимается истинной по условию — локального перехода у неё нет.
          {:else if inspection.line.rule === "assumption"}
            Допущение открывает подвывод: его истинность не выводится из предыдущих строк.
          {:else}
            Семантическая проверка недоступна: {semantics.reason || "недостаточно данных."}
          {/if}
        </p>
        {#if inspection.status && inspection.status.status !== "ok"}
          <p class="semantic-detail bad">{inspection.status.error || inspection.status.warning}</p>
        {/if}
      {/if}
    </section>
  {/if}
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

<ChallengeCard
  title="Modus tollens"
  prompt={String.raw`Из посылок $A \to B$ и $\neg B$ по правилу modus tollens выводится формула. Запишите её в поле.`}
  formulas={[String.raw`A \to B`, String.raw`\neg B`]}
  inputLabel="Вывод"
  placeholder="например, ¬A"
  accepted={["¬A", "¬a", "¬ A", "~A", "~a", "!A", "!a", "not A", "not a", "\\neg A", "\\neg a", "\\lnot A", "\\lnot a"]}
  hint={String.raw`Если бы $A$ было истинно, импликация $A \to B$ заставила бы $B$ быть истинным. Сравните это с посылкой $\neg B$.`}
  explanation={String.raw`Если бы $A$ было истинно, то из $A \to B$ следовало бы $B$, что противоречит $\neg B$. Значит, выводится $\neg A$.`}
  applyLabel="Открыть упражнение на стенде"
  onApply={applyChallengeScenario}
/>
