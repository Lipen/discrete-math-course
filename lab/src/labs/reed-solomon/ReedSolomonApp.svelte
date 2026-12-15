<script>
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import Segmented from "../shared/Segmented.svelte";
  import {
    decode,
    ELEMENTS,
    EXP,
    encode,
    fieldBits,
    fieldTex,
    fieldText,
    LOG,
    parameters,
    polynomialTex,
    PRESETS,
    presetById,
    receivedFor,
    sameMessage,
  } from "./model";

  const initial = presetById("book") ?? PRESETS[0];
  let k = $state(initial.k);
  let message = $state(initial.message.slice());
  let received = $state(receivedFor(initial.message, initial.errors));
  let presetId = $state(initial.id);
  let method = $state("bw");

  const kOptions = [2, 3, 4, 5, 6].map((value) => ({ id: String(value), label: String(value) }));
  const methodOptions = [
    { id: "bw", label: "Берлекамп — Уэлч" },
    { id: "brute", label: "Перебор k точек" },
  ];

  const preset = $derived(presetById(presetId));
  const presetDescription = $derived(
    preset?.description ?? "Своя конфигурация: сообщение, ошибки и метод декодирования.",
  );
  const params = $derived(parameters(k));
  const codeword = $derived(encode(message));
  const decoded = $derived(decode(method, received, k));
  const errorPositions = $derived(received.map((value, index) => (value !== codeword[index] ? index : -1)).filter((index) => index >= 0));
  const errorCount = $derived(errorPositions.length);
  const equal = $derived(decoded.message ? sameMessage(decoded.message, message) : false);
  const withinT = $derived(errorCount <= params.t);
  const verdictKind = $derived(decoded.ok && withinT && equal ? "ok" : "warn");

  function setK(value) {
    const next = Number(value);
    k = next;
    message = [1, 2, 4, 3, 6, 7].slice(0, next);
    received = encode(message);
    presetId = "custom";
  }

  function choosePreset(id) {
    const selected = presetById(id);
    if (!selected) {
      presetId = "custom";
      return;
    }
    k = selected.k;
    message = selected.message.slice();
    received = receivedFor(selected.message, selected.errors);
    presetId = id;
  }

  function setMessageSymbol(index, value) {
    message = message.map((symbol, position) => (position === index ? Number(value) : symbol));
    received = encode(message);
    presetId = "custom";
  }

  function setReceivedSymbol(index, value) {
    received = received.map((symbol, position) => (position === index ? Number(value) : symbol));
    presetId = "custom";
  }

  function randomMessage() {
    message = Array.from({ length: k }, () => ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)]);
    received = encode(message);
    presetId = "custom";
  }

  function randomError() {
    const position = Math.floor(Math.random() * received.length);
    const options = ELEMENTS.filter((value) => value !== codeword[position]);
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
      const options = ELEMENTS.filter((value) => value !== codeword[position]);
      next[position] = options[Math.floor(Math.random() * options.length)];
    }
    received = next;
    presetId = "custom";
  }

  function clearErrors() {
    received = codeword.slice();
    presetId = "custom";
  }
</script>

<div class="rs-app">
  <Panel class="rs-controls-panel">
    <div class="controls rs-controls">
      <div class="control-group">
        <span class="control-label">k — символов сообщения</span>
        <Segmented options={kOptions} value={String(k)} onChange={setK} label="Длина сообщения" />
      </div>
      <div class="control-group">
        <span class="control-label">Декодер</span>
        <Segmented options={methodOptions} value={method} onChange={(value) => (method = value)} label="Метод декодирования" />
      </div>
      <div class="control-group rs-preset-control">
        <span class="control-label">Пресет</span>
        <select value={presetId} onchange={(event) => choosePreset(event.currentTarget.value)} aria-label="Пресет">
          {#each PRESETS as item}
            <option value={item.id}>{item.label}</option>
          {/each}
          <option value="custom">своя конфигурация</option>
        </select>
      </div>
      <div class="btn-row">
        <button type="button" onclick={randomMessage}>Случайное сообщение</button>
        <button type="button" onclick={randomError}>Ошибка</button>
        <button type="button" onclick={randomWithinT} title="Случайное число ошибок от 0 до t">Ошибок ≤ t</button>
        <button type="button" onclick={clearErrors}>Очистить ошибки</button>
      </div>
    </div>
    <p class="rs-preset-desc">{presetDescription}</p>
    <div class="rs-params">
      <div class="rs-metric"><span>n</span><b>{params.n}</b><small>GF(8), длина</small></div>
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
              {#each ELEMENTS as element}
                <option value={String(element)}>{fieldText(element)}</option>
              {/each}
            </select>
          </label>
        {/each}
      </div>
      <div class="rs-formula"><Formula tex={polynomialTex(message, "m")} /></div>
      <p class="rs-note">Коэффициенты m_0, ..., m_{k-1} — элементы GF(8). Кодовое слово — значения m(x) в α^0, ..., α^6.</p>
    </Panel>

    <Panel class="rs-channel-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Канал</div>
          <h2>Слово c и принятое r</h2>
        </div>
        <span class="rs-legend"><i></i> ошибка символа</span>
      </div>
      <div class="rs-slots">
        {#each codeword as transmitted, index}
          {@const current = received[index]}
          {@const bad = current !== transmitted}
          <div class="rs-slot" class:is-error={bad}>
            <span class="rs-point"><Formula tex={`x_${index} = ${fieldTex(EXP[index])}`} /></span>
            <div class="rs-line"><span>c</span><span class="rs-symbol"><Formula tex={fieldTex(transmitted)} /></span></div>
            <label class="rs-line rs-received">
              <span>r</span>
              <select
                value={String(current)}
                aria-label={`r_${index}`}
                onchange={(event) => setReceivedSymbol(index, event.currentTarget.value)}
              >
                {#each ELEMENTS as element}
                  <option value={String(element)}>{fieldText(element)}</option>
                {/each}
              </select>
            </label>
          </div>
        {/each}
      </div>
      <p class="rs-note">Ошибка — позиция, где принятый символ r_i отличается от переданного c_i; один искажённый символ может скрывать несколько бит.</p>
    </Panel>
  </div>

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
          <Formula tex={polynomialTex(decoded.message, "m")} />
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
        <b>{method === "bw" ? "Берлекамп — Уэлч" : "Перебор k точек"}</b>
        <small>{method === "bw" ? `Q степени < ${k + params.t}` : `сочетаний: ${decoded.combinations ?? "—"}`}</small>
      </div>
    </div>
    {#if decoded.locator}
      <div class="rs-formula"><Formula tex={polynomialTex(decoded.locator, "E")} /></div>
      <p class="rs-note">Корни локатора E(x) среди α^i: {decoded.roots.length ? decoded.roots.map((position) => `i=${position}`).join(", ") : "нет"}.</p>
    {/if}
    {#if decoded.Q}
      <details class="rs-details">
        <summary>Многочлен Q(x) из системы Берлекампа — Уэлча</summary>
        <div class="rs-formula"><Formula tex={polynomialTex(decoded.Q, "Q")} /></div>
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

  <Panel class="rs-field-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Поле</div>
        <h2>GF(8) = GF(2)[α] / (α³ + α + 1)</h2>
      </div>
    </div>
    <p class="rs-note">α³ = α + 1, α⁷ = 1. Каждый элемент — три бита; сложение — XOR, умножение — сложение показателей α.</p>
    <div class="rs-field-table-wrap">
      <table class="rs-field-table">
        <thead>
          <tr><th>e</th><th>α^e</th><th>биты</th><th>элемент</th></tr>
        </thead>
        <tbody>
          <tr><td>—</td><td><Formula tex="0" /></td><td>000</td><td>0</td></tr>
          {#each [1, 2, 4, 3, 6, 7, 5] as element}
            <tr>
              <td>{LOG[element]}</td>
              <td>α^{LOG[element]}</td>
              <td class="mono">{fieldBits(element)}</td>
              <td><Formula tex={fieldTex(element)} /></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </Panel>
</div>
