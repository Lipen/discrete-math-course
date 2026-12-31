<script>
  import Formula from "../shared/Formula.svelte";
  import MathText from "../shared/MathText.svelte";
  import Panel from "../shared/Panel.svelte";
  import { LANGUAGE_CARDS, LANGUAGE_KIND_LABELS } from "./model";

  const KINDS = ["decidable", "recognizable", "not-recognizable"];

  let answers = $state({});
  let checked = $state(false);

  const score = $derived(LANGUAGE_CARDS.filter((card) => answers[card.id] === card.answer).length);
  const answered = $derived(LANGUAGE_CARDS.filter((card) => Boolean(answers[card.id])).length);
  const unanswered = $derived(LANGUAGE_CARDS.length - answered);

  function choose(cardId, kind) {
    answers = { ...answers, [cardId]: kind };
  }

  function check() {
    checked = true;
  }

  function reset() {
    answers = {};
    checked = false;
  }
</script>

<div class="theory-tab theory-decidable">
  <Panel class="lang-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Классификация</div>
        <h2>Разрешимо, распознаваемо или нет?</h2>
      </div>
      <span class={`lang-score${checked && score === LANGUAGE_CARDS.length ? " is-perfect" : ""}`}>
        {#if checked}
          верно {score} из {LANGUAGE_CARDS.length}{#if unanswered} · без ответа {unanswered}{/if}
        {:else}
          отвечено {answered} из {LANGUAGE_CARDS.length}
        {/if}
      </span>
    </div>
    <p class="theory-note">Распознаваемый язык допускает полурешение: программа останавливается с «да» на словах языка и может работать бесконечно на остальных. Разрешимый обязан остановиться на каждом входе. Расставьте категории и проверьте себя.</p>
    <div class="lang-grid">
      {#each LANGUAGE_CARDS as card}
        {@const picked = answers[card.id]}
        {@const correct = checked && picked !== undefined && picked === card.answer}
        {@const wrong = checked && picked !== undefined && picked !== card.answer}
        <article class={`lang-card${correct ? " is-correct" : ""}${wrong ? " is-wrong" : ""}${checked && !picked ? " is-unanswered" : ""}`}>
          <div class="lang-card-head">
            <h3><MathText text={card.title} /></h3>
            {#if checked && picked}
              <span class={`lang-verdict ${correct ? "is-ok" : "is-bad"}`}>{correct ? "верно" : "неверно"}</span>
            {:else if checked}
              <span class="lang-verdict">без ответа</span>
            {/if}
          </div>
          <p class="lang-desc"><MathText text={card.description} /></p>
          <div class="lang-choices" role="group" aria-label={`Категория для ${card.label}`}>
            {#each KINDS as kind}
              <button
                type="button"
                class={`lang-choice${picked === kind ? " is-picked" : ""}`}
                aria-pressed={picked === kind}
                onclick={() => choose(card.id, kind)}
              >
                {LANGUAGE_KIND_LABELS[kind]}
              </button>
            {/each}
          </div>
          {#if checked && picked}
            <div class={`lang-why ${correct ? "is-ok" : "is-bad"}`}>
              <MathText text={correct ? card.why : `Правильно: ${LANGUAGE_KIND_LABELS[card.answer]}. ${card.why}`} />
            </div>
          {/if}
        </article>
      {/each}
    </div>
    <div class="lang-actions">
      <button type="button" class="lang-check" onclick={check} disabled={answered === 0}>Проверить</button>
      <button type="button" onclick={reset} disabled={answered === 0 && !checked}>Сброс</button>
      <span class="theory-note">Отвечено {answered} из {LANGUAGE_CARDS.length}.</span>
    </div>
  </Panel>

  <Panel class="theory-diagonal-panel">
    <h2>Почему HALT неразрешима?</h2>
    <p class="theory-note">Пусть гипотетический решатель <Formula tex="H" /> по программе <Formula tex="M" /> и входу <Formula tex="w" /> отвечает «остановится» или «зациклится». Построим машину <Formula tex="D" />, которая на своём коде <Formula tex="\langle M\rangle" /> спрашивает <Formula tex="H" /> о паре <Formula tex="(\langle M\rangle,\langle M\rangle)" /> и делает наоборот.</p>
    <div class="theory-formula-block"><Formula tex={"D(\\langle M\\rangle) = \\begin{cases}\\text{зациклиться}, & H(\\langle M\\rangle,\\langle M\\rangle)=\\text{да},\\\\ \\text{остановиться}, & H(\\langle M\\rangle,\\langle M\\rangle)=\\text{нет}.\\end{cases}"} display /></div>
    <p class="theory-note">Тогда <Formula tex="D(\langle D\rangle)" /> останавливается ровно тогда, когда не останавливается - противоречие. Значит, универсального решателя останова нет. Вкладка «Машина Тьюринга» показывает лишь конечное наблюдение: лимит шагов не отличает долгий останов от бесконечного цикла.</p>
  </Panel>
</div>
