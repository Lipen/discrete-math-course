<script>
  import Controls from "./Controls.svelte";
  import Formula from "./Formula.svelte";
  import KMap from "./KMap.svelte";
  import SolutionSwitch from "./SolutionSwitch.svelte";
  import TermFormula from "./TermFormula.svelte";

  let { state, result, actions } = $props();
  const activePrime = $derived(result.primes[state.activePrime] ?? null);
  const highlight = $derived(activePrime?.covers ?? []);
</script>

<section class="variant live-theory">
  <article>
    <div class="eyebrow">Живая теория</div>
    <h2>Минимизация ДНФ</h2>
    <p class="lead">
      Карта Карно раскладывает булев куб <Formula tex={"\\{0,1\\}^n"} /> на плоскость так,
      что соседние клетки отличаются одной переменной. Это превращает поиск короткой формулы
      в геометрическое покрытие единиц.
    </p>

    <h3>Соседство и склейка</h3>
    <p>
      Две клетки с общим ребром различаются ровно одним битом. Если обе равны <Formula tex="1" />,
      соответствующие произведения склеиваются: <Formula tex={"x_1 \\neg x_2 \\lor x_1 x_2 = x_1"} />.
      Поэтому клетки раскрашены кодом Грея: коды соседних строк и столбцов отличаются одним битом.
    </p>

    <div class="live-figure panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Живой пример</div>
          <h3>{result.primes.length ? "Выберите импликанту" : "Функция тождественно равна нулю"}</h3>
        </div>
        <Controls {state} {actions} />
      </div>
      <KMap
        model={state}
        primes={result.primes}
        selected={result.selected}
        activePrime={state.activePrime}
        {highlight}
        onCell={(minterm, shift) => actions.toggleCell(minterm, shift)}
        onLayer={actions.setLayer}
      />
    </div>

    <h3>Импликанты и покрытие</h3>
    <p>
      Импликанта — произведение переменных, которое не обращается в <Formula tex="0" /> ни на одной
      единице и ни на одном <Formula tex="X" />. Простая импликанта — максимальная: её нельзя
      расширить, освободив ещё одну переменную.
    </p>
    <p>
      Минимизация ДНФ — это выбор набора простых импликант, покрывающих все единицы.
      Существенная импликанта покрывает единицу, у которой нет другой простой импликанты;
      остальные выбираются точным покрытием. В общем случае задача NP-трудна, но для четырёх
      переменных точный минимум находится перебором простых импликант.
    </p>

    <div class="formula-card panel">
      <div class="eyebrow">Текущая формула</div>
      <TermFormula result={result} activePrime={state.activePrime} onSelect={actions.selectPrime} onClear={actions.clearPrime} />
      <SolutionSwitch {result} onSelect={actions.setSolution} />
      {#if result.greedyFormula !== result.formula}
        <p class="note">
          Жадное покрытие даёт <Formula tex={result.greedyFormula} />; {result.exact ? "точное" : "найденное"} — <Formula tex={result.formula} />.
        </p>
      {/if}
    </div>

    {#if state.form === "cnf"}
      <p class="note">Для КНФ группируются нули, а клауза — дополнение импликанты; карта и рамки показывают покрытие нулей.</p>
    {/if}

    <h3>Границы карты</h3>
    <p>
      Карта <Formula tex="n" /> переменных содержит <Formula tex="2^n" /> клеток. При <Formula tex={"n \\le 4"} />
      она помещается на плоскости; на пяти переменных нужны две карты или тор, и соседство
      становится трёхмерным. На практике для больших функций используют точные покрытия,
      эвристики и SAT.
    </p>
  </article>
</section>
