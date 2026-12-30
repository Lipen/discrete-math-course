<script>
  import ChallengeCard from "../shared/ChallengeCard.svelte";
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import {
    binomialCoefficient,
    bruteAvailable,
    decode,
    defaultPresetFor,
    encode,
    erasureDecode,
    fieldBits,
    fieldTex,
    fieldText,
    FIELDS,
    kValuesForField,
    parameters,
    points,
    polynomialTex,
    PRESETS,
    presetById,
    presetsForField,
    receivedFor,
    sameMessage,
    syndrome,
  } from "./model";

  const fieldOptions = [
    { id: "gf8", label: "GF(8)" },
    { id: "gf16", label: "GF(16)" },
  ];
  const kOptionsByField = {
    gf8: kValuesForField("gf8").map((value) => ({ id: String(value), label: String(value) })),
  };
  const methodOptionsFor = (field) => [
    { id: "bw", label: "Берлекамп — Уэлч" },
    ...(bruteAvailable(field) ? [{ id: "brute", label: "Перебор k точек" }] : []),
  ];

  const initial = presetById("book") ?? PRESETS[0];
  let field = $state(initial.field);
  let k = $state(initial.k);
  let message = $state(initial.message.slice());
  let received = $state(receivedFor(initial.message, initial.errors, initial.field));
  let presetId = $state(initial.id);
  let method = $state("bw");
  let erasures = $state([]);

  const fieldInfo = $derived(FIELDS[field]);
  const fieldPresets = $derived(presetsForField(field));
  const kSelectValues = $derived(kValuesForField(field));
  const methodOptions = $derived(methodOptionsFor(field));
  const fieldPoints = $derived(points(field));
  const preset = $derived(presetById(presetId));
  const presetDescription = $derived(
    preset?.description ?? "Своя конфигурация: сообщение, ошибки и метод декодирования.",
  );
  const params = $derived(parameters(k, field));
  const codeword = $derived(encode(message, field));
  const activeMethod = $derived(bruteAvailable(field) ? method : "bw");
  const decoded = $derived(decode(activeMethod, received, k, field));
  const errorPositions = $derived(
    received.map((value, index) => (value !== codeword[index] ? index : -1)).filter((index) => index >= 0),
  );
  const errorCount = $derived(errorPositions.length);
  const syndromeVector = $derived(syndrome(received, k, field));
  const syndromeZero = $derived(syndromeVector.every((value) => value === 0));
  const nonzeroSyndromes = $derived(
    syndromeVector.map((value, index) => (value === 0 ? 0 : index + 1)).filter((row) => row > 0),
  );
  const erasedSet = $derived(new Set(erasures));
  const erasureResult = $derived(erasureDecode(received, k, erasures, field));
  const erasureCount = $derived(erasureResult.e);
  const erasureCapacity = $derived(params.n - params.k);
  const residualErrorBudget = $derived(
    erasureCapacity >= erasureCount ? Math.floor((erasureCapacity - erasureCount) / 2) : null,
  );
  const equal = $derived(decoded.message ? sameMessage(decoded.message, message) : false);
  const withinT = $derived(errorCount <= params.t);
  const verdictKind = $derived(decoded.ok && withinT && equal ? "ok" : "warn");

  function applyPreset(selected) {
    field = selected.field;
    if (!bruteAvailable(selected.field)) method = "bw";
    k = selected.k;
    message = selected.message.slice();
    received = receivedFor(selected.message, selected.errors, selected.field);
    erasures = [];
    presetId = selected.id;
  }

  function setField(value) {
    if (value === field) return;
    applyPreset(defaultPresetFor(value));
  }

  function setK(value) {
    const next = Number(value);
    if (!Number.isInteger(next) || next < 1 || next >= fieldInfo.n) return;
    k = next;
    message = fieldInfo.exp.slice(0, next);
    while (message.length < next) message.push(0);
    received = encode(message, field);
    erasures = [];
    presetId = "custom";
  }

  function applyChallengeScenario() {
    const selected = presetById("one-error");
    if (selected) applyPreset(selected);
  }

  function choosePreset(id) {
    const selected = presetById(id);
    if (!selected) {
      presetId = "custom";
      return;
    }
    applyPreset(selected);
  }

  function setMessageSymbol(index, value) {
    message = message.map((symbol, position) => (position === index ? Number(value) : symbol));
    received = encode(message, field);
    erasures = [];
    presetId = "custom";
  }

  function setReceivedSymbol(index, value) {
    received = received.map((symbol, position) => (position === index ? Number(value) : symbol));
    presetId = "custom";
  }

  function randomMessage() {
    message = Array.from(
      { length: k },
      () => fieldInfo.elements[Math.floor(Math.random() * fieldInfo.elements.length)],
    );
    received = encode(message, field);
    erasures = [];
    presetId = "custom";
  }

  function randomError() {
    const position = Math.floor(Math.random() * received.length);
    const options = fieldInfo.elements.filter((value) => value !== codeword[position]);
    const value = options[Math.floor(Math.random() * options.length)];
    received = received.map((symbol, index) => (index === position ? value : symbol));
    presetId = "custom";
  }

  function randomWithinT() {
    const count = params.t === 0 ? 0 : Math.floor(Math.random() * (params.t + 1));
    const next = codeword.slice();
    const positions = codeword.map((_, index) => index);
    for (let i = positions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [positions[i], positions[j]] = [positions[j], positions[i]];
    }
    for (const position of positions.slice(0, count)) {
      const options = fieldInfo.elements.filter((value) => value !== codeword[position]);
      next[position] = options[Math.floor(Math.random() * options.length)];
    }
    received = next;
    presetId = "custom";
  }

  function clearErrors() {
    received = codeword.slice();
    presetId = "custom";
  }

  function toggleErasure(index) {
    erasures = erasures.includes(index)
      ? erasures.filter((position) => position !== index)
      : [...erasures, index].sort((a, b) => a - b);
    presetId = "custom";
  }

  function eraseErrors() {
    erasures = errorPositions.slice();
    presetId = "custom";
  }

  function clearErasures() {
    erasures = [];
    presetId = "custom";
  }

  function fillErased() {
    if (!erasureResult.ok || !erasureResult.codeword) return;
    const next = received.slice();
    for (const item of erasureResult.restored) next[item.position] = item.value;
    received = next;
    erasures = [];
    presetId = "custom";
  }
</script>

<div class="rs-app">
  <Panel class="rs-controls-panel">
    <div class="controls rs-controls">
      <div class="control-group">
        <span class="control-label">Поле</span>
        <Segmented options={fieldOptions} value={field} onChange={setField} label="Поле" />
      </div>
      <div class="control-group rs-k-control">
        <span class="control-label">k — символов сообщения</span>
        {#if field === "gf8"}
          <Segmented
            options={kOptionsByField.gf8}
            value={String(k)}
            onChange={setK}
            label="Длина сообщения"
          />
        {:else}
          <select
            class="rs-k-select"
            value={String(k)}
            onchange={(event) => setK(event.currentTarget.value)}
            aria-label="Длина сообщения"
          >
            {#each kSelectValues as value}
              <option value={String(value)}>{value}</option>
            {/each}
          </select>
        {/if}
      </div>
      <div class="control-group">
        <span class="control-label">Декодер</span>
        <Segmented
          options={methodOptions}
          value={activeMethod}
          onChange={(value) => (method = value)}
          label="Метод декодирования"
        />
      </div>
      <PresetPicker
        mode="select"
        label="Пресет"
        className="control-group rs-preset-control"
        selectAriaLabel="Пресет"
        value={presetId}
        groups={[{
          items: [
            ...fieldPresets.map((item) => ({ id: item.id, label: item.label })),
            { id: "custom", label: "своя конфигурация" },
          ],
        }]}
        onChoose={choosePreset}
      />
      <div class="btn-row">
        <button type="button" onclick={randomMessage}>Случайное сообщение</button>
        <button type="button" onclick={randomError}>Ошибка</button>
        <button type="button" onclick={randomWithinT} title="Случайное число ошибок от 0 до t">Ошибок ≤ t</button>
        <button type="button" onclick={clearErrors}>Очистить ошибки</button>
      </div>
    </div>
    {#if !bruteAvailable(field)}
      <p class="rs-note rs-brute-note">
        Перебор k точек отключён для {fieldInfo.label} (n = {fieldInfo.n}): при k = {k} это C({fieldInfo.n}, {k}) =
        {binomialCoefficient(fieldInfo.n, k)} сочетаний, а перебор оставлен только для короткого RS(7,k) над GF(8).
        Используйте Берлекампа — Уэлча.
      </p>
    {/if}
    <p class="rs-preset-desc">{presetDescription}</p>
    <div class="rs-params">
      <div class="rs-metric"><span>n</span><b>{params.n}</b><small>{fieldInfo.label}, длина</small></div>
      <div class="rs-metric"><span>k</span><b>{params.k}</b><small>символов</small></div>
      <div class="rs-metric"><span>d</span><b>{params.d}</b><small>расстояние</small></div>
      <div class="rs-metric"><span>t</span><b>{params.t}</b><small>исправление</small></div>
      <div class="rs-metric"><span>R</span><b>{params.rate.toFixed(2)}</b><small>скорость</small></div>
      <div class="rs-metric"><span>err</span><b class:is-bad={!withinT}>{errorCount}</b><small>в канале</small></div>
    </div>
  </Panel>

  <div class="rs-main">
    <Panel class="rs-message-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Сообщение</div>
          <h2>Многочлен m(x)</h2>
        </div>
      </div>
      <div class="rs-coeffs">
        {#each message as value, index}
          <label class="rs-coeff">
            <span><Formula tex={`m_${index}`} /></span>
            <select
              value={String(value)}
              aria-label={`m_${index}`}
              onchange={(event) => setMessageSymbol(index, event.currentTarget.value)}
            >
              {#each fieldInfo.elements as element}
                <option value={String(element)}>{fieldText(element, field)}</option>
              {/each}
            </select>
          </label>
        {/each}
      </div>
      <div class="rs-formula"><Formula tex={polynomialTex(message, "m", "x", field)} /></div>
      <p class="rs-note">
        Коэффициенты <Formula tex={`m_0, \\dots, m_{${k - 1}}`} /> — элементы {fieldInfo.label}. Кодовое слово — значения <Formula tex="m(x)" /> в
        <Formula tex={`\\alpha^0, \\dots, \\alpha^{${fieldInfo.n - 1}}`} />.
      </p>
    </Panel>

    <Panel class="rs-channel-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Канал</div>
          <h2>Слово c и принятое r</h2>
        </div>
        <div class="rs-legends">
          <span class="rs-legend"><i></i> ошибка символа</span>
          <span class="rs-legend rs-legend-erased"><i></i> стёрто</span>
        </div>
      </div>
      <div class="rs-slots" class:is-dense={fieldInfo.n > 7}>
        {#each codeword as transmitted, index}
          {@const current = received[index]}
          {@const bad = current !== transmitted}
          {@const erased = erasedSet.has(index)}
          <div class="rs-slot" class:is-error={bad} class:is-erased={erased}>
            <span class="rs-point"><Formula tex={`x_${index} = ${fieldTex(fieldPoints[index], field)}`} /></span>
            <div class="rs-line">
              <span>c</span>
              <span class="rs-symbol"><Formula tex={fieldTex(transmitted, field)} /></span>
            </div>
            <label class="rs-line rs-received">
              <span>r</span>
              <select
                value={String(current)}
                aria-label={`r_${index}`}
                onchange={(event) => setReceivedSymbol(index, event.currentTarget.value)}
              >
                {#each fieldInfo.elements as element}
                  <option value={String(element)}>{fieldText(element, field)}</option>
                {/each}
              </select>
            </label>
            <button
              type="button"
              class="rs-erase-toggle"
              class:active={erased}
              aria-pressed={erased}
              aria-label={`${erased ? "Вернуть" : "Стереть"} позицию ${index}`}
              onclick={() => toggleErasure(index)}
            >
              {erased ? "стёрто" : "стереть"}
            </button>
          </div>
        {/each}
      </div>
      <p class="rs-note">
        Ошибка — позиция, где принятый символ <Formula tex="r_i" /> отличается от переданного <Formula tex="c_i" />; один искажённый символ может скрывать
        несколько бит. Кнопка «стереть» отмечает позицию как известную потерю: её значение не участвует в
        восстановлении стираний.
      </p>
    </Panel>
  </div>

  <Panel class="rs-syndrome-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Синдромы</div>
        <h2>Проверки H rᵀ</h2>
      </div>
      <span class="rs-legend">{syndromeVector.length} проверок: n − k = {erasureCapacity}</span>
    </div>
    {#if erasureCapacity === 0}
      <p class="rs-note">
        При k = n избыточности нет: n − k = 0 проверок, синдром пуст, и любое слово длины n является кодовым.
      </p>
    {:else}
      <div class="rs-formula">
        <Formula
          tex={`S_j = \\sum_{i=0}^{${fieldInfo.n - 1}} r_i \\alpha^{ij}, \\quad j = 1, \\dots, ${erasureCapacity}`}
        />
      </div>
      <div class="rs-syndrome-grid">
        {#each syndromeVector as value, index}
          <div class="rs-syndrome" class:is-zero={value === 0}>
            <span><Formula tex={`S_${index + 1}`} /></span>
            <b><Formula tex={fieldTex(value, field)} /></b>
          </div>
        {/each}
      </div>
      <p class="rs-note">
        Проверочная матрица: <Formula tex={"H(j,i) = \\alpha^{ij}"} />, строки <Formula tex={"j = 1, \\dots, n-k"} />. Для кодового слова <Formula tex="c" /> все <Formula tex="S_j = 0" />; для ошибки
        <Formula tex="e = r - c" /> выполняется <Formula tex="S_j(r) = S_j(e)" />, поэтому ненулевой синдром — свидетель ошибки, а одна ошибка <Formula tex={"\\delta"} /> в позиции <Formula tex="i" />
        даёт <Formula tex={"S_j = \\delta \\alpha^{ij}"} />.
      </p>
      <div class={`rs-syndrome-verdict ${syndromeZero ? "ok" : "warn"}`} role="status">
        {#if syndromeZero}
          Все <Formula tex="S_j = 0" />: принятое слово лежит в коде RS({fieldInfo.n}, {k}).
        {:else}
          Ненулевые компоненты: {#each nonzeroSyndromes as row, index}{#if index > 0}, {/if}<Formula tex={`S_${row}`} />{/each}. Слово не является кодовым.
        {/if}
      </div>
    {/if}
  </Panel>

  <Panel class="rs-decode-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Декодер</div>
        <h2>Восстановление по избыточности</h2>
      </div>
    </div>
    <div class="rs-result-grid">
      <div class="rs-result-card">
        <span>Восстановленное сообщение</span>
        {#if decoded.ok && decoded.message}
          <Formula tex={polynomialTex(decoded.message, "m", "x", field)} />
        {:else}
          <b>не восстановлено</b>
        {/if}
      </div>
      <div class="rs-result-card">
        <span>Ошибки</span>
        <b>{errorCount} / t = {params.t}</b>
        <small>{errorPositions.length ? `позиции: ${errorPositions.join(", ")}` : "ошибок нет"}</small>
      </div>
      <div class="rs-result-card">
        <span>Метод</span>
        <b>{activeMethod === "bw" ? "Берлекамп — Уэлч" : "Перебор k точек"}</b>
        <small>
          {activeMethod === "bw"
            ? `Q степени < ${k + params.t}`
            : `сочетаний: ${decoded.combinations ?? "—"}`}
        </small>
      </div>
    </div>
    {#if activeMethod === "bw" && errorCount > 0 && errorCount < params.t}
      <p class="rs-note">
        Ошибок {errorCount} меньше t = {params.t}: система Берлекампа — Уэлча недоопределена, поэтому локатор E(x)
        определён неоднозначно. Позиции ошибок по кодовому слову: {errorPositions.map((position) => `i=${position}`).join(", ")}.
      </p>
    {/if}
    {#if decoded.locator && (errorCount >= params.t || !decoded.ok)}
      <div class="rs-formula"><Formula tex={polynomialTex(decoded.locator, "E", "x", field)} /></div>
      <p class="rs-note">
        Корни локатора <Formula tex="E(x)" /> среди <Formula tex={"\\alpha^i"} />:
        {decoded.roots.length ? decoded.roots.map((position) => `i=${position}`).join(", ") : "нет"}.
      </p>
    {/if}
    {#if decoded.Q && (errorCount >= params.t || !decoded.ok)}
      <details class="rs-details">
        <summary>Многочлен Q(x) из системы Берлекампа — Уэлча</summary>
        <div class="rs-formula"><Formula tex={polynomialTex(decoded.Q, "Q", "x", field)} /></div>
      </details>
    {/if}
    <div class={`rs-verdict ${verdictKind}`} role="status">
      {#if decoded.ok && withinT && equal}
        Ошибки {errorCount} ≤ t = {params.t}: декодер восстановил исходное сообщение.
      {:else if decoded.ok && !equal}
        Ошибок {errorCount}; декодер вернул другой многочлен: ошибки вне гарантии t = {params.t}.
      {:else if !withinT}
        Ошибок {errorCount} > t = {params.t}: код не гарантирует исправление.
      {:else}
        {decoded.reason}
      {/if}
    </div>
  </Panel>

  <Panel class="rs-erasure-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Стирания</div>
        <h2>Восстановление известных потерь</h2>
      </div>
      <div class="btn-row">
        <button type="button" onclick={eraseErrors} disabled={errorCount === 0}>Стереть ошибки</button>
        <button type="button" onclick={clearErasures} disabled={erasureCount === 0}>Очистить стирания</button>
        <button type="button" onclick={fillErased} disabled={!erasureResult.ok || erasureCount === 0}>
          Заполнить стёртые
        </button>
      </div>
    </div>
    <div class="rs-params">
      <div class="rs-metric">
        <span>e</span>
        <b class:is-bad={erasureCount > erasureCapacity}>{erasureCount}</b>
        <small>стёртых позиций</small>
      </div>
      <div class="rs-metric">
        <span>n − k</span>
        <b>{erasureCapacity}</b>
        <small>стираний максимум</small>
      </div>
      <div class="rs-metric">
        <span>t</span>
        <b>{params.t}</b>
        <small>ошибок при e = 0</small>
      </div>
      <div class="rs-metric">
        <span>запас t</span>
        <b class:is-bad={residualErrorBudget === null}>{residualErrorBudget ?? "—"}</b>
        <small>из 2t + e ≤ n − k</small>
      </div>
    </div>
    <div class="rs-formula rs-erasure-budget">
      <Formula
        tex={`2t + e \\le n - k = ${erasureCapacity}, \\qquad t = \\left\\lfloor \\frac{n - k}{2} \\right\\rfloor = ${params.t}`}
      />
    </div>
    <p class="rs-note">
      Отметьте кнопкой «стереть» известные потерянные позиции. При e ≤ n − k оставшихся n − e ≥ k значений
      достаточно: интерполяция по любым k из них восстанавливает m(x), после чего проверяются все оставшиеся позиции.
      Неизвестные ошибки среди непомеченных позиций эта панель не исправляет.
      {#if residualErrorBudget === null}
        Сейчас e = {erasureCount} &gt; n − k = {erasureCapacity}: даже чистых стираний слишком много, восстановление
        невозможно.
      {:else}
        Сейчас e = {erasureCount}; теоретический запас 2t + e ≤ n − k допускает ещё t = {residualErrorBudget} неизвестных
        ошибок, но эта панель исправляет только известные стирания без неизвестных ошибок.
      {/if}
    </p>
    <div class="rs-result-grid">
      <div class="rs-result-card">
        <span>Восстановленное сообщение</span>
        {#if erasureResult.ok && erasureResult.message}
          <Formula tex={polynomialTex(erasureResult.message, "m", "x", field)} />
        {:else}
          <b>не восстановлено</b>
        {/if}
      </div>
      <div class="rs-result-card">
        <span>Стёртые позиции</span>
        <b>{erasureCount} / {erasureCapacity}</b>
        <small>{erasureCount ? `позиции: ${erasures.join(", ")}` : "стираний нет"}</small>
      </div>
      <div class="rs-result-card">
        <span>Восстановленные значения</span>
        {#if erasureResult.ok && erasureResult.restored.length > 0}
          <div class="rs-restored-list">
            {#each erasureResult.restored as item}
              <span><Formula tex={`c_${item.position} = ${fieldTex(item.value, field)}`} /></span>
            {/each}
          </div>
        {:else}
          <b>—</b>
        {/if}
      </div>
    </div>
    <div class={`rs-erasure-verdict ${erasureResult.ok ? "ok" : "warn"}`} role="status">
      {#if erasureResult.ok}
        {erasureResult.reason}
      {:else}
        Не восстановлено: {erasureResult.reason}
      {/if}
    </div>
  </Panel>

  <ChallengeCard
    title="Найдите значение ошибки"
    prompt={"В коде RS(7,3,5) над GF(8) сообщение ниже закодировано значениями в точках $1, \\alpha, \\dots, \\alpha^6$. Принятое слово отличается от кодового ровно в одной позиции. Найдите значение ошибки e в этой позиции."}
    formulas={[
      "m(x) = 1 + \\alpha x + \\alpha^2 x^2",
      "r = (\\alpha^5, \\alpha^3, 0, \\alpha^6, \\alpha^6, \\alpha^3, 1)",
    ]}
    inputLabel="Значение ошибки"
    placeholder="например, α^3"
    accepted={["α^5", "α⁵", "α5", "7", "alpha^5", "\\alpha^5"]}
    hint={"Сравните принятое слово с ближайшим кодовым: ошибка — разность $e = r_i + c_i$ в GF(8)."}
    explanation={"Кодовое слово для $m(x)=1+\\alpha x+\\alpha^2x^2$ равно $(\\alpha^5, \\alpha^3, \\alpha^5, \\alpha^6, \\alpha^6, \\alpha^3, 1)$. В позиции $x=\\alpha^2$ значение $\\alpha^5$ заменено на 0, поэтому $e = 0 + \\alpha^5 = \\alpha^5$."}
    applyLabel="Показать ошибку на стенде"
    onApply={applyChallengeScenario}
    help={{
      title: "Как найти ошибку",
      summary: "Слово RS задаётся значениями многочлена; одна испорченная точка отличается от ближайшего кодового слова ровно в одном символе.",
      details: [
        "Сравните принятое слово с кодовым для m(x) = 1 + αx + α²x².",
        "В GF(8) сложение совпадает с XOR; искомое значение e = r_i + c_i.",
        "Кнопка на стенде откроет пресет RS(7,3,5) с одной ошибкой и покажет синдромы и декодирование.",
      ],
    }}
  />

  <Panel class="rs-field-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Поле</div>
        <h2 aria-label={fieldInfo.title}><Formula tex={fieldInfo.titleTex} /></h2>
      </div>
    </div>
    <p class="rs-note">{fieldInfo.note}</p>
    <div class="rs-field-table-wrap">
      <table class="rs-field-table">
        <thead>
          <tr><th>e</th><th><Formula tex={"\\alpha^e"} /></th><th>биты</th><th>элемент</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>—</td>
            <td><Formula tex="0" /></td>
            <td class="mono">{fieldBits(0, field)}</td>
            <td>0</td>
          </tr>
          {#each fieldInfo.exp as element}
            <tr>
              <td>{fieldInfo.log[element]}</td>
              <td><Formula tex={`\\alpha^{${fieldInfo.log[element]}}`} /></td>
              <td class="mono">{fieldBits(element, field)}</td>
              <td><Formula tex={fieldTex(element, field)} /></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </Panel>
</div>
