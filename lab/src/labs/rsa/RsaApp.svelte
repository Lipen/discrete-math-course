<script>
  import Formula from "../shared/Formula.svelte";
  import Panel from "../shared/Panel.svelte";
  import PresetPicker from "../shared/PresetPicker.svelte";
  import Tabs from "../shared/Tabs.svelte";
  import { initialTab } from "../shared/tabs";
  import {
    bitLength,
    clampBig,
    commonModulus,
    crtDecrypt,
    crtResidue,
    decrypt,
    DH_PRESETS,
    dhExchange,
    dhMitm,
    dhNaiveLog,
    dhPohligHellman,
    dhPresetById,
    encrypt,
    EXPONENTS,
    FACTOR_TRIAL_LIMIT,
    factorize,
    gcd,
    GENERATOR_BITS,
    generateKeyPair,
    malleability,
    modPow,
    modPowTrace,
    parseInput,
    PRIMES,
    PRESETS,
    presetById,
    randomBelow,
    rsaKeys,
    signatureOf,
    validateDhParams,
  } from "./model";

  const initial = presetById("book") ?? PRESETS[0];
  const initialDh = dhPresetById("book") ?? DH_PRESETS[0];

  let activeTab = $state(initialTab(["rsa", "dh"], "rsa"));
  const labTabs = [
    { id: "rsa", label: "RSA" },
    { id: "dh", label: "Диффи — Хеллман" },
  ];
  let p = $state(initial.p);
  let q = $state(initial.q);
  let e = $state(initial.e);
  let message = $state(initial.message);
  let presetId = $state("book");
  let r = $state(7n);
  let commonM = $state(42n);

  let pText = $state(initial.p.toString());
  let qText = $state(initial.q.toString());
  let eText = $state(initial.e.toString());
  let messageText = $state(initial.message.toString());
  let rText = $state("7");
  let commonMText = $state("42");

  let primeBits = $state(32);
  let genBits = $state(0);
  let genAttempts = $state(0);
  let genError = $state("");

  let dhPresetId = $state("book");
  let dhPText = $state(initialDh.p.toString());
  let dhGText = $state(initialDh.g.toString());
  let dhAText = $state(initialDh.a.toString());
  let dhBText = $state(initialDh.b.toString());
  let dhXText = $state(initialDh.x.toString());
  let dhYText = $state(initialDh.y.toString());
  let dhHText = $state(modPow(initialDh.g, initialDh.a, initialDh.p).toString());

  const n = $derived(p * q);
  const phi = $derived((p - 1n) * (q - 1n));
  const keys = $derived(rsaKeys(p, q, e));
  const d = $derived(keys.d ?? 0n);
  const messageValue = $derived.by(() => {
    const parsed = parseInput(messageText);
    return clampBig(parsed === null ? message : parsed, n);
  });
  const rValue = $derived.by(() => {
    const parsed = parseInput(rText);
    return clampBig(parsed === null ? r : parsed, n);
  });
  const commonMValue = $derived.by(() => {
    const parsed = parseInput(commonMText);
    return clampBig(parsed === null ? commonM : parsed, n);
  });
  const cipher = $derived(keys.ok && keys.d !== null ? encrypt(messageValue, keys.e, keys.n) : null);
  const decrypted = $derived(cipher !== null && keys.d !== null ? decrypt(cipher, keys.d, keys.n) : null);
  const signature = $derived(keys.ok && keys.d !== null ? signatureOf(messageValue, keys.e, keys.d, keys.n) : null);
  const pow = $derived(cipher !== null && keys.d !== null ? modPowTrace(cipher, keys.d, n) : null);
  const crt = $derived(cipher !== null && keys.d !== null ? crtDecrypt(cipher, keys.d, p, q) : null);
  const mal = $derived(keys.ok && keys.d !== null ? malleability(n, e, d, messageValue, rValue) : null);
  const common = $derived(commonModulus(n, 17n, 7n, commonMValue));
  const factor = $derived(factorize(n));
  const messageEuler = $derived(keys.ok && keys.d !== null ? modPow(messageValue, e * keys.d, n) : null);
  const pResidue = $derived(cipher !== null && keys.d !== null ? crtResidue(cipher, keys.d, p) : null);
  const qResidue = $derived(cipher !== null && keys.d !== null ? crtResidue(cipher, keys.d, q) : null);
  const factorRecovered = $derived.by(() => {
    if (!factor.complete || factor.factors.length !== 2) return null;
    const [first, second] = factor.factors;
    if (first === second || first * second !== n) return null;
    const recovered = rsaKeys(first, second, e);
    return recovered.ok ? recovered.d : null;
  });
  const inputError = $derived.by(() => {
    const pValue = parseInput(pText);
    if (pValue === null) return "Поле p: нужно целое неотрицательное число.";
    if (pValue < 2n) return "Поле p: простое p должно быть больше 1.";
    const qValue = parseInput(qText);
    if (qValue === null) return "Поле q: нужно целое неотрицательное число.";
    if (qValue < 2n) return "Поле q: простое q должно быть больше 1.";
    if (parseInput(eText) === null) return "Поле e: нужно целое неотрицательное число.";
    if (parseInput(messageText) === null) return "Поле m: нужно целое неотрицательное число.";
    if (parseInput(rText) === null) return "Поле r: нужно целое неотрицательное число.";
    if (parseInput(commonMText) === null) return "Поле m для общей атаки: нужно целое неотрицательное число.";
    return "";
  });

  const dhP = $derived(parseInput(dhPText));
  const dhG = $derived(parseInput(dhGText));
  const dhA = $derived(parseInput(dhAText));
  const dhB = $derived(parseInput(dhBText));
  const dhX = $derived(parseInput(dhXText));
  const dhY = $derived(parseInput(dhYText));
  const dhH = $derived(parseInput(dhHText));
  const dhParamField = $derived(dhP === null ? "p" : dhG === null ? "g" : "");
  const dhExchangeField = $derived.by(() => {
    if (dhParamField) return dhParamField;
    if (dhA === null) return "a";
    if (dhB === null) return "b";
    return "";
  });
  const dhDlogField = $derived.by(() => {
    if (dhParamField) return dhParamField;
    if (dhH === null) return "h";
    return "";
  });
  const dhMitmField = $derived.by(() => {
    if (dhParamField) return dhParamField;
    if (dhA === null) return "a";
    if (dhB === null) return "b";
    if (dhX === null) return "x";
    if (dhY === null) return "y";
    return "";
  });
  const dhValidation = $derived.by(() => {
    const pp = dhP;
    const gg = dhG;
    if (pp === null || gg === null) return null;
    return validateDhParams(pp, gg);
  });
  const dhExchangeResult = $derived.by(() => {
    const pp = dhP;
    const gg = dhG;
    const aa = dhA;
    const bb = dhB;
    if (pp === null || gg === null || aa === null || bb === null) return null;
    if (dhValidation === null || !dhValidation.ok) return null;
    return dhExchange(pp, gg, aa, bb);
  });
  const dhNaiveResult = $derived.by(() => {
    const pp = dhP;
    const gg = dhG;
    const hh = dhH;
    if (pp === null || gg === null || hh === null) return null;
    if (dhValidation === null || !dhValidation.ok) return null;
    return dhNaiveLog(pp, gg, hh);
  });
  const dhPohligResult = $derived.by(() => {
    const pp = dhP;
    const gg = dhG;
    const hh = dhH;
    if (pp === null || gg === null || hh === null) return null;
    if (dhValidation === null || !dhValidation.ok) return null;
    return dhPohligHellman(pp, gg, hh);
  });
  const dhMitmResult = $derived.by(() => {
    const pp = dhP;
    const gg = dhG;
    const aa = dhA;
    const bb = dhB;
    const xx = dhX;
    const yy = dhY;
    if (pp === null || gg === null || aa === null || bb === null || xx === null || yy === null) return null;
    if (dhValidation === null || !dhValidation.ok) return null;
    return dhMitm(pp, gg, aa, bb, xx, yy);
  });
  const dlogFound = $derived.by(() => {
    const x = dhPohligResult?.ok ? dhPohligResult.x : dhNaiveResult?.ok ? dhNaiveResult.x : null;
    if (x === null) return "";
    if (dhExchangeResult?.ok) {
      if (x === dhExchangeResult.a) return `x = ${x} — закрытый показатель Алисы a.`;
      if (x === dhExchangeResult.b) return `x = ${x} — закрытый показатель Боба b.`;
    }
    return `x = ${x}: h = g^x mod p.`;
  });

  function clampBounds(nextN = n) {
    if (nextN <= 1n) return;
    const nextMessage = clampBig(parseInput(messageText) ?? message, nextN);
    message = nextMessage;
    messageText = nextMessage.toString();
    const nextCommonM = clampBig(parseInput(commonMText) ?? commonM, nextN);
    commonM = nextCommonM;
    commonMText = nextCommonM.toString();
    const nextR = clampBig(parseInput(rText) ?? r, nextN);
    r = nextR;
    rText = nextR.toString();
  }

  function commitBounds() {
    if (p <= 1n || q <= 1n) return;
    const nextN = p * q;
    if (nextN <= 1n) return;
    clampBounds(nextN);
  }

  function setPValue(value) {
    pText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    p = parsed;
    presetId = "custom";
    genBits = 0;
    genAttempts = 0;
    genError = "";
  }

  function commitPText() {
    const parsed = parseInput(pText);
    if (parsed === null) return;
    p = parsed;
    pText = parsed.toString();
    commitBounds();
  }

  function setQValue(value) {
    qText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    q = parsed;
    presetId = "custom";
    genBits = 0;
    genAttempts = 0;
    genError = "";
  }

  function commitQText() {
    const parsed = parseInput(qText);
    if (parsed === null) return;
    q = parsed;
    qText = parsed.toString();
    commitBounds();
  }

  function setEValue(value) {
    eText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    e = parsed;
    presetId = "custom";
    genError = "";
  }

  function setMessageValue(value) {
    messageText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    message = parsed;
    presetId = "custom";
  }

  function commitMessage() {
    const parsed = parseInput(messageText);
    if (parsed === null || n <= 1n) return;
    const clamped = clampBig(parsed, n);
    message = clamped;
    messageText = clamped.toString();
  }

  function setRValue(value) {
    rText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    r = parsed;
  }

  function commitR() {
    const parsed = parseInput(rText);
    if (parsed === null || n <= 1n) return;
    const clamped = clampBig(parsed, n);
    r = clamped;
    rText = clamped.toString();
  }

  function setCommonMValue(value) {
    commonMText = value;
    const parsed = parseInput(value);
    if (parsed === null) return;
    commonM = parsed;
  }

  function commitCommonM() {
    const parsed = parseInput(commonMText);
    if (parsed === null || n <= 1n) return;
    const clamped = clampBig(parsed, n);
    commonM = clamped;
    commonMText = clamped.toString();
  }

  function choosePreset(id) {
    presetId = id;
    const preset = presetById(id);
    if (!preset) return;
    p = preset.p;
    q = preset.q;
    e = preset.e;
    pText = p.toString();
    qText = q.toString();
    eText = e.toString();
    const presetN = p * q;
    message = clampBig(preset.message, presetN);
    messageText = message.toString();
    r = clampBig(7n, presetN);
    rText = r.toString();
    commonM = clampBig(42n, presetN);
    commonMText = commonM.toString();
    genBits = 0;
    genAttempts = 0;
    genError = "";
  }

  function randomMessage() {
    message = randomBelow(n);
    messageText = message.toString();
    presetId = "custom";
  }

  function generateKey() {
    genError = "";
    const result = generateKeyPair(primeBits, e);
    if (!result.ok || result.d === null) {
      genError = result.error ?? "Не удалось сгенерировать ключ.";
      return;
    }
    p = result.p;
    q = result.q;
    pText = p.toString();
    qText = q.toString();
    eText = e.toString();
    const nextN = result.n;
    message = nextN > 4n ? randomBelow(nextN - 2n) + 2n : randomBelow(nextN);
    messageText = message.toString();
    clampBounds(nextN);
    presetId = "custom";
    genBits = result.bits;
    genAttempts = result.attempts;
  }

  function primalityLabel(result) {
    if (result.prime) {
      if (result.rounds === 0) return "простое";
      return result.deterministic
        ? `простое (Миллер — Рабин: ${result.rounds} баз)`
        : `вероятно простое (${result.rounds} баз, > 64 бит)`;
    }
    if (result.witnessKind === "divisor" && result.witness !== null) {
      return `составное: делитель ${result.witness}`;
    }
    if (result.witnessKind === "miller-rabin" && result.witness !== null) {
      return `составное: свидетель Миллера — Рабина ${result.witness}`;
    }
    return "не простое";
  }

  function factorLabel(factors) {
    return factors
      .map((factor) => (factor.exponent === 1 ? `${factor.prime}` : `${factor.prime}^${factor.exponent}`))
      .join(" · ");
  }

  function setDhP(value) {
    dhPText = value;
    dhPresetId = "custom";
  }

  function setDhG(value) {
    dhGText = value;
    dhPresetId = "custom";
  }

  function setDhA(value) {
    dhAText = value;
    dhPresetId = "custom";
  }

  function setDhB(value) {
    dhBText = value;
    dhPresetId = "custom";
  }

  function setDhX(value) {
    dhXText = value;
    dhPresetId = "custom";
  }

  function setDhY(value) {
    dhYText = value;
    dhPresetId = "custom";
  }

  function chooseDhPreset(id) {
    dhPresetId = id;
    const preset = dhPresetById(id);
    if (!preset) return;
    dhPText = preset.p.toString();
    dhGText = preset.g.toString();
    dhAText = preset.a.toString();
    dhBText = preset.b.toString();
    dhXText = preset.x.toString();
    dhYText = preset.y.toString();
    dhHText = modPow(preset.g, preset.a, preset.p).toString();
  }

  function setDlogFrom(side) {
    if (!dhExchangeResult?.ok) return;
    dhHText = (side === "A" ? dhExchangeResult.publicA : dhExchangeResult.publicB).toString();
  }
</script>

<div class="rsa-app">
  <Tabs
    options={labTabs}
    value={activeTab}
    onChange={(id) => (activeTab = id)}
    label="Разделы лаборатории"
    group="rsa"
  />
  {#if activeTab === "rsa"}
  <div class="tab-panel rsa-tab-panel" role="tabpanel" id="panel-rsa-rsa" aria-labelledby="tab-rsa-rsa">
  <Panel class="rsa-controls-panel">
    <div class="controls rsa-controls">
      <PresetPicker
        mode="select"
        label="Пресет"
        className="rsa-field rsa-preset-control"
        value={presetId}
        groups={[{
          items: [
            ...PRESETS.map((preset) => ({ id: preset.id, label: preset.label })),
            { id: "custom", label: "своя конфигурация" },
          ],
        }]}
        onChoose={choosePreset}
      />
      <label class="rsa-field rsa-p-select">
        <span class="control-label">Простое p</span>
        <input
          class="rsa-p-input"
          type="text"
          inputmode="numeric"
          list="rsa-prime-options"
          value={pText}
          oninput={(event) => setPValue(event.currentTarget.value)}
          onblur={commitPText}
          spellcheck="false"
          autocomplete="off"
        />
      </label>
      <label class="rsa-field rsa-q-select">
        <span class="control-label">Простое q</span>
        <input
          class="rsa-q-input"
          type="text"
          inputmode="numeric"
          list="rsa-prime-options"
          value={qText}
          oninput={(event) => setQValue(event.currentTarget.value)}
          onblur={commitQText}
          spellcheck="false"
          autocomplete="off"
        />
      </label>
      <label class="rsa-field rsa-e-select">
        <span class="control-label">Открытый e</span>
        <input
          class="rsa-e-input"
          type="text"
          inputmode="numeric"
          list="rsa-exponent-options"
          value={eText}
          oninput={(event) => setEValue(event.currentTarget.value)}
          spellcheck="false"
          autocomplete="off"
        />
      </label>
      <label class="rsa-field rsa-message">
        <span class="control-label">Сообщение m</span>
        <input
          type="text"
          inputmode="numeric"
          value={messageText}
          oninput={(event) => setMessageValue(event.currentTarget.value)}
          onblur={commitMessage}
          spellcheck="false"
          autocomplete="off"
        />
      </label>
      <button type="button" onclick={randomMessage}>случайное m</button>
    </div>
    <div class="rsa-generator">
      <label class="rsa-field rsa-bits-select">
        <span class="control-label">Размер простых p, q</span>
        <select value={primeBits.toString()} onchange={(event) => (primeBits = Number(event.currentTarget.value))}>
          {#each GENERATOR_BITS as bits}
            <option value={bits.toString()}>{bits} бит</option>
          {/each}
        </select>
      </label>
      <button type="button" class="rsa-generate-button" onclick={generateKey}>Сгенерировать p и q</button>
      <span class={`rsa-gen-status${genError ? " is-error" : ""}`} role={genError ? "alert" : undefined}>
        {#if genError}
          {genError}
        {:else if genBits > 0}
          p, q по {genBits} бит, n = {bitLength(n)} бит, попыток: {genAttempts}.
        {:else}
          Случайные простые по {primeBits} бит; n ≈ {primeBits * 2} бит. p, q, e и m можно вводить вручную как BigInt.
        {/if}
      </span>
    </div>
    <datalist id="rsa-prime-options">
      {#each PRIMES as value}
        <option value={value.toString()}></option>
      {/each}
    </datalist>
    <datalist id="rsa-exponent-options">
      {#each EXPONENTS as value}
        <option value={value.toString()}></option>
      {/each}
    </datalist>
    {#if inputError}
      <div class="rsa-error" role="alert">{inputError}</div>
    {:else if !keys.ok}
      <div class="rsa-error" role="alert">{keys.error}</div>
    {/if}
  </Panel>

  <div class="rsa-key-grid">
    <div class="rsa-key-card">
      <span class="rsa-key-label">Открытый ключ</span>
      <b>(<span class="rsa-key-n">{keys.n}</span>, {e})</b>
      <span class="rsa-key-note">n = p·q = {p}·{q}; φ(n) = (p−1)(q−1) = {phi}</span>
      <span class="rsa-prime-note rsa-p-status">p: {bitLength(p)} бит · {primalityLabel(keys.pPrime)}</span>
      <span class="rsa-prime-note rsa-q-status">q: {bitLength(q)} бит · {primalityLabel(keys.qPrime)}</span>
    </div>
    <div class="rsa-key-card">
      <span class="rsa-key-label">Закрытый ключ</span>
      <b>({keys.n}, <span class="rsa-key-d">{keys.d ?? "—"}</span>)</b>
      <span class="rsa-key-note">e·d = 1 + k·φ, k = {keys.k ?? "—"}</span>
    </div>
    <div class="rsa-key-card rsa-param-card">
      <span class="rsa-key-label">Параметры</span>
      <div class="rsa-metrics">
        <span><i>n</i><b>{keys.n}</b></span>
        <span><i>φ</i><b>{keys.phi}</b></span>
        <span><i>gcd(e, φ)</i><b>{gcd(e, phi)}</b></span>
        <span><i>bits</i><b>{bitLength(keys.n)}</b></span>
        <span><i>p/q bits</i><b>{bitLength(p)}/{bitLength(q)}</b></span>
      </div>
    </div>
  </div>

  <div class="rsa-work">
    <Panel class="rsa-cipher-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Канал</div>
          <h2>Шифрование и расшифрование</h2>
        </div>
        <span class="rsa-formula"><Formula tex={"c = m^e \\bmod n, \\quad m = c^d \\bmod n"} /></span>
      </div>
      <div class="rsa-result-lines">
        <div class="rsa-result-line">
          <span class="rsa-result-label">m</span>
          <b class="rsa-message-value">{messageValue}</b>
          <span class="rsa-result-tail">исходное</span>
        </div>
        <div class="rsa-result-line">
          <span class="rsa-result-label"><Formula tex={"c = m^e \\bmod n"} /></span>
          <b class="rsa-cipher-value">{cipher ?? "—"}</b>
          <span class="rsa-result-tail">{keys.ok ? "шифротекст" : "ключ невалиден"}</span>
        </div>
        <div class="rsa-result-line">
          <span class="rsa-result-label"><Formula tex={"c^d \\bmod n"} /></span>
          <b class="rsa-decrypt-value">{decrypted ?? "—"}</b>
          <span class="rsa-result-tail">
            {#if decrypted !== null && decrypted === messageValue}
              совпало с m
            {:else if keys.ok}
              не совпало
            {:else}
              нет ключа
            {/if}
          </span>
        </div>
      </div>
      {#if keys.ok && keys.d !== null && cipher !== null}
        <div class="rsa-checks">
          <span><Formula tex={`e \\cdot d = ${e * keys.d} = 1 + ${keys.k}\\varphi`} /></span>
          <span><Formula tex={"m^{ed} \\bmod n"} /> = <b>{messageEuler}</b></span>
          <span>CRT: {pResidue}, {qResidue} → <b>{crt}</b></span>
        </div>
        {#if pow}
          <details class="rsa-trace">
            <summary>Модульное возведение в степень: <Formula tex={`d = ${keys.d} = ${pow.bits}_2`} /></summary>
            <div class="rsa-trace-table">
              <table class="data rsa-table">
                <thead>
                  <tr><th>бит</th><th>квадрат</th><th>умножение</th><th>результат</th></tr>
                </thead>
                <tbody>
                  {#each pow.steps as step}
                    <tr>
                      <td class="mono">{step.bit}</td>
                      <td class="mono">{step.square}</td>
                      <td class="mono">{step.multiply ?? "—"}</td>
                      <td class="mono">{step.value}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </details>
        {/if}
      {/if}
    </Panel>

    <Panel class="rsa-sign-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Подпись</div>
          <h2>Подпись и проверка</h2>
        </div>
      </div>
      {#if signature}
        <div class="rsa-result-lines">
          <div class="rsa-result-line">
            <span class="rsa-result-label"><Formula tex={"s = m^d \\bmod n"} /></span>
            <b class="rsa-signature-value">{signature.signature}</b>
          </div>
          <div class="rsa-result-line">
            <span class="rsa-result-label"><Formula tex={"s^e \\bmod n"} /></span>
            <b>{signature.verified}</b>
          </div>
        </div>
        <div class={`rsa-verdict ${signature.ok ? "is-ok" : "is-bad"}`}>
          {signature.ok ? "Подпись верна: s^e = m." : "Подпись не сходится."}
        </div>
      {:else}
        <p class="rsa-muted">Выберите допустимый e, чтобы построить подпись.</p>
      {/if}
      <p class="rsa-note">В учебном RSA подпись - это просто <Formula tex={"m^d \\bmod n"} />; в реальности сообщение сначала хешируют и применяют PSS.</p>
    </Panel>
  </div>

  <div class="rsa-attacks">
    <Panel class="rsa-malleability-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Граница применимости</div>
          <h2>Маллобильность</h2>
        </div>
      </div>
      <p class="rsa-note">Если умножить шифротекст на <Formula tex={"r^e \\bmod n"} />, расшифровка вернёт <Formula tex={"m r \\bmod n"} /> - без знания ключа.</p>
      <label class="rsa-field rsa-r-input">
        <span class="control-label">Множитель r</span>
        <input
          type="text"
          inputmode="numeric"
          value={rText}
          oninput={(event) => setRValue(event.currentTarget.value)}
          onblur={commitR}
          spellcheck="false"
          autocomplete="off"
        />
      </label>
      {#if mal}
        {#if mal.ok}
          <div class="rsa-attack-grid">
            <div><span>c</span><b>{mal.c}</b></div>
            <div><span><Formula tex={"r^e \\bmod n"} /></span><b>{mal.rEncrypted}</b></div>
            <div><span><Formula tex={"c' = c \\cdot r^e"} /></span><b class="rsa-tampered-value">{mal.tamperedCipher}</b></div>
            <div><span><Formula tex={"(c')^d \\bmod n"} /></span><b class="rsa-malleability-value">{mal.decrypted}</b></div>
            <div><span><Formula tex={"m r \\bmod n"} /></span><b>{mal.expected}</b></div>
          </div>
          <div class={`rsa-verdict ${mal.decrypted === mal.expected ? "is-warn" : "is-bad"}`}>
            {mal.decrypted === mal.expected ? "Атака сработала: декодер вернул m·r." : "Не сработало: проверьте r."}
          </div>
        {:else}
          <div class="rsa-error">{mal.error}</div>
        {/if}
      {/if}
    </Panel>

    <Panel class="rsa-common-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Граница применимости</div>
          <h2>Общий модуль</h2>
        </div>
      </div>
      <p class="rsa-note">Один <Formula tex="n" />, два взаимно простых показателя <Formula tex="e_1 = 17, e_2 = 7" />. Если <Formula tex="17u + 7v = 1" />, то <Formula tex="c_1^u c_2^v = m" />.</p>
      <label class="rsa-field rsa-common-m-input">
        <span class="control-label">Сообщение m для атаки</span>
        <input
          type="text"
          inputmode="numeric"
          value={commonMText}
          oninput={(event) => setCommonMValue(event.currentTarget.value)}
          onblur={commitCommonM}
          spellcheck="false"
          autocomplete="off"
        />
      </label>
      {#if common.ok}
        <div class="rsa-attack-grid">
          <div><span><Formula tex={"c_1 = m^{17}"} /></span><b>{common.c1}</b></div>
          <div><span><Formula tex="c_2 = m^7" /></span><b>{common.c2}</b></div>
          <div><span><Formula tex="u, v" /></span><b>{common.u}, {common.v}</b></div>
          <div><span><Formula tex="c_1^u c_2^v" /></span><b class="rsa-common-recovered">{common.recovered}</b></div>
        </div>
        {#if common.recovered === commonMValue && 17n * common.u + 7n * common.v === 1n}
          <div class="rsa-verdict is-warn">Восстановлено m = {common.recovered}; проверьте, что 17u + 7v = {17n * common.u + 7n * common.v}.</div>
        {:else}
          <div class="rsa-verdict is-bad rsa-common-mismatch">Атака не подтвердилась: получено {common.recovered}, ожидалось m = {commonMValue} (17u + 7v = {17n * common.u + 7n * common.v}).</div>
        {/if}
      {:else}
        <div class="rsa-error">{common.error}</div>
      {/if}
    </Panel>
  </div>

  <div class="rsa-bottom">
    <Panel class="rsa-factor-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Взлом</div>
          <h2>Факторизация n</h2>
        </div>
      </div>
      <p class="rsa-note">Для маленького n перебор делителей находит p и q; после этого φ и d восстанавливаются. Для больших n перебор ограничен {FACTOR_TRIAL_LIMIT} пробными делениями, чтобы интерфейс не зависал.</p>
      <div class="rsa-result-lines">
        <div class="rsa-result-line">
          <span class="rsa-result-label">n</span>
          <b>{n}</b>
        </div>
        <div class="rsa-result-line">
          <span class="rsa-result-label">разложение</span>
          <b class="rsa-factor-row">{factor.complete ? factor.factors.join(" · ") || "—" : "не разложено"}</b>
        </div>
        <div class="rsa-result-line">
          <span class="rsa-result-label">пробных делений</span>
          <b>{factor.trialDivisions}{factor.skipped ? ` / ${factor.limit}` : ""}</b>
        </div>
        {#if factor.factors.length > 0 && !factor.complete}
          <div class="rsa-result-line">
            <span class="rsa-result-label">найдено</span>
            <b>{factor.factors.join(" · ")}</b>
          </div>
        {/if}
        {#if factor.skipped}
          <div class="rsa-result-line">
            <span class="rsa-result-label">остаток</span>
            <b class="rsa-factor-remaining">{factor.remaining}</b>
          </div>
        {/if}
      </div>
      {#if factor.skipped}
        <div class="rsa-verdict is-warn rsa-factor-skipped">{factor.reason}</div>
      {:else if factorRecovered !== null}
        <div class="rsa-verdict is-ok rsa-factor-verdict">
          По разложению p = {factor.factors[0]}, q = {factor.factors[1]} восстанавливается d = {factorRecovered}{#if keys.ok && keys.d === factorRecovered} (совпадает с ключом){/if}.
        </div>
      {/if}
    </Panel>

    <Panel class="rsa-euler-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Основание</div>
          <h2>Эйлер и CRT</h2>
        </div>
      </div>
      <p class="rsa-note"><Formula tex={"e d \\equiv 1 \\pmod{\\varphi(n)}"} />, поэтому <Formula tex={"m^{ed} \\equiv m \\pmod n"} /> для обратимых <Formula tex="m" />. По КТО можно считать отдельно по модулям <Formula tex="p" /> и <Formula tex="q" />.</p>
      {#if keys.ok && keys.d !== null}
        <div class="rsa-checks">
          <span>e·d − 1 = {e * keys.d - 1n}</span>
          <span>φ(n) = {phi}</span>
          <span><Formula tex={`m^{ed} \\bmod n = ${messageEuler}`} /></span>
          <span><Formula tex={`c^d \\bmod p = ${pResidue}`} /></span>
          <span><Formula tex={`c^d \\bmod q = ${qResidue}`} /></span>
          <span>CRT = {crt}</span>
        </div>
      {/if}
    </Panel>
  </div>

  </div>
  {:else}
  <div class="tab-panel rsa-tab-panel" role="tabpanel" id="panel-rsa-dh" aria-labelledby="tab-rsa-dh">
  <div class="rsa-dh-grid">
    <Panel class="rsa-dh-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Обмен ключами</div>
          <h2>Диффи — Хеллман</h2>
        </div>
        <span class="rsa-formula">
          <Formula tex={"A = g^a,\\quad B = g^b,\\quad s = B^a = A^b = g^{ab} \\bmod p"} />
        </span>
      </div>
      <div class="controls rsa-dh-controls">
        <PresetPicker
          mode="select"
          label="Пресет DH"
          className="rsa-field rsa-dh-preset-control"
          value={dhPresetId}
          groups={[{
            items: [
              ...DH_PRESETS.map((preset) => ({ id: preset.id, label: preset.label })),
              { id: "custom", label: "своя конфигурация" },
            ],
          }]}
          onChoose={chooseDhPreset}
        />
        <label class="rsa-field rsa-dh-p-input">
          <span class="control-label">Простое p</span>
          <input
            type="text"
            inputmode="numeric"
            list="rsa-prime-options"
            value={dhPText}
            oninput={(event) => setDhP(event.currentTarget.value)}
            spellcheck="false"
            autocomplete="off"
          />
        </label>
        <label class="rsa-field rsa-dh-g-input">
          <span class="control-label">Образующий g</span>
          <input
            type="text"
            inputmode="numeric"
            value={dhGText}
            oninput={(event) => setDhG(event.currentTarget.value)}
            spellcheck="false"
            autocomplete="off"
          />
        </label>
        <label class="rsa-field rsa-dh-a-input">
          <span class="control-label">Секрет Алисы a</span>
          <input
            type="text"
            inputmode="numeric"
            value={dhAText}
            oninput={(event) => setDhA(event.currentTarget.value)}
            spellcheck="false"
            autocomplete="off"
          />
        </label>
        <label class="rsa-field rsa-dh-b-input">
          <span class="control-label">Секрет Боба b</span>
          <input
            type="text"
            inputmode="numeric"
            value={dhBText}
            oninput={(event) => setDhB(event.currentTarget.value)}
            spellcheck="false"
            autocomplete="off"
          />
        </label>
      </div>
      {#if dhExchangeField}
        <div class="rsa-error" role="alert">Поле {dhExchangeField}: нужно целое неотрицательное число.</div>
      {:else if dhValidation && !dhValidation.ok}
        <div class="rsa-error" role="alert">{dhValidation.error}</div>
      {:else if dhExchangeResult && !dhExchangeResult.ok}
        <div class="rsa-error" role="alert">{dhExchangeResult.error}</div>
      {/if}
      {#if dhValidation}
        <div class="rsa-dh-meta">
          <span class="rsa-dh-prime-status">p = {dhP}: {primalityLabel(dhValidation.pPrime)}</span>
          <span>
            p − 1 = {dhValidation.order}{#if dhValidation.factors.length > 0} = {factorLabel(
                dhValidation.factors,
              )}{/if}
          </span>
          {#if dhValidation.witness?.kind === "prime"}
            <span class="rsa-dh-witness">
              {#if dhValidation.witness.witnessKind === "divisor"}
                свидетель: делитель {dhValidation.witness.value ?? "—"}
              {:else if dhValidation.witness.witnessKind === "miller-rabin"}
                свидетель: Миллер — Рабин {dhValidation.witness.value ?? "—"}
              {:else}
                нужно простое p ≥ 3
              {/if}
            </span>
          {:else if dhValidation.witness?.kind === "root"}
            <span class="rsa-dh-witness">
              свидетель: <Formula tex={`g^{(p-1)/${dhValidation.witness.prime}} = g^{${dhValidation.witness.exponent}} = ${dhValidation.witness.value} \\pmod{${dhP}}`} />
            </span>
          {:else if dhValidation.witness?.kind === "order"}
            <span class="rsa-dh-witness">свидетель: порядок не разложен при лимите {dhValidation.witness.limit}</span>
          {:else if dhValidation.ok}
            <span class="rsa-dh-root-ok">
              <Formula tex={`g = ${dhG}`} /> — образующий <Formula tex={`\\mathbb{Z}_{${dhP}}^*`} />: проверены простые делители <Formula tex="p - 1" />.
            </span>
          {/if}
        </div>
      {/if}
      {#if dhExchangeResult?.ok}
        <div class="rsa-result-lines rsa-dh-results">
          <div class="rsa-result-line">
            <span class="rsa-result-label"><Formula tex={"A = g^a \\bmod p"} /></span>
            <b class="rsa-dh-a-value">{dhExchangeResult.publicA}</b>
            <span class="rsa-result-tail">Алиса → Боб</span>
          </div>
          <div class="rsa-result-line">
            <span class="rsa-result-label"><Formula tex={"B = g^b \\bmod p"} /></span>
            <b class="rsa-dh-b-value">{dhExchangeResult.publicB}</b>
            <span class="rsa-result-tail">Боб → Алиса</span>
          </div>
          <div class="rsa-result-line">
            <span class="rsa-result-label"><Formula tex={"s_A = B^a \\bmod p"} /></span>
            <b class="rsa-dh-secret-a">{dhExchangeResult.aliceSecret}</b>
            <span class="rsa-result-tail">у Алисы</span>
          </div>
          <div class="rsa-result-line">
            <span class="rsa-result-label"><Formula tex={"s_B = A^b \\bmod p"} /></span>
            <b class="rsa-dh-secret-b">{dhExchangeResult.bobSecret}</b>
            <span class="rsa-result-tail">у Боба</span>
          </div>
          <div class="rsa-result-line">
            <span class="rsa-result-label"><Formula tex={"g^{ab} \\bmod p"} /></span>
            <b class="rsa-dh-combined-value">{dhExchangeResult.combinedSecret}</b>
            <span class="rsa-result-tail">проверка</span>
          </div>
        </div>
        <div class={`rsa-verdict ${dhExchangeResult.match ? "is-ok" : "is-bad"}`}>
          {#if dhExchangeResult.match}
            Секреты совпали: <Formula tex={`s_A = s_B = g^{ab} \\bmod p = ${dhExchangeResult.aliceSecret}`} />. По каналу
            идут только p, g, A и B.
          {:else}
            Секреты не совпали — проверьте параметры и показатели.
          {/if}
        </div>
      {/if}
    </Panel>

    <Panel class="rsa-dlog-panel">
      <div class="panel-head">
        <div>
          <div class="eyebrow">Атака на DH</div>
          <h2>Дискретный логарифм</h2>
        </div>
        <span class="rsa-formula"><Formula tex={"h = g^x \\bmod p"} /></span>
      </div>
      <p class="rsa-note">
        Полный перебор идёт по степеням <Formula tex="g" />, а Полига — Хеллман проецирует задачу на подгруппы порядка <Formula tex="q^a" /> из
        разложения <Formula tex="p - 1" /> и собирает <Formula tex="x" /> по китайской теореме об остатках.
      </p>
      <div class="controls rsa-dh-controls rsa-dlog-controls">
        <label class="rsa-field rsa-dlog-h-input">
          <span class="control-label">Цель h</span>
          <input
            type="text"
            inputmode="numeric"
            value={dhHText}
            oninput={(event) => (dhHText = event.currentTarget.value)}
            spellcheck="false"
            autocomplete="off"
          />
        </label>
        <button type="button" onclick={() => setDlogFrom("A")} disabled={!dhExchangeResult?.ok}>h = A</button>
        <button type="button" onclick={() => setDlogFrom("B")} disabled={!dhExchangeResult?.ok}>h = B</button>
      </div>
      {#if dhDlogField}
        <div class="rsa-error" role="alert">Поле {dhDlogField}: нужно целое неотрицательное число.</div>
      {:else if dhValidation && !dhValidation.ok}
        <div class="rsa-error" role="alert">{dhValidation.error}</div>
      {:else}
        <div class="rsa-dlog-grid">
          <div class="rsa-dlog-card">
            <span class="rsa-key-label">Полный перебор</span>
            {#if dhNaiveResult?.ok}
              <b class="rsa-dlog-naive-value">x = {dhNaiveResult.x}</b>
              <span class="rsa-key-note">
                Проверено степеней: {dhNaiveResult.steps}; {#if dhNaiveResult.checked}<Formula tex={"g^x \\bmod p = h"} /> ✓{:else}<Formula tex={"g^x \\bmod p \\neq h"} />{/if}.
              </span>
            {:else if dhNaiveResult}
              <span class="rsa-dlog-guard">{dhNaiveResult.error}</span>
            {/if}
          </div>
          <div class="rsa-dlog-card">
            <span class="rsa-key-label">Полига — Хеллман</span>
            {#if dhPohligResult?.ok}
              <b class="rsa-dlog-pohlig-value">x = {dhPohligResult.x}</b>
              <span class="rsa-key-note">
                Проверено степеней в подгруппах: {dhPohligResult.steps}; {#if dhPohligResult.checked}<Formula tex={"g^x \\bmod p = h"} /> ✓{:else}<Formula tex={"g^x \\bmod p \\neq h"} />{/if}.
              </span>
            {:else if dhPohligResult}
              <span class="rsa-dlog-guard">{dhPohligResult.error}</span>
            {/if}
          </div>
        </div>
        {#if dhPohligResult?.ok && dhPohligResult.parts.length > 0}
          <div class="rsa-trace-table rsa-dh-table-wrap">
            <table class="data rsa-table rsa-ph-table">
              <thead>
                <tr>
                  <th><Formula tex="q^a" /></th>
                  <th><Formula tex="g'" /></th>
                  <th><Formula tex="h'" /></th>
                  <th><Formula tex={"x \\bmod q^a"} /></th>
                  <th>шагов</th>
                </tr>
              </thead>
              <tbody>
                {#each dhPohligResult.parts as part}
                  <tr>
                    <td class="mono">{part.power}</td>
                    <td class="mono">{part.generator}</td>
                    <td class="mono">{part.target}</td>
                    <td class="mono">{part.residue}</td>
                    <td class="mono">{part.steps}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
        {#if dlogFound}
          <div class="rsa-verdict is-warn">{dlogFound}</div>
        {/if}
      {/if}
    </Panel>
  </div>

  <Panel class="rsa-mitm-panel">
    <div class="panel-head">
      <div>
        <div class="eyebrow">Атака на протокол</div>
        <h2>Человек посередине</h2>
      </div>
      <span class="rsa-formula">
        <Formula tex={"A' = g^x,\\quad B' = g^y,\\quad s_1 = g^{ay},\\quad s_2 = g^{xb}"} />
      </span>
    </div>
    <p class="rsa-note">
      Ева не решает дискретный логарифм: она подменяет публичные сообщения. Алиса считает секрет с Евой, Боб — с Евой;
      получаются два разных ключа <Formula tex="s_1" /> и <Formula tex="s_2" />.
    </p>
    <div class="controls rsa-dh-controls rsa-mitm-controls">
      <label class="rsa-field rsa-mitm-x-input">
        <span class="control-label">Ева: x (подмена Бобу)</span>
        <input
          type="text"
          inputmode="numeric"
          value={dhXText}
          oninput={(event) => setDhX(event.currentTarget.value)}
          spellcheck="false"
          autocomplete="off"
        />
      </label>
      <label class="rsa-field rsa-mitm-y-input">
        <span class="control-label">Ева: y (подмена Алисе)</span>
        <input
          type="text"
          inputmode="numeric"
          value={dhYText}
          oninput={(event) => setDhY(event.currentTarget.value)}
          spellcheck="false"
          autocomplete="off"
        />
      </label>
    </div>
    {#if dhMitmField}
      <div class="rsa-error" role="alert">Поле {dhMitmField}: нужно целое неотрицательное число.</div>
    {:else if dhValidation && !dhValidation.ok}
      <div class="rsa-error" role="alert">{dhValidation.error}</div>
    {:else if dhMitmResult && !dhMitmResult.ok}
      <div class="rsa-error" role="alert">{dhMitmResult.error}</div>
    {/if}
    {#if dhMitmResult?.ok}
      <div class="rsa-attack-grid rsa-mitm-grid">
        <div>
          <span><Formula tex="A = g^a" /> (Алиса)</span>
          <b class="rsa-mitm-a-value">{dhMitmResult.alicePublic}</b>
        </div>
        <div>
          <span><Formula tex="A' = g^x" /> (Ева → Боб)</span>
          <b class="rsa-mitm-a-prime">{dhMitmResult.eveToBob}</b>
        </div>
        <div>
          <span><Formula tex="B = g^b" /> (Боб)</span>
          <b class="rsa-mitm-b-value">{dhMitmResult.bobPublic}</b>
        </div>
        <div>
          <span><Formula tex="B' = g^y" /> (Ева → Алиса)</span>
          <b class="rsa-mitm-b-prime">{dhMitmResult.eveToAlice}</b>
        </div>
      </div>
      <div class="rsa-mitm-secrets">
        <div class="rsa-mitm-secret">
          <span class="rsa-key-label">Алиса ↔ Ева: <Formula tex="s_1" /></span>
          <b class="rsa-mitm-s1">{dhMitmResult.aliceSecret}</b>
          <span class="rsa-key-note">
            <Formula tex={`(B')^a = ${dhMitmResult.aliceSecret}`} />, <Formula tex={`A^y = ${dhMitmResult.eveWithAlice}`} />
            {#if dhMitmResult.aliceChecked}✓{/if}
          </span>
        </div>
        <div class="rsa-mitm-secret">
          <span class="rsa-key-label">Боб ↔ Ева: <Formula tex="s_2" /></span>
          <b class="rsa-mitm-s2">{dhMitmResult.bobSecret}</b>
          <span class="rsa-key-note">
            <Formula tex={`(A')^b = ${dhMitmResult.bobSecret}`} />, <Formula tex={`B^x = ${dhMitmResult.eveWithBob}`} />
            {#if dhMitmResult.bobChecked}✓{/if}
          </span>
        </div>
      </div>
      <div class={`rsa-verdict ${dhMitmResult.separated ? "is-warn" : "is-ok"}`}>
        {#if dhMitmResult.separated}
          Ева знает оба секрета: <Formula tex={`s_1 = ${dhMitmResult.aliceSecret}`} /> с Алисой и <Formula tex={`s_2 = ${dhMitmResult.bobSecret}`} /> с Бобом. Алиса и Боб считают ключ общим, хотя <Formula tex={"s_1 \\ne s_2"} />; без
          аутентификации подмену не заметить.
        {:else}
          <Formula tex={`s_1 = s_2 = ${dhMitmResult.aliceSecret}`} /> совпали; в этом примере ключи не разошлись.
        {/if}
      </div>
    {/if}
  </Panel>
  </div>
  {/if}
</div>
